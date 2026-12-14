# Architecture: SPOTTER Demo

This plan turns `docs/PRD.md` into tasks. No code exists yet, so every component below is planned. Facts about the model come from `notebooks/KOICA_notebook.ipynb` in the dataslayer repository and from the outputs of its Kaggle T4 x2 run.

## Approaches Considered

| Approach | Delivers | Trade-off | Decision |
| --- | --- | --- | --- |
| Web demo on the teacher only | An upload page backed by the five-fold teacher on a GPU host | Shortest path to something judges can try. Needs a GPU host for every demo, and leaves the latency question of the MLOps slide open | Kept as phases A to C |
| Distillation only | A CPU student with measured accuracy and latency, shown on slides | Answers the cost and latency question, but gives judges nothing to try | Kept as phase E |
| Phased hybrid | The teacher inference core, an external evaluation, a two-page web demo, then SPOTTER-Lite behind the same API once it passes a fold-0 gate | The most total work. Each phase leaves a result the deck can use, and the gate stops the student work early if it fails | Chosen |

The laptop that holds this repository has an Intel Arc GPU and no NVIDIA GPU, so the teacher cannot run on it during the presentation. SPOTTER-Lite on CPU can, which gives the live demo an offline fallback.

Options for the student:

| Option | Fit for this task | Decision |
| --- | --- | --- |
| YOLOv3 as the student | An object detector that outputs boxes. The training data has video-level labels and the team's per-second `y_v6` labels, no boxes, and the teacher outputs a 9-class distribution per second | Rejected |
| YOLO26n-pose | Same family as the teacher's YOLO26m-pose ROI stage, and light enough for CPU | Used for SPOTTER-Lite's ROI stage |
| Pose keypoints with a small temporal model | The cheapest option. In the KOICA run's probing on 1,801 clips, a linear probe on pose features reached AUC 0.7975 against 0.8751 for frozen V-JEPA 2 | Not the main student |
| MobileNetV3-Large with temporal shift on the three crops | ImageNet weights from torchvision, light enough for CPU, and keeps the teacher's crops and clip layout | Chosen default (proposal, Q-06) |
| Small video models (S3D, Video Swin-T) | Trained on hard labels in the dataslayer runs: S3D reached F1 nested 0.7171 and AUC 0.8039, Video Swin-T 0.7905 and 0.8909 (`eda/FINDINGS.md` sections 103 and 104) | Not chosen |
| A YOLO classification backbone in the frame-encoder slot | Possible if the team wants the YOLO family. Ultralytics models are AGPL-3.0 | Optional variant in the E-04 pilot |

Supabase is not used. The demo stores no video or result beyond a short in-memory window, and the access code limits who can start a GPU job.

## Technical Stack

| Area | Choice |
| --- | --- |
| Frontend | Next.js App Router with TypeScript, CSS variables from `docs/DESIGN.md`, SVG charts |
| API | FastAPI and Uvicorn in Docker |
| Teacher inference | PyTorch, transformers 5.23.0, ultralytics 8.4.215 (YOLO26m-pose), on GPU |
| SPOTTER-Lite inference | ONNX Runtime on CPU, with YOLO26n-pose exported to ONNX |
| Video | ffmpeg for decoding and 30 fps resampling, OpenCV for resizing and the JPEG round trip |
| Database | None (PRD section 7) |
| Web hosting | Vercel |
| SPOTTER-Lite API hosting | Azure Container Apps on CPU (proposal, Q-02) |
| Teacher API hosting | Pending (Q-02): an Azure NC-series T4 VM if the subscription has GPU quota, otherwise a Vast.ai instance during the presentation window or a team GPU machine behind Cloudflare Tunnel |
| GPU jobs on competition data | Kaggle with the competition data attached, or a Vast.ai instance, as in the dataslayer runs |
| CI | GitHub Actions running `pytest` and `npm run build` (B-04, after the remote exists) |

## System Structure

### Components

- **`spotter/`** is the Python package that `api/` and `ml/` both import, so the demo, the parity check, the external evaluation, and distillation run the same code.
  - `config.py` holds the KOICA constants and model metadata.
  - `video.py` decodes a file with ffmpeg, resamples it to 30 fps, letterboxes it to 640x360 with `INTER_AREA`, round-trips each frame through JPEG quality 95, and cuts consecutive 30-frame sequences, dropping a trailing part shorter than 30 frames.
  - `pose.py` runs YOLO26m-pose on every frame for the teacher and YOLO26n-pose on frames 0, 3, ..., 27 for SPOTTER-Lite.
  - `roi.py` computes the body, hands, and head ROIs of a sequence with the KOICA rules.
  - `teacher.py` runs the five fold models and computes P(cheat).
  - `student.py` runs the SPOTTER-Lite ONNX session.
  - `guard.py` applies the scope checks.
  - `explain.py` computes the crop occlusion.
- **`api/`** is a FastAPI app with an in-process job queue and one worker per loaded model.
- **`web/`** is the Next.js app with two routes: `/` (Beranda) and `/analisis` (Analisis).
- **`ml/`** holds offline jobs: weight retrieval, the parity check, the external evaluation, and distillation.

### Teacher Pipeline From the KOICA Notebook

| Stage | KOICA setting | Notebook location |
| --- | --- | --- |
| Frame format | 640x360, `cv2.INTER_AREA`, JPEG quality 95 (the test format, FAQ 73) | Settings cell; section 4.2 |
| Pose | YOLO26m-pose on every frame, as an RGB tensor of 640x384 with 12 px of padding above and below; keypoint confidence 0.3 | Settings cell; section 4.2 |
| ROI per sequence | Body: person boxes plus a 15% margin. Hands: wrist trajectory plus a 30% margin, side at least 0.55 of the body crop. Head: nose, eye, and ear trajectory plus a 60% margin, side at least 0.40 of the body crop | Settings cell; section 4.4 |
| Crops | Body 192 px, hands 256 px, head 192 px | Settings cell (`CANDIDATES`) |
| Clips | Three interleaved 10-frame clips (frames 0, 3, ..., 27; 1, 4, ..., 28; 2, 5, ..., 29), with logits averaged inside the sequence | Sections 1.5 and 13 |
| Encoder | `facebook/vjepa2-vitl-fpc16-256-ssv2` at revision `4aa02df83918538fc21cfaf576382fa20e489a80`. The 16 lower blocks are frozen and shared by all folds; each fold has its own 8 upper blocks, final layer norm, pooler, and 9-class classifier | Settings cell; section 9, `frozen_batched` |
| Cheat logit | `logsumexp` of the cheat-class logits minus `logsumexp` of the normal and Neutral logits | Section 9, `cheat_logit` |
| Ensemble | Five fold files, `hd0_s42_f0.safetensors` to `hd0_s42_f4.safetensors` (1.50 GB in total, 16-bit), and `models/config.json`, averaged as the test prediction section does | Sections 11 and 13 |
| Threshold | 0.39, chosen on OOF against `y_v6` | Section 13 output |
| Classes | Normal: Checking_Smartwatch, Looking_Around, Thinking, Writing_Answers. Cheat: Looking_Under_the_Desk, Reading_Hidden_Notes, Repeated_Peeking, Using_Smartwatch. Plus Neutral | Settings cell |
| Subject folds | Fold 0: 3, 7, 9, 10, 21, 22. Fold 1: 8, 13, 14, 17, 18. Fold 2: 1, 2, 11, 16, 23. Fold 3: 4, 15, 19, 24, 25. Fold 4: 5, 6, 12, 20, 26 | Section 2.5 output |

The demo adds two outputs that the notebook does not produce for test sequences: the most likely behavior (the argmax of the 9-class probabilities averaged over clips and folds) and the crop occlusion of flagged seconds.

### Data Flow

1. The judge opens `/analisis`, enters the access code once, and picks a sample clip or a file. The browser keeps the file for playback.
2. The browser posts the file to `POST /v1/jobs` over HTTPS with the `X-Access-Code` header. Vercel never handles the upload.
3. The API writes the upload to a temporary file, decodes it with `spotter.video`, deletes the file, and queues the job.
4. The worker runs pose, the scope guard, the ROIs, the crops, and the model on each 1-second sequence, then occlusion on flagged seconds, and updates the job progress after each second.
5. The browser polls `GET /v1/jobs/{job_id}` every second and draws the results when the status is `done`.
6. The API drops a result 1 hour after the job finishes (proposal, Q-06).

### API Contract

| Method and path | Request | Response |
| --- | --- | --- |
| `GET /v1/health` | None | Status, loaded models, library versions, and weight SHA256 values |
| `POST /v1/jobs` | Multipart `file`, form field `model` (`teacher` or `student`), header `X-Access-Code` | `202` with `job_id`. `401` for a wrong code, `413` for a file over 100 MB, `415` for an unsupported type, `422` for a duration under 1 s or over 60 s, `429` when the queue is full, `503` when the model is not loaded |
| `GET /v1/jobs/{job_id}` | Header `X-Access-Code` | `status` (`queued`, `running`, `done`, or `failed`), `progress`, and `result` when done. `404` for an unknown or expired job |
| `GET /v1/stats` | Header `X-Access-Code` | Counts since start: jobs, seconds, out-of-scope seconds by reason, and mean latency per stage |
| `POST /v1/live` | Stretch (E-08). Multipart with the 10 JPEG frames 0, 3, ..., 27 of one second | The result for that second from SPOTTER-Lite |

The upload limits (100 MB, 1 to 60 s) and the queue size (one running job and three queued per model) are proposals (Q-06).

A finished job returns this shape. The values are illustrative. `behavior_probs` holds all nine classes, and each ROI is `[x, y, side, side]` in pixels of the 640x360 frame.

```json
{
  "model": {"name": "teacher", "version": "koica-hd0-s42-11ep", "threshold": 0.39},
  "video": {"duration_s": 15.4, "fps_in": 29.97, "seconds": 15, "dropped_frames": 12},
  "seconds": [
    {"t": 0, "status": "ok", "p_cheat": 0.12, "flag": false,
     "behavior": "Writing_Answers", "behavior_probs": {"Writing_Answers": 0.81, "Neutral": 0.11},
     "rois": {"body": [212, 40, 300, 300], "hands": [260, 180, 166, 166], "head": [300, 52, 120, 120]},
     "occlusion": null},
    {"t": 7, "status": "ok", "p_cheat": 0.93, "flag": true,
     "behavior": "Using_Smartwatch", "behavior_probs": {"Using_Smartwatch": 0.86, "Checking_Smartwatch": 0.07},
     "rois": {"body": [210, 42, 302, 302], "hands": [255, 176, 170, 170], "head": [298, 50, 122, 122]},
     "occlusion": {"body": -0.09, "hands": -0.42, "head": -0.05}},
    {"t": 14, "status": "out_of_domain", "reason": "hands_not_visible"}
  ],
  "timing_ms": {"decode": 1800, "pose": 15000, "model": 23000, "explain": 6000}
}
```

### Scope Guard

The training videos show one seated person with the upper body, hands, and head in view. For each 1-second sequence, `spotter.guard` returns `out_of_domain` with a reason, and no score, when:

- `no_person`: no person box in more than 20% of the frames;
- `multiple_people`: a second person box larger than 30% of the main box in more than 20% of the frames;
- `hands_not_visible`: no wrist keypoint with confidence of at least 0.3 in more than half of the frames;
- `head_not_visible`: no nose, eye, or ear keypoint with confidence of at least 0.3 in more than half of the frames.

These thresholds are proposals. A-06 calibrates them so that at least 99% of the training seconds pass (Q-06).

### Explanation

For each flagged second, `spotter.explain` replaces one crop at a time with gray (value 128), keeps the other two, and reports the change in P(cheat), as the notebook's occlusion section (15.5) does. In the KOICA run, hiding the hands crop lowered P(cheat) on positive fold-0 clips by 0.417 on average and turned 55.9% of true positives negative; the body crop gave 0.087 and the head crop 0.048. Occlusion adds three forward passes per flagged second, so it runs only on flagged seconds. The web app draws the ROIs over the paused video from the returned coordinates, so the API sends no images.

### Hosting Topology

- `web/` on Vercel serves the pages, `content/model-card.json`, and the cached sample results.
- The browser calls the API directly over HTTPS. Browsers block HTTP calls from an HTTPS page, so a VM host needs TLS, either through a domain with Caddy or through Cloudflare Tunnel.
- CORS allows only the Vercel production domain and `http://localhost:3000`.
- The access code lives in the `SPOTTER_ACCESS_CODE` environment variable on the API host. The web app asks for it once and keeps it in `sessionStorage`.
- Each job writes one JSON log line with the job id, model version, number of seconds, out-of-scope counts by reason, and stage timings. It holds no file names and no frames.
- Fallbacks for the presentation: the cached sample results render without any API, and once SPOTTER-Lite exists the laptop can run `web/` and the CPU API locally.
- The deck's MLOps slide describes another target: an on-campus edge server that reads the room cameras over the local network. The cloud demo shows the pipeline, not that deployment.

### Model Files

| File | SHA256 |
| --- | --- |
| `models/teacher/hd0_s42_f0.safetensors` to `hd0_s42_f4.safetensors` | Pending (A-02) |
| `models/teacher/config.json` | Pending (A-02) |

## Distillation Design (SPOTTER-Lite)

SPOTTER-Lite must run on CPU within the latency target and keep as much of the teacher's ranking as possible. It learns only from competition train data and the teacher's outputs.

- **Teacher:** the five KOICA fold models.
- **Data:** the 416 training videos from 26 subjects. External data is never used for training.
- **Folds:** the five subject folds of the KOICA run, so student and teacher scores compare clip by clip.
- **Windows:** 30-frame windows every 15 frames in each training video, about 30 per video and 12,500 in total (estimate).
- **Teacher labels:** every window gets 9-class logits from all five fold teachers, each averaged over the three interleaved clips. The student for fold k learns from the fold-k teacher only, on windows of subjects outside fold k. That teacher never saw fold k, so nothing about the fold-k subjects reaches the fold-k student. The deployed student learns from the mean of the five teachers on all 26 subjects.
- **Labeling cost:** test prediction in the KOICA run took about 0.15 s of T4 x2 time per sequence and model (19.1 minutes for 1,515 sequences and 5 models). Labeling 12,500 windows with five teachers takes about 2.6 hours on T4 x2 (estimate), plus decoding and pose for the training videos, which took 36 minutes in the KOICA run.
- **Input:** YOLO26n-pose on frames 0, 3, ..., 27 of each sequence, the KOICA ROI rules, and the teacher's crop sizes (body 192, hands 256, head 192), giving 10 frames per crop.
- **Model (proposal, Q-06):** MobileNetV3-Large with ImageNet weights from torchvision, shared by the three crops, with a temporal shift of one eighth of the channels at the start of each inverted residual block. For each crop, global average pooling per frame, then the mean and the maximum over the 10 frames. The three crop vectors are concatenated, passed through dropout 0.2, and mapped to the 9 classes. P(cheat) uses the teacher's formula.
- **Loss (proposal, Q-06):** `L = a * T^2 * KL(teacher_T || student_T) + (1 - a) * L_hd0`, with `a = 0.7` and `T = 2`. `L_hd0` is the notebook's soft 9-class cross-entropy plus its per-video MIL term on `y_v6`.
- **Training (proposal, Q-06):** 8 windows per video per epoch at random offsets, the notebook's ROI shift, scale, and color augmentation, AdamW with a cosine schedule, and 30 epochs fixed before the pilot.
- **Evaluation:** the notebook's `evaluate`: F1 nested, AUC, and CI90 from bootstrapping subjects, against `y_v6`, on validation sequences at offset 0 without augmentation.
- **Gate, written before the pilot:** on fold 0, the student trained with teacher labels reaches an AUC of at least 0.88, and pose plus student take at most 1.0 s per 1-second sequence on 4 CPU threads with ONNX Runtime. The KOICA teacher reached AUC 0.9553 on fold 0. The pilot also trains the same student without teacher labels to measure what distillation adds. If the gate fails, the team records the negative result, keeps the demo on the teacher, and decides whether to try one more backbone.
- **Deployment:** the all-subject student uses the threshold chosen on the five-fold student OOF, the rule the teacher follows. Known risk: the dataslayer runs found that V-JEPA models predicted fewer positives on test than in OOF (`eda/FINDINGS.md` section 104), so the student's threshold may shift on new people.

## External Evaluation Design

Public datasets test the teacher, and later SPOTTER-Lite, outside the competition data. They are never used for training, threshold choice, or model choice. Every sequence goes through the same `spotter` pipeline and scope guard, and the threshold stays 0.39.

| Dataset | Contents | Question | Status |
| --- | --- | --- | --- |
| OEP, Online Exam Proctoring (MSU CV Lab, https://cvlab.cse.msu.edu/oep-dataset.html) | Webcam videos of 24 examinees, 15 of whom were asked to cheat, with cheating time intervals. The page asks users to cite Atoum et al., "Automated Online Exam Proctoring", IEEE Transactions on Multimedia | Does the teacher flag annotated cheating in a webcam setting, and how much of the video does the scope guard reject? | Terms and access to verify (D-01) |
| NTU RGB+D (ROSE Lab, access by request) | Indoor actions filmed from several viewpoints by many people. Candidate classes: check time (from watch), writing, reading, reach into pocket, play with phone/tablet, type on a keyboard | How often does it flag normal desk actions of new people in new rooms, and how does it react to phone use, a cheat-like action absent from training? | Access, terms, and class list to verify (D-01) |
| Cheating Scenario Dataset in Online Exam (Mendeley Data, DOI 10.17632/mjrfmvsh7d.1) | About 15,051 images extracted from video, 13 classes | None: single images cannot form 30-frame sequences | Not used |
| Students suspicious behaviors detection dataset (Mendeley Data, DOI 10.17632/39xs8th543.1) | 5,500 tabular records, no images | None | Not used |
| CCTV-based examination malpractice detection dataset (IEEE DataPort) | CCTV images and frames of exam rooms | Access is limited to institutional subscribers | Not used unless ITB has access |

Protocol:

- OEP labels: a second counts as cheating when at least 15 of its 30 frames fall inside an annotated interval (proposal, Q-06, after the dominant-behavior rule of FAQ 63.1).
- `ml/results/external/oep.json` and `ml/results/external/ntu.json` hold the number of seconds, out-of-scope seconds by reason, and the P(cheat) distribution. OEP adds AUC and F1 at 0.39 on in-scope seconds; NTU adds the flag rate per class.
- Slides show frames from a dataset only if its terms allow it (D-01 records this).

## Implementation Plan

| ID | Step | Depends on | Completion criteria |
| --- | --- | --- | --- |
| A-01 | Repository guards: `.gitignore` and `pyproject.toml` | None | `git status` treats `models/`, `data/`, and `.env*` as ignored; `pip install -e .` installs `spotter` |
| A-02 | Retrieve the KOICA run output | Q-03 | `models/teacher/` holds the five fold files and `config.json`, `test_probs.csv` sits beside them, and the Model Files table lists their SHA256 values |
| A-03 | Port preprocessing and the teacher to `spotter/` | A-01, A-02 | `spotter.teacher.predict_sequence` returns P(cheat) and nine class probabilities for a synthetic 30-frame sequence on CPU, and `spotter/config.py` matches the KOICA Settings cell |
| A-04 | Parity check | A-03 | `docs/skills/parity-check/SKILL.md` passes on 64 test sequences, the result is in `docs/TODO.md`, and the PyTorch version is pinned |
| A-05 | Video normalization | A-03 | `pytest`: a synthetic 10.5 s clip at 25 fps and 1280x720 gives 10 sequences of 30 frames at 640x360, and a portrait clip comes out letterboxed |
| A-06 | Scope guard | A-03 | Run on Kaggle or Vast, the thresholds keep at least 99% of training seconds in scope; synthetic empty and two-person sequences return `out_of_domain` with the matching reason |
| A-07 | Occlusion explanation | A-03 | Run on Kaggle on the fold-0 clip subset of notebook section 15.5, the mean drop per crop matches the KOICA run output (body 0.087, hands 0.417, head 0.048) within 0.01 |
| B-01 | Jobs API | A-05, A-06, A-07 | `pytest` with a synthetic video: a job reaches `done` with the documented schema; a wrong code gives 401, a file over the limit 413, a clip over 60 s 422, and a full queue 429 |
| B-02 | Docker images | B-01 | The GPU and CPU images build, and `GET /v1/health` lists versions and weight hashes |
| B-03 | Teacher host | B-02, Q-02 | The API answers over HTTPS from the Vercel domain, and a 15-second team clip finishes within the PRD target |
| B-04 | CI | B-01, C-01, Q-05 | GitHub Actions runs `pytest` and `npm run build` on every push to `main` |
| C-01 | Scaffold `web/` | None | Next.js App Router with TypeScript strict, the DESIGN.md tokens as CSS variables in `app/globals.css`, Poppins through `next/font/google`, and a passing `npm run build` |
| C-02 | Beranda page | C-01 | The model card renders from `web/content/model-card.json`, and every number in it has a `source` field |
| C-03 | Analisis page | C-01 | With the schema example, and later the local API, the page shows upload, progress, the timeline with the threshold line, segments, and KPIs; clicking a bar moves the player to that second |
| C-04 | Explanation panel | C-03, A-07 | Selecting a flagged second draws the three ROIs over the paused frame and shows the occlusion bars with their caption |
| C-05 | Sample clips and cached results | C-03, B-01 | Two or three clips recorded by the team with consent from everyone filmed, their results cached as JSON, and those results render with the API stopped |
| C-06 | Deploy `web/` to Vercel | C-03, B-03 | The production URL analyzes a team clip through the HTTPS API, and `docs/skills/release-check/SKILL.md` passes |
| D-01 | Verify external dataset terms and get the data | None | For OEP and NTU RGB+D, the terms, the citation, and whether frames may appear on slides are recorded in the External Evaluation Design section, and the data sits in `data/external/` |
| D-02 | External evaluation runner | A-04, A-06, D-01 | `ml/results/external/oep.json` and `ml/results/external/ntu.json` hold the protocol's numbers |
| D-03 | Slide with external results | D-02 | Every number on the slide matches a value in the D-02 files |
| E-01 | Teacher labels | A-04 | Logits from all five teachers for every window are stored untracked, and five random windows recomputed with `spotter.teacher` match within 1e-3 |
| E-02 | Student pose cache | A-03 | YOLO26n-pose keypoints for every frame of the 416 training videos are stored untracked |
| E-03 | Student model and training loop | E-01, E-02 | A run on 16 windows overfits them, and the ONNX export matches the PyTorch outputs within 1e-4 |
| E-04 | Fold-0 pilot and gate | E-03, Q-06 | The gate is written in `docs/TODO.md` before the run; fold-0 AUC and F1 for the runs with and without teacher labels, and the CPU latency, are recorded with pass or fail |
| E-05 | Five-fold student | E-04 passed | `ml/results/student_oof.json` holds OOF F1 nested, AUC, CI90 by subject, and errors per behavior, next to the teacher |
| E-06 | Final student, ONNX export, CPU benchmark | E-05 | The all-subject student and YOLO26n-pose run in ONNX, and the latency per 1-second sequence on the laptop CPU and on the Azure CPU target is recorded |
| E-07 | Serve SPOTTER-Lite | E-06, B-02 | Jobs with `model=student` run in the CPU image on Azure Container Apps, and the model card shows the student's numbers |
| E-08 | Webcam mode (stretch) | E-07, C-03 | The webcam tab shows per-second results at most 2 s behind the camera against a local CPU API |

## Order and Cut Line

A-01 to A-04 come first, because every later phase runs the teacher. C-01 and D-01 need nothing and can start at once. After A-04, phases C, D, and E run in parallel: C builds against the schema example, D waits for D-01, and E needs Kaggle or Vast GPU time.

Pending (Q-01): the final presentation date sets the cut line. If time runs short, finish in this order and stop where time ends: A, D, C with cached sample results, B, then E. E comes last because it costs the most GPU time and its gate may fail.
