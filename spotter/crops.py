"""Body, hands, and head crops with the teacher's rules (KOICA notebook section 4.4, handoff section 1)."""
import cv2
import numpy as np

from .config import BODY_SCALE, GRAY, HAND_MIN, HAND_SCALE, HEAD_MIN, HEAD_SCALE, KP_CONF, MIN_SIDE, STREAMS

Roi = tuple[int, int, int]  # x, y, side


def square(cx: float, cy: float, side: float, w: int, h: int) -> Roi:
    side = float(np.clip(side, MIN_SIDE, min(w, h)))
    return int(np.clip(cx - side / 2, 0, w - side)), int(np.clip(cy - side / 2, 0, h - side)), int(side)


def _part(kpts: np.ndarray, idx: list[int], body: Roi, scale: float, min_frac: float, fallback_y: float, w: int, h: int) -> Roi:
    pts = kpts[:, idx, :2][np.nan_to_num(kpts[:, idx, 2]) > KP_CONF]
    x, y, s = body
    if len(pts) == 0:
        return square(x + s / 2, y + fallback_y * s, min_frac * s, w, h)
    cx, cy = np.median(pts[:, 0]), np.median(pts[:, 1])
    ext = max(np.abs(pts[:, 0] - cx).max(), np.abs(pts[:, 1] - cy).max())
    return square(cx, cy, max(2 * ext * scale, min_frac * s), w, h)


def rois(box: np.ndarray, kpts: np.ndarray, w: int, h: int) -> dict[str, Roi] | None:
    """box (n, 4) and kpts (n, 17, 3) over one second, NaN rows where the person was not found."""
    ok = ~np.isnan(box[:, 0])
    if not ok.any():
        return None
    b = box[ok]
    x1, y1, x2, y2 = b[:, 0].min(), b[:, 1].min(), b[:, 2].max(), b[:, 3].max()
    body = square((x1 + x2) / 2, (y1 + y2) / 2, max(x2 - x1, y2 - y1) * BODY_SCALE, w, h)
    return {"body": body,
            "hands": _part(kpts, [9, 10], body, HAND_SCALE, HAND_MIN, 0.70, w, h),
            "head": _part(kpts, [0, 1, 2, 3, 4], body, HEAD_SCALE, HEAD_MIN, 0.25, w, h)}


def gray_others(frame: np.ndarray, own: np.ndarray | None, others: list[np.ndarray]) -> np.ndarray:
    """Paint other persons' boxes gray; the person's own box stays intact where boxes overlap."""
    if not others:
        return frame
    h, w = frame.shape[:2]
    clip = lambda b: (int(np.clip(b[0], 0, w)), int(np.clip(b[1], 0, h)), int(np.clip(b[2], 0, w)), int(np.clip(b[3], 0, h)))
    out = frame.copy()
    for b in others:
        x1, y1, x2, y2 = clip(b)
        out[y1:y2, x1:x2] = GRAY
    if own is not None and not np.isnan(own[0]):
        x1, y1, x2, y2 = clip(own)
        out[y1:y2, x1:x2] = frame[y1:y2, x1:x2]
    return out


def crop_streams(frames: list[np.ndarray], roi: dict[str, Roi], sizes: dict[str, int] = STREAMS) -> list[np.ndarray]:
    """One uint8 RGB array (frames, n, n, 3) per stream, in the order of sizes."""
    out = []
    for name, n in sizes.items():
        x, y, side = roi[name]
        out.append(np.ascontiguousarray(np.stack(
            [cv2.resize(f[y:y + side, x:x + side], (n, n), interpolation=cv2.INTER_LINEAR) for f in frames])[..., ::-1]))
    return out
