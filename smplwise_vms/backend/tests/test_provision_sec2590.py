"""SEC-2590-FIXES: the verified findings of the 2.59 security review (private/planning/review_2590_security_fable.md) on the Provision-ISR
push path. Each test failed on the release head before its fix (the review's probes, kept as regression tests).

1. a silent push path on a push-only recorder is not reported healthy (`push_silent`, outage clock, coverage gap on return, health row);
2. unknown LAN sources cannot fill the push listener's slots, and a request's line and headers must arrive within ~3 s;
3. an authenticated push cannot grow the alarm tracker without limit (ids 1..4096, known kinds only without the wrapper, levels per
   message and tracker size capped, the rest counted as invalid);
5. a post to an unknown path in address mode never logs the 32-hex token.

Helpers from tests/test_provision_push_only_2590.py (the NMC-shaped push-only fake)."""
from __future__ import annotations

import logging
import socket
import time

import pytest

from smplwise.i18n import localize
from smplwise.services import events_ingest, recorder_health
from smplwise.services.recorders import provision_events
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import provision_push

from test_provision_push_only_2590 import V2_KEEPALIVE, _Listener, fake, push_only_device, settings_for  # noqa: F401  (fake: fixture)


# ---------------------------------------------------------------------------------------------- finding 1: a silent push path

def test_a_silent_push_path_on_a_push_only_recorder_is_not_reported_healthy(settings, fake, monkeypatch):  # noqa: F811
    push_only_device(fake)
    clock = [1000.0]
    real = provision_push.PushReceiver
    monkeypatch.setattr(provision_events, "PushReceiver", lambda *a, **k: real(*a, clock=lambda: clock[0], **k))
    gaps: list[tuple[str, str]] = []
    monkeypatch.setattr(events_ingest, "close_gap", lambda _db, _since, why, rid, _what, outage_s=None: gaps.append((why, rid)) or True)
    s = settings_for(settings, auth="basic", event_mode="push", push_port=0)
    lst = _Listener(s, rounds=99)
    monkeypatch.setattr(events_ingest, "recorder_states", lambda: {"nvr-2": lst.state.as_dict()})
    seen: list[tuple] = []
    health: list = []

    def sleep(_s):
        n = len(seen)
        st = lst.state
        seen.append((st.connected, st.last_error, st.disconnected_since is not None))
        health.append(getattr(recorder_health, "events_section", lambda _rid: None)("nvr-2"))  # (absent before the fix)
        if n == 0:
            clock[0] += 3600  # an hour without a single push message
        if n == 3:
            provision_events._RECEIVERS["nvr-2"].handle("/SendKeepalive", V2_KEEPALIVE)  # the push path comes back
        if n >= 5:
            lst.stop.set()
        return lst.stop.is_set()

    try:
        provision_events.run_loop(lst, adapter=pisr.ProvisionIsrAdapter("nvr-2", s, transport=fake.transport()), sleep=sleep)
    finally:
        provision_events.stop_push()
    # round 1: inside the start-up grace (no heartbeat is due yet) - the channel poll answered
    assert seen[0] == (True, None, False)
    # an hour of silence on a device that has no alarm read: NOT connected, the error named, the outage clock running
    assert seen[1] == seen[2] == seen[3] == (False, "push_silent", True)
    # HEALTH-WARN-2620 (owner 10.12): a missing event channel is a warning, not an error (video and recordings are not affected)
    assert health[1]["state"] == "warn" and health[1]["error"] == "push_silent" and health[1]["mode"] == "push"
    assert "לא מתקבלים אירועים מהמקליט" in health[1]["text"] and "מיפוי הפורט" in health[1]["text"]
    assert localize(health[1], "en")["text"].startswith("No events are arriving from the recorder")
    # push messages arrive again: one coverage gap for the silent stretch, connected, no error
    assert seen[4] == (True, None, False) and gaps == [("push_silent", "nvr-2")]
    assert health[4]["state"] == "ok" and health[4]["error"] is None


def test_a_recorder_that_also_answers_an_alarm_read_keeps_the_poll_fallback(settings, fake, monkeypatch):  # noqa: F811
    """The fallback is real there (its alarms are polled): a stale push path is not `push_silent`."""
    fake.channels = {1: "online"}
    clock = [1000.0]
    real = provision_push.PushReceiver
    monkeypatch.setattr(provision_events, "PushReceiver", lambda *a, **k: real(*a, clock=lambda: clock[0], **k))
    s = settings_for(settings, auth="basic", event_mode="push", push_port=0)
    lst = _Listener(s, rounds=99)
    seen: list[tuple] = []

    def sleep(_s):
        seen.append((lst.state.connected, lst.state.last_error))
        clock[0] += 3600
        if len(seen) >= 3:
            lst.stop.set()
        return lst.stop.is_set()

    try:
        provision_events.run_loop(lst, adapter=pisr.ProvisionIsrAdapter("nvr-2", s, transport=fake.transport()), sleep=sleep)
    finally:
        provision_events.stop_push()
    assert seen == [(True, None)] * 3


def test_the_top_bar_names_a_silent_push_path_not_a_disconnected_nvr(settings, monkeypatch):
    import dataclasses

    from smplwise.services import health_report

    s = dataclasses.replace(settings, nvr_host="nvr.example.invalid", nvr_user="viewer", nvr_password="x")
    st = events_ingest.IngestState()
    st.last_error = "push_silent"
    st.disconnected_since = time.time() - 600
    from fastapi.testclient import TestClient

    from smplwise.db import Database
    from smplwise.main import create_app

    with TestClient(create_app(s)):  # the database is made and migrated at the start
        pass
    monkeypatch.setattr(events_ingest, "STATE", st)
    with Database(s.db_path).connection() as conn:
        items = {i["id"]: i for i in health_report.summary(s, conn)["items"]}
    # HEALTH-WARN-2620: a warning (orange, no top banner), not an error
    assert items["nvr_push"]["status"] == "warn" and items["nvr_push"]["level"] == "warning" and "nvr" not in items
    assert localize(items["nvr_push"]["label"], "en").startswith("No events are arriving")


# ---------------------------------------------------------------------------------------------- finding 2: the listener's slots

def _bindable(addr: str) -> bool:
    try:
        with socket.socket() as s:
            s.bind((addr, 0))
        return True
    except OSError:
        return False


def _connect_from(src: str, port: int) -> socket.socket:
    s = socket.socket()
    s.settimeout(5)
    s.bind((src, 0))
    s.connect(("127.0.0.1", port))
    return s


def _counted(rx, n: int, within_s: float = 5.0) -> bool:
    """The listener answers 200 BEFORE it hands the body to the receiver (the device is never kept waiting), so the count can trail
    the answer by a moment; gate 2620r1 (runner under load) read it in between and saw 0. Waits for it, never longer than `within_s`."""
    end = time.monotonic() + within_s
    while rx.messages != n and time.monotonic() < end:
        time.sleep(0.02)
    return rx.messages == n


def _post_from(src: str, port: int, path: str, body: bytes) -> int:
    with _connect_from(src, port) as s:
        s.sendall(f"POST {path} HTTP/1.0\r\nHost: x\r\nContent-Length: {len(body)}\r\n\r\n".encode() + body)
        head = s.recv(64).decode("ascii", "replace")
    return int(head.split()[1])


@pytest.mark.skipif(not _bindable("127.0.0.5"), reason="this host cannot bind 127.0.0.2-5 (needed to act as four LAN sources)")
def test_unknown_sources_cannot_take_the_slots_of_a_registered_recorder():
    """The review's probe: 4 idle connections from each of 4 other addresses held all 16 slots, and the recorder's post was cut."""
    rx = provision_push.PushReceiver("nvr-2")
    lst = provision_push.PushListener({"127.0.0.1": rx}, lambda *_: None, host="0.0.0.0", port=0)
    lst.start()
    idle: list[socket.socket] = []
    try:
        for n in range(2, 6):
            for _ in range(4):
                try:
                    idle.append(_connect_from(f"127.0.0.{n}", lst.port))
                except OSError:
                    pass  # refused at once is fine too
        time.sleep(0.5)
        assert lst._server.open_connections() <= provision_push.OPEN_SLOTS, "unknown sources share the smaller pool"
        assert _post_from("127.0.0.1", lst.port, "/SendAlarmStatus", V2_KEEPALIVE) == 200
        assert _counted(rx, 1), rx.messages
        assert lst.limited > 0 and lst.limited_recently()
    finally:
        for s in idle:
            s.close()
        lst.stop()


def test_the_request_line_and_headers_must_arrive_within_three_seconds_but_a_body_may_take_longer():
    rx = provision_push.PushReceiver("nvr-2")
    token = "b" * 32
    lst = provision_push.PushListener({}, lambda *_: None, host="127.0.0.1", port=0, tokens={token: (rx, None)})
    lst.start()
    try:
        # an idle connection (nothing sent) is closed after the header deadline, not after 10-15 s
        with socket.create_connection(("127.0.0.1", lst.port), timeout=20) as s:
            t0 = time.monotonic()
            try:
                got = s.recv(64)
            except OSError:
                got = b""
            held = time.monotonic() - t0
        assert got == b"" and held < provision_push.HEADER_DEADLINE_S + 1.5, held
        # an authenticated post whose body comes 4 s after its headers is still read (the body has the whole-request deadline)
        body = V2_KEEPALIVE
        with socket.create_connection(("127.0.0.1", lst.port), timeout=20) as s:
            s.sendall(f"POST /{token}/SendKeepalive HTTP/1.0\r\nHost: x\r\nContent-Length: {len(body)}\r\n\r\n".encode())
            time.sleep(4.0)
            s.sendall(body)
            head = s.recv(64).decode("ascii", "replace")
        assert int(head.split()[1]) == 200 and _counted(rx, 1), (head, rx.messages)
    finally:
        lst.stop()


def test_a_token_mode_recorder_address_keeps_its_slots_too(settings, monkeypatch):
    monkeypatch.setattr(provision_events.socket, "gethostbyname", lambda _h: "192.0.2.77")
    s = settings_for(settings, event_mode="push", push_port=0)  # token mode (the default)
    lst = _Listener(s, rounds=1)
    try:
        rx = provision_events._register_push(lst, None)
        assert rx is not None
        push = provision_events._PUSH
        assert push.known_address("192.0.2.77") and not push.known_address("192.0.2.78")
        assert push.route("192.0.2.77", "/SendAlarmStatus")[0] is None, "the address alone still authenticates nothing in token mode"
        provision_events.unregister_push("nvr-2")
        assert not push.known_address("192.0.2.77")
    finally:
        provision_events.stop_push()


def test_recorder_health_warns_after_load_refusals(monkeypatch):
    monkeypatch.setattr(events_ingest, "recorder_states", lambda: {"nvr-2": {"last_error": None}})
    monkeypatch.setattr(provision_events, "push_health", lambda _rid: {"silent": False, "last_message_age_s": 4.0, "limited": 7, "limited_recently": True})
    got = recorder_health.events_section("nvr-2")
    assert got["state"] == "warn" and got["error"] == "push_limited" and got["limited"] == 7
    assert localize(got, "en")["text"].startswith("The alarm server refused connections")


# ---------------------------------------------------------------------------------------------- finding 3: bounded alarm tracking

from smplwise.services.recorders import provision_isr_xml as px  # noqa: E402

NS = 'xmlns="http://www.ipc.com/ver10"'


def _status_body(levels: list[tuple[str, int]], wrapper: bool = True) -> bytes:
    """A pushed alarm status with these (kind, id) levels all active, at most 512 items per element (the parser's per-list cap)."""
    parts = []
    for start in range(0, len(levels), 512):
        chunk = levels[start:start + 512]
        by_kind: dict[str, list[int]] = {}
        for kind, ident in chunk:
            by_kind.setdefault(kind, []).append(ident)
        for kind, ids in by_kind.items():
            parts.append(f"<{kind}>" + "".join(f'<item id="{i}">true</item>' for i in ids) + f"</{kind}>")
    inner = "".join(parts)
    if wrapper:
        return f'<?xml version="1.0" encoding="UTF-8"?><config version="1.0" {NS}><alarmStatusInfo>{inner}</alarmStatusInfo></config>'.encode()
    return f'<?xml version="1.0" encoding="UTF-8"?><config version="2.0.0" {NS}><messageType>alarmStatus</messageType>{inner}</config>'.encode()


def test_alarm_item_ids_outside_1_to_4096_are_dropped_and_counted():
    body = (f'<?xml version="1.0" encoding="UTF-8"?><config version="1.0" {NS}><alarmStatusInfo>'
            '<motionAlarm><item id="1">true</item><item id="4096">true</item><item id="0">true</item>'
            '<item id="4097">true</item><item id="999999999999">true</item><item id="x">true</item></motionAlarm>'
            '<sensorAlarmIn type="boolean" id="70000">true</sensorAlarmIn><perimeterAlarm type="boolean">true</perimeterAlarm>'
            '</alarmStatusInfo></config>').encode()
    msg = px.parse_push(body)
    assert msg["status"] == {("motionAlarm", 1): True, ("motionAlarm", 4096): True, ("perimeterAlarm", None): True}
    assert msg["dropped"] == 5
    rx = provision_push.PushReceiver("nvr-2")
    rx.handle("/SendAlarmStatus", body)
    assert rx.invalid == 1 and rx.messages == 1


def test_without_the_wrapper_only_known_kinds_are_read():
    body = (f'<?xml version="1.0" encoding="UTF-8"?><config version="2.0.0" {NS}><messageType>alarmStatus</messageType>'
            '<motionAlarm><item id="2">true</item></motionAlarm><inventedKind1><item id="3">true</item></inventedKind1>'
            '<deviceAlarmStatus><diskFull>true</diskFull></deviceAlarmStatus></config>').encode()
    msg = px.parse_push(body)
    assert msg["status"] == {("motionAlarm", 2): True, ("diskFull", None): True} and msg["known"] is True
    only_unknown = (f'<?xml version="1.0" encoding="UTF-8"?><config version="2.0.0" {NS}><messageType>alarmStatus</messageType>'
                    '<inventedKind1><item id="3">true</item></inventedKind1></config>').encode()
    assert px.parse_push(only_unknown)["status"] == {} and px.parse_push(only_unknown)["known"] is False


def test_a_message_reads_at_most_1024_levels():
    kinds = ["motionAlarm", "tripwireAlarm", "perimeterAlarm", "avdAlarm"]
    levels = [(k, i) for k in kinds for i in range(1, 501)]  # 2000 levels
    msg = px.parse_push(_status_body(levels))
    assert len(msg["status"]) == px.MAX_PUSH_LEVELS == 1024 and msg["dropped"] == 2000 - 1024
    bare = px.parse_push(_status_body(levels, wrapper=False))
    assert len(bare["status"]) == 1024 and bare["dropped"] == 2000 - 1024
    rx = provision_push.PushReceiver("nvr-2")
    alerts = rx.handle("/SendAlarmStatus", _status_body(levels))
    assert len(alerts) == 1024 and rx.invalid == 1


def test_the_tracker_of_a_push_receiver_stays_bounded():
    """The review's probe: fresh ids on every message grew the tracker to 614,400 keys; each message sorted them all."""
    from smplwise.services.recorders.provision_isr import ALARM_TYPES

    kinds = sorted(ALARM_TYPES)
    rx = provision_push.PushReceiver("nvr-2")
    for m in range(40):
        levels = [(kinds[j // 4096], j % 4096 + 1) for j in range(m * 1024, (m + 1) * 1024)]
        rx.handle("/SendAlarmStatus", _status_body(levels))
    assert len(rx.tracker.active()) <= rx.tracker.MAX_ACTIVE == 4096
    assert rx.tracker.overflow == 40 * 1024 - 4096
    assert rx.invalid == 36 and rx.messages == 40  # the first four messages fit; every later one overflowed


# ---------------------------------------------------------------------------------------------- finding 5: no token in the log

def test_an_address_mode_post_to_the_token_path_never_logs_the_token(caplog):
    """The review's probe: an address-mode recorder whose NVR still posts to /<token>/SendAlarmStatus - the 404 log line carried the
    whole 32-hex token."""
    token = "0123456789abcdef0123456789ABCDEF"
    rx = provision_push.PushReceiver("nvr-2")
    lst = provision_push.PushListener({"127.0.0.1": rx}, lambda *_: None, host="127.0.0.1", port=0)  # address mode: no token table
    lst.start()
    try:
        with caplog.at_level(logging.WARNING, logger="smplwise.provision_push"):
            assert _post_from("127.0.0.1", lst.port, f"/{token}/SendAlarmStatus", V2_KEEPALIVE) == 404
            rx.unknown_path(f"/x/{'f' * 40}/{token}y")  # a longer run and a token glued to other letters
            rx.unknown_path("/" + "a" * 30 + "/" + token)  # a token that the 48-character cut would have split
    finally:
        lst.stop()
    lines = [r.getMessage() for r in caplog.records if r.name == "smplwise.provision_push"]
    assert lines[0] == "provision push (nvr-2): post to an unknown path /<token>/SendAlarmStatus (answered 404)"
    joined = "\n".join(lines)
    assert token.lower() not in joined.lower() and "0123456789abcdef" not in joined.lower() and "f" * 32 not in joined
    assert rx.unknown_paths == 3


# ---------------------------------------------------------------------------------------------- finding 6: the push-setup route

from test_provision_push_only_2590 import app_client  # noqa: E402,F401  (fixture)


def _audit_rows(settings, action: str) -> list[tuple]:
    from smplwise.db import Database

    with Database(settings.db_path).connection() as conn:
        return [tuple(r) for r in conn.execute("SELECT actor_user_id, decision, resource_type, resource_id, reason, details_json FROM audit_log "
                                               "WHERE action = ? ORDER BY rowid", (action,)).fetchall()]


def test_the_push_setup_secret_is_for_system_administrators_and_every_read_is_audited(app_client, settings):  # noqa: F811
    from conftest import as_user
    from test_admin_gate_2438 import _bind, _configure_only_role

    from smplwise.db import Database

    c, _fake = app_client
    r = c.get("/api/v1/recorders/nvr-1/push-setup")
    assert r.status_code == 200, r.text
    token_path = r.json()["path"]
    rows = _audit_rows(settings, "recorder.push_setup.read")
    assert len(rows) == 1 and rows[0][1:5] == ("allowed", "recorder", "nvr-1", None)
    assert rows[0][5] in (None, "{}", "null") and token_path.split("/")[1] not in str(rows), "the recorder id only - never the token"
    # a delegated holder of system.configure (not a system administrator) is refused, and the refusal is audited
    c.get("/api/v1/me", headers=as_user("cfg"))
    with Database(settings.db_path).connection() as conn:
        _bind(conn, "user", "dev-cfg", _configure_only_role(conn))
    r = c.get("/api/v1/recorders/nvr-1/push-setup", headers=as_user("cfg"))
    assert r.status_code == 403 and r.json()["code"] == "not_system_admin", r.text
    assert "path" not in r.json() and token_path not in r.text
    rows = _audit_rows(settings, "recorder.push_setup.read")
    assert rows[-1][:5] == ("dev-cfg", "denied", "recorder", "nvr-1", "not_system_admin")
