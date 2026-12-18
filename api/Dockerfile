# CPU image: serves the yowo backend; option1 and hybrid run here too, but slowly. Build from the repository root:
#   docker build -f api/Dockerfile -t spotter-api .
FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libgl1 libglib2.0-0 \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY pyproject.toml ./
COPY spotter ./spotter
COPY api ./api
COPY ml ./ml
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir ".[models,api]"
ENV PYTHONUNBUFFERED=1 SPOTTER_DEVICE=cpu HF_HOME=/app/models/hf \
    SPOTTER_TEACHER_WEIGHTS=/app/models/teacher.safetensors SPOTTER_YOWO_ONNX=/app/models/yowo_y2.onnx
EXPOSE 8000
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
