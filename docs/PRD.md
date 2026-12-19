# PRD: SPOTTER Classroom Demo

> **Status** Draft, code for the demo stack in place
> **Owners** Team KOICA (ITB): Riantama Putra (lead), Mochamad Fachri Alfaridzi, Laura Paula Gosal
> **Last updated** 2026-12-18

## 1. Problem Statement

The SPOTTER teacher scores cheating for one examinee seated at a desk, filmed from the front or the side, one second at a time. It reaches AUC 0.954 on participants it never saw (`handoff.md` section 4.1). A real exam room holds 6 to 17 people in one camera view, often under 100 px tall, and the teacher's cost grows in a straight line with the number of people: pose plus the teacher per person takes 5,454 ms of GPU time per video second at 720p with 16 people and 6,043 ms at 1080p (`handoff.md` section 4.4).

The demo answers two questions from `handoff.md` section 1:

1. Can the system give a cheating score per person in real classroom video?
2. Can the cost stay almost flat as the number of people grows?

Earlier runs on another machine built three answers (option 1, student A, YOWOv3-M) and measured them on synthetic multi-person scenes and on the public ExamCheat-MultiV classroom videos. Two gaps block a firm answer:

- Real classroom video has no per-person labels, so every real-video number measures agreement with the teacher, and the teacher flags 54% of person-seconds (49% in V5, which has no cheating label).
- YOWOv3 finds small people that pose detection misses, but trails the teacher by 0.04 to 0.08 AUC on people at least 96 px tall.

The organizer allows a demo web app in the final presentation as added value outside the main criteria, and allows public datasets only to test the model, as additional information on slides. The final judging gives 30% to answering questions, 25% to problem analysis and the solution, 20% to a structured presentation, 20% to depth of understanding, and 5% to slide design, in a 10-minute presentation.

## 2. Goals

- **G1.** A judge uploads a short classroom video and sees a box, a track number, and a cheating score for every person, every second, with a calm display that does not flicker.
- **G2.** The demo can run the cheap student (YOWOv3) or a hybrid that sends large people to the teacher, so the cost per video second can be compared live.
- **G3.** The team labels real classroom video per person, so models are scored against ground truth instead of the teacher (handoff idea 1).
- **G4.** The team calibrates the threshold to classroom video on labeled videos and tests it on others (handoff idea 3).
- **G5.** The team runs the models on ExamCheat rooms not used in training (handoff idea 5).

| Metric | Target |
| --- | --- |
| Per-person F1-macro, AUC, and false alarms per person-minute on labeled real video | Reported per backend with CI90 by person. No target until labels exist |
| Inter-labeler agreement on the double-labeled 20% | Reported as Cohen's kappa. Pending (Q-06): the owners set the minimum |
| Cost per video second | Reported by the API for every job (`compute_ms_per_video_second`) |
| AUC per person-height group on the synthetic test scenes | Reported once per backend, as in `handoff.md` section 4.1 |

## 3. Target Users

- **Judges:** the Data Slayer 4.0 final judges, during the presentation and afterward if the organizer allows a public link (Q-04).
- **Exam proctors:** the users of a real deployment. The demo shows their review step, persons marked "Perlu dicek", and no other part of their workflow.
- **Labelers:** team members who mark per-person cheating ranges in classroom video.
- **Owners and builders:** Team KOICA, working with Claude Code.

## 4. User Stories

1. As a judge, I want to upload a classroom video so that I can see a score for every person in it.
   - **Acceptance criteria:** An MP4, MOV, WebM, AVI, or MKV file within the server's limits (1 to 60 seconds; at most 300 MB, or 95 MB through the GPU PC's Cloudflare tunnel) returns, for every tracked person and second, a box, a track number, P(cheat), the threshold, and the most likely behavior. The page checks size and length before uploading; a file outside the limits gets a message and starts no job.
2. As a judge, I want a calm display so that a single noisy second does not look like an accusation.
   - **Acceptance criteria:** A person turns flagged after 2 consecutive seconds at or above the threshold and back to normal after 3 consecutive seconds below it. Monitoring shows only this calm status (the "Tampilan tenang" switch was removed on 2026-12-19, because reviewers could not tell the two modes apart); the raw score of every second stays in the selected person's timeline.
3. As a judge, I want to pick the backend so that I can compare accuracy and cost.
   - **Acceptance criteria:** The "Unggah video" button is always on `/monitoring`. Its panel connects to the server in a `?server=` link printed by `scripts/serve-gpu.ps1` on the team's GPU PC (a Cloudflare quick tunnel, kept in the browser for later visits) or to the build's `NEXT_PUBLIC_API_URL`, says so when no server is reachable, and offers option 1, hybrid, and YOWOv3 when their weights are installed.
4. As a presenter, I want the demo to work without the API so that a network problem does not stop the presentation.
   - **Acceptance criteria:** `/monitoring` plays the sample clips listed in `web/public/samples/index.json` with their results from `python -m ml run`, with no server.
5. As a labeler, I want to mark cheating ranges per track number so that real classroom video gets per-person labels without drawing boxes.
   - **Acceptance criteria:** The Label page plays a video with option 1 boxes and track numbers, takes a track, a start and end second, a label, a behavior, and a labeler name, keeps the ranges across a page reload, and exports one CSV row per second in the format `video,track,second,label,behavior,labeler`.
6. As a team member, I want per-person metrics, kappa, and calibration from the CSV files so that every slide number comes from a script.
   - **Acceptance criteria:** `python -m ml eval`, `kappa`, `calibrate`, `compare`, and `summary` write JSON files with the numbers.
7. As a proctor watching a room, I want to see first whom to check now so that I look at the right person before anything else.
   - **Acceptance criteria:** Monitoring lists the people flagged at the current second before the room overview and the history, longest-flagged first so the order holds still while they stay flagged. Each row has a crop of the person from the frame on screen, their track number, the commonest cheat behavior of the flagged stretch, and how long they have been flagged; choosing a row highlights their box in the video. Added on 2026-12-19 from a reviewer's feedback.

## 5. Functional Requirements

- **FR-01:** The web app has a landing page (`/`) that leads to one monitoring page (`/monitoring`), as in SafeTrip; the team's labeling page (`/label`) is not linked.
- **FR-02:** The landing page shows what SPOTTER does, a 3D exam hall with the calm display, when each person of one sample was flagged, the pipeline with real crops in three frames of one size, and the known limits, each number with its source in `handoff.md`.
- **FR-03:** The API resamples any frame rate to 30 frames per second, applies MOV rotation, and drops a trailing part shorter than one second.
- **FR-04:** Option 1 runs YOLO26m-pose (optionally on enlarged input or 20%-overlap tiles), tracks people, and scores each person present in at least 10 frames of a second with the teacher, other people's boxes painted gray.
- **FR-05:** The YOWOv3 backend scores every person from one pass over 16 frames per second.
- **FR-06:** The hybrid backend takes boxes from YOWOv3, sends people at least 96 px tall to the teacher, and keeps the YOWOv3 score for smaller people.
- **FR-07:** Each result holds, per track and second: box, P(cheat), raw flag, calm status, top behavior, and score source.
- **FR-08:** The monitoring page lists the people to check now first (story 7), then the playing video with boxes and a summary, then the history: one row per person with their flagged seconds over the recording, and the selected person's per-second timeline with the threshold line.
- **FR-09:** The API refuses jobs without the access code and reports which backends have their weights installed.
- **FR-10:** The Label page exports per-second label rows and stores unfinished work in the browser.
- **FR-11:** `ml` evaluates predictions against labels, matching boxes by Hungarian IoU of at least 0.5 for models that detect people themselves.
- **FR-12:** Every result view shows "Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas."

## 6. Non-Functional Requirements

- **Competition data:** the single-person videos are private (dataslayer `docs/constraint.md`, prohibitions 5 and 15). They, and the synthetic scenes built from them, never appear in this repository, the web app, logs, or any third-party service.
- **ExamCheat-MultiV:** CC BY-SA 4.0. Frames shown in the demo or on slides carry the attribution, and adapted material shared publicly keeps the same license.
- **Evaluation rules:** test participants never enter training, validation, or any configuration choice; thresholds come from data outside the test set; seed 42, one run per variant, CI by participant or person (`handoff.md` section 5).
- **Privacy:** the API deletes an upload after the job, keeps results in memory for at most 1 hour, and logs no file names or frames.
- **Security:** HTTPS for the API, CORS limited to the web app's origins, access code from an environment variable, one running job and at most three queued.
- **Licensing:** YOLO26 (Ultralytics) is AGPL-3.0 and runs behind a network API, so the service source must be available to its users. Pending (Q-05).
- **Layout:** the pages work from 360 px to 1440 px wide.
- **Language:** UI text in Bahasa Indonesia.

## 7. Scope

- **In scope:** the `spotter` package (video sampling, pose with tiles, tracking, teacher crops with gray-out, teacher, YOWOv3 through ONNX, hybrid routing, hysteresis, labels, metrics, calibration), the jobs API with Docker images, the three-page web app, and the `ml` command line for runs, evaluation, kappa, calibration, and room tests.
- **Blocked on files from the GPU machine:** teacher and YOWOv3 weights, the option 1 pseudo-label outputs, and the research code (synthetic scene generator, student A and YOWOv3 training). See R tasks in `docs/ARCHITECTURE.md`.
- **Out of scope:** live RTSP feeds, user accounts and Supabase (no stored video or history), browser-side inference, retraining the teacher, the single-person upload flow of the earlier plan, and Kaggle submissions.
- **Changes:** on 2026-12-18 the scope moved from single-person analysis with a distilled CPU student to the multi-person plan in `handoff.md`. The occlusion explanation and the CPU student of the earlier plan were dropped.
