---
name: release-check
description: Use before deploying api/ or web/ (a push to main deploys web/), before sharing a demo link, and before making the repository public, to check data, secrets, access control, licenses, and the numbers shown to judges.
---

# Release Check

Run each step from the repository root, with `API_URL` set to the deployed API (the tunnel address printed by `scripts/serve-gpu.ps1` on the GPU PC), and report pass or fail with the command output. Any failure blocks the release.

1. **Data.** `git ls-files | grep -i -E "\.(mov|mp4|webm|avi|jpg|jpeg|png|npz|npy|safetensors|pt|onnx|csv)$"` lists only sample clips with known licenses, design assets, and `ml/results/` summaries. Nothing comes from `data/` or `models/`, and no file shows competition video or synthetic scenes built from it.
2. **Secrets.** `git ls-files | grep -E "(^|/)\.env" | grep -v "\.env\.example$"` prints nothing. The access code exists only in the API host's environment.
3. **Access control.** `curl -s -o /dev/null -w "%{http_code}" -X POST "$API_URL/v1/jobs"` prints 401, and `curl -s -D - -o /dev/null -X OPTIONS -H "Origin: https://example.com" -H "Access-Control-Request-Method: POST" "$API_URL/v1/jobs"` has no `access-control-allow-origin` header.
4. **Backends.** `curl -s "$API_URL/v1/health"` lists the backends the demo will show as available.
5. **Numbers.** Every number on `web/app/page.tsx` appears in the source comment at its top with its section of `handoff.md` or a file in `ml/results/`.
6. **Privacy.** After one test job, the API host's temporary folder holds no upload, and the job's log line has no file name.
7. **Offline fallback.** With no API, `/monitoring` plays every clip in `web/public/samples/index.json` with its boxes.
8. **Licenses.** The web footer shows the YOLO26 AGPL-3.0 notice, and the source code is reachable by the demo's users (Q-05). ExamCheat sample frames carry the CC BY-SA 4.0 attribution.
9. **Organizer.** Q-04 in `docs/TODO.md` has an answer before the link goes public.
10. **Review message.** Every result view shows "Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas."
