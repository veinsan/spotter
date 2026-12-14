# Workflow

These rules tell the coding agent when to proceed, when to ask, and when a task is done.

## Start of a Session

Read `CLAUDE.md`, the open rows of `docs/TODO.md`, the task's row in `docs/ARCHITECTURE.md`, and the user story it serves in `docs/PRD.md`. Take the first Pending task whose dependencies are Done, unless the team names another.

## Proceed Within Scope

Work without asking on a task listed in `docs/ARCHITECTURE.md` whose dependencies are Done, within its completion criteria, the PRD scope, and the rules in `CLAUDE.md`.

## Ask First

Ask the team before:

- changing scope, a requirement, or an acceptance criterion in `docs/PRD.md`;
- changing preprocessing or model code in `spotter/` beyond what the task needs;
- adding a dependency, a service, a database, Supabase, user accounts, or a chart library;
- starting anything that costs money or quota: an Azure resource, a Vast.ai instance, or a Kaggle GPU session;
- publishing: deploying to a public URL, making the repository public, or sharing a demo link;
- reading competition data anywhere other than Kaggle or a GPU machine the team rents or owns;
- changing a gate or a threshold after seeing results.

## ML Experiment Rules

- Write the pass rule in `docs/TODO.md` before the run, as the dataslayer pilots did.
- Use the five KOICA subject folds, and report F1 nested, AUC, and CI90 by subject against `y_v6`.
- Never choose a model, threshold, or setting with external data or the Kaggle leaderboard.
- Record negative results with their numbers.

## Verify Completion

- Check the task's completion criteria in `docs/ARCHITECTURE.md` and the acceptance criteria of its story in `docs/PRD.md`.
- Run the checks that apply: `pytest`, `npm run build`, `docs/skills/parity-check/SKILL.md` after any change to `spotter/`, and `docs/skills/release-check/SKILL.md` before any deploy.
- Record the result in `docs/TODO.md`: Done with what was verified, or the check that is still pending.

## Hand Off Git Commands

After code changes, summarize the work and give the commands for the user to run: `git add --` with the changed paths, `git diff --cached`, `git commit -m` with a message that says what changed and why, and `git push origin main` once a remote exists (Q-05). The user stages, commits, and pushes.

## Keep Documents Current

When a decision changes, update its source document in the same change: `docs/PRD.md` for scope, `docs/ARCHITECTURE.md` for design and tasks, `docs/DESIGN.md` for visuals. Update the affected rows in `docs/TODO.md` with it.
