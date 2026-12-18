"""Per-person labels for real classroom video (handoff idea 1): table video, track, second, label, behavior, labeler."""
import csv
from pathlib import Path

import numpy as np

LABEL_BEHAVIORS = ("lihat_bawah_meja", "baca_contekan", "intip", "jam_pintar", "ponsel", "lainnya", "normal")
FIELDS = ("video", "track", "second", "label", "behavior", "labeler")


def expand(video: str, track: int, start: int, end: int, label: int, behavior: str, labeler: str) -> list[dict]:
    """One row per second, start and end included."""
    if label not in (0, 1) or behavior not in LABEL_BEHAVIORS or end < start:
        raise ValueError(f"bad label range: {label}, {behavior}, {start}-{end}")
    return [dict(video=video, track=int(track), second=s, label=label, behavior=behavior, labeler=labeler)
            for s in range(int(start), int(end) + 1)]


def read(path: str | Path) -> list[dict]:
    with open(path, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        r["track"], r["second"], r["label"] = int(r["track"]), int(r["second"]), int(r["label"])
    return rows


def write(path: str | Path, rows: list[dict]) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows({k: r[k] for k in FIELDS} for r in rows)


def cohen_kappa(a: list[dict], b: list[dict]) -> dict:
    """Kappa on the (video, track, second) keys both labelers marked."""
    ka = {(r["video"], r["track"], r["second"]): r["label"] for r in a}
    kb = {(r["video"], r["track"], r["second"]): r["label"] for r in b}
    keys = sorted(ka.keys() & kb.keys())
    if not keys:
        return {"n": 0, "kappa": float("nan"), "agreement": float("nan")}
    x, y = np.array([ka[k] for k in keys]), np.array([kb[k] for k in keys])
    po = float(np.mean(x == y))
    pe = float(np.mean(x) * np.mean(y) + (1 - np.mean(x)) * (1 - np.mean(y)))
    return {"n": len(keys), "agreement": po, "kappa": (po - pe) / (1 - pe) if pe < 1 else 1.0}
