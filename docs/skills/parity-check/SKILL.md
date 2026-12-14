---
name: parity-check
description: Use after any change to preprocessing or model code in spotter/, after pinning a new library version, and before a teacher deploy, to prove the teacher in spotter/ still matches the KOICA notebook run.
---

# Parity Check

A mismatch in frame format, pose, ROI, crops, or clip order makes the teacher give confident but wrong predictions. This check compares `spotter.teacher` with the KOICA run on the same test sequences.

## Inputs

- The changed `spotter/` code.
- `models/teacher/`: the five KOICA fold files and `config.json` (A-02).
- `test_probs.csv` from the same KOICA run output.

## Steps

1. Run `pytest spotter` locally and stop on any failure.
2. Open a Kaggle notebook with GPU T4 and the `data-slayer-4` competition data attached. Install the `spotter` package from the Git remote, or from a private Kaggle dataset while the repository is private, and attach `models/teacher/` and `test_probs.csv` as a private Kaggle dataset.
3. Run `python -m ml.parity --n 64 --seed 0` (the script comes with A-04). It draws 64 sequence ids from `sample_submission.csv` with the fixed seed, predicts them with `spotter.teacher`, and compares the results with `test_probs.csv`.
4. Pass when the maximum absolute P(cheat) difference is at most 0.02 and at least 63 of the 64 sequences get the same label at threshold 0.39 (proposal, Q-06).
5. On a failure, compare stage by stage on the worst sequence: frames, keypoints, ROIs, crops, then logits. Fix the first stage that differs and run the check again.

## Rules

- Competition data stays on Kaggle. Copy back only the summary numbers.
- The check compares and never tunes. Nothing is chosen from test sequences.

## Output

Report the environment (GPU, torch, transformers, ultralytics), the maximum and mean difference, the label agreement, the five worst sequence ids with both probabilities, and pass or fail. Record the result in `docs/TODO.md` on the row of the task that triggered the check.
