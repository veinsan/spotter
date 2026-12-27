# SPOTTER

A classroom video monitoring web application and analysis API that scores every examinee per second for potential cheating behavior so proctors know whom to check first.

## Problem Solved

A proctor watching 6 to 17 examinees in a single camera view cannot check every person every second. Running Team KOICA's single-person V-JEPA 2 SPOTTER teacher model (AUC `0.954` on unseen participants) per examinee costs roughly 6 seconds of GPU time per video second for 16 people. SPOTTER combines multi-person pose detection, tracking, and hysteresis-smoothed alerts across three inference backends—per-person teacher (`option1`), a one-stage student (`yowo`, near 120 ms per video second at 1080p), and a `hybrid` router—so proctors receive a calm, prioritized review list while final decisions remain with humans.

## Key Features

- Explore the interactive 3D exam hall, per-person timeline, real pipeline crops (body, hands, head), and known system limits on the landing page (`/`).
- Monitor exam rooms (`/monitoring`) with a prioritized **Perlu dicek sekarang** checklist sorted by longest-flagged examinee, live bounding-box overlays, per-person history strips, and downloadable JSON results across three pre-analyzed ExamCheat-MultiV room clips (`V2`, `V3`, `V4`).
- Reduce alert flicker with hysteresis smoothing: examinees turn flagged after 2 consecutive seconds above the threshold (`0.32`) and return to normal after 3 seconds below.
- Upload custom exam-room videos (1 to 60 seconds; up to 95 MB over a Cloudflare quick tunnel or 300 MB directly) straight from the browser to an access-code-protected GPU analysis server.
- Label real classroom videos per tracked person and second on `/label`, then run batch inference, inter-rater agreement (Cohen's kappa), per-person evaluation, and threshold calibration with `python -m ml`.

## Screenshot or Demo

Live demo: **https://spotter-koica.vercel.app** (landing) and **https://spotter-koica.vercel.app/monitoring** (monitoring).

![SPOTTER landing page with interactive 3D exam hall](assets/landing.jpg)

![SPOTTER monitoring page with prioritized proctor checklist and bounding boxes](assets/monitoring.jpg)

*Sample exam-room frames shown in the monitoring view are from ExamCheat-MultiV (Kaggle `rimmajeed/examcheating-multiv-video-based-dataset`), licensed under CC BY-SA 4.0.*

## Tech Stack and Rationale

- **Next.js 16 (App Router, React 19, TypeScript) & three.js** for the landing, monitoring, and labeling web app (`web/`), hosted on Vercel. Pre-analyzed sample results ship as static files so the public demo works without a live GPU backend, while custom uploads post directly from the browser to the API. *(Rationale for choosing Next.js and Vercel over alternatives is pending owner confirmation.)*
- **FastAPI & Uvicorn (Python 3.11+)** for the asynchronous jobs API (`api/`) with access-code verification, rate limiting, and progress polling; packaged with CPU (`api/Dockerfile`) and CUDA (`api/Dockerfile.gpu`) images and served on demand from a GPU PC via Cloudflare quick tunnel (`scripts/serve-gpu.ps1`).
- **PyTorch, Hugging Face Transformers (`5.23.0`), & Ultralytics (`8.4.215`)** to run the exact V-JEPA 2 teacher (`facebook/vjepa2-vitl-fpc16-256-ssv2`) and YOLO26m-pose detector used in the competition notebook (`option1` backend).
- **ONNX Runtime** to serve the exported one-stage YOWOv3-M student (`yowo` and `hybrid` backends) at low latency.
- **OpenCV, SciPy, & scikit-learn** for 30 fps video decoding, Hungarian tracking, Platt scaling calibration, and evaluation metrics.
- **No database**, because the demo deletes uploaded videos after processing and keeps job results in memory for only 1 hour.

## Installation and Setup

### Prerequisites

- Python 3.11 or newer and `ffmpeg`
- Node.js 22.18 or newer (`npm`)
- Model weights placed locally in `models/` (`teacher.safetensors`, and optionally `yowo_y2.onnx`) to run inference

### 1. Install and Run the Python API

From the repository root:

```bash
pip install torch torchvision
pip install -e ".[models,api,dev]"
python -m pytest
```

Copy `.env.example` to `.env`, set `SPOTTER_ACCESS_CODE` (and weight paths if needed), then launch the API:

```bash
cp .env.example .env
uvicorn api.main:app --port 8000
```

- Local API URL: `http://localhost:8000` (health check at `GET /v1/health`)
- Batch CLI commands: run `python -m ml --help` (`run`, `summary`, `compare`, `eval`, `kappa`, `calibrate`)

### 2. Install and Run the Web App

From `web/`:

```bash
cd web
npm install
npm test
npm run dev
```

- Local web URL: `http://localhost:3000`
- Copy `web/.env.example` to `web/.env.local` if you need to override `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000`).

### Optional: Running the Analysis Server on a Windows GPU PC

For live video uploads through a Cloudflare quick tunnel (Windows with NVIDIA driver 570+, Python 3.11+):

1. Place the teacher weights at `models\teacher.safetensors` (`models\yolo26m-pose.pt` is optional; Ultralytics downloads it automatically).
2. Install `cloudflared` once:

```powershell
winget install --id Cloudflare.cloudflared
```

3. Open a new PowerShell window from the repository root and run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\serve-gpu.ps1
```

The first run creates `.venv` with CUDA 12.8 PyTorch and downloads V-JEPA 2 (~1.3 GB). Pass `-Python <path>` to reuse an existing environment or `-Code <text>` to set a custom access code. When ready, the script prints the monitoring link (`?server=<tunnel>`) and access code.

### Optional: Rebuilding Pre-Analyzed Sample Clips

The static clips in `web/public/samples/` come from ExamCheat-MultiV (`rimmajeed/examcheating-multiv-video-based-dataset`, CC BY-SA 4.0):

```bash
kaggle datasets download rimmajeed/examcheating-multiv-video-based-dataset -f V2/V2/notes_DSC_0033.MOV -p data/examcheat/v2
kaggle datasets download rimmajeed/examcheating-multiv-video-based-dataset -f V3/V3/DSC_0033.MOV -p data/examcheat/v3
kaggle datasets download rimmajeed/examcheating-multiv-video-based-dataset -f V4/V4/DSC_0033.MOV -p data/examcheat/v4
ffmpeg -ss 8 -i data/examcheat/v2/V2/V2/notes_DSC_0033.MOV -t 15 -an -c:v libx264 -crf 16 data/examcheat/clips/3-v2-notes-dsc0033.mp4
ffmpeg -i data/examcheat/v3/V3/V3/DSC_0033.MOV -an -c:v libx264 -crf 16 data/examcheat/clips/1-v3-dsc0033.mp4
ffmpeg -i data/examcheat/v4/V4/V4/DSC_0033.MOV -an -c:v libx264 -crf 16 data/examcheat/clips/2-v4-dsc0033.mp4
SPOTTER_DEVICE=cpu SPOTTER_POSE_WEIGHTS=models/yolo26m-pose.pt python -m ml run --backend option1 --videos data/examcheat/clips --out runs/samples
```
