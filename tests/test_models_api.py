import time

import numpy as np
import pytest
import torch
from fastapi.testclient import TestClient

from conftest import FakePose, write_video
from spotter import pipeline
from spotter.pipeline import Hybrid, Option1, PersonSecond, analyze, result_rows
from spotter.teacher import Teacher, cheat_prob


def test_cheat_prob_formula():
    lg = torch.zeros(1, 9)
    lg[0, 6] = 5.0  # Repeated_Peeking
    z = torch.logsumexp(lg[:, [4, 5, 6, 7]], 1) - torch.logsumexp(lg[:, [0, 1, 2, 3, 8]], 1)
    assert cheat_prob(lg).item() == pytest.approx(torch.sigmoid(z).item()) and cheat_prob(lg).item() > 0.9


def test_teacher_weights_roundtrip(tmp_path, tiny_teacher):
    from safetensors.torch import save_file

    streams = [np.random.default_rng(i).integers(0, 255, (2, 10, n, n, 3), dtype=np.uint8) for i, n in enumerate((48, 64, 48))]
    base = tiny_teacher.logits(streams)
    assert base.shape == (2, 9)
    other = Teacher(tiny=True, sizes={"body": 48, "hands": 64, "head": 48})
    with torch.no_grad():
        for p in other.cls.parameters():
            p.add_(0.5)
    save_file({k: v.contiguous() for k, v in other.state_dict().items()}, str(tmp_path / "w.safetensors"))
    assert all(k.startswith(("top.", "cls.")) for k in other.state_dict())  # the KOICA fold file layout
    loaded = Teacher(tmp_path / "w.safetensors", tiny=True, sizes={"body": 48, "hands": 64, "head": 48})
    assert torch.allclose(loaded.logits(streams), other.logits(streams)) and not torch.allclose(loaded.logits(streams), base)


def test_option1_scores_tracked_people(tiny_teacher):
    frames = [np.full((360, 640, 3), 90, np.uint8) for _ in range(30)]
    backend = Option1(FakePose([(50, 60, 200), (400, 100, 150)]), tiny_teacher)
    out = backend(frames)
    assert sorted(p.track for p in out) == [1, 2] and all(0 <= p.p <= 1 and p.source == "teacher" for p in out)
    assert backend(frames)[0].track in (1, 2)  # same IDs on the next second


class FakeYowo:
    def __call__(self, frames):
        boxes = np.array([[50, 60, 170, 260], [400, 100, 430, 150.0]])  # 200 px and 50 px tall
        return boxes, np.array([0.9, 0.8]), np.zeros((2, 9))


def test_hybrid_routes_by_height(tiny_teacher):
    frames = [np.full((360, 640, 3), 90, np.uint8) for _ in range(30)]
    out = {p.track: p for p in Hybrid(FakeYowo(), FakePose([(50, 60, 200)]), tiny_teacher)(frames)}
    assert out[1].source == "teacher" and out[2].source == "yowo" and out[2].p == pytest.approx(4 / 9)  # zero logits: 4 cheat vs 5 normal classes


class FakeBackend:
    name = "option1"

    def reset(self):
        self.sec = 0

    def __call__(self, frames):
        self.sec += 1
        hi = 0.9 if self.sec > 1 else 0.1
        logits = np.zeros(9)
        logits[5] = 3.0
        return [PersonSecond(1, np.array([0, 0, 10, 20.0]), hi, logits, "teacher"),
                PersonSecond(2, np.array([30, 0, 40, 20.0]), 0.1, None, "yowo")]


def test_analyze_builds_result(tmp_path):
    res = analyze(write_video(tmp_path / "v.avi", 100, 30), FakeBackend())
    assert res["video"]["seconds"] == 3 and len(res["tracks"]) == 2
    t1 = res["tracks"][0]["seconds"]
    assert [s["flag"] for s in t1] == [False, True, True] and [s["calm"] for s in t1] == [False, False, True]
    assert t1[0]["behavior"] == "Reading_Hidden_Notes" and res["tracks"][1]["seconds"][0]["behavior"] is None
    assert len(result_rows(res, "v.avi")) == 6


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("SPOTTER_ACCESS_CODE", "rahasia")
    from api.main import create_app

    app = create_app(loader=lambda name: FakeBackend(), available=lambda: {"option1": True, "yowo": False, "hybrid": False})
    return TestClient(app)


def test_api_job_flow(tmp_path, client):
    assert client.get("/v1/health").json()["available"]["option1"] is True
    video = write_video(tmp_path / "v.avi", 100, 30)
    with open(video, "rb") as f:
        assert client.post("/v1/jobs", files={"file": ("v.avi", f)}).status_code == 401
    with open(video, "rb") as f:
        r = client.post("/v1/jobs", files={"file": ("v.avi", f)}, data={"backend": "option1"}, headers={"X-Access-Code": "rahasia"})
    assert r.status_code == 202
    job = r.json()["job_id"]
    for _ in range(100):
        body = client.get(f"/v1/jobs/{job}", headers={"X-Access-Code": "rahasia"}).json()
        if body["status"] in ("done", "failed"):
            break
        time.sleep(0.05)
    assert body["status"] == "done" and len(body["result"]["tracks"]) == 2
    assert client.get("/v1/stats", headers={"X-Access-Code": "rahasia"}).json()["jobs"] == 1


def test_api_rejects_bad_uploads(tmp_path, client):
    h = {"X-Access-Code": "rahasia"}
    assert client.post("/v1/jobs", files={"file": ("a.txt", b"x")}, headers=h).status_code == 415
    short = write_video(tmp_path / "s.avi", 10, 30)
    with open(short, "rb") as f:
        assert client.post("/v1/jobs", files={"file": ("s.avi", f)}, headers=h).status_code == 422
    with open(short, "rb") as f:
        assert client.post("/v1/jobs", files={"file": ("s.avi", f)}, data={"backend": "yowo"}, headers=h).status_code == 503
    assert client.get("/v1/jobs/nope", headers=h).status_code == 404



def test_api_limits_wrong_codes(client):
    bad = {"X-Access-Code": "salah"}
    assert [client.get("/v1/stats", headers=bad).status_code for _ in range(10)] == [401] * 10
    # after 10 misses the client waits, even with the right code, so guessing gains nothing
    assert client.get("/v1/stats", headers={"X-Access-Code": "rahasia"}).status_code == 429
    h = client.get("/v1/health").headers
    assert h["x-content-type-options"] == "nosniff" and h["cache-control"] == "no-store"
    assert client.get("/docs").status_code == 404


def test_api_limits_and_preload_follow_env(tmp_path, monkeypatch):
    monkeypatch.setenv("SPOTTER_ACCESS_CODE", "rahasia")
    monkeypatch.setenv("SPOTTER_MAX_MB", "1")
    monkeypatch.setenv("SPOTTER_MAX_SECONDS", "2")
    monkeypatch.setenv("SPOTTER_PRELOAD", "option1")
    from api.main import create_app

    client = TestClient(create_app(loader=lambda name: FakeBackend(), available=lambda: {"option1": True, "yowo": False, "hybrid": False}))
    for _ in range(100):  # the worker thread loads the backend right after start
        health = client.get("/v1/health").json()
        if health["loaded"]:
            break
        time.sleep(0.02)
    assert health["loaded"] == ["option1"] and health["limits"] == {"max_mb": 1, "min_seconds": 1, "max_seconds": 2}
    h = {"X-Access-Code": "rahasia"}
    assert client.post("/v1/jobs", files={"file": ("big.mp4", b"0" * (1024 * 1024 + 1))}, headers=h).status_code == 413
    with open(write_video(tmp_path / "v.avi", 100, 30), "rb") as f:  # 3.3 s, over the 2 s limit
        assert client.post("/v1/jobs", files={"file": ("v.avi", f)}, headers=h).status_code == 422

def test_available_backends_follow_files(tmp_path):
    env = {"SPOTTER_TEACHER_WEIGHTS": str(tmp_path / "t.safetensors"), "SPOTTER_YOWO_ONNX": str(tmp_path / "y.onnx")}
    assert pipeline.available_backends(env) == {"option1": False, "yowo": False, "hybrid": False}
    (tmp_path / "t.safetensors").write_bytes(b"x")
    assert pipeline.available_backends(env)["option1"] is True
    with pytest.raises(FileNotFoundError):
        pipeline.load_backend("yowo", env)


def test_ml_cli_eval_and_compare(tmp_path, capsys):
    import json

    from ml.__main__ import main, write_csv
    from spotter import labels

    labs = labels.expand("v.mp4", 1, 0, 3, 1, "intip", "A") + labels.expand("v.mp4", 2, 0, 3, 0, "normal", "A")
    labels.write(tmp_path / "l.csv", labs)
    rows = [dict(video="v.mp4", track=t, second=s, x1=100 * t, y1=0, x2=100 * t + 50, y2=100, p=0.9 if t == 1 else 0.1,
                 flag=int(t == 1), calm=int(t == 1), behavior="x", source="teacher") for t in (1, 2) for s in range(4)]
    write_csv(tmp_path / "p.csv", rows)
    main(["eval", "--labels", str(tmp_path / "l.csv"), "--pred", str(tmp_path / "p.csv"), "--calm", "--out", str(tmp_path / "e.json")])
    e = json.loads((tmp_path / "e.json").read_text())
    assert e["matched"] == 8 and e["f1_macro"] == 1.0 and e["calm"]["f1_macro"] == 1.0
    main(["compare", "--ref", str(tmp_path / "p.csv"), "--pred", str(tmp_path / "p.csv"), "--out", str(tmp_path / "c.json")])
    c = json.loads((tmp_path / "c.json").read_text())
    assert c["found"] == 1.0 and c["same_decision"] == 1.0
