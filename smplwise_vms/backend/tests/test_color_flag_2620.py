"""COLOR-FLAG-2620: Provision-ISR recorders that mark their ordinary YCbCr video as identity / GBR in the SPS VUI
(`matrix_coefficients=0`, NMC site 2026-12-10) show green / magenta in a client that honours the flag. Every go2rtc ffmpeg source
Arx builds for such a recorder (live main / sub, playback) rewrites the colour description to BT.709 with ffmpeg's
`h264_metadata` / `hevc_metadata` bitstream filter - lossless, no re-encode - under the recorder setting `nvr_extra.color_fix`
(auto | on | off; auto = on for Provision-ISR). The source form (two `#raw=` parameters, no space) was verified on the runner
against go2rtc 1.9.14 and 1.10.0 (docs/changes/COLOR-FLAG-2620.md). Fakes only: no device, no go2rtc."""
from __future__ import annotations

import dataclasses
import datetime as dt
import json
import sys
from pathlib import Path

import pytest

from smplwise.services import go2rtc as g2
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import vendor_io

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import HOST, PASSWORD, USER, FakeProvision, settings_for  # noqa: E402

BASE = f"rtsp://{USER}:{PASSWORD}@{HOST}:554"
URL = f"{BASE}/chID=11&streamType=main"
VUI = "colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"
# COLORFIX-FRAME-2633: the metadata filter runs behind a unit guard (slices and parameter sets only), see tests/test_colorfix_frame_2633.py
GUARD_264 = "filter_units=remove_types=6,filter_units=pass_types=1-8"
GUARD_265 = "filter_units=pass_types=0-34"
FIX_264 = f"#raw=-bsf:v#raw={GUARD_264},h264_metadata={VUI}"
FIX_265 = f"#raw=-bsf:v#raw={GUARD_265},hevc_metadata={VUI}"


# ---------------------------------------------------------------------------------------------- the source string

def test_h264_source_gets_the_lossless_vui_rewrite_by_default(settings):
    """The exact string the runner check played through go2rtc 1.9.14 / 1.10.0 (ffprobe: High 5.1, bt709/bt709/bt709, copy)."""
    assert vendor_io.go2rtc_source(settings_for(settings), URL, "h264") == f"ffmpeg:{URL}#video=copy{FIX_264}#backchannel=0"


def test_h265_source_gets_the_hevc_filter(settings):
    assert vendor_io.go2rtc_source(settings_for(settings), URL, "h265") == f"ffmpeg:{URL}#video=copy{FIX_265}#backchannel=0"


@pytest.mark.parametrize("codec, fix", [("H.264", FIX_264), ("avc", FIX_264), ("H.264+", FIX_264), ("hevc", FIX_265),
                                        ("H.265", FIX_265), ("SmartH265", FIX_265)])
def test_codec_spellings_are_folded(settings, codec, fix):
    assert vendor_io.go2rtc_source(settings_for(settings), URL, codec) == f"ffmpeg:{URL}#video=copy{fix}#backchannel=0"


@pytest.mark.parametrize("codec", [None, "", "mjpeg", "mpeg4", "other"])
def test_unknown_or_other_codec_gets_no_filter(settings, codec):
    """A wrong filter makes ffmpeg exit before any video (runner: `h264_metadata` on H.265 -> no stream): unknown = no rewrite."""
    assert vendor_io.go2rtc_source(settings_for(settings), URL, codec) == f"ffmpeg:{URL}#video=copy#backchannel=0"


def test_without_codec_the_source_is_unchanged_from_2_61(settings):
    """Callers that pass no codec (and the 2.61 call shape) keep the old source byte for byte."""
    assert vendor_io.go2rtc_source(settings_for(settings), URL) == f"ffmpeg:{URL}#video=copy#backchannel=0"


@pytest.mark.parametrize("mode, on", [("auto", True), ("on", True), ("off", False), ("", True), (None, True), ("ON", True),
                                      (" off ", False), ("bogus", True)])
def test_the_setting(settings, mode, on):
    s = settings_for(settings, color_fix=mode)
    want = f"ffmpeg:{URL}#video=copy{FIX_264 if on else ''}#backchannel=0"
    assert vendor_io.go2rtc_source(s, URL, "h264") == want
    assert vendor_io.color_fix_on(s) is on


def test_auto_is_on_only_for_provision(settings):
    assert vendor_io.color_fix_on(settings_for(settings)) is True
    hik = dataclasses.replace(settings, nvr_vendor="hikvision", nvr_extra={})
    assert vendor_io.color_fix_on(hik) is False
    assert vendor_io.color_fix_on(dataclasses.replace(hik, nvr_extra={"color_fix": "on"})) is True


def test_native_rtsp_client_runs_no_ffmpeg_so_no_filter(settings):
    s = settings_for(settings, go2rtc_source="rtsp", color_fix="on")
    assert vendor_io.go2rtc_source(s, URL, "h264") == f"{URL}#backchannel=0"


def test_two_way_talk_keeps_the_fix_and_drops_only_the_backchannel_parameter(settings):
    assert vendor_io.go2rtc_source(settings_for(settings, backchannel=True), URL, "h264") == f"ffmpeg:{URL}#video=copy{FIX_264}"


@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_the_source_has_no_space(settings, codec):
    """go2rtc 1.9.14 / 1.10.0 refuse an API-written source with a space (400 "source with spaces may be insecure")."""
    src = vendor_io.go2rtc_source(settings_for(settings), URL, codec)
    assert " " not in src and "\t" not in src and "\n" not in src


def test_raw_parameters_are_option_then_value(settings):
    """go2rtc appends each `#raw=` in order: `-bsf:v` must be immediately followed by the filter (ffmpeg's option value)."""
    src = vendor_io.go2rtc_source(settings_for(settings), URL, "h264")
    params = src.split("#")[1:]
    i = params.index("raw=-bsf:v")
    assert params[i + 1] == f"raw={GUARD_264},h264_metadata={VUI}" and params.count("raw=-bsf:v") == 1


def test_go2rtc_source_comparison_sees_the_change_and_then_nothing(settings):
    """An upgraded add-on rewrites the 2.61 source once (DIFFERENT), and a second pass leaves it (SAME)."""
    old = vendor_io.go2rtc_source(settings_for(settings), URL)
    new = vendor_io.go2rtc_source(settings_for(settings), URL, "h264")
    assert g2.compare_source(old, new) == g2.DIFFERENT
    assert g2.compare_source(new, new) == g2.SAME
    # go2rtc >= 1.9.15 shows the source without its user and password
    shown = new.replace(f"{USER}:{PASSWORD}@", "")
    assert g2.compare_source(shown, new) == g2.SAME_IF_HIDDEN


# ---------------------------------------------------------------------------------------------- live sources and the registry

@pytest.fixture()
def fake(monkeypatch) -> FakeProvision:
    pisr.clear_auth_cache()
    f = FakeProvision()
    f.shape = "live"
    f.names = {1: "Gate", 2: "Lobby", 3: "Yard", 4: "Roof"}
    f.install(monkeypatch)
    return f


def test_live_sources_take_the_codec(settings, fake):
    s = settings_for(settings, auth="basic", rtsp_style="path")
    src = vendor_io.LiveSources()
    assert src.url(s, "nvr-1", 3, "main", "h264") == f"ffmpeg:{BASE}/chID=3&streamType=main#video=copy{FIX_264}#backchannel=0"
    assert src.url(s, "nvr-1", 3, "sub", "h265") == f"ffmpeg:{BASE}/chID=3&streamType=sub#video=copy{FIX_265}#backchannel=0"
    assert src.url(s, "nvr-1", 3, "sub") == f"ffmpeg:{BASE}/chID=3&streamType=sub#video=copy#backchannel=0"


def test_the_plain_live_url_stays_free_of_go2rtc_parameters(settings, fake):
    """Thumbnails / frames hand the adapter's URL to the local ffmpeg, which renders colours right with or without the flag."""
    a = pisr.ProvisionIsrAdapter("nvr-1", settings_for(settings, auth="basic"), transport=fake.transport())
    assert "#" not in a.live_source("1", "main")


def _cam(main: str | None, sub: str | None) -> dict:
    enc = {k: {"codec": v, "profile": "baseline"} for k, v in (("main", main), ("sub", sub)) if v}
    return {"id": "c1", "recorder_id": "nvr-1", "channel": 1, "main_track": 1, "capabilities_json": json.dumps({"encoding": enc})}


def test_media_route_passes_the_registry_codec(settings, monkeypatch):
    """routers/media.ensure_camera_stream: the registry codec of the requested profile picks the filter."""
    from smplwise.routers import media

    calls: list[tuple] = []
    monkeypatch.setattr(vendor_io.LiveSources, "url", lambda self, rs, rid, ch, profile, codec=None: calls.append((profile, codec)) or f"ffmpeg:{URL}")
    monkeypatch.setattr(g2.Go2rtc, "ensure_stream", lambda self, name, src, check=None: "created")
    monkeypatch.setattr("smplwise.recorder_scope.camera_settings", lambda s, cam: s)
    s = dataclasses.replace(settings_for(settings), go2rtc_url="http://go2rtc.test:1984")
    cam = _cam("H.264", "H.265")
    media.ensure_camera_stream(s, cam, "main")
    media.ensure_camera_stream(s, cam, "sub")
    media.ensure_camera_stream(s, _cam(None, None), "main")
    assert calls == [("main", "h264"), ("sub", "h265"), ("main", None)]


# ---------------------------------------------------------------------------------------------- playback

def _session(codec: str | None):
    from smplwise.services import playback as pb

    now = dt.datetime(2026, 12, 10, 10, 0, tzinfo=dt.timezone.utc)
    return pb.PlaybackSession(id="abc", camera_id="c1", channel=8, track_id=8, user_id="u", username="u", requested_at=now,
                              end_at=now + dt.timedelta(minutes=5), stream="", tz_name="Asia/Jerusalem", recorder_id="nvr-1", codec=codec), now


@pytest.mark.parametrize("codec, fix", [("h264", FIX_264), ("h265", FIX_265), (None, "")])
def test_playback_source_gets_the_fix_for_the_recording_codec(settings, monkeypatch, codec, fix):
    from smplwise.services import playback as pb

    created: list[str] = []
    monkeypatch.setattr(pb, "playback_rtsp_url", lambda rs, *a, **k: f"{BASE}/chID=8&date=2026-12-10&time=12:00:00&timelen=300&streamType=main&action=playback")
    monkeypatch.setattr(g2.Go2rtc, "create_stream", lambda self, name, src: created.append(src) or "created")
    monkeypatch.setattr(g2.Go2rtc, "ensure_stream", lambda self, name, src, check=None: created.append(src) or "created")
    monkeypatch.setattr("smplwise.recorder_scope.settings_for", lambda s, rid: s)
    s = dataclasses.replace(settings_for(settings), go2rtc_url="http://go2rtc.test:1984")
    session, now = _session(codec)
    pb._create_stream(s, session, now)
    assert created == [f"ffmpeg:{BASE}/chID=8&date=2026-12-10&time=12:00:00&timelen=300&streamType=main&action=playback#video=copy{fix}#backchannel=0"]
    created.clear()
    pb._create_stream(dataclasses.replace(s, nvr_extra={"color_fix": "off"}), session, now)
    assert FIX_264 not in created[0] and FIX_265 not in created[0]


def test_playback_session_reads_the_main_codec_of_the_registry():
    from smplwise.services import playback as pb

    assert pb._recording_codec(_cam("H.265", "H.264")) == "h265"
    assert pb._recording_codec(_cam(None, "H.264")) is None
    assert pb._recording_codec({"id": "c1", "channel": 8, "main_track": 8}) is None  # no registry entry at all


# ---------------------------------------------------------------------------------------------- the connection field

def test_the_setting_is_an_advanced_connection_select(settings):
    from smplwise.services.recorders import registry

    undo = pisr.register(selectable=True)
    try:
        f = next(x for x in registry.SPEC_BY_ID[pisr.VENDOR].fields if x.key == "color_fix")
        assert f.kind == "select" and f.label == "תיקון צבעים בזרם" and f.advanced
        assert [o[0] for o in f.options] == ["auto", "on", "off"]  # the first option is the form's default
    finally:
        undo()


@pytest.mark.parametrize("value, ok", [("auto", True), ("on", True), ("off", True), ("maybe", False), (True, False), ("", False)])
def test_the_connection_form_accepts_only_the_listed_values(settings, value, ok):
    from smplwise.errors import ApiError
    from smplwise.routers import nvr_connection as nc
    from smplwise.services.recorders import registry

    undo = pisr.register(selectable=True)
    try:
        f = next(x for x in registry.SPEC_BY_ID[pisr.VENDOR].fields if x.key == "color_fix")
        if ok:
            assert nc._extra_value(f, value) == value
        else:
            with pytest.raises(ApiError) as exc:
                nc._extra_value(f, value)
            assert exc.value.code == "extra_invalid"
    finally:
        undo()
