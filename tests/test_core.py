import numpy as np
import pytest

from conftest import frame_index, person, write_video
from spotter import crops, labels, metrics
from spotter.boxes import iou_matrix, match, nms
from spotter.pose import Detections, merge, tile_grid
from spotter.smooth import hysteresis
from spotter.tracker import Tracker, track_second
from spotter.video import iter_seconds, probe
from spotter.yowo import CLIP_INDEX, decode, pad_clip


@pytest.mark.parametrize("fps", [25, 30, 60])
def test_seconds_take_nearest_frames(tmp_path, fps):
    path = write_video(tmp_path / f"v{fps}.avi", int(2.5 * fps), fps)
    assert probe(path)["fps"] == pytest.approx(fps)
    out = list(iter_seconds(path))
    assert [s for s, _ in out] == [0, 1]
    for s, frames in out:
        assert len(frames) == 30
        assert [frame_index(f) for f in frames] == [int((s * 30 + k) * fps / 30 + 0.5) for k in range(30)]


def test_square_stays_inside_frame():
    assert crops.square(5, 5, 100, 640, 360) == (0, 0, 100)
    assert crops.square(635, 355, 10, 640, 360) == (576, 296, 64)  # minimum side 64
    assert crops.square(320, 180, 999, 640, 360)[2] == 360


def test_rois_follow_teacher_rules():
    box, kp = person(100, 50, 200)
    roi = crops.rois(np.tile(box, (30, 1)), np.tile(kp, (30, 1, 1)), 640, 360)
    assert roi["body"][2] == int(200 * 1.3)
    assert roi["hands"][2] == int(0.55 * roi["body"][2])  # wrists close together: the minimum side wins
    assert roi["head"][2] == int(0.40 * roi["body"][2])
    no_kp = crops.rois(np.tile(box, (30, 1)), np.full((30, 17, 3), np.nan), 640, 360)
    x, y, s = no_kp["body"]
    hx, hy, hs = no_kp["hands"]
    assert hy + hs / 2 == pytest.approx(y + 0.7 * s, abs=1)  # fallback point at 70% of the body height
    assert crops.rois(np.full((30, 4), np.nan), np.full((30, 17, 3), np.nan), 640, 360) is None


def test_gray_others_keeps_own_box():
    f = np.full((100, 100, 3), 7, np.uint8)
    out = crops.gray_others(f, np.array([0, 0, 50, 50.0]), [np.array([40, 40, 90, 90.0])])
    assert out[45, 45, 0] == 7 and out[80, 80, 0] == 128 and f[80, 80, 0] == 7


def test_crop_streams_shape_and_rgb():
    f = np.zeros((360, 640, 3), np.uint8)
    f[..., 0] = 255  # blue in BGR
    out = crops.crop_streams([f] * 10, {"body": (0, 0, 100), "hands": (0, 0, 64), "head": (10, 10, 80)})
    assert [o.shape for o in out] == [(10, 192, 192, 3), (10, 256, 256, 3), (10, 192, 192, 3)]
    assert out[0][0, 0, 0, 2] == 255  # blue lands in the last channel after BGR to RGB


def test_boxes_helpers():
    a = np.array([[0, 0, 10, 10], [20, 20, 30, 30.0]])
    assert iou_matrix(a, a).diagonal().tolist() == [1.0, 1.0]
    assert nms(np.array([[0, 0, 10, 10], [1, 1, 10, 10], [50, 50, 60, 60.0]]), np.array([0.9, 0.8, 0.7])).tolist() == [0, 2]
    assert match(a, a[::-1], 0.5) == [(0, 1), (1, 0)]


def test_tiles_cover_frame_and_merge():
    grid = tile_grid(1920, 1080, 640)
    assert min(t[0] for t in grid) == 0 and max(t[2] for t in grid) == 1920 and max(t[3] for t in grid) == 1080
    d = Detections(np.array([[0, 0, 10, 10.0]]), np.array([0.9]), np.zeros((1, 17, 3)))
    assert len(merge([d, d.shifted(1, 1), Detections.empty()]).boxes) == 1
    full = Detections(np.array([[49, 396, 239, 907.0]]), np.array([0.86]), np.zeros((1, 17, 3)))
    cut = Detections(np.array([[51, 399, 198, 480.0], [300, 0, 340, 60]]), np.array([0.5, 0.4]), np.zeros((2, 17, 3)))
    assert merge([full, cut]).boxes.tolist() == [[49, 396, 239, 907], [300, 0, 340, 60]]  # tile-border remnant dropped


def test_tracker_keeps_ids_and_drops_lost():
    t = Tracker(max_lost=2)
    assert t.update([[0, 0, 50, 100], [200, 0, 250, 100]]) == [1, 2]
    assert t.update([[202, 2, 252, 102], [2, 1, 52, 101]]) == [2, 1]
    for _ in range(3):
        t.update([[0, 0, 50, 100]])
    assert t.update([[200, 0, 250, 100], [0, 0, 50, 100]]) == [3, 1]  # track 2 was lost for 3 updates


def test_tracker_small_person_center_fallback():
    t = Tracker(max_lost=2)
    t.update([[100, 100, 110, 130]])
    assert t.update([[108, 104, 118, 134]]) == [1]  # IoU under 0.3, but a small person a few pixels away


def test_track_second_needs_ten_frames():
    t = Tracker(max_lost=60)
    full = Detections(np.array([[0, 0, 50, 100.0], [200, 0, 250, 100]]), np.ones(2), np.zeros((2, 17, 3)))
    one = Detections(full.boxes[:1], full.scores[:1], full.kpts[:1])
    tracks, kept = track_second(t, [full] * 9 + [one] * 21)
    assert sorted(tracks) == [1, 2] and kept == [1]


def test_hysteresis_on_two_off_three():
    s = [0.9, 0.1, 0.9, 0.9, 0.9, 0.1, 0.1, 0.9, 0.1, 0.1, 0.1]
    assert hysteresis(list(range(len(s))), s, 0.32) == [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0]
    assert hysteresis([0, 1, 5, 6], [0.9] * 4, 0.32) == [0, 1, 0, 1]  # a gap resets the state


def test_yowo_clip_and_decode():
    frames = [np.full((100, 70, 3), i, np.uint8) for i in range(30)]
    clip = pad_clip(frames)
    assert clip.shape == (1, 16, 128, 96, 3) and CLIP_INDEX[-1] == 29 and clip[0, -1, 0, 0, 0] == 29
    pred = np.zeros((1, 3, 14))
    pred[0, 0, :5] = [10, 10, 40, 80, 0.9]
    pred[0, 1, :5] = [11, 11, 41, 81, 0.8]  # duplicate removed by NMS
    pred[0, 2, :5] = [0, 0, 500, 500, 0.1]  # under the confidence floor
    boxes, probs, logits = decode(pred, 70, 100)
    assert boxes.tolist() == [[10, 10, 40, 80]] and probs.tolist() == [0.9] and logits.shape == (1, 9)


def test_labels_expand_csv_and_kappa(tmp_path):
    a = labels.expand("v.mp4", 3, 4, 6, 1, "baca_contekan", "A") + labels.expand("v.mp4", 4, 0, 3, 0, "normal", "A")
    labels.write(tmp_path / "a.csv", a)
    back = labels.read(tmp_path / "a.csv")
    assert len(back) == 7 and back[0]["second"] == 4 and back[0]["label"] == 1
    b = [dict(r) for r in back]
    b[-1]["label"] = 1
    k = labels.cohen_kappa(back, b)
    assert k["n"] == 7 and k["agreement"] == pytest.approx(6 / 7) and 0 < k["kappa"] < 1
    with pytest.raises(ValueError):
        labels.expand("v.mp4", 1, 5, 2, 1, "intip", "A")


def test_metrics_and_calibration():
    y = np.array([0, 0, 0, 1, 1, 1])
    p = np.array([0.1, 0.2, 0.6, 0.4, 0.8, 0.9])
    s = metrics.summarize(y, p, 0.5)
    assert s["auc"] == pytest.approx(8 / 9) and s["false_alarms_per_person_minute"] == pytest.approx(10.0)
    ci = metrics.bootstrap_ci(["a", "a", "b", "b", "c", "c"], y, p, 0.5, n=200)
    assert ci["groups"] == 3 and ci["auc_ci90"][0] <= ci["auc_ci90"][1]
    rng = np.random.default_rng(0)
    yy = rng.integers(0, 2, 2000)
    pp = 1 / (1 + np.exp(-(3 * yy - 1.5 + rng.normal(0, 1, 2000)) + 2))  # scores shifted low
    a, b = metrics.fit_platt(pp, yy)
    assert abs(metrics.apply_platt(pp, a, b).mean() - yy.mean()) < abs(pp.mean() - yy.mean())
    assert 0.05 <= metrics.best_threshold(yy, pp) <= 0.95


def test_join_by_iou_matches_boxes():
    labs = [dict(video="v", track=1, second=0, label=1), dict(video="v", track=2, second=0, label=0)]
    ref = [dict(video="v", track=1, second=0, x1=0, y1=0, x2=10, y2=20), dict(video="v", track=2, second=0, x1=50, y1=0, x2=60, y2=20)]
    pred = [dict(video="v", track=9, second=0, x1=51, y1=0, x2=61, y2=20, p=0.2), dict(video="v", track=8, second=0, x1=200, y1=0, x2=210, y2=20, p=0.9)]
    pairs, unmatched = metrics.join_by_iou(labs, ref, pred)
    assert [(l["track"], r["track"]) for l, r in pairs] == [(2, 9)] and unmatched == 1
