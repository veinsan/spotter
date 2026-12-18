"""Per-person scores for every second of a video, with three backends (handoff sections 3.1, 3.3, and idea 2B):

- `option1`: YOLO26m-pose, tracking, then the teacher on each person's crops (others painted gray);
- `yowo`: the YOWOv3-M student gives boxes and behavior logits in one pass;
- `hybrid`: YOWO boxes; persons at least ROUTE_MIN_HEIGHT tall go to the teacher, smaller ones keep the YOWO score.
"""
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import numpy as np
import torch

from .boxes import match
from .config import (CLASSES, FPS, HYST_OFF_S, HYST_ON_S, POSE_WEIGHTS, ROUTE_MIN_HEIGHT, TEACHER_FRAMES, THRESHOLD,
                     TRACK_IOU, TRACK_MAX_LOST_S)
from .crops import crop_streams, gray_others, rois
from .smooth import hysteresis
from .teacher import cheat_prob
from .tracker import Tracker, track_second
from .video import iter_seconds, probe


@dataclass
class PersonSecond:
    track: int
    box: np.ndarray  # xyxy
    p: float
    logits: np.ndarray | None
    source: str  # "teacher" or "yowo"


def _median_box(box: np.ndarray) -> np.ndarray:
    return np.nanmedian(box, axis=0)


def score_with_teacher(teacher, frames: list[np.ndarray], tracks: dict[int, dict], ids: list[int],
                       pick: list[int], batch: int = 16) -> list[PersonSecond]:
    """Crops at frames `pick` (ROIs from all frames of the track arrays), other persons painted gray, teacher in batches."""
    h, w = frames[0].shape[:2]
    items = []
    for tid in ids:
        t = tracks[tid]
        roi = rois(t["box"], t["kpts"], w, h)
        if roi is None:
            continue
        sel = [gray_others(frames[f], t["box"][f],
                           [o["box"][f] for oid, o in tracks.items() if oid != tid and not np.isnan(o["box"][f, 0])])
               for f in pick]
        items.append((tid, crop_streams(sel, roi, teacher.sizes), _median_box(t["box"])))
    out = []
    for i in range(0, len(items), batch):
        chunk = items[i:i + batch]
        logits = teacher.logits([np.stack([c[1][s] for c in chunk]) for s in range(len(teacher.sizes))])
        for (tid, _, box), lg, p in zip(chunk, logits, cheat_prob(logits)):
            out.append(PersonSecond(tid, box, float(p), lg.numpy(), "teacher"))
    return out


class Option1:
    name = "option1"

    def __init__(self, pose, teacher):
        self.pose, self.teacher = pose, teacher
        self.reset()

    def reset(self) -> None:
        self.tracker = Tracker(max_lost=TRACK_MAX_LOST_S * FPS)

    def __call__(self, frames: list[np.ndarray]) -> list[PersonSecond]:
        tracks, kept = track_second(self.tracker, self.pose(frames))
        return score_with_teacher(self.teacher, frames, tracks, kept, list(TEACHER_FRAMES))


class YowoBackend:
    name = "yowo"

    def __init__(self, yowo):
        self.yowo = yowo
        self.reset()

    def reset(self) -> None:
        self.tracker = Tracker(max_lost=TRACK_MAX_LOST_S)  # one update per second

    def __call__(self, frames: list[np.ndarray]) -> list[PersonSecond]:
        boxes, _, logits = self.yowo(frames)
        ids = self.tracker.update(boxes)
        probs = cheat_prob(torch.as_tensor(logits, dtype=torch.float32).reshape(-1, len(CLASSES)))
        return [PersonSecond(tid, boxes[j], float(probs[j]), np.asarray(logits[j]), "yowo") for j, tid in enumerate(ids)]


class Hybrid(YowoBackend):
    name = "hybrid"

    def __init__(self, yowo, pose, teacher):
        super().__init__(yowo)
        self.pose, self.teacher = pose, teacher

    def __call__(self, frames: list[np.ndarray]) -> list[PersonSecond]:
        people = super().__call__(frames)
        big = [p.track for p in people if p.box[3] - p.box[1] >= ROUTE_MIN_HEIGHT]
        if not big:
            return people
        sel = [frames[f] for f in TEACHER_FRAMES]
        n = len(sel)
        tracks = {p.track: {"box": np.tile(p.box, (n, 1)).astype(float), "kpts": np.full((n, 17, 3), np.nan)} for p in people}
        ref = np.array([p.box for p in people])
        for f, d in enumerate(self.pose(sel)):  # keypoints for the crops come from pose matched to the YOWO boxes
            for i, j in match(ref, d.boxes, TRACK_IOU):
                tracks[people[i].track]["box"][f] = d.boxes[j]
                tracks[people[i].track]["kpts"][f] = d.kpts[j]
        scored = {s.track: s for s in score_with_teacher(self.teacher, sel, tracks, big, list(range(n)))}
        return [scored.get(p.track, p) for p in people]


def build_result(rows: list[tuple[int, PersonSecond]], info: dict, backend: str, seconds: int, compute_s: float,
                 thr: float = THRESHOLD) -> dict:
    per_track: dict[int, list] = {}
    for t, ps in rows:
        per_track.setdefault(ps.track, []).append((t, ps))
    tracks = []
    for tid, items in sorted(per_track.items()):
        items.sort(key=lambda x: x[0])
        calm = hysteresis([t for t, _ in items], [ps.p for _, ps in items], thr)
        secs = [{"t": t, "box": [round(float(v), 1) for v in ps.box], "p": round(ps.p, 4), "flag": ps.p >= thr, "calm": c,
                 "behavior": CLASSES[int(np.argmax(ps.logits))] if ps.logits is not None else None, "source": ps.source}
                for (t, ps), c in zip(items, calm)]
        tracks.append({"id": tid, "seconds": secs, "max_p": max(s["p"] for s in secs),
                       "flagged_seconds": sum(s["flag"] for s in secs), "calm_flagged_seconds": sum(s["calm"] for s in secs)})
    return {"backend": backend, "threshold": thr, "hysteresis": {"on_s": HYST_ON_S, "off_s": HYST_OFF_S},
            "video": {"width": info["width"], "height": info["height"], "fps": info["fps"], "seconds": seconds},
            "tracks": tracks,
            "timing": {"compute_s": round(compute_s, 3),
                       "compute_ms_per_video_second": round(1000 * compute_s / max(seconds, 1), 1)}}


def analyze(path: str | Path, backend, progress: Callable[[int, int], None] | None = None) -> dict:
    info = probe(path)
    total = int(info["duration_s"])
    backend.reset()
    rows, compute, seconds = [], 0.0, 0
    for sec, frames in iter_seconds(path):
        start = time.perf_counter()
        rows += [(sec, ps) for ps in backend(frames)]
        compute += time.perf_counter() - start
        seconds = sec + 1
        if progress:
            progress(seconds, max(total, seconds))
    return build_result(rows, info, backend.name, seconds, compute)


def result_rows(result: dict, video: str) -> list[dict]:
    """Flat rows (video, track, second, box, p, flag, calm, behavior, source) for CSV files."""
    return [{"video": video, "track": tr["id"], "second": s["t"], "x1": s["box"][0], "y1": s["box"][1], "x2": s["box"][2],
             "y2": s["box"][3], "p": s["p"], "flag": int(s["flag"]), "calm": int(s["calm"]), "behavior": s["behavior"],
             "source": s["source"]} for tr in result["tracks"] for s in tr["seconds"]]


def available_backends(env=os.environ) -> dict[str, bool]:
    teacher = Path(env.get("SPOTTER_TEACHER_WEIGHTS", "models/teacher.safetensors")).exists()
    yowo = Path(env.get("SPOTTER_YOWO_ONNX", "models/yowo_y2.onnx")).exists()
    return {"option1": teacher, "yowo": yowo, "hybrid": teacher and yowo}


def load_backend(name: str, env=os.environ):
    """Build a backend from weight paths in the environment. Raises FileNotFoundError when a file is missing."""
    device = env.get("SPOTTER_DEVICE", "cuda" if torch.cuda.is_available() else "cpu")
    paths = {"teacher": Path(env.get("SPOTTER_TEACHER_WEIGHTS", "models/teacher.safetensors")),
             "yowo": Path(env.get("SPOTTER_YOWO_ONNX", "models/yowo_y2.onnx"))}
    need = {"option1": ["teacher"], "yowo": ["yowo"], "hybrid": ["teacher", "yowo"]}[name]
    for k in need:
        if not paths[k].exists():
            raise FileNotFoundError(f"{k} weights not found: {paths[k]}")
    tile = int(env["SPOTTER_POSE_TILE"]) if env.get("SPOTTER_POSE_TILE") else None
    if name == "yowo":
        from .yowo import Yowo
        return YowoBackend(Yowo(paths["yowo"], device))
    from .pose import PoseDetector
    from .teacher import Teacher
    pose = PoseDetector(env.get("SPOTTER_POSE_WEIGHTS", POSE_WEIGHTS), device=device,
                        imgsz=int(env.get("SPOTTER_POSE_IMGSZ", "640")), tile=tile)
    teacher = Teacher(paths["teacher"], device=device)
    if name == "option1":
        return Option1(pose, teacher)
    from .yowo import Yowo
    return Hybrid(Yowo(paths["yowo"], device), pose, teacher)
