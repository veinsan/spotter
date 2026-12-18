"""Track IDs across frames and seconds (handoff 3.1 step 3)."""
import numpy as np
from scipy.optimize import linear_sum_assignment

from .boxes import iou_matrix
from .config import MIN_FRAMES_PER_SECOND, SMALL_PERSON_PX, TRACK_IOU


class Tracker:
    """Hungarian on IoU >= min_iou; small persons may also match on center distance. A track is dropped after max_lost missed updates."""

    def __init__(self, max_lost: int, min_iou: float = TRACK_IOU, small_px: float = SMALL_PERSON_PX):
        self.max_lost, self.min_iou, self.small_px = max_lost, min_iou, small_px
        self.boxes: dict[int, np.ndarray] = {}
        self.lost: dict[int, int] = {}
        self.next_id = 1

    def update(self, boxes: np.ndarray) -> list[int]:
        boxes = np.asarray(boxes, float).reshape(-1, 4)
        ids = list(self.boxes)
        prev = np.array([self.boxes[i] for i in ids]).reshape(-1, 4)
        out = [0] * len(boxes)
        if len(prev) and len(boxes):
            iou = iou_matrix(prev, boxes)
            hp, hb = prev[:, 3] - prev[:, 1], boxes[:, 3] - boxes[:, 1]
            cp = np.c_[(prev[:, 0] + prev[:, 2]) / 2, (prev[:, 1] + prev[:, 3]) / 2]
            cb = np.c_[(boxes[:, 0] + boxes[:, 2]) / 2, (boxes[:, 1] + boxes[:, 3]) / 2]
            dist = np.linalg.norm(cp[:, None] - cb[None], axis=2)
            gate = 0.5 * np.maximum(hp[:, None], hb[None, :])
            small = (np.minimum(hp[:, None], hb[None, :]) < self.small_px) & (dist < gate)
            # IoU matches score above min_iou; center fallbacks score below it, closer is better; -1 forbids a pair
            score = np.where(iou >= self.min_iou, iou, np.where(small, self.min_iou * (1 - dist / np.maximum(gate, 1e-9)), -1.0))
            for r, c in zip(*linear_sum_assignment(-score)):
                if score[r, c] >= 0:
                    out[c] = ids[r]
        matched = set(out)
        for tid in ids:
            if tid not in matched:
                self.lost[tid] += 1
                if self.lost[tid] > self.max_lost:
                    del self.boxes[tid], self.lost[tid]
        for j, tid in enumerate(out):
            if tid == 0:
                tid = out[j] = self.next_id
                self.next_id += 1
            self.boxes[tid], self.lost[tid] = boxes[j], 0
        return out


def track_second(tracker: Tracker, dets: list) -> tuple[dict[int, dict], list[int]]:
    """Feed one second of per-frame Detections. Returns every track's boxes and keypoints per frame (NaN when missing)
    and the IDs seen in at least MIN_FRAMES_PER_SECOND frames, the only ones that get a score."""
    n = len(dets)
    tracks: dict[int, dict] = {}
    for f, d in enumerate(dets):
        for j, tid in enumerate(tracker.update(d.boxes)):
            t = tracks.setdefault(tid, {"box": np.full((n, 4), np.nan), "kpts": np.full((n, 17, 3), np.nan)})
            t["box"][f], t["kpts"][f] = d.boxes[j], d.kpts[j]
    kept = [tid for tid, t in tracks.items() if np.sum(~np.isnan(t["box"][:, 0])) >= MIN_FRAMES_PER_SECOND]
    return tracks, kept
