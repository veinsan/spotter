---
version: 1
slug: "web-app-page-tsx"
primary_target: "web/app/page.tsx"
related_targets: ["web/app/monitoring/page.tsx"]
---

# Surface brief: landing (/) and monitoring (/monitoring)

Scope: the public demo site. Landing is Persuade; /monitoring is Operate and inherits the landing's world.
Audience: Data Slayer 4.0 final judges (primary), exam proctors (implied end user). Unattended run on 2026-12-19: the owner asked for a SafeTrip-like landing leading to one monitoring page, a 3D element, and Figma AI elements.
Action: open /monitoring and watch a real ExamCheat room scored per person.
Proof: three ExamCheat clips analyzed with option 1; handoff.md numbers only.

## Direction contract

THESIS: Show one exam room the way the system sees it, every person boxed and scored each second. Refuses the category default of a dark control-room dashboard with glowing alerts.
OWN-WORLD: daylight exam hall. Pale blue-gray floor (#F4F6FB), navy ink (#1E2A55, #293782), light blue person boxes, red only for a flagged person, amber marks the current second and the primary action. Poppins 400/500/600. Hairline borders, 12 to 16 px radii.
STORY: a judge reads what SPOTTER does in one line, watches the 3D room flag one student, sees real per-person score strips, learns the pipeline and its limits, then opens monitoring.
FIRST VIEWPORT: split; headline and two actions on the left third, a 3D lecture hall on the right two thirds with a corner camera, numbered boxes on every seated figure, one turning red.
FORM: structure 5 of 7 on the ordered list (per-person meter rows read as one bridge), seed: bb46ab0dc8458771.
