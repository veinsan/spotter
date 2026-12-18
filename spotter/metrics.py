"""Evaluation against per-person labels and calibration (handoff idea 1 evaluation and idea 3)."""
import numpy as np
from scipy.special import expit, logit
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score, roc_auc_score

from .boxes import match


def f1_macro(y, yhat) -> float:
    return float(f1_score(y, yhat, average="macro", labels=[0, 1], zero_division=0))


def auc(y, p) -> float:
    y = np.asarray(y)
    return float(roc_auc_score(y, p)) if 0 < y.sum() < len(y) else float("nan")


def false_alarms_per_person_minute(y, yhat) -> float:
    """Flagged seconds labeled normal, per minute of labeled person-time."""
    y, yhat = np.asarray(y), np.asarray(yhat)
    return float(np.sum((yhat == 1) & (y == 0)) / max(len(y) / 60, 1e-9))


def summarize(y, p, thr: float) -> dict:
    yhat = (np.asarray(p) >= thr).astype(int)
    return {"n": int(len(y)), "positives": int(np.sum(y)), "f1_macro": f1_macro(y, yhat), "auc": auc(y, p),
            "false_alarms_per_person_minute": false_alarms_per_person_minute(y, yhat)}


def bootstrap_ci(groups, y, p, thr: float, n: int = 1000, seed: int = 42) -> dict:
    """90% intervals by resampling groups (persons or participants) with replacement."""
    groups, y, p = np.asarray(groups), np.asarray(y), np.asarray(p)
    uniq = np.unique(groups)
    idx = {g: np.flatnonzero(groups == g) for g in uniq}
    rng = np.random.default_rng(seed)
    f1s, aucs = [], []
    for _ in range(n):
        take = np.concatenate([idx[g] for g in rng.choice(uniq, len(uniq))])
        f1s.append(f1_macro(y[take], (p[take] >= thr).astype(int)))
        aucs.append(auc(y[take], p[take]))
    q = lambda v: [float(np.nanquantile(v, 0.05)), float(np.nanquantile(v, 0.95))]
    return {"f1_macro_ci90": q(f1s), "auc_ci90": q(aucs), "groups": int(len(uniq))}


def join_by_track(labels: list[dict], preds: list[dict]) -> list[tuple[dict, dict]]:
    """Pairs on (video, track, second), for predictions that share the labeled tracks (option 1)."""
    by_key = {(r["video"], int(r["track"]), int(r["second"])): r for r in preds}
    return [(lab, by_key[k]) for lab in labels if (k := (lab["video"], int(lab["track"]), int(lab["second"]))) in by_key]


def join_by_iou(labels: list[dict], ref: list[dict], preds: list[dict], min_iou: float = 0.5) -> tuple[list[tuple[dict, dict]], int]:
    """For models that find persons themselves: each second, Hungarian IoU between the boxes of the labeled tracks
    (from the reference option 1 run) and the model's boxes. Returns pairs and the unmatched model detections."""
    box = lambda r: [float(r["x1"]), float(r["y1"]), float(r["x2"]), float(r["y2"])]
    ref_box = {(r["video"], int(r["track"]), int(r["second"])): box(r) for r in ref}
    pred_by_sec: dict[tuple, list] = {}
    for r in preds:
        pred_by_sec.setdefault((r["video"], int(r["second"])), []).append(r)
    lab_by_sec: dict[tuple, list] = {}
    for lab in labels:
        if (lab["video"], int(lab["track"]), int(lab["second"])) in ref_box:
            lab_by_sec.setdefault((lab["video"], int(lab["second"])), []).append(lab)
    pairs, unmatched = [], 0
    for key, cand in pred_by_sec.items():
        labs = lab_by_sec.get(key, [])
        a = np.array([ref_box[(l["video"], int(l["track"]), int(l["second"]))] for l in labs]).reshape(-1, 4)
        b = np.array([box(r) for r in cand]).reshape(-1, 4)
        m = match(a, b, min_iou)
        pairs += [(labs[i], cand[j]) for i, j in m]
        unmatched += len(cand) - len(m)
    return pairs, unmatched


def fit_platt(p, y) -> tuple[float, float]:
    """Logistic recalibration on logit(p); returns (a, b) for sigmoid(a * logit(p) + b)."""
    x = logit(np.clip(np.asarray(p, float), 1e-6, 1 - 1e-6)).reshape(-1, 1)
    lr = LogisticRegression(C=1e6).fit(x, np.asarray(y))
    return float(lr.coef_[0, 0]), float(lr.intercept_[0])


def apply_platt(p, a: float, b: float) -> np.ndarray:
    return expit(a * logit(np.clip(np.asarray(p, float), 1e-6, 1 - 1e-6)) + b)


def best_threshold(y, p) -> float:
    grid = np.round(np.arange(0.05, 0.96, 0.01), 2)
    return float(grid[int(np.argmax([f1_macro(y, (np.asarray(p) >= t).astype(int)) for t in grid]))])
