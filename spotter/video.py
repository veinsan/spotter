"""Decode a video into 1-second groups of 30 frames, whatever its frame rate (handoff 3.1 step 1)."""
from collections.abc import Iterator
from pathlib import Path

import cv2
import numpy as np

from .config import FPS


def _open(path: str | Path) -> cv2.VideoCapture:
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError(f"cannot open video: {path}")
    cap.set(cv2.CAP_PROP_ORIENTATION_AUTO, 1)  # apply MOV rotation metadata
    return cap


def probe(path: str | Path) -> dict:
    cap = _open(path)
    try:
        fps = cap.get(cv2.CAP_PROP_FPS)
        frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        ok, frame = cap.read()
    finally:
        cap.release()
    if not ok or not fps or fps <= 0:
        raise ValueError(f"no readable frames or frame rate: {path}")
    h, w = frame.shape[:2]
    return {"fps": float(fps), "frames": frames, "width": w, "height": h, "duration_s": frames / fps}


def iter_seconds(path: str | Path) -> Iterator[tuple[int, list[np.ndarray]]]:
    """Yield (second, 30 BGR frames). Each target frame is the source frame nearest to its time; a last partial second is dropped."""
    cap = _open(path)
    src_fps = cap.get(cv2.CAP_PROP_FPS)
    if not src_fps or src_fps <= 0:
        cap.release()
        raise ValueError(f"video has no frame rate: {path}")
    target, index, buf = 0, 0, []
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            while int(target * src_fps / FPS + 0.5) == index:
                buf.append(frame)
                target += 1
                if len(buf) == FPS:
                    yield target // FPS - 1, buf
                    buf = []
            index += 1
    finally:
        cap.release()
