# SPOTTER Demo

A web demo that runs SPOTTER, Team KOICA's model from the Data Slayer 4.0 final, on exam video and flags the seconds that look like cheating, for a proctor to review.

## Problem Solved

Proctors cannot watch every examinee every second, and cheating differs from normal behavior by small hand and head movements, such as using a smartwatch instead of glancing at it. SPOTTER scores each 1-second clip (OOF F1-macro 0.8792 and Kaggle private score 0.8693905 in the competition). The demo lets judges run it on new video, see why it flags a second, and compare it with SPOTTER-Lite, a smaller model for CPU.

## Key Features

All features are planned. None is built yet.

- Analyze an uploaded or sample video into a per-second timeline with P(cheat) and the 0.39 threshold.
- See the body, hands, and head regions the model reads, and how much each one drives a flag.
- Get "Di luar cakupan" instead of a score when the frame does not show one person with visible hands and head.
- Read the model's results on public datasets outside the competition data.
- Switch to SPOTTER-Lite, the distilled CPU model, once it passes its quality gate.

## Screenshot or Demo

A screenshot or demo is not available yet.

## Tech Stack and Rationale

- **Next.js on Vercel** for the two-page web app. Pending: the rationale for this choice is for the owners to confirm.
- **FastAPI in Docker** for the jobs API, hosted on Azure. The teacher needs a GPU host (pending decision).
- **PyTorch, transformers 5.23.0, and ultralytics 8.4.215** to run the same V-JEPA 2 and YOLO26-pose pipeline as the competition notebook, so the demo matches its results.
- **ONNX Runtime** to run SPOTTER-Lite on CPU without a GPU.
- **No database**, because the demo stores no video and keeps results in memory for a short time only.

## Installation and Setup

Pending: the setup steps are written when `spotter/`, `api/`, and `web/` exist (tasks A-03, B-01, and C-01 in `docs/ARCHITECTURE.md`).
