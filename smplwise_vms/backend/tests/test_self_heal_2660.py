"""SELF-HEAL-2660: self-healing cameras - a camera that dropped off its recorder is restarted by the system within the installer's limits,
and one service ticket (+ one notification) is opened only when that did not help.

Fakes only: a MockTransport Hikvision NVR answers the CAMERA-REBOOT-2407 request, the recorder health poller's cache is filled by hand
(services/recorder_health.record) and the engine's clock is a fake one. Nothing reaches a real recorder or camera.

Covered: off by default (nothing read from a device, nothing sent); the decision order (pure); timing (the offline threshold, the
verification wait, the observation gap); the caps (attempts per camera per 24 h, the site-wide hourly cap); quiet hours in the
installation's zone (crossing midnight); recorder offline / no fresh reading / a recorder turned off; the writes switch; an unsupported
vendor (Provision-ISR); a mass outage; playback / export in progress; a hand restart's window; refused / not sent / unknown outcomes;
escalation (one notification, one ticket only while the tickets module is on and a department is chosen, absorbed into an open ticket of
the same camera - its own or a `camera.offline` rule's); recovery (the notification resolved, a note on the ticket); opt-out; turning it
off; persistence across a process restart; one pass at a time; the API (defaults, partial update, confirm, validation, permissions and
their audited refusals, camera scope, history paging and scope); the health line."""
from __future__ import annotations

import dataclasses
import datetime as dt
import json
import sqlite3
import threading
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import httpx
import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.db import Database, new_id, now_iso, permission_revision
from smplwise.main import create_app
from smplwise.recorder_scope import set_disabled, set_writes_override
from smplwise.services import camera_reboot, playback, recorder_health, self_heal
from smplwise.services.recorders.base import ChannelReading, HealthReading

API = "/api/v1"
MAINT = "dept-maintenance"  # seeded by the tickets migrations
OK = '<?xml version="1.0" encoding="UTF-8" ?><ResponseStatus><statusCode>1</statusCode><statusString>OK</statusString><subStatusCode>ok</subStatusCode></ResponseStatus>'
REFUSED = '<?xml version="1.0" encoding="UTF-8" ?><ResponseStatus><statusCode>4</statusCode><statusString>Invalid Operation</statusString><subStatusCode>deviceError</subStatusCode></ResponseStatus>'


class FakeNvr:
    """A Hikvision NVR answering the per-channel camera restart (an answer or an exception per channel)."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.requests: list[tuple[str, str]] = []
        self.answers: dict[int, tuple[int, str] | Exception] = {}
        self.gate: threading.Event | None = None

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        with self.lock:
            self.requests.append((request.method, path))
        if not path.endswith("/reboot"):
            return httpx.Response(404)
        if self.gate is not None:
            assert self.gate.wait(10)
        answer = self.answers.get(int(path.split("/")[-2]), (200, OK))
        if isinstance(answer, Exception):
            raise answer
        return httpx.Response(answer[0], text=answer[1])

    def client(self, _settings=None, timeout: float = 8.0) -> httpx.Client:
        return httpx.Client(transport=httpx.MockTransport(self.handler), base_url="http://nvr")

    def channels(self) -> list[int]:
        with self.lock:
            return [int(p.split("/")[-2]) for _m, p in self.requests]


class Clock:
    """The engine's clock: starts a minute after the real one (the change-log rows carry the real time) and only moves forward."""

    def __init__(self) -> None:
        self.now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0) + dt.timedelta(minutes=1)

    def advance(self, minutes: float) -> None:
        self.now += dt.timedelta(minutes=minutes)

    def to_local(self, hour: int, minute: int = 0, zone: str = "Asia/Jerusalem") -> None:
        """Move forward to the next local HH:MM (at least a minute ahead)."""
        local = (self.now + dt.timedelta(minutes=1)).astimezone(ZoneInfo(zone))
        target = local.replace(hour=hour, minute=minute, second=0)
        if target <= local:
            target += dt.timedelta(days=1)
        self.now = target.astimezone(dt.timezone.utc)


@pytest.fixture()
def fake(monkeypatch) -> FakeNvr:
    f = FakeNvr()
    monkeypatch.setattr(camera_reboot, "_client", f.client)
    return f


@pytest.fixture()
def clock(monkeypatch) -> Clock:
    c = Clock()
    monkeypatch.setattr(self_heal, "utcnow", lambda: c.now)
    monkeypatch.setattr(self_heal, "_pause", lambda _s: None)
    return c


@pytest.fixture()
def app(settings, fake, clock):
    with TestClient(create_app(settings)) as c:
        yield c


def _cams(c: TestClient, n: int) -> list[dict]:
    out = [c.post(f"{API}/cameras", json={"channel": ch, "alias": f"מצלמה {ch}"}).json() for ch in range(1, n + 1)]
    assert all(x.get("id") for x in out), out
    return out


def see(clock: Clock, *, n: int, offline: tuple[int, ...] = (), reachable: bool = True, recorder: str = "nvr-1") -> None:
    """One read of the recorder health poller at the engine's time: channels 1..n, the `offline` ones not connected."""
    st = recorder_health.state_of(recorder)
    reading = HealthReading(channels=tuple(ChannelReading(ch, ch not in offline, "recording") for ch in range(1, n + 1))) if reachable else None
    recorder_health.record(st, reachable=reachable, error=None if reachable else "source_unavailable", latency_ms=5 if reachable else None,
                           reading=reading, now_ts=clock.now.timestamp())


def run(settings) -> dict[str, int]:
    return self_heal.tick(Database(settings.db_path), settings)


def step(settings, clock: Clock, minutes: float, *, n: int, offline: tuple[int, ...] = (), reachable: bool = True) -> dict[str, int]:
    clock.advance(minutes)
    see(clock, n=n, offline=offline, reachable=reachable)
    return run(settings)


def enable(c: TestClient, **over) -> dict:
    r = c.put(f"{API}/self-heal", json={"enabled": True, "confirm": True, **over})
    assert r.status_code == 200, r.text
    return r.json()


def _db(settings) -> sqlite3.Connection:
    conn = sqlite3.connect(settings.db_path)
    conn.row_factory = sqlite3.Row
    return conn


def row(settings, cid: str) -> dict | None:
    with _db(settings) as db:
        r = db.execute("SELECT * FROM self_heal_cameras WHERE camera_id = ?", (cid,)).fetchone()
    return dict(r) if r else None


def events(settings, cid: str | None = None) -> list[tuple]:
    with _db(settings) as db:
        rows = db.execute("SELECT kind, result, reason, attempt, detail, camera_id FROM self_heal_events ORDER BY at, rowid").fetchall()
    return [(r["kind"], r["result"], r["reason"], r["attempt"], r["detail"]) for r in rows if cid is None or r["camera_id"] == cid]


def notes(settings, source: str = "camera.self_heal") -> list[dict]:
    with _db(settings) as db:
        return [dict(r) for r in db.execute("SELECT subject_id, state, params_json FROM notifications WHERE source = ?", (source,)).fetchall()]


def audits(settings, action: str) -> list[dict]:
    with _db(settings) as db:
        rows = db.execute("SELECT decision, reason, resource_id, actor_username, details_json FROM audit_log WHERE action = ? ORDER BY id", (action,)).fetchall()
    return [{**dict(r), "details": json.loads(r["details_json"] or "{}")} for r in rows]


def to_first_restart(settings, clock: Clock, *, n: int, offline: tuple[int, ...]) -> None:
    """Offline seen at 0, 5, 10 minutes: the third pass restarts (offline_min 10, passes no further apart than the gap)."""
    see(clock, n=n, offline=offline)
    run(settings)
    step(settings, clock, 5, n=n, offline=offline)
    step(settings, clock, 5, n=n, offline=offline)


def _role(c: TestClient, settings, user: str, sensitive: list[str], scope: tuple[str, str] = ("installation", "*")) -> dict[str, str]:
    """A custom role: live video + the given sensitive permissions (system.configure is never in a custom role - system_admin only)."""
    r = c.post(f"{API}/access/roles", json={"name": f"תפקיד {user}", "description": "", "permissions": ["map.read", "video.live"], "sensitive": sensitive})
    assert r.status_code == 201, r.text
    bind(c, settings, user, r.json()["id"], *scope)
    return as_user(user)


def _deny_camera(settings, user: str, camera_id: str) -> None:
    """Take every permission of the user's (single) role away on one camera."""
    with Database(settings.db_path).connection() as conn:
        role = conn.execute("SELECT role_id FROM bindings WHERE subject_id = ? AND effect = 'allow' LIMIT 1", (f"dev-{user}",)).fetchone()[0]
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', ?, ?, 'camera', ?, 'deny', ?, 'test', ?)", (new_id(), f"dev-{user}", role, camera_id, permission_revision(conn), now_iso()))


# ------------------------------------------------------------------------------------------------ the decision (pure)

BASE = self_heal.Facts(supported=True, writes_on=True, mass_outage=False, recorder_busy=False, recently_rebooted=False, attempts_24h=0,
                       episode_attempts=0, quiet=False, in_use=False, site_used_1h=0)
CFG = self_heal.defaults()


@pytest.mark.parametrize(("over", "expected"), [
    ({}, ("reboot", None)),
    ({"supported": False, "writes_on": False, "quiet": True}, ("hold", "not_supported")),
    ({"writes_on": False, "mass_outage": True}, ("hold", "writes_off")),
    ({"mass_outage": True, "recorder_busy": True}, ("hold", "mass_outage")),
    ({"recorder_busy": True, "recently_rebooted": True}, ("hold", "recorder_busy")),
    ({"recently_rebooted": True, "attempts_24h": 9}, ("hold", "recently_rebooted")),
    ({"attempts_24h": 2, "episode_attempts": 2, "quiet": True}, ("escalate", "attempts")),
    ({"attempts_24h": 2, "episode_attempts": 0}, ("escalate", "daily_cap")),
    ({"attempts_24h": 1, "quiet": True, "in_use": True}, ("hold", "quiet_hours")),
    ({"in_use": True, "site_used_1h": 99}, ("hold", "in_use")),
    ({"site_used_1h": 4}, ("hold", "site_cap")),
    ({"site_used_1h": 3, "attempts_24h": 1}, ("reboot", None)),
])
def test_decision_order(over, expected):
    assert self_heal.decide(dataclasses.replace(BASE, **over), CFG) == expected


@pytest.mark.parametrize(("start", "end", "hits", "misses"), [
    ("22:00", "07:00", ["22:00", "23:59", "00:00", "06:59"], ["07:00", "12:00", "21:59"]),
    ("09:00", "17:30", ["09:00", "12:00", "17:29"], ["08:59", "17:30", "23:00"]),
    ("08:00", "08:00", [], ["08:00", "00:00"]),
])
def test_quiet_hours_window(start, end, hits, misses):
    cfg = {**CFG, "quiet_enabled": True, "quiet_start": start, "quiet_end": end}
    t = lambda s: dt.time(int(s[:2]), int(s[3:]))  # noqa: E731
    assert all(self_heal.in_quiet(cfg, t(x)) for x in hits)
    assert not any(self_heal.in_quiet(cfg, t(x)) for x in misses)
    assert not self_heal.in_quiet({**cfg, "quiet_enabled": False}, t(hits[0] if hits else "00:00"))


# ------------------------------------------------------------------------------------------------ the engine

def test_off_by_default_sends_nothing(settings, app, fake, clock):
    c = app
    cams = _cams(c, 2)
    st = c.get(f"{API}/self-heal").json()
    assert st["values"]["enabled"] is False and st["values"]["offline_min"] == 10 and st["values"]["attempts_per_day"] == 2
    assert st["values"]["site_per_hour"] == 4 and st["values"]["verify_min"] == 10 and st["values"]["quiet_enabled"] is False
    assert st["recorders"] == [{"id": "nvr-1", "name": st["recorders"][0]["name"], "vendor": "hikvision", "supported": True, "writes_enabled": True}]
    for minutes in (0, 5, 5, 5, 5, 30):
        step(settings, clock, minutes, n=2, offline=(1, 2))
    assert fake.requests == [] and row(settings, cams[0]["id"]) is None and events(settings) == []
    assert c.get(f"{API}/cameras/{cams[0]['id']}/self-heal").json()["state"] == "none"


def test_threshold_restart_verify_recovered(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    cid = cams[0]["id"]
    enable(c)
    see(clock, n=4, offline=(1,))
    run(settings)
    r0 = row(settings, cid)
    assert r0["state"] == "offline" and r0["attempts"] == 0 and fake.requests == []
    step(settings, clock, 5, n=4, offline=(1,))
    assert fake.requests == [], "5 minutes < offline_min (10)"
    out = step(settings, clock, 5, n=4, offline=(1,))
    assert out["reboots"] == 1 and fake.requests == [("GET", camera_reboot.reboot_path(1))], "one request, the CAMERA-REBOOT-2407 shape"
    r1 = row(settings, cid)
    assert r1["state"] == "rebooting" and r1["attempts"] == 1 and r1["verify_after"] > r1["last_attempt_at"]
    assert events(settings, cid) == [("reboot", "sent", None, 1, None)]
    with _db(settings) as db:
        ch = db.execute("SELECT kind, status, camera_id, actor_id, permission FROM nvr_changes WHERE kind = 'camera_reboot'").fetchall()
    assert [tuple(x) for x in ch] == [("camera_reboot", "applied", cid, None, "nvr.camera.reboot")], "a change-log row, the system as the actor"
    nw = audits(settings, "nvr.write")
    assert len(nw) == 1 and nw[0]["details"]["self_heal"] is True and nw[0]["details"]["enabled_by"] == "joni" and nw[0]["actor_username"] is None
    assert [a["details"]["phase"] for a in audits(settings, "camera.self_heal")] == ["reboot"]
    # inside verify_min nothing more happens, even though the camera is still down
    step(settings, clock, 5, n=4, offline=(1,))
    assert len(fake.requests) == 1
    # it comes back: recovered, the state is dropped
    step(settings, clock, 1, n=4)
    assert row(settings, cid) is None
    assert events(settings, cid)[-1] == ("recovered", None, None, 1, None)
    assert notes(settings) == [], "no notification when the restart helped"
    assert c.get(f"{API}/self-heal").json()["summary"]["recovered_24h"] == 1


def test_attempts_cap_then_one_ticket_and_one_notification(settings, app, fake, clock):
    c = app
    assert c.patch(f"{API}/settings", json={"tickets.enabled": "true"}).status_code == 200
    cams = _cams(c, 4)
    cid = cams[1]["id"]
    enable(c, ticket_department_id=MAINT)
    to_first_restart(settings, clock, n=4, offline=(2,))
    assert fake.channels() == [2]
    step(settings, clock, 10, n=4, offline=(2,))
    assert fake.channels() == [2, 2], "attempt 2 after verify_min"
    assert ("not_recovered", None, None, 1, None) in events(settings, cid)
    out = step(settings, clock, 10, n=4, offline=(2,))
    assert out["escalated"] == 1 and fake.channels() == [2, 2], "attempts_per_day = 2: no third restart"
    r = row(settings, cid)
    assert r["state"] == "escalated" and r["ticket_id"]
    esc = events(settings, cid)[-1]
    assert esc[:4] == ("escalated", None, "attempts", 2) and esc[4] == "created"
    with _db(settings) as db:
        t = dict(db.execute("SELECT * FROM tickets WHERE id = ?", (r["ticket_id"],)).fetchone())
    assert t["origin"] == "rule" and t["dedupe_key"] == self_heal.own_key(cid) and t["department_id"] == MAINT and "מצלמה 2" in t["title"]
    assert "2 פעמים" in t["description"]
    n = notes(settings)
    assert len(n) == 1 and n[0]["subject_id"] == cid and n[0]["state"] != "resolved"
    assert "2 הפעלות מחדש" in json.loads(n[0]["params_json"])["detail"]
    # nothing more while it stays down - no restart, no second ticket, no second notification
    for _ in range(3):
        step(settings, clock, 30, n=4, offline=(2,))
    assert fake.channels() == [2, 2] and len(notes(settings)) == 1
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets WHERE origin = 'rule'").fetchone()[0] == 1
    # it comes back: the notification resolves, a note on the ticket
    step(settings, clock, 1, n=4)
    assert row(settings, cid) is None and notes(settings)[0]["state"] == "resolved"
    with _db(settings) as db:
        body = db.execute("SELECT body FROM ticket_events WHERE ticket_id = ? AND kind = 'note' ORDER BY id DESC LIMIT 1", (r["ticket_id"],)).fetchone()[0]
    assert "חזרה לענות" in body
    # down again the same day: the daily limit is used -> escalates at once, absorbed into the still open ticket (no restart)
    to_first_restart(settings, clock, n=4, offline=(2,))
    assert fake.channels() == [2, 2]
    last = events(settings, cid)[-1]
    assert last[:3] == ("escalated", None, "daily_cap") and last[4] == "absorbed"
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets WHERE origin = 'rule'").fetchone()[0] == 1


def test_no_ticket_when_the_tickets_module_is_off_or_no_department(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c, attempts_per_day=1)
    to_first_restart(settings, clock, n=4, offline=(1,))
    step(settings, clock, 10, n=4, offline=(1,))
    assert events(settings, cams[0]["id"])[-1][4] == "tickets_off", "owner rule: no ticket action while the tickets module is off"
    assert len(notes(settings)) == 1, "the notification still goes out"
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets").fetchone()[0] == 0
    assert c.patch(f"{API}/settings", json={"tickets.enabled": "true"}).status_code == 200
    to_first_restart(settings, clock, n=4, offline=(1, 3))
    step(settings, clock, 10, n=4, offline=(1, 3))
    assert events(settings, cams[2]["id"])[-1][4] == "no_department"
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["status"] == "warn" and hl["meta"]["no_department"] is True


def test_absorbed_into_an_open_camera_offline_rule_ticket(settings, app, fake, clock):
    from smplwise.services.tickets import create as tcreate, rule_engine

    c = app
    assert c.patch(f"{API}/settings", json={"tickets.enabled": "true"}).status_code == 200
    cams = _cams(c, 4)
    cid = cams[0]["id"]
    rev = c.get(f"{API}/tickets/rules").json()["revision"]
    rule = {"name": "מצלמה לא זמינה", "enabled": True, "source": "camera.offline", "subject_id": "", "hold_min": 60, "department_id": MAINT,
            "priority_id": None, "category_id": None, "title": "{alert}", "description": "{details}", "on_clear": "comment", "daily_limit": None}
    doc = c.put(f"{API}/tickets/rules", json={"revision": rev, "enabled": True, "daily_limit_default": 20, "rules": [rule]})
    assert doc.status_code == 200, doc.text
    rule_id = doc.json()["rules"][0]["id"]
    key = rule_engine.stable_key(rule_id, f"camera.offline:camera:{cid}")
    with Database(settings.db_path).connection() as conn:
        res = tcreate.create_by_rule(conn, tcreate.TicketSpec(department_id=MAINT, title="מצלמה 1 לא זמינה", origin="rule", rule_ref=f"rule:{rule_id}",
                                                              dedupe_key=key), source_note="מקור", absorb_note="שוב")
    enable(c, ticket_department_id=MAINT, attempts_per_day=1)
    to_first_restart(settings, clock, n=4, offline=(1,))
    step(settings, clock, 10, n=4, offline=(1,))
    last = events(settings, cid)[-1]
    assert last[0] == "escalated" and last[4] == "absorbed"
    assert row(settings, cid)["ticket_id"] == res.ticket_id
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets").fetchone()[0] == 1, "no second ticket for the same camera"


def test_rule_triggers_exclude_the_self_heal_source():
    from smplwise.services.tickets import rules_doc

    assert "camera.self_heal" not in rules_doc.allowed_sources() and "camera.offline" in rules_doc.allowed_sources()


def test_site_cap_per_hour(settings, app, fake, clock):
    c = app
    _cams(c, 8)
    enable(c, site_per_hour=1)
    to_first_restart(settings, clock, n=8, offline=(1, 2))  # 2 of 8: not a mass outage
    assert len(fake.requests) == 1
    held = [e for e in events(settings) if e[0] == "held"]
    assert held == [("held", None, "site_cap", 0, None)]
    step(settings, clock, 30, n=8, offline=(1, 2))
    assert len(fake.requests) == 1, "still inside the hour"
    step(settings, clock, 31, n=8, offline=(1, 2))
    assert len(fake.requests) == 2, "the hour passed: the held camera is restarted (or the first one again)"


def test_quiet_hours_hold_then_restart_after(settings, app, fake, clock):
    c = app
    _cams(c, 4)
    clock.to_local(21, 50)
    enable(c, quiet_enabled=True, quiet_start="22:00", quiet_end="06:00")
    see(clock, n=4, offline=(1,))
    run(settings)
    for _ in range(3):
        step(settings, clock, 5, n=4, offline=(1,))  # 22:05 - due inside the quiet hours
    assert fake.requests == []
    assert ("held", None, "quiet_hours", 0, None) in events(settings)
    while True:
        step(settings, clock, 5, n=4, offline=(1,))
        local = clock.now.astimezone(ZoneInfo("Asia/Jerusalem"))
        if local.hour >= 22 or local.hour < 6:
            assert fake.requests == [], f"nothing inside the quiet hours ({local:%H:%M})"
        else:
            break
    assert len(fake.requests) == 1, "restarted at the first pass after the quiet hours"


def test_recorder_offline_or_stale_reading_is_not_judged(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c)
    for _ in range(6):
        step(settings, clock, 5, n=4, reachable=False)
    assert fake.requests == [] and row(settings, cams[0]["id"]) is None, "a recorder that is down is a different fault"
    # seen offline, then the recorder itself goes down past the threshold: held, nothing sent
    see(clock, n=4, offline=(1,))
    run(settings)
    step(settings, clock, 5, n=4, offline=(1,))
    step(settings, clock, 5, n=4, reachable=False)
    assert fake.requests == [] and row(settings, cams[0]["id"])["hold_reason"] == "recorder_offline"
    # a stale reading (no new read for longer than 3 intervals) says nothing either
    clock.advance(20)
    run(settings)
    assert fake.requests == []
    # the recorder answers again after a gap: the offline clock restarts (unobserved time never counts)
    see(clock, n=4, offline=(1,))
    run(settings)
    assert fake.requests == [] and row(settings, cams[0]["id"])["offline_since"] == self_heal._iso(clock.now)
    # a recorder an administrator disabled is never judged
    set_disabled("nvr-1", True)
    try:
        for _ in range(4):
            step(settings, clock, 5, n=4, offline=(1,))
        assert fake.requests == []
    finally:
        set_disabled("nvr-1", False)


def test_writes_switch_off_holds(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c)
    set_writes_override("nvr-1", False)
    to_first_restart(settings, clock, n=4, offline=(1,))
    assert fake.requests == [] and row(settings, cams[0]["id"])["hold_reason"] == "writes_off"
    assert c.get(f"{API}/self-heal").json()["recorders"][0]["writes_enabled"] is False
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["status"] == "warn" and hl["meta"]["can_restart"] is False
    set_writes_override("nvr-1", True)
    step(settings, clock, 1, n=4, offline=(1,))
    assert len(fake.requests) == 1


def test_provision_is_not_supported(settings, app, fake, clock, monkeypatch):
    from smplwise.services import bulk_reboot

    c = app
    cams = _cams(c, 4)
    enable(c)
    monkeypatch.setattr(bulk_reboot, "vendor_of", lambda _s: "provision_isr")  # Provision-ISR: no per-camera restart in its API
    st = c.get(f"{API}/self-heal").json()
    assert st["recorders"][0]["supported"] is False and st["recorders"][0]["vendor"] == "provision_isr"
    assert all(x["supported"] is False for x in st["cameras"])
    to_first_restart(settings, clock, n=4, offline=(1,))
    assert fake.requests == [] and row(settings, cams[0]["id"])["hold_reason"] == "not_supported"
    assert c.get(f"{API}/cameras/{cams[0]['id']}/self-heal").json()["supported"] is False
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["status"] == "warn" and hl["meta"]["can_restart"] is False

def test_mass_outage_holds_the_recorder(settings, app, fake, clock):
    c = app
    _cams(c, 4)
    enable(c)
    to_first_restart(settings, clock, n=4, offline=(1, 2, 3))
    assert fake.requests == [], "3 of 4 down at once: a switch / power fault, not four cameras"
    assert {e[2] for e in events(settings) if e[0] == "held"} == {"mass_outage"}


def test_playback_and_export_hold(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c)
    playback.REGISTRY.sessions["sh-test"] = SimpleNamespace(camera_id=cams[0]["id"], state="streaming")
    try:
        to_first_restart(settings, clock, n=4, offline=(1,))
        assert fake.requests == [] and row(settings, cams[0]["id"])["hold_reason"] == "in_use"
    finally:
        playback.REGISTRY.sessions.pop("sh-test", None)
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO export_jobs(id, owner_user_id, camera_id, requested_from, requested_to, state, payload_json, created_at, updated_at) "
                     "VALUES (?, 'u', ?, ?, ?, 'running', '{}', ?, ?)", (new_id(), cams[0]["id"], now_iso(), now_iso(), now_iso(), now_iso()))
    step(settings, clock, 1, n=4, offline=(1,))
    assert fake.requests == []
    with Database(settings.db_path).connection() as conn:
        conn.execute("UPDATE export_jobs SET state = 'done'")
    step(settings, clock, 1, n=4, offline=(1,))
    assert len(fake.requests) == 1


def test_a_hand_restart_holds_the_engine(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c, offline_min=5)
    see(clock, n=4, offline=(1,))
    run(settings)
    assert c.post(f"{API}/cameras/{cams[0]['id']}/reboot", json={"confirm": True}).status_code == 201
    step(settings, clock, 5, n=4, offline=(1,))  # due, but inside the 10-minute window of the person's restart
    assert len(fake.requests) == 1, "only the person's restart"
    assert row(settings, cams[0]["id"])["hold_reason"] == "recently_rebooted"
    step(settings, clock, 5, n=4, offline=(1,))  # the window ended (it is counted from the person's command)
    assert len(fake.requests) == 2


def test_refused_escalates_at_once_and_not_sent_counts_nothing(settings, app, fake, clock):
    c = app
    cams = _cams(c, 6)
    enable(c)
    fake.answers[1] = (400, REFUSED)
    fake.answers[2] = httpx.ConnectError("no route")
    to_first_restart(settings, clock, n=6, offline=(1, 2))
    r1, r2 = row(settings, cams[0]["id"]), row(settings, cams[1]["id"])
    assert r1["state"] == "escalated" and events(settings, cams[0]["id"])[-1][:3] == ("escalated", None, "refused")
    assert r2["state"] == "offline" and r2["attempts"] == 0 and r2["hold_reason"] == "recorder_offline"
    assert ("reboot", "not_sent", "recorder_unreachable", 1, None) in events(settings, cams[1]["id"])
    with _db(settings) as db:
        st = dict(db.execute("SELECT camera_id, status FROM nvr_changes WHERE kind = 'camera_reboot'").fetchall())
    assert st == {cams[0]["id"]: "failed", cams[1]["id"]: "failed"}
    assert self_heal.count_attempts(sqlite3.connect(settings.db_path), clock.now - dt.timedelta(days=1), cams[1]["id"]) == 0


def test_unknown_outcome_counts_and_holds_the_cooldown(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c)
    fake.answers[1] = httpx.ReadTimeout("slow")
    to_first_restart(settings, clock, n=4, offline=(1,))
    assert events(settings, cams[0]["id"])[-1][:2] == ("reboot", "timeout")
    assert row(settings, cams[0]["id"])["state"] == "rebooting"
    with _db(settings) as db:
        assert db.execute("SELECT status FROM nvr_changes").fetchone()[0] == "unknown"


def test_opt_out_and_turning_off_forget_the_state(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c)
    r = c.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": True})
    assert r.status_code == 200 and r.json()["excluded"] is True
    to_first_restart(settings, clock, n=4, offline=(1, 2))
    assert fake.channels() == [2] and row(settings, cams[0]["id"]) is None
    assert audits(settings, "self_heal.camera")[-1]["details"] == {"excluded": True, "previous": False}
    r = c.put(f"{API}/self-heal", json={"enabled": False})
    assert r.status_code == 200 and r.json()["values"]["enabled"] is False
    assert row(settings, cams[1]["id"]) is None, "turned off: the live state is forgotten (the history stays)"
    assert events(settings), "the history stays"
    step(settings, clock, 30, n=4, offline=(1, 2))
    assert fake.channels() == [2]


def test_state_survives_a_process_restart(settings, fake, clock):
    with TestClient(create_app(settings)) as c:
        cams = _cams(c, 4)
        enable(c)
        to_first_restart(settings, clock, n=4, offline=(1,))
    assert row(settings, cams[0]["id"])["state"] == "rebooting"
    recorder_health.reset()
    self_heal._reset()
    with TestClient(create_app(settings)):
        step(settings, clock, 11, n=4, offline=(1,))
        assert len(fake.requests) == 2 and row(settings, cams[0]["id"])["attempts"] == 2, "the attempt was found and verified after the restart"
        # a history row left `sending` by a process that stopped mid-call becomes unknown
        with Database(settings.db_path).connection() as conn:
            conn.execute("UPDATE self_heal_events SET result = 'sending' WHERE kind = 'reboot'")
        clock.advance(6)
        run(settings)
        assert {e[1] for e in events(settings) if e[0] == "reboot"} == {"unknown"}


def test_one_pass_at_a_time(settings, app, fake, clock):
    c = app
    _cams(c, 4)
    enable(c)
    to_first_restart(settings, clock, n=4, offline=())
    assert self_heal._RUN.acquire(blocking=False)
    try:
        assert run(settings)["busy"] == 1
    finally:
        self_heal._RUN.release()
    # two passes racing: the device sees one restart
    for _ in range(2):
        clock.advance(5)
        see(clock, n=4, offline=(3,))
        run(settings)
    clock.advance(5)
    see(clock, n=4, offline=(3,))
    fake.gate = threading.Event()
    results: list[dict] = []
    threads = [threading.Thread(target=lambda: results.append(run(settings))) for _ in range(2)]
    for t in threads:
        t.start()
    threading.Event().wait(0.3)
    fake.gate.set()
    for t in threads:
        t.join(10)
    assert fake.channels() == [3] and sorted(r["busy"] for r in results) == [0, 1]


# ------------------------------------------------------------------------------------------------ the API

def test_settings_api_confirm_validation_and_audit(settings, app):
    c = app
    cams = _cams(c, 2)
    r = c.put(f"{API}/self-heal", json={"enabled": True})
    assert r.status_code == 422 and r.json()["code"] == "confirm_required"
    assert audits(settings, "self_heal.settings")[-1]["decision"] == "denied"
    for bad in ({"enabled": "yes", "confirm": True}, {"offline_min": 4}, {"attempts_per_day": 6}, {"site_per_hour": 0}, {"verify_min": 61},
                {"quiet_start": "25:00"}, {"unknown": 1}, {"excluded": ["no-such-camera"]}, {"ticket_department_id": "no-such"},
                {"quiet_enabled": True, "quiet_start": "08:00", "quiet_end": "08:00"}):
        assert c.put(f"{API}/self-heal", json=bad).status_code == 422, bad
    st = c.get(f"{API}/self-heal").json()
    assert st["values"]["enabled"] is False and st["values"]["offline_min"] == 10, "nothing changed"
    st = enable(c, offline_min=15, quiet_enabled=True, quiet_start="23:00", quiet_end="05:30", excluded=[cams[1]["id"]])
    v = st["values"]
    assert (v["enabled"], v["offline_min"], v["quiet_enabled"], v["quiet_start"], v["quiet_end"], v["excluded"]) == (True, 15, True, "23:00", "05:30", [cams[1]["id"]])
    assert st["enabled_by"] == "joni" and st["enabled_at"] and st["can_edit"] is True
    a = audits(settings, "self_heal.settings")[-1]
    assert a["decision"] == "allowed" and a["details"]["enabled"] is True and "offline_min" in a["details"]["changed"]
    # a partial update keeps the rest; turning off needs no confirmation
    st = c.put(f"{API}/self-heal", json={"attempts_per_day": 3}).json()
    assert st["values"]["offline_min"] == 15 and st["values"]["attempts_per_day"] == 3 and st["values"]["enabled"] is True
    assert c.put(f"{API}/self-heal", json={"enabled": False}).json()["values"]["enabled"] is False


def test_permissions_and_denials(settings, app):
    c = app
    cams = _cams(c, 2)
    bind(c, settings, "vera", "viewer", "installation", "*")
    viewer = as_user("vera")
    assert c.get(f"{API}/self-heal", headers=viewer).status_code == 403
    assert c.get(f"{API}/self-heal/history", headers=viewer).status_code == 403
    assert c.get(f"{API}/cameras/{cams[0]['id']}/self-heal", headers=viewer).status_code == 403
    assert c.put(f"{API}/self-heal", json={"enabled": False}, headers=viewer).status_code == 403
    assert c.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": True}, headers=viewer).status_code == 403
    # a recorder-configuration reader without the restart permission reads, may not change
    reader = _role(c, settings, "rita", ["nvr.config.osd"])
    st = c.get(f"{API}/self-heal", headers=reader)
    assert st.status_code == 200 and st.json()["can_edit"] is False and st.json()["tickets"]["departments"] == []
    assert c.put(f"{API}/self-heal", json={"enabled": True, "confirm": True}, headers=reader).status_code == 403
    assert c.get(f"{API}/cameras/{cams[0]['id']}/self-heal", headers=reader).json()["can_edit"] is False
    assert c.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": True}, headers=reader).status_code == 403
    # the restart permission alone (no system.configure) may not turn the system loose either
    rebooter = _role(c, settings, "ron", ["nvr.camera.reboot"])
    assert c.put(f"{API}/self-heal", json={"enabled": True, "confirm": True}, headers=rebooter).status_code == 403
    denied = [a for a in audits(settings, "system.configure") if a["decision"] == "denied"]
    assert len(denied) >= 2, "each refusal is audited"
    assert c.get(f"{API}/self-heal").json()["values"]["enabled"] is False
    # the camera opt-out needs the restart permission on THAT camera
    bind(c, settings, "sami", "system_admin", "installation", "*")
    _deny_camera(settings, "sami", cams[1]["id"])
    scoped = as_user("sami")
    assert c.put(f"{API}/cameras/{cams[1]['id']}/self-heal", json={"excluded": True}, headers=scoped).status_code == 403
    assert c.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": True}, headers=scoped).status_code == 200
    assert c.get(f"{API}/self-heal").json()["values"]["excluded"] == [cams[0]["id"]]
    assert c.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": "yes"}).status_code == 422
    assert c.get(f"{API}/cameras/no-such/self-heal").status_code in (403, 404)


def test_history_paging_and_scope(settings, app, fake, clock):
    c = app
    cams = _cams(c, 8)
    enable(c, attempts_per_day=1)
    to_first_restart(settings, clock, n=8, offline=(1, 2))
    step(settings, clock, 10, n=8, offline=(1, 2))
    h = c.get(f"{API}/self-heal/history", params={"limit": 3}).json()
    assert len(h["items"]) == 3 and h["next_before"]
    rest = c.get(f"{API}/self-heal/history", params={"limit": 100, "before": h["next_before"]}).json()
    allrows = h["items"] + rest["items"]
    assert len({x["id"] for x in allrows}) == len(allrows) == len(events(settings)) and rest["next_before"] is None
    assert allrows[0]["at"] >= allrows[-1]["at"], "newest first"
    assert {x["camera_name"] for x in allrows} == {"מצלמה 1", "מצלמה 2"}
    one = c.get(f"{API}/self-heal/history", params={"camera_id": cams[0]["id"]}).json()["items"]
    assert one and {x["camera_id"] for x in one} == {cams[0]["id"]}
    # a reader who may not see camera 1 sees the other cameras' lines only
    h2 = _role(c, settings, "nina", ["nvr.config.osd"])
    _deny_camera(settings, "nina", cams[0]["id"])
    seen = c.get(f"{API}/self-heal/history", headers=h2).json()["items"]
    assert seen and cams[0]["id"] not in {x["camera_id"] for x in seen}
    assert c.get(f"{API}/self-heal/history", params={"camera_id": cams[0]["id"]}, headers=h2).status_code == 403
    assert c.get(f"{API}/self-heal/history", params={"limit": 101}).status_code == 422


def test_health_line(settings, app, fake, clock):
    c = app
    _cams(c, 4)
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["status"] == "off" and hl["meta"]["enabled"] is False
    enable(c)
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["status"] == "ok" and hl["meta"]["attempts_24h"] == 0
    to_first_restart(settings, clock, n=4, offline=(1,))
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["meta"]["attempts_24h"] == 1 and hl["meta"]["rebooting"] == 1
