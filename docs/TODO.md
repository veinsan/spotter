# Project Tasks

Status values are Pending, In progress, Blocked, and Done. Task IDs match `docs/ARCHITECTURE.md`. Q IDs are decisions or files only the owners can provide.

## Owner Decisions

| ID | Decision | Status | Next step or verification |
| --- | --- | --- | --- |
| Q-01 | Final presentation date | Pending | Sets which of the remaining steps fit before the final. |
| Q-02 | GPU host for option 1 and hybrid | Done | Decided on 2026-12-19: the API runs on the team's RTX 5060 Ti PC through `scripts/serve-gpu.ps1` and a Cloudflare quick tunnel (B-03). Before that: Azure for Students (`18224061@mahasiswa.itb.ac.id`) carries a Microsoft deny assignment, `[UNUSUALACTIVITY] FULL DENY ASSIGNMENT ON / FOR ALL USERS ADDED`, seen on 2026-12-18: every write, even creating a resource group, fails. Later that day `az account list` shows the subscription as Disabled, the portal lists no subscription, and the Education hub offers a new sign-up. The owner opens an Azure support request, or the team uses another member's Azure account. A CPU host is not an option: option 1 with the real teacher took about 100 s per video second for 4 people on this laptop's CPU. Allowed regions there: eastasia, centralindia, japanwest, koreacentral, malaysiawest; Container Apps exists in all five, Malaysia West is closest. |
| Q-03 | Files from the GPU machine | In progress | Teacher found on 2026-12-18 in the KOICA Kaggle output (`Downloads\results`): `hd0_s42_f0.safetensors` copied to `models/teacher.safetensors`, `yolo26m-pose.pt` to `models/`. Still missing: YOWOv3 y1 and y2 checkpoints, the option 1 output on the 30 held-out videos (needed by A-11), and the research code. |
| Q-04 | Questions for the organizer | Done | The owner confirmed on 2026-12-18 that the organizer allows all three: a public demo link and repository, students trained partly on ExamCheat-MultiV, and a team-recorded test set on slides. |
| Q-05 | Repository visibility, license, and Git remote | In progress | Remote `veinsan/spotter` on GitHub, public since 2026-12-18, which covers the AGPL-3.0 source requirement of YOLO26. Pending: add a LICENSE file; FAQ 10 asks the organizer's permission before publishing work (Q-04). |
| Q-06 | Confirm the proposals | Pending | Upload limits (300 MB, 60 s), result retention (1 hour), queue size (3), tile size for small people, gray-out keeping the person's own box, hybrid pose on the 10 teacher frames, minimum kappa, sidebar width and `page-title` style. |

## Tasks

| ID | Task | Status | Next step or verification |
| --- | --- | --- | --- |
| A-01 | Repository guards | Done | `.gitignore`, `pyproject.toml`, `.env.example`, `.dockerignore` written. |
| A-02 | Video sampling | Done | `pytest`: nearest-frame mapping at 25, 30, and 60 fps. |
| A-03 | Pose with tiles | Done | YOLO26n-pose on `bus.jpg` (ultralytics asset): 4 people on the full frame and 4 with 480 px tiles, after removing partial boxes at tile borders. |
| A-04 | Tracker | Done | `pytest`: ID survival, loss after 2 updates, small-person fallback, 10-frame minimum. |
| A-05 | Crops and gray-out | Done | `pytest`: clipping, size rules, fallbacks, own box kept, RGB order. |
| A-06 | Teacher module | Done | `pytest` on the random miniature: logits shape, `grid_pos`, weights round trip. Real weights: `models/teacher.safetensors` loads strictly onto the cached V-JEPA 2 revision; option 1 with YOLO26m-pose on a 3-second `bus.jpg` video gave 4 tracks with scores on CPU. |
| A-07 | Option 1 backend | Done | `analyze` on a 2-second `bus.jpg` video with YOLO26n-pose and the miniature teacher: 4 tracks, same IDs both seconds, 2,369 ms per video second on this laptop's CPU. |
| A-08 | YOWOv3 ONNX backend | Done | `pytest`: clip sampling, padding, decoding, NMS. No exported model yet (R-02). |
| A-09 | Hybrid backend | Done | `pytest` with a fake YOWOv3: 200 px person to the teacher, 50 px person keeps the YOWOv3 score. |
| A-10 | Hysteresis | Done | `pytest`: on after 2 s, off after 3 s, reset on a gap. |
| A-11 | Teacher parity with the handoff runs | Blocked | Teacher weights are in place; waits for the option 1 output on the 30 held-out videos (Q-03). Then run `docs/skills/parity-check/SKILL.md`. |
| B-01 | Jobs API | Done | `pytest` job flow, errors, the 429 after 10 wrong access codes, and security headers; live: `/v1/health` answers, CORS allows only the listed origin, a job without the code gets 401. |
| B-02 | Docker images | Done | Built locally on 2026-12-18. `spotter-api:cpu` (3.85 GB): `/v1/health` answers, 401 without the code, foreign origin refused. `spotter-api:gpu` (14.6 GB): torch 2.7.1+cu128, ONNX Runtime with the CUDA provider; not run on a GPU yet. No registry holds them yet (Q-02). |
| B-03 | API host on the team's GPU PC | In progress | `scripts/serve-gpu.ps1` written on 2026-12-19 and parsed by Windows PowerShell 5.1. The same flow passed end to end on this laptop's CPU against a local web build: API with `SPOTTER_PRELOAD` and limits, upload through the panel, progress, and the result in the monitoring layout (2 s clip, 9 people, about 4 minutes). Auto mode here refused to run the script itself, since it bypasses the execution policy and opens a public tunnel, so the first real run is on the GPU PC: open the printed link on the production site and upload one clip. |
| B-04 | CI | Done | First run on the push of 2026-12-18 passed both jobs, `python` (pytest) and `web` (build), in 1 minute. |
| C-01 | Web scaffold and tokens | Done | `npm run build` passes with Next.js 16.5.3 and TypeScript strict. |
| C-02 | Landing page | Done | Rebuilt on 2026-12-19 after SafeTrip: hero with a three.js exam hall (calm display on 12 seated people), real per-person score rows of the V2 sample, the pipeline with real crops, limits with `handoff.md` sources in a comment at the top of `web/app/page.tsx`, one link to monitoring. Logo mark generated with Figma AI. Checked at 1440 and 390 px with headless Chrome. Anti-slop pass on 2026-12-19: solid topbar, no hero entrance or cursor-following camera, a pause button on the 3D hall, 4.5:1 tag contrast, 44 px tap targets, security headers, a 404 page, `robots.txt`, `sitemap.xml`, canonical and share-card tags; checked at 1440 and 360 px. Review changes the same day: the 3D label and the AUC line under the hero removed, the score grid replaced by one row per person with flagged segments, a legend, and seconds, the three pipeline pictures in frames of one size, plainer copy; checked at 1440 and 390 px. |
| C-03 | Monitoring page | Done | Redesigned on 2026-12-19 from a reviewer's feedback that a proctor first wants to know whom to check: the Perlu dicek list comes first (longest-flagged first, crop from the frame on screen, commonest cheat behavior, time flagged, fixed height so nothing jumps), then the video with `#id` tags and a summary, then the history rows and the selected person's timeline. The calm switch and the per-second table are gone. The upload button is always there, its server comes from a `?server=` link, and boxes now follow letterboxed uploads. An upload passed end to end against a local API. Checked at 1440 and 390 px. |
| C-04 | Label page | Done | Checked on production: track numbers drawn, a range saved and deleted; CSV from `web/lib/labels.ts` read back by `spotter.labels.read`, a video name with a comma included. |
| C-05 | Sample clips and cached results | Done | ExamCheat-MultiV V2 `notes_DSC_0033` (seconds 8 to 23), V3 `DSC_0033`, V4 `DSC_0033`, analyzed with option 1 and the real teacher on this laptop's CPU (about 70 s per video second for 9 people), in `web/public/samples/` with the CC BY-SA 4.0 credit in the footer. Steps in `docs/README.md`, Samples. Parity with the handoff runs (A-11) is still open. |
| C-06 | Vercel deploy | Done | Production at https://spotter-koica.vercel.app (Vercel project `spotter`, team `riantama-putras-projects`; the first address, `spotter-three-tau.vercel.app`, still works), deployed with `vercel deploy --prod` from `web/`; Git auto-deploy is not connected. Redeployed on 2026-12-19 with the landing and monitoring pages: every route and sample answers 200, `/analisis` redirects to `/monitoring`, and in Chrome the 3D hall flags #6, the monitoring video autoplays with boxes, and switching rooms works. Release-check on 2026-12-19: data, secrets, numbers, offline fallback, licenses, organizer, and review message pass; access control, backends, and privacy wait for a hosted API (B-03). `NEXT_PUBLIC_API_URL` stays unset until then. Redeployed again on 2026-12-19 with the upload panel and the monitoring redesign (42c5e24): the CSP allows `https://*.trycloudflare.com`, every route and sample answers 200, and monitoring plays with the Perlu dicek list and its crops in Chrome; release-check data, secrets, numbers, offline fallback, licenses, organizer, and review message pass, while access control, backends, and privacy wait for the first run of `scripts/serve-gpu.ps1` on the GPU PC. |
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
