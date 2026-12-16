"""PROOF-WEAKER-COUNT-2670: the lab read of 16.12 (2.64.1, first night of the 2.64.1 code) found `counts.weaker` 0 in GET /recording-proof
while cameras 1-10 each carry `weaker: true`. Not a defect: `counts` holds one STATE per camera (ok / warn / unknown / filling / weaker, plus
excluded / off), the five judged states add up to `progress.total`, and a camera below its target is `warn` whatever check its night had. The
per-camera `weaker` mark is a separate fact, set "also beside below or filling" (PROOF-FIX-2641 finding 7), so the row says "not checked
within the day" for every such camera. Only `gap` and `below` are counted across states. The state `weaker` (and its count) means: the target
is kept, no gap was found, but gaps within the day were not checked (wire/recording_proof.py `RecordingProofCounts.weaker`).

These tests pin that meaning on the lab's shape (16 cameras, all below the target, 10 judged by the events check) so a later change of the
counter is a deliberate one. They passed before and after this note: no code was changed (docs/changes/PROOF-WEAKER-COUNT-2670.md)."""
from __future__ import annotations

from notify_src_world import API, clock, fake_push  # noqa: F401 - fixtures
from test_recording_proof_2640 import hik, lo_hi, prov  # noqa: F401 - fixtures and helpers
from test_recording_proof_fix_2641 import fresh, installed_before, put, site, w  # noqa: F401 - the same world (fixtures) and helpers

from smplwise.services import recording_proof as rp

# the lab's recorded seconds of 15.12 for channels 1-10 (events, motion cameras) and 11-16 (continuous, from the recorder's plan)
EVENTS_RECORDED = (4231, 8120, 5102, 29290, 10075, 12242, 26132, 20840, 73190, 19737)
CONTINUOUS_RECORDED = (86232, 86285, 86297, 86243, 86256, 86296)


def _lab_night(w, kept: float) -> None:  # noqa: F811
    for cid, recorded in zip(w.cams[:10], EVENTS_RECORDED, strict=True):
        put(w, cid, kept=kept, expect="events", recorded=recorded)
    for cid, recorded in zip(w.cams[10:], CONTINUOUS_RECORDED, strict=True):
        put(w, cid, kept=kept, expect="continuous", recorded=recorded)


def _judged(counts: dict) -> int:
    return counts["ok"] + counts["warn"] + counts["unknown"] + counts[rp.FILLING] + counts[rp.WEAKER]


def test_the_lab_night_every_camera_below_the_target_counts_as_warn_and_each_events_night_is_marked(site):  # noqa: F811
    """The lab's answer of 16.12: 16 below the target -> 16 warn, `counts.weaker` 0, and the ten events nights each marked `weaker`."""
    w = site  # noqa: F811
    _lab_night(w, kept=7.5)
    v = w.c.get(f"{API}/recording-proof").json()
    assert {k: v["counts"][k] for k in ("ok", "warn", "unknown", "below", "gap", rp.FILLING, rp.WEAKER)} == {
        "ok": 0, "warn": 16, "unknown": 0, "below": 16, "gap": 0, rp.FILLING: 0, rp.WEAKER: 0}
    assert [c["state"] for c in v["cameras"]] == ["warn"] * 16
    marked = {c["id"] for c in v["cameras"] if c["weaker"]}
    assert marked == set(w.cams[:10]), "the per-camera mark is set beside `below` - the row says the night was not checked within the day"
    assert _judged(v["counts"]) == v["progress"]["total"] == 16, "the states are a partition of the judged cameras"


def test_the_same_nights_with_the_target_kept_count_ten_weaker(site):  # noqa: F811
    """The contrast: with the target kept, the ten events nights are the state `weaker` and counted so; the six continuous ones are ok."""
    w = site  # noqa: F811
    _lab_night(w, kept=20.0)
    v = w.c.get(f"{API}/recording-proof").json()
    assert (v["counts"][rp.WEAKER], v["counts"]["ok"], v["counts"]["warn"], v["counts"]["below"]) == (10, 6, 0, 0)
    assert {c["id"] for c in v["cameras"] if c["state"] == rp.WEAKER} == {c["id"] for c in v["cameras"] if c["weaker"]} == set(w.cams[:10])
    assert _judged(v["counts"]) == v["progress"]["total"] == 16


def test_health_counts_the_same_states(site):  # noqa: F811
    """The health summary reads the same states (services/recording_proof.summary_counts), so it says the same thing as the card."""
    w = site  # noqa: F811
    for kept, weaker in ((7.5, 0), (20.0, 10)):
        _lab_night(w, kept=kept)
        with w.db.connection(mode="read") as conn:
            counts = rp.summary_counts(conn, w.clock.now)
        assert counts is not None and counts[rp.WEAKER] == weaker and counts["cameras"] == 16, (kept, counts)
