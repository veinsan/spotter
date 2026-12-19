"""Jobs API: upload a classroom video, get per-person scores per second. Run: `uvicorn api.main:app`.

Environment: SPOTTER_ACCESS_CODE (required for jobs), SPOTTER_CORS_ORIGINS (comma list), SPOTTER_TEACHER_WEIGHTS,
SPOTTER_YOWO_ONNX, SPOTTER_POSE_WEIGHTS, SPOTTER_POSE_TILE, SPOTTER_POSE_IMGSZ, SPOTTER_DEVICE, SPOTTER_MAX_MB and
SPOTTER_MAX_SECONDS (upload limits, 300 and 60), SPOTTER_PRELOAD (comma list of backends to load at start). Behind a proxy,
set uvicorn's FORWARDED_ALLOW_IPS to the proxy address so the wrong-code limit counts each client, not the proxy.
"""
import json
import os
import queue
import secrets
import tempfile
import threading
import time
import uuid
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from spotter import pipeline
from spotter.video import probe

MIN_SECONDS = 1
QUEUE_SIZE = 3
RESULT_TTL_S = 3600
SUFFIXES = {".mp4", ".mov", ".webm", ".avi", ".mkv"}
FAILS_MAX, FAILS_WINDOW_S = 10, 600  # wrong access codes per client before a 429
HEADERS = {
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
}


def log(**fields) -> None:
    print(json.dumps({"ts": round(time.time(), 3), **fields}), flush=True)  # no file names, no frames


def create_app(loader=pipeline.load_backend, available=pipeline.available_backends) -> FastAPI:
    # No /docs: the web app is the only client, and the strict CSP below would break the docs page
    app = FastAPI(title="SPOTTER API", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def security_headers(request, call_next):
        response = await call_next(request)
        response.headers.update(HEADERS)
        return response

    origins = [o for o in os.environ.get("SPOTTER_CORS_ORIGINS", "http://localhost:3000").split(",") if o]
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["X-Access-Code"])
    jobs: dict[str, dict] = {}
    backends: dict[str, object] = {}
    work: queue.Queue = queue.Queue()
    lock = threading.Lock()
    stats = {"jobs": 0, "seconds": 0, "persons": 0, "compute_s": 0.0, "failed": 0}
    fails: dict[str, list[float]] = {}
    max_mb = int(os.environ.get("SPOTTER_MAX_MB", "300"))
    max_seconds = int(os.environ.get("SPOTTER_MAX_SECONDS", "60"))
    preload = [n.strip() for n in os.environ.get("SPOTTER_PRELOAD", "").split(",") if n.strip()]

    def check_code(request: Request, x_access_code: str | None = Header(default=None)) -> None:
        code = os.environ.get("SPOTTER_ACCESS_CODE")
        if not code:
            raise HTTPException(503, "SPOTTER_ACCESS_CODE is not set on the server")
        client = request.client.host if request.client else "unknown"
        now = time.time()
        with lock:
            for k in [k for k, v in fails.items() if now - v[-1] > FAILS_WINDOW_S]:
                del fails[k]
            if len(recent := [t for t in fails.get(client, []) if now - t < FAILS_WINDOW_S]) >= FAILS_MAX:
                raise HTTPException(429, "too many wrong access codes, try again in 10 minutes")
            # bytes, so a non-ASCII header is a wrong code and not a server error
            if not x_access_code or not secrets.compare_digest(x_access_code.encode(), code.encode()):
                fails[client] = recent + [now]
                raise HTTPException(401, "wrong access code")

    def worker() -> None:
        for name in preload:  # load before the first job, so a judge does not wait for the model download
            try:
                backends[name] = loader(name)
                log(event="preloaded", backend=name)
            except Exception as e:  # the first job of this backend fails the same way, with the reason in its log line
                log(event="preload_failed", backend=name, error=type(e).__name__, detail=str(e)[:200])
        while True:
            job_id, path, name = work.get()
            job = jobs[job_id]
            job["status"] = "running"
            try:
                if name not in backends:
                    backends[name] = loader(name)
                progress = lambda done, total: job.update(progress={"done": done, "total": total})
                result = pipeline.analyze(path, backends[name], progress)
                job.update(status="done", result=result, finished=time.time())
                with lock:
                    stats["jobs"] += 1
                    stats["seconds"] += result["video"]["seconds"]
                    stats["persons"] += len(result["tracks"])
                    stats["compute_s"] += result["timing"]["compute_s"]
                log(event="job_done", job=job_id, backend=name, seconds=result["video"]["seconds"],
                    tracks=len(result["tracks"]), ms_per_video_second=result["timing"]["compute_ms_per_video_second"])
            except Exception as e:  # the job fails, the worker keeps serving; the client gets no internals
                job.update(status="failed", error="analysis failed", finished=time.time())
                with lock:
                    stats["failed"] += 1
                log(event="job_failed", job=job_id, backend=name, error=type(e).__name__, detail=str(e)[:200])
            finally:
                Path(path).unlink(missing_ok=True)
                work.task_done()

    threading.Thread(target=worker, daemon=True).start()

    def expire() -> None:
        now = time.time()
        for k in [k for k, j in jobs.items() if j.get("finished") and now - j["finished"] > RESULT_TTL_S]:
            del jobs[k]

    @app.get("/v1/health")
    def health():
        return {"status": "ok", "available": available(), "loaded": sorted(backends), "queued": work.qsize(),
                "limits": {"max_mb": max_mb, "min_seconds": MIN_SECONDS, "max_seconds": max_seconds}}

    @app.post("/v1/jobs", status_code=202, dependencies=[Depends(check_code)])
    def create_job(file: UploadFile = File(...), backend: str = Form("option1")):
        expire()
        if backend not in ("option1", "yowo", "hybrid"):
            raise HTTPException(422, "backend must be option1, yowo, or hybrid")
        if not available().get(backend):
            raise HTTPException(503, f"{backend} weights are not installed on this server")
        suffix = Path(file.filename or "").suffix.lower()
        if suffix not in SUFFIXES:
            raise HTTPException(415, "upload an MP4, MOV, WebM, AVI, or MKV video")
        if work.qsize() >= QUEUE_SIZE:
            raise HTTPException(429, "queue is full, try again later")
        fd, tmp = tempfile.mkstemp(suffix=suffix)
        size = 0
        with os.fdopen(fd, "wb") as out:
            while chunk := file.file.read(1 << 20):
                size += len(chunk)
                if size > max_mb * 1024 * 1024:
                    out.close()
                    Path(tmp).unlink(missing_ok=True)
                    raise HTTPException(413, f"file is larger than {max_mb} MB")
                out.write(chunk)
        try:
            info = probe(tmp)
        except ValueError:
            Path(tmp).unlink(missing_ok=True)
            raise HTTPException(415, "the file is not a readable video")
        if not MIN_SECONDS <= info["duration_s"] <= max_seconds:
            Path(tmp).unlink(missing_ok=True)
            raise HTTPException(422, f"video must last {MIN_SECONDS} to {max_seconds} seconds")
        job_id = uuid.uuid4().hex
        jobs[job_id] = {"status": "queued", "backend": backend, "progress": {"done": 0, "total": int(info["duration_s"])},
                        "result": None, "error": None, "created": time.time()}
        work.put((job_id, tmp, backend))
        return {"job_id": job_id}

    @app.get("/v1/jobs/{job_id}", dependencies=[Depends(check_code)])
    def get_job(job_id: str):
        expire()
        if job_id not in jobs:
            raise HTTPException(404, "unknown or expired job")
        j = jobs[job_id]
        return {k: j[k] for k in ("status", "backend", "progress", "result", "error")}

    @app.get("/v1/stats", dependencies=[Depends(check_code)])
    def get_stats():
        with lock:
            s = dict(stats)
        s["ms_per_video_second"] = round(1000 * s["compute_s"] / s["seconds"], 1) if s["seconds"] else None
        return s

    return app


app = create_app()
