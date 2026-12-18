---
name: parity-check
description: Use when real teacher weights arrive, after any change to the teacher path in spotter/ (frame sampling, pose, tracking, crops, gray-out, normalization, score), and before a teacher deploy, to prove option 1 here matches the option 1 run of handoff.md.
---

# Parity Check

The option 1 run on the GPU machine scored 210 real ExamCheat videos (`handoff.md` section 3.1). This repository rebuilt that path from its description, so it must reproduce those scores before any number from it reaches a slide.

## Inputs

- `models/teacher.safetensors`: the teacher fold file used in the multi-person runs.
- The option 1 output of the GPU machine on the 30 held-out real videos, converted to `predictions.csv` columns (`video, track, second, x1, y1, x2, y2, p, ...`), saved as `models/handoff_option1.csv`.
- The same 30 videos in `data/examcheat/heldout/`.

## Steps

1. Run `python -m pytest` and stop on any failure.
2. On a CUDA machine: `python -m ml run --backend option1 --videos data/examcheat/heldout --out runs/parity`.
3. Compare: `python -m ml compare --ref models/handoff_option1.csv --pred runs/parity/predictions.csv --out ml/results/parity.json`.
4. Pass when `found` is at least 0.98, `score_correlation` at least 0.99, and `same_decision` at least 0.99 (proposal, Q-06).
5. On a failure, take the worst video and compare stage by stage: sampled frames, pose boxes, track IDs, ROIs, crops, logits. Fix the first stage that differs and run again.

## Rules

- Competition data never leaves the team's machines; this check uses only ExamCheat videos.
- The check compares and never tunes: no threshold or setting is chosen from it.

## Output

Report the environment (GPU, torch, transformers, ultralytics), the four numbers from `ml/results/parity.json`, and pass or fail. Record the result on row A-11 of `docs/TODO.md`.
