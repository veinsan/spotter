# SPOTTER Classroom Demo

A web demo and API that give every person in an exam-room video a cheating score for every second, for a proctor to review.

## Problem Solved

A proctor watches 6 to 17 examinees in one camera view and cannot check each of them every second. Team KOICA's SPOTTER teacher scores one seated examinee per second (AUC 0.954 on participants it never saw), but running it per person costs about 6 seconds of GPU time per video second for 16 people. The demo runs the teacher per person, a one-stage student (YOWOv3-M) whose cost stays near 120 ms per video second at 1080p, or a hybrid of the two, and includes a tool to label real classroom video per person.

## Key Features

- Upload a classroom video of up to 60 seconds and see a box, track number, score, and likely behavior for every person.
- Switch between option 1 (pose and teacher per person), YOWOv3, and the hybrid, and compare the cost per video second.
- Turn on the calm display: a person turns flagged after 2 seconds above the threshold and back after 3 seconds below.
- Open saved results offline when the API is down.
- Label real classroom video per track and second, then compute kappa, per-person metrics, and a calibrated threshold with `python -m ml`.

The teacher and YOWOv3 weights are not in the repository yet, so no backend runs end to end with real weights here.

## Screenshot or Demo

A screenshot or live demo is not available yet.

## Tech Stack and Rationale

- **Next.js 16 on Vercel** for the three-page web app; the browser uploads straight to the API.
- **FastAPI in Docker on Azure** for the jobs API; option 1 and the hybrid need a CUDA host.
- **PyTorch, transformers 5.23.0, and ultralytics 8.4.215** to run the same V-JEPA 2 teacher and YOLO26-pose as the competition notebook.
- **ONNX Runtime** to run the exported YOWOv3 student.
- **No database**, because the demo stores no video and keeps results in memory for an hour.

Pending: the owners confirm the rationale for Next.js, Vercel, and Azure.

## Installation and Setup

Python, from the repository root (Python 3.11 or newer, ffmpeg installed):

```bash
pip install torch torchvision
pip install -e ".[models,api,dev]"
python -m pytest
```

Put the weights in `models/` (`teacher.safetensors`, `yowo_y2.onnx`), copy `.env.example` to `.env`, set `SPOTTER_ACCESS_CODE`, then start the API:

```bash
uvicorn api.main:app --port 8000
```

Web, from `web/` (Node 20.9 or newer):

```bash
npm install
npm run dev
```

The app runs at http://localhost:3000 and calls the API at `NEXT_PUBLIC_API_URL` (default http://localhost:8000).

Batch jobs: `python -m ml --help` lists `run`, `summary`, `compare`, `eval`, `kappa`, and `calibrate`.
