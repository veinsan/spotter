---
name: release-check
description: Use before deploying api/ or web/, before sharing a demo link, and before making the repository public, to check competition data, secrets, access control, licenses, and the numbers shown to judges.
---

# Release Check

Run each step from the repository root, with `API_URL` set to the deployed API, and report pass or fail with the command output. Any failure blocks the release.

1. **Competition data.** `git ls-files | grep -i -E "\.(mov|mp4|webm|jpg|jpeg|png|npz|npy|safetensors|pt|onnx|csv)$"` lists only team sample clips, design assets, and `ml/results/` summaries. Nothing comes from `data/` or `models/`, and no image shows a competition frame.
2. **Secrets.** `git ls-files | grep -E "(^|/)\.env"` prints nothing. The access code exists only in the API host's environment.
3. **Access control.** `curl -s -o /dev/null -w "%{http_code}" -X POST "$API_URL/v1/jobs"` prints 401, and `curl -s -I -H "Origin: https://example.com" "$API_URL/v1/health"` has no `access-control-allow-origin` header.
4. **Health.** `curl -s "$API_URL/v1/health"` shows the expected model versions and the weight SHA256 values listed in `docs/ARCHITECTURE.md`.
5. **Numbers.** Every number in `web/content/model-card.json` has a `source` that points to the KOICA run output or a file in `ml/results/`.
6. **Privacy.** After one test job, the API's temporary folder holds no upload, and the job's log line has no file name or frame data.
7. **Fallback.** With the API stopped, `/analisis` still renders the cached sample results.
8. **Licenses.** The web footer shows the YOLO26 AGPL-3.0 notice with a link to the source code. If a student uses DINOv3 weights, the DINOv3 license file ships with it.
9. **Review message.** Every result view shows "Sistem hanya menandai. Keputusan akhir tetap di tangan pengawas."
