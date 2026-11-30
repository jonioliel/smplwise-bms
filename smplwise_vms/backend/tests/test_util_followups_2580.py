"""UTIL-FOLLOWUPS-2580: the follow-ups of FIX-UTIL-A-2570 (review docs/review/DEEP-REVIEW-2570-COMMS-UTILITIES.md CU2-27 b, CU2-28 b and d,
CU2-14's fixed threshold).

- CU2-27 b: the water alert log had no retention and `GET /events?state=all` loaded every row, filtered in Python, then sliced. Now a
  setting `water.alert_log_retention_days` (system.configure, 30-3650, default 730; the settings table travels in the backup) removes
  CLOSED rows after it (never an open one), and the log is read in SQL keyset pages (`before` / `next_cursor`, additive).
- CU2-28 b: the electricity VAT list did not say which rate a bill used, so a wrongly typed (or a scheduled) rate could not be deleted
  safely from the screen; the list carries `used` (additive) and a delete is audited with the rate (and its refusal too).
- CU2-28 d: the water running amount is labelled an estimate (`amount_estimate`, additive).
- CU2-14: the HACCP coverage threshold (fixed 90 %) is the installation setting `haccp_min_coverage` (50-100, system.configure, audited).
Fakes only (the modules' own fixtures); every test fails on the base (origin/release/2570-train) and passes after the change."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import as_user, bind

import test_energy_billing_api as eba
import test_infra_temperature as ti
import test_water_alerts_s2 as _alerts
import test_water_billing_s3 as s3
from test_water_alerts_s2 import create as create_meter

from smplwise.db import Database, bump_permission_revision, new_id, now_iso
from smplwise.services import backup
from smplwise.services import water_sampler

API = "/api/v1/infra/water"
app = _alerts.app  # the alert log's own fixture, under its name
energy_w = eba.w  # the electricity billing world (fakes: readings, clock, PDF)
billing_app = s3.app  # the water billing world
temp_app = ti.app  # the temperature module's world (fake mirror and clock)


def _iso(ts: float) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _event(settings, meter_id: str, opened: float, closed: float | None, kind: str = "abnormal") -> str:
    eid = new_id()
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO water_alert_events(id, meter_id, kind, severity, opened_at, closed_at, close_reason, value_json) VALUES (?,?,?,?,?,?,?,?)",
                     (eid, meter_id, kind, "warning", _iso(opened), _iso(closed) if closed is not None else None, "ended" if closed is not None else None, "{}"))
    return eid


def _ids(settings) -> set[str]:
    with Database(settings.db_path).connection(mode="read") as conn:
        return {r[0] for r in conn.execute("SELECT id FROM water_alert_events").fetchall()}


def _water_manager(c, settings, user: str = "wm") -> dict[str, str]:
    now = now_iso()
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('cr-water-mgr', 'מנהל מים', ?, ?, ?)",
                     (json.dumps(["water.view", "water.manage", "water.ack"]), now, now))
        bump_permission_revision(conn)
    bind(c, settings, user, "cr-water-mgr", "installation", "*")
    return as_user(user)


# ---------------------------------------------------------------- CU2-27 b: retention

def test_alert_log_retention_is_a_ranged_system_setting_kept_by_the_backup(app):
    c, settings = app
    s = c.get(f"{API}/settings").json()
    assert s["values"]["water.alert_log_retention_days"] == 730
    assert s["ranges"]["water.alert_log_retention_days"]["min"] == 30 and s["ranges"]["water.alert_log_retention_days"]["max"] == 3650
    for bad in (29, 3651, "90", True):
        r = c.put(f"{API}/settings", json={"water.alert_log_retention_days": bad})
        assert r.status_code == 422, (bad, r.text)
    h = _water_manager(c, settings)
    r = c.put(f"{API}/settings", json={"water.alert_log_retention_days": 365}, headers=h)
    assert r.status_code == 403, "retention is system.configure, not water.manage"
    r = c.put(f"{API}/settings", json={"water.alert_log_retention_days": 365})
    assert r.status_code == 200 and r.json()["values"]["water.alert_log_retention_days"] == 365
    with Database(settings.db_path).connection(mode="read") as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'infra.water.settings.update' ORDER BY id DESC LIMIT 1").fetchone()
    assert row and "water.alert_log_retention_days" in row[0]
    assert not backup._kept_setting("water.alert_log_retention_days"), "the settings row travels in the project backup"


def test_retention_removes_only_closed_rows_older_than_the_setting(app):
    c, settings = app
    mid = create_meter(c, "sensor.water_a")
    now = dt.datetime(2026, 10, 20, 12, tzinfo=dt.timezone.utc).timestamp()
    old_closed = _event(settings, mid, now - 900 * 86400, now - 899 * 86400)
    recent_closed = _event(settings, mid, now - 100 * 86400, now - 99 * 86400, kind="burst")
    old_open = _event(settings, mid, now - 1000 * 86400, None, kind="night_flow")  # an open row is the meter's live state
    out = water_sampler.retention(Database(settings.db_path), settings, now)
    assert out["alerts_removed"] == 1, out
    assert _ids(settings) == {recent_closed, old_open}
    assert c.put(f"{API}/settings", json={"water.alert_log_retention_days": 30}).status_code == 200
    out = water_sampler.retention(Database(settings.db_path), settings, now)
    assert out["alerts_removed"] == 1 and _ids(settings) == {old_open}
    assert old_closed not in _ids(settings)


# ---------------------------------------------------------------- CU2-27 b: SQL pages

def test_alert_log_pages_with_a_keyset_cursor(app, monkeypatch):
    c, settings = app
    from smplwise.routers import water as wrouter

    monkeypatch.setattr(wrouter, "_EVENTS_CHUNK", 3)  # the SQL chunks are smaller than a page: the loop is exercised
    mid = create_meter(c, "sensor.water_a")
    base = dt.datetime(2026, 10, 1, tzinfo=dt.timezone.utc).timestamp()
    made = [_event(settings, mid, base + i * 3600, base + i * 3600 + 60) for i in range(7)]
    same = _event(settings, mid, base + 6 * 3600, base + 6 * 3600 + 60)  # the same opened_at as the newest: the id breaks the tie
    seen: list[str] = []
    cursor = None
    pages = 0
    while True:
        r = c.get(f"{API}/events", params={"state": "all", "limit": 3, **({"before": cursor} if cursor else {})})
        assert r.status_code == 200, r.text
        body = r.json()
        assert len(body["items"]) <= 3
        seen += [e["id"] for e in body["items"]]
        pages += 1
        cursor = body["next_cursor"]
        if cursor is None:
            break
    assert pages == 3 and len(seen) == 8 and len(set(seen)) == 8, seen
    assert set(seen) == set(made) | {same}
    assert seen[-1] == made[0], "oldest last"
    assert seen[0] in (made[6], same) and seen[1] in (made[6], same)
    bad = c.get(f"{API}/events", params={"state": "all", "before": "not-a-cursor"})
    assert bad.status_code == 422 and bad.json()["details"]["message_en"]


def test_summary_counts_rows_closed_this_week(app):
    c, settings = app
    mid = create_meter(c, "sensor.water_a")
    from smplwise.services import water_runtime as wr

    now = wr.clock()
    _event(settings, mid, now - 10 * 86400, now - 2 * 86400)   # opened long ago, closed this week
    _event(settings, mid, now - 3 * 86400, now - 1 * 86400, kind="burst")
    _event(settings, mid, now - 20 * 86400, now - 15 * 86400, kind="night_flow")  # closed before the week
    s = c.get(f"{API}/events", params={"state": "open"}).json()["summary"]
    assert s["closed_7d"] == 2, s
    assert c.get(f"{API}/events/summary").json()["closed_7d"] == 2


# ---------------------------------------------------------------- CU2-28 b: the VAT rates

def test_vat_list_marks_used_rates_and_delete_is_audited_with_the_rate(energy_w):
    w = energy_w
    eba.golden_readings(w)
    s = eba.setup_billing(w)
    b = eba.draft(w, s["account"]["id"], eba.SEPT).json()
    assert eba.issue(w, b).status_code == 200
    r = w.c.post(f"{eba.API}/vat-rates", json={"effective_from": "2027-01-01", "rate_percent": "19"})  # scheduled, unused
    assert r.status_code == 201, r.text
    v = w.c.get(f"{eba.API}/vat-rates").json()
    by = {i["effective_from"]: i for i in v["items"]}
    assert by["2025-01-01"]["used"] is True, "the issued September bill used the 18 % rate"
    assert by["2027-01-01"]["used"] is False
    assert v["current"]["effective_from"] == "2025-01-01" and v["current"]["used"] is True
    # a used rate is refused, and the refusal is audited
    rr = w.c.delete(f"{eba.API}/vat-rates/{by['2025-01-01']['id']}")
    assert rr.status_code == 409 and rr.json()["code"] == "tariff_in_use", rr.text
    # the scheduled one goes, audited with its rate and date
    assert w.c.delete(f"{eba.API}/vat-rates/{by['2027-01-01']['id']}").status_code == 204
    assert [i["effective_from"] for i in w.c.get(f"{eba.API}/vat-rates").json()["items"]] == ["2025-01-01"]
    with w.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT decision, reason, details_json FROM audit_log WHERE action = 'energy.vat.delete' ORDER BY id").fetchall()
    assert [r[0] for r in rows] == ["refused", "allowed"], [tuple(r) for r in rows]
    assert rows[0][1] == "tariff_in_use"
    assert json.loads(rows[1][2]) == {"effective_from": "2027-01-01", "rate_percent": "19"}


# ---------------------------------------------------------------- CU2-28 d: the water running amount

def test_water_running_amount_is_marked_an_estimate(billing_app):
    c, st = billing_app
    ids = s3.setup_billing(c, st)
    acc = s3.account(c, ids, "דירה 12", {"m": ids["apt"]})
    status = c.get(f"{API}/accounts/{acc['id']}/status").json()
    assert "amount_so_far" in status, status
    assert status["amount_estimate"] is True


# ---------------------------------------------------------------- CU2-14: the HACCP coverage threshold

def test_haccp_coverage_threshold_is_a_system_setting(temp_app):
    c, db, st, clk = temp_app
    TAPI = ti.API
    g = c.get(f"{TAPI}/settings").json()
    assert g["rules"]["haccp_min_coverage"] == 90 and g["code_defaults"]["haccp_min_coverage"] == 90
    assert g["rule_specs"]["haccp_min_coverage"] == {"type": "int", "min": 50, "max": 100}
    assert g["configure_keys"] == ["haccp_min_coverage"] and g["can_configure"] is True
    for bad in (49, 101, "x"):
        assert c.put(f"{TAPI}/settings", json={"rules": {"haccp_min_coverage": bad}}).status_code == 422, bad
    bind(c, st, "adm", "site_admin", "installation", "*")  # infra.temperature.manage, no system.configure
    a = as_user("adm")
    assert c.get(f"{TAPI}/settings", headers=a).json()["can_configure"] is False
    r = c.put(f"{TAPI}/settings", json={"rules": {"haccp_min_coverage": 80}}, headers=a)
    assert r.status_code == 403, r.text
    # the system administrator changes it; the audit names the move
    r = c.put(f"{TAPI}/settings", json={"rules": {"haccp_min_coverage": 80}})
    assert r.status_code == 200 and r.json()["rules"]["haccp_min_coverage"] == 80
    rv = r.json()["row_version"]
    # a manager saving another default sends the threshold unchanged: not refused
    r = c.put(f"{TAPI}/settings", json={"rules": {"haccp_min_coverage": 80, "high_alarm_min": 12}, "row_version": rv}, headers=a)
    assert r.status_code == 200, r.text
    # ... but leaving it out resets it to the default: that is a change, refused
    r = c.put(f"{TAPI}/settings", json={"rules": {"high_alarm_min": 12}}, headers=a)
    assert r.status_code == 403
    with db.connection(mode="read") as conn:
        rows = conn.execute("SELECT decision, details_json FROM audit_log WHERE action = 'infra.temperature.settings.update' ORDER BY id").fetchall()
        denied = conn.execute("SELECT COUNT(*) FROM audit_log WHERE decision = 'denied' AND action = 'system.configure' AND actor_username = 'adm'").fetchone()[0]
    moved = [json.loads(r[1]).get("configure") for r in rows if r[0] == "allowed" and json.loads(r[1]).get("configure")]
    assert moved == [{"haccp_min_coverage": {"from": 90, "to": 80}}], rows
    assert denied >= 2, "both refusals are audited"


def test_haccp_day_verdict_follows_the_threshold(temp_app):
    from smplwise.services import temperature as t

    c, db, st, clk = temp_app
    uid = ti.create(c, door_entity_id=None)
    day = dt.datetime(2026, 10, 17, 0, 0, tzinfo=ti.TZ).timestamp()
    with db.connection() as conn:
        for m in range(0, 1224):  # 85 % of the day with a live reading, every one in band
            t.record_sample(conn, uid, int(day + m * 60), 4.0, 0)
    clk["ts"] = day + 86400 + 3600
    url = f"{ti.API}/report/preview?units={uid}&range=custom&from={ti.iso(day)}&to={ti.iso(day + 86400)}&layout=haccp"
    rows = c.get(url).json()["units"][0]["daily"]
    assert [(d["verdict"], round(d["coverage"])) for d in rows] == [("partial", 85)], rows
    assert c.put(f"{ti.API}/settings", json={"rules": {"haccp_min_coverage": 80}}).status_code == 200
    rows = c.get(url).json()["units"][0]["daily"]
    assert [d["verdict"] for d in rows] == ["ok"], rows
