# Product

<!-- impeccable:product-schema 1 -->

Written on 2026-12-19 from `docs/PRD.md`, `handoff.md`, and the owner's chat brief. The owner was away when this was written, so facts marked (inferred) were not confirmed in an interview.

## Platform

web

## Users

- Data Slayer 4.0 final judges, watching a 10-minute presentation by Team KOICA and opening the public link afterward. They decide whether the team understood the problem and built something real.
- Exam proctors, the users of a real deployment. The demo shows their review step only: people marked "Perlu dicek" for a proctor to look at.
- Team KOICA members, who label classroom video per person on `/label`.

## Product Purpose

SPOTTER gives every person in an exam-room video a cheating score for every second, so a proctor watching many people at once knows whom to look at. The system only flags; the proctor decides. Success for the demo: a judge understands in under a minute what the system does, sees it work on real classroom footage, and sees its limits stated plainly.

## Positioning

The scores come from the KOICA teacher (V-JEPA 2 ViT-L fine-tuned on three crops per person: body, hands, head), run per tracked person after YOLO26 pose detection. Each second gets a score, a behavior class, and a calm display that turns a person red only after 2 seconds above the threshold.

## Operating Context

- The demo runs on Vercel without a model server: sample clips were analyzed beforehand with option 1 (`python -m ml run`) and their results are shipped with the page, as the reference product SafeTrip does. Live upload appears only when a GPU API is configured (`NEXT_PUBLIC_API_URL`).
- Sample footage: ExamCheat-MultiV (Kaggle `rimmajeed/examcheating-multiv-video-based-dataset`, CC BY-SA 4.0), rooms V2, V3, and V4.
- Presented on a laptop and projector during the final, in Bahasa Indonesia (inferred).

## Capabilities and Constraints

- UI text in Bahasa Indonesia; decimals with a point.
- Competition data never appears in the web app.
- Every number shown comes from `handoff.md` or `ml/results/`.
- The teacher over-flags in new rooms (54% of person-seconds in real classroom video, `handoff.md` section 4.5); the demo must not present flags as verdicts.

## Brand Commitments

- Name SPOTTER, from the team's final deck. Deck palette: navy `#293782`, amber `#FCA80A`, red `#E4572E` for flagged, light blue `#9DB4E8` below threshold; Poppins.
- The owner asked for a simple landing page leading to one monitoring page, with a 3D element, like SafeTrip (https://safetrip-one.vercel.app).

## Evidence on Hand

- `handoff.md` sections 4.1 to 4.5: AUC, cost, and real-video findings.
- Three analyzed ExamCheat clips in `web/public/samples/`.
- No customers, testimonials, or deployments exist; none may be implied.

## Product Principles

- The proctor decides. Every result view says so.
- Show the real output on real footage, never a mock of it.
- State the limits next to the results.
