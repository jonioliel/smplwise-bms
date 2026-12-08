"""PROVISION-V2-2590 (second part, after the NMC capture of 2026-12-08): Provision-ISR NVRs whose own GetSupportedAPIs lists
NEITHER GetAlarmStatus NOR GetAlarmStatusInfo (both answer HTTP 400 there) send alarms only by push.

- such a device is never asked for alarm levels (no HTTP 400 every 2 s), in poll mode and in the stale fallback of push mode;
  the channel states (GetChannelInfo) still give camera offline / back online;
- the connection test warns (`events_push_only`) and health names the push-only events (details.provision_api.events);
- the push target the owner types into the NVR's alarm-server page (host, port, url path with the token, heartbeat) is shown
  to administrators with the form's limits (serverAddr 15, url 60) and whether 18091/tcp is mapped;
- the push receiver takes v2 messages tolerantly and logs an unknown body shape once, element names only.

Fixtures: tests/fixtures/provision_v2/nmc (re-typed structure of the capture; invented names, no device identity)."""
from __future__ import annotations

import dataclasses
import logging
import socket
import sys
import threading
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from smplwise.services import events_ingest, self_update
from smplwise.services.recorders import provision_events
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import provision_isr_xml as px
from smplwise.services.recorders import provision_push, registry

FIX = Path(__file__).resolve().parent / "fixtures"
sys.path.insert(0, str(FIX))
from fake_provision import FakeProvision, settings_for  # noqa: E402

NMC = FIX / "provision_v2" / "nmc"
V2 = FIX / "provision_v2"
ALARM_READS = ("GetAlarmStatus", "GetAlarmStatusInfo", "GetDeviceDetail")


def xml(name: str, base: Path = NMC) -> str:
    return (base / name).read_text(encoding="utf-8")


@pytest.fixture()
def fake() -> FakeProvision:
    pisr.clear_auth_cache()
    return FakeProvision()


def push_only_device(fake: FakeProvision) -> FakeProvision:
    """An NVR shaped like the NMC units: it lists 142 commands without the alarm-status reads, answers GetChannelInfo in its
    own shape, and answers the unlisted reads HTTP 400 with an empty body."""
    fake.answers["GetSupportedAPIs"] = xml("supported_apis_push_only.xml")
    fake.answers["GetChannelInfo"] = xml("channel_info_push_only.xml")
    fake.answers["GetAlarmServerConfig"] = xml("alarm_server_config_v2.xml")
    for command in ALARM_READS:
        fake.fail_http[command] = 400
    return fake


def make(settings, fake: FakeProvision, rid: str = "nvr-2", **extra) -> pisr.ProvisionIsrAdapter:
    return pisr.ProvisionIsrAdapter(rid, settings_for(settings, auth="basic", **extra), transport=fake.transport())


def sent(fake: FakeProvision, command: str) -> int:
    return sum(1 for h in fake.hits if h == f"POST /{command}" or h.startswith(f"POST /{command}/"))


# ---------------------------------------------------------------------------------------------- the fixtures' own shape

def test_the_nmc_api_list_has_no_alarm_status_read():
    apis = px.parse_supported_apis(xml("supported_apis_push_only.xml"))
    assert len(apis) == 142
    assert not {"GetAlarmStatus", "GetAlarmStatusInfo", "GetDeviceDetail"} & apis
    assert {"GetChannelInfo", "GetAlarmServerConfig", "SetAlarmServerConfig", "GetDiskInfo"} <= apis


def test_the_nmc_channel_info_shape_parses_with_ids_as_elements():
    got = px.parse_channel_info(xml("channel_info_push_only.xml"))
    assert [(c["channel"], c["name"], c["status"]) for c in got] == [
        (1, "Gate East", "online"), (2, "Lobby", "offline"), (3, "Parking Ramp B", "online"), (10, "Roof Plant", "online")]
    assert all(c["type"] is None for c in got), "an NVR's items carry no attribute element"


def test_the_nmc_alarm_server_form_is_read():
    got = px.parse_alarm_server(xml("alarm_server_config_v2.xml"))
    assert got["enabled"] is False and got["port"] == 80 and got["configured"] is False
    assert {"switch", "serverAddr", "serverPort", "url", "enableHeartbeat", "heartbeatInterval"} <= set(got["fields"])


# ---------------------------------------------------------------------------------------------- (a) never poll the alarm reads

def test_a_push_only_device_is_never_asked_for_alarm_levels(settings, fake, caplog):
    push_only_device(fake)
    a = make(settings, fake)
    tracker = pisr.AlarmTracker()
    with caplog.at_level(logging.INFO, logger="smplwise.provision"):
        rounds = [a.poll_events(tracker) for _ in range(5)]
    for command in ALARM_READS:
        assert sent(fake, command) == 0, f"{command} was sent"
    assert sent(fake, "GetSupportedAPIs") == 1 and sent(fake, "GetChannelInfo") == 5
    assert [(x.raw_type, x.state, x.channel) for x in rounds[0]] == [("IPCDisconnect", "active", 2)], "offline still reported"
    assert all(r == [] for r in rounds[1:])
    lines = [r.getMessage() for r in caplog.records if "only by push" in r.getMessage()]
    assert lines == ["provision (nvr-2): GetSupportedAPIs lists no alarm-status read; alarms arrive only by push (alarm server)"]


def test_a_camera_coming_back_on_a_push_only_device_is_an_edge(settings, fake):
    push_only_device(fake)
    a = make(settings, fake)
    tracker = pisr.AlarmTracker()
    a.poll_events(tracker)
    fake.answers["GetChannelInfo"] = xml("channel_info_push_only.xml").replace("<![CDATA[offline]]>", "<![CDATA[online]]>")
    assert [(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker)] == [("IPCDisconnect", "inactive", 2)]


def test_an_unknown_api_list_keeps_the_v1_alarm_read(settings, fake):
    """No list (v1 firmware: errorCode 1) is not "push only": GetAlarmStatus is read exactly as before."""
    fake.channels = {1: "online"}
    a = make(settings, fake)
    a.poll_events(pisr.AlarmTracker())
    assert sent(fake, "GetAlarmStatus") == 1 and a.push_only() is False and a.api_facts()["events"] == "poll"


def test_a_v2_list_with_an_alarm_read_is_not_push_only(settings, fake):
    fake.v2 = True
    fake.answers["GetSupportedAPIs"] = xml("supported_apis_nvr.xml", V2)
    fake.channels = {1: "online"}
    a = make(settings, fake)
    a.poll_events(pisr.AlarmTracker())
    assert a.push_only() is False and sent(fake, "GetAlarmStatusInfo") == 1


class _Listener:
    def __init__(self, s, rounds: int) -> None:
        self.settings = s
        self.recorder_id = "nvr-2"
        self.state = events_ingest.IngestState()
        self.stop = threading.Event()
        self.db = None
        self.got: list = []
        self.rounds = rounds

    def submit(self, alert):
        self.got.append(alert)
        return "queued"

    def sleep(self, s):
        self.rounds -= 1
        if self.rounds <= 0:
            self.stop.set()
        return self.stop.is_set()


def test_the_poll_loop_on_a_push_only_device_logs_no_error_and_reports_offline(settings, fake, caplog):
    push_only_device(fake)
    s = settings_for(settings, auth="basic")
    lst = _Listener(s, rounds=4)
    with caplog.at_level(logging.WARNING):
        provision_events.run_loop(lst, adapter=pisr.ProvisionIsrAdapter("nvr-2", s, transport=fake.transport()), sleep=lst.sleep)
    assert [r.getMessage() for r in caplog.records if r.levelno >= logging.WARNING] == []
    assert lst.state.last_error is None and lst.state.last_heartbeat_at and lst.state.disconnected_since is None
    assert [(x.raw_type, x.state, x.channel) for x in lst.got] == [("IPCDisconnect", "active", 2)]
    assert all(sent(fake, c) == 0 for c in ALARM_READS)


def test_the_stale_push_fallback_does_not_poll_the_alarm_reads_either(settings, fake, monkeypatch):
    push_only_device(fake)
    s = settings_for(settings, auth="basic", event_mode="push", push_port=0)
    lst = _Listener(s, rounds=3)
    try:
        provision_events.run_loop(lst, adapter=pisr.ProvisionIsrAdapter("nvr-2", s, transport=fake.transport()), sleep=lst.sleep)
    finally:
        provision_events.stop_push()
    assert sent(fake, "GetChannelInfo") >= 1, "the receiver has heard nothing: the loop falls back to polling"
    assert all(sent(fake, c) == 0 for c in ALARM_READS)


# ---------------------------------------------------------------------------------------------- health and the warning

def test_health_on_a_push_only_device_has_no_alarm_error_and_names_push(settings, fake):
    push_only_device(fake)
    a = make(settings, fake)
    a.device_info()
    h = a.read_health()
    assert "alarms" not in h.errors
    api = h.details["provision_api"]
    assert api["level"] == "v2" and api["events"] == "push" and api["alarm_read"] == "none" and api["commands"] == 142
    assert all(sent(fake, c) == 0 for c in ALARM_READS)


def test_the_connection_warning_says_push_only_from_the_cache_alone(settings, fake):
    push_only_device(fake)
    a = make(settings, fake)
    assert "events_push_only" not in [w["code"] for w in a.warnings()], "nothing known yet: no request, no warning"
    assert fake.hits == []
    a.list_channels()
    warns = {w["code"]: w for w in a.warnings()}
    assert warns["events_push_only"]["severity"] == "info" and "TCP 18091" in warns["events_push_only"]["message"]
    assert a.push_only_known() is True


def test_a_v1_device_gets_no_push_only_warning(settings, fake):
    fake.channels = {1: "online"}
    a = make(settings, fake)
    a.list_channels()
    a.supported_apis()
    assert "events_push_only" not in [w["code"] for w in a.warnings()] and a.push_only_known() is False


# ---------------------------------------------------------------------------------------------- (d) the push receiver

V2_STATUS_BARE = (b'<?xml version="1.0" encoding="UTF-8"?><config version="2.0.0" xmlns="http://www.ipc.com/ver10">'
                  b'<messageType>alarmStatus</messageType><deviceInfo><deviceName><![CDATA[Site Name 7]]></deviceName>'
                  b'<channelId>3</channelId></deviceInfo><motionAlarm type="boolean">true</motionAlarm></config>')
V2_KEEPALIVE = (b'<?xml version="1.0" encoding="UTF-8"?><config version="2.0.0" xmlns="http://www.ipc.com/ver10">'
                b'<messageType>keepalive</messageType></config>')
UNKNOWN_SHAPE = (b'<?xml version="1.0" encoding="UTF-8"?><config version="2.0.0" xmlns="http://www.ipc.com/ver10">'
                 b'<eventList><event><kind>secretKind</kind><where>Site Name 7</where></event></eventList></config>')


def test_a_v2_alarm_status_without_the_wrapper_is_read():
    msg = px.parse_push(V2_STATUS_BARE)
    assert msg["kind"] == "status" and msg["known"] is True and msg["status"] == {("motionAlarm", None): True} and msg["channel"] == 3
    rx = provision_push.PushReceiver("nvr-2")
    assert [(x.raw_type, x.state, x.channel) for x in rx.handle("/SendAlarmStatus", V2_STATUS_BARE)] == [("VMD", "active", 3)]


@pytest.mark.parametrize("word", ["keepalive", "heartbeat", "Keepalive"])
def test_v2_keepalive_words_are_heartbeats(word):
    body = V2_KEEPALIVE.replace(b"keepalive", word.encode())
    assert px.parse_push(body)["kind"] == "heartbeat"
    rx = provision_push.PushReceiver("nvr-2")
    assert rx.handle("/SendKeepalive", body) == [] and not rx.stale() and rx.unknown == 0


def test_an_unknown_body_shape_is_counted_and_its_element_names_logged_once(caplog):
    rx = provision_push.PushReceiver("nvr-2")
    with caplog.at_level(logging.WARNING, logger="smplwise.provision_push"):
        for _ in range(3):
            assert rx.handle("/SendAlarmStatus", UNKNOWN_SHAPE) == []
    assert rx.unknown == 3 and rx.invalid == 0 and not rx.stale(), "the device is talking: the push path is alive"
    lines = [r.getMessage() for r in caplog.records if r.name == "smplwise.provision_push"]
    assert lines == ["provision push (nvr-2): unknown message shape on /SendAlarmStatus; elements: config, eventList, event, kind, where"]
    assert "secretKind" not in lines[0] and "Site Name" not in lines[0]


def test_an_alarm_status_message_with_nothing_readable_is_logged_once_too(caplog):
    body = UNKNOWN_SHAPE.replace(b"<eventList>", b"<messageType>alarmStatus</messageType><eventList>")
    rx = provision_push.PushReceiver("nvr-2")
    with caplog.at_level(logging.WARNING, logger="smplwise.provision_push"):
        rx.handle("/SendAlarmStatus", body)
        rx.handle("/SendAlarmStatus", body)
    assert rx.unknown == 2
    assert len([r for r in caplog.records if "unknown message shape" in r.getMessage()]) == 1


def test_a_body_that_is_not_xml_stays_invalid():
    rx = provision_push.PushReceiver("nvr-2")
    assert rx.handle("/SendAlarmStatus", b"not xml") == [] and rx.invalid == 1 and rx.unknown == 0


def _post(port: int, path: str, body: bytes) -> int:
    with socket.create_connection(("127.0.0.1", port), timeout=5) as s:
        s.sendall(f"POST {path} HTTP/1.0\r\nHost: x\r\nContent-Length: {len(body)}\r\n\r\n".encode() + body)
        head = s.recv(64).decode("ascii", "replace")
    return int(head.split()[1])


def test_an_authenticated_post_to_an_unknown_path_is_404_and_logged_once_without_the_token(caplog):
    rx = provision_push.PushReceiver("nvr-2")
    token = "a" * 32
    lst = provision_push.PushListener({}, lambda *_: None, host="127.0.0.1", port=0, tokens={token: (rx, None)})
    lst.start()
    try:
        with caplog.at_level(logging.WARNING, logger="smplwise.provision_push"):
            assert _post(lst.port, f"/{token}/SendAlarmInfo", V2_KEEPALIVE) == 404
            assert _post(lst.port, f"/{token}/SendAlarmInfo", V2_KEEPALIVE) == 404
            assert _post(lst.port, f"/{token}/SendAlarmStatus", V2_STATUS_BARE) == 200
    finally:
        lst.stop()
    assert rx.unknown_paths == 2 and rx.messages == 1
    lines = [r.getMessage() for r in caplog.records if r.name == "smplwise.provision_push"]
    assert lines == ["provision push (nvr-2): post to an unknown path /SendAlarmInfo (answered 404)"]
    assert token not in lines[0]


# ---------------------------------------------------------------------------------------------- (b) the push target

def test_push_setup_with_a_configured_address_fits_the_nvr_form(settings, monkeypatch):
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    s = settings_for(settings, push_advertise_host="192.0.2.40", push_advertise_port=18091, event_mode="push")
    got = provision_events.push_setup(s, "nvr-2", push_only=True)
    token = provision_events.push_token(s, "nvr-2")
    assert got["path"] == f"/{token}/SendAlarmStatus" and got["path_length"] == 49 and got["path_fits"] and got["path_max"] == 60
    assert got["host"] == "192.0.2.40" and got["host_fits"] and got["host_source"] == "configured" and got["host_max"] == 15
    assert got["port"] == 18091 and got["port_source"] == "configured" and got["port_fits"]
    assert got["heartbeat_s"] == 30 and got["auth"] == "token" and got["event_mode"] == "push" and got["push_only"] is True
    assert got["port_mapping"] == "unknown" and got["listening"] is False and got["received"] is None


def test_a_host_name_does_not_fit_the_ipv4_only_server_address(settings, monkeypatch):
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    got = provision_events.push_setup(settings_for(settings, push_advertise_host="homeassistant.local"), "nvr-2")
    assert got["host"] == "homeassistant.local" and got["host_fits"] is False


@pytest.mark.parametrize(("network", "state", "port"), [
    ({"18091/tcp": None}, "not_mapped", 18091),
    ({"18091/tcp": 28091}, "mapped", 28091),
    ({}, "unknown", 18091),
])
def test_the_add_on_port_mapping_is_read_from_the_supervisor(settings, monkeypatch, network, state, port):
    calls: list[tuple[str, str]] = []

    def call(s, method, path, **kw):
        calls.append((method, path))
        return self_update.Reply(kind="ok", status=200, data={"network": network})

    monkeypatch.setattr(self_update, "configured", lambda s: True)
    monkeypatch.setattr(self_update, "call", call)
    s = dataclasses.replace(settings_for(settings, push_advertise_host="192.0.2.40"), in_addon=True)
    got = provision_events.push_setup(s, "nvr-2")
    assert got["port_mapping"] == state and got["port"] == port
    assert ("GET", self_update.P_INFO) in calls and all(m == "GET" for m, _p in calls), "reads only"


def test_push_setup_sends_nothing_to_the_device(settings, fake, monkeypatch):
    push_only_device(fake)
    fake.install(monkeypatch)
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    provision_events.push_setup(settings_for(settings, push_advertise_host="192.0.2.40"), "nvr-2")
    assert fake.hits == [] and fake.writes == []


# ---------------------------------------------------------------------------------------------- the route

@pytest.fixture()
def app_client(settings, fake, monkeypatch):
    from smplwise.main import create_app

    push_only_device(fake)
    fake.channels = {1: "online"}
    fake.install(monkeypatch)
    monkeypatch.setitem(registry.VENDORS, "provision_isr", pisr.ProvisionIsrAdapter)
    monkeypatch.setattr(self_update, "configured", lambda s: False)
    s = settings_for(settings, auth="basic", push_advertise_host="192.0.2.40")
    with TestClient(create_app(s)) as c:
        yield c, fake


def test_the_route_gives_the_push_target_to_an_administrator_without_caching(app_client):
    c, fake = app_client
    writes_before = list(fake.writes)
    r = c.get("/api/v1/recorders/nvr-1/push-setup")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["recorder_id"] == "nvr-1" and body["path"].endswith("/SendAlarmStatus") and body["path_fits"] is True
    assert body["host"] == "192.0.2.40" and body["host_fits"] is True
    assert "no-store" in r.headers.get("cache-control", "")
    assert fake.writes == writes_before, "nothing is written to the device"


def test_the_route_is_404_for_an_unknown_recorder(app_client):
    c, _fake = app_client
    assert c.get("/api/v1/recorders/nvr-9/push-setup").status_code == 404


def test_the_route_refuses_another_vendor(client):
    r = client.get("/api/v1/recorders/nvr-1/push-setup")
    assert r.status_code == 409 and r.json()["code"] == "nvr_not_supported"
