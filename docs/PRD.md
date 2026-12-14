# PRD: SPOTTER Demo

> **Status** Draft
> **Owners** Team KOICA (ITB): Riantama Putra (lead), Mochamad Fachri Alfaridzi, Laura Paula Gosal
> **Last updated** 2026-12-14

## 1. Problem Statement

Exam proctors watch many examinees at once and cannot check every second of every person. In the Data Slayer 4.0 data, cheating differs from normal behavior by small hand and head movements: Checking_Smartwatch is normal and Using_Smartwatch is cheating; Looking_Around is normal and Repeated_Peeking is cheating.

Team KOICA built SPOTTER for the competition. It labels each 1-second sequence of 30 frames as normal (0) or cheat (1). The final notebook, `notebooks/KOICA_notebook.ipynb` in the dataslayer repository, fine-tunes V-JEPA 2 ViT-L on body, hands, and head crops cut around YOLO26m-pose keypoints, and averages five subject-fold models. Its run on Kaggle T4 x2 reached OOF F1-macro 0.8792 with a nested threshold (CI90 by subject 0.8657 to 0.8921), AUC 0.9349, and threshold 0.39. Kaggle scored the submission 0.8693905 on the private leaderboard and 0.9037234 on the public one.

Three gaps remain before the final presentation:

- The model runs only inside a Kaggle notebook, so a judge cannot try it on a new video.
- It has no measurement on video outside the competition data (26 training subjects, 6 test subjects).
- It is slow for a live exam room. In the KOICA run, the five fold models predicted 1,515 test sequences in 19.1 minutes on two T4 GPUs, about 0.66 sequences per second per GPU, and YOLO26m-pose took another 25.7 minutes for the same sequences. One T4 cannot keep up with one camera at one sequence per second. The deck's MLOps slide (`ppt/build/live_overrides/slides/mlops.html` in dataslayer) puts this pipeline on one T4 edge server, and its dashboard mockup shows 30 examinees at 0.8 s latency.

The organizer allows a demo web app in the final presentation as added value outside the main criteria, and allows public datasets only to test the model, as additional information on slides. The final judging gives 30% to answering questions, 25% to problem analysis and the solution, 20% to a structured presentation, 20% to depth of understanding, and 5% to slide design, in a 10-minute presentation.

## 2. Goals

- **G1.** A judge picks a sample clip or uploads a short video and reads, for each second, P(cheat), the threshold, the label, the most likely behavior, and which crop drove a flag.
- **G2.** The team reports how the teacher behaves on public datasets, for one slide.
- **G3.** The team distills the teacher into SPOTTER-Lite, a CPU model, and reports its accuracy and latency next to the teacher on the same subject folds.
- **G4.** Stretch: a webcam mode runs SPOTTER-Lite live.

| Metric | Target |
| --- | --- |
| Teacher parity with the KOICA run on the same test sequences | Proposal (Q-06): maximum absolute P(cheat) difference of 0.02 on 64 sequences, and the same label at 0.39 on at least 63 of them |
| Teacher time for a 15-second upload on one T4-class GPU | Proposal (Q-06): at most 60 s |
| Training seconds the scope guard rejects | Proposal (Q-06): at most 1% |
| SPOTTER-Lite fold-0 gate | Proposal (Q-06): AUC of at least 0.88 on fold 0 against `y_v6`, and at most 1.0 s per 1-second sequence on 4 CPU threads, pose included |
| SPOTTER-Lite five-fold result | Reported next to the teacher (OOF F1 nested, AUC, CI90 by subject). No target |

## 3. Target Users

- **Judges:** the Data Slayer 4.0 final judges. They see the demo during the presentation and can open it afterward if the organizer allows a public link (Q-04).
- **Exam proctors:** the users of a real deployment. The demo shows their review step, with flagged seconds marked "Perlu dicek", and nothing more of their workflow.
- **Owners:** Team KOICA, who decide scope and approve releases.
- **Builders:** the team, working with Claude Code.

## 4. User Stories

1. As a judge, I want to analyze a sample clip with one click so that I can see the model work without recording anything.
   - **Acceptance criteria:** The Analisis page lists at least one clip recorded by the team. Selecting it shows the per-second timeline within the time target, or loads its cached result when the API is unreachable.
2. As a judge, I want to upload my own short video so that I can test the model on a person it never saw.
   - **Acceptance criteria:** An MP4, MOV, or WebM file of 1 to 60 seconds and at most 100 MB (proposal, Q-06) returns one result per full second, each with P(cheat), the 0.39 threshold, the label, and the most likely behavior. A file outside these limits gets a message in Bahasa Indonesia and starts no job.
3. As a judge, I want to see why a second was flagged so that I can judge whether the model looked at the right place.
   - **Acceptance criteria:** Selecting a flagged second draws the body, hands, and head boxes on the paused video and shows how much P(cheat) drops when each crop is hidden.
4. As a judge, I want the system to say when a video is outside its scope so that I do not read a guess as a verdict.
   - **Acceptance criteria:** A second with no person, more than one person, or no visible hands or head shows "Di luar cakupan" with the reason and no score.
5. As a team member, I want the teacher's numbers on public datasets so that one slide can answer whether it works outside the competition data.
   - **Acceptance criteria:** `ml/` writes one results file per dataset with the out-of-scope rate and the metrics its labels allow, and every number on the slide matches a value in those files.
6. As a team member, I want a distilled CPU model with its trade-off measured so that the MLOps slide states a latency the team measured.
   - **Acceptance criteria:** The fold-0 gate result is in `docs/TODO.md`. When the gate passes, five-fold OOF F1 nested, AUC, CI90, and CPU latency on named hardware are recorded. When it fails, the negative result is recorded and the demo stays on the teacher.
7. Stretch. As a judge, I want to point a webcam at myself so that I can see per-second flags live.
   - **Acceptance criteria:** The webcam tab shows a rolling per-second P(cheat) from SPOTTER-Lite at most 2 s behind the camera (proposal, Q-06).

## 5. Functional Requirements

- **FR-01:** The web app has two pages: Beranda (`/`) and Analisis (`/analisis`).
- **FR-02:** Beranda shows the model card: task, training data, KOICA run metrics, threshold, intended use, limitations, and the external evaluation results once they exist.
- **FR-03:** Analisis accepts an uploaded file or a sample clip and shows progress per processed second.
- **FR-04:** The API resamples a video to 30 fps, letterboxes it to 640x360, cuts consecutive 1-second sequences of 30 frames, and drops a trailing part shorter than 30 frames.
- **FR-05:** For each sequence, the API returns a status (`ok`, or `out_of_domain` with a reason) and, when the status is `ok`, P(cheat), the label at the model threshold, the nine class probabilities, and the three ROIs.
- **FR-06:** For each flagged second, the API returns the change in P(cheat) when each crop is replaced by gray (value 128), the occlusion method of the KOICA notebook.
- **FR-07:** The timeline draws one bar per second, marks bars at or above the threshold, draws the threshold line, and moves the video player to a second when its bar is clicked.
- **FR-08:** The page groups consecutive flagged seconds into segments, for example "Detik 6 sampai 14: Using Smartwatch".
- **FR-09:** Every result view shows "Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas."
- **FR-10:** The API refuses jobs without the correct access code.
- **FR-11:** The web app renders cached results for the sample clips when the API is unreachable.
- **FR-12:** The API serves the teacher, and serves SPOTTER-Lite after it passes its gate. When both are available, the judge picks the model on the Analisis page.
- **FR-13:** `ml/` runs the external evaluation through the same `spotter` pipeline and writes a results file per dataset.
- **FR-14:** `ml/` produces fold-matched teacher labels, trains SPOTTER-Lite per fold, and exports it to ONNX.
- **FR-15:** Stretch: the Analisis page has a webcam tab that sends one second of frames per request to SPOTTER-Lite.

## 6. Non-Functional Requirements

- **Competition data:** the competition terms forbid spreading the dataset or using it outside the competition (dataslayer `docs/constraint.md`, prohibitions 5 and 15). Competition videos, frames, labels, and test sequences never appear in this repository, the web app, sample clips, logs, or any third-party API. Steps that read competition data (parity check, teacher labels, student training) run on Kaggle with the competition data attached or on a GPU machine the team rents or owns, as the dataslayer runs did.
- **External data:** public datasets serve evaluation only. No training, threshold choice, or model choice uses them.
- **Privacy:** the API deletes an upload right after decoding it, keeps results in memory for at most 1 hour (proposal, Q-06), and logs no file names or frames.
- **Parity:** `spotter/` holds the only copy of the preprocessing and model code, shared by `api/` and `ml/`. A change to it reruns the parity check before any deploy.
- **Reproducibility:** library versions match the KOICA run: transformers 5.23.0, ultralytics 8.4.215, and V-JEPA 2 `facebook/vjepa2-vitl-fpc16-256-ssv2` at revision `4aa02df83918538fc21cfaf576382fa20e489a80`. Weight files are recorded with SHA256.
- **Performance:** the targets in section 2.
- **Security:** the API uses HTTPS, because browsers block HTTP calls from the HTTPS pages on Vercel. CORS allows only the web app's domains. The access code lives in an environment variable. Each model runs one job at a time with at most three queued (proposal, Q-06).
- **Licensing:** YOLO26 (Ultralytics) is AGPL-3.0, and the API exposes it over a network, so the service source must be available to its users. Pending: the owners decide repository visibility and license (Q-05).
- **Layout:** both pages work at widths from 360 px to 1440 px.
- **Language:** UI text is in Bahasa Indonesia.

## 7. Scope

- **In scope:** phases A to E of `docs/ARCHITECTURE.md`: the teacher inference package with its parity check, video normalization, the scope guard, occlusion explanation, the jobs API, Docker images, the two-page web app with cached sample results, the external evaluation, and SPOTTER-Lite with its fold-0 gate and CPU serving.
- **Stretch:** the webcam mode (FR-15).
- **Out of scope:** live RTSP feeds from exam-room cameras, tracking several people in one frame, Prometheus and Grafana, user accounts and Supabase (the demo stores no video or history, and the access code limits who can start a job), storing uploads or result history, inference in the browser, mobile apps, retraining the teacher, training on external data, and Kaggle submissions.
- **Changes:** record agreed scope changes here and update the sections they affect.
