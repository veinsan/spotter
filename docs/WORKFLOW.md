# Workflow

These rules tell the coding agent when to proceed, when to ask, and when a task is done.

## Start of a Session

Read `CLAUDE.md`, the open rows of `docs/TODO.md`, the task's row in `docs/ARCHITECTURE.md`, and the user story it serves in `docs/PRD.md`. `handoff.md` holds the measured results and the evaluation rules. Take the first Pending task whose dependencies are Done, unless the team names another.

## Proceed Within Scope

Work without asking on a task listed in `docs/ARCHITECTURE.md` whose dependencies are Done, within its completion criteria, the PRD scope, and the rules in `CLAUDE.md`.

## Ask First

Ask the team before:

- changing scope, a requirement, or an acceptance criterion in `docs/PRD.md`;
- changing the teacher's crop rules, frame sampling, or score formula in `spotter/`;
- adding a dependency, a service, a database, Supabase, or user accounts;
- starting anything that costs money or quota: an Azure resource, a Vast.ai instance, or a Kaggle GPU session;
- publishing: deploying to a public URL, making the repository public, or sharing a demo link;
- moving competition data or synthetic scenes built from it off the machines the team owns or rents;
- changing a threshold, a gate, or a configuration after seeing test results.

## Evaluation Rules

From `handoff.md` section 5:

- Test participants (fold 0) and test videos never enter training, validation, or a configuration choice. Evaluate on them once, at the end.
- Take thresholds from data outside the test set, never from inner validation on participants the teacher has seen.
- Compare a student scored with true boxes only with option 1 scored with true boxes.
- Keep synthetic scenes that contain test participants out of training data.
- Use seed 42 and one run per variant, and report bootstrap intervals by participant or person.
- Record negative results with their numbers in `docs/TODO.md`.

## Verify Completion

- Check the task's completion criteria in `docs/ARCHITECTURE.md` and the acceptance criteria of its story in `docs/PRD.md`.
- Run the checks that apply: `python -m pytest` from the repository root, `npm run build` in `web/`, `docs/skills/parity-check/SKILL.md` after a change to the teacher path, and `docs/skills/release-check/SKILL.md` before any deploy.
- Record the result in `docs/TODO.md`: Done with what was verified, or the check that is still pending.

## Hand Off Git Commands

After code changes, summarize the work and give the commands for the user to run: `git add --` with the changed paths, `git diff --cached`, `git commit -m` with a message that says what changed and why, and `git push origin main` once a remote exists (Q-05). The user stages, commits, and pushes.

## Keep Documents Current

When a decision changes, update its source document in the same change: `docs/PRD.md` for scope, `docs/ARCHITECTURE.md` for design and tasks, `docs/DESIGN.md` for visuals. Update the affected rows in `docs/TODO.md` with it.
