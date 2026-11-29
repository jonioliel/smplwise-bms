"""FIX-SA5-2573 - the fifth SECURITY-ADMIN deep review (docs/review/DEEP-REVIEW-2573-SECURITY-ADMIN.md): SA5-01 .. SA5-07.

Each test fails on the train head before this row and passes after it. Nothing reaches WisKey, Home Assistant, a station, a door or a TV:
the door engines are the scripted fakes of fake_doorwin_adapters, the cast bridge is a recorded fake."""
from __future__ import annotations

import datetime as dt
import uuid

import pytest
from fake_doorwin_adapters import ProductWorld

from smplwise.db import set_setting
from smplwise.services import door_emergency as de

UTC = dt.timezone.utc


# ====================================================================================================== SA5-02 / SA5-05: doors

@pytest.fixture()
def pw(settings, monkeypatch):
    w = ProductWorld(settings, monkeypatch, go_live=True)
    w.emergency_on()
    return w


def tick(pw, seconds: int) -> None:
    pw.t[0] += dt.timedelta(seconds=seconds)


def test_sa5_02_a_release_naming_another_incident_writes_nothing_and_the_token_still_works(pw):
    """A valid release confirmation of incident A sent to the release route of another id: 409 - and incident A is still in effect, its
    confirmation not consumed, no release door row written; the same confirmation then releases A on its own route."""
    inc = pw.press().json()["incident"]
    assert inc["state"] == "in_effect"
    tick(pw, 11)
    p = pw.post("/doors/emergency/prepare", action="release", kind="lock_secure", incident_id=inc["id"]).json()
    r = pw.post("/doors/emergency/incidents/someone-elses-incident/release", confirm_token=p["confirm_token"], confirmed=True, client_request_id=str(uuid.uuid4()))
    assert r.status_code == 409 and r.json()["code"] == "confirmation_invalid", r.text
    row = pw.rows("SELECT state, released_by FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]
    assert row == {"state": "in_effect", "released_by": None}, "nothing of the release is stored on a mismatch"
    assert not pw.rows("SELECT * FROM door_emergency_doors WHERE incident_id = ? AND phase = 'release'", inc["id"])
    assert pw.rows("SELECT used_at FROM door_emergency_confirmations WHERE action = 'release'") == [{"used_at": None}]
    denied = pw.rows("SELECT reason FROM audit_log WHERE action = 'door.emergency.released' AND decision = 'denied'")
    assert denied == [{"reason": "confirmation_invalid"}], "the refusal is audited"
    assert not [c for c in pw.emergency.calls if c["phase"] == "release"]
    # the janitor does not end it on its own either
    tick(pw, 45)
    de.age_pending(pw.db, pw.t[0])
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]["state"] == "in_effect"
    ok = pw.release(inc["id"])  # a fresh confirmation (the first one lapsed after 20 s) releases it on its own route
    assert ok.status_code == 200 and ok.json()["incident"]["state"] == "released", ok.text


def _two_buildings(pw) -> None:
    now = "2026-01-01T00:00:00Z"
    with pw.db.connection() as conn:
        conn.execute("INSERT INTO sites(id, name, sort_order, created_at, updated_at) VALUES ('s1', 'Site', 0, ?, ?)", (now, now))
        for b in ("ba", "bb"):
            conn.execute("INSERT INTO buildings(id, site_id, name, created_at, updated_at) VALUES (?, 's1', ?, ?, ?)", (b, b.upper(), now, now))
    pw.place(pw.ENTRY, "s1", "ba")
    pw.place(pw.SIDE, "s1", "bb")
    pw.place(pw.DOCK, "s1", "bb")


def test_sa5_05_windows_state_needs_a_door_permission(pw):
    pw.c.get("/api/v1/me", headers=__import__("conftest").as_user("nora"))  # a known user without any binding
    r = pw.get("/doors/windows/state", "nora")
    assert r.status_code == 403 and r.json()["code"] == "forbidden", r.text
    assert pw.rows("SELECT action, reason FROM audit_log WHERE decision = 'denied' AND actor_username = 'nora'") == [
        {"action": "access.stations.read", "reason": "no_permission"}]
    pw.bind("oren", "operator")  # an operator of the installation reads the doors (access.stations.read)
    assert pw.get("/doors/windows/state", "oren").status_code == 200
    assert pw.get("/doors/windows/state").status_code == 200


def test_sa5_05_emergency_reads_name_only_the_doors_of_the_readers_building(pw):
    _two_buildings(pw)
    pw.bind("sara", "site_admin", "building", "ba")
    inc = pw.press().json()["incident"]  # the system administrator: every building
    assert len({d["door"] for d in inc["doors"]}) == 4
    st = pw.get("/doors/emergency/state", "sara").json()
    doors = {d["door"] for d in st["active"]["doors"]}
    assert doors == {f"{pw.ENTRY}:1"}, st["active"]["doors"]
    assert st["active"]["hidden_doors"] == 3
    assert all(r["id"] != inc["id"] for r in st["recent"]), "the history: only incidents at a scope the reader holds the emergency permission at"
    r = pw.get(f"/doors/emergency/incidents/{inc['id']}", "sara")
    assert r.status_code == 404, r.text
    assert pw.rows("SELECT reason FROM audit_log WHERE decision = 'denied' AND actor_username = 'sara' AND resource_type = 'door_emergency_incident'") == [
        {"reason": "out_of_scope"}]
    # the administrator still reads everything
    full = pw.get("/doors/emergency/state").json()
    assert len({d["door"] for d in full["active"]["doors"]}) == 4 and full["active"]["hidden_doors"] == 0
    assert any(r["id"] == inc["id"] for r in full["recent"])
    assert pw.get(f"/doors/emergency/incidents/{inc['id']}").status_code == 200


# ====================================================================================================== SA5-01: casts

@pytest.fixture()
def cw(settings, monkeypatch):
    from conftest import bind
    from test_cast_sessions import World

    from smplwise.services import cast_relay as cr

    world = World(settings, monkeypatch)
    world.ready()
    world.allow(world.living, permanent=True)
    bind(world.c, world.settings, "olga", "operator", "installation", "*")  # media.cast, not media.public
    bind(world.c, world.settings, "boris", "operator", "installation", "*")
    yield world
    cr.SERVER.stop()
    cr.INDEX.clear()


CAST = "/api/v1/multimedia/cast"


def _olga_casts(cw, duration: str = "default") -> str:
    from conftest import as_user

    r = cw.start(cw.living, headers=as_user("olga"), duration=duration)
    assert r.status_code == 202, r.text
    return r.json()["session"]["session_id"]


def _session(cw, sid: str) -> dict:
    return cw.c.get(f"{CAST}/sessions/{sid}").json()


def test_sa5_01_only_the_starter_switches_and_every_start_rule_is_asked_again(cw):
    from conftest import as_user

    sid = _olga_casts(cw)
    # another holder of media.cast at the screen may not switch it (it would play in olga's name)
    r = cw.c.post(f"{CAST}/sessions/{sid}/switch", json={"camera_id": "cam2"}, headers=as_user("boris"))
    assert r.status_code == 403 and r.json()["code"] == "forbidden", r.text
    assert cw.c.get(f"{CAST}/sessions", headers=as_user("boris")).json()["sessions"][0]["can"]["switch"] is False
    # the screen became public: olga (media.cast without media.public) may no longer change what it shows
    with cw.app.state.db.connection() as conn:
        conn.execute("UPDATE media_devices SET is_public = 1 WHERE device_key = ?", (cw.living,))
    r = cw.c.post(f"{CAST}/sessions/{sid}/switch", json={"camera_id": "cam2"}, headers=as_user("olga"))
    assert r.status_code == 403 and r.json()["code"] == "public_screen", r.text
    assert [p["op"] for p in cw.calls] == ["play"], "no second play reached the TV"
    assert [a["reason"] for a in cw.audit("media.cast.denied")][-2:] == ["forbidden", "public_screen"], "both refusals are audited"


def test_sa5_01_a_switch_after_the_screens_switch_or_the_module_went_off_is_refused(cw):
    from conftest import as_user

    sid = _olga_casts(cw)
    with cw.app.state.db.connection() as conn:  # behind the routes (as if a request ended them before the janitor's round)
        conn.execute("UPDATE media_devices SET cast_json = json_set(cast_json, '$.allow', json('false')) WHERE device_key = ?", (cw.living,))
    r = cw.c.post(f"{CAST}/sessions/{sid}/switch", json={"camera_id": "cam2"}, headers=as_user("olga"))
    assert r.status_code == 403 and r.json()["code"] == "cast_not_allowed", r.text
    with cw.app.state.db.connection() as conn:
        conn.execute("UPDATE media_devices SET cast_json = json_set(cast_json, '$.allow', json('true')) WHERE device_key = ?", (cw.living,))
        set_setting(conn, "multimedia.enabled", "false")
    r = cw.c.post(f"{CAST}/sessions/{sid}/switch", json={"camera_id": "cam2"}, headers=as_user("olga"))
    assert r.status_code == 404 and r.json()["code"] == "feature_disabled", r.text
    assert [p["op"] for p in cw.calls] == ["play"]


def test_sa5_01_turning_the_screens_switch_off_ends_its_permanent_cast_now(cw):
    sid = _olga_casts(cw, duration="permanent")
    r = cw.c.put(f"{CAST}/screens/{cw.living}", json={"allow": False})
    assert r.status_code == 200, r.text
    assert r.json()["stopped"] == 1, r.json()
    s = _session(cw, sid)
    assert (s["state"], s["stop_reason"]) == ("stopped", "admin")
    assert [p["op"] for p in cw.calls] == ["play", "stop"], "ONE stop, never retried"
    stop = [a for a in cw.audit("media.cast.stop") if a["details"]["session_id"] == sid]
    assert stop and stop[0]["details"]["lost"] == "screen_not_allowed"
    assert cw.c.put(f"{CAST}/screens/{cw.living}", json={"allow": True}).json()["stopped"] == 0


def test_sa5_01_removing_the_permanent_mark_ends_only_the_permanent_cast(cw):
    sid = _olga_casts(cw, duration="permanent")
    r = cw.c.put(f"{CAST}/screens/{cw.living}", json={"permanent": False})
    assert r.status_code == 200 and r.json()["stopped"] == 1, r.text
    assert _session(cw, sid)["stop_reason"] == "admin"
    sid2 = _olga_casts(cw)  # a timed cast is not touched by the mark
    assert cw.c.put(f"{CAST}/screens/{cw.living}", json={"minutes": 20}).json()["stopped"] == 0
    assert _session(cw, sid2)["stopped_at"] is None


def test_sa5_01_turning_casting_off_ends_every_running_cast_now(cw):
    sid = _olga_casts(cw, duration="permanent")
    r = cw.c.put(f"{CAST}/config", json={"enabled": False})
    assert r.status_code == 200 and r.json()["stopped"] == 1, r.text
    assert _session(cw, sid)["stop_reason"] == "admin"
    stop = [a for a in cw.audit("media.cast.stop") if a["details"]["session_id"] == sid]
    assert stop[0]["details"]["lost"] == "cast_off"


def test_sa5_01_the_janitor_enforces_the_switches_approval_and_module(cw):
    from smplwise.services import cast_sessions as cs

    for sql, lost in (("UPDATE media_devices SET approved = 0 WHERE device_key = ?", "not_approved"),
                      ("UPDATE media_devices SET cast_json = json_set(cast_json, '$.permanent', json('false')) WHERE device_key = ?", "permanent_revoked")):
        with cw.app.state.db.connection() as conn:
            conn.execute("UPDATE media_devices SET approved = 1, cast_json = json_set(cast_json, '$.permanent', json('true')) WHERE device_key = ?", (cw.living,))
        cs._last_start.clear()
        sid = _olga_casts(cw, duration="permanent")
        with cw.app.state.db.connection() as conn:
            conn.execute(sql, (cw.living,))
        assert cw.janitor().get("access_lost") == 1, lost
        with cw.app.state.db.connection(mode="read") as conn:
            assert conn.execute("SELECT stop_reason FROM cast_sessions WHERE session_id = ?", (sid,)).fetchone()[0] == "access_lost"
        assert [a["details"]["lost"] for a in cw.audit("media.cast.stop") if a["details"]["session_id"] == sid] == [lost]


# ====================================================================================================== SA5-06: temperature

from test_infra_temperature import T0, add_entity, iso, set_state  # noqa: E402
import test_infra_temperature as _temp  # noqa: E402

tapp = _temp.app  # the temperature fixture under another name
from test_infra_temperature import body as tbody  # noqa: E402
from test_infra_temperature import tick as ttick  # noqa: E402


def test_sa5_06_the_unit_list_hides_the_door_numbers_and_the_power_part_of_sensors_the_caller_cannot_see(tapp, monkeypatch):
    from smplwise.services import temperature_access as ta

    c, db, _settings, clk = tapp
    add_entity(db, "sensor.fridge_plug", "80", unit="W", device_class="power")
    r = c.post("/api/v1/infra/temperature", json=tbody(power_entity_id="sensor.fridge_plug"))
    assert r.status_code == 201, r.text
    uid = r.json()["id"]
    for i, state in enumerate(("on", "off", "on", "off")):  # two openings of the door in the last 24 h
        set_state(db, "binary_sensor.fridge_door", state, changed=iso(T0 + i * 120))
        ttick(db, T0 + i * 120 + 30)
    clk["ts"] = T0 + 600
    full = c.get(f"/api/v1/infra/temperature/{uid}").json()
    assert full["stats_24h"]["door_opens"] >= 1 and full["power"] is not None, "the system administrator sees everything"
    # a caller who sees the temperature sensor only (not the door sensor, not the plug)
    monkeypatch.setattr(ta.Scope, "sees", lambda self, eid: eid == "sensor.fridge_temp")
    for u in (c.get(f"/api/v1/infra/temperature/{uid}").json(), next(x for x in c.get("/api/v1/infra/temperature").json()["units"] if x["id"] == uid)):
        assert u["door"] is None
        assert (u["stats_24h"]["door_opens"], u["stats_24h"]["door_total_min"], u["stats_24h"]["door_longest_min"]) == (0, 0, 0), u["stats_24h"]
        assert u["power"] is None and u["insights"]["duty"] is None, "the power sensor follows its own visibility"
        assert "שם fridge_plug" not in str(u), "not the plug's name either"


# ====================================================================================================== SA5-03: the public listener

def test_sa5_03_one_network_over_its_cap_never_makes_the_other_networks_busy():
    from smplwise.services.tickets.public_server import ConnectionBudget

    b = ConnectionBudget(soft=64, hard=256, per_network=8)
    verdicts = [b.admit(f"198.51.100.{i % 250 + 1}")[0] for i in range(70)]  # one /24 that opens and holds 70 connections
    assert verdicts[:8] == ["ok"] * 8 and verdicts[8:16] == ["busy"] * 8, "over its cap: the JSON 503, as before"
    assert set(verdicts[16:]) == {"drop"}, "past twice its cap: closed at once (it cannot hold the hard cap either)"
    assert b.admit("203.0.113.7")[0] == "ok", "another network is still served"


def test_sa5_03_a_changed_trusted_proxy_list_reaches_the_running_listeners_budget(monkeypatch):
    import types

    from smplwise.services.tickets import public_runtime as prt
    from smplwise.services.tickets.public_server import ConnectionBudget

    budget = ConnectionBudget(soft=64, hard=256, per_network=2)
    monkeypatch.setattr(prt, "SERVER", types.SimpleNamespace(config=types.SimpleNamespace(connection_budget=budget)))
    rt = prt.Runtime()
    rt.app = types.SimpleNamespace(edge=types.SimpleNamespace(trusted=()))
    assert [budget.admit("192.0.2.10")[0] for _ in range(3)] == ["ok", "ok", "busy"], "a tunnel not trusted yet: one network"
    rt.set_trusted(["192.0.2.0/24"])
    assert budget.admit("192.0.2.10")[0] == "ok", "the tunnel made trusted: exempt at once, without a restart"
    rt.set_trusted([])
    assert budget.admit("192.0.2.10")[0] in ("busy", "drop"), "a removed proxy is no longer exempt"


# ====================================================================================================== SA5-04: partner webhooks

from test_partner_api_113 import API as PAPI  # noqa: E402
from test_partner_api_113 import Receiver, _activate, _client, _create, _endpoint, _token  # noqa: E402
import test_partner_api_113 as _partner  # noqa: E402

pworld = _partner.world  # the partner fixture under another name


def _outbox(w, endpoint_id: str, type_: str = "ticket.created") -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM partner_outbox WHERE endpoint_id = ? AND type = ? ORDER BY occurred_at", (endpoint_id, type_))]


def _ep_state(w, endpoint_id: str) -> tuple[str, str | None]:
    with w["db"].connection(mode="read") as conn:
        r = conn.execute("SELECT state, state_reason FROM partner_endpoints WHERE id = ?", (endpoint_id,)).fetchone()
    return r["state"], r["state_reason"]


def test_sa5_04_an_endpoint_is_never_wider_than_its_creator(pworld, monkeypatch):
    from smplwise.services.partner import core

    cid = _client(pworld)
    monkeypatch.setattr(core, "creator_gap", lambda *a, **k: "creator_lacks_departments")
    r = pworld["c"].post(f"{PAPI}/clients/{cid}/endpoints", json={"url": "https://hooks.partner.example:9443/in", "events": ["ticket.created"]})
    assert r.status_code == 403 and r.json()["code"] == "creator_lacks_departments", r.text
    with pworld["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM partner_endpoints").fetchone()[0] == 0
        assert conn.execute("SELECT reason FROM audit_log WHERE action = 'partner.endpoint.created' AND decision = 'denied'").fetchone()[0] == "creator_lacks_departments"


def test_sa5_04_a_disabled_creator_suspends_the_endpoint_and_it_comes_back(pworld, monkeypatch):
    from smplwise.services.partner import webhooks

    cid = _client(pworld)
    ep = _endpoint(pworld, cid)
    _activate(pworld, ep, monkeypatch, Receiver())
    t = _token(pworld, _client(pworld, "creator"))
    assert _create(pworld, t["token"], "key-susp-0001").status_code == 201
    assert len(_outbox(pworld, ep["id"])) == 1
    with pworld["db"].connection() as conn:  # the endpoint's creator leaves (no active account)
        creator = conn.execute("SELECT created_by FROM partner_endpoints WHERE id = ?", (ep["id"],)).fetchone()[0]
        conn.execute("UPDATE partner_endpoints SET created_by = 'dev-ghost' WHERE id = ?", (ep["id"],))
    rec = Receiver()
    monkeypatch.setattr(webhooks, "TRANSPORT", httpx_mock(rec))
    webhooks._OUT.clear()
    webhooks.deliver_due(pworld["db"], pworld["settings"])
    assert rec.requests == [], "a queued event of a suspended endpoint is not sent"
    assert _outbox(pworld, ep["id"])[0]["state"] == "queued" and _outbox(pworld, ep["id"])[0]["attempts"] == 0
    assert _create(pworld, t["token"], "key-susp-0002").status_code == 201
    assert len(_outbox(pworld, ep["id"])) == 1, "nothing new is queued for it"
    with pworld["db"].connection() as conn:
        out = webhooks.janitor(conn)
    assert out["suspended"] == 1 and _ep_state(pworld, ep["id"]) == ("paused", "creator")
    with pworld["db"].connection() as conn:
        conn.execute("UPDATE partner_endpoints SET created_by = ? WHERE id = ?", (creator, ep["id"]))
        assert webhooks.janitor(conn)["resumed"] == 1
    assert _ep_state(pworld, ep["id"]) == ("active", None), "not revoked: back once the creator covers it again"


def test_sa5_04_a_410_pauses_the_endpoint_with_an_audit_row_and_a_notice(pworld, monkeypatch):
    from smplwise.services.partner import webhooks

    cid = _client(pworld)
    ep = _endpoint(pworld, cid)
    _activate(pworld, ep, monkeypatch, Receiver())
    t = _token(pworld, _client(pworld, "creator"))
    assert _create(pworld, t["token"], "key-gone-0001").status_code == 201
    monkeypatch.setattr(webhooks, "TRANSPORT", httpx_mock(Receiver(statuses=(410,))))
    webhooks._OUT.clear()
    webhooks.deliver_due(pworld["db"], pworld["settings"])
    assert _ep_state(pworld, ep["id"]) == ("paused", "gone")
    listed = [e for e in pworld["c"].get(f"{PAPI}/endpoints").json()["items"] if e["id"] == ep["id"]]
    assert listed and listed[0]["state"] == "paused", "still in the list: the administrator sees it and may resume it"
    with pworld["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT reason FROM audit_log WHERE action = 'partner.endpoint.paused' AND resource_id = ?", (ep["id"],)).fetchone()[0] == "gone"
        assert conn.execute("SELECT COUNT(*) FROM notifications WHERE source = 'partner.endpoint_paused'").fetchone()[0] >= 1


def test_sa5_04_a_ping_does_not_resume_a_paused_endpoint(pworld, monkeypatch):
    cid = _client(pworld)
    ep = _endpoint(pworld, cid)
    _activate(pworld, ep, monkeypatch, Receiver())
    from smplwise.services.partner import webhooks

    with pworld["db"].connection() as conn:
        webhooks.set_paused(conn, None, ep["id"], True)
    assert _ep_state(pworld, ep["id"]) == ("paused", "manual")
    r = pworld["c"].post(f"{PAPI}/endpoints/{ep['id']}/ping")
    assert r.status_code == 200 and r.json()["state"] == "delivered", r.text
    assert _ep_state(pworld, ep["id"]) == ("paused", "manual"), "only the audited resume makes it pending, then a ping active"


def test_sa5_04_waiting_events_lose_the_text_once_the_setting_is_turned_off(pworld, monkeypatch):
    import json as _json

    from smplwise.services.partner import webhooks

    cid = _client(pworld)
    ep = _endpoint(pworld, cid)
    _activate(pworld, ep, monkeypatch, Receiver())
    t = _token(pworld, _client(pworld, "creator"))
    assert _create(pworld, t["token"], "key-text-0001").status_code == 201
    assert _json.loads(_outbox(pworld, ep["id"])[0]["payload_json"])["data"]["title"] == "Leaking pipe in the lobby"
    r = pworld["c"].patch(f"{PAPI}/endpoints/{ep['id']}", json={"personal": {"ticket_text": False, "ticket_people": False}})
    assert r.status_code == 200, r.text
    data = _json.loads(_outbox(pworld, ep["id"])[0]["payload_json"])["data"]
    assert "title" not in data and "description" not in data, data
    rec = Receiver()
    monkeypatch.setattr(webhooks, "TRANSPORT", httpx_mock(rec))
    webhooks._OUT.clear()
    webhooks.deliver_due(pworld["db"], pworld["settings"])
    assert rec.requests and b"Leaking pipe" not in rec.requests[0].content


def httpx_mock(receiver):
    import httpx

    return httpx.MockTransport(receiver)


# ====================================================================================================== SA5-07: schedules (items 6, 7)

from intercom_station_scope import station_scope  # noqa: E402,F401 - a fixture of the schedules world
from test_wiskey_schedule_writes import OFFICE, act, read, rows, sent  # noqa: E402
import test_wiskey_schedule_writes as _sched  # noqa: E402

swx = _sched.wx  # the schedules fixture under another name


def test_sa5_07_station_reads_and_the_export_leave_an_audit_row(swx, monkeypatch):
    from smplwise.services import wiskey_schedule_writes as sw

    fake, c, s = swx
    assert read(c, "readiness", station_id="entry-a").status_code == 200
    assert read(c, "readiness", station_id="entry-b").status_code == 409  # offline: refused, nothing sent
    monkeypatch.setattr(sw, "COOLDOWN_SCALE", 1.0)
    assert read(c, "dependencies", station_id="entry-c").status_code == 200
    assert read(c, "dependencies", station_id="entry-c").status_code == 429  # the station's cooldown
    got = [(r["decision"], r["resource_id"], r["details"]["read"], r["details"]["outcome"], r["reason"]) for r in rows(s, "intercom.schedule_read")]
    assert got == [("allowed", "entry-a", "readiness", "ok", None), ("denied", "entry-b", "readiness", "not_sent", "intercom_station_offline"),
                   ("allowed", "entry-c", "dependencies", "ok", None), ("denied", "entry-c", "dependencies", "not_sent", "schedule_station_cooldown")], got
    assert c.get("/api/v1/access-control/schedules/export", headers=__import__("conftest").as_user("root")).status_code == 200
    ex = rows(s, "intercom.schedule_export")
    assert len(ex) == 1 and ex[0]["decision"] == "allowed" and ex[0]["details"]["outcome"] == "ok"
    assert "Office hours" not in str(ex) and "token" not in str(got)


def test_sa5_07_a_rate_limited_write_leaves_its_preview_usable(swx, monkeypatch):
    from smplwise.services import wiskey_schedule_writes as sw

    fake, c, s = swx
    chk = read(c, "check", data=OFFICE, date="2026-11-03", time="08:00").json()["check_id"]
    real = sw.LIMITS.admit_write
    monkeypatch.setattr(sw.LIMITS, "admit_write", lambda user: ("schedule_rate_limited", 30.0))
    r = act(c, "create", check_id=chk, data=OFFICE)
    assert r.status_code == 429 and sent(fake, "schedules/create") == [], r.text
    monkeypatch.setattr(sw.LIMITS, "admit_write", real)
    again = act(c, "create", check_id=chk, data=OFFICE)
    assert again.status_code == 200, again.text  # the same check, no new check run
    assert act(c, "create", check_id=chk, data=OFFICE).json()["code"] == "schedule_preview_required", "still one use"
