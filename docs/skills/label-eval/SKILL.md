---
name: label-eval
description: Use when the team labels real classroom video per person and scores backends against those labels, or calibrates the threshold (handoff.md ideas 1 and 3).
---

# Label and Evaluate

Per-person labels turn real-video numbers from agreement with the teacher into agreement with the truth.

## Inputs

- The videos to label: the 4 labeled V2 recordings of ExamCheat-MultiV and 5 to 10 V5 videos.
- An option 1 run on them: `python -m ml run --backend option1 --videos data/examcheat/label --out runs/label_option1` (one result JSON per video plus `predictions.csv`).

## Steps

1. Labeling: on `/label`, open a video and its result JSON, choose a track, mark the start and end second, the label, and the behavior. Rules: "lihat bawah meja" counts from the moment the head starts to bow as part of that movement; hands under the desk without cheating activity are normal. Export one CSV per video and labeler into `data/labels/`.
2. Agreement: a second labeler labels the same 20% of the videos. `python -m ml kappa --a data/labels/a.csv --b data/labels/b.csv --out ml/results/kappa.json`.
3. Evaluation, option 1 (shares the track numbers): `python -m ml eval --labels data/labels/all.csv --pred runs/label_option1/predictions.csv --calm --out ml/results/eval_option1.json`.
4. Evaluation, YOWOv3 or hybrid (find people themselves): add `--ref runs/label_option1/predictions.csv` so boxes match by Hungarian IoU of at least 0.5, for example `--pred runs/label_yowo/predictions.csv --out ml/results/eval_yowo.json`.
5. Calibration: choose the calibration videos before looking at any test result, then `python -m ml calibrate --labels data/labels/all.csv --pred runs/label_option1/predictions.csv --calib-videos calib.txt --out ml/results/calibrate_option1.json`.

## Rules

- Labelers never see model scores while labeling: the Label page shows track numbers only.
- The calibration videos never count in the reported test numbers.
- Labels stay in `data/` (untracked); only the metric JSON files go to `ml/results/`.

## Output

Report kappa, F1-macro, AUC, false alarms per person-minute, and their CI90 by person for each backend, with the calibrated threshold and its before and after numbers. Record them on rows D-05 and D-06 of `docs/TODO.md`.
