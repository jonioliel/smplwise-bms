# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-04 and WA4-06).

- WA4-04: an acceptance door pulse cut by a restart (or by an error the pulse could not record) no longer stays "in test" for ever: it
  is closed as `pending` / `result_unknown` (never `not_run`, never a pass or a fail), audited, the witness may still record what they
  saw, and nothing is sent again.
- WA4-06 (owner decision a): cancelling a bulk people job needs `access.people.manage` at installation level besides
  `access.admin.read`; an auditor with the read permission alone is refused (audited 403) and nothing is sent.
Fake door / fake WisKey only."""
from __future__ import annotations

import sqlite3

from conftest import as_user, bind
from test_wiskey_live_validation_2390 import API as LV_API
from test_wiskey_live_validation_2390 import _pulse, env  # noqa: F401 - env is a fixture
from test_wiskey_ops_views_2400 import API as OPS_API
from test_wiskey_ops_views_2400 import audit_rows as ops_rows
from test_wiskey_ops_views_2400 import env as ops_env
from test_wiskey_ops_views_2400 import frames, ox  # noqa: F401 - ox is a fixture

from smplwise.services import wiskey_live_validation as lv


# ---------------------------------------------------------------- WA4-04

def _cut_pulse(e) -> str:
    """A pulse run as a restart leaves it: created, marked running, committed - and no worker of this process owns it."""
    with e.db.connection() as conn:
        rid = lv.create_run(conn, kind="pulse", scope="one", stations=[("st-a", "לובי ראשי")], actor=e.admin, checks=(lv.PULSE,))
        lv.mark_running(conn, rid, "st-a", (lv.PULSE,))
    return rid


def test_wa4_04_a_pulse_cut_by_a_restart_is_unknown_audited_and_takes_the_witness(env):
    rid = _cut_pulse(env)
    assert env.c.get(f"{LV_API}/wiskey-validation").status_code == 200  # the page reconciles
    with env.db.connection(mode="read") as conn:
        view = lv.run_view(conn, rid)
    assert view["state"] == "interrupted"
    res = view["stations"][0]["checks"][0]
    assert (res["status"], res["reason"]) == ("pending", "result_unknown") and res["detail"]["interrupted"] == "interrupted"
    audits = env.audit("wiskey.validation.pulse.result")
    assert audits and audits[-1]["resource_id"] == rid and audits[-1]["reason"] == "interrupted"
    w = env.c.post(f"{LV_API}/wiskey-validation/pulse/{rid}/witness", json={"verdict": "opened"})
    assert w.status_code == 200 and w.json()["status"] == "pass", w.text
    assert env.port.pulses == [], "nothing was sent again"


def test_wa4_04_an_error_after_the_send_is_unknown_not_a_500(env, monkeypatch):
    def boom(*_a, **_k):
        raise sqlite3.OperationalError("database is locked")

    monkeypatch.setattr(lv, "run_native", boom)
    r = _pulse(env)
    assert r.status_code == 200, r.text
    res = r.json()["result"]
    assert (res["status"], res["reason"]) == ("pending", "result_unknown")
    assert [a["action"] for a in env.audit("wiskey.validation.pulse.result")] == ["wiskey.validation.pulse.result"], "one result row"
    again = _pulse(env)
    assert again.status_code in (200, 409) and env.port.pulses == []


def test_wa4_04_a_live_pulse_is_not_reconciled(env):
    rid = _cut_pulse(env)
    with lv._LOCK:
        lv._ACTIVE["pulse:st-a"] = None  # a pulse of this process still owns the station
    try:
        lv.reconcile_db(env.db)
        with env.db.connection(mode="read") as conn:
            assert lv.run_view(conn, rid)["state"] == "running"
    finally:
        with lv._LOCK:
            lv._ACTIVE.pop("pulse:st-a", None)


# ---------------------------------------------------------------- WA4-06

def test_wa4_06_the_cancel_needs_people_manage_at_installation_level(ox):
    fake, c, s = ox
    role = c.post("/api/v1/access/roles", json={"name": "ops auditor", "description": "WA4-06 test", "permissions": ["access.read", "access.admin.read"],
                                                "sensitive": []})
    assert role.status_code == 201, role.text
    bind(c, s, "aud", role.json()["id"], "installation", "*")
    assert c.get(f"{OPS_API}/jobs", headers=as_user("aud")).json()["can_cancel"] is False
    assert c.get(f"{OPS_API}/overview", headers=as_user("aud")).json()["can"]["cancel"] is False
    before = len(frames(fake, "jobs/action"))
    r = c.post(f"{OPS_API}/jobs/job-1/cancel", json=ops_env(confirmed=True, revision=3), headers=as_user("aud"))
    assert r.status_code == 403, r.text
    assert len(frames(fake, "jobs/action")) == before, "nothing sent"
    denied = ops_rows(s, "access.people.manage")
    assert denied and denied[-1]["decision"] == "denied"
    # the administrator who may start a bulk job still cancels it
    assert c.get(f"{OPS_API}/jobs", headers=as_user("root")).json()["can_cancel"] is True
    ok = c.post(f"{OPS_API}/jobs/job-1/cancel", json=ops_env(confirmed=True, revision=3), headers=as_user("root"))
    assert ok.status_code == 200, ok.text
