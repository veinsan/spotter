# Project Tasks

Status values are Pending, In progress, Blocked, and Done. Task IDs match `docs/ARCHITECTURE.md`. Q IDs are decisions only the owners can make.

## Owner Decisions

| ID | Decision | Status | Next step or verification |
| --- | --- | --- | --- |
| Q-01 | Final presentation date | Pending | The owners state the date. It sets the cut line in `docs/ARCHITECTURE.md`. |
| Q-02 | Hosts for the teacher API (GPU) and the SPOTTER-Lite API (CPU) | Pending | Check the Azure subscription type and its NC-series T4 quota in one region. Without quota, choose a Vast.ai instance for the presentation window or a team GPU machine behind Cloudflare Tunnel. |
| Q-03 | Location of the KOICA run output | Pending | Give the Kaggle notebook slug for `kaggle kernels output`, or a local folder holding `models/` and `test_probs.csv` from that run. |
| Q-04 | Questions for the organizer | Pending | Ask whether the demo link may stay public after the final (FAQ 10 and 101), and whether a test set recorded by the team may appear on slides. |
| Q-05 | Repository visibility, license, and Git remote | Pending | YOLO26 is AGPL-3.0, so a network service that uses it must offer its source to users. A public GitHub repository covers this. |
| Q-06 | Confirm the proposals | Pending | Parity tolerance, scope-guard thresholds, upload limits, result retention, queue size, student model, loss, and gate, the OEP label rule, Python 3.11, npm, and the proposal tokens in `docs/DESIGN.md`. |

## Tasks

| ID | Task | Status | Next step or verification |
| --- | --- | --- | --- |
| A-01 | Repository guards | Pending | Add `.gitignore` for `models/`, `data/`, `.env*`, and caches, plus `pyproject.toml` for `spotter`. |
| A-02 | Retrieve the KOICA run output | Blocked | Waits for Q-03. Then download the files and record their SHA256 values in `docs/ARCHITECTURE.md`. |
| A-03 | Port preprocessing and the teacher to `spotter/` | Pending | Starts after A-01 and A-02. Read the notebook sections named in the Teacher Pipeline table. |
| A-04 | Parity check | Pending | Run `docs/skills/parity-check/SKILL.md` after A-03 and record the numbers here. |
| A-05 | Video normalization | Pending | Starts after A-03. |
| A-06 | Scope guard | Pending | Starts after A-03. Calibration needs a Kaggle or Vast session with the training data. |
| A-07 | Occlusion explanation | Pending | Starts after A-03. Verification needs a Kaggle session. |
| B-01 | Jobs API | Pending | Starts after A-05, A-06, and A-07. |
| B-02 | Docker images | Pending | Starts after B-01. |
| B-03 | Teacher host | Blocked | Waits for Q-02 and B-02. |
| B-04 | CI | Blocked | Waits for Q-05 (remote), B-01, and C-01. |
| C-01 | Scaffold `web/` | Pending | Can start now. Needs only `docs/DESIGN.md`. |
| C-02 | Beranda page | Pending | Starts after C-01. Metrics come from the KOICA run output with their sources. |
| C-03 | Analisis page | Pending | Starts after C-01 and builds against the schema example in `docs/ARCHITECTURE.md` until B-01 exists. |
| C-04 | Explanation panel | Pending | Starts after C-03 and A-07. |
| C-05 | Sample clips and cached results | Pending | The team records two or three clips, with consent from everyone filmed. Caching needs B-01. |
| C-06 | Deploy `web/` to Vercel | Pending | Starts after C-03 and B-03. |
| D-01 | Verify external dataset terms and get the data | Pending | Can start now: read the OEP page terms and request NTU RGB+D access. |
| D-02 | External evaluation runner | Pending | Starts after A-04, A-06, and D-01. |
| D-03 | Slide with external results | Pending | Starts after D-02. |
| E-01 | Teacher labels | Pending | Starts after A-04. Runs on Kaggle or Vast. |
| E-02 | Student pose cache | Pending | Starts after A-03. Runs on Kaggle or Vast. |
| E-03 | Student model and training loop | Pending | Starts after E-01 and E-02. |
| E-04 | Fold-0 pilot and gate | Pending | Waits for Q-06 to fix the gate, which is written here before the run. |
| E-05 | Five-fold student | Pending | Runs only if E-04 passes. |
| E-06 | Final student, ONNX export, CPU benchmark | Pending | Starts after E-05. |
| E-07 | Serve SPOTTER-Lite | Pending | Starts after E-06 and B-02. |
| E-08 | Webcam mode (stretch) | Pending | Starts after E-07 and C-03. |
