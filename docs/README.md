# SPOTTER Classroom Demo

A web demo and API that give every person in an exam-room video a cheating score for every second, for a proctor to review.

## Problem Solved

A proctor watches 6 to 17 examinees in one camera view and cannot check each of them every second. Team KOICA's SPOTTER teacher scores one seated examinee per second (AUC 0.954 on participants it never saw), but running it per person costs about 6 seconds of GPU time per video second for 16 people. The demo runs the teacher per person, a one-stage student (YOWOv3-M) whose cost stays near 120 ms per video second at 1080p, or a hybrid of the two, and includes a tool to label real classroom video per person.

## Key Features

- A landing page with a 3D exam hall that shows the calm display on 12 seated people, when each person of an ExamCheat clip was flagged, the pipeline with real crops, and the known limits.
- A monitoring page built for a proctor: first the people to check now, longest-flagged first, each with a crop from the frame on screen; then the video with a box and number on every person; then each person's history and per-second scores. It plays three ExamCheat-MultiV rooms (V2, V3, V4) analyzed beforehand with option 1.
- The calm display: a person turns flagged after 2 seconds above the threshold and back after 3 seconds below.
- Upload of a new video (1 to 60 seconds, up to 95 MB through the tunnel) while the team's GPU PC runs `scripts/serve-gpu.ps1`; judges open the link it prints and enter the access code.
- Label real classroom video per track and second on `/label`, then compute kappa, per-person metrics, and a calibrated threshold with `python -m ml`.

The real teacher (`models/teacher.safetensors`) runs option 1 on this laptop's CPU; the YOWOv3 weights are not here yet.

## Screenshot or Demo

Live at https://spotter-koica.vercel.app (landing) and https://spotter-koica.vercel.app/monitoring.

## Tech Stack and Rationale

- **Next.js 16 on Vercel** for the landing and monitoring pages; the sample results ship as static files, like SafeTrip's prerecorded pipeline output, so the demo needs no model server. When an API exists, the browser uploads straight to it.
- **three.js** for the 3D exam hall on the landing page, loaded only on that page.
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

Web, from `web/` (Node 22.18 or newer):

```bash
npm install
npm test
npm run dev
```

The app runs at http://localhost:3000 and calls the API at `NEXT_PUBLIC_API_URL` (default http://localhost:8000).

## Analysis Server on the GPU PC

Uploads run on the team's RTX 5060 Ti PC (Windows, NVIDIA driver 570 or newer, Python 3.11 or newer):

1. Get the code: `git clone https://github.com/veinsan/spotter` (or `git pull` in an existing copy), then `cd spotter`.
2. Put the teacher in `models\teacher.safetensors` (KOICA fold 0, `hd0_s42_f0.safetensors`). `models\yolo26m-pose.pt` is optional; Ultralytics downloads it otherwise.
3. Install cloudflared once: `winget install --id Cloudflare.cloudflared`, then open a new PowerShell.
4. Start: `powershell -ExecutionPolicy Bypass -File scripts\serve-gpu.ps1`. The first run creates `.venv` with PyTorch for CUDA 12.8 (several GB) and downloads V-JEPA 2 (about 1.3 GB). Add `-Python <path>` to use an env that already has the packages, and `-Code <text>` to choose the access code.
5. When it prints "Server analisis siap", share the link and the access code with the judges and keep the window open. Ctrl+C stops the server, and the link dies with it; the next run prints a new link.

Batch jobs: `python -m ml --help` lists `run`, `summary`, `compare`, `eval`, `kappa`, and `calibrate`.

## Samples

The clips in `web/public/samples/` come from ExamCheat-MultiV (Kaggle `rimmajeed/examcheating-multiv-video-based-dataset`, CC BY-SA 4.0). To rebuild them:

```bash
kaggle datasets download rimmajeed/examcheating-multiv-video-based-dataset -f V2/V2/notes_DSC_0033.MOV -p data/examcheat/v2
kaggle datasets download rimmajeed/examcheating-multiv-video-based-dataset -f V3/V3/DSC_0033.MOV -p data/examcheat/v3
kaggle datasets download rimmajeed/examcheating-multiv-video-based-dataset -f V4/V4/DSC_0033.MOV -p data/examcheat/v4
ffmpeg -ss 8 -i data/examcheat/v2/V2/V2/notes_DSC_0033.MOV -t 15 -an -c:v libx264 -crf 16 data/examcheat/clips/3-v2-notes-dsc0033.mp4
ffmpeg -i data/examcheat/v3/V3/V3/DSC_0033.MOV -an -c:v libx264 -crf 16 data/examcheat/clips/1-v3-dsc0033.mp4
ffmpeg -i data/examcheat/v4/V4/V4/DSC_0033.MOV -an -c:v libx264 -crf 16 data/examcheat/clips/2-v4-dsc0033.mp4
SPOTTER_DEVICE=cpu SPOTTER_POSE_WEIGHTS=models/yolo26m-pose.pt python -m ml run --backend option1 --videos data/examcheat/clips --out runs/samples
```

Then each clip is re-encoded for the web (`scale=1280:-2,fps=30`, H.264 CRF 26, `+faststart`), its result JSON copied beside it, and a poster taken at 1 second; `index.json` lists them. `pipeline.json` and the `pipeline-*.jpg` figures show the most-flagged person of the V2 clip at its highest flagged second: the frame with boxes, and the body, hands, and head crops from `spotter.crops`. On this laptop's CPU, option 1 took about 70 s per video second for 9 people.
