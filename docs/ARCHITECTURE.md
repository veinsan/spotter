# Architecture: SPOTTER Classroom Demo

This plan turns `docs/PRD.md` into code and tasks. The measured results come from the runs described in `handoff.md`, made on another machine with an RTX 5060 Ti. The code in this repository was written from that description and tested on CPU with synthetic video, a real YOLO26n-pose model, and a random miniature of the teacher.

## Approaches

| Approach | How it works | Synthetic test AUC | Cost per video second, 1080p, 16 people | Decision |
| --- | --- | --- | --- | --- |
| Option 1 | YOLO26m-pose, tracking, teacher per person on three crops, other people painted gray | 0.900 with true boxes, 0.709 with automatic pose | 6,043 ms | Backend `option1`; also makes the track numbers for labeling |
| Student A | V-JEPA 2 run once on the full frame with explicit (time, row, column) positions and 12 x 12 windowed attention, RoIAlign of three sub-ROIs per person, teacher pooler and classifier | 0.876 with true boxes, 0.699 with automatic pose | 2,474 ms (with pose) | Not served: it still needs external boxes, and the detector is its bottleneck |
| YOWOv3-M | One stage: YOLOv8-m on the key frame plus ShuffleNetV2-3D on 16 frames, person boxes and 9 behavior logits | 0.867 (y1), 0.855 (y2), finds 100% of people | 120 ms | Backend `yowo` |
| Hybrid (handoff idea 2B) | YOWOv3 boxes; people at least 96 px tall go to the teacher, smaller people keep the YOWOv3 score | Not measured yet | Grows only with the number of large people | Backend `hybrid` |

Sources: `handoff.md` sections 3 and 4. Per height group (synthetic test), YOWOv3 y1 leads below 48 px (0.827 against 0.521 for option 1 with automatic pose), and option 1 leads from 96 px (0.944 to 0.956 against 0.877 to 0.903). The hybrid backend takes each side's strength.

Supabase is not used: the demo stores no video or history, and the access code limits who can start a GPU job.

## Technical Stack

| Area | Choice |
| --- | --- |
| Frontend | Next.js 16.5 App Router, React 19, TypeScript 7 strict, plain CSS with the `docs/DESIGN.md` tokens, SVG and canvas drawing; hosted on Vercel |
| API | FastAPI and Uvicorn in Docker (`api/Dockerfile` for CPU, `api/Dockerfile.gpu` for CUDA); planned on Azure Container Apps in Malaysia West, blocked because Microsoft disabled the subscription (Q-02) |
| Teacher | PyTorch, transformers 5.23.0, `facebook/vjepa2-vitl-fpc16-256-ssv2` at revision `4aa02df83918538fc21cfaf576382fa20e489a80` |
| Pose | ultralytics 8.4.215, YOLO26m-pose |
| Student | YOWOv3-M exported to ONNX, run with ONNX Runtime |
| Video | OpenCV decode with automatic orientation; ffmpeg in the images |
| Database | None |
| CI | GitHub Actions: `pytest` and `npm run build` (`.github/workflows/ci.yml`) |

## System Structure

### `spotter/` Package

| Module | Role |
| --- | --- |
| `config.py` | Classes, threshold 0.32, crop rules, tracking, routing, and hysteresis constants |
| `video.py` | `probe` and `iter_seconds`: 30 frames per second, each the source frame nearest in time; MOV rotation applied |
| `pose.py` | `PoseDetector`: YOLO26-pose on the full frame, optionally with enlarged input (`imgsz`) or square tiles with 20% overlap merged by NMS plus removal of boxes lying 70% inside a kept box (partial people at tile borders) |
| `tracker.py` | `Tracker`: Hungarian on IoU of at least 0.3, center-distance fallback for people under 48 px, tracks dropped after 2 s without a match; `track_second` keeps people seen in at least 10 frames |
| `crops.py` | Teacher ROIs and crops; `gray_others` paints other people's boxes gray and keeps the person's own box intact where boxes overlap |
| `teacher.py` | `Teacher`: frozen 16 blocks, fine-tuned 8 blocks, layer norm, attentive pooler, `Linear(3 x 1024, 9)`; loads KOICA fold files (`top.*`, `cls.*`); `cheat_prob` |
| `yowo.py` | `Yowo`: ONNX session with the export contract below; `pad_clip`, `decode` |
| `pipeline.py` | Backends `Option1`, `YowoBackend`, `Hybrid`; `analyze` (video to result); `build_result`; `load_backend` from environment paths |
| `smooth.py` | `hysteresis`: flagged after 2 s at or above the threshold, normal after 3 s below, reset on a gap |
| `labels.py` | Label rows, CSV read and write, Cohen's kappa |
| `metrics.py` | F1-macro, AUC, false alarms per person-minute, CI90 by group, joins by track or by IoU, Platt scaling, threshold search |

### Teacher

From `handoff.md` section 1 and the KOICA notebook (sections 4.4, 9, and 13):

- Input per second: frames 0, 3, ..., 27 of the 30.
- Body crop: square around the union of the person's boxes over the second, side = longest box side x 1.3, resized to 192 px.
- Hands crop: square at the median wrist (keypoints 9 and 10, score above 0.3), side = max(2 x spread x 1.3, 0.55 x body side), resized to 256 px.
- Head crop: square at the median of keypoints 0 to 4, side = max(2 x spread x 1.6, 0.4 x body side), resized to 192 px.
- Minimum side 64 px, squares shifted to stay inside the frame. Without keypoints, the hands crop centers at 70% of the body height and the head crop at 25%.
- Pixels normalized with the ImageNet mean and standard deviation; crops smaller than 256 px map their token positions into the 16 x 16 grid.
- Score: `sigmoid(logsumexp(cheat logits) - logsumexp(normal logits))`; threshold 0.32, chosen on validation data.
- Weights: the fold model trained without fold 0, whose six participants are the test set: `hd0_s42_f0.safetensors` from the KOICA Kaggle run `output_exp13_final` (195 float16 tensors, `top.*` and `cls.*`), kept as `models/teacher.safetensors`. It reached AUC 0.9553 on fold 0, in line with the 0.954 of `handoff.md` section 4.1. A-11 still has to confirm it matches the handoff runs.

### YOWOv3 Export Contract

`spotter/yowo.py` reads an ONNX file with:

- input `clip`: uint8 (1, 16, H, W, 3) RGB, 16 frames spread over the second with the key frame last, H and W padded at the bottom and right to multiples of 32;
- output `pred`: float32 (1, A, 14): x1, y1, x2, y2 in input pixels, person probability, 9 behavior logits.

The export runs on the GPU machine with the YOWOv3 training code (R-02). `decode` keeps people with probability of at least 0.25 and applies NMS at IoU 0.5.

### Data Flow

1. The team runs `scripts/serve-gpu.ps1` on the GPU PC; it prints `https://spotter-koica.vercel.app/monitoring?server=<tunnel>` and the access code. A judge opens that link (the page keeps the server in localStorage and opens the upload panel), picks a file, and enters the code once. A build with `NEXT_PUBLIC_API_URL` uses that server when no link was opened.
2. The browser posts the file to `POST /v1/jobs`; Vercel never handles the upload.
3. The API checks type, size (`SPOTTER_MAX_MB`, default 300, 95 through the tunnel), and duration (1 to `SPOTTER_MAX_SECONDS`, default 60), queues the job, and the worker runs `analyze`, updating the progress per second.
4. The browser polls `GET /v1/jobs/{job_id}` every second and draws the result over the local copy of the video.
5. The API deletes the upload after the job and drops the result 1 hour after it finished.

### API Contract

| Method and path | Request | Response |
| --- | --- | --- |
| `GET /v1/health` | None | `available` (backends with weights installed), `loaded` (including those preloaded by `SPOTTER_PRELOAD`), `queued`, `limits` (`max_mb`, `min_seconds`, `max_seconds`) |
| `POST /v1/jobs` | Multipart `file`, form field `backend` (`option1`, `yowo`, or `hybrid`), header `X-Access-Code` | `202` with `job_id`. `401` wrong code, `413` over `SPOTTER_MAX_MB`, `415` unsupported or unreadable file, `422` duration outside 1 to `SPOTTER_MAX_SECONDS` or unknown backend, `429` queue full or 10 wrong access codes from one client in 10 minutes, `503` weights missing or access code not configured |
| `GET /v1/jobs/{job_id}` | Header `X-Access-Code` | `status`, `backend`, `progress`, `result`, `error` (only "analysis failed"; the exception goes to the server log); `404` unknown or expired |
| `GET /v1/stats` | Header `X-Access-Code` | Jobs, seconds, persons, failures, and mean milliseconds per video second since start |

A finished job returns this shape (values illustrative):

```json
{
  "backend": "hybrid",
  "threshold": 0.32,
  "hysteresis": {"on_s": 2, "off_s": 3},
  "video": {"width": 1920, "height": 1080, "fps": 60.0, "seconds": 15},
  "tracks": [
    {"id": 3, "max_p": 0.81, "flagged_seconds": 4, "calm_flagged_seconds": 3,
     "seconds": [
       {"t": 0, "box": [812.0, 410.5, 951.0, 640.0], "p": 0.12, "flag": false, "calm": false,
        "behavior": "Writing_Answers", "source": "teacher"}
     ]}
  ],
  "timing": {"compute_s": 2.1, "compute_ms_per_video_second": 140.0}
}
```

### Web App

- `/` landing: what SPOTTER does, a three.js exam hall where one seated person is flagged by the calm display (`components/RoomScene.tsx`), when each person of one sample was flagged (`components/PersonStrips.tsx`), the pipeline shown with real crops of that sample in three frames of one size, the known limits, and a link to monitoring. The page reads `web/public/samples/index.json` and `pipeline.json` at build time; a comment at its top names the `handoff.md` section of every number.
- `/monitoring`, in a proctor's order: the people to check now (`components/CheckList.tsx`, from `checkList()` in `lib/api.ts`: flagged at the current second, longest-flagged first, a crop of each from the frame on screen), then the video with boxes (`components/VideoOverlay.tsx`) and a summary, then the history (`components/PersonStrips.tsx`) and the selected person's timeline (`components/TrackTimeline.tsx`) with a JSON download. Tabs switch between the analyzed samples (ExamCheat-MultiV V2, V3, V4, analyzed beforehand with option 1, as SafeTrip ships prerecorded pipeline output) and the processed upload. The upload panel (`components/UploadPanel.tsx`) takes its server from a `?server=` link or the build's `NEXT_PUBLIC_API_URL`. `/analisis` redirects here.
- `/label`: the labeling tool of handoff idea 1 (`lib/labels.ts` writes the CSV), for the team; no public page links to it.
- Samples are built from `data/examcheat/` by trimming with ffmpeg, `python -m ml run --backend option1`, and re-encoding to 1280 px, 30 fps H.264 (`docs/README.md`, Samples).

### Evaluation and Calibration

- Labels: one row per (video, track, second), track numbers from an option 1 run. Behaviors: `lihat_bawah_meja`, `baca_contekan`, `intip`, `jam_pintar`, `ponsel`, `lainnya`, and `normal` for normal rows.
- Option 1 predictions join labels on (video, track, second). Models that detect people themselves join through the boxes of the labeled tracks in the reference option 1 run, Hungarian IoU of at least 0.5 per second.
- Reported: F1-macro, AUC, false alarms per person-minute (flagged seconds labeled normal per minute of labeled person-time), CI90 by person, and unmatched detections.
- Calibration: Platt scaling and the F1-macro threshold fit on calibration videos, then scored on the other videos.

### Hosting

- `web/` on Vercel: https://spotter-koica.vercel.app (project `spotter`, Root Directory `web`, connected to `veinsan/spotter`): every push to `main` builds and deploys production. A host with a stable HTTPS address can be set once as `NEXT_PUBLIC_API_URL` in the Vercel project settings, then redeployed: the value is baked in at build time.
- The API runs on the team's RTX 5060 Ti PC (decided on 2026-12-19, Q-02). `scripts/serve-gpu.ps1` creates `.venv` with PyTorch for CUDA 12.8 on the first run (or takes `-Python` for an existing env), starts uvicorn on localhost with `SPOTTER_PRELOAD=option1` and `SPOTTER_MAX_MB=95`, opens a Cloudflare quick tunnel, waits until health answers over the public address, and prints the judge link and the access code. A quick tunnel gets a new address on every run, so the web app takes the server from the link instead of the build, and accepts only `https://*.trycloudflare.com` or the build's address. Quick tunnels refuse bodies over 100 MB and come without an uptime promise.
- The Docker images stay for a GPU VM later: option 1 and hybrid need a CUDA host (`api/Dockerfile.gpu`, weights mounted at `/app/models`); YOWOv3 alone can run on the CPU image. A VM host needs TLS through a domain with Caddy or through Cloudflare Tunnel, because browsers block HTTP calls from an HTTPS page.
- `SPOTTER_CORS_ORIGINS` lists `https://spotter-koica.vercel.app`; `SPOTTER_ACCESS_CODE` stays in the host's environment (`.env.example` lists every variable). Behind a proxy, set uvicorn's `FORWARDED_ALLOW_IPS` to the proxy address so the wrong-code limit counts each client.
- Security headers: the API sends `Cache-Control: no-store`, a `default-src 'none'` CSP, HSTS, `nosniff`, and `no-referrer`, and serves no `/docs`. The web app sends a CSP (scripts only from itself; connections to itself, Cloudflare quick tunnels, and `NEXT_PUBLIC_API_URL`), HSTS, `nosniff`, `X-Frame-Options: DENY`, a referrer policy, and a permissions policy from `web/next.config.ts`, which also redirects `spotter-three-tau.vercel.app` to the current domain.

## Rules From the Runs

From `handoff.md` section 5, binding for every evaluation:

- Test participants never enter training, validation, or any configuration choice. The test evaluation runs once, at the end.
- Thresholds come from data outside the test set. Inner validation on participants the teacher has seen is too optimistic for picking a threshold.
- A student scored with true boxes is compared only with option 1 scored with true boxes.
- Synthetic scenes that contain test participants never become training data.
- Seed 42, one run per variant, bootstrap intervals by participant.

## Known Limits

From `handoff.md` section 6: real video has no per-person labels; synthetic scenes make detection too easy (recall 100% there, 31% to 60% for small people in real video with y1); the real test videos share rooms and sessions with the training videos; YOWOv3 trails by 0.04 to 0.08 AUC on large people; ExamCheat people are large (median 170 to 240 px), so CCTV conditions under 96 px are barely covered; one fold, one seed, six test participants.

## Implementation Plan

| ID | Step | Depends on | Completion criteria |
| --- | --- | --- | --- |
| A-01 | Repository guards: `.gitignore`, `pyproject.toml`, `.env.example` | None | Weights, data, and secrets are ignored; `pytest` finds the package |
| A-02 | Video sampling | A-01 | Tests at 25, 30, and 60 fps get the nearest source frame for each of the 30 frames per second |
| A-03 | Pose with tiles | A-01 | Tile grid covers the frame; on `bus.jpg`, YOLO26n-pose finds the same 4 people with and without 480 px tiles |
| A-04 | Tracker | A-01 | Tests: IDs survive movement, a track lost for more than 2 updates is replaced, small people match by center distance, people under 10 frames are not scored |
| A-05 | Crops and gray-out | A-01 | Tests: square clipping, size rules, fallbacks, own box kept, RGB order |
| A-06 | Teacher module | A-05 | Tests on the random miniature: logits shape, `grid_pos` for small crops, `top.*`/`cls.*` weights round trip |
| A-07 | Option 1 backend | A-03, A-04, A-06 | A 2-second video of `bus.jpg` gives 4 tracks with stable IDs through `analyze` |
| A-08 | YOWOv3 ONNX backend | A-01 | Tests: clip sampling, padding, decoding, NMS |
| A-09 | Hybrid backend | A-07, A-08 | Test: a 200 px person gets a teacher score, a 50 px person keeps the YOWOv3 score |
| A-10 | Hysteresis | A-01 | Test: on after 2 s, off after 3 s, reset on a gap |
| A-11 | Teacher parity with the handoff runs | A-07, Q-03 | `docs/skills/parity-check/SKILL.md` passes on the held-out real videos |
| B-01 | Jobs API | A-07 | Tests: job flow, 401, 415, 422, 503, 404, 429 after 10 wrong codes, security headers; live check of health, CORS, and 401 |
| B-02 | Docker images | B-01 | `docker build` succeeds for both images and `GET /v1/health` answers |
| B-03 | API host on the team's GPU PC | B-01, Q-02 | `scripts/serve-gpu.ps1` prints a link whose upload finishes on the production site |
| B-04 | CI | Q-05 | The workflow passes on the first push |
| C-01 | Web scaffold and tokens | None | `npm run build` passes |
| C-02 | Landing page | C-01 | Every number on `web/app/page.tsx` has a `handoff.md` source in its top comment |
| C-03 | Monitoring page | C-01 | Builds and renders; the people to check now come first; the samples play with boxes; an upload through the panel finishes and plays with its result |
| C-04 | Label page | C-01 | Builds and renders; exported CSV loads with `spotter.labels.read` |
| C-05 | Sample clips and cached results | A-06 | Two or three ExamCheat or team clips with attribution and their results in `web/public/samples/` |
| C-06 | Vercel deploy | C-03, C-05 | Production URL plays the samples; `docs/skills/release-check/SKILL.md` passes; live upload once B-03 is done |
| D-01 | Label, kappa, and evaluation tooling | A-01 | Tests: CSV round trip, kappa, metrics, IoU join, CLI `eval` and `compare` |
| D-02 | Calibration tooling | D-01 | Test: Platt scaling moves the mean score toward the label rate |
| D-03 | Room-test tooling (`run`, `summary`, `compare`) | A-07 | `python -m ml run` writes a JSON per video and `predictions.csv` |
| D-04 | Label the 4 labeled V2 recordings and 5 to 10 V5 videos | C-04, A-11 | Label CSVs for every track of those videos |
| D-05 | Double labeling and kappa | D-04 | Two labelers on the same 20%; kappa recorded in `docs/TODO.md` |
| D-06 | Evaluate option 1, YOWOv3 y1 and y2, and hybrid on the labels; calibrate | D-04, R-02 | `ml/results/` holds `eval` and `calibrate` JSON per backend |
| D-07 | Room test on ExamCheat V3 and V4 | A-11, R-02 | `summary` and `compare` JSON for option 1 against YOWOv3 y2 on rooms not used in training |
| R-01 | Bring the research code into `ml/research/`: synthetic scene generator, student A and YOWOv3 training | Q-03 | The code runs its own smoke test here |
| R-02 | Export YOWOv3 y2 to the ONNX contract | R-01 | `spotter.yowo.Yowo` loads the file and finds people in a classroom clip |
| R-03 | Handoff idea 2A: RoIAlign head on YOWOv3 features, distilled from teacher logits | R-01 | AUC per height group on the synthetic test scenes, evaluated once |

## Order

A, B-01, C-01 to C-04, and D-01 to D-03 are done in code. Every remaining step needs a file from the GPU machine (Q-03), a GPU host (Q-02), Docker running, or the team's labeling time. The shortest path to a working public demo: Q-03, then A-11, R-02, B-02, B-03, C-05, C-06. The shortest path to ground-truth numbers: Q-03, then A-11, D-04, D-05, D-06.
