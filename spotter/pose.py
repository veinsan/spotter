"""YOLO26-pose person detection, with optional upscaling or overlapping tiles for small persons (handoff 3.1 step 2)."""
from dataclasses import dataclass

import numpy as np

from .boxes import nms
from .config import POSE_CONF, POSE_WEIGHTS, TILE_OVERLAP


@dataclass
class Detections:
    boxes: np.ndarray  # (n, 4) xyxy
    scores: np.ndarray  # (n,)
    kpts: np.ndarray  # (n, 17, 3) x, y, confidence

    @staticmethod
    def empty() -> "Detections":
        return Detections(np.zeros((0, 4)), np.zeros(0), np.zeros((0, 17, 3)))

    def shifted(self, dx: float, dy: float) -> "Detections":
        k = self.kpts.copy()
        k[..., 0] += dx
        k[..., 1] += dy
        return Detections(self.boxes + [dx, dy, dx, dy], self.scores, k)


def tile_grid(w: int, h: int, tile: int, overlap: float = TILE_OVERLAP) -> list[tuple[int, int, int, int]]:
    """Square tiles that cover the frame, with the given overlap between neighbors."""
    def starts(n: int) -> list[int]:
        if n <= tile:
            return [0]
        return sorted(set(range(0, n - tile, max(1, int(tile * (1 - overlap))))) | {n - tile})
    return [(x, y, min(x + tile, w), min(y + tile, h)) for y in starts(h) for x in starts(w)]


def merge(parts: list[Detections], iou: float = 0.5, inside: float = 0.7) -> Detections:
    """NMS, then drop boxes lying mostly inside a kept box: a person cut at a tile border leaves a partial box."""
    parts = [p for p in parts if len(p.boxes)]
    if not parts:
        return Detections.empty()
    boxes = np.concatenate([p.boxes for p in parts])
    scores = np.concatenate([p.scores for p in parts])
    kpts = np.concatenate([p.kpts for p in parts])
    keep = []
    for i in nms(boxes, scores, iou):
        b = boxes[i]
        area = max((b[2] - b[0]) * (b[3] - b[1]), 1e-9)
        k = boxes[keep].reshape(-1, 4)
        inter = (np.clip(np.minimum(k[:, 2], b[2]) - np.maximum(k[:, 0], b[0]), 0, None)
                 * np.clip(np.minimum(k[:, 3], b[3]) - np.maximum(k[:, 1], b[1]), 0, None))
        if not np.any(inter / area >= inside):
            keep.append(i)
    return Detections(boxes[keep], scores[keep], kpts[keep])


def _from_result(r) -> Detections:
    if r.boxes is None or len(r.boxes) == 0:
        return Detections.empty()
    boxes = r.boxes.xyxy.cpu().numpy().astype(float)
    kpts = r.keypoints.data.cpu().numpy().astype(float) if r.keypoints is not None else np.full((len(boxes), 17, 3), np.nan)
    return Detections(boxes, r.boxes.conf.cpu().numpy().astype(float), kpts)


class PoseDetector:
    def __init__(self, weights: str = POSE_WEIGHTS, device: str | None = None, imgsz: int = 640,
                 tile: int | None = None, conf: float = POSE_CONF):
        from ultralytics import YOLO

        self.model, self.device, self.imgsz, self.tile, self.conf = YOLO(weights), device, imgsz, tile, conf

    def _predict(self, images: list[np.ndarray]) -> list[Detections]:
        res = self.model.predict(images, imgsz=self.imgsz, conf=self.conf, classes=[0], device=self.device, verbose=False)
        return [_from_result(r) for r in res]

    def __call__(self, frames: list[np.ndarray]) -> list[Detections]:
        if not self.tile:
            return self._predict(frames)
        out = []
        for f in frames:
            grid = tile_grid(f.shape[1], f.shape[0], self.tile)
            tiles = self._predict([f[y0:y1, x0:x1] for x0, y0, x1, y1 in grid])
            # the full frame keeps large persons whole; tiles find the small ones
            out.append(merge(self._predict([f]) + [d.shifted(x0, y0) for d, (x0, y0, _, _) in zip(tiles, grid)]))
        return out
