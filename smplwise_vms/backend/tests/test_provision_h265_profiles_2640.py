"""PROVISION-H265-PROFILES-2640: switching camera streams between H.264, H.265 and H.265+ through Arx's own encoding tool (preview,
confirm, change log, undo) on Provision-ISR and Hikvision recorders - FAKE DEVICES ONLY, nothing touches a real unit.

The site capture of 2026-12-12 (tests/fixtures/provision_v2/nmc/encoding_streams_2640.json, redacted) showed three gaps:
1. the Provision adapter listed an H.265 profile only for a stream ALREADY on H.265, so H.264 -> H.265 was skipped
   (`profile_unavailable`) by the preview and refused by the single write;
2. the main streams hold 4096 kbps under a published maximum of 3072: the adapter's own range check refused ANY write that re-sent
   that value (v1 whole write), and an undo putting it back would have been refused too;
3. a recorder that changes a field on its own during a codec switch (e.g. pulls the bitrate into range) left no trace: the change
   was "applied", the undo restored only the codec, and the old value was lost silently.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from nvr_batch_helpers import audits, camera_ids, details, fast_unknown, make_app, quiet_alert_stream, quiet_startup_reads, ready, setup_fake, startup_builds, wait_done  # noqa: F401
from test_provision_encoding_write import wait_cameras

from smplwise.errors import ApiError
from smplwise.services import nvr_batch, nvr_encoding_batch, nvr_settings
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import registry

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_devices import FakeDevices  # noqa: E402
from fake_provision import settings_for  # noqa: E402
from fake_provision_nmc import FakeProvisionNmc  # noqa: E402

FIX = json.loads((Path(__file__).resolve().parent / "fixtures" / "provision_v2" / "nmc" / "encoding_streams_2640.json").read_text(encoding="utf-8"))
PREVIEW = "/api/v1/nvr/encoding-batches/preview"
START = "/api/v1/nvr/encoding-batches"
READING = ("codec", "codec_raw", "codec_plus", "profile", "resolution", "fps", "bitrate_mode", "bitrate_kbps", "quality", "gop", "svc", "smart_codec", "b_frames")
LEVELS = ["baseline", "main", "high"]


@pytest.fixture()
def nmc() -> FakeProvisionNmc:
    pisr.clear_auth_cache()
    return FakeProvisionNmc()


def adapter(settings, fake: FakeProvisionNmc, **extra) -> pisr.ProvisionIsrAdapter:
    return pisr.ProvisionIsrAdapter("nvr-2", settings_for(settings, writes_enabled=True, **extra), transport=fake.transport())


@pytest.fixture()
def site(settings, nmc, monkeypatch, fast_unknown):
    """An app whose primary recorder is the NMC-shaped Provision NVR (writes enabled, partial v2 writes); channels 1-3 online."""
    from smplwise.main import create_app

    nmc.install(monkeypatch)
    monkeypatch.setitem(registry.VENDORS, "provision_isr", pisr.ProvisionIsrAdapter)
    s = settings_for(settings, writes_enabled=True, auth="basic", osd_names=False)
    app = create_app(s)
    with TestClient(app) as c:
        yield app, c, nmc, wait_cameras(app, 3), s
    assert nvr_batch.wait_idle(10)


def etag(c: TestClient, cid: str, ref: str) -> str:
    r = c.get(f"/api/v1/nvr/cameras/{cid}")
    assert r.status_code == 200, r.text
    return next(s for s in r.json()["camera"]["streams"] if s["stream_ref"] == ref)["etag"]


def refs(ids: dict[int, str], chans, kinds=("01", "02")) -> list[dict]:
    return [{"camera_id": ids[ch], "stream_ref": f"{ch}{k}"} for ch in chans for k in kinds]


def planned(body: dict) -> list[dict]:
    return [{"camera_id": i["camera_id"], "stream_ref": i["stream_ref"], "if_match": i["if_match"], "changes": i["changes"]} for i in body["items"] if i["status"] == "change"]


def change_rows(app) -> list[dict]:
    with app.state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM nvr_changes WHERE kind = 'stream_encoding' ORDER BY created_at, rowid").fetchall()]


# ------------------------------------------------------------------------------------------------ adapter: options from the capture

def test_the_nmc_fake_reads_like_the_capture_and_h265_now_has_the_same_profiles(settings, nmc):
    a = adapter(settings, nmc)
    for role, ref in (("main", "101"), ("sub", "102")):
        got = a.read_stream(ref).parsed
        want = FIX["streams"][role]
        assert {k: got[k] for k in READING} == {k: want[k] for k in READING}, role
        assert set(got["fields"]) == set(want["fields"]), role
        opts = a.stream_options(ref).options
        before = FIX["options"][role]
        assert {k: v for k, v in opts.items() if k not in ("profile", "smart_codec_by_codec")} == {k: v for k, v in before.items() if k != "profile"}, role
        # the capture: a profile list for H.264 only -> every H.264 -> H.265 plan was skipped (`profile_unavailable`)
        assert before["profile"] == {"H.264": LEVELS}
        assert opts["profile"] == {"H.264": LEVELS, "H.265": LEVELS}
        assert opts["smart_codec_by_codec"] == {"H.264": True, "H.265": True}
    assert nmc.writes == []


@pytest.mark.parametrize("token", ["h264", "h265", "h265plus"])
def test_every_h26x_family_gets_the_profile_list_whatever_the_stream_is_on_now(settings, nmc, token):
    nmc._state(1)[1]["encodeType"] = token
    opts = adapter(settings, nmc).stream_options("101").options
    assert opts["codec"] == ["H.264", "H.265"] and opts["profile"] == {"H.264": LEVELS, "H.265": LEVELS}


def test_smart_codec_is_offered_per_codec_from_the_device_tokens(settings, nmc):
    nmc.tokens[1] = ["h264", "h265", "h265plus"]  # H.265+ only
    opts = adapter(settings, nmc).stream_options("101").options
    assert opts["smart_codec"] is True and opts["smart_codec_by_codec"] == {"H.264": False, "H.265": True}
    assert nvr_settings.smart_offered(opts, "H.265") and not nvr_settings.smart_offered(opts, "H.264")
    nmc.tokens[1] = ["h264", "h265"]
    pisr.clear_auth_cache()
    opts = adapter(settings, nmc).stream_options("101").options
    assert opts["smart_codec"] is False and not nvr_settings.smart_offered(opts, "H.265")


def test_the_planner_skipped_the_captured_streams_and_now_plans_them(settings, nmc):
    """The exact capture (reading + options of 2026-12-12) reproduces the site's `profile_unavailable`; the new options plan H.265."""
    for run in FIX["preview_before_fix"]:
        assert {(i["role"], i["status"], i["reason"]) for i in run["items"]} == {("main", "skip", "profile_unavailable"), ("sub", "skip", "profile_unavailable")}
    a = adapter(settings, nmc)
    for role, ref in (("main", "101"), ("sub", "102")):
        current = FIX["streams"][role]
        old = nvr_encoding_batch.plan_stream(current, FIX["options"][role], {"codec": "H.265"})
        assert (old.status, old.reason) == ("skip", "profile_unavailable")
        new = nvr_encoding_batch.plan_stream(current, a.stream_options(ref).options, {"codec": "H.265"})
        assert new.status == "change" and new.changes == {"codec": "H.265"} and new.fields == {"codec": ["H.264", "H.265"]}, role
        plus = nvr_encoding_batch.plan_stream(current, a.stream_options(ref).options, {"codec": "H.265", "smart_codec": True})
        assert plus.status == "change" and plus.changes == {"codec": "H.265", "smart_codec": True}, role


# ------------------------------------------------------------------------------------------------ adapter: the range check

@pytest.mark.parametrize("apis", ["partial", "whole"])
def test_a_held_out_of_range_bitrate_never_blocks_a_codec_change(settings, nmc, apis):
    """v1 re-sends the whole item (4096 included): only values the write INTRODUCES are checked against 32-3072."""
    if apis == "whole":
        nmc.supported_apis = None
    a = adapter(settings, nmc)
    snap = a.read_stream("101")
    out = a.write_stream_encoding("101", snap.etag, a.stream_document(snap.element, {"codec": "H.265"}), "direct")
    assert out.verified.parsed["codec_raw"] == "h265" and out.verified.parsed["bitrate_kbps"] == 4096
    body = nmc.set_bodies[-1]
    assert ("<maxBitRate>4096</maxBitRate>" in body) is (apis == "whole") and "<encodeType>h265</encodeType>" in body


def test_a_new_out_of_range_value_is_still_refused_but_an_undo_value_passes(settings, nmc):
    a = adapter(settings, nmc)
    snap = a.read_stream("101")
    with pytest.raises(ApiError) as e:
        a.write_stream_encoding("101", snap.etag, a.stream_document(snap.element, {"bitrate_kbps": 4000}), "direct")
    assert e.value.code == "value_not_allowed" and e.value.details["field"] == "bitrate_kbps" and nmc.writes == []
    nmc._state(1)[1]["maxBitRate"] = "3072"  # as a recorder that pulled it into range during a codec switch would leave it
    snap = a.read_stream("101")
    with pytest.raises(ApiError):
        a.write_stream_encoding("101", snap.etag, a.stream_document(snap.element, {"bitrate_kbps": 4096}), "direct")
    out = a.write_stream_encoding("101", snap.etag, a.stream_document(snap.element, {"bitrate_kbps": 4096}), "direct", restore={"bitrate_kbps": 4096})
    assert out.verified.parsed["bitrate_kbps"] == 4096 and "<maxBitRate>4096</maxBitRate>" in nmc.set_bodies[-1]


# ------------------------------------------------------------------------------------------------ service: validation

def test_validate_changes_keeps_held_values_and_checks_smart_codec_per_codec(settings, nmc):
    a = adapter(settings, nmc)
    current = a.read_stream("101").parsed
    opts = a.stream_options("101").options
    # the value the stream holds (outside 32-3072) is not a change and not a refusal; a new one outside is refused
    assert nvr_settings.validate_changes(current, opts, {"codec": "H.265", "bitrate_kbps": 4096})[0] == {"codec": "H.265"}
    with pytest.raises(ApiError) as e:
        nvr_settings.validate_changes(current, opts, {"bitrate_kbps": 5000})
    assert e.value.code == "value_not_allowed"
    # switching bitrate mode re-sends the rate as a CBR value: the range applies again
    with pytest.raises(ApiError):
        nvr_settings.validate_changes(current, opts, {"bitrate_mode": "CBR", "bitrate_kbps": 4096})
    nmc.tokens[1] = ["h264", "h265", "h265plus"]
    pisr.clear_auth_cache()
    opts = adapter(settings, nmc).stream_options("101").options
    with pytest.raises(ApiError) as e:
        nvr_settings.validate_changes(current, opts, {"smart_codec": True})  # H.264+ is not offered by this camera
    assert e.value.code == "value_not_allowed" and e.value.details["field"] == "smart_codec"
    assert nvr_settings.validate_changes(current, opts, {"codec": "H.265", "smart_codec": True})[0] == {"codec": "H.265", "smart_codec": True}
    on_plus = {**current, "codec": "H.265", "codec_raw": "h265plus", "smart_codec": True}
    with pytest.raises(ApiError) as e:  # H.265+ -> H.264 keeping smart codec on: the person must choose (the planner turns it off)
        nvr_settings.validate_changes(on_plus, opts, {"codec": "H.264"})
    assert e.value.details["field"] == "smart_codec" and e.value.details.get("codec") == "H.264"
    assert nvr_settings.validate_changes(on_plus, opts, {"codec": "H.264", "smart_codec": False})[0] == {"codec": "H.264", "smart_codec": False}


# ------------------------------------------------------------------------------------------------ app: preview

def test_preview_plans_h265_and_h265_plus_for_main_and_sub_and_warns_about_the_held_bitrate(site):
    app, c, fake, ids, s = site
    r = c.post(PREVIEW, json={"settings": {"codec": "H.265"}, "targets": refs(ids, (1,))})
    assert r.status_code == 200, r.text
    by = {i["stream_ref"]: i for i in r.json()["items"]}
    assert by["101"]["status"] == "change" and by["101"]["changes"] == {"codec": "H.265"} and by["101"]["fields"] == {"codec": ["H.264", "H.265"]}
    assert by["102"]["status"] == "change" and by["102"]["changes"] == {"codec": "H.265"}
    warn = [n for n in by["101"]["notes"] if n["kind"] == "warn"]
    assert [(n["field"], n["reason"], n["requested"], n["value"]) for n in warn] == [("bitrate_kbps", "out_of_range", 4096, {"min": 32, "max": 3072})]
    assert warn[0]["message"] == nvr_encoding_batch.NOTE_HE["out_of_range"]
    assert not [n for n in by["102"]["notes"] if n["kind"] == "warn"], "512 sits inside the sub stream's 32-512"
    r = c.post(PREVIEW, json={"settings": {"codec": "H.265", "smart_codec": True}, "targets": refs(ids, (2,))})
    by = {i["stream_ref"]: i for i in r.json()["items"]}
    assert by["201"]["changes"] == {"codec": "H.265", "smart_codec": True} and by["202"]["changes"] == {"codec": "H.265", "smart_codec": True}
    assert r.json()["counts"] == {"change": 2, "unchanged": 0, "skip": 0}
    assert fake.writes == [], "the preview never writes"


def test_preview_back_to_h264_turns_smart_codec_off_when_h264_has_no_plus_variant(site):
    app, c, fake, ids, s = site
    fake.tokens[1] = ["h264", "h265", "h265plus"]
    fake._state(1)[1]["encodeType"] = "h265plus"
    pisr.clear_auth_cache()
    r = c.post(PREVIEW, json={"settings": {"codec": "H.264"}, "targets": refs(ids, (1,), ("01",))})
    assert r.status_code == 200, r.text
    it = r.json()["items"][0]
    assert it["status"] == "change" and it["changes"] == {"codec": "H.264", "smart_codec": False}
    assert ("adjusted", "smart_codec", "smart_codec_codec") in [(n["kind"], n["field"], n["reason"]) for n in it["notes"]]
    r = c.post(PREVIEW, json={"settings": {"codec": "H.264", "smart_codec": True}, "targets": refs(ids, (1,), ("01",))})
    it = r.json()["items"][0]
    assert it["changes"] == {"codec": "H.264", "smart_codec": False}
    assert ("kept", "smart_codec", "not_offered") in [(n["kind"], n["field"], n["reason"]) for n in it["notes"]]


# ------------------------------------------------------------------------------------------------ app: single write + undo

@pytest.mark.parametrize("model", ["unnamed", "always"])
def test_single_write_records_what_the_recorder_changed_itself_and_the_undo_restores_it_exactly(site, model):
    """`unnamed`: the recorder pulls 4096 into 32-3072 on a codec switch unless the Set names a bitrate - one undo write puts both back.
    `always`: it does so even when the Set names 4096 - the undo then completes with ONE more write of the bitrate alone."""
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = model
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["applied_fields"] == ["codec"] and body["device_changed"] == {"bitrate_kbps": [4096, 3072]}
    assert body["change"]["fields"] == {"codec": ["H.264", "H.265"], "bitrate_kbps": [4096, 3072]} and body["change"]["note"]
    assert fake._state(1)[1]["encodeType"] == "h265" and fake._state(1)[1]["maxBitRate"] == "3072"
    assert "<maxBitRate>" not in fake.set_bodies[-1], "the forward write named only the codec"
    out = [details(a) for a in audits(app, "nvr.stream.write") if details(a).get("phase") == "outcome"]
    assert out[-1]["device_fields"] == {"bitrate_kbps": [4096, 3072]} and out[-1]["status"] == "applied"
    u = c.post(f"/api/v1/nvr/changes/{body['change']['id']}/rollback", json={"confirm": True})
    assert u.status_code == 201, u.text
    undo = fake.set_bodies[1:]
    assert "<encodeType>h264</encodeType>" in undo[0] and "<maxBitRate>4096</maxBitRate>" in undo[0], "the exact old values, never clamped"
    if model == "always":
        assert len(undo) == 2 and "<encodeType>" not in undo[1] and "<maxBitRate>4096</maxBitRate>" in undo[1]
    else:
        assert len(undo) == 1
    assert fake._state(1) == fake.initial(), "every field of both streams back to what the site held"
    rows = change_rows(app)
    assert [r_["status"] for r_ in rows] == ["rolled_back", "applied"] + (["applied"] if model == "always" else [])
    assert json.loads(rows[1]["fields_json"]) == {"codec": ["H.265", "H.264"], "bitrate_kbps": [3072, 4096]}
    if model == "always":
        assert json.loads(rows[2]["fields_json"]) == {"bitrate_kbps": [3072, 4096]} and rows[2]["rollback_of"] == rows[0]["id"] and rows[2]["note"]
        att = [details(a) for a in audits(app, "nvr.rollback") if details(a).get("phase") == "attempt"]
        assert att[-1]["completes"] == rows[1]["id"]


def test_an_undo_the_recorder_refuses_is_reported_and_never_clamped(site):
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "unnamed"
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    assert r.status_code == 200, r.text
    cid = r.json()["change"]["id"]
    fake.refuse_out_of_range = True  # this recorder will not take 4096 back
    u = c.post(f"/api/v1/nvr/changes/{cid}/rollback", json={"confirm": True})
    assert (u.status_code, u.json()["code"]) == (409, "nvr_rejected"), u.text
    assert u.json()["details"].get("device_code") == 3
    assert all("<maxBitRate>3072</maxBitRate>" not in b for b in fake.set_bodies[1:]), "never a silently clamped restore"
    assert fake._state(1)[1]["encodeType"] == "h265" and fake._state(1)[1]["maxBitRate"] == "3072", "nothing half-restored"
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT status FROM nvr_changes WHERE id = ?", (cid,)).fetchone()["status"] == "applied", "the undo can be tried again"
    fake.refuse_out_of_range = False
    u = c.post(f"/api/v1/nvr/changes/{cid}/rollback", json={"confirm": True})
    assert u.status_code == 201, u.text
    assert fake._state(1) == fake.initial()


def test_h265_plus_single_write_and_undo(site):
    app, c, fake, ids, s = site
    r = c.put(f"/api/v1/nvr/cameras/{ids[2]}/streams/202", json={"if_match": etag(c, ids[2], "202"), "confirm": True, "changes": {"codec": "H.265", "smart_codec": True}})
    assert r.status_code == 200, r.text
    assert r.json()["stream"]["codec"] == "H.265" and r.json()["stream"]["smart_codec"] is True and fake._state(2)[2]["encodeType"] == "h265plus"
    assert r.json()["device_changed"] == {}
    u = c.post(f"/api/v1/nvr/changes/{r.json()['change']['id']}/rollback", json={"confirm": True})
    assert u.status_code == 201, u.text
    assert fake._state(2) == fake.initial()


# ------------------------------------------------------------------------------------------------ app: batches + undo-all

@pytest.mark.parametrize("layout", [
    {"codec": "H.265"},                         # all H.265
    {"codec": "H.265", "smart_codec": True},    # all H.265+
])
def test_batch_every_stream_then_undo_all_restores_every_field(site, layout):
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    p = c.post(PREVIEW, json={"settings": layout, "targets": refs(ids, (1, 2))}).json()
    assert p["counts"]["change"] == 4, p
    r = c.post(START, json={"confirm": True, "settings": layout, "targets": planned(p)})
    assert r.status_code == 202, r.text
    done = wait_done(c, r.json()["batch_id"])
    assert done["state"] == "completed" and all(i["status"] == "applied" for i in done["items"]), done
    token = "h265plus" if layout.get("smart_codec") else "h265"
    assert {fake._state(ch)[sid]["encodeType"] for ch in (1, 2) for sid in (1, 2)} == {token}
    assert [fake._state(ch)[1]["maxBitRate"] for ch in (1, 2)] == ["3072", "3072"], "the fake recorder pulled the mains into range"
    mains = [i for i in done["items"] if i["stream_ref"].endswith("01")]
    assert all(i["fields"]["bitrate_kbps"] == [4096, 3072] for i in mains), "recorded with the change"
    u = c.post(f"/api/v1/nvr/stream-batches/{done['batch_id']}/rollback", json={"confirm": True})
    assert u.status_code == 202, u.text
    back = wait_done(c, u.json()["batch_id"])
    assert (back["state"], back["kind"]) == ("completed", "rollback"), back
    assert fake._state(1) == fake.initial() and fake._state(2) == fake.initial()


def test_mixed_layout_main_h265_and_sub_h264_by_two_batches_and_their_undo(site):
    app, c, fake, ids, s = site
    p = c.post(PREVIEW, json={"settings": {"codec": "H.265"}, "targets": refs(ids, (1, 2), ("01",))}).json()
    done = wait_done(c, c.post(START, json={"confirm": True, "settings": {"codec": "H.265"}, "targets": planned(p)}).json()["batch_id"])
    assert done["state"] == "completed"
    p = c.post(PREVIEW, json={"settings": {"codec": "H.264"}, "targets": refs(ids, (1, 2), ("02",))}).json()
    assert p["counts"] == {"change": 0, "unchanged": 2, "skip": 0}, "the subs already are H.264"
    assert [fake._state(ch)[sid]["encodeType"] for ch in (1, 2) for sid in (1, 2)] == ["h265", "h264", "h265", "h264"]
    u = c.post(f"/api/v1/nvr/stream-batches/{done['batch_id']}/rollback", json={"confirm": True})
    assert wait_done(c, u.json()["batch_id"])["state"] == "completed"
    assert fake._state(1) == fake.initial() and fake._state(2) == fake.initial()


# ------------------------------------------------------------------------------------------------ Hikvision: both directions + H.265+

@pytest.fixture()
def hik(monkeypatch) -> FakeDevices:
    f = FakeDevices()
    f.install(monkeypatch)
    setup_fake(f)  # mains 1-4 H.264 High 2560x1440 SVC on; main 5 H.265 Main; subs H.264 Baseline 640x360 CBR
    return f


@pytest.fixture()
def hsite(settings, hik, fast_unknown):
    app = make_app(settings)
    builds = startup_builds()
    with TestClient(app) as c:
        ready(app, 5)
        quiet_alert_stream()
        quiet_startup_reads(builds)
        yield app, c, hik, camera_ids(app)
    assert nvr_batch.wait_idle(10)


def test_hikvision_h264_to_h265_plus_and_h265_to_h264_then_undo_all(hsite):
    app, c, fake, ids = hsite
    tg = [{"camera_id": ids[1], "stream_ref": "101"}, {"camera_id": ids[5], "stream_ref": "501"}]
    settings_ = {"codec": "H.265", "smart_codec": True}
    p = c.post(PREVIEW, json={"settings": settings_, "targets": tg})
    assert p.status_code == 200, p.text
    by = {i["stream_ref"]: i for i in p.json()["items"]}
    assert by["101"]["changes"] == {"codec": "H.265", "profile": "Main", "smart_codec": True}
    assert by["501"]["changes"] == {"smart_codec": True}
    done = wait_done(c, c.post(START, json={"confirm": True, "settings": settings_, "targets": planned(p.json())}).json()["batch_id"])
    assert done["state"] == "completed", done
    assert (fake._encoding(1, "main")["codec"], fake._encoding(1, "main")["profile"], fake._encoding(1, "main")["smart"]) == ("H.265", "Main", True)
    assert fake._encoding(5, "main")["smart"] is True
    # the other direction on the H.265 main: H.264 (smart codec exists under both codecs on Hikvision, so it stays as asked)
    p2 = c.post(PREVIEW, json={"settings": {"codec": "H.264", "smart_codec": False}, "targets": tg[1:]}).json()
    assert p2["items"][0]["changes"] == {"codec": "H.264", "smart_codec": False}
    d2 = wait_done(c, c.post(START, json={"confirm": True, "settings": {"codec": "H.264", "smart_codec": False}, "targets": planned(p2)}).json()["batch_id"])
    assert d2["state"] == "completed" and fake._encoding(5, "main")["codec"] == "H.264"
    for bid in (d2["batch_id"], done["batch_id"]):
        u = c.post(f"/api/v1/nvr/stream-batches/{bid}/rollback", json={"confirm": True})
        assert u.status_code == 202, u.text
        assert wait_done(c, u.json()["batch_id"])["state"] == "completed"
    assert (fake._encoding(1, "main")["codec"], fake._encoding(1, "main")["profile"], fake._encoding(1, "main")["smart"]) == ("H.264", "High", False)
    assert (fake._encoding(5, "main")["codec"], fake._encoding(5, "main")["profile"], fake._encoding(5, "main")["smart"]) == ("H.265", "Main", False)
