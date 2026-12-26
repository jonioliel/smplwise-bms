"""WATER-ONE-METER-2811: an error at one water meter stops the alerts of no other meter. Three invented meters; no infrastructure, no device."""
from __future__ import annotations

import pytest
from test_water_alerts_s2 import app, create, feed, local, notes, rows, run  # noqa: F401 - the fixture

from smplwise.db import Database
from smplwise.services import water_runtime as wr
from smplwise.services.energy_store import EnergyStore

BURST, NEXT = local(20, 9, 2), local(20, 9, 17)


@pytest.fixture()
def three(app) -> tuple:  # noqa: F811
    """Each uses 30 litres in the quarter of an hour before 09:00, 120 an hour, and its limit is 100. In the order in which they are judged."""
    c, settings = app
    ids = sorted(create(c, f"sensor.water_{k}", max_flow_lph=100) for k in "abc")
    for mid in ids:
        feed(settings, mid, local(20, 8), [0, 0, 0, 30_000], max_flow=100)
    return settings, *ids


def fails(monkeypatch, owner, name: str, meter: str, at: int):
    """The real function, that fails for this meter. `at`: which of its arguments says the meter."""
    real = getattr(owner, name)

    def one(*a, **k):
        said = a[at]
        if meter in (said if isinstance(said, (str, list)) else said["id"]):
            raise RuntimeError("a fault of this meter only")
        return real(*a, **k)

    monkeypatch.setattr(owner, name, one)


def told(settings) -> list[str]:
    return sorted(n["subject_id"] for n in notes(settings, "water.leak"))


# where it fails: the last bucket is read before anything is written; the usual day after the burst was written; the last reading; the notification
@pytest.mark.parametrize(("owner", "name", "at"), [(EnergyStore, "intervals", 1), (wr, "judge_abnormal", 1), (EnergyStore, "cursor_info", 1), (wr, "_notify", 1)])
def test_a_leak_at_the_third_meter_is_told_when_the_second_one_fails(three, monkeypatch, caplog, owner, name, at):
    settings, first, second, third = three
    with monkeypatch.context() as broken:
        fails(broken, owner, name, second, at)
        out = run(settings, BURST)
    assert told(settings) == [first, third] and [len(rows(settings, m, "burst")) for m in three[1:]] == [1, 0, 1]
    assert (out["meters"], out["opened"], out["alarmed"], out["notified"], out["failed"]) == (2, 2, 2, 2, 1), "what was not kept is not counted"
    assert rows(settings, second) == [], "nothing of it is left"
    with Database(settings.db_path).connection(mode="read") as conn:
        assert sorted(r[0] for r in conn.execute("SELECT meter_id FROM water_alert_state")) == [first, third]
    assert [r.getMessage() for r in caplog.records if second in r.getMessage()], "it is in the log"


def test_the_meter_that_failed_is_judged_again_in_the_next_pass(three, monkeypatch):
    """Its burst was in a quarter of an hour that the pass which failed was about."""
    settings, first, second, third = three
    assert run(settings, local(20, 8, 47))["opened"] == 0
    with monkeypatch.context() as broken:
        fails(broken, wr, "judge_abnormal", second, 1)
        run(settings, BURST)
    out = run(settings, NEXT)
    assert out["failed"] == 0 and told(settings) == [first, second, third]


def test_a_meter_that_was_taken_out_of_use_and_fails_stops_no_other(three, monkeypatch):
    settings, first, second, third = three
    run(settings, BURST)
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET status = 'retired' WHERE id IN (?, ?)", (second, third))
    with monkeypatch.context() as broken:
        fails(broken, wr, "_close", second, 1)
        assert run(settings, BURST)["failed"] == 1
    assert [rows(settings, m, "burst")[0]["closed_at"] is None for m in (second, third)] == [True, False]
