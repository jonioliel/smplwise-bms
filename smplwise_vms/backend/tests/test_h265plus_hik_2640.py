"""H265PLUS-HIK-2640: H.265+ / H.264+ (Hikvision smart codec) for cameras behind a Hikvision recorder whose capability document does not
name smart codec - FAKE DEVICES AND SAVED READS ONLY, nothing here talks to a real unit.

The lab survey of 2026-12-13 (read-only, Arx 2.63.2): the recorder (DS-7616NXI-K2(D), V4.84.101) carries `<SmartCodec>` in the stream
document of all 24 camera streams (none on the 8 door-station streams), but its proxy capability document names no smart codec, so all
32 options said `smart_codec: false` and a write of `smart_codec: true` was refused `field_not_supported`. The fixture
(tests/fixtures/hikvision_lab_h265plus_2640.json) holds Arx's own answers for one camera (main + sub) and one door station, redacted,
plus the smallest ISAPI documents that parse to exactly those answers (reconstructed: the raw documents were never readable).

Covered: offered from the stream block (under the codec the stream runs now only), refused when the capability document lists or
refuses it, the write XML for on and off, smart codec ON written alone, the locks, the verify-after-write mismatch (known code, Hebrew,
no retry, nothing half-written, the offer withdrawn), the batch notes, the write switch, and Provision-ISR unchanged."""
from __future__ import annotations

import dataclasses
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from nvr_batch_helpers import fast_unknown, quiet_alert_stream, wait_done  # noqa: F401
from test_nvr_stream_write import camera_ids, ready, with_nvr

from smplwise.errors import ApiError
from smplwise.main import create_app
from smplwise.services import nvr, nvr_batch, nvr_encoding_batch as enc, nvr_settings
from smplwise.services.recorders import provision_isr as pisr

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_devices import FakeDevices  # noqa: E402
from fake_provision import settings_for  # noqa: E402
from fake_provision_nmc import FakeProvisionNmc  # noqa: E402

LAB = json.loads((Path(__file__).resolve().parent / "fixtures" / "hikvision_lab_h265plus_2640.json").read_text(encoding="utf-8"))
PREVIEW = "/api/v1/nvr/encoding-batches/preview"
START = "/api/v1/nvr/encoding-batches"
ROLE_REF = {"camera_main": "1301", "camera_sub": "1302", "door_station_main": "1101"}
LOCKS = {"smart_codec": ["gop", "bitrate_mode", "quality"]}
NOT_ON_264 = "המקליט לא קיבל את השינוי: H.264+ לא הופעל, וההגדרות נשארו כפי שהיו."


def lab_options(role: str) -> dict:
    """The options the service hands on: the adapter's parse of the (reconstructed) lab document + the adapter's `source`."""
    return {**nvr.parse_stream_capabilities(LAB["capabilities_xml"][ROLE_REF[role]]), "source": "proxy_capabilities"}


def lab_reading(role: str, **changes) -> dict:
    el = nvr.slice_stream_element(LAB["streaming_xml"], ROLE_REF[role])
    assert el is not None
    if changes:
        el = nvr.stream_document(el, changes)
    return nvr.parse_stream_element(el)


def effective(role: str, reading: dict | None = None) -> dict:
    return nvr_settings.effective_options("nvr-1", ROLE_REF[role], lab_options(role), reading or lab_reading(role))


# ------------------------------------------------------------------------------------------------ the lab fixture is faithful

@pytest.mark.parametrize("role", list(ROLE_REF))
def test_the_reconstructed_lab_documents_parse_to_exactly_the_answers_arx_gave_on_the_lab(role):
    got = lab_options(role)
    assert {k: got[k] for k in LAB["options"][role]} == LAB["options"][role], "every key Arx 2.63.2 answered, value for value"
    assert (got["smart_codec_cap"], got["smart_codec_source"]) == ("silent", None), "the lab document names no smart codec"
    reading = lab_reading(role)
    assert {k: reading[k] for k in LAB["readings"][role]} == LAB["readings"][role], "the stream reading, field for field (etag aside)"
    assert LAB["lab_summary"] == {"streams": 32, "with_smart_block": 24, "options_smart_codec_true": 0, "options_source": ["proxy_capabilities"]}


# ------------------------------------------------------------------------------------------------ what the capability document says

VIDEO = '<videoCodecType opt="H.264,H.265">H.264</videoCodecType><videoQualityControlType opt="CBR,VBR">VBR</videoQualityControlType>'


def caps(video_tail: str = "", outside: str = "") -> str:
    return f'<StreamingChannel version="2.0" xmlns="http://www.isapi.org/ver20/XMLSchema"><id>101</id><Video>{VIDEO}{video_tail}</Video>{outside}</StreamingChannel>'


@pytest.mark.parametrize("doc, statement, offered", [
    (caps('<SmartCodec><enabled opt="true,false">false</enabled></SmartCodec>'), "listed", True),
    (caps("<SmartCodec><enabled>false</enabled></SmartCodec>"), "listed", True),  # no opt list: presence is the offer, as before 2.64
    (caps("<SmartCodec/>"), "listed", True),
    (caps('<SmartCodec><enabled opt="false">false</enabled></SmartCodec>'), "refused", False),  # explicit options that leave "on" out
    (caps(outside="<isSupportSmartCodec>false</isSupportSmartCodec>"), "refused", False),
    (caps(outside="<isSupportSmartCodec>true</isSupportSmartCodec>"), "unclear", False),  # named in a shape Arx does not read: no guess
    (caps(outside='<SmartCodec><enabled opt="true,false">false</enabled></SmartCodec>'), "unclear", False),
    (caps(), "silent", False),
])
def test_the_capability_document_decides_whenever_it_names_smart_codec(doc, statement, offered):
    o = nvr.parse_stream_capabilities(doc)
    assert (o["smart_codec_cap"], o["smart_codec"]) == (statement, offered)
    assert o["locks"] == (LOCKS if offered else {})
    assert o["smart_codec_source"] == ("capabilities" if offered else None)
    on_block = lab_reading("camera_main")
    after = nvr_settings.effective_options("nvr-1", "101", o, on_block)
    if statement == "silent":
        assert after["smart_codec"] is True and after["smart_codec_source"] == "stream", "only a silent document lets the stream speak"
    else:
        assert after is o, "a document that lists, refuses or names smart codec in another shape keeps its own answer"
        if not offered:
            with pytest.raises(ApiError) as e:
                nvr_settings.validate_changes(on_block, after, {"smart_codec": True})
            assert e.value.code == "field_not_supported", "keep refusing"


# ------------------------------------------------------------------------------------------------ offered from the stream block

@pytest.mark.parametrize("role", ["camera_main", "camera_sub"])
def test_a_camera_stream_with_the_block_is_offered_smart_codec_under_the_codec_it_runs_now_only(role):
    o = effective(role)
    assert (o["smart_codec"], o["smart_codec_by_codec"], o["locks"], o["smart_codec_source"], o["smart_codec_cap"]) == \
        (True, {"H.264": True, "H.265": False}, LOCKS, "stream", "silent")
    assert nvr_settings.smart_offered(o, "H.264") and not nvr_settings.smart_offered(o, "H.265"), "H.264+ now; H.265+ not proven yet"
    assert lab_options(role)["smart_codec"] is False, "the adapter's own (cached) options are not touched"
    on265 = effective(role, lab_reading(role, codec="H.265"))
    assert on265["smart_codec_by_codec"] == {"H.264": False, "H.265": True}, "after a verified switch to H.265 the stream's own document offers H.265+"


def test_a_door_station_without_the_block_is_not_offered_and_its_options_are_the_same_object():
    opts = lab_options("door_station_main")
    reading = lab_reading("door_station_main")
    assert reading["smart_codec"] is None and "smart_codec" in reading["fields"]
    assert nvr_settings.effective_options("nvr-1", "1101", opts, reading) is opts
    with pytest.raises(ApiError) as e:
        nvr_settings.validate_changes(reading, opts, {"smart_codec": True})
    assert e.value.code == "field_not_supported"


def test_mjpeg_or_an_unknown_codec_gets_no_inferred_smart_codec():
    o = lab_options("camera_main")
    reading = {**lab_reading("camera_main"), "codec": "MJPEG"}
    assert nvr_settings.effective_options("nvr-1", "1301", o, reading) is o


# ------------------------------------------------------------------------------------------------ the write check

def test_validation_of_smart_codec_offered_from_the_stream():
    cur = lab_reading("camera_main")
    o = effective("camera_main")
    assert nvr_settings.validate_changes(cur, o, {"smart_codec": True})[:2] == ({"smart_codec": True}, {"smart_codec": [False, True]})
    for locked in ({"smart_codec": True, "quality": 75}, {"smart_codec": True, "bitrate_mode": "CBR"}):
        with pytest.raises(ApiError) as e:
            nvr_settings.validate_changes(cur, o, locked)
        assert (e.value.code, e.value.details["field"], e.value.details["by"]) == ("field_locked", next(k for k in locked if k != "smart_codec"), "smart_codec")
    with pytest.raises(ApiError) as e:  # ON together with another change: never half of a change on the device
        nvr_settings.validate_changes(cur, o, {"smart_codec": True, "resolution": "1920x1080"})
    assert e.value.code == "smart_codec_alone" and e.value.status == 422 and e.value.details["field"] == "smart_codec"
    assert str(e.value.user_message) == "את H.264+ מפעילים בשמירה נפרדת, בלי שינוי נוסף. שמרו קודם את שאר השינויים, ואז הפעילו את H.264+ לבד."
    with pytest.raises(ApiError) as e:  # H.264 -> H.265+ in one write: H.265+ is not proven on this camera yet
        nvr_settings.validate_changes(cur, o, {"codec": "H.265", "smart_codec": True})
    assert (e.value.code, e.value.details["field"]) == ("value_not_allowed", "smart_codec")
    on265 = lab_reading("camera_main", codec="H.265")
    assert nvr_settings.validate_changes(on265, effective("camera_main", on265), {"smart_codec": True})[0] == {"smart_codec": True}
    plus = lab_reading("camera_main", codec="H.265", smart_codec=True)
    o_plus = effective("camera_main", plus)
    assert o_plus["smart_codec_by_codec"] == {"H.264": False, "H.265": True}
    with pytest.raises(ApiError) as e:  # H.265+ -> H.264 keeping "+" on: the person turns it off (the planner does it itself)
        nvr_settings.validate_changes(plus, o_plus, {"codec": "H.264"})
    assert e.value.details["field"] == "smart_codec"
    assert nvr_settings.validate_changes(plus, o_plus, {"codec": "H.264", "smart_codec": False})[0] == {"codec": "H.264", "smart_codec": False}, \
        "turning it OFF is not limited to a write of its own"


def test_the_write_xml_for_on_and_off_changes_exactly_one_value():
    el = nvr.slice_stream_element(LAB["streaming_xml"], "1301")
    assert el is not None
    on = nvr.stream_document(el, {"smart_codec": True})
    assert on == el.replace("<SmartCodec><enabled>false</enabled></SmartCodec>", "<SmartCodec><enabled>true</enabled></SmartCodec>")
    p = nvr.parse_stream_element(on)
    assert (p["smart_codec"], p["codec_plus"], p["codec"]) == (True, True, "H.264")
    off = nvr.stream_document(on, {"smart_codec": False})
    assert off == el and nvr.stream_element_etag(off) == nvr.stream_element_etag(el)
    door = nvr.slice_stream_element(LAB["streaming_xml"], "1101")
    with pytest.raises(ApiError) as e:
        nvr.stream_document(door or "", {"smart_codec": True})
    assert e.value.code == "field_not_supported", "the writer never inserts a block the device did not send"


# ------------------------------------------------------------------------------------------------ the refusal memory

def test_a_recorder_that_did_not_take_smart_codec_withdraws_the_offer_until_it_shows_it_on(monkeypatch):
    nvr_settings._remember_smart_refused("nvr-1", "1301", "H.264")
    o = effective("camera_main")
    assert (o["smart_codec"], o["smart_codec_source"], o.get("smart_codec_by_codec")) == (False, "device_refused", None)
    assert enc.plan_stream(lab_reading("camera_main"), o, {"smart_codec": True}).notes[0]["reason"] == "smart_codec_refused"
    assert effective("camera_main", lab_reading("camera_main", codec="H.265"))["smart_codec"] is True, "per codec"
    assert nvr_settings.effective_options("nvr-1", "1302", lab_options("camera_sub"), lab_reading("camera_sub"))["smart_codec"] is True, "per stream"
    on = lab_reading("camera_main", smart_codec=True)
    assert effective("camera_main", on)["smart_codec"] is True and not nvr_settings.smart_refused("nvr-1", "1301", "H.264"), \
        "a stream that runs '+' now proves the device takes it: the memory goes"
    nvr_settings._remember_smart_refused("nvr-1", "1301", "H.264")
    now = nvr_settings._monotonic()
    monkeypatch.setattr(nvr_settings, "_monotonic", lambda: now + nvr_settings.SMART_REFUSED_TTL_S + 1)
    assert effective("camera_main")["smart_codec"] is True, "the memory expires"


# ------------------------------------------------------------------------------------------------ the batch plan

def test_batch_notes_for_smart_codec_offered_from_the_stream():
    cur = lab_reading("camera_main")
    o = effective("camera_main")
    plus = enc.plan_stream(cur, o, {"codec": "H.265", "smart_codec": True})  # the "H.265+" preset on an H.264 camera
    assert plus.status == "change" and plus.changes == {"codec": "H.265"}
    assert [(n["kind"], n["field"], n["reason"]) for n in plus.notes] == [("kept", "smart_codec", "smart_codec_after_switch")]
    assert plus.notes[0]["message"] == enc.NOTE_HE["smart_codec_after_switch"]
    on265 = lab_reading("camera_main", codec="H.265")
    again = enc.plan_stream(on265, effective("camera_main", on265), {"codec": "H.265", "smart_codec": True})  # the same run, later
    assert again.status == "change" and again.changes == {"smart_codec": True} and again.notes == []
    h264plus = enc.plan_stream(cur, o, {"smart_codec": True, "quality": 90})
    assert h264plus.changes == {"smart_codec": True}
    assert [(n["kind"], n["field"], n["reason"]) for n in h264plus.notes] == [("kept", "quality", "locked_smart")]
    alone = enc.plan_stream(cur, o, {"smart_codec": True, "bitrate_kbps": 2048})
    assert alone.status == "change" and alone.changes == {"bitrate_kbps": 2048} and alone.fields == {"bitrate_kbps": [3072, 2048]}
    assert [(n["kind"], n["field"], n["reason"]) for n in alone.notes] == [("kept", "smart_codec", "smart_codec_alone")]
    door = lab_reading("door_station_main")
    d = enc.plan_stream(door, nvr_settings.effective_options("nvr-1", "1101", lab_options("door_station_main"), door), {"codec": "H.265", "smart_codec": True})
    assert d.changes == {"codec": "H.265"} and [(n["field"], n["reason"]) for n in d.notes] == [("smart_codec", "not_in_stream")]
    on_plus = lab_reading("camera_main", smart_codec=True)
    back = enc.plan_stream(on_plus, effective("camera_main", on_plus), {"codec": "H.265", "smart_codec": False})
    assert back.changes == {"codec": "H.265", "smart_codec": False}, "turning it off may ride with the codec switch"
    for reason in ("smart_codec_after_switch", "smart_codec_alone", "smart_codec_refused"):
        assert "‹" not in enc.NOTE_HE[reason] and "›" not in enc.NOTE_HE[reason] and "smart" not in enc.NOTE_HE[reason].lower()


# ------------------------------------------------------------------------------------------------ Provision-ISR: unchanged

@pytest.fixture()
def nmc() -> FakeProvisionNmc:
    pisr.clear_auth_cache()
    return FakeProvisionNmc()


@pytest.mark.parametrize("tokens, by_codec, kept", [
    (["h264", "h265", "h265plus"], {"H.264": False, "H.265": True}, None),
    (["h264", "h265", "h264plus", "h265plus"], {"H.264": True, "H.265": True}, None),
    (["h264", "h265"], {"H.264": False, "H.265": False}, "not_in_stream"),
])
def test_provision_h265plus_and_h264plus_tokens_behave_exactly_as_before(settings, nmc, tokens, by_codec, kept):
    nmc.tokens[1] = tokens
    a = pisr.ProvisionIsrAdapter("nvr-2", settings_for(settings, writes_enabled=True), transport=nmc.transport())
    reading = a.read_stream("101").parsed
    opts = a.stream_options("101").options
    assert "smart_codec_cap" not in opts and "smart_codec_source" not in opts
    assert opts["smart_codec_by_codec"] == by_codec and opts["smart_codec"] is any(by_codec.values()) and opts["locks"] == {}
    assert nvr_settings.effective_options("nvr-2", "101", opts, reading) is opts, "Provision options pass through as the same object"
    nvr_settings._remember_smart_refused("nvr-2", "101", reading["codec"])
    assert nvr_settings.effective_options("nvr-2", "101", opts, reading) is opts, "the refusal memory never touches them"
    plan = enc.plan_stream(reading, opts, {"codec": "H.265", "smart_codec": True})
    if by_codec["H.265"]:
        assert plan.changes == {"codec": "H.265", "smart_codec": True}, "codec and '+' in one write, as before"
        assert nvr_settings.validate_changes(reading, opts, {"codec": "H.265", "smart_codec": True, "bitrate_kbps": 2048})[0] == \
            {"codec": "H.265", "smart_codec": True, "bitrate_kbps": 2048}, "no write-alone rule for a device that names its '+' variants"
    else:
        assert plan.changes == {"codec": "H.265"} and plan.notes[0]["reason"] == kept
    assert not nvr_settings.smart_not_accepted("no_effect", {"smart_codec": [False, True]}, opts), "Provision keeps nvr_no_effect"


# ------------------------------------------------------------------------------------------------ the app against the fake recorder

CAM = {"codec": "H.264", "profile": None, "width": 2560, "height": 1440, "bitrate_mode": "VBR", "bitrate_kbps": 3072, "quality": 60, "fps": 0, "gop": 50,
       "svc": False, "smart": False}
SUB = {"codec": "H.264", "profile": None, "width": 640, "height": 360, "bitrate_mode": "VBR", "bitrate_kbps": 1024, "quality": 60, "fps": 20, "gop": 50,
       "svc": None, "smart": False}


def lab_fake(f: FakeDevices) -> None:
    """Channel 1: the lab camera shape (H.264, main + sub); channel 2: the same camera on H.265; channel 3: a door station (no block).
    The lab's write path: the proxy capability document answers, the direct one does not."""
    f.nvr["channels"] = 3
    f.nvr["encodings"] = {"main": dict(CAM), "sub": dict(SUB)}
    f.nvr["encodings_by_channel"] = {2: {"main": {"codec": "H.265"}}, 3: {"main": {"smart_block": False, "width": 2688, "height": 1520, "fps": 25, "bitrate_kbps": 4096},
                                                                         "sub": {"smart_block": False, "width": 1280, "height": 720, "fps": 25, "bitrate_kbps": 2048}}}
    # the fake puts its own XML declaration in front of every answer
    caps_main, caps_sub, caps_door = (LAB["capabilities_xml"][r].split("?>", 1)[1] for r in ("1301", "1302", "1101"))
    f.nvr["caps_xml"] = {"101": caps_main, "102": caps_sub, "201": caps_main, "202": caps_sub, "301": caps_door, "302": caps_door}
    f.nvr["caps_status"] = {"direct": 404, "proxy": 200}
    f.nvr["write_path"] = "proxy"


@pytest.fixture()
def fake(monkeypatch) -> FakeDevices:
    f = FakeDevices()
    f.install(monkeypatch)
    lab_fake(f)
    return f


@pytest.fixture()
def lab(settings, fake, fast_unknown):
    app = create_app(with_nvr(settings))
    with TestClient(app) as c:
        ready(app)
        quiet_alert_stream()
        yield app, c, fake, camera_ids(app)
    assert nvr_batch.wait_idle(10)


def detail(c: TestClient, cid: str) -> dict:
    r = c.get(f"/api/v1/nvr/cameras/{cid}")
    assert r.status_code == 200, r.text
    return r.json()


def stream_of(c: TestClient, cid: str, ref: str) -> dict:
    return next(s for s in detail(c, cid)["camera"]["streams"] if s["stream_ref"] == ref)


def put(c: TestClient, cid: str, ref: str, changes: dict):
    return c.put(f"/api/v1/nvr/cameras/{cid}/streams/{ref}", json={"if_match": stream_of(c, cid, ref)["etag"], "confirm": True, "changes": changes})


def rows(app, sql: str, *args) -> list[dict]:
    with app.state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(sql, args).fetchall()]


def puts(fake: FakeDevices) -> list[str]:
    return [w for w in fake.writes if w.startswith("nvr PUT")]


def test_the_camera_detail_and_the_options_route_offer_it_where_the_stream_carries_the_block(lab):
    app, c, fake, ids = lab
    d = detail(c, ids[1])
    for ref in ("101", "102"):
        o = d["options"][ref]
        assert (o["smart_codec"], o["smart_codec_by_codec"], o["locks"], o["smart_codec_source"], o["smart_codec_cap"], o["source"]) == \
            (True, {"H.264": True, "H.265": False}, LOCKS, "stream", "silent", "proxy_capabilities"), ref
    assert detail(c, ids[2])["options"]["201"]["smart_codec_by_codec"] == {"H.264": False, "H.265": True}
    door = detail(c, ids[3])["options"]["301"]
    assert (door["smart_codec"], door["smart_codec_source"], door["locks"]) == (False, None, {})
    r = c.get(f"/api/v1/nvr/cameras/{ids[1]}/streams/101/options", params={"codec": "H.265"})
    assert r.status_code == 200 and r.json()["options"]["smart_codec_by_codec"] == {"H.264": True, "H.265": False}
    assert puts(fake) == []


def test_h264_plus_on_then_undo_one_put_each_on_the_proxy_path_with_change_row_and_audit(lab):
    app, c, fake, ids = lab
    before = stream_of(c, ids[1], "101")
    r = put(c, ids[1], "101", {"smart_codec": True})
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["change"]["status"], body["applied_fields"], body["stream"]["smart_codec"], body["stream"]["codec_plus"]) == ("applied", ["smart_codec"], True, True)
    assert puts(fake) == ["nvr PUT /ISAPI/ContentMgmt/StreamingProxy/channels/101"]
    assert "<SmartCodec><enabled>true</enabled></SmartCodec>" in fake.nvr["put_bodies"][-1]
    [ch] = rows(app, "SELECT * FROM nvr_changes WHERE kind = 'stream_encoding'")
    assert (ch["status"], json.loads(ch["fields_json"]), ch["etag_before"], ch["error"]) == ("applied", {"smart_codec": [False, True]}, before["etag"], None)
    phases = [json.loads(a["details_json"])["phase"] for a in rows(app, "SELECT * FROM audit_log WHERE action = 'nvr.stream.write' ORDER BY id")]
    assert phases == ["attempt", "outcome"]
    assert fake._encoding(1, "main")["smart"] is True and fake._encoding(1, "sub")["smart"] is False
    u = c.post(f"/api/v1/nvr/changes/{ch['id']}/rollback", json={"confirm": True})
    assert u.status_code == 201, u.text
    assert fake._encoding(1, "main")["smart"] is False and len(puts(fake)) == 2
    assert stream_of(c, ids[1], "101")["etag"] == before["etag"], "byte-exact back"


def test_h265_plus_takes_two_verified_writes_on_a_camera_that_runs_h264(lab):
    app, c, fake, ids = lab
    r = put(c, ids[1], "101", {"codec": "H.265", "smart_codec": True})
    assert r.status_code == 422 and r.json()["code"] == "value_not_allowed" and puts(fake) == [], "refused before any device write"
    r = put(c, ids[1], "101", {"smart_codec": True, "resolution": "1920x1080"})
    assert r.status_code == 422 and r.json()["code"] == "smart_codec_alone" and puts(fake) == []
    assert put(c, ids[1], "101", {"codec": "H.265"}).status_code == 200
    assert detail(c, ids[1])["options"]["101"]["smart_codec_by_codec"] == {"H.264": False, "H.265": True}, "the stream's own reading under H.265"
    r = put(c, ids[1], "101", {"smart_codec": True})
    assert r.status_code == 200, r.text
    assert (r.json()["stream"]["codec"], r.json()["stream"]["smart_codec"], r.json()["stream"]["codec_plus"]) == ("H.265", True, True)
    assert (fake._encoding(1, "main")["codec"], fake._encoding(1, "main")["smart"]) == ("H.265", True) and len(puts(fake)) == 2


def test_verify_after_write_the_recorder_said_ok_and_did_not_take_it(lab):
    app, c, fake, ids = lab
    fake.nvr["put"] = {"status": "ok", "ignore": ["smart"]}
    before = stream_of(c, ids[2], "201")
    r = put(c, ids[2], "201", {"smart_codec": True})
    assert r.status_code == 409, r.text
    err = r.json()
    assert err["code"] == "nvr_smart_codec_not_accepted" and err["retryable"] is False
    assert err["user_message"] == "המקליט לא קיבל את השינוי: H.265+ לא הופעל, וההגדרות נשארו כפי שהיו."
    assert err["details"]["fields"] == ["smart_codec"] and err["details"]["change_id"]
    assert len(puts(fake)) == 1, "no retry"
    [ch] = rows(app, "SELECT * FROM nvr_changes WHERE kind = 'stream_encoding'")
    assert (ch["status"], ch["error"], ch["id"]) == ("no_effect", "nvr_smart_codec_not_accepted", err["details"]["change_id"])
    assert rows(app, "SELECT id FROM nvr_changes WHERE status = 'pending'") == [], "nothing left pending"
    assert stream_of(c, ids[2], "201")["etag"] == before["etag"] and fake._encoding(2, "main")["smart"] is False, "the stream exactly as it was"
    audit = [json.loads(a["details_json"]) for a in rows(app, "SELECT * FROM audit_log WHERE action = 'nvr.stream.write' ORDER BY id")]
    assert [a["phase"] for a in audit] == ["attempt", "outcome", "answer"] and audit[-1]["smart_codec_source"] == "stream"
    o = detail(c, ids[2])["options"]["201"]
    assert (o["smart_codec"], o["smart_codec_source"]) == (False, "device_refused"), "the offer is withdrawn: no screen offers it again"
    again = put(c, ids[2], "201", {"smart_codec": True})
    assert again.status_code == 422 and again.json()["code"] == "field_not_supported" and len(puts(fake)) == 1
    u = c.post(f"/api/v1/nvr/changes/{ch['id']}/rollback", json={"confirm": True})
    assert u.status_code == 409 and u.json()["code"] == "not_rollbackable", "nothing was changed, nothing to undo"


def test_turning_h264_plus_off_that_the_recorder_ignores_says_so_too(lab):
    app, c, fake, ids = lab
    assert put(c, ids[1], "101", {"smart_codec": True}).status_code == 200
    fake.nvr["put"] = {"status": "ok", "ignore": ["smart"]}
    r = put(c, ids[1], "101", {"smart_codec": False})
    assert r.status_code == 409 and r.json()["code"] == "nvr_smart_codec_not_accepted"
    assert r.json()["user_message"] == "המקליט לא קיבל את השינוי: H.264+ לא כובה, וההגדרות נשארו כפי שהיו."
    assert detail(c, ids[1])["options"]["101"]["smart_codec"] is True, "an OFF that was not taken withdraws nothing"


def test_the_write_switch_off_refuses_before_any_device_write(settings, fake, fast_unknown):
    app = create_app(with_nvr(settings, nvr_extra={"writes_enabled": False}))
    with TestClient(app) as c:
        ready(app)
        ids = camera_ids(app)
        d = detail(c, ids[1])
        assert d["options"]["101"]["smart_codec"] is True and next(s for s in d["camera"]["streams"] if s["stream_ref"] == "101")["writable"] is False
        r = put(c, ids[1], "101", {"smart_codec": True})
        assert r.status_code == 409 and r.json()["code"] == "nvr_not_supported" and r.json()["details"]["reason"] == "writes_disabled"
        assert puts(fake) == []


def test_batch_preview_notes_then_a_run_that_completes_and_one_the_recorder_ignores(lab):
    app, c, fake, ids = lab
    tg = [{"camera_id": ids[ch], "stream_ref": ref} for ch, ref in ((1, "101"), (1, "102"), (2, "201"), (3, "301"))]
    p = c.post(PREVIEW, json={"settings": {"codec": "H.265", "smart_codec": True}, "targets": tg})
    assert p.status_code == 200, p.text
    by = {i["stream_ref"]: i for i in p.json()["items"]}
    for ref in ("101", "102"):
        assert by[ref]["changes"] == {"codec": "H.265"} and [n["reason"] for n in by[ref]["notes"]] == ["smart_codec_after_switch"], ref
    assert by["201"]["changes"] == {"smart_codec": True} and by["201"]["notes"] == []
    assert by["301"]["changes"] == {"codec": "H.265"} and [n["reason"] for n in by["301"]["notes"]] == ["not_in_stream"]
    one = [{"camera_id": ids[2], "stream_ref": "201", "if_match": by["201"]["if_match"], "changes": by["201"]["changes"]}]
    fake.nvr["put"] = {"status": "ok", "ignore": ["smart"]}
    done = wait_done(c, c.post(START, json={"confirm": True, "settings": {"smart_codec": True}, "targets": one}).json()["batch_id"])
    [item] = done["items"]
    assert (item["status"], item["error_code"], item["skipped"]) == ("no_effect", "nvr_smart_codec_not_accepted", True), done
    assert item["user_message"] == nvr_batch.ERROR_MESSAGES["nvr_smart_codec_not_accepted"] and len(puts(fake)) == 1
    p2 = c.post(PREVIEW, json={"settings": {"smart_codec": True}, "targets": tg[2:3]}).json()
    assert p2["items"][0]["status"] == "unchanged" and [n["reason"] for n in p2["items"][0]["notes"]] == ["smart_codec_refused"], "never planned again"
    fake.nvr["put"] = {"status": "ok"}
    p3 = c.post(PREVIEW, json={"settings": {"smart_codec": True}, "targets": tg[:1]}).json()
    run = [{"camera_id": i["camera_id"], "stream_ref": i["stream_ref"], "if_match": i["if_match"], "changes": i["changes"]} for i in p3["items"]]
    assert run[0]["changes"] == {"smart_codec": True}
    ok = wait_done(c, c.post(START, json={"confirm": True, "settings": {"smart_codec": True}, "targets": run}).json()["batch_id"])
    assert ok["state"] == "completed" and fake._encoding(1, "main")["smart"] is True
    u = c.post(f"/api/v1/nvr/stream-batches/{ok['batch_id']}/rollback", json={"confirm": True})
    assert u.status_code == 202, u.text
    assert wait_done(c, u.json()["batch_id"])["state"] == "completed" and fake._encoding(1, "main")["smart"] is False


# ------------------------------------------------------------------------------------------------ review fixes (Fable review of 6eaad0225)

@pytest.mark.parametrize("block, statement", [
    ('<SmartCodec><enabled opt="">false</enabled></SmartCodec>', "listed"),  # M2a: an empty opt is no list
    ('<SmartCodec><Mode><enabled opt="false">false</enabled></Mode><enabled opt="true,false">false</enabled></SmartCodec>', "listed"),  # its OWN <enabled>
    ('<SmartCodec><Mode><enabled opt="false">false</enabled></Mode></SmartCodec>', "listed"),  # no own <enabled>: presence is the offer
    ('<SmartCodec><Mode><enabled opt="true,false">false</enabled></Mode><enabled opt="false">false</enabled></SmartCodec>', "refused"),
    ('<SmartCodec><enabled opt=" TRUE , FALSE ">false</enabled></SmartCodec>', "listed"),
])
def test_review_m2a_the_block_s_own_enabled_decides_and_an_empty_opt_is_no_list(block, statement):
    o = nvr.parse_stream_capabilities(caps(block))
    assert (o["smart_codec_cap"], o["smart_codec"]) == (statement, statement == "listed")


def refused_options() -> dict:
    """The lab document with a smart codec block whose own options leave "on" out: the device refuses H.264+ / H.265+."""
    doc = LAB["capabilities_xml"]["1301"].replace("</Video>", '<SmartCodec><enabled opt="false">false</enabled></SmartCodec></Video>')
    o = {**nvr.parse_stream_capabilities(doc), "source": "proxy_capabilities"}
    assert (o["smart_codec_cap"], o["smart_codec"]) == ("refused", False)
    return o


@pytest.mark.parametrize("cap", ["refused", "unclear"])
def test_review_m2b_turning_smart_codec_off_always_works_where_the_stream_runs_it(cap):
    o = refused_options() if cap == "refused" else \
        {**nvr.parse_stream_capabilities(LAB["capabilities_xml"]["1301"].replace("</StreamingChannel>", "<SmartCodecCap/></StreamingChannel>")), "source": "proxy_capabilities"}
    assert o["smart_codec_cap"] == cap and o["smart_codec"] is False
    plus = lab_reading("camera_main", codec="H.265", smart_codec=True)  # "+" turned on in the camera's own web page
    assert nvr_settings.effective_options("nvr-1", "1301", o, plus) is o
    assert nvr_settings.validate_changes(plus, o, {"smart_codec": False})[0] == {"smart_codec": False}
    assert nvr_settings.validate_changes(plus, o, {"codec": "H.264", "smart_codec": False})[0] == {"codec": "H.264", "smart_codec": False}
    with pytest.raises(ApiError) as e:  # keeping it on into H.264 still names the way out ("turn it off and save again")
        nvr_settings.validate_changes(plus, o, {"codec": "H.264"})
    assert (e.value.code, e.value.details["field"]) == ("value_not_allowed", "smart_codec")
    with pytest.raises(ApiError) as e:  # ON stays refused
        nvr_settings.validate_changes(lab_reading("camera_main", codec="H.265"), o, {"smart_codec": True})
    assert e.value.code == "field_not_supported"
    plan = enc.plan_stream(plus, o, {"codec": "H.264", "smart_codec": False})  # the bulk "H.264" target
    assert plan.status == "change" and plan.changes == {"codec": "H.264", "smart_codec": False}
    implied = enc.plan_stream(plus, o, {"codec": "H.264"})
    assert implied.changes == {"codec": "H.264", "smart_codec": False}
    door = lab_reading("door_station_main")  # no block in the stream: still nothing to turn off
    with pytest.raises(ApiError) as e:
        nvr_settings.validate_changes(door, lab_options("door_station_main"), {"smart_codec": False})
    assert e.value.code == "field_not_supported"


def test_review_m1_the_smart_codec_answer_only_when_smart_codec_was_the_only_field():
    stream = {"smart_codec_source": "stream"}
    assert nvr_settings.smart_not_accepted("no_effect", {"smart_codec": [False, True]}, stream)
    assert not nvr_settings.smart_not_accepted("no_effect", {"smart_codec": [True, False], "codec": ["H.265", "H.264"]}, stream)
    assert not nvr_settings.smart_not_accepted("no_effect", {"smart_codec": [True, False], "codec": ["H.265", "H.264"]}, {"smart_codec_source": "capabilities"})
    assert not nvr_settings.smart_not_accepted("applied", {"smart_codec": [False, True]}, stream)


def test_review_m1_a_mixed_change_the_recorder_ignores_keeps_the_old_no_effect_answer(lab):
    app, c, fake, ids = lab
    assert put(c, ids[2], "201", {"smart_codec": True}).status_code == 200  # H.265+ on (channel 2 runs H.265)
    fake.nvr["put"] = {"status": "ok", "keeps_old": True}
    r = put(c, ids[2], "201", {"codec": "H.264", "smart_codec": False})
    assert r.status_code == 409 and r.json()["code"] == "nvr_no_effect", r.text
    [_, ch] = rows(app, "SELECT * FROM nvr_changes WHERE kind = 'stream_encoding' ORDER BY rowid")
    assert (ch["status"], ch["error"]) == ("no_effect", "no_effect") and len(puts(fake)) == 2, "the error every earlier release recorded"
    assert detail(c, ids[2])["options"]["201"]["smart_codec"] is True, "nothing withdrawn"


def test_review_l5_the_route_refuses_smart_codec_on_with_another_change_before_any_write(lab):
    app, c, fake, ids = lab
    r = put(c, ids[1], "102", {"smart_codec": True, "bitrate_kbps": 512})
    assert r.status_code == 422 and r.json()["code"] == "smart_codec_alone" and r.json()["details"]["fields"] == ["smart_codec"]
    assert r.json()["user_message"].startswith("את H.264+ מפעילים בשמירה נפרדת")
    assert puts(fake) == [] and rows(app, "SELECT id FROM nvr_changes") == []
