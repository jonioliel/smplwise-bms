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

import httpx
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
    assert str(e.value.user_message) == "Smart codec אינו קיים בקידוד H.264. כבו את Smart codec ושמרו שוב.", "turn it off - not 'choose another value'"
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


# ------------------------------------------------------------------------------------------------ safety review 2026-12-13: undo exactness

def _wrap_set(fake: FakeProvisionNmc, before=None, after=None) -> dict:
    """Wrap the fake's SetVideoStreamConfig (the Sets counted from 1 after the wrap): `before(n, request, ch)` may answer instead of
    the device; `after(n, request, ch, answer)` runs once the device applied the Set (it may raise, as a lost answer does)."""
    orig = fake._SetVideoStreamConfig
    n = {"sets": 0}

    def patched(request, ch):
        n["sets"] += 1
        if before is not None:
            got = before(n["sets"], request, ch)
            if got is not None:
                return got
        answer = orig(request, ch)
        if after is not None:
            after(n["sets"], request, ch, answer)
        return answer

    fake._SetVideoStreamConfig = patched
    return n


def _refused(fake: FakeProvisionNmc, request):
    fake.set_bodies.append(request.content.decode())
    return fake._xml(request, '<?xml version="1.0" encoding="utf-8"?><config status="failed" errorCode="3"/>', 400)


def _first_answer_lost(n, request, ch, answer):
    if n == 1:
        raise httpx.ReadTimeout("the answer was lost after the device applied the Set", request=request)


def _row(app, cid: str) -> dict:
    with app.state.db.connection(mode="read") as conn:
        return dict(conn.execute("SELECT * FROM nvr_changes WHERE id = ?", (cid,)).fetchone())


def _phase(app, action: str, phase: str) -> list[dict]:
    return [details(a) for a in audits(app, action) if details(a).get("phase") == phase]


def _undo(c: TestClient, cid: str, **extra):
    return c.post(f"/api/v1/nvr/changes/{cid}/rollback", json={"confirm": True, **extra})


def _restore(c: TestClient, cid: str, cam: str, ref: str, remaining: dict):
    """Re-review R1: "restore the remaining values" exactly as its confirmation shows them - the stream's etag and {field: value to write}."""
    return _undo(c, cid, restore_remaining=True, if_match=etag(c, cam, ref), fields={k: v[1] for k, v in remaining.items()})


def test_undo_remaining_sorts_values_into_written_back_unconfirmed_and_lost():
    original = {"codec": ["H.264", "H.265"], "smart_codec": [False, True], "quality": [None, 3], "b_frames": [False, True], "gop": [50, 30],
                "bitrate_kbps": {"from": 4096, "to": 3072, "unconfirmed": True}, "fps": {"from": 25.0, "to": 20.0, "unconfirmed": True}}
    parsed = {"codec": "H.265", "smart_codec": True, "quality": 3, "b_frames": True, "gop": 50, "bitrate_kbps": 3072, "fps": 20.0, "fields": {}}
    ours, unconfirmed, lost = nvr_settings.undo_remaining(original, parsed)
    assert ours == {"codec": ["H.265", "H.264"], "smart_codec": [True, False]}
    assert unconfirmed == {"bitrate_kbps": [3072, 4096], "fps": [20.0, 25.0]}
    assert lost == {"quality": [3, None], "b_frames": [True, False]}, "no value before, and B-frames: never written back"
    # a field the stream's document no longer carries cannot be written either - except the CBR bitrate, inserted with the switch to CBR
    gone = {**parsed, "bitrate_mode": "VBR", "fields": {"bitrate_kbps": {"supported": False, "editable": False}}}
    assert nvr_settings.undo_remaining({"bitrate_kbps": [4096, 3072]}, gone)[2] == {"bitrate_kbps": [3072, 4096]}
    assert nvr_settings.undo_remaining({"bitrate_kbps": [4096, 3072], "bitrate_mode": ["CBR", "VBR"]}, gone)[0] == {
        "bitrate_kbps": [3072, 4096], "bitrate_mode": ["VBR", "CBR"]}


def test_finding1_a_value_that_had_none_is_never_written_back_and_codec_and_smart_codec_still_go_back(site):
    """The sub stream on CBR has no quality; H.265+ makes the (fake) NVR switch it to VBR and show quality 3. The undo used to send
    quality=None: 422 forever, the camera stuck on H.265+. Now it writes codec, smart codec and the mode back, reports the quality it
    cannot put back (answer, undo row, audit) and is judged on what it wrote."""
    app, c, fake, ids, s = site

    def plus_forces_vbr(n, request, ch, answer):
        st = fake._state(ch)[2]
        if answer.status_code == 200 and st["encodeType"].endswith("plus") and st["bitRateType"] == "CBR":
            st["bitRateType"], st["quality"] = "VBR", "medium"

    _wrap_set(fake, after=plus_forces_vbr)
    r = c.put(f"/api/v1/nvr/cameras/{ids[2]}/streams/202", json={"if_match": etag(c, ids[2], "202"), "confirm": True,
                                                                  "changes": {"codec": "H.265", "smart_codec": True}})
    assert r.status_code == 200, r.text
    assert r.json()["device_changed"] == {"bitrate_mode": ["CBR", "VBR"], "quality": [None, 3]}
    cid = r.json()["change"]["id"]
    u = _undo(c, cid)
    assert u.status_code == 201, u.text
    assert u.json()["not_restored"] == {"quality": [3, None]}
    assert "<encodeType>h264</encodeType>" in fake.set_bodies[-1] and "<bitRateType>CBR</bitRateType>" in fake.set_bodies[-1]
    st = fake._state(2)[2]
    assert (st["encodeType"], st["bitRateType"], st["maxBitRate"]) == ("h264", "CBR", "512")
    assert _row(app, cid)["status"] == "rolled_back"
    undo = _row(app, u.json()["change"]["id"])
    assert undo["status"] == "applied"
    assert json.loads(undo["fields_json"]) == {"codec": ["H.265", "H.264"], "smart_codec": [True, False], "bitrate_mode": ["VBR", "CBR"],
                                               "quality": {"from": 3, "to": None, "not_restored": True}}
    assert "nvr.not_restored" in (undo["note_i18n"] or "")
    att, out = _phase(app, "nvr.rollback", "attempt"), _phase(app, "nvr.rollback", "outcome")
    assert att[-1]["not_restorable"] == {"quality": [3, None]} and "quality" not in att[-1]["fields"]
    assert out[-1]["status"] == "applied" and out[-1]["not_restored"] == {"quality": [3, None]}
    again = _undo(c, cid)
    assert (again.status_code, again.json()["code"]) == (409, "not_rollbackable")


def test_finding3_a_two_write_undo_whose_second_write_is_refused_is_resumed_by_the_next_undo(site):
    """The codec went back, the NVR moved the bitrate again and refused the completing write: the undo used to answer 409 stale forever.
    Now the change is marked partially restored and the next undo continues from the first undo row - ONE write of the bitrate alone."""
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    assert r.status_code == 200, r.text
    cid = r.json()["change"]["id"]
    _wrap_set(fake, before=lambda n, request, ch: _refused(fake, request) if n == 2 else None)
    u = _undo(c, cid)
    assert (u.status_code, u.json()["code"]) == (409, "nvr_rejected"), u.text
    assert [(x["status"], x["error"]) for x in change_rows(app)] == [("applied", "partially_restored"), ("diverged", "diverged"), ("refused", "nvr_rejected")]
    assert (fake._state(1)[1]["encodeType"], fake._state(1)[1]["maxBitRate"]) == ("h264", "3072")
    sets = len(fake.set_bodies)
    u = _undo(c, cid)
    assert u.status_code == 201, u.text
    assert len(fake.set_bodies) == sets + 1 and "<encodeType>" not in fake.set_bodies[-1] and "<maxBitRate>4096</maxBitRate>" in fake.set_bodies[-1]
    assert fake._state(1) == fake.initial()
    rows = change_rows(app)
    assert [(x["status"], x["error"]) for x in rows] == [("rolled_back", None), ("applied", None), ("refused", "nvr_rejected"), ("applied", None)]
    assert json.loads(rows[3]["fields_json"]) == {"bitrate_kbps": [3072, 4096]} and rows[3]["rollback_of"] == cid
    assert _phase(app, "nvr.rollback", "attempt")[-1]["resumes"] == rows[1]["id"]
    assert [(d["change_id"], d["completed_by"]) for d in _phase(app, "nvr.rollback", "complete")] == [(rows[1]["id"], rows[3]["id"])], "finding 7"


def test_finding4_the_completing_write_respects_the_batch_lock_and_the_undo_resumes_after_it(site):
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    cid = r.json()["change"]["id"]
    rid = _row(app, cid)["recorder_id"]
    with app.state.db.connection() as conn:
        key = nvr_settings.batch_lock_key(registry.adapter_for(conn, s, rid), rid)

    def batch_starts(n, request, ch, answer):  # another administrator starts a multi-camera change between the two undo writes
        if n == 1:
            with app.state.db.connection() as conn:
                conn.execute("INSERT INTO settings(key, value) VALUES (?, ?)", (key, '{"batch_id": "other"}'))

    _wrap_set(fake, after=batch_starts)
    u = _undo(c, cid)
    assert (u.status_code, u.json()["code"]) == (409, "batch_in_progress"), u.text
    assert len(fake.set_bodies) == 2, "no completing write while the batch holds the recorder"
    assert [(x["status"], x["error"]) for x in change_rows(app)] == [("applied", "partially_restored"), ("diverged", "diverged")]
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (key,))
    u = _undo(c, cid)
    assert u.status_code == 201, u.text
    assert fake._state(1) == fake.initial()


def test_finding2_an_unknown_outcome_records_the_other_changes_unconfirmed_and_only_the_operator_restores_them(site, monkeypatch):
    """A lost answer, settled `diverged`: the bitrate the NVR moved is recorded as unconfirmed (not provably ours). The undo puts the codec
    back and does NOT call itself done; only the explicit, confirmed "restore the remaining values" writes 4096 back."""
    monkeypatch.setattr(nvr_settings, "UNKNOWN_SETTLE_MIN_S", 0.0)
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "unnamed"
    _wrap_set(fake, after=_first_answer_lost)
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    assert (r.status_code, r.json()["details"].get("outcome")) == (503, "unknown"), r.text
    cid = r.json()["details"]["change_id"]
    assert nvr_settings.settle_pending(app.state.db, s, older_than_s=0) == 1
    row = _row(app, cid)
    assert (row["status"], row["error"]) == ("diverged", "diverged")
    assert json.loads(row["fields_json"]) == {"codec": ["H.264", "H.265"], "bitrate_kbps": {"from": 4096, "to": 3072, "unconfirmed": True}}
    assert "nvr.unclear_changed" in (row["note_i18n"] or "")
    settle = _phase(app, "nvr.stream.write", "settle")[-1]
    assert settle["status"] == "diverged" and settle["unconfirmed_fields"] == {"bitrate_kbps": [4096, 3072]}
    u = _undo(c, cid)
    assert (u.status_code, u.json()["code"]) == (409, "nvr_partially_restored"), u.text
    d = u.json()["details"]
    assert (d["remaining"], d["unconfirmed"], d["rollback_of"]) == ({"bitrate_kbps": [3072, 4096]}, ["bitrate_kbps"], cid)
    assert "<encodeType>h264</encodeType>" in fake.set_bodies[-1] and "<maxBitRate>" not in fake.set_bodies[-1], "never the unconfirmed value"
    assert (fake._state(1)[1]["encodeType"], fake._state(1)[1]["maxBitRate"]) == ("h264", "3072")
    assert (_row(app, cid)["status"], _row(app, cid)["error"]) == ("diverged", "partially_restored"), "not rolled_back while 4096 is missing"
    sets = len(fake.set_bodies)
    u = _undo(c, cid)  # a plain undo again: nothing written, the same answer
    assert (u.status_code, u.json()["code"], len(fake.set_bodies)) == (409, "nvr_partially_restored", sets)
    u = _restore(c, cid, ids[1], "101", d["remaining"])
    assert u.status_code == 201, u.text
    assert "<encodeType>" not in fake.set_bodies[-1] and "<maxBitRate>4096</maxBitRate>" in fake.set_bodies[-1]
    assert fake._state(1) == fake.initial()
    assert _row(app, cid)["status"] == "rolled_back"
    last = _row(app, u.json()["change"]["id"])
    assert "nvr.rollback_remaining" in (last["note_i18n"] or "") and json.loads(last["fields_json"]) == {"bitrate_kbps": [3072, 4096]}
    assert _phase(app, "nvr.rollback", "attempt")[-1]["remaining"] is True


def test_finding2_bulk_an_unknown_batch_item_is_recorded_unconfirmed_and_left_to_the_operator(site):
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "unnamed"
    _wrap_set(fake, after=_first_answer_lost)
    p = c.post(PREVIEW, json={"settings": {"codec": "H.265"}, "targets": refs(ids, (1, 2), ("01",))}).json()
    done = wait_done(c, c.post(START, json={"confirm": True, "settings": {"codec": "H.265"}, "targets": planned(p)}).json()["batch_id"])
    assert (done["state"], done["stopped_reason"]) == ("interrupted", "unknown_diverged"), done
    item = done["items"][0]
    assert item["status"] == "diverged" and item["fields"] == {"codec": ["H.264", "H.265"], "bitrate_kbps": {"from": 4096, "to": 3072, "unconfirmed": True}}
    assert fake._state(2) == fake.initial(), "the batch stopped at the unclear item"
    u = c.post(f"/api/v1/nvr/stream-batches/{done['batch_id']}/rollback", json={"confirm": True})
    assert (u.status_code, u.json()["code"]) == (409, "not_rollbackable"), "undo-all never touches an unclear item"
    u = _undo(c, item["change_id"])
    assert (u.status_code, u.json()["code"]) == (409, "nvr_partially_restored"), u.text
    u = _restore(c, item["change_id"], ids[1], "101", u.json()["details"]["remaining"])
    assert u.status_code == 201, u.text
    assert fake._state(1) == fake.initial()


def test_finding6_an_undo_writes_back_the_smart_variant_token_the_stream_had(site):
    app, c, fake, ids, s = site
    fake.tokens[1] = ["h264", "h265", "h264plus", "h265plus", "h265smart"]
    fake._state(1)[1]["encodeType"] = "h265smart"
    pisr.clear_auth_cache()
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True,
                                                                  "changes": {"codec": "H.264", "smart_codec": False}})
    assert r.status_code == 200, r.text
    assert fake._state(1)[1]["encodeType"] == "h264"
    u = _undo(c, r.json()["change"]["id"])
    assert u.status_code == 201, u.text
    assert "<encodeType>h265smart</encodeType>" in fake.set_bodies[-1] and fake._state(1)[1]["encodeType"] == "h265smart", "not h265plus"


# ------------------------------------------------------------------------------------------------ re-review 2026-12-13 (R1-R10)

def _unknown_then_partial(site, monkeypatch):
    """A lost answer settled `diverged` with the bitrate recorded unconfirmed; the plain undo puts the codec back and answers 409
    `nvr_partially_restored` (the bitrate is left to the operator)."""
    monkeypatch.setattr(nvr_settings, "UNKNOWN_SETTLE_MIN_S", 0.0)
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "unnamed"
    _wrap_set(fake, after=_first_answer_lost)
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    cid = r.json()["details"]["change_id"]
    assert nvr_settings.settle_pending(app.state.db, s, older_than_s=0) == 1
    u = _undo(c, cid)
    assert (u.status_code, u.json()["code"]) == (409, "nvr_partially_restored"), u.text
    assert (fake._state(1)[1]["encodeType"], fake._state(1)[1]["maxBitRate"]) == ("h264", "3072")
    return app, c, fake, ids, s, cid, u


def _partials(c: TestClient, cam: str) -> list[dict]:
    r = c.get("/api/v1/nvr/changes", params={"camera_id": cam, "partially_restored": "true"})
    assert r.status_code == 200, r.text
    return r.json()["changes"]


def _denied(app, action: str) -> list[str]:
    return [a["reason"] for a in audits(app, action) if a["decision"] == "denied"]


def test_rereview_r1_restore_remaining_is_bound_to_the_etag_and_the_values_its_confirmation_showed(site, monkeypatch):
    app, c, fake, ids, s, cid, u = _unknown_then_partial(site, monkeypatch)
    d = u.json()["details"]
    assert d["etag"] == etag(c, ids[1], "101") and d["actions"] == ["restore_remaining", "leave_as_is"]
    assert "השארה כפי שהוא" in u.json()["user_message"] and "החזרת הערכים הנותרים" in u.json()["user_message"]
    sets = len(fake.set_bodies)
    r = _undo(c, cid, restore_remaining=True)  # not bound to a confirmation at all
    assert (r.status_code, r.json()["code"]) == (422, "validation"), r.text
    for shown in ({"bitrate_kbps": 4096, "gop": 50}, {"bitrate_kbps": 2048}, {"gop": 50}):  # another set / another value than the server's
        r = _undo(c, cid, restore_remaining=True, if_match=d["etag"], fields=shown)
        assert (r.status_code, r.json()["code"]) == (409, "stale"), (shown, r.text)
        assert r.json()["details"]["remaining"] == {"bitrate_kbps": [3072, 4096]}
    fake._state(1)[1]["maxBitRate"] = "2048"  # another administrator, after the dialog was built
    r = _undo(c, cid, restore_remaining=True, if_match=d["etag"], fields={"bitrate_kbps": 4096})
    assert (r.status_code, r.json()["code"]) == (409, "stale"), r.text
    assert len(fake.set_bodies) == sets and fake._state(1)[1]["maxBitRate"] == "2048", "nothing written"
    assert _denied(app, "nvr.rollback").count("stale") == 4 and "validation" in _denied(app, "nvr.rollback")
    fake._state(1)[1]["maxBitRate"] = "3072"  # back to what the dialog showed
    r = _restore(c, cid, ids[1], "101", d["remaining"])
    assert r.status_code == 201 and r.json()["written"] is True, r.text
    assert fake._state(1) == fake.initial() and len(fake.set_bodies) == sets + 1
    r = _undo(c, cid, restore_remaining=True, if_match=etag(c, ids[1], "101"), fields={"bitrate_kbps": 4096})  # a replay
    assert (r.status_code, r.json()["code"]) == (409, "not_rollbackable") and len(fake.set_bodies) == sets + 1


def test_rereview_r2_leave_as_is_closes_a_partially_restored_change_without_any_write(site, monkeypatch):
    app, c, fake, ids, s, cid, u = _unknown_then_partial(site, monkeypatch)
    assert [x["id"] for x in _partials(c, ids[1])] == [cid] and _partials(c, ids[1])[0]["partially_restored"] is True
    sets = len(fake.set_bodies)
    r = _undo(c, cid, leave_as_is=True, restore_remaining=True)
    assert (r.status_code, r.json()["code"]) == (422, "validation"), r.text
    r = _undo(c, cid, leave_as_is=True)
    assert r.status_code == 201, r.text
    assert (r.json()["written"], r.json()["left"], r.json()["change"]["status"]) == (False, {"bitrate_kbps": [3072, 4096]}, "closed_partial")
    assert len(fake.set_bodies) == sets and fake._state(1)[1]["maxBitRate"] == "3072", "no device write"
    row = _row(app, cid)
    assert (row["status"], row["error"]) == ("closed_partial", None) and "nvr.left_as_is" in (row["note_i18n"] or "")
    leave = _phase(app, "nvr.rollback", "leave")
    assert len(leave) == 1 and (leave[0]["change_id"], leave[0]["left"], leave[0]["unconfirmed"], leave[0]["written"]) == (
        cid, {"bitrate_kbps": [3072, 4096]}, ["bitrate_kbps"], False)
    assert _partials(c, ids[1]) == []
    got = c.get(f"/api/v1/nvr/changes/{cid}").json()
    assert (got["status"], got["partially_restored"]) == ("closed_partial", False)
    r = _undo(c, cid, leave_as_is=True)
    assert (r.status_code, r.json()["code"]) == (409, "not_partially_restored"), r.text
    r = _undo(c, cid)
    assert (r.status_code, r.json()["code"]) == (409, "not_rollbackable"), r.text
    assert "not_partially_restored" in _denied(app, "nvr.rollback") and len(fake.set_bodies) == sets
    # a change that is not partially restored is never "left"
    r = c.put(f"/api/v1/nvr/cameras/{ids[2]}/streams/201", json={"if_match": etag(c, ids[2], "201"), "confirm": True, "changes": {"codec": "H.265"}})
    assert r.status_code == 200, r.text
    r = _undo(c, r.json()["change"]["id"], leave_as_is=True)
    assert (r.status_code, r.json()["code"]) == (409, "not_partially_restored"), r.text


def test_rereview_r3_the_partial_undo_and_its_409_are_audited_as_partial(site, monkeypatch):
    app, c, fake, ids, s, cid, u = _unknown_then_partial(site, monkeypatch)
    out = [a for a in audits(app, "nvr.rollback") if details(a).get("phase") == "outcome"][-1]
    d = details(out)
    assert (out["decision"], out["reason"], d["status"]) == ("denied", "partially_restored", "applied")
    assert (d["outcome"], d["remaining"], d["unconfirmed"]) == ("partially_restored", ["bitrate_kbps"], ["bitrate_kbps"])
    answer = [a for a in audits(app, "nvr.rollback") if details(a).get("phase") == "answer"]
    assert len(answer) == 1 and (answer[0]["decision"], answer[0]["reason"]) == ("denied", "nvr_partially_restored")
    assert (details(answer[0])["change_id"], details(answer[0])["remaining"]) == (u.json()["details"]["change_id"], ["bitrate_kbps"])


def test_rereview_r3_a_settled_undo_that_leaves_values_is_audited_as_partial(site, monkeypatch):
    monkeypatch.setattr(nvr_settings, "UNKNOWN_SETTLE_MIN_S", 0.0)
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "unnamed"

    def lost(n, request, ch, answer):  # the change's answer and the undo's answer are both lost
        if n in (1, 2):
            raise httpx.ReadTimeout("lost", request=request)

    _wrap_set(fake, after=lost)
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    cid = r.json()["details"]["change_id"]
    assert nvr_settings.settle_pending(app.state.db, s, older_than_s=0) == 1
    u = _undo(c, cid)
    assert (u.status_code, u.json()["details"].get("outcome")) == (503, "unknown"), u.text
    assert nvr_settings.settle_pending(app.state.db, s, older_than_s=0) == 1
    settle = [a for a in audits(app, "nvr.rollback") if details(a).get("phase") == "settle"][-1]
    d = details(settle)
    assert (settle["decision"], settle["reason"], d["status"]) == ("denied", "partially_restored", "applied")
    assert (d["outcome"], d["remaining"], d["unconfirmed"]) == ("partially_restored", ["bitrate_kbps"], ["bitrate_kbps"])
    assert (_row(app, cid)["status"], _row(app, cid)["error"]) == ("diverged", "partially_restored")


def test_rereview_r5_a_partially_restored_change_stays_listed_whatever_its_age(site):
    """The device keeps pulling the restored bitrate back: every try adds a no_effect row, the change drops out of the newest rows,
    and `?partially_restored=true` still lists it (one write per try, no loop)."""
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    cid = r.json()["change"]["id"]

    def clamp(n, request, ch, answer):
        if int(fake._state(1)[1]["maxBitRate"]) > 3072:
            fake._state(1)[1]["maxBitRate"] = "3072"

    _wrap_set(fake, after=clamp)
    sets = len(fake.set_bodies)
    for _ in range(6):
        u = _undo(c, cid)
        assert u.status_code == 409, u.text
    assert len(fake.set_bodies) == sets + 7, "two writes the first time, then one bitrate write per try"
    newest = c.get("/api/v1/nvr/changes", params={"camera_id": ids[1], "limit": 5}).json()["changes"]
    assert cid not in [x["id"] for x in newest] and all(x["partially_restored"] is False for x in newest)
    listed = _partials(c, ids[1])
    assert [x["id"] for x in listed] == [cid] and listed[0]["partially_restored"] is True
    assert c.get(f"/api/v1/nvr/changes/{cid}").json()["partially_restored"] is True


def test_rereview_r6_r7_undo_all_steps_over_a_stream_it_cannot_complete_and_shows_it_partial(site):
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    p = c.post(PREVIEW, json={"settings": {"codec": "H.265"}, "targets": refs(ids, (1, 2), ("01",))}).json()
    done = wait_done(c, c.post(START, json={"confirm": True, "settings": {"codec": "H.265"}, "targets": planned(p)}).json()["batch_id"])
    assert done["state"] == "completed", done

    def stubborn(n, request, ch, answer):  # channel 2 takes the codec back but always pulls the bitrate into its range
        if ch == 2 and int(fake._state(2)[1]["maxBitRate"]) > 3072:
            fake._state(2)[1]["maxBitRate"] = "3072"

    _wrap_set(fake, after=stubborn)
    u = c.post(f"/api/v1/nvr/stream-batches/{done['batch_id']}/rollback", json={"confirm": True})
    assert u.status_code == 202, u.text
    back = wait_done(c, u.json()["batch_id"])
    assert (back["state"], back["stopped_reason"], back["skipped"], back["partially_restored"]) == ("completed", None, 1, 1), back
    by = {i["stream_ref"]: i for i in back["items"]}
    assert [i["stream_ref"] for i in back["items"]] == ["201", "101"], "reverse order, and the run carried on past channel 2"
    assert (by["201"]["skipped"], by["201"]["error_code"], by["201"]["user_message"]) == (True, "partially_restored", "בוטל חלקית.")
    assert by["101"]["status"] == "applied" and by["101"]["error_code"] is None
    assert fake._state(1) == fake.initial() and (fake._state(2)[1]["encodeType"], fake._state(2)[1]["maxBitRate"]) == ("h264", "3072")
    src = c.get(f"/api/v1/nvr/stream-batches/{done['batch_id']}").json()
    sby = {i["stream_ref"]: i for i in src["items"]}
    assert (sby["201"]["status"], sby["201"]["error_code"], sby["201"]["user_message"]) == ("applied", "partially_restored", "בוטל חלקית.")
    assert sby["101"]["status"] == "rolled_back" and src["partially_restored"] == 1
    skip = [details(a) for a in audits(app, "nvr.stream.batch.rollback") if details(a).get("phase") == "skip"]
    assert len(skip) == 1 and skip[0]["stream_ref"] == "201"


def test_rereview_r7_a_second_undo_all_starts_with_the_streams_no_undo_has_tried(site):
    app, c, fake, ids, s = site
    p = c.post(PREVIEW, json={"settings": {"codec": "H.265"}, "targets": refs(ids, (1, 2), ("01",))}).json()
    done = wait_done(c, c.post(START, json={"confirm": True, "settings": {"codec": "H.265"}, "targets": planned(p)}).json()["batch_id"])
    assert done["state"] == "completed", done
    ch2 = next(i for i in done["items"] if i["stream_ref"] == "201")["change_id"]
    _wrap_set(fake, before=lambda n, request, ch: _refused(fake, request) if n == 1 else None)
    u = _undo(c, ch2)  # an undo of channel 2 by hand, refused by the recorder: channel 2 has been tried
    assert (u.status_code, u.json()["code"]) == (409, "nvr_rejected"), u.text
    u = c.post(f"/api/v1/nvr/stream-batches/{done['batch_id']}/rollback", json={"confirm": True})
    back = wait_done(c, u.json()["batch_id"])
    assert [i["stream_ref"] for i in back["items"]] == ["101", "201"], "the untried stream first, although reverse order puts 201 first"
    assert back["state"] == "completed" and fake._state(1) == fake.initial() and fake._state(2) == fake.initial()


def test_rereview_r8_the_janitor_completes_the_first_undo_row_like_the_request_does(site, monkeypatch):
    monkeypatch.setattr(nvr_settings, "UNKNOWN_SETTLE_MIN_S", 0.0)
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    cid = r.json()["change"]["id"]

    def second_lost(n, request, ch, answer):  # the completing write's answer is lost
        if n == 2:
            raise httpx.ReadTimeout("lost", request=request)

    _wrap_set(fake, after=second_lost)
    u = _undo(c, cid)
    assert u.status_code == 503, u.text
    assert nvr_settings.settle_pending(app.state.db, s, older_than_s=0) == 1
    rows = change_rows(app)
    assert [(x["status"], x["error"]) for x in rows] == [("rolled_back", None), ("applied", None), ("applied", None)], rows
    complete = [a for a in audits(app, "nvr.rollback") if details(a).get("phase") == "complete"]
    assert len(complete) == 1 and (details(complete[0])["change_id"], details(complete[0])["completed_by"]) == (rows[1]["id"], rows[2]["id"])
    assert complete[0]["actor_user_id"] is None and fake._state(1) == fake.initial()


def test_rereview_r9_an_undo_of_the_undo_row_ends_the_partial_state(site, monkeypatch):
    app, c, fake, ids, s, cid, u = _unknown_then_partial(site, monkeypatch)
    u1 = u.json()["details"]["change_id"]
    r = _undo(c, u1)
    assert r.status_code == 201, r.text
    assert fake._state(1)[1]["encodeType"] == "h265"
    assert (_row(app, cid)["status"], _row(app, cid)["error"]) == ("diverged", None)
    assert _row(app, u1)["status"] == "rolled_back" and _partials(c, ids[1]) == []
    assert c.get(f"/api/v1/nvr/changes/{cid}").json()["partially_restored"] is False


def test_rereview_r9_a_stream_back_on_its_recorded_values_closes_the_change_without_a_write(site, monkeypatch):
    app, c, fake, ids, s, cid, u = _unknown_then_partial(site, monkeypatch)
    fake._state(1)[1]["maxBitRate"] = "4096"  # someone put the bitrate back on the recorder itself
    sets = len(fake.set_bodies)
    r = _undo(c, cid)
    assert r.status_code == 201 and r.json()["written"] is False, r.text
    assert len(fake.set_bodies) == sets and fake._state(1) == fake.initial()
    assert (_row(app, cid)["status"], _row(app, cid)["error"]) == ("rolled_back", None)
    closed = _phase(app, "nvr.rollback", "closed")
    assert len(closed) == 1 and (closed[0]["change_id"], closed[0]["reason"]) == (cid, "values_shown")
    assert _partials(c, ids[1]) == []


def test_rereview_r10_resume_needs_no_newer_change_of_the_stream(site):
    """Content-equal is not enough: two later changes through Arx (3072 -> 2048 -> 3072) bring the stream back to what the first undo
    row left, and the old change is no longer resumed."""
    app, c, fake, ids, s = site
    fake.clamp_on_codec_change = "always"
    r = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"codec": "H.265"}})
    cid = r.json()["change"]["id"]
    _wrap_set(fake, before=lambda n, request, ch: _refused(fake, request) if n == 2 else None)
    u = _undo(c, cid)
    assert (u.status_code, u.json()["code"]) == (409, "nvr_rejected"), u.text
    first_undo = change_rows(app)[1]
    for kbps in (2048, 3072):
        w = c.put(f"/api/v1/nvr/cameras/{ids[1]}/streams/101", json={"if_match": etag(c, ids[1], "101"), "confirm": True, "changes": {"bitrate_kbps": kbps}})
        assert w.status_code == 200, w.text
    assert etag(c, ids[1], "101") == first_undo["etag_after"], "the stream reads exactly as the first undo row left it"
    sets = len(fake.set_bodies)
    u = _undo(c, cid)
    assert (u.status_code, u.json()["code"]) == (409, "stale"), u.text
    assert len(fake.set_bodies) == sets and fake._state(1)[1]["maxBitRate"] == "3072"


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
