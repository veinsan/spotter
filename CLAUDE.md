# CLAUDE.md: SPOTTER Demo

SPOTTER Demo is Team KOICA's deployment work for the Data Slayer 4.0 final. It wraps the SPOTTER exam-cheating model in a FastAPI service and a two-page Next.js app that flag cheating seconds in a video for a proctor to review, and it adds SPOTTER-Lite, a model distilled from SPOTTER for CPU.

The model comes from the private dataslayer repository, on this machine at `C:\Users\riant\Projects\dataslayer`. Its final notebook, `notebooks/KOICA_notebook.ipynb`, fine-tunes V-JEPA 2 ViT-L on body, hands, and head crops cut around YOLO26m-pose keypoints, averages five subject-fold models, and uses threshold 0.39. Read files there; never edit them from this project.

Read `docs/PRD.md` for scope, `docs/ARCHITECTURE.md` for the stack and task IDs, `docs/TODO.md` for status, and `docs/WORKFLOW.md` for when to proceed or ask. Read `docs/DESIGN.md` before changing `web/`.

## Current State

The repository holds documents only: no code, no commit, and no Git remote. Work starts at the first Pending task in `docs/TODO.md` whose dependencies are Done.

## Tech Stack

| Tool | Version or role |
| --- | --- |
| Python | 3.11 for `spotter/`, `api/`, and `ml/` (proposal, Q-06) |
| PyTorch | Pinned at A-04 to the version that passes parity. The KOICA run used 2.11.0+cu130 on Kaggle T4 x2 |
| transformers | 5.23.0. Loads V-JEPA 2 `facebook/vjepa2-vitl-fpc16-256-ssv2` at revision `4aa02df83918538fc21cfaf576382fa20e489a80` |
| ultralytics | 8.4.215. YOLO26m-pose for the teacher's ROIs, YOLO26n-pose for SPOTTER-Lite's ROIs |
| OpenCV | 4.14.0 in the KOICA run. Resizes with `INTER_AREA` and round-trips frames through JPEG quality 95 |
| ffmpeg | Decodes uploads and resamples them to 30 fps |
| FastAPI and Uvicorn | Jobs API in `api/` |
| ONNX Runtime | Runs SPOTTER-Lite and YOLO26n-pose on CPU |
| Docker | One GPU image for the teacher, one CPU image for SPOTTER-Lite |
| Next.js (App Router) and TypeScript | `web/`. Version pinned at C-01 |
| npm | `web/` package manager (proposal, Q-06) |
| Vercel | Hosts `web/` |
| Azure | Hosts the API. The teacher's GPU host is pending (Q-02) |

## Design System

`docs/DESIGN.md` holds the tokens, taken from the deck's SPOTTER dashboard mockup (`ppt/build/make_dash.py` in dataslayer): navy `#293782`, amber `#FCA80A`, red `#E4572E` for flagged seconds, light blue `#9DB4E8` for seconds below the threshold, and Poppins. `web/app/globals.css` declares every token as a CSS variable. To change a visual value, edit `docs/DESIGN.md` first, then `globals.css`, then the components that use it.

## Project Structure

Only `CLAUDE.md` and `docs/` exist. The other folders are planned and appear as their tasks start.

```text
CLAUDE.md                  # Agent instructions
docs/
  PRD.md                   # Scope, users, requirements
  ARCHITECTURE.md          # Stack, system structure, distillation and evaluation design, task IDs
  DESIGN.md                # Visual tokens for web/
  TODO.md                  # Task and decision status
  WORKFLOW.md              # When to proceed, ask, and stop
  README.md                # Public overview
  skills/
    parity-check/SKILL.md  # Prove the teacher in spotter/ matches the KOICA run
    release-check/SKILL.md # Checks before any deploy or publication
spotter/                   # Python package shared by api/ and ml/: config, video, pose, roi, teacher, student, guard, explain
api/                       # FastAPI app and Dockerfiles
web/                       # Next.js app
  app/                     # Routes: / (Beranda) and /analisis (Analisis)
  components/              # Timeline, player, explanation panel, cards
  content/                 # model-card.json, with a source for every number
  lib/                     # API client and result types
  public/samples/          # Team-recorded sample clips and their cached results
ml/                        # Offline jobs: weights, parity, external evaluation, distillation
  results/                 # Committed metric summaries, numbers only
models/                    # Weights, untracked
data/                      # External datasets, untracked
```

## Code Conventions

- `spotter/` is the only copy of the preprocessing and model code: decode, pose, ROI, crops, clips, forward pass, and P(cheat). `api/` and `ml/` import it and never copy it.
- `spotter/config.py` holds every constant from the KOICA Settings cell: frame size, JPEG quality, keypoint confidence, ROI margins, crop sizes, classes, and threshold. Other code reads constants from there.
- Port notebook code function by function and keep its order of operations. Add a one-line comment naming the KOICA notebook section the code came from.
- Use type hints on public Python functions and TypeScript strict mode. `web/lib/api.ts` mirrors the result schema in `docs/ARCHITECTURE.md`.
- Draw the timeline and the occlusion bars as SVG inside components. Style with the CSS variables and CSS Modules. Load Poppins with `next/font/google`.
- Write UI text in Bahasa Indonesia. Write code, comments, and project documents in English. Reply to the team in Bahasa Indonesia.
- Write decimals with a point (0.39), as the deck does.
- When a request is ambiguous, ask what it means before writing code.

## Features

- [ ] Teacher inference package with a passing parity check (A-03, A-04)
- [ ] Video normalization, scope guard, and occlusion explanation (A-05 to A-07)
- [ ] Jobs API and Docker images (B-01, B-02)
- [ ] Beranda and Analisis pages with cached sample results (C-01 to C-05)
- [ ] External evaluation results (D-01 to D-03)
- [ ] SPOTTER-Lite distillation and CPU serving (E-01 to E-07)
- [ ] Webcam mode (E-08, stretch)

## Do Not

- Put competition data in this repository, the web app, sample clips, logs, or any third-party service: no videos, frames, labels, test sequences, or figures that show them. The team records the sample clips.
- Commit `models/`, `data/`, `.env*`, teacher labels, or per-clip predictions on competition data.
- Change preprocessing or model code in `spotter/` without running `docs/skills/parity-check/SKILL.md`.
- Train, tune a threshold, or choose a model with external datasets. They are for evaluation only.
- Show a metric in `web/`, the docs, or a slide unless the KOICA run output or a file in `ml/results/` contains it.
- Add a database, Supabase, user accounts, or a chart library without first updating the scope in `docs/PRD.md`.
- Route uploads through Next.js route handlers. The browser uploads straight to the API, because Vercel functions accept request bodies of at most 4.5 MB.
- Submit to Kaggle.
- Deploy or share a demo link without running `docs/skills/release-check/SKILL.md`.

## Testing and Build

No code exists yet, so no check runs today. Planned checks:

- `pytest` from the repository root runs the `spotter/` and `api/` tests on synthetic video. Success: every test passes without competition data.
- `docs/skills/parity-check/SKILL.md` compares the teacher with the KOICA run on Kaggle. Success: the tolerance in A-04.
- `npm run build` in `web/`. Success: the build finishes with zero TypeScript errors.
- `docker build` for each API image, then `GET /v1/health`. Success: the response lists model versions and weight hashes.

## Git Rules

After finishing code changes, summarize the result and provide Git commands in the response. The user runs `git add`, `git commit`, and `git push`. Claude Code leaves staging, commits, and pushes to the user, including through other tools.

Provide the commands in this order, with values that match the task:

1. `git add --` with the paths changed in the task, for example `git add -- spotter/config.py spotter/roi.py`.
2. `git diff --cached` to review the staged changes.
3. `git commit -m` with a message that says what changed and why, for example `git commit -m "Port KOICA ROI rules to spotter so API crops match the notebook"`.
4. `git push origin main` once a remote exists. The repository has no remote yet (Q-05), so say that the user sets the remote first.
