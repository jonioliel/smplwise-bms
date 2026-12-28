"""JOBS-FAIL-SILENT-2820: work in the background that keeps failing is said on the health page: orange, in plain words, only there, and gone when it works
again. And at a water meter one rule that fails does not keep the others from telling. Invented names only; no infrastructure, no device."""
from __future__ import annotations

import json
import sqlite3
import threading

import pytest
from test_water_alerts_s2 import app, local, rows, run  # noqa: F401 - the fixture
from test_water_one_meter_2811 import BURST, fails, three, told  # noqa: F401 - the fixture

from smplwise.db import Database, set_setting
from smplwise.i18n import localize
from smplwise.services import energy_sampler, health_report, janitors, meter_watch, water_sampler
from smplwise.services import water_runtime as wr
from smplwise.services.background_jobs import JOBS, MANY
from smplwise.services.energy_store import EnergyStore
from smplwise.services.janitors import Pass, Step
from smplwise.services.maintenance import reminders

HEALTH = "/api/v1/health"


def check(settings, lang: str = "he", names: bool = False) -> dict | None:
    with Database(settings.db_path).connection(mode="read") as conn:
        return localize(health_report.background_jobs_check(conn, names=names), lang)


def boom(*_a, **_k):
    raise RuntimeError("a fault")


def passes(answers: list, idle: bool = False, name: str = "water alerts") -> None:
    for a in answers:
        janitors.run_steps((Step(name, lambda _p, a=a: boom() if a == "fails" else a, (), "it failed", idle=idle),), Pass(db=None, settings=None))


# ---------------------------------------------------------------- when it is told

def test_it_is_told_after_the_third_failure_and_no_longer_when_it_works(app):  # noqa: F811
    _c, settings = app
    passes(["fails"] * (MANY - 1))
    assert check(settings) is None
    passes(["fails"])
    assert check(settings)["status"] == "warn"
    passes([None])
    assert check(settings) is None and JOBS.get("water alerts").done_at is not None


def test_a_job_that_is_not_due_yet_has_not_worked(app):  # noqa: F811
    """The leak alerts look once in a quarter of an hour, and the pass asks every 30 seconds: the answers between are no success."""
    _c, settings = app
    passes(["fails", None, None] * MANY, idle=True)
    assert JOBS.get("water alerts").failures == MANY and check(settings) is not None
    passes([{"meters": 1}], idle=True)
    assert check(settings) is None


def test_the_jobs_that_look_at_their_own_clock_say_so():
    assert {s.name for s in janitors.STEPS if s.idle} == {"energy billing", "energy", "water", "water alerts", "water billing"}
    loops_of_their_own = {"water sampler", "energy sampler", "meter alerts", "ticket messages"}  # they say done / failed themselves, not through a Step
    assert set(health_report.TOLD_JOBS) - loops_of_their_own <= {s.name for s in janitors.STEPS}


def test_a_job_that_asks_the_shared_clock_says_by_itself_that_it_is_not_due():
    clock = janitors.Every(3600)

    def job(_p):
        if clock.due():
            boom()

    for k in range(MANY):
        clock.reset()
        for _pass in range(3):
            janitors.run_steps((Step("tenants retention", job, (), "it failed"),), Pass(db=None, settings=None))
        assert JOBS.get("tenants retention").failures == k + 1


def test_the_look_at_the_electricity_meters_has_not_worked_in_the_minutes_between(app, monkeypatch):  # noqa: F811
    _c, settings = app
    db = Database(settings.db_path)
    answers = iter([boom, {"skipped": "not_yet"}] * MANY + [{"meters": 0}])
    monkeypatch.setattr(energy_sampler, "tick", lambda *_a: {})
    monkeypatch.setattr(meter_watch, "tick", lambda *_a: a() if callable(a := next(answers)) else a)
    for _ in range(2 * MANY):
        energy_sampler.beat(db, settings)
    assert JOBS.get("meter alerts").failures == MANY
    energy_sampler.beat(db, settings)
    assert JOBS.get("meter alerts").failures == 0


@pytest.mark.parametrize("how", ["paused", "module off"])
def test_a_meter_that_is_no_longer_read_is_no_longer_told(three, how):  # noqa: F811
    """The warning goes when the cause is gone, not at the next start of the server."""
    settings, *ids = three
    for _ in range(MANY):
        JOBS.failed("water sampler", ids[1])
        JOBS.failed("water alerts", ids[1])
    db = Database(settings.db_path)
    with db.connection() as conn:
        if how == "paused":
            conn.execute("UPDATE water_meters SET status = 'paused'")
        else:
            set_setting(conn, "water.enabled", "false")
    water_sampler.tick(db, settings, BURST, require_connection=False)
    run(settings, BURST)
    assert check(settings) is None


def test_a_reminder_that_fails_is_counted(app, monkeypatch):  # noqa: F811
    _c, settings = app
    monkeypatch.setattr(reminders.access, "module_on", boom)
    step = next(s for s in janitors.STEPS if s.name == "maintenance")
    for _ in range(MANY):
        reminders._CHECK.reset()
        for _pass in range(2):  # the second one is not due
            janitors.run_steps((step,), Pass(Database(settings.db_path), settings))
    assert "תזכורות" in check(settings)["detail"]


@pytest.mark.parametrize(("module", "work", "job", "word"), [(energy_sampler, "beat", "energy sampler", "החשמל"), (water_sampler, "tick", "water sampler", "המים")])
def test_a_reading_that_fails_every_minute_is_told(app, monkeypatch, module, work, job, word):  # noqa: F811
    _c, settings = app
    monkeypatch.setattr(module, "POLL_S", 0.01)
    left = [boom] * MANY + [lambda *_a: {}]
    monkeypatch.setattr(module, work, lambda *a: left.pop(0)(*a))
    seen: list = []
    sampler = module.Sampler()

    class Stop(threading.Event):
        def wait(self, timeout=None):
            seen.append(check(settings))
            return not left

    sampler.stop_evt = Stop()
    sampler._run(Database(settings.db_path), settings)
    assert [s is not None for s in seen] == [False] * MANY + [True, False] and word in seen[MANY]["detail"]
    assert JOBS.get(job).failures == 0


# ---------------------------------------------------------------- what it says

def test_it_says_what_does_not_happen_and_no_name_of_a_job(app):  # noqa: F811
    c, settings = app
    names = [*health_report.TOLD_JOBS, "tickets", "push prune"]
    for name in names:
        for _ in range(MANY):
            JOBS.failed(name, at=local(20, 9, 5))
    he, en = check(settings)["detail"], check(settings, "en")["detail"]
    assert he.count("20.10, 09:05") == len(health_report.TOLD_JOBS) + 1 == en.count("20.10, 09:05")
    assert "בעבודה אחרת ברקע (סך הכול 2)" in he and "other work in the background (2)" in en and "{" not in he + en
    assert not [w for w in ("water alerts", "sampler", "tickets", "janitor", "push") if w in he + en]
    got = next(x for x in c.get(f"{HEALTH}/report").json()["checks"] if x["id"] == "background_jobs")
    assert (got["status"], got["level"]) == ("warn", "warning")
    assert "background_jobs" not in json.dumps(c.get(f"{HEALTH}/summary").json()), "the health page only, never the banner"


def test_a_meter_that_fails_again_and_again_is_told_by_name_to_an_administrator(three, monkeypatch):  # noqa: F811
    settings, _first, second, _third = three
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_meters SET display_name = 'מונה גינה' WHERE id = ?", (second,))
    with monkeypatch.context() as broken:
        fails(broken, EnergyStore, "intervals", second, 1)
        for k in range(MANY):
            run(settings, BURST + k * 900)
    assert check(settings)["meta"] == {"jobs": 0, "items": 1} and "מונה גינה" not in check(settings)["detail"]
    assert "מונה גינה" in check(settings, names=True)["detail"]
    run(settings, BURST + MANY * 900)
    assert check(settings) is None


def test_a_meter_that_is_gone_is_not_told(three):  # noqa: F811
    settings, _first, second, _third = three
    for _ in range(MANY):
        JOBS.failed("water alerts", second)
    with Database(settings.db_path).connection() as conn:
        conn.execute("DELETE FROM water_meters WHERE id = ?", (second,))
    run(settings, BURST)
    assert check(settings) is None


# ---------------------------------------------------------------- each rule of a water meter for itself

@pytest.mark.parametrize(("owner", "name"), [(wr, "judge_abnormal"), (EnergyStore, "cursor_info"), (EnergyStore, "resolution")])
def test_a_burst_is_told_when_another_rule_of_the_same_meter_fails(three, monkeypatch, owner, name):  # noqa: F811
    settings, first, second, third = three
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE water_alert_settings SET night_from = '08:00', night_to = '12:00'")  # the night rule looks at this hour too
    with monkeypatch.context() as broken:
        fails(broken, owner, name, second, 1)
        out = run(settings, BURST)
    assert told(settings) == [first, second, third] and out["failed"] == 1 and JOBS.get("water alerts", second).failures == 1
    assert len(rows(settings, second)) == 1, "the rule that failed neither opened nor closed anything"


@pytest.mark.parametrize("stored", ["[]", "null", "7", "{"])
def test_a_damaged_row_of_an_old_alert_does_not_stop_its_meter(three, stored):  # noqa: F811
    settings, _first, second, _third = three
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO water_alert_events(id, meter_id, kind, severity, opened_at, value_json) VALUES ('old', ?, 'night_flow', 'warning', '2026-10-19T00:00:00Z', ?)",
                     (second, stored))
    assert run(settings, BURST)["failed"] == 0 and second in told(settings)


def test_a_database_that_another_holds_ends_the_pass(three, monkeypatch):  # noqa: F811
    """Each meter would wait for it again, with the main database held all that time."""
    settings, _first, _second, _third = three
    asked: list = []

    def held(*a, **_k):
        asked.append(a)
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr(EnergyStore, "intervals", held)
    with pytest.raises(sqlite3.OperationalError):
        run(settings, BURST)
    assert len(asked) == 1
