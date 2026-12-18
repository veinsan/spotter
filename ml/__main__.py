"""Offline jobs. Run from the repository root: `python -m ml <command> --help`.

run        backend over a folder of videos -> one result JSON per video + predictions.csv (pseudo-labels, room tests)
summary    flag rates per video from predictions.csv (handoff 4.5)
compare    agreement of a model with a reference run, boxes matched by IoU (handoff 4.2 and 4.3, idea 5)
eval       F1-macro, AUC, false alarms per person-minute against per-person labels, CI by person (idea 1)
kappa      agreement between two labelers (idea 1)
calibrate  Platt scaling and threshold from calibration videos, tested on the other videos (idea 3)
"""
import argparse
import csv
import json
import sys
from pathlib import Path

import numpy as np

from spotter import labels as L
from spotter import metrics as M
from spotter.config import THRESHOLD

VIDEO_EXT = {".mp4", ".mov", ".avi", ".mkv", ".webm"}


def read_csv(path) -> list[dict]:
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_csv(path, rows: list[dict]) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        if rows:
            w = csv.DictWriter(f, fieldnames=list(rows[0]))
            w.writeheader()
            w.writerows(rows)


def emit(obj: dict, out: str | None) -> None:
    text = json.dumps(obj, indent=2)
    if out:
        Path(out).parent.mkdir(parents=True, exist_ok=True)
        Path(out).write_text(text, encoding="utf-8")
    print(text)


def cmd_run(a):
    from spotter.pipeline import analyze, load_backend, result_rows

    backend = load_backend(a.backend)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    videos = sorted(p for p in Path(a.videos).rglob("*") if p.suffix.lower() in VIDEO_EXT)
    rows = []
    for i, v in enumerate(videos, 1):
        res = analyze(v, backend)
        (out / f"{v.stem}.json").write_text(json.dumps(res), encoding="utf-8")
        rows += result_rows(res, v.name)
        print(f"[{i}/{len(videos)}] {v.name}: {len(res['tracks'])} tracks, {res['timing']['compute_ms_per_video_second']} ms per video second")
        write_csv(out / "predictions.csv", rows)  # rewritten after each video so a stopped run keeps its rows


def cmd_summary(a):
    rows = read_csv(a.pred)
    per = {}
    for r in rows:
        v = per.setdefault(r["video"], {"tracks": set(), "person_seconds": 0, "flag": 0, "calm": 0, "behaviors": {}})
        v["tracks"].add(r["track"])
        v["person_seconds"] += 1
        v["flag"] += int(float(r["p"]) >= a.thr)
        v["calm"] += int(r["calm"])
        v["behaviors"][r["behavior"]] = v["behaviors"].get(r["behavior"], 0) + 1
    report = {k: {"tracks": len(v["tracks"]), "person_seconds": v["person_seconds"],
                  "flag_rate": v["flag"] / v["person_seconds"], "calm_flag_rate": v["calm"] / v["person_seconds"],
                  "behaviors": v["behaviors"]} for k, v in sorted(per.items())}
    total = sum(v["person_seconds"] for v in per.values())
    emit({"threshold": a.thr, "person_seconds": total,
          "flag_rate": sum(v["flag"] for v in per.values()) / max(total, 1), "videos": report}, a.out)


def cmd_compare(a):
    ref, other = read_csv(a.ref), read_csv(a.pred)
    as_label = [dict(r, label=int(float(r["p"]) >= a.thr)) for r in ref]  # reference tracks play the labeled role
    pairs, unmatched = M.join_by_iou(as_label, ref, other, a.min_iou)
    pr = np.array([float(x["p"]) for x, _ in pairs])
    po = np.array([float(y["p"]) for _, y in pairs])
    seconds = len({(r["video"], r["second"]) for r in other})
    emit({"pairs": len(pairs), "reference_person_seconds": len(ref), "found": len(pairs) / max(len(ref), 1),
          "score_correlation": float(np.corrcoef(pr, po)[0, 1]) if len(pairs) > 1 else float("nan"),
          "same_decision": float(np.mean((pr >= a.thr) == (po >= a.thr))) if len(pairs) else float("nan"),
          "unmatched_detections_per_second": unmatched / max(seconds, 1)}, a.out)


def _pairs(a):
    labels = L.read(a.labels)
    preds = read_csv(a.pred)
    if a.ref:
        pairs, unmatched = M.join_by_iou(labels, read_csv(a.ref), preds, a.min_iou)
    else:
        pairs, unmatched = M.join_by_track(labels, preds), None
    return labels, pairs, unmatched


def cmd_eval(a):
    labels, pairs, unmatched = _pairs(a)
    y = np.array([lab["label"] for lab, _ in pairs])
    p = np.array([float(r["p"]) for _, r in pairs])
    persons = [f"{lab['video']}#{lab['track']}" for lab, _ in pairs]
    out = {"labeled_person_seconds": len(labels), "matched": len(pairs), "threshold": a.thr, **M.summarize(y, p, a.thr)}
    if a.calm:
        calm = np.array([int(r["calm"]) for _, r in pairs])
        out["calm"] = {"f1_macro": M.f1_macro(y, calm), "false_alarms_per_person_minute": M.false_alarms_per_person_minute(y, calm)}
    if unmatched is not None:
        out["unmatched_detections"] = unmatched
    if len(pairs):
        out.update(M.bootstrap_ci(persons, y, p, a.thr))
    emit(out, a.out)


def cmd_kappa(a):
    emit(L.cohen_kappa(L.read(a.a), L.read(a.b)), a.out)


def cmd_calibrate(a):
    _, pairs, _ = _pairs(a)
    calib = set(Path(a.calib_videos).read_text(encoding="utf-8").split()) if Path(a.calib_videos).exists() else set(a.calib_videos.split(","))
    split = lambda keep: [(lab, r) for lab, r in pairs if (lab["video"] in calib) == keep]
    cal, test = split(True), split(False)
    if not cal or not test:
        sys.exit("need labeled seconds in both the calibration videos and the other videos")
    yc, pc = np.array([l["label"] for l, _ in cal]), np.array([float(r["p"]) for _, r in cal])
    yt, pt = np.array([l["label"] for l, _ in test]), np.array([float(r["p"]) for _, r in test])
    ca, cb = M.fit_platt(pc, yc)
    thr = M.best_threshold(yc, M.apply_platt(pc, ca, cb))
    emit({"calibration_videos": sorted(calib), "platt": {"a": ca, "b": cb}, "threshold": thr,
          "test_before": M.summarize(yt, pt, a.thr), "test_after": M.summarize(yt, M.apply_platt(pt, ca, cb), thr)}, a.out)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="python -m ml", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("run")
    s.add_argument("--backend", choices=["option1", "yowo", "hybrid"], required=True)
    s.add_argument("--videos", required=True)
    s.set_defaults(fn=cmd_run)
    s = sub.add_parser("summary")
    s.add_argument("--pred", required=True)
    s.set_defaults(fn=cmd_summary)
    s = sub.add_parser("compare")
    s.add_argument("--ref", required=True, help="predictions.csv of the reference run (option 1)")
    s.add_argument("--pred", required=True)
    s.set_defaults(fn=cmd_compare)
    for name, fn in (("eval", cmd_eval), ("calibrate", cmd_calibrate)):
        s = sub.add_parser(name)
        s.add_argument("--labels", required=True)
        s.add_argument("--pred", required=True)
        s.add_argument("--ref", help="option 1 predictions.csv holding the labeled tracks' boxes; set it for models that detect persons themselves")
        s.set_defaults(fn=fn)
        if name == "eval":
            s.add_argument("--calm", action="store_true", help="also score the hysteresis status")
        else:
            s.add_argument("--calib-videos", required=True, help="comma list or a file of video names")
    s = sub.add_parser("kappa")
    s.add_argument("--a", required=True)
    s.add_argument("--b", required=True)
    s.set_defaults(fn=cmd_kappa)
    for p in sub.choices.values():
        p.add_argument("--thr", type=float, default=THRESHOLD)
        p.add_argument("--min-iou", type=float, default=0.5)
        p.add_argument("--out", required=p.prog.endswith("run"), help="output folder for run, JSON file otherwise")
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
