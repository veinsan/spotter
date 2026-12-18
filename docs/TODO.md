# Project Tasks

Status values are Pending, In progress, Blocked, and Done. Task IDs match `docs/ARCHITECTURE.md`. Q IDs are decisions or files only the owners can provide.

## Owner Decisions

| ID | Decision | Status | Next step or verification |
| --- | --- | --- | --- |
| Q-01 | Final presentation date | Pending | Sets which of the remaining steps fit before the final. |
| Q-02 | GPU host for option 1 and hybrid | Pending | Azure NC-series T4 VM if the subscription has GPU quota; otherwise a Vast.ai instance for the presentation window or the RTX 5060 Ti machine behind Cloudflare Tunnel. YOWOv3 alone can run on CPU (Azure Container Apps). |
| Q-03 | Files from the GPU machine | Pending | Copy to `models/`: the teacher fold file used in the multi-person runs (`teacher.safetensors`), YOWOv3 y1 and y2 checkpoints, the option 1 output on the 30 held-out real videos, and the research code (synthetic scene generator, student A and YOWOv3 training). |
| Q-04 | Questions for the organizer | Pending | (a) May the demo link stay public after the final (FAQ 10 and 101)? (b) The students were trained partly on ExamCheat-MultiV with teacher pseudo-labels, while the organizer's answer allows public datasets only to test the model: may they appear in the demo and on slides? (c) May a test set recorded by the team appear on slides? |
| Q-05 | Repository visibility, license, and Git remote | Pending | YOLO26 is AGPL-3.0: a network service that uses it must offer its source to users. ExamCheat frames are CC BY-SA 4.0. |
| Q-06 | Confirm the proposals | Pending | Upload limits (300 MB, 60 s), result retention (1 hour), queue size (3), tile size for small people, gray-out keeping the person's own box, hybrid pose on the 10 teacher frames, minimum kappa, sidebar width and `page-title` style. |

## Tasks

| ID | Task | Status | Next step or verification |
| --- | --- | --- | --- |
| A-01 | Repository guards | Done | `.gitignore`, `pyproject.toml`, `.env.example`, `.dockerignore` written. |
| A-02 | Video sampling | Done | `pytest`: nearest-frame mapping at 25, 30, and 60 fps. |
| A-03 | Pose with tiles | Done | YOLO26n-pose on `bus.jpg` (ultralytics asset): 4 people on the full frame and 4 with 480 px tiles, after removing partial boxes at tile borders. |
| A-04 | Tracker | Done | `pytest`: ID survival, loss after 2 updates, small-person fallback, 10-frame minimum. |
| A-05 | Crops and gray-out | Done | `pytest`: clipping, size rules, fallbacks, own box kept, RGB order. |
| A-06 | Teacher module | Done | `pytest` on the random miniature: logits shape, `grid_pos`, weights round trip. Real weights not loaded yet (Q-03). |
| A-07 | Option 1 backend | Done | `analyze` on a 2-second `bus.jpg` video with YOLO26n-pose and the miniature teacher: 4 tracks, same IDs both seconds, 2,369 ms per video second on this laptop's CPU. |
| A-08 | YOWOv3 ONNX backend | Done | `pytest`: clip sampling, padding, decoding, NMS. No exported model yet (R-02). |
| A-09 | Hybrid backend | Done | `pytest` with a fake YOWOv3: 200 px person to the teacher, 50 px person keeps the YOWOv3 score. |
| A-10 | Hysteresis | Done | `pytest`: on after 2 s, off after 3 s, reset on a gap. |
| A-11 | Teacher parity with the handoff runs | Blocked | Waits for Q-03. Then run `docs/skills/parity-check/SKILL.md`. |
| B-01 | Jobs API | Done | `pytest` job flow and errors; live: `/v1/health` answers, CORS allows only the listed origin, a job without the code gets 401. |
| B-02 | Docker images | Blocked | `api/Dockerfile` and `api/Dockerfile.gpu` written; Docker Desktop is not running on this laptop, so neither image was built. |
| B-03 | API host | Blocked | Waits for Q-02 and B-02. |
| B-04 | CI | Blocked | `.github/workflows/ci.yml` written; runs after the remote exists (Q-05). |
| C-01 | Web scaffold and tokens | Done | `npm run build` passes with Next.js 16.5.3 and TypeScript strict. |
| C-02 | Beranda | Done | Rendered by `next start`; every table names its section of `handoff.md`. |
| C-03 | Analisis | In progress | Builds and renders. Browser check with a real result waits for A-11. |
| C-04 | Label page | In progress | Builds and renders. Browser check of a full labeling session pending. |
| C-05 | Sample clips and cached results | Blocked | Waits for A-11; ExamCheat clips need the CC BY-SA attribution. |
| C-06 | Vercel deploy | Blocked | Waits for C-03, B-03, and the remote (Q-05). |
| D-01 | Label, kappa, and evaluation tooling | Done | `pytest`: CSV round trip, kappa, metrics, IoU join, CLI `eval` and `compare`. |
| D-02 | Calibration tooling | Done | `pytest`: Platt scaling moves the mean score toward the label rate. |
| D-03 | Room-test tooling | Done | `python -m ml run`, `summary`, `compare` in place. |
| D-04 | Label V2 and V5 videos | Pending | Needs option 1 tracks for those videos (A-11), then the team labels on `/label`. |
| D-05 | Double labeling and kappa | Pending | Two labelers on the same 20%, then `python -m ml kappa`. |
| D-06 | Evaluate backends on labels and calibrate | Blocked | Waits for D-04 and R-02. |
| D-07 | Room test on ExamCheat V3 and V4 | Blocked | Waits for A-11, R-02, and a GPU. |
| R-01 | Research code into `ml/research/` | Blocked | Waits for Q-03. |
| R-02 | Export YOWOv3 y2 to the ONNX contract | Blocked | Waits for R-01. |
| R-03 | RoIAlign head on YOWOv3 features (idea 2A) | Blocked | Waits for R-01. |
