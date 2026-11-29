"""FIX-CD5-2573 (fifth deep review, area core / data / release: CD5-02, CD5-03, CD5-04, CD5-05, CD5-06).

- CD5-02: the SMTP connection's per-address share is the TCP connect only; the greeting (and every later step, also without a deadline)
  gets the full step timeout; a slow or silent greeting moves on to the next address; the connect phase keeps one bound; the first TLS
  error is the one reported.
- CD5-03: the door editor block compares possible-door steps per target entity (a swap or an added target inside an existing step is new).
- CD5-04: the automations catalogue lists an alarm panel only with alarm.view at its placement.
- CD5-05: a schedule manager may ask for the restore plan of the on-device test they started.
- CD5-06: a reconcile clears "snapshot pending" only when it really stood for the snapshot; the one repair stores the listing the
  snapshot's way (a tombstoned entity HA lists comes back)."""
# ruff: noqa: F811
from __future__ import annotations

import socket
import time
from typing import Any

import pytest
from automations_fixture import OMER, autos_app, grant, place, seed_tree  # noqa: F401 - the shared fixtures
from fake_smtp import FakeSMTP
from test_ha_state_reconcile_2550 import _fake, _row, run
from test_ha_structure_refresh import app_s, fast  # noqa: F401 - the shared fixtures

from smplwise.db import now_iso
from smplwise.errors import ApiError
from smplwise.main import create_app
from smplwise.routers.access import SENSITIVE
from smplwise.services import door_path_guard, ha_sync, notify_email
from smplwise.services import push as push_svc

API = "/api/v1"
DOC = ["2001:db8::%d" % i for i in range(1, 7)] + ["192.0.2.10", "192.0.2.11"]  # 8 documentation addresses: 6 IPv6, then 2 IPv4


# ================================================================ CD5-02 - SMTP: the share is the connect only

@pytest.fixture()
def mail(monkeypatch):
    notify_email.reset_state()
    push_svc.reset_limits()
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", False)
    yield
    notify_email.reset_state()


def _cfg(port: int, security: str = "none") -> "notify_email.MailConfig":
    return notify_email.MailConfig("mail.example.test", port, security, "", "arx@example.test", ("owner@example.test",))


def _route(monkeypatch, addresses: list[str], where: dict[str, int | None]) -> list[tuple[str, float]]:
    """`_resolve` answers `addresses`; a dial of an address goes to the local port `where[address]` (None = unreachable)."""
    real = socket.create_connection
    dialled: list[tuple[str, float]] = []
    monkeypatch.setattr(notify_email, "_resolve", lambda host, port: list(addresses))

    def create_connection(addr, timeout=None, source_address=None):
        dialled.append((addr[0], timeout))
        port = where.get(addr[0])
        if port is None:
            raise OSError("unreachable")
        return real(("127.0.0.1", port), timeout)

    monkeypatch.setattr(socket, "create_connection", create_connection)
    return dialled


def test_cd5_02_many_addresses_and_a_slow_greeting_without_a_deadline_is_sent(mail, monkeypatch, tmp_path):
    """The review's reproduction: 8 addresses, a server that greets after 1.5 s, no deadline (a retry / a digest). Before: the share
    (10 s / 8 = 1.25 s) was the greeting's timeout -> MailError(timeout) after 1.3 s."""
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 10.0)
    with FakeSMTP(tmp_path, "none") as smtp:
        smtp.greeting_delay = 1.5
        _route(monkeypatch, DOC, {a: smtp.port for a in DOC})
        notify_email.smtp_send(_cfg(smtp.port), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
        assert len(smtp.messages) == 1


def test_cd5_02_sixteen_addresses_and_a_one_second_greeting_is_sent(mail, monkeypatch, tmp_path):
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 10.0)
    addrs = ["2001:db8::%x" % i for i in range(1, 17)]
    with FakeSMTP(tmp_path, "none") as smtp:
        smtp.greeting_delay = 1.0
        _route(monkeypatch, addrs, {a: smtp.port for a in addrs})
        notify_email.smtp_send(_cfg(smtp.port), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
        assert len(smtp.messages) == 1


def test_cd5_02_every_later_step_keeps_the_full_timeout_without_a_deadline(mail, monkeypatch, tmp_path):
    """The socket timeout EHLO / MAIL / DATA run with, on a retry or a digest (no deadline): TIMEOUT_S, never the connect share."""
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 4.0)
    seen: list[float | None] = []
    real_ehlo = notify_email.smtplib.SMTP.ehlo

    def ehlo(self, *a, **kw):
        seen.append(self.sock.gettimeout())
        return real_ehlo(self, *a, **kw)

    monkeypatch.setattr(notify_email.smtplib.SMTP, "ehlo", ehlo)
    with FakeSMTP(tmp_path, "none") as smtp:
        _route(monkeypatch, DOC, {a: smtp.port for a in DOC})
        notify_email.smtp_send(_cfg(smtp.port), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
        assert len(smtp.messages) == 1
    assert seen and seen[0] == pytest.approx(4.0), f"the session ran with a socket timeout of {seen}"


def test_cd5_02_a_silent_greeting_moves_on_to_the_next_address(mail, monkeypatch, tmp_path):
    """The first address accepts the TCP connection and never greets; the second answers. Before: the greeting timeout was raised from
    inside smtplib's connect, outside the address loop -> MailError(timeout), the second address never tried."""
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 1.5)
    (tmp_path / "a").mkdir()
    (tmp_path / "b").mkdir()
    with FakeSMTP(tmp_path / "a", "none") as silent, FakeSMTP(tmp_path / "b", "none") as good:
        silent.hang = True
        dialled = _route(monkeypatch, ["2001:db8::1", "192.0.2.55"], {"2001:db8::1": silent.port, "192.0.2.55": good.port})
        t0 = time.monotonic()
        notify_email.smtp_send(_cfg(good.port), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
        took = time.monotonic() - t0
        assert [d[0] for d in dialled] == ["2001:db8::1", "192.0.2.55"] and len(good.messages) == 1
        assert took < 2 * 1.5 + 1.0, took


def test_cd5_02_the_connect_phase_keeps_its_bound_with_and_without_a_deadline(mail, monkeypatch, tmp_path):
    """Every address accepts and never greets: the session gives up inside 2 x TIMEOUT_S (no deadline) or inside the deadline, as a
    transient timeout; at most MAX_PINNED_ADDRESSES are tried, both families kept."""
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 1.0)
    with FakeSMTP(tmp_path, "none") as silent:
        silent.hang = True
        dialled = _route(monkeypatch, DOC, {a: silent.port for a in DOC})
        t0 = time.monotonic()
        with pytest.raises(notify_email.MailError) as e:
            notify_email.smtp_send(_cfg(silent.port), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
        took = time.monotonic() - t0
        assert e.value.kind == "timeout" and e.value.transient
        assert took < 2 * 1.0 + 0.8, took
        assert len(dialled) <= 4, dialled  # MAX_PINNED_ADDRESSES
        dialled.clear()
        t0 = time.monotonic()
        with pytest.raises(notify_email.MailError) as e:
            notify_email.smtp_send(_cfg(silent.port), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"), time.monotonic() + 0.6)
        assert e.value.kind == "timeout" and time.monotonic() - t0 < 0.6 + 0.6


def test_cd5_02_the_tried_addresses_are_capped_and_keep_both_families():
    assert notify_email.pick_addresses(DOC, 4) == ("2001:db8::1", "2001:db8::2", "2001:db8::3", "192.0.2.10")
    assert notify_email.pick_addresses(DOC[:3], 4) == tuple(DOC[:3])
    assert notify_email.pick_addresses(["192.0.2.1", "192.0.2.2", "192.0.2.3", "192.0.2.4", "192.0.2.5"], 4) == ("192.0.2.1", "192.0.2.2", "192.0.2.3", "192.0.2.4")


def test_cd5_02_a_certificate_failure_is_reported_as_tls_not_as_the_next_addresses_error(mail, monkeypatch, tmp_path):
    """Implicit TLS: the first address presents a certificate that does not verify, the second is unreachable. Before: the LAST error
    (connect, transient - retried for ever) was reported."""
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 2.0)
    with FakeSMTP(tmp_path, "ssl") as bad:
        _route(monkeypatch, ["2001:db8::1", "192.0.2.55"], {"2001:db8::1": bad.port, "192.0.2.55": None})
        with pytest.raises(notify_email.MailError) as e:
            notify_email.smtp_send(_cfg(bad.port, "tls"), "owner@example.test", notify_email.compose_test("Asia/Jerusalem"))
        assert e.value.kind == "tls" and not e.value.transient


# ================================================================ CD5-03 - the door editor block compares every target

@pytest.fixture()
def doors(settings):
    """A WisKey lock (so the guard judges at all), template switches, template locks, lock groups without members and WisKey buttons."""
    app = create_app(settings)
    rows = (("lock.entrance", "hikvision_intercom"), ("switch.tpl_a", "template"), ("switch.tpl_b", "template"), ("lock.tpl_a", "template"),
            ("lock.tpl_b", "template"), ("lock.grp_a", "group"), ("lock.grp_b", "group"), ("button.door_a", "hikvision_intercom"),
            ("button.door_b", "hikvision_intercom"), ("switch.plain", "shelly"))
    with app.state.db.connection() as conn:
        for eid, platform in rows:
            conn.execute("INSERT INTO ha_entities(entity_id, domain, name, platform, attributes_json, state, state_seen_at, first_seen_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
                         (eid, eid.split(".")[0], eid.split(".")[1], platform, "{}", "off", now_iso(), now_iso(), now_iso()))
    return app.state.db


def _auto(*steps: tuple[str, list[str]]) -> dict[str, Any]:
    return {"alias": "x", "triggers": [], "actions": [{"action": svc, "target": {"entity_id": ids}} for svc, ids in steps]}


def _slots(*steps: tuple[str, str]) -> dict[str, Any]:
    return {"timeslots": [{"actions": [{"service": svc, "entity_id": e, "service_data": {}} for svc, e in steps]}]}


CASES = [  # (reason, service, the stored target, another target of the same reason)
    ("template_entity", "switch.turn_on", "switch.tpl_a", "switch.tpl_b"),
    ("template_lock", "lock.unlock", "lock.tpl_a", "lock.tpl_b"),
    ("group_lock", "lock.unlock", "lock.grp_a", "lock.grp_b"),
    ("wiskey_button", "button.press", "button.door_a", "button.door_b"),
    ("unknown_entity", "lock.unlock", "lock.ghost_a", "lock.ghost_b"),
]


@pytest.mark.parametrize("reason,svc,old,other", CASES)
def test_cd5_03_a_swapped_or_added_target_inside_an_existing_step_is_refused(doors, reason, svc, old, other):
    stored = _auto((svc, [old]))
    with doors.connection(mode="read") as conn:
        door_path_guard.check_config(conn, "automation", stored, stored)  # unchanged: saves
        door_path_guard.check_config(conn, "automation", _auto(("light.turn_on", ["light.x"]), (svc, [old])), stored)  # moved: saves
        for new in (_auto((svc, [other])), _auto((svc, [old, other]))):
            with pytest.raises(ApiError) as e:
                door_path_guard.check_config(conn, "automation", new, stored)
            assert e.value.code == "wiskey_door_step_blocked", (reason, new)


@pytest.mark.parametrize("reason,svc,old,other", CASES)
def test_cd5_03_the_same_rule_for_a_schedule(doors, reason, svc, old, other):
    stored = _slots((svc, old))
    with doors.connection(mode="read") as conn:
        door_path_guard.check_schedule_payload(conn, stored, stored)
        with pytest.raises(ApiError) as e:
            door_path_guard.check_schedule_payload(conn, _slots((svc, other)), stored)
        assert e.value.code == "wiskey_door_step_blocked", reason
        with pytest.raises(ApiError):
            door_path_guard.check_schedule_payload(conn, _slots((svc, old), (svc, other)), stored)


def test_cd5_03_an_added_template_entity_still_reads_as_a_possible_door(doors):
    stored = _auto(("switch.turn_on", ["switch.tpl_a"]))
    with doors.connection(mode="read") as conn:
        with pytest.raises(ApiError) as e:
            door_path_guard.check_config(conn, "automation", _auto(("switch.turn_on", ["switch.tpl_a", "switch.tpl_b"])), stored)
        assert e.value.details["reason"] == "possible_door"
        door_path_guard.check_config(conn, "automation", _auto(("switch.turn_on", ["switch.tpl_a", "switch.plain"])), stored)  # an ordinary switch is no door


# ================================================================ CD5-04 - the catalogue and an alarm panel

def _perms(perms: list[str]) -> tuple[list[str], list[str]]:
    both = list(dict.fromkeys(perms))
    return [p for p in both if p not in SENSITIVE], [p for p in both if p in SENSITIVE]


def test_cd5_04_the_catalogue_shows_an_alarm_panel_only_with_alarm_view(autos_app):
    app, s, c, fake, tr = autos_app
    ids = seed_tree(c)
    place(c, ids["floor2"], "alarm_control_panel.home_panel", "light.office")
    plain, sens = _perms(["script.run", "devices.read", "entity.state.read", "devices.control", "automation.manage", "scene.manage", "script.manage"])
    grant(c, "omer", "עורך בלי אזעקה", plain, sens, "floor", ids["floor2"])
    r = c.get(f"{API}/automations/catalog", headers=OMER)
    assert r.status_code == 200, r.text
    listed = {e["entity_id"] for e in r.json()["entities"]}
    assert "light.office" in listed
    assert "alarm_control_panel.home_panel" not in listed, "the panel and its armed state without alarm.view"
    grant(c, "omer", "צפייה באזעקה", *_perms(["alarm.view"]), "floor", ids["floor2"])
    listed = {e["entity_id"] for e in c.get(f"{API}/automations/catalog", headers=OMER).json()["entities"]}
    assert "alarm_control_panel.home_panel" in listed


# ================================================================ CD5-05 - the restore of a schedule's on-device test

def test_cd5_05_a_schedule_manager_gets_the_restore_plan(autos_app):
    app, s, c, fake, tr = autos_app
    r = c.patch(f"{API}/settings", json={"automations.device_test_enabled": "true"})
    assert r.status_code == 200, r.text
    snap = {"snapshot": [{"entity_id": "climate.living_room", "state": "off", "attributes": {}}]}
    assert c.post(f"{API}/automations-ext/device-test/restore", json=snap, headers=OMER).status_code == 403, "no right at all: refused"
    plain, sens = _perms(["schedule.view", "schedule.manage", "devices.read", "entity.state.read", "devices.control"])
    grant(c, "omer", "מנהל תזמונים", plain, sens, "installation", "*")
    r = c.post(f"{API}/automations-ext/device-test/restore", json=snap, headers=OMER)
    assert r.status_code == 200, r.text
    assert isinstance(r.json()["actions"], list)
    assert not tr.bridge_calls, "a plan only: nothing is sent"


# ================================================================ CD5-06 - a reconcile is the snapshot only when it wrote what the snapshot would

def _tombstone(app, entity_id: str) -> None:
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET removed_at = ? WHERE entity_id = ?", (now_iso(), entity_id))


def test_cd5_06_a_reconcile_that_keeps_a_tombstoned_entity_does_not_clear_snapshot_pending(app_s, monkeypatch):
    app, s = app_s
    fake = _fake()
    eid = "binary_sensor.front_contact"
    out: dict[str, Any] = {}

    async def script(sync, on_event, call):
        _tombstone(app, eid)  # removed while Arx was disconnected and created again; HA lists it, no state event follows
        ha_sync.STATE.snapshot_pending, ha_sync.STATE.snapshot_error = True, "OperationalError"  # the connect snapshot was lost
        out["periodic"] = await sync.reconcile_now(call, "periodic")
        out["after_periodic"] = ha_sync.STATE.snapshot_pending
        out["removed_after_periodic"] = _row(app, eid)["removed_at"]
        out["repair"] = await sync.reconcile_now(call, "snapshot_repair")
        out["after_repair"] = (ha_sync.STATE.snapshot_pending, ha_sync.STATE.snapshot_error)

    run(app, s, fake, script, monkeypatch)
    assert out["periodic"]["removed"] >= 1 and out["periodic"]["failed"] == 0
    assert out["after_periodic"] is True, "a periodic reconcile did not bring the entity back: the snapshot is still not stored"
    assert out["removed_after_periodic"] is not None
    assert _row(app, eid)["removed_at"] is None, "the repair stored the listing the snapshot's way: the entity HA lists is back"
    assert out["after_repair"] == (False, None)


def test_cd5_06_a_clean_reconcile_still_clears_snapshot_pending(app_s, monkeypatch):
    app, s = app_s
    fake = _fake()
    out: dict[str, Any] = {}

    async def script(sync, on_event, call):
        ha_sync.STATE.snapshot_pending, ha_sync.STATE.snapshot_error = True, "OperationalError"
        out["r"] = await sync.reconcile_now(call, "periodic")
        out["after"] = (ha_sync.STATE.snapshot_pending, ha_sync.STATE.snapshot_error)

    run(app, s, fake, script, monkeypatch)
    assert out["r"]["removed"] == 0 and out["r"]["unknown_time"] == 0
    assert out["after"] == (False, None)

