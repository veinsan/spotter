"""Calmer per-track status for the demo display (handoff idea 4). It changes the display only, not the scores."""
from .config import HYST_OFF_S, HYST_ON_S, THRESHOLD


def hysteresis(seconds: list[int], scores: list[float], thr: float = THRESHOLD,
               on: int = HYST_ON_S, off: int = HYST_OFF_S) -> list[bool]:
    """Flag after `on` consecutive seconds at or above thr, unflag after `off` consecutive seconds below.
    A gap in the track's seconds resets the state."""
    out, flagged, run, prev = [], False, 0, None
    for t, p in zip(seconds, scores):
        if prev is not None and t != prev + 1:
            flagged, run = False, 0
        prev = t
        if (p >= thr) != flagged:
            run += 1
            if run >= (off if flagged else on):
                flagged, run = not flagged, 0
        else:
            run = 0
        out.append(flagged)
    return out
