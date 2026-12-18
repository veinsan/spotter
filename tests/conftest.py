import cv2
import numpy as np
import pytest

from spotter.pose import Detections


def write_video(path, n_frames: int, fps: float, w: int = 320, h: int = 180) -> str:
    """Lossless video whose frame i stores i in its first two channels."""
    vw = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"FFV1"), fps, (w, h))
    assert vw.isOpened()
    for i in range(n_frames):
        f = np.zeros((h, w, 3), np.uint8)
        f[..., 0], f[..., 1] = i % 256, i // 256
        vw.write(f)
    vw.release()
    return str(path)


def frame_index(frame) -> int:
    return int(frame[0, 0, 0]) + 256 * int(frame[0, 0, 1])


def person(x, y, h, conf=0.9):
    """Box and 17 keypoints of a seated person of height h at (x, y)."""
    w = 0.6 * h
    kp = np.zeros((17, 3))
    kp[:, 0], kp[:, 1], kp[:, 2] = x + w / 2, y + 0.5 * h, conf
    kp[0:5, 1] = y + 0.15 * h  # face
    kp[9:11, 1] = y + 0.75 * h  # wrists
    kp[9, 0], kp[10, 0] = x + 0.3 * w, x + 0.7 * w
    return np.array([x, y, x + w, y + h], float), kp


class FakePose:
    """Same persons in every frame: list of (x, y, height)."""

    def __init__(self, people):
        self.people = people

    def __call__(self, frames):
        out = []
        for _ in frames:
            bk = [person(*p) for p in self.people]
            out.append(Detections(np.array([b for b, _ in bk]).reshape(-1, 4), np.full(len(bk), 0.9),
                                  np.array([k for _, k in bk]).reshape(-1, 17, 3)))
        return out


@pytest.fixture(scope="session")
def tiny_teacher():
    from spotter.teacher import Teacher

    return Teacher(tiny=True, sizes={"body": 48, "hands": 64, "head": 48})
