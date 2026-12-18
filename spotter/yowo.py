"""YOWOv3-M student through ONNX Runtime (handoff 3.3).

Export contract, written by the export step on the GPU machine (ARCHITECTURE R-02):
- input `clip`: uint8 (1, 16, H, W, 3) RGB, the 16 frames spread over one second with the key frame last,
  H and W padded at the bottom and right to multiples of 32;
- output `pred`: float32 (1, A, 14) per anchor: x1, y1, x2, y2 in input pixels, person probability, 9 behavior logits.
"""
from pathlib import Path

import numpy as np

from .boxes import nms
from .config import FPS, YOWO_FRAMES, YOWO_STRIDE

CLIP_INDEX = np.round(np.linspace(0, FPS - 1, YOWO_FRAMES)).astype(int)  # last index is the key frame


def pad_clip(frames: list[np.ndarray]) -> np.ndarray:
    """Pick 16 frames, BGR to RGB, pad to multiples of 32."""
    clip = np.stack([frames[i] for i in CLIP_INDEX])[..., ::-1]
    _, h, w, _ = clip.shape
    ph, pw = -h % YOWO_STRIDE, -w % YOWO_STRIDE
    return np.ascontiguousarray(np.pad(clip, ((0, 0), (0, ph), (0, pw), (0, 0))))[None]


def decode(pred: np.ndarray, w: int, h: int, conf: float = 0.25, iou: float = 0.5) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(boxes xyxy clipped to the frame, person probabilities, behavior logits) after NMS."""
    p = np.asarray(pred, float).reshape(-1, 14)
    p = p[p[:, 4] >= conf]
    if len(p) == 0:
        return np.zeros((0, 4)), np.zeros(0), np.zeros((0, 9))
    boxes = np.clip(p[:, :4], 0, [w, h, w, h])
    keep = nms(boxes, p[:, 4], iou)
    return boxes[keep], p[keep, 4], p[keep, 5:]


class Yowo:
    def __init__(self, onnx_path: str | Path, device: str = "cpu"):
        import onnxruntime as ort

        providers = ["CUDAExecutionProvider", "CPUExecutionProvider"] if device.startswith("cuda") else ["CPUExecutionProvider"]
        self.session = ort.InferenceSession(str(onnx_path), providers=providers)

    def __call__(self, frames: list[np.ndarray]) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        h, w = frames[0].shape[:2]
        pred = self.session.run(["pred"], {"clip": pad_clip(frames)})[0]
        return decode(pred, w, h)
