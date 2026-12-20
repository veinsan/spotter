# CLAUDE.md: SPOTTER Classroom Demo

SPOTTER Classroom Demo is Team KOICA's deployment work for the Data Slayer 4.0 final. It gives every person in an exam-room video a cheating score for every second, through a FastAPI service with three backends (option 1: pose and the teacher per person; YOWOv3-M: one-stage student; hybrid), a three-page Next.js app, and an `ml` command line for labeling, evaluation, and calibration.

`handoff.md` describes the multi-person work done on another machine (RTX 5060 Ti): the approaches, measured results, evaluation rules, and the ideas this repository implements. The teacher comes from the private dataslayer repository, on this machine at `C:\Users\riant\Projects\dataslayer` (final notebook `notebooks/KOICA_notebook.ipynb`). Read files there; never edit them from this project.

Read `docs/PRD.md` for scope, `docs/ARCHITECTURE.md` for the design and task IDs, `docs/TODO.md` for status, and `docs/WORKFLOW.md` for when to proceed or ask. Read `docs/DESIGN.md` before changing `web/`.

## Current State

The demo stack is written and tested on CPU: 28 Python tests and 3 web tests pass, and the web app is live at https://spotter-koica.vercel.app: a landing page with a three.js exam hall and a monitoring page that lists whom to check now and plays three ExamCheat-MultiV rooms analyzed beforehand with option 1 and the real teacher (`web/public/samples/`, steps in `docs/README.md`). Uploads run on the team's RTX 5060 Ti PC while it runs `scripts/serve-gpu.ps1`, which opens a Cloudflare quick tunnel and prints a `?server=` link (Q-02, B-03); the Azure subscription stays disabled. `models/` holds the real teacher and YOLO26m-pose, so option 1 runs; YOWOv3 and the handoff outputs for the parity check are still missing (Q-03 in `docs/TODO.md`).

## Tech Stack

| Tool | Version or role |
| --- | --- |
| Python | 3.11 or newer (the Docker images use 3.11; tests also pass on 3.13) |
| PyTorch | CPU or CUDA; pin to the version that passes parity at A-11 |
| transformers | 5.23.0. V-JEPA 2 `facebook/vjepa2-vitl-fpc16-256-ssv2` at revision `4aa02df83918538fc21cfaf576382fa20e489a80` |
| ultralytics | 8.4.215. YOLO26m-pose (AGPL-3.0) |
| ONNX Runtime | YOWOv3-M student, export contract in `docs/ARCHITECTURE.md` |
| OpenCV, SciPy, scikit-learn | Video decoding, Hungarian matching, metrics and calibration |
| FastAPI, Uvicorn | Jobs API in `api/` |
| Docker | `api/Dockerfile` (CPU), `api/Dockerfile.gpu` (CUDA) |
| Next.js 16.5, React 19, TypeScript 7 | `web/`, package manager npm |
| Vercel, Cloudflare quick tunnel | Web hosting; the API on the team's GPU PC through `scripts/serve-gpu.ps1` |

## Design System

`docs/DESIGN.md` holds the tokens, taken from the deck's SPOTTER dashboard mockup: navy `#293782`, amber `#FCA80A`, red `#E4572E` for flagged people and seconds, light blue `#9DB4E8` below the threshold, and Poppins. `web/app/globals.css` declares each token as a CSS variable (`--color-*`, `--rounded-*`, `--space-*`) and holds the shared classes (`.wrap`, `.btn`, `.panel`, `.checks`, `.strips`, `.timeline`, `.scene-box`). Poppins weights 400 to 600 only; red marks flagged people and nothing else. Change `docs/DESIGN.md` first, then `globals.css`, then the components.

## Project Structure

```text
CLAUDE.md                     # Agent instructions
handoff.md                    # Multi-person runs: results, rules, ideas (source of the plan)
pyproject.toml                # Python package and test settings
.env.example                  # API environment variables
api/
  main.py                     # FastAPI jobs API (create_app for tests)
  Dockerfile, Dockerfile.gpu  # CPU and CUDA images, built from the repository root
spotter/                      # Python package shared by api/ and ml/
  config.py                   # Every constant: classes, threshold, crop rules, tracking, routing, hysteresis
  video.py pose.py tracker.py crops.py teacher.py yowo.py
  pipeline.py                 # Backends option1, yowo, hybrid; analyze(); load_backend()
  smooth.py labels.py metrics.py
ml/
  __main__.py                 # python -m ml run | summary | compare | eval | kappa | calibrate
  results/                    # Metric JSON files committed for slides (numbers only)
tests/                        # pytest, synthetic video and a random miniature teacher
web/
  app/                        # Routes: / (landing), /monitoring, /label (team only); globals.css
  components/                 # RoomScene (three.js hero), VideoOverlay, CheckList, PersonStrips, TrackTimeline, UploadPanel, Nav, Icons
  lib/                        # api.ts (result types, API client), labels.ts (label CSV), samples.ts
  public/samples/             # ExamCheat sample clips, their option 1 results, index.json, pipeline figures
scripts/serve-gpu.ps1         # Team GPU PC: API on localhost, Cloudflare quick tunnel, judge link
docs/                         # PRD, ARCHITECTURE, DESIGN, TODO, WORKFLOW, README, skills/
models/                       # Weights, untracked
data/                         # Datasets, untracked
```

## Code Conventions

- `spotter/` is the only copy of the preprocessing and model code. `api/` and `ml/` import it and never copy it.
- Constants live in `spotter/config.py`. Port teacher code from the KOICA notebook function by function and keep its order of operations.
- Each backend has `name`, `reset()`, and `__call__(frames) -> list[PersonSecond]`; `pipeline.analyze` handles timing, hysteresis, and the result shape.
- Use type hints on public Python functions and TypeScript strict mode. `web/lib/api.ts` mirrors `pipeline.build_result`; change both together.
- Every new branch, parser, or metric gets a pytest test that runs on CPU without real weights or competition data.
- Write UI text in plain Bahasa Indonesia that teaches a newcomer: say what each panel shows and what to do next. Keep technical terms in English (threshold, tracker, crop, frame, person-second, option 1, upload) instead of forced translations. Write code, comments, and project documents in English. Reply to the team in Bahasa Indonesia.
- Write decimals with a point (0.32).
- When a request is ambiguous, ask what it means before writing code.

## Features

- [x] Video sampling to 30 frames per second, pose with tiles, tracking, teacher crops with gray-out
- [x] Backends option 1, YOWOv3 (ONNX), and hybrid; calm display by hysteresis
- [x] Jobs API with access code, CORS, limits, and stats
- [x] Landing page with a 3D hall, monitoring page with analyzed ExamCheat samples, and the team's label page
- [x] `ml` commands for runs, room tests, evaluation, kappa, and calibration
- [ ] Real weights and parity with the handoff runs (A-11)
- [x] Docker images built and web deployed (B-02, C-06); upload from monitoring with the server from a `?server=` link
- [x] API served from the team's GPU PC through `scripts/serve-gpu.ps1` (B-03, first run checked on 2026-12-20)
- [ ] Per-person labels and ground-truth evaluation (D-04 to D-06)
- [ ] Research code and YOWOv3 export (R-01 to R-03)

## Do Not

- Put competition data, or synthetic scenes built from it, in this repository, the web app, logs, or any third-party service.
- Commit `models/`, `data/`, `.env*` (except `.env.example`), or per-clip predictions on competition data.
- Change the teacher path (sampling, crops, normalization, score) without running `docs/skills/parity-check/SKILL.md`.
- Pick a threshold or a configuration on test participants or test videos (`docs/WORKFLOW.md`, Evaluation Rules).
- Show a metric in `web/`, the docs, or a slide unless `handoff.md` or a file in `ml/results/` contains it.
- Add a database, Supabase, or user accounts without first updating the scope in `docs/PRD.md`.
- Route uploads through Next.js route handlers. The browser uploads straight to the API, because Vercel functions accept request bodies of at most 4.5 MB.
- Show ExamCheat frames without the CC BY-SA 4.0 attribution.
- Submit to Kaggle.
- Deploy or share a demo link without running `docs/skills/release-check/SKILL.md`.

## Testing and Build

- `python -m pytest` from the repository root: 28 tests on synthetic video, the miniature teacher, and fake detectors. Success: all pass, no network needed.
- `npm test` in `web/`: the label CSV writer, the server-link check, and the order of the Perlu dicek list (`node --test`, Node 22.18 or newer strips the types).
- `npm run build` in `web/`. Success: the build finishes with zero TypeScript errors.
- `docs/skills/parity-check/SKILL.md` once real weights are in `models/`.
- `docker build -f api/Dockerfile .` and `docker build -f api/Dockerfile.gpu .` from the repository root, then `GET /v1/health`.

## Git Rules

After finishing code changes, summarize the result and provide Git commands in the response. The user runs `git add`, `git commit`, and `git push`. Claude Code leaves staging, commits, and pushes to the user, including through other tools.

Provide the commands in this order, with values that match the task:

1. `git add --` with the paths changed in the task, for example `git add -- spotter/tracker.py tests/test_core.py`.
2. `git diff --cached` to review the staged changes.
3. `git commit -m` with a message that says what changed and why, for example `git commit -m "Match small people by center distance so tracks survive low IoU"`.
4. `git push origin main` (remote `https://github.com/veinsan/spotter.git`).

A push to `main` deploys production on Vercel (project Root Directory `web`), so run `docs/skills/release-check/SKILL.md` before pushing a change to `web/`.
