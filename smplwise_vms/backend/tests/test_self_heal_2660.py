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
their audited refusals, camera scope, history paging and scope); the health line. The re-review (round 2): the reading-gap rule for
every camera, the first pass after a process start, cameras already down at turn-on (`seeded`), the 30-minute mass hand-over and its
end, the 24-hour return of a handed-over camera and the quiet reopen of its notification, readings between two passes, readings from
the future, the clock check before housekeeping and in the claim, and the audit of held passes."""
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
        self.hook = None  # called with the channel while its restart request is "on the wire" (the world changes meanwhile)

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        with self.lock:
            self.requests.append((request.method, path))
        if not path.endswith("/reboot"):
            return httpx.Response(404)
        if self.gate is not None:
            assert self.gate.wait(10)
        if self.hook is not None:
            self.hook(int(path.split("/")[-2]))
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
    """The engine's two clocks: the wall clock starts a minute after the real one (the change-log rows carry the real time); the
    monotonic one moves with it, except in `jump` (a wall-clock jump)."""

    def __init__(self) -> None:
        self.now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0) + dt.timedelta(minutes=1)
        self.mono = 10_000.0

    def advance(self, minutes: float) -> None:
        self.now += dt.timedelta(minutes=minutes)
        self.mono += minutes * 60

    def jump(self, minutes: float) -> None:
        """The wall clock alone moves (NTP, a manual change); the monotonic clock does not."""
        self.now += dt.timedelta(minutes=minutes)

    def to_local(self, hour: int, minute: int = 0, zone: str = "Asia/Jerusalem") -> None:
        """Move forward to the next local HH:MM (at least a minute ahead)."""
        local = (self.now + dt.timedelta(minutes=1)).astimezone(ZoneInfo(zone))
        target = local.replace(hour=hour, minute=minute, second=0)
        if target <= local:
            target += dt.timedelta(days=1)
        self.advance((target.astimezone(dt.timezone.utc) - self.now).total_seconds() / 60)


@pytest.fixture()
def fake(monkeypatch) -> FakeNvr:
    f = FakeNvr()
    monkeypatch.setattr(camera_reboot, "_client", f.client)
    return f


@pytest.fixture()
def clock(monkeypatch) -> Clock:
    c = Clock()
    monkeypatch.setattr(self_heal, "utcnow", lambda: c.now)
    monkeypatch.setattr(self_heal, "monotime", lambda: c.mono)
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


def see(clock: Clock, *, n: int, offline: tuple[int, ...] = (), reachable: bool = True, recorder: str = "nvr-1", unstated: tuple[int, ...] = ()) -> None:
    """One read of the recorder health poller at the engine's time: channels 1..n, the `offline` ones not connected, the `unstated` ones
    not connected by the parser's default only (the device said nothing - a missing `<online>`)."""
    st = recorder_health.state_of(recorder)
    reading = HealthReading(channels=tuple(ChannelReading(ch, ch not in offline and ch not in unstated, "recording", stated=ch not in unstated)
                                           for ch in range(1, n + 1))) if reachable else None
    recorder_health.record(st, reachable=reachable, error=None if reachable else "source_unavailable", latency_ms=5 if reachable else None,
                           reading=reading, now_ts=clock.now.timestamp())


def run(settings) -> dict[str, int]:
    return self_heal.tick(Database(settings.db_path), settings)


def step(settings, clock: Clock, minutes: float, *, n: int, offline: tuple[int, ...] = (), reachable: bool = True) -> dict[str, int]:
    clock.advance(minutes)
    see(clock, n=n, offline=offline, reachable=reachable)
    return run(settings)


def walk(settings, clock: Clock, minutes: float, *, n: int, offline: tuple[int, ...] = (), every: float = 5.0) -> dict[str, int]:
    """`minutes` of readings no further apart than `every`, one pass after each (the poller reads every minute; readings further apart
    than GAP_S are a gap and restart the offline clock of every camera); the counts summed."""
    total: dict[str, int] = {}
    left = minutes
    while left > 1e-9:
        m = min(every, left)
        for k, v in step(settings, clock, m, n=n, offline=offline).items():
            total[k] = total.get(k, 0) + v
        left -= m
    return total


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
    """Three readings show the camera offline, at 0, 5 and 10 minutes: the third pass restarts (3 readings spanning offline_min 10)."""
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
    assert [a["details"]["phase"] for a in nw] == ["sending", "settled"], "one audit row before the request, one with its outcome"
    assert all(a["details"]["self_heal"] is True and a["details"]["enabled_by"] == "joni" and a["actor_username"] is None for a in nw)
    assert nw[1]["details"]["result"] == "sent" and nw[0]["details"]["change_id"] == nw[1]["details"]["change_id"]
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
    walk(settings, clock, 10, n=4, offline=(2,))
    assert fake.channels() == [2, 2], "attempt 2 after verify_min"
    assert ("not_recovered", None, None, 1, None) in events(settings, cid)
    out = walk(settings, clock, 10, n=4, offline=(2,))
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
    walk(settings, clock, 90, n=4, offline=(2,))
    assert fake.channels() == [2, 2] and len(notes(settings)) == 1
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets WHERE origin = 'rule'").fetchone()[0] == 1
    # it comes back: the notification resolves, a note on the ticket
    step(settings, clock, 1, n=4)
    assert row(settings, cid) is None and notes(settings)[0]["state"] == "resolved"
    with _db(settings) as db:
        body = db.execute("SELECT body FROM ticket_events WHERE ticket_id = ? AND kind = 'note' ORDER BY id DESC LIMIT 1", (r["ticket_id"],)).fetchone()[0]
    assert "חזרה לענות" in body
    # down again the same day: the daily limit is used -> handed over at once, but it was already handed over in the last 24 hours:
    # a `repeat` line - no restart, no ticket action, and the SAME notification is open again (re-review M2: no second one)
    to_first_restart(settings, clock, n=4, offline=(2,))
    assert fake.channels() == [2, 2]
    last = events(settings, cid)[-1]
    assert last[:3] == ("escalated", None, "daily_cap") and last[4] == "repeat"
    assert row(settings, cid)["state"] == "escalated" and row(settings, cid)["hold_reason"] == "escalated_recently"
    assert len(notes(settings)) == 1 and notes(settings)[0]["state"] == "open"
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets WHERE origin = 'rule'").fetchone()[0] == 1


def test_no_ticket_when_the_tickets_module_is_off_or_no_department(settings, app, fake, clock):
    c = app
    cams = _cams(c, 4)
    enable(c, attempts_per_day=1)
    to_first_restart(settings, clock, n=4, offline=(1,))
    walk(settings, clock, 10, n=4, offline=(1,))
    assert events(settings, cams[0]["id"])[-1][4] == "tickets_off", "owner rule: no ticket action while the tickets module is off"
    assert len(notes(settings)) == 1, "the notification still goes out"
    with _db(settings) as db:
        assert db.execute("SELECT COUNT(*) FROM tickets").fetchone()[0] == 0
    assert c.patch(f"{API}/settings", json={"tickets.enabled": "true"}).status_code == 200
    to_first_restart(settings, clock, n=4, offline=(1, 3))
    walk(settings, clock, 10, n=4, offline=(1, 3))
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
    walk(settings, clock, 10, n=4, offline=(1,))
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
    walk(settings, clock, 30, n=8, offline=(1, 2))
    assert len(fake.requests) == 1, "still inside the hour"
    walk(settings, clock, 31, n=8, offline=(1, 2))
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
    step(settings, clock, 2.5, n=4, offline=(1,))
    step(settings, clock, 2.5, n=4, offline=(1,))  # 3 readings over 5 minutes: due, but inside the 10-minute window of the person's restart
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
    assert r2["state"] == "offline" and r2["attempts"] == 0 and r2["hold_reason"] == "send_backoff"
    assert ("reboot", "not_sent", "recorder_unreachable", 1, None) in events(settings, cams[1]["id"])
    with _db(settings) as db:
        st = dict(db.execute("SELECT camera_id, status FROM nvr_changes WHERE kind = 'camera_reboot'").fetchall())
    assert st == {cams[0]["id"]: "failed", cams[1]["id"]: "failed"}
    assert self_heal.count_attempts(sqlite3.connect(settings.db_path), self_heal.clock_now(), self_heal.DAY_S, cams[1]["id"]) == 0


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
        step(settings, clock, 5, n=4, offline=(1,))
        r = row(settings, cams[0]["id"])
        assert len(fake.requests) == 1 and r["state"] == "rebooting" and r["hold_reason"] == "no_reading", "the first pass after a start judges nothing stored"
        walk(settings, clock, 10, n=4, offline=(1,))
        assert len(fake.requests) == 1 and ("not_recovered", None, None, 1, None) in events(settings), "the attempt was found and verified"
        step(settings, clock, 5, n=4, offline=(1,))
        assert len(fake.requests) == 2 and row(settings, cams[0]["id"])["attempts"] == 2, "attempt 2 on three fresh readings after the start"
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
                {"quiet_start": "25:00"}, {"unknown": 1}, {"exclude_add": ["no-such-camera"]}, {"ticket_department_id": "no-such"},
                {"excluded": [cams[0]["id"]]}, {"exclude_add": [cams[0]["id"]], "exclude_remove": [cams[0]["id"]]},
                {"quiet_enabled": True, "quiet_start": "08:00", "quiet_end": "08:00"}):
        assert c.put(f"{API}/self-heal", json=bad).status_code == 422, bad
    st = c.get(f"{API}/self-heal").json()
    assert st["values"]["enabled"] is False and st["values"]["offline_min"] == 10, "nothing changed"
    st = enable(c, offline_min=15, quiet_enabled=True, quiet_start="23:00", quiet_end="05:30", exclude_add=[cams[1]["id"]])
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
    enable(c)
    assert c.get(f"{API}/self-heal").json()["enabled_by"] == "joni"
    st = c.get(f"{API}/self-heal", headers=reader)
    assert st.status_code == 200 and st.json()["can_edit"] is False and st.json()["tickets"]["departments"] == []
    assert st.json()["enabled_by"] is None, "who turned it on: only for a caller with system.configure"
    assert c.put(f"{API}/self-heal", json={"enabled": False}).status_code == 200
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
    assert "self_heal" not in {x["id"] for x in c.get(f"{API}/health/report").json()["checks"]}, "off (the default) has nothing to say"
    enable(c)
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["status"] == "ok" and hl["meta"]["attempts_24h"] == 0
    to_first_restart(settings, clock, n=4, offline=(1,))
    hl = next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")
    assert hl["meta"]["attempts_24h"] == 1 and hl["meta"]["rebooting"] == 1


# ------------------------------------------------------------------------------------------------ review 2026-12-13: one regression per finding


def _interval(settings, seconds: int) -> None:
    with Database(settings.db_path).connection() as conn:
        recorder_health.save_thresholds(conn, {"interval_s": seconds})


def _health(c: TestClient) -> dict:
    return next(x for x in c.get(f"{API}/health/report").json()["checks"] if x["id"] == "self_heal")


def test_review_1_one_reading_never_restarts_however_long_the_poller_interval(settings, app, fake, clock):
    """Finding 1 (proof P1): evidence is counted by the READING's own time - one reading seen by eleven passes is one reading."""
    cams = _cams(app, 6)
    _interval(settings, 300)
    enable(app)
    see(clock, n=6, offline=(1,))  # ONE reading (a flap, or the recorder had just restarted)
    run(settings)
    for _ in range(11):  # the engine passes every minute; the poller has not read again
        clock.advance(1)
        run(settings)
    assert fake.requests == [] and row(settings, cams[0]["id"])["readings"] == 1
    # the poller reads again after more than two of its intervals: a gap - the offline clock starts again from that reading
    clock.advance(5)
    see(clock, n=6, offline=(1,))
    run(settings)
    r = row(settings, cams[0]["id"])
    assert r["readings"] == 1 and r["offline_since"] == self_heal._iso(clock.now) and fake.requests == []
    for minutes in (5, 5):  # every 5 minutes: the third reading, 10 minutes after the first, restarts it
        clock.advance(minutes)
        see(clock, n=6, offline=(1,))
        run(settings)
    assert fake.channels() == [1] and row(settings, cams[0]["id"])["readings"] == 3


def test_review_1_the_newest_reading_must_be_recent(settings, app, fake, clock):
    """Decision 1: the newest reading is at most 120 s old when the restart is decided - a fixed bound, not scaled by the interval."""
    _cams(app, 4)
    _interval(settings, 300)
    enable(app)
    see(clock, n=4, offline=(1,))
    run(settings)
    step(settings, clock, 5, n=4, offline=(1,))
    clock.advance(5)
    see(clock, n=4, offline=(1,))  # the third reading ...
    clock.advance(3)
    run(settings)  # ... judged 3 minutes later: too old to act on
    assert fake.requests == []
    clock.advance(2)
    see(clock, n=4, offline=(1,))
    run(settings)  # a fresh one
    assert fake.channels() == [1]


def test_review_1_a_slow_poller_waits_for_three_readings_and_says_so(settings, app, fake, clock):
    """Decision 1: when three readings do not fit inside offline_min, the camera waits for them and the health line says so."""
    cams = _cams(app, 4)
    _interval(settings, 600)
    enable(app)
    see(clock, n=4, offline=(1,))
    run(settings)
    step(settings, clock, 10, n=4, offline=(1,))  # 10 minutes passed, but 2 readings only
    assert fake.requests == [] and row(settings, cams[0]["id"])["hold_reason"] == "few_readings"
    hl = _health(app)
    assert hl["meta"]["slow_readings"] is True and "600" in hl["detail"] and "20" in hl["detail"]
    step(settings, clock, 10, n=4, offline=(1,))
    assert fake.channels() == [1]
    _interval(settings, 60)
    assert _health(app)["meta"]["slow_readings"] is False


def test_review_2_the_claim_looks_at_the_camera_again(settings, app, fake, clock):
    """Finding 2, scenario A: camera 2 answers while camera 1's restart is on the wire - camera 2 is not restarted."""
    _cams(app, 8)
    enable(app)
    fake.hook = lambda ch: see(clock, n=8, offline=(1,)) if ch == 1 else None
    to_first_restart(settings, clock, n=8, offline=(1, 2))
    assert fake.channels() == [1]


def test_review_2_the_claim_recomputes_the_mass_outage(settings, app, fake, clock):
    """Finding 2, scenario B: while camera 1's restart is on the wire, 5 of 8 cameras drop - camera 2 is held as a mass outage."""
    cams = _cams(app, 8)
    enable(app)
    fake.hook = lambda ch: see(clock, n=8, offline=(1, 2, 3, 4, 5)) if ch == 1 else None
    to_first_restart(settings, clock, n=8, offline=(1, 2))
    assert fake.channels() == [1] and row(settings, cams[1]["id"])["hold_reason"] == "mass_outage"


def test_review_3_a_partial_switch_outage_is_one_event(settings, app, fake, clock):
    """Finding 3 (proof P5): 6 of 16 cameras dropping in the same minute are not restarted one by one."""
    cams = _cams(app, 16)
    enable(app)
    see(clock, n=16)
    run(settings)  # the first pass: all up (cameras already down here would be `seeded` - test_rereview_m1_...)
    clock.advance(1)
    down = (1, 2, 3, 4, 5, 6)
    to_first_restart(settings, clock, n=16, offline=down)
    walk(settings, clock, 25, n=16, offline=down)  # inside the 30 minutes before a mass outage is handed over
    assert fake.requests == [] and {row(settings, cams[i - 1]["id"])["hold_reason"] for i in down} == {"mass_outage"}


def test_review_3_every_camera_of_a_small_recorder_down_is_a_mass_outage(settings, app, fake, clock):
    _cams(app, 2)
    enable(app)
    to_first_restart(settings, clock, n=2, offline=(1, 2))
    step(settings, clock, 10, n=2, offline=(1, 2))
    assert fake.requests == [], "both cameras of a 2-camera recorder: power, not two cameras"


def _iso_min(minutes: float) -> str:
    return self_heal._iso(dt.datetime(2026, 12, 13, 10, 0, tzinfo=dt.timezone.utc) + dt.timedelta(minutes=minutes))


def test_review_3_the_mass_rules():
    """Decision 3: correlation across recorders, every camera of a recorder, and cameras already handed over left out of the counts."""
    def cams(rec: str, n: int) -> list[dict]:
        return [{"id": f"{rec}{i}", "recorder_id": rec} for i in range(1, n + 1)]

    def rows(spec: dict[str, tuple[str, float]]) -> dict[str, dict]:
        return {cid: {"state": state, "dropped_at": _iso_min(m)} for cid, (state, m) in spec.items()}

    site = cams("a", 6) + cams("b", 6) + cams("c", 6)
    obs = {c["id"]: ("online", 0.0) for c in site}
    one_each = {"a1": ("offline", 0), "b1": ("offline", 1), "c1": ("offline", 2.5)}
    for cid in one_each:
        obs[cid] = ("offline", 0.0)
    assert self_heal.mass_outage(site, obs, rows(one_each), set()) == {"a1", "b1", "c1"}, "one switch, three recorders: one event"
    apart = {"a1": ("offline", 0), "b1": ("offline", 10), "c1": ("offline", 20)}
    assert self_heal.mass_outage(site, obs, rows(apart), set()) == set(), "three separate faults"
    assert self_heal.mass_outage(site, obs, rows(one_each), {"c1"}) == set(), "an opted-out camera is not counted"
    # 3 long-dead channels (handed over) on a 6-camera recorder do not make a new single fault a mass outage
    six = cams("r", 6)
    obs6 = {c["id"]: ("online", 0.0) for c in six}
    for cid in ("r1", "r2", "r3", "r4"):
        obs6[cid] = ("offline", 0.0)
    dead = {"r1": ("escalated", 0), "r2": ("escalated", 0), "r3": ("escalated", 0), "r4": ("offline", 600)}
    assert self_heal.mass_outage(six, obs6, rows(dead), set()) == set()
    alive = {**dead, "r1": ("offline", 0), "r2": ("offline", 0), "r3": ("offline", 0)}
    assert self_heal.mass_outage(six, obs6, rows(alive), set()) == {"r1", "r2", "r3", "r4"}, "4 of 6: the share rule"
    two = cams("s", 2)
    assert self_heal.mass_outage(two, {"s1": ("offline", 0.0), "s2": ("offline", 0.0)},
                                 rows({"s1": ("offline", 0), "s2": ("offline", 300)}), set()) == {"s1", "s2"}


def test_review_4_a_command_that_never_left_backs_the_recorder_off(settings, app, fake, clock):
    """Finding 4 (proof P2): not every pass - 5 minutes and a newer good reading; after 3 in a row an hour, named in the health line."""
    cams = _cams(app, 6)
    enable(app)
    fake.answers[1] = httpx.ConnectError("no route")
    to_first_restart(settings, clock, n=6, offline=(1,))
    for _ in range(10):
        step(settings, clock, 1, n=6, offline=(1,))
    assert len(fake.requests) == 3, "at 0, 5 and 10 minutes - not 11"
    hl = _health(app)
    assert hl["status"] == "warn" and hl["meta"]["paused_recorders"] == ["nvr-1"]
    assert row(settings, cams[0]["id"])["hold_reason"] == "send_backoff" and row(settings, cams[0]["id"])["attempts"] == 0
    for _ in range(59):
        step(settings, clock, 1, n=6, offline=(1,))
    assert len(fake.requests) == 3, "paused for an hour after 3 in a row"
    step(settings, clock, 1, n=6, offline=(1,))
    assert len(fake.requests) == 4


def test_review_4_a_failing_restart_path_leaves_a_handful_of_rows_a_day(settings, app, fake, clock):
    """Decision 4: change-log and audit rows grow by a handful a day per camera, not by one per minute."""
    _cams(app, 6)
    enable(app)
    fake.answers[1] = httpx.ConnectError("no route")
    to_first_restart(settings, clock, n=6, offline=(1,))
    for _ in range(288):  # 24 hours, a pass and a reading every 5 minutes
        step(settings, clock, 5, n=6, offline=(1,))
    with _db(settings) as db:
        n_changes = db.execute("SELECT COUNT(*) FROM nvr_changes WHERE kind = 'camera_reboot'").fetchone()[0]
    assert n_changes == 7, "0, 5, 10 minutes, then after 1, 2, 4 and 8 hours"
    assert len(audits(settings, "nvr.write")) == 14 and len(audits(settings, "camera.self_heal")) == 7


def test_review_5_the_offline_clock_restarts_when_a_mass_outage_ends(settings, app, fake, clock):
    """Finding 5 (proof P4): a camera still booting after power returns is not restarted the moment the mass outage shrinks."""
    cams = _cams(app, 4)
    enable(app)
    see(clock, n=4, offline=(1, 2, 3))
    run(settings)
    for _ in range(6):
        step(settings, clock, 5, n=4, offline=(1, 2, 3))  # 30 minutes held as a mass outage
    assert fake.requests == []
    assert len(notes(settings, "camera.self_heal_mass")) == 1, "30 minutes: handed over (re-review M1), nothing restarted"
    step(settings, clock, 1, n=4, offline=(3,))  # power is back: 1 and 2 answer, 3 is still booting
    r = row(settings, cams[2]["id"])
    assert fake.requests == [] and r["readings"] == 1 and r["hold_reason"] is None and r["state"] == "offline"
    with _db(settings) as db:
        assert db.execute("SELECT resolution FROM notifications WHERE source = 'camera.self_heal_mass'").fetchone()[0] == "mass_ended"
    step(settings, clock, 5, n=4, offline=(3,))
    assert fake.requests == []
    step(settings, clock, 5, n=4, offline=(3,))
    assert fake.channels() == [3], "only after offline_min of fresh evidence"


def test_review_6_the_off_switch_and_the_opt_out_work_when_the_notification_centre_fails(settings, app, fake, clock, monkeypatch):
    """Finding 6: resolving the notification may fail - turning the feature off, or opting a camera out, still works."""
    from smplwise.services import notify

    cams = _cams(app, 4)
    enable(app, attempts_per_day=1)
    to_first_restart(settings, clock, n=4, offline=(1, 3))
    walk(settings, clock, 10, n=4, offline=(1, 3))
    assert row(settings, cams[0]["id"])["state"] == "escalated" and row(settings, cams[2]["id"])["state"] == "escalated"

    def boom(*_a, **_k):
        raise RuntimeError("the notification centre is down")

    monkeypatch.setattr(notify, "emit_full", boom)
    r = app.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": True})
    assert r.status_code == 200 and r.json()["excluded"] is True and row(settings, cams[0]["id"]) is None
    r = app.put(f"{API}/self-heal", json={"enabled": False})
    assert r.status_code == 200 and r.json()["values"]["enabled"] is False and row(settings, cams[2]["id"]) is None


def test_review_7_a_flapping_camera_is_handed_over_once_a_day(settings, app, fake, clock):
    """Finding 7 (proof P3): one escalation per camera in any 24 hours; later drops are a quiet history line."""
    cams = _cams(app, 6)
    cid = cams[0]["id"]
    enable(app, attempts_per_day=1)
    to_first_restart(settings, clock, n=6, offline=(1,))
    walk(settings, clock, 11, n=6, offline=(1,))
    assert row(settings, cid)["state"] == "escalated"
    for _ in range(3):
        step(settings, clock, 1, n=6, offline=())  # one online read
        for minutes in (1, 5, 5):
            step(settings, clock, minutes, n=6, offline=(1,))
    esc = [e for e in events(settings, cid) if e[0] == "escalated"]
    assert [e[4] for e in esc] == ["tickets_off", "repeat", "repeat", "repeat"] and len(fake.requests) == 1
    assert len(notes(settings)) == 1, "one notification"
    assert [a["details"]["phase"] for a in audits(settings, "camera.self_heal")].count("escalated") == 1


def test_review_8_the_audit_row_is_written_before_the_request(settings, app, fake, clock, monkeypatch):
    """Finding 8: the first `nvr.write` row is committed with the claim; a `sending` change-log row left behind becomes unknown."""
    cams = _cams(app, 4)
    enable(app)
    settle = self_heal._settle

    def broken(*_a, **_k):
        raise RuntimeError("the process stopped here")

    monkeypatch.setattr(self_heal, "_settle", broken)
    to_first_restart(settings, clock, n=4, offline=(1,))
    assert fake.channels() == [1]
    assert [a["details"]["phase"] for a in audits(settings, "nvr.write")] == ["sending"], "the command went out and the audit log says so"
    with _db(settings) as db:
        assert db.execute("SELECT status FROM nvr_changes WHERE kind = 'camera_reboot'").fetchone()[0] == "sending"
    monkeypatch.setattr(self_heal, "_settle", settle)
    step(settings, clock, 6, n=4, offline=(1,))
    with _db(settings) as db:
        assert db.execute("SELECT status FROM nvr_changes WHERE kind = 'camera_reboot'").fetchone()[0] == "unknown"
    assert {e[1] for e in events(settings, cams[0]["id"]) if e[0] == "reboot"} == {"unknown"}
    nw = audits(settings, "nvr.write")
    assert [a["details"]["phase"] for a in nw] == ["sending", "reconciled"] and nw[1]["details"]["result"] == "unknown"


def test_review_9_a_wall_clock_jump_never_shortens_a_wait(settings, app, fake, clock):
    """Finding 9: a forward jump right after a restart - the pass is held, and the verdict and the next restart wait on the monotonic clock."""
    _cams(app, 4)
    enable(app)
    to_first_restart(settings, clock, n=4, offline=(1,))
    assert len(fake.requests) == 1
    clock.jump(60)
    out = step(settings, clock, 1, n=4, offline=(1,))
    assert out["clock"] == 1 and len(fake.requests) == 1, "the pass that sees the jump is held"
    for _ in range(8):  # 9 monotonic minutes after the restart (the wall clock says more than an hour)
        step(settings, clock, 1, n=4, offline=(1,))
    assert len(fake.requests) == 1
    step(settings, clock, 1, n=4, offline=(1,))
    assert ("not_recovered", None, None, 1, None) in events(settings), "10 monotonic minutes: the verdict"
    assert len(fake.requests) == 1, "the jump looked like a gap in readings: the offline clock started again after it (re-review M3)"
    step(settings, clock, 1, n=4, offline=(1,))
    step(settings, clock, 1, n=4, offline=(1,))
    assert len(fake.requests) == 2, "offline_min of readings after the jump: attempt 2"


def test_review_9_a_clock_that_went_back_holds_until_it_passes_the_history(settings, app, fake, clock):
    _cams(app, 4)
    enable(app)
    to_first_restart(settings, clock, n=4, offline=(1,))
    clock.jump(-60)
    assert step(settings, clock, 1, n=4, offline=(1,))["clock"] == 1
    assert step(settings, clock, 1, n=4, offline=(1,))["clock"] == 1, "the history is in the future of this clock"
    hl = _health(app)
    assert hl["status"] == "warn" and hl["meta"]["clock_behind"] is True
    assert len(fake.requests) == 1


def test_review_9_a_restart_counts_while_either_clock_says_so(settings, app, fake, clock):
    cams = _cams(app, 4)
    enable(app)
    to_first_restart(settings, clock, n=4, offline=(1,))
    conn = _db(settings)
    jumped = self_heal.Clk(clock.now + dt.timedelta(hours=25), clock.mono + 60, self_heal.boot_id())
    assert self_heal.count_attempts(conn, jumped, self_heal.DAY_S, cams[0]["id"]) == 1, "the wall clock says 25 h, the monotonic one 1 minute"
    other_boot = self_heal.Clk(clock.now + dt.timedelta(hours=25), clock.mono + 60, "another-boot")
    assert self_heal.count_attempts(conn, other_boot, self_heal.DAY_S, cams[0]["id"]) == 0
    assert self_heal.since_restart(conn, cams[0]["id"], jumped) == 60
    conn.close()


def test_review_10_the_opt_out_list_is_changed_never_replaced(settings, app, monkeypatch):
    """Finding 10: a stale screen adds / removes its own cameras; a camera someone else opted out stays out. Note 14: over the limit = 422,
    and a stored list is never cut."""
    cams = _cams(app, 3)
    enable(app)
    assert app.put(f"{API}/cameras/{cams[0]['id']}/self-heal", json={"excluded": True}).status_code == 200  # admin B, in the drawer
    st = app.put(f"{API}/self-heal", json={"exclude_add": [cams[1]["id"]]}).json()  # admin A's screen never knew about camera 1
    assert st["values"]["excluded"] == sorted([cams[0]["id"], cams[1]["id"]])
    st = app.put(f"{API}/self-heal", json={"exclude_remove": [cams[1]["id"]]}).json()
    assert st["values"]["excluded"] == [cams[0]["id"]]
    assert app.put(f"{API}/self-heal", json={"excluded": []}).status_code == 422, "the whole list is never sent"
    monkeypatch.setattr(self_heal, "EXCLUDED_MAX", 1)
    r = app.put(f"{API}/self-heal", json={"exclude_add": [cams[2]["id"]]})
    assert r.status_code == 422 and r.json()["code"] == "validation"
    with Database(settings.db_path).connection() as conn:
        self_heal._store_settings(conn, {**self_heal.read_settings(conn), "excluded": [c["id"] for c in cams]})
        assert self_heal.read_settings(conn)["excluded"] == sorted(c["id"] for c in cams), "never cut: a camera left out stays out"


def test_review_11_newest_drop_first_and_the_count_for_the_dialog(settings, app, fake, clock):
    """Finding 11: the site budget goes to the newest drop first; GET /self-heal says how many cameras are offline right now."""
    cams = _cams(app, 6)
    assert app.get(f"{API}/self-heal").json()["offline_now"] == 0
    enable(app, site_per_hour=1)
    for k, cam in (("sh-a", cams[0]), ("sh-b", cams[1])):
        playback.REGISTRY.sessions[k] = SimpleNamespace(camera_id=cam["id"], state="streaming")
    try:
        see(clock, n=6, offline=(1,))
        run(settings)
        for _ in range(3):
            step(settings, clock, 5, n=6, offline=(1,))
        for _ in range(3):
            step(settings, clock, 5, n=6, offline=(1, 2))  # camera 2 dropped 20 minutes after camera 1
        assert fake.requests == [] and app.get(f"{API}/self-heal").json()["offline_now"] == 2
    finally:
        playback.REGISTRY.sessions.pop("sh-a", None)
        playback.REGISTRY.sessions.pop("sh-b", None)
    step(settings, clock, 1, n=6, offline=(1, 2))
    assert fake.channels() == [2], "the fresh drop first; the older one waits for the next hour"


def test_review_12_the_resolution_says_why(settings, app, fake, clock):
    """Finding 12: "the camera is back" only when it is; turning off and opting out say so."""
    cams = _cams(app, 6)
    enable(app, attempts_per_day=1)
    to_first_restart(settings, clock, n=6, offline=(1, 2))
    walk(settings, clock, 10, n=6, offline=(1, 2))
    step(settings, clock, 1, n=6, offline=(2,))  # camera 1 answers
    assert app.put(f"{API}/cameras/{cams[1]['id']}/self-heal", json={"excluded": True}).status_code == 200
    to_first_restart(settings, clock, n=6, offline=(3,))
    walk(settings, clock, 10, n=6, offline=(3,))
    assert row(settings, cams[2]["id"])["state"] == "escalated"
    assert app.put(f"{API}/self-heal", json={"enabled": False}).status_code == 200
    with _db(settings) as db:
        got = {r["subject_id"]: r["resolution"] for r in db.execute("SELECT subject_id, resolution FROM notifications WHERE source = 'camera.self_heal'")}
    assert got == {cams[0]["id"]: "camera_back", cams[1]["id"]: "camera_excluded", cams[2]["id"]: "self_heal_off"}
    from smplwise.services.notify_delivery_lang import resolve_text_in

    assert resolve_text_in("camera.self_heal", self_heal.FORGET_WHY["off"][1], "en") == "Automatic camera restart was turned off"


def test_review_13_a_channel_the_device_said_nothing_about_is_never_offline(settings, app, fake, clock):
    """Finding 13: a missing `<online>` is no evidence on the self-heal path; every other caller reads it as before."""
    from smplwise.services.recorders import hikvision

    cams = _cams(app, 4)
    enable(app)
    for minutes in (0, 5, 5, 5, 5):
        clock.advance(minutes)
        see(clock, n=4, unstated=(1,))
        run(settings)
    assert fake.requests == [] and row(settings, cams[0]["id"]) is None
    assert recorder_health.channel_connected("nvr-1", 1, clock.now.timestamp(), 60) is False, "the generic reading is unchanged"
    xml = "<InputProxyChannelStatusList><InputProxyChannelStatus><id>1</id></InputProxyChannelStatus></InputProxyChannelStatusList>"
    assert hikvision.parse_channel_online(xml) == {1: False} and hikvision.parse_channel_states(xml) == {1: None}


def test_review_notes_the_guard_list_holds_the_migration_number():
    """Note 14: renumbering the migration must change db.GUARDED_MIGRATIONS with it."""
    from smplwise import db as dbmod

    files = sorted(f.name for f in dbmod.MIGRATIONS_DIR.glob("*_self_heal.sql"))
    assert len(files) == 1 and files[0][:4] in dbmod.GUARDED_MIGRATIONS, files


# ------------------------------------------------------------------------------------------------ re-review 2026-12-13 (round 2)
# The re-review's end-to-end probes RR1-RR5 asserted the faulty behaviour; here they assert the fix.

def test_rereview_m3_after_a_gap_one_reading_never_restarts_a_camera_that_had_an_attempt(settings, app, fake, clock):
    """M3 / probe RR3: the reading-gap rule applies to every camera, attempts or not. Six hours with no pass and no reading (the add-on
    or the host was down); the first reading afterwards is reading 1 of a new clock, not reading 4 of the old one."""
    cams = _cams(app, 6)
    cid = cams[0]["id"]
    enable(app)
    to_first_restart(settings, clock, n=6, offline=(1,))
    assert len(fake.requests) == 1
    set_writes_override("nvr-1", False)
    walk(settings, clock, 11, n=6, offline=(1,))  # not recovered; held: writes_off (not a clock hold)
    assert row(settings, cid)["hold_reason"] == "writes_off" and row(settings, cid)["state"] == "offline"
    assert row(settings, cid)["readings"] >= 3, "the evidence was complete before the gap"
    set_writes_override("nvr-1", True)
    clock.advance(360)
    see(clock, n=6, offline=(1,))  # ONE reading after the gap
    run(settings)
    r = row(settings, cid)
    assert len(fake.requests) == 1 and r["readings"] == 1 and r["attempts"] == 1, "the clock started again from that reading"
    step(settings, clock, 5, n=6, offline=(1,))
    assert len(fake.requests) == 1
    step(settings, clock, 5, n=6, offline=(1,))
    assert len(fake.requests) == 2 and row(settings, cid)["attempts"] == 2, "three fresh readings spanning offline_min: attempt 2"


def test_rereview_m3_the_first_pass_after_a_process_start_holds_every_stored_camera(settings, app, fake, clock):
    """M3: an add-on or host restart with NO gap in readings (the poller reads 15 s after the start, the engine 90 s after): the first
    pass holds every stored camera as `no_reading`, so a camera needs three fresh readings after the start before any restart."""
    cams = _cams(app, 6)
    cid = cams[0]["id"]
    enable(app)
    set_writes_override("nvr-1", False)
    to_first_restart(settings, clock, n=6, offline=(1,))  # the evidence is complete: 3 readings over 10 minutes, held writes_off
    assert fake.requests == [] and row(settings, cid)["readings"] == 3 and row(settings, cid)["hold_reason"] == "writes_off"
    set_writes_override("nvr-1", True)
    self_heal._reset()  # the process starts again (the poller's cache keeps reading: no gap)
    step(settings, clock, 1, n=6, offline=(1,))
    assert fake.requests == [] and row(settings, cid)["hold_reason"] == "no_reading", "stored evidence is not judged on the first pass"
    assert ("held", None, "no_reading", 0, None) in events(settings, cid)
    step(settings, clock, 5, n=6, offline=(1,))  # the hold ended: reading 1 of a new clock
    assert fake.requests == [] and row(settings, cid)["readings"] == 1
    step(settings, clock, 5, n=6, offline=(1,))
    assert fake.requests == []
    step(settings, clock, 5, n=6, offline=(1,))
    assert fake.channels() == [1], "three fresh readings after the start, spanning offline_min"


def test_rereview_m1_cameras_dead_at_turn_on_are_judged_one_by_one(settings, app, fake, clock):
    """M1 / probe RR1: 3 of 8 cameras were dead before the feature was turned on. They share the engine's first reading (`seeded`), so
    the correlation rule does not make them one event: each is judged on its own and restarted (inside the site cap)."""
    cams = _cams(app, 8)
    enable(app)
    to_first_restart(settings, clock, n=8, offline=(1, 2, 3))
    assert sorted(fake.channels()) == [1, 2, 3]
    assert {row(settings, cams[i]["id"])["seeded"] for i in range(3)} == {1}
    step(settings, clock, 1, n=8, offline=(1, 2, 3, 4))
    assert row(settings, cams[3]["id"])["seeded"] == 0, "a camera that drops later is not seeded"


def test_rereview_m1_a_correlated_drop_after_turn_on_is_still_one_event(settings, app, fake, clock):
    """M1 (control): the same 3 of 8 dropping together AFTER the first pass are not seeded - one event, nothing restarted."""
    _cams(app, 8)
    enable(app)
    see(clock, n=8)
    run(settings)
    step(settings, clock, 1, n=8, offline=(1, 2, 3))
    for _ in range(3):
        step(settings, clock, 5, n=8, offline=(1, 2, 3))
    assert fake.requests == [] and {e[2] for e in events(settings) if e[0] == "held"} == {"mass_outage"}


def test_rereview_m1_half_a_recorder_dead_at_turn_on_is_handed_over_once_after_30_minutes(settings, app, fake, clock):
    """M1 / probe RR1b: 3 of 6 dead at turn-on (half the recorder: the share rule). No restart; after 30 minutes ONE notification for the
    recorder and the three leave every count - a NEW single fault on that recorder is restarted. The notification ends when the last
    of the three is back."""
    cams = _cams(app, 6)
    enable(app)
    see(clock, n=6, offline=(1, 2, 3))
    run(settings)
    for _ in range(5):
        step(settings, clock, 5, n=6, offline=(1, 2, 3))
    assert fake.requests == [] and notes(settings, "camera.self_heal_mass") == [], "25 minutes: still held"
    step(settings, clock, 5, n=6, offline=(1, 2, 3))
    mass = notes(settings, "camera.self_heal_mass")
    assert len(mass) == 1 and mass[0]["subject_id"] == "nvr-1" and mass[0]["state"] == "open"
    assert all(row(settings, cams[i]["id"])["state"] == "escalated" and row(settings, cams[i]["id"])["hold_reason"] == "mass_outage" for i in range(3))
    assert notes(settings) == [] and fake.requests == [], "no restart, no per-camera notification"
    assert [e[4] for e in events(settings) if e[0] == "escalated"] == ["mass", "mass", "mass"]
    assert [a["details"]["reason"] for a in audits(settings, "camera.self_heal") if a["details"]["phase"] == "escalated"] == ["mass_outage"] * 3
    with _db(settings) as db:
        body = db.execute("SELECT body FROM notifications WHERE source = 'camera.self_heal_mass'").fetchone()[0]
    assert "לא מחוברות — אין אתחול אוטומטי, נדרשת בדיקה" in body
    for _ in range(24):  # two more hours: nothing new
        step(settings, clock, 5, n=6, offline=(1, 2, 3))
    assert len(notes(settings, "camera.self_heal_mass")) == 1 and fake.requests == []
    step(settings, clock, 1, n=6, offline=(1, 2, 3, 5))  # a new single fault on the same recorder
    for _ in range(2):
        step(settings, clock, 5, n=6, offline=(1, 2, 3, 5))
    assert fake.channels() == [5], "the handed-over cameras no longer make the recorder a mass outage"
    step(settings, clock, 1, n=6, offline=(5,))  # the three are back
    with _db(settings) as db:
        got = db.execute("SELECT state, resolution FROM notifications WHERE source = 'camera.self_heal_mass'").fetchall()
    assert [tuple(r) for r in got] == [("resolved", "cameras_back")]
    assert all(row(settings, cams[i]["id"]) is None for i in range(3))


def test_rereview_m1_when_the_shared_fault_ends_a_camera_still_down_is_a_single_fault(settings, app, fake, clock):
    """M1: 3 of 6 handed over as a mass outage; two come back, one stays down - no longer a shared fault: the recorder's notification
    resolves (`mass_ended`) and the camera goes back to the normal path (a fresh offline clock, then a restart)."""
    cams = _cams(app, 6)
    enable(app)
    see(clock, n=6, offline=(1, 2, 3))
    run(settings)
    walk(settings, clock, 30, n=6, offline=(1, 2, 3))
    assert len(notes(settings, "camera.self_heal_mass")) == 1 and fake.requests == []
    step(settings, clock, 1, n=6, offline=(3,))
    r = row(settings, cams[2]["id"])
    assert r["state"] == "offline" and r["hold_reason"] is None and r["readings"] == 1
    with _db(settings) as db:
        assert db.execute("SELECT resolution FROM notifications WHERE source = 'camera.self_heal_mass'").fetchone()[0] == "mass_ended"
    assert audits(settings, "camera.self_heal")[-1]["details"]["why"] == "mass_ended"
    walk(settings, clock, 10, n=6, offline=(3,))
    assert fake.channels() == [3]


def test_rereview_m1_a_mass_hold_that_breaks_starts_its_30_minutes_again(settings, app, fake, clock):
    """M1: the 30 minutes run from the start of the CURRENT mass hold (both clocks); a hold that ended does not count."""
    _cams(app, 6)
    enable(app)
    see(clock, n=6)
    run(settings)
    for _ in range(4):
        step(settings, clock, 5, n=6, offline=(1, 2, 3, 4))  # 15 minutes held
    step(settings, clock, 5, n=6, offline=(1, 2, 3, 4), reachable=False)  # the recorder does not answer: another hold
    for _ in range(4):
        step(settings, clock, 5, n=6, offline=(1, 2, 3, 4))
    assert notes(settings, "camera.self_heal_mass") == [], "15 + 20 minutes, but not 30 in one piece"
    for _ in range(3):
        step(settings, clock, 5, n=6, offline=(1, 2, 3, 4))
    assert len(notes(settings, "camera.self_heal_mass")) == 1 and fake.requests == []


def test_rereview_m2_after_the_24_hours_a_camera_still_offline_is_handed_over_again(settings, app, fake, clock):
    """M2 / probe RR2: handed over, came back (resolved), dropped again inside the 24 hours - the SAME notification opens again (no new
    row, no push). When the 24 hours of the hand-off end and the camera is still offline it goes back to the normal path: restarted
    again and, when that does not help, handed over again (into the open notification)."""
    cams = _cams(app, 6)
    cid = cams[0]["id"]
    enable(app, attempts_per_day=1)
    to_first_restart(settings, clock, n=6, offline=(1,))
    walk(settings, clock, 11, n=6, offline=(1,))
    assert row(settings, cid)["state"] == "escalated" and [n["state"] for n in notes(settings)] == ["open"]
    step(settings, clock, 1, n=6, offline=())  # back: resolved
    assert [n["state"] for n in notes(settings)] == ["resolved"]
    for minutes in (1, 5, 5):
        step(settings, clock, minutes, n=6, offline=(1,))
    assert row(settings, cid)["hold_reason"] == "escalated_recently"
    assert [n["state"] for n in notes(settings)] == ["open"], "one notification, open again - not a second one"
    assert audits(settings, "camera.self_heal")[-1]["details"]["phase"] == "repeat"
    assert audits(settings, "camera.self_heal")[-1]["details"]["notification"] == "reopened"
    while row(settings, cid)["state"] == "escalated":  # still dead, a reading every 5 minutes
        step(settings, clock, 5, n=6, offline=(1,))
        assert clock.mono < 10_000 + 26 * 3600, "back on the normal path once the 24 hours of the hand-off ended"
    assert audits(settings, "camera.self_heal")[-1]["details"]["phase"] == "resumed"
    for _ in range(2):
        step(settings, clock, 5, n=6, offline=(1,))
    assert len(fake.requests) == 2, "restarted again"
    walk(settings, clock, 11, n=6, offline=(1,))
    assert row(settings, cid)["state"] == "escalated" and row(settings, cid)["hold_reason"] is None, "handed over again"
    assert [n["state"] for n in notes(settings)] == ["open"], "into the one open notification"
    esc = [e[4] for e in events(settings, cid) if e[0] == "escalated"]
    assert esc == ["tickets_off", "repeat", "tickets_off"]


def test_rereview_l1_a_reading_between_two_passes_that_saw_the_camera_is_counted(settings, app, fake, clock):
    """L1 / probe RR4: the poller reads every 30 s, the engine passes every 60 s. A camera that is connected in every second reading
    (the ones the engine does not see) is never 'offline for 10 minutes'."""
    _cams(app, 6)
    with Database(settings.db_path).connection() as conn:
        recorder_health.save_thresholds(conn, {"interval_s": 30})
    enable(app)
    for _ in range(14):
        see(clock, n=6, offline=(1,))
        run(settings)
        clock.advance(0.5)
        see(clock, n=6, offline=())  # connected - the engine does not pass now
        clock.advance(0.5)
    assert fake.requests == []
    for _ in range(12):  # really down now: every reading
        clock.advance(1)
        see(clock, n=6, offline=(1,))
        run(settings)
    assert fake.channels() == [1]


def test_rereview_l2_a_reading_from_the_future_is_no_evidence(settings, app, fake, clock):
    """L2 / probe RR5: poller every 900 s; the wall clock goes back 10 minutes. The pass that sees the jump is held, and the next one does
    not act on the reading taken before the jump (it lies in the future of the wall clock: no reading)."""
    cams = _cams(app, 6)
    with Database(settings.db_path).connection() as conn:
        recorder_health.save_thresholds(conn, {"interval_s": 900})
    enable(app)
    see(clock, n=6, offline=(1,))
    run(settings)
    step(settings, clock, 15, n=6, offline=(1,))
    clock.advance(15)
    see(clock, n=6, offline=(1,))  # the third reading, not yet seen by the engine
    clock.advance(1)
    clock.jump(-10)
    assert run(settings)["clock"] == 1 and fake.requests == []
    clock.advance(5)
    run(settings)
    assert fake.requests == [] and row(settings, cams[0]["id"])["hold_reason"] == "no_reading"
    assert self_heal.evidence("nvr-1", 1, clock.now.timestamp(), 900) == ("no_reading", None)
    assert self_heal._due({"offline_since": "2026-01-01T00:00:00Z", "observed_at": "2026-01-01T01:00:00Z", "readings": 3},
                          {"offline_min": 10}, clock.now.timestamp() + 60, clock.now.timestamp()) == (False, None)


def test_rereview_l3_a_held_pass_prunes_nothing_and_the_claim_checks_the_clock(settings, app, fake, clock, monkeypatch):
    """L3: the clock check runs before housekeeping - a wall clock that jumps 100 days ahead never deletes the history the limits count;
    and the claim checks the clock again (a jump between the plan and the second restart of a pass stops it)."""
    _cams(app, 6)
    enable(app)
    to_first_restart(settings, clock, n=6, offline=(1,))
    before = len(events(settings))
    assert before >= 1
    self_heal._PRUNE["at"] = 0.0  # the hourly prune is due
    clock.jump(100 * 24 * 60)
    assert step(settings, clock, 1, n=6, offline=(1,))["clock"] == 1
    assert len(events(settings)) == before, "the held pass deleted nothing"
    jump = [a for a in audits(settings, "camera.self_heal") if a["details"].get("phase") == "clock_held"]
    assert len(jump) == 1 and jump[0]["details"]["why"] == "jump" and jump[0]["decision"] == "denied"


def test_rereview_l3_the_claim_stops_when_the_clock_moved_since_the_plan(settings, app, fake, clock, monkeypatch):
    """L3: two cameras due in one pass; the wall clock jumps between the two restarts - the second claim sends nothing."""
    _cams(app, 6)
    enable(app)
    monkeypatch.setattr(self_heal, "_pause", lambda _s: clock.jump(30))
    to_first_restart(settings, clock, n=6, offline=(1, 2))
    assert len(fake.requests) == 1
    assert step(settings, clock, 1, n=6, offline=(1, 2))["clock"] == 1, "the next pass sees the jump and is held"


def test_rereview_l6_a_held_clock_is_audited_once_per_hold(settings, app, fake, clock):
    """L6: a pass held because the history lies in the future of the wall clock is audited once, not on every pass."""
    _cams(app, 4)
    enable(app)
    to_first_restart(settings, clock, n=4, offline=(1,))
    clock.jump(-60)
    for _ in range(4):
        step(settings, clock, 1, n=4, offline=(1,))
    held = [a["details"]["why"] for a in audits(settings, "camera.self_heal") if a["details"].get("phase") == "clock_held"]
    assert held == ["jump", "behind"], held


def test_rereview_the_mass_source_is_registered_in_every_table():
    """The mass hand-over's notification source has its Hebrew and English words, and a ticket rule may use it (this feature opens no
    ticket for it)."""
    from smplwise.services import notify_policy, notify_policy_en, notify_policy_text
    from smplwise.services.tickets import rules_doc

    keys = {s.key for s in notify_policy.SOURCES}
    assert {"camera.self_heal", "camera.self_heal_mass"} <= keys
    assert "camera.self_heal_mass" in notify_policy_en.__dict__[next(k for k, v in notify_policy_en.__dict__.items()
                                                                     if isinstance(v, dict) and "camera.self_heal" in v)]
    assert "camera.self_heal_mass" in notify_policy_text.__dict__[next(k for k, v in notify_policy_text.__dict__.items()
                                                                       if isinstance(v, dict) and "camera.self_heal" in v)]
    assert "camera.self_heal_mass" not in rules_doc.EXCLUDED_SOURCES and "camera.self_heal" in rules_doc.EXCLUDED_SOURCES
