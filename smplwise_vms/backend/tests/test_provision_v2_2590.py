"""PROVISION-V2-2590: Provision-ISR API v2 reads behind the device's own GetSupportedAPIs (fake device + synthetic fixture XML in
tests/fixtures/provision_v2; no real unit).

- the capability probe: once per connection, cached, asked again after a reconnect or a firmware change; v1 when unknown;
- events: GetAlarmStatusInfo on a v2 device (deviceAlarmStatus, chlOfflineAlarm / chlVideoLoss, smart alarms with ids) into the
  AlarmTracker / ParsedAlert vocabulary; GetAlarmStatus refused with a device error -> GetAlarmStatusInfo in the same round;
  the device errorCode and its name in the log line;
- channel names in one GetChannelInfo call; health disk alarms from deviceAlarmStatus;
- a v1 device (no GetSupportedAPIs) keeps exactly its v1 reads; no write command is ever sent."""
from __future__ import annotations

import logging
import sys
import threading
from pathlib import Path

import pytest

from smplwise.errors import ApiError
from smplwise.services import events_ingest
from smplwise.services.events_ingest import normalize_type
from smplwise.services.recorders import provision_events
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import provision_isr_xml as px

FIX = Path(__file__).resolve().parent / "fixtures"
sys.path.insert(0, str(FIX))
from fake_provision import FakeProvision, settings_for  # noqa: E402

V2 = FIX / "provision_v2"


def xml(name: str) -> str:
    return (V2 / name).read_text(encoding="utf-8")


@pytest.fixture()
def fake() -> FakeProvision:
    pisr.clear_auth_cache()
    return FakeProvision()


def make(settings, fake: FakeProvision, rid: str = "nvr-2", **extra) -> pisr.ProvisionIsrAdapter:
    return pisr.ProvisionIsrAdapter(rid, settings_for(settings, auth="basic", **extra), transport=fake.transport())


def v2_device(fake: FakeProvision) -> FakeProvision:
    """An NVR on v2.1 firmware: it lists its commands (fixture) and answers the v2 reads."""
    fake.v2 = True
    fake.answers["GetSupportedAPIs"] = xml("supported_apis_nvr.xml")
    return fake


def sent(fake: FakeProvision, command: str) -> int:
    return sum(1 for h in fake.hits if h == f"POST /{command}" or h.startswith(f"POST /{command}/"))


# ---------------------------------------------------------------------------------------------- parsers (fixture XML)

def test_supported_apis_fixture_parses():
    apis = px.parse_supported_apis(xml("supported_apis_nvr.xml"))
    assert {"GetAlarmStatusInfo", "GetChannelInfo", "GetAlarmStatus", "GetChannelList"} <= apis and len(apis) == 16


def test_alarm_status_info_reads_device_alarms_channels_and_smart_ids():
    got = px.parse_alarm_status_v2(xml("alarm_status_info_active.xml"))
    assert got == {("diskFull", None): True, ("diskRWError", 1): False, ("diskRWError", 2): True, ("illegalAccess", None): True,
                   ("motionAlarm", 3): True, ("perimeterAlarm", 2): True, ("chlOfflineAlarm", 5): True}
    assert "FAKEDISK" not in repr(got), "a disk serial is never read"
    assert not any(k == "sensorAlarmOut" for k, _ in got), "alarmOutStatusInfo (outputs the device drives) is not an alarm"


def test_alarm_status_info_without_the_element_is_an_empty_reading_not_an_error():
    assert px.parse_alarm_status_v2(xml("alarm_status_info_idle.xml")) == {}
    with pytest.raises(Exception):
        px.parse_alarm_status_v2("<deviceInfo/>")  # not a config document
    with pytest.raises(Exception):
        px.parse_alarm_status(xml("alarm_status_info_idle.xml"))  # the v1 parser stays strict


def test_channel_info_fixture_never_returns_an_address():
    got = px.parse_channel_info(xml("channel_info_nvr.xml"))
    assert [(c["channel"], c["name"], c["status"], c["type"]) for c in got] == [
        (1, "Front Gate", "online", None), (2, "Lobby", "videoOn", None), (3, "Parking", "offline", None), (16, None, "videoLoss", None)]
    assert "192.0.2" not in repr(got)


def test_error_codes_of_the_v2_table_are_named():
    assert px.ERROR_CODES[3] == "invalid_xml_content" and px.ERROR_CODES[15] == "missing_parameters" and px.ERROR_CODES[79] == "internal_error"


# ---------------------------------------------------------------------------------------------- capability probe

def test_v1_device_keeps_its_v1_reads(settings, fake):
    """The 1.4.7 unit: GetSupportedAPIs answers errorCode 1 once; GetAlarmStatus + GetChannelList as before; no v2 read."""
    fake.alarms = {("motionAlarm", 1): True}
    a = make(settings, fake)
    tracker = pisr.AlarmTracker()
    first = {(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker)}
    assert first == {("VMD", "active", 1), ("IPCDisconnect", "active", 3), ("IPCDisconnect", "active", 4)}
    make(settings, fake).poll_events(pisr.AlarmTracker())  # a second adapter (another request / thread): the answer is cached
    assert sent(fake, "GetSupportedAPIs") == 1
    assert sent(fake, "GetAlarmStatus") == 2 and sent(fake, "GetChannelList") == 2
    assert sent(fake, "GetAlarmStatusInfo") == 0 and sent(fake, "GetChannelInfo") == 0
    assert a.api_facts() == {"level": "v1", "api_version": "1.7", "commands": None, "v2_reads": [], "alarm_read": "GetAlarmStatus", "events": "poll"}
    assert fake.writes == []


def test_v2_device_uses_the_v2_reads_it_lists(settings, fake):
    v2_device(fake)
    fake.alarms = {("motionAlarm", 2): True}
    a = make(settings, fake)
    alerts = {(x.raw_type, x.state, x.channel) for x in a.poll_events(pisr.AlarmTracker())}
    # channel 3 offline and 4 video loss come from the device's own chlOfflineAlarm / chlVideoLoss
    assert alerts == {("VMD", "active", 2), ("IPCDisconnect", "active", 3), ("IPCDisconnect", "active", 4)}
    assert sent(fake, "GetAlarmStatusInfo") == 1 and sent(fake, "GetAlarmStatus") == 0
    assert sent(fake, "GetChannelList") == 0 and sent(fake, "GetChannelInfo") == 0, "native offline: no channel read this round"
    facts = a.api_facts()
    assert facts["level"] == "v2" and facts["commands"] == 16 and facts["v2_reads"] == ["GetAlarmStatusInfo", "GetChannelInfo"]
    assert facts["alarm_read"] == "GetAlarmStatusInfo" and fake.writes == []


def test_probe_is_asked_again_after_a_reconnect_or_a_firmware_change(settings, fake):
    v2_device(fake)
    a = make(settings, fake)
    a.device_info()
    assert a.api_level() == "v2" and a.api_level() == "v2" and sent(fake, "GetSupportedAPIs") == 1
    a.invalidate_support()  # what the event loop does after a lost connection
    assert a.api_level() == "v2" and sent(fake, "GetSupportedAPIs") == 2
    fake.firmware = "1.4.13.99999B260101"
    fake.answers.pop("GetSupportedAPIs")  # the new firmware does not list its commands
    fake.v2 = False
    a.device_info(refresh=True)  # the health monitor reads the device again: another firmware
    assert a.api_level() == "v1" and sent(fake, "GetSupportedAPIs") == 3


def test_an_inconclusive_probe_is_v1_for_a_short_while(settings, fake, monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(pisr, "_monotonic", lambda: clock[0])
    fake.fail["GetSupportedAPIs"] = 79  # internal error: not "unknown command"
    a = make(settings, fake)
    assert a.api_level() == "v1"
    clock[0] += pisr.SUPPORT_SOFT_TTL_S - 1
    assert a.api_level() == "v1" and sent(fake, "GetSupportedAPIs") == 1
    clock[0] += 2
    del fake.fail["GetSupportedAPIs"]
    v2_device(fake)
    assert a.api_level() == "v2" and sent(fake, "GetSupportedAPIs") == 2


def test_the_event_loop_forgets_the_api_list_after_a_lost_connection(settings, fake):
    v2_device(fake)
    s = settings_for(settings, auth="basic")
    ad = pisr.ProvisionIsrAdapter("nvr-2", s, transport=fake.transport())
    lst = _Listener(s, rounds=4)
    orig = lst.sleep

    def step(sec):
        fake.down = lst.rounds == 3  # round 2 loses the connection, round 3 is back
        return orig(sec)

    provision_events.run_loop(lst, adapter=ad, sleep=step)
    assert sent(fake, "GetSupportedAPIs") == 2, "asked once at the start and once after the reconnect"


# ---------------------------------------------------------------------------------------------- events: fallback and edges

def test_get_alarm_status_device_error_falls_back_to_get_alarm_status_info(settings, fake, caplog):
    """The NMC symptom: GetSupportedAPIs unknown, GetAlarmStatus refused with a device error -> GetAlarmStatusInfo the same round,
    then only GetAlarmStatusInfo (the refused read is skipped for a while; the refusal is logged once, with its errorCode)."""
    fake.v2 = True  # answers the v2 reads, but its API list is not readable
    fake.fail["GetSupportedAPIs"] = 3
    fake.fail["GetAlarmStatus"] = 3
    fake.alarms = {("motionAlarm", 2): True}
    a = make(settings, fake)
    tracker = pisr.AlarmTracker()
    with caplog.at_level(logging.WARNING, logger="smplwise.provision"):
        first = {(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker, channels=False)}
        fake.alarms = {}
        second = {(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker, channels=False)}
    assert ("VMD", "active", 2) in first and ("VMD", "inactive", 2) in second
    assert sent(fake, "GetAlarmStatus") == 1 and sent(fake, "GetAlarmStatusInfo") == 2
    refusals = [r.getMessage() for r in caplog.records if "GetAlarmStatus refused" in r.getMessage()]
    assert len(refusals) == 1 and "errorCode 3 invalid_xml_content" in refusals[0] and "trying GetAlarmStatusInfo" in refusals[0]
    assert a.api_facts()["alarm_read"] == "GetAlarmStatusInfo"


def test_a_failed_document_in_a_200_answer_also_falls_back(settings, fake):
    fake.v2 = True
    fake.answers["GetAlarmStatus"] = xml("failed_invalid_xml_content.xml")  # 200 + status="failed" (ODM firmware)
    fake.alarms = {("motionAlarm", 1): True}
    fake.channels = {1: "online"}
    alerts = make(settings, fake).poll_events(pisr.AlarmTracker(), channels=False)
    assert [(x.raw_type, x.channel) for x in alerts] == [("VMD", 1)]


@pytest.mark.parametrize("http", [500, 404])
def test_an_http_error_without_a_body_falls_back_too(settings, fake, http):
    fake.v2 = True
    fake.fail_http["GetAlarmStatus"] = http
    fake.alarms = {("motionAlarm", 4): True}
    fake.channels = {4: "online"}
    assert [(x.raw_type, x.channel) for x in make(settings, fake).poll_events(pisr.AlarmTracker(), channels=False)] == [("VMD", 4)]


def test_both_reads_refused_raises_the_first_with_its_device_code(settings, fake):
    fake.fail["GetAlarmStatus"] = 3  # a v1 device (GetAlarmStatusInfo answers errorCode 1)
    a = make(settings, fake)
    with pytest.raises(ApiError) as e:
        a.poll_events(pisr.AlarmTracker())
    assert e.value.code == "source_error" and e.value.details["op"] == "GetAlarmStatus" and e.value.details["device_code"] == 3
    assert pisr.error_summary(e.value) == "source_error (GetAlarmStatus, HTTP 400, errorCode 3 invalid_xml_content)"


@pytest.mark.parametrize("code", [9, 10])
def test_refused_credentials_never_fall_back(settings, fake, code):
    fake.v2 = True
    fake.fail["GetAlarmStatus"] = code
    with pytest.raises(ApiError) as e:
        make(settings, fake).poll_events(pisr.AlarmTracker())
    assert e.value.code == "source_forbidden" and sent(fake, "GetAlarmStatusInfo") == 0


def test_a_v2_alarm_read_refused_falls_back_to_v1(settings, fake):
    v2_device(fake)
    fake.fail["GetAlarmStatusInfo"] = 79
    fake.alarms = {("motionAlarm", 2): True}
    fake.channels = {2: "online"}
    alerts = make(settings, fake).poll_events(pisr.AlarmTracker(), channels=False)
    assert [(x.raw_type, x.channel) for x in alerts] == [("VMD", 2)] and sent(fake, "GetAlarmStatus") == 1


def test_edges_from_successive_alarm_status_info_reads(settings, fake):
    """Fixture reads in a row: what is on in the first read is active; what disappears from a later read is inactive (v2 reports
    only the alarms that are on). Device alarms have no channel and land in the storage / system vocabulary."""
    v2_device(fake)
    a = make(settings, fake)
    tracker = pisr.AlarmTracker()
    fake.answers["GetAlarmStatusInfo"] = xml("alarm_status_info_active.xml")
    first = {(x.raw_type, x.state, x.channel, x.raw_tags["kind"], x.raw_tags.get("disk")) for x in a.poll_events(tracker)}
    assert first == {("diskfull", "active", None, "diskFull", None), ("diskerror", "active", None, "diskRWError", "2"),
                     ("illaccess", "active", None, "illegalAccess", None), ("VMD", "active", 3, "motionAlarm", None),
                     ("fielddetection", "active", 2, "perimeterAlarm", None), ("IPCDisconnect", "active", 5, "chlOfflineAlarm", None)}
    assert sent(fake, "GetChannelInfo") == 0 and sent(fake, "GetChannelList") == 0, "the device reports offline channels itself"
    fake.answers["GetAlarmStatusInfo"] = xml("alarm_status_info_cleared.xml")
    second = {(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker)}
    assert second == {("diskfull", "inactive", None), ("diskerror", "inactive", None), ("illaccess", "inactive", None),
                      ("fielddetection", "inactive", 2), ("IPCDisconnect", "inactive", 5)}
    fake.answers["GetAlarmStatusInfo"] = xml("alarm_status_info_idle.xml")
    assert {(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker)} == {("VMD", "inactive", 3)}
    assert a.poll_events(tracker) == []
    norm = {k: normalize_type(events_ingest.ParsedAlert(raw_type=k, state="active", channel=None, dyn_channel=None, device_time="",
                                                          description="", target="", active_post_count=0))
            for k in ("diskfull", "diskerror", "illaccess", "ipconflict")}
    assert norm == {"diskfull": ("storage", "critical"), "diskerror": ("storage", "critical"), "illaccess": ("system", "alert"),
                    "ipconflict": ("system", "critical")}


def test_device_alarms_on_a_camera_are_not_channel_one(settings, fake):
    v2_device(fake)
    fake.kind = "ipc"
    fake.device_alarms = {"noDisk": True}
    fake.alarms = {("motionAlarm", 1): True}
    got = {(x.raw_type, x.channel) for x in make(settings, fake).poll_events(pisr.AlarmTracker())}
    assert got == {("diskerror", None), ("VMD", 1)}


def test_derived_offline_still_works_on_a_v2_device_without_native_offline(settings, fake):
    v2_device(fake)
    fake.channels = {1: "online", 2: "online"}
    a = make(settings, fake)
    tracker = pisr.AlarmTracker()
    assert a.poll_events(tracker) == []
    assert sent(fake, "GetChannelInfo") == 1 and sent(fake, "GetChannelList") == 0
    fake.answers["GetChannelInfo"] = xml("channel_info_nvr.xml")  # channel 3 offline, 16 video loss
    fake.answers["GetAlarmStatusInfo"] = xml("alarm_status_info_idle.xml")  # the device does not flag the offline camera
    got = {(x.raw_type, x.state, x.channel) for x in a.poll_events(tracker)}
    assert got == {("IPCDisconnect", "active", 3), ("IPCDisconnect", "active", 16)}


# ---------------------------------------------------------------------------------------------- channels and health

def test_channel_names_in_one_get_channel_info_call(settings, fake):
    v2_device(fake)
    fake.answers["GetChannelInfo"] = xml("channel_info_nvr.xml")
    chans = make(settings, fake).list_channels()
    assert [(c.source_ref, c.name, c.online) for c in chans] == [
        ("1", "Front Gate", True), ("2", "Lobby", True), ("3", "Parking", False), ("16", "ערוץ 16", False)]
    assert sent(fake, "GetChannelInfo") == 1 and sent(fake, "GetChannelList") == 0 and sent(fake, "GetImageOsdConfig") == 0
    assert "192.0.2" not in repr(chans)


def test_v1_channel_names_are_unchanged(settings, fake):
    chans = make(settings, fake).list_channels()
    assert [(c.source_ref, c.name, c.online) for c in chans] == [
        ("1", "Entrance", True), ("2", "Parking", True), ("3", "ערוץ 3", False), ("4", "ערוץ 4", False)]
    assert sent(fake, "GetChannelInfo") == 0


def test_get_channel_info_refused_falls_back_to_the_v1_list_and_is_not_asked_every_round(settings, fake, caplog):
    v2_device(fake)
    fake.fail["GetChannelInfo"] = 3
    a = make(settings, fake)
    with caplog.at_level(logging.WARNING, logger="smplwise.provision"):
        assert [c.name for c in a.list_channels()][:2] == ["Entrance", "Parking"]
        a.list_channels()
    assert sent(fake, "GetChannelInfo") == 1 and sent(fake, "GetChannelList") == 2
    assert sum("GetChannelInfo refused" in r.getMessage() for r in caplog.records) == 1


def test_health_disk_alarms_from_device_alarm_status(settings, fake):
    v2_device(fake)
    fake.device_alarms = {"diskFull": True, "hddPullOut": False, "diskRWError": [False, True], "illegalAccess": True}
    a = make(settings, fake)
    assert a.health().online  # recorder_health: health() first, then read_health() on the same adapter
    r = a.read_health()
    assert r.disk_alarms == ("diskFull", "diskRWError"), "only disk alarms; illegal access is an event, not a disk state"
    assert r.details == {"provision_api": {"level": "v2", "api_version": "1.7", "commands": 16,
                                           "v2_reads": ["GetAlarmStatusInfo", "GetChannelInfo"], "alarm_read": "GetAlarmStatusInfo", "events": "poll"}}
    assert {c.channel: c.connected for c in r.channels}[3] is False and "alarms" not in r.errors
    assert sent(fake, "GetAlarmStatus") == 0 and fake.writes == []


def test_health_on_v1_reads_get_alarm_status_as_before(settings, fake):
    r = make(settings, fake).read_health()
    assert r.disk_alarms == () and r.details["provision_api"]["level"] == "v1"
    assert sent(fake, "GetAlarmStatus") == 1 and sent(fake, "GetAlarmStatusInfo") == 0


# ---------------------------------------------------------------------------------------------- the log line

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


def test_event_loop_warning_names_the_device_error(settings, fake, caplog):
    fake.fail["GetAlarmStatus"] = 3  # v1 device: both alarm reads refused
    s = settings_for(settings, auth="basic")
    lst = _Listener(s, rounds=1)
    with caplog.at_level(logging.WARNING, logger="smplwise.provision_events"):
        provision_events.run_loop(lst, adapter=pisr.ProvisionIsrAdapter("nvr-2", s, transport=fake.transport()), sleep=lst.sleep)
    lines = [r.getMessage() for r in caplog.records if r.name == "smplwise.provision_events"]
    assert lines == ["provision events (nvr-2): source_error (GetAlarmStatus, HTTP 400, errorCode 3 invalid_xml_content) (retry in 5s)"]
    assert "provision-nvr.test" not in lines[0] and "fake-pass" not in lines[0]


def test_a_device_refusing_both_alarm_reads_keeps_naming_get_alarm_status(settings, fake):
    """Round after round the raised error is the v1 read's (the one a v1 device must answer), never the v2 'unknown command'."""
    fake.fail["GetAlarmStatus"] = 3
    a = make(settings, fake)
    for _ in range(3):
        with pytest.raises(ApiError) as e:
            a.poll_events(pisr.AlarmTracker())
        assert e.value.details["op"] == "GetAlarmStatus" and e.value.details["device_code"] == 3
    del fake.fail["GetAlarmStatus"]
    fake.alarms = {("motionAlarm", 1): True}
    assert ("VMD", 1) in {(x.raw_type, x.channel) for x in a.poll_events(pisr.AlarmTracker())}, "recovers as soon as it answers"


def test_a_probe_made_before_the_firmware_was_read_is_stamped_later(settings, fake):
    """The event loop probes before it reads GetDeviceInfo; the health monitor's refresh stamps the firmware on that answer, so a
    later firmware change is still noticed (and a refresh with the same firmware asks nothing)."""
    v2_device(fake)
    make(settings, fake).api_level()  # no device info read yet
    h = make(settings, fake)
    h.device_info(refresh=True)
    assert h.api_level() == "v2" and sent(fake, "GetSupportedAPIs") == 1
    h.device_info(refresh=True)
    assert h.api_level() == "v2" and sent(fake, "GetSupportedAPIs") == 1
    fake.firmware = "1.4.13.99999B260101"
    h.device_info(refresh=True)
    assert h.api_level() == "v2" and sent(fake, "GetSupportedAPIs") == 2
