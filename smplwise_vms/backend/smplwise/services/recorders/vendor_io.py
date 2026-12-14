"""Vendor dispatch for the device reads the multi-NVR background work and media routes make (CR-025 wiring on CR-024).

The CR-020 / CR-024 code paths were written for Hikvision ISAPI (`nvr.discover_channels`, `go2rtc.hikvision_rtsp_url`,
`nvr.fetch_snapshot`, the alert stream). For a recorder whose connection names another vendor, those call sites ask this
module instead; Hikvision recorders take exactly the old path (`handles()` is False for them). Device I/O only, like the
adapters: no SQLite, no audit, no permission decisions."""
from __future__ import annotations

from typing import Any

from ...config import Settings
from .. import nvr
from .provision_isr import VENDOR as PROVISION, ProvisionIsrAdapter


def _enabled(settings: Settings) -> None:
    """Security review M3 (2026-10-04): every Provision device entry point refuses a recorder disabled or removed while the
    process runs (409 `recorder_unavailable`), like the Hikvision boundary - not only at the next start."""
    from ...mode import ensure_nvr, ensure_recorder_enabled

    ensure_nvr(settings)
    ensure_recorder_enabled(settings)


def handles(settings: Settings) -> bool:
    """True when this recorder's connection is a vendor served here (today: Provision-ISR)."""
    return (settings.nvr_vendor or "") == PROVISION


def adapter(settings: Settings, recorder_id: str) -> ProvisionIsrAdapter:
    return ProvisionIsrAdapter(recorder_id, settings)


def _registry_entry(enc: dict[str, Any]) -> dict[str, Any]:
    """A StreamEncoding.encoding of the adapter -> the codec-registry entry shape stream_codecs.build keeps. COLOR-FOLLOWUP-2621: the
    recorder's encodeLevel is its setting, not the stream's profile (provision_isr_xml.registry_profile_fields)."""
    from .provision_isr_xml import registry_profile_fields

    return {"codec": enc.get("codec"), "codec_raw": enc.get("codec_raw"), **registry_profile_fields(enc.get("profile")), "b_frames": enc.get("b_frames"),
            "svc": enc.get("svc"), "smart_codec": enc.get("smart_codec"), "resolution": enc.get("resolution"), "fps": enc.get("fps"),
            "gov_length": enc.get("gop"), "source": "provision_isr", "webrtc": enc.get("webrtc"), "reason": enc.get("webrtc_reason")}


def discover(settings: Settings, recorder_id: str) -> tuple[dict[str, Any], list[nvr.DiscoveredChannel], dict[int, dict[str, Any]], str | None]:
    """(device info {model, firmware, serial}, channels, encodings {channel: {"main": entry, "sub": entry}}, encodings error code).
    `serial` (GetDeviceInfo <sn>) is for the equipment register only (owner decision 2026-12-12, CR-024 section 7.4): the caller keeps
    it there and never answers or logs it.
    Channel names come from the device (the live NVR's GetChannelList); no recording track ids (Provision playback is
    addressed by channel, CR-025 P3)."""
    from ...errors import ApiError

    _enabled(settings)
    a = adapter(settings, recorder_id)
    info = a.device_info(refresh=True)
    # the recording "track" of a Provision camera is its channel: playback, search, thumbnails and exports address the
    # channel (CR-025 P3), so every `main_track` check of the Hikvision paths passes and carries the right number
    channels = [nvr.DiscoveredChannel(channel=int(c.channel or c.source_ref), name=c.name, online=c.online,
                                      main_track=int(c.channel or c.source_ref), sub_track=None) for c in a.list_channels()]
    encodings: dict[int, dict[str, Any]] = {}
    error: str | None = None
    try:
        for ch, streams in a.read_stream_encodings().items():
            by_role = {s.role: _registry_entry(s.encoding) for s in streams if s.role in ("main", "sub")}
            encodings[int(ch)] = by_role
    except ApiError as exc:
        error = exc.code
    return {"model": info.get("model"), "firmware": info.get("firmware"), "serial": a.device_serial()}, channels, encodings, error


class LiveSources:
    """go2rtc sources for one stream sync pass: one adapter per recorder (so GetStreamCaps is read once per channel)."""

    def __init__(self) -> None:
        self._adapters: dict[str, ProvisionIsrAdapter] = {}

    def url(self, settings: Settings, recorder_id: str, channel: int, profile: str, codec: str | None = None) -> str:
        """`codec`: the profile's codec family from the camera registry (`h264` | `h265` | None), which picks the colour fix's
        bitstream filter (COLOR-FLAG-2620, `go2rtc_source`) - unless the stream was seen live to carry another codec
        (COLOR-FOLLOWUP-2621, `live_fix_codec`). The live open (routers/media.py) and the stream sync (autosync) both build here, so
        they write one source."""
        _enabled(settings)
        a = self._adapters.get(recorder_id)
        if a is None:
            a = self._adapters[recorder_id] = adapter(settings, recorder_id)
        fix_codec = live_fix_codec(recorder_id, channel, profile, codec)
        src = go2rtc_source(settings, a.live_source(str(channel), profile), fix_codec)
        # M1: what this build carries, so a live socket that never starts is judged against it (services/colour_evidence.note_session)
        from ..colour_evidence import note_build

        note_build((recorder_id, int(channel), profile), live_filter_family(settings, fix_codec))
        return src


def snapshot(settings: Settings, recorder_id: str, channel: int) -> bytes:
    _enabled(settings)
    return adapter(settings, recorder_id).snapshot(str(channel))



# ---------------------------------------------------------------------------------------------- recordings (P3 wiring)

def playback_service(settings: Settings, recorder_id: str, tz_name: str):
    from .provision_playback import ProvisionPlayback

    return ProvisionPlayback(adapter(settings, recorder_id), tz_name)


def search(settings: Settings, recorder_id: str, channel: int, start, end, tz_name: str):
    """recordings.SearchResult of a Provision camera (device wall clock per the recorder's time basis)."""
    _enabled(settings)
    return playback_service(settings, recorder_id, tz_name).search(int(channel), start, end)


def playback_url(settings: Settings, recorder_id: str, channel: int, start, end, tz_name: str) -> str:
    from .provision_playback import rtsp_playback_url

    _enabled(settings)
    return rtsp_playback_url(settings, int(channel), start, end, tz_name, recorder_id=recorder_id)


def record_days(settings: Settings, recorder_id: str, channel: int, tz_name: str):
    """Local dates (device wall clock) with any recording on a Provision channel (SearchRecordDate: every month at once)."""
    _enabled(settings)
    return playback_service(settings, recorder_id, tz_name).record_days(int(channel))


def export_files(settings: Settings, recorder_id: str, channel: int, start, end, tz_name: str):
    _enabled(settings)
    return playback_service(settings, recorder_id, tz_name).export_files(int(channel), start, end)


def time_note(settings: Settings, recorder_id: str, tz_name: str) -> dict[str, Any] | None:
    """The recorder's time basis and whether the device clock rule differs from the installation zone - from the cache
    the playback module fills (no device call here; health must stay cheap). None before the first device read."""
    import datetime as dt

    from . import provision_playback as pp
    from . import provision_time as pt

    a = adapter(settings, recorder_id)
    basis = "iana" if str(a._extra.get("time_basis") or "").lower() == "iana" else "device"
    with pp._CACHE_LOCK:
        hit = pp._ZONES.get(a.device_key)
    if hit is None:
        return {"basis": basis, "known": False}
    _exp, tz, source, facts = hit
    now = dt.datetime.now(pt.UTC)
    iana = pt.iana(tz_name)
    differs_now = tz.utcoffset(now.astimezone(tz).replace(tzinfo=None)) != iana.utcoffset(now.astimezone(iana).replace(tzinfo=None))
    periods = pt.divergence(tz, iana, now.year) if source != "iana" else []
    return {"basis": basis, "known": True, "device_rule": facts.get("time_zone"), "source": source, "differs_now": bool(differs_now),
            "differs_periods": len(periods)}



def go2rtc_source(settings: Settings, rtsp_url: str, codec: str | None = None) -> str:
    """The go2rtc source for a Provision RTSP URL. Live finding 2026-10-04 (owner's NVR, HA2's go2rtc 1.9.14): go2rtc's own
    RTSP client gets NO tracks from this NVR (live and playback alike: "codecs not matched:  => ..."), while the same URL
    through go2rtc's ffmpeg source plays (1920x1080 H.264 over MSE in the browser). So the default wraps the URL in
    `ffmpeg:...#video=copy` (no re-encode; audio is not carried yet). `nvr_extra.go2rtc_source = "rtsp"` uses the native
    client for a firmware where it works. Only for go2rtc: thumbnails / frames hand the plain URL to the local ffmpeg.

    Live finding 2026-10-31 (NVR8-16400AN fw 1.4.7, go2rtc 1.9.14, read-only diagnosis): go2rtc's RTSP client sends
    `Require: www.onvif.org/ver20/backchannel` on DESCRIBE by default, and this NVR then answers with an SDP that holds ONLY
    the PCMU sendonly talk-back track - no video - so every consumer fails with "codecs not matched". Without that header the
    same path returns H.264 video (very likely also the cause of the 2026-10-04 native-client finding above). So every go2rtc
    source of a Provision recorder carries go2rtc's `#backchannel=0` (ffmpeg's own RTSP client never asks for the talk-back
    channel; the parameter is harmless there and keeps the source right if go2rtc ever pulls it natively).
    `nvr_extra.backchannel = true` ("two-way talk through the recorder", default off) leaves it out: talk-back needs it.

    COLOR-FLAG-2620: the ffmpeg source also rewrites the stream's colour description (`color_fix_params`, `codec` = the
    profile's codec family from the registry); the native client (`go2rtc_source = "rtsp"`) runs no ffmpeg and cannot."""
    extra = settings.nvr_extra if isinstance(settings.nvr_extra, dict) else {}
    if str(extra.get("go2rtc_source") or "ffmpeg").lower() == "rtsp":
        src = rtsp_url
    else:
        fix = color_fix_params(codec) if color_fix_on(settings) else []
        src = "#".join([f"ffmpeg:{rtsp_url}", "video=copy", *fix])
    return src if two_way_talk(settings) else with_backchannel_off(src)


# ---------------------------------------------------------------------------------------------- COLOR-FLAG-2620
# NMC site 2026-12-10 (private diagnosis, read-only): all three Provision-ISR recorders send H.264 whose SPS VUI says
# `colour_primaries=0`, `transfer_characteristics=0`, `matrix_coefficients=0` (identity / GBR) while the pixels are ordinary
# YCbCr 4:2:0. A client that honours the flag (the owner's Chrome, likely macOS) shows every camera green / magenta; Chrome on
# Windows ignores it. go2rtc only remuxes, so the fix is a lossless rewrite of the VUI in the ffmpeg remux go2rtc already runs:
# ffmpeg's `h264_metadata` / `hevc_metadata` bitstream filter with BT.709 (1/1/1) - no decode, no re-encode, the same codec,
# profile and level.
#
# go2rtc (1.9.14 and 1.10.0, runner check 2026-12-10) refuses an API-written source with a space ("source with spaces may be
# insecure"), so `#raw=-bsf:v <filter>` cannot be written as one parameter. go2rtc keeps every repeated `#raw=` in order and
# joins them into its ffmpeg command after `-i <input>`, so the option and its value are two `#raw=` parameters:
#   ffmpeg:<rtsp>#video=copy#raw=-bsf:v#raw=h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1
# (go2rtc runs `ffmpeg ... -i <rtsp> -bsf:v h264_metadata=... -c:v copy -an ... -f rtsp <go2rtc>`). The filter must match the
# codec: `h264_metadata` on an H.265 stream makes ffmpeg exit before any video, so a profile whose codec the registry does not
# know (or that is neither H.264 nor H.265) gets no filter. The value is a constant of this module, never input.
#
# COLORFIX-FRAME-2633 (NMC 2026-12-12, nvr-2 sub streams: one picture lost after every keyframe, dark-green tiles on a hardware
# decoder): `h264_metadata` / `hevc_metadata` parse EVERY unit of an access unit - SEI, filler, delimiters, not only the SPS they
# rewrite - and one unit they cannot read fails the whole access unit; ffmpeg then logs "Error applying bitstream filters to a
# packet" and goes on WITHOUT that packet, so the picture is silently gone (a plain `-c copy` never parses it and passes it). So the
# metadata filter is never handed a unit it does not need: ffmpeg's `filter_units` (which splits a packet into units without
# parsing their content) runs first in the same `-bsf:v` chain and passes only the coded pictures and the parameter sets -
#   H.264: unit types 1-5 (slices) and 7-8 (SPS, PPS): `remove_types=6` (SEI) then `pass_types=1-8`;
#   H.265: unit types 0-34 (slices, VPS, SPS, PPS): `pass_types=0-34`.
# What goes: SEI, access unit delimiters, filler, end-of-sequence and vendor-private units. go2rtc's own H.264 depacketiser
# already drops a leading SEI / delimiter and a browser needs none of them. The chain is written without `|` (filter_units' list
# separator) and without spaces, so the go2rtc source keeps to characters already in use there plus the chain's comma.
COLOR_FIX_KEY = "color_fix"
COLOR_FIX_MODES = ("auto", "on", "off")
COLOR_FIX_VUI = "colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"  # BT.709 (ITU-T H.264 / H.265 table E-3..E-5)
COLOR_FIX_FILTERS = {"h264": "h264_metadata", "h265": "hevc_metadata"}
COLOR_FIX_GUARDS = {"h264": "filter_units=remove_types=6,filter_units=pass_types=1-8", "h265": "filter_units=pass_types=0-34"}


def color_fix_mode(settings: Settings) -> str:
    """`nvr_extra.color_fix` ("תיקון צבעים בזרם"): `auto` (default, also for any unknown value), `on` or `off`."""
    extra = settings.nvr_extra if isinstance(settings.nvr_extra, dict) else {}
    v = str(extra.get(COLOR_FIX_KEY) or "auto").strip().lower()
    return v if v in COLOR_FIX_MODES else "auto"


def color_fix_on(settings: Settings) -> bool:
    """Whether this recorder's go2rtc sources get the colour fix: `on`, or `auto` on a Provision-ISR recorder (the only vendor
    whose sources this module builds; the NMC units send the bad flag on every stream and an MC=0 4:2:0 stream is never valid,
    so the rewrite cannot spoil a correct one beyond pinning it to BT.709); `off` never."""
    mode = color_fix_mode(settings)
    if mode == "off":
        return False
    return mode == "on" or handles(settings)


def color_fix_params(codec: str | None) -> list[str]:
    """The go2rtc `#` parameters of the colour fix for a codec family (`h264` | `h265`; `hevc` / `avc` and the vendors' spellings
    are folded); [] when the codec is unknown or another one."""
    chain = color_fix_chain(codec)
    return [] if chain is None else ["raw=-bsf:v", f"raw={chain}"]


def _color_fix_family(codec: str | None) -> str | None:
    from ..live_codec import codec_family

    family = codec_family({"codec": codec}) if codec else None
    return family if family in COLOR_FIX_FILTERS else None


def color_fix_filter_name(codec: str | None) -> str | None:
    """The metadata filter that rewrites the colour description of this codec family (`h264_metadata` | `hevc_metadata`); None for
    an unknown or other codec."""
    return COLOR_FIX_FILTERS.get(_color_fix_family(codec) or "")


def color_fix_chain(codec: str | None) -> str | None:
    """COLORFIX-FRAME-2633: the whole `-bsf:v` value of the colour fix - the unit guard, then the metadata filter (see the block
    comment above: the metadata filter drops a packet holding a unit it cannot read, so it only ever gets slices and parameter
    sets). None for an unknown or other codec. One string without spaces; a constant of this module, never input."""
    family = _color_fix_family(codec)
    return None if family is None else f"{COLOR_FIX_GUARDS[family]},{COLOR_FIX_FILTERS[family]}={COLOR_FIX_VUI}"


def color_fix_ffmpeg_args(codec: str | None) -> list[str]:
    """COLOR-FOLLOWUP-2621: the same lossless rewrite as ffmpeg command-line arguments, for a pipeline the add-on runs itself (an
    export's remux, `-c:v copy`): `["-bsf:v", "<guard>,h264_metadata=colour_primaries=1:..."]` (`color_fix_chain`); [] for an unknown
    or other codec. The value is this module's constant, never input."""
    chain = color_fix_chain(codec)
    return [] if chain is None else ["-bsf:v", chain]


def color_fix_state(settings: Settings, codec: str | None) -> str:
    """COLOR-FOLLOWUP-2621: whether the live colour fix applies to a stream of this recorder whose registry codec is `codec`:
    `applies`, or why not - `vendor` (not a Provision-ISR recorder: its go2rtc sources are not built here, so there is no ffmpeg
    remux to carry the filter), `off` (the recorder setting), `native` (`go2rtc_source = rtsp`: go2rtc's own RTSP client, no ffmpeg),
    `codec` (the registry does not know the profile as H.264 / H.265, and a filter of the wrong codec would stop the stream)."""
    if not handles(settings):
        return "vendor"
    if not color_fix_on(settings):
        return "off"
    extra = settings.nvr_extra if isinstance(settings.nvr_extra, dict) else {}
    if str(extra.get("go2rtc_source") or "ffmpeg").lower() == "rtsp":
        return "native"
    return "applies" if color_fix_params(codec) else "codec"


def live_filter_family(settings: Settings, codec: str | None) -> str | None:
    """The codec family whose colour filter `go2rtc_source(settings, url, codec)` puts in the source (`h264` | `h265`), None when it
    puts none (the fix off, go2rtc's native RTSP client, an unknown or other codec)."""
    from ..live_codec import codec_family

    if color_fix_state(settings, codec) != "applies":
        return None
    family = codec_family({"codec": codec}) if codec else None
    return family if family in COLOR_FIX_FILTERS else None


def live_fix_codec(recorder_id: str, channel: int, profile: str, codec: str | None) -> str | None:
    """COLOR-FOLLOWUP-2621, the codec guard: the codec whose colour filter a live source of this camera stream gets.

    The registry's codec (`codec`), unless the stream was SEEN to carry another one - go2rtc's producer codec in a listing the add-on
    made anyway, or the SPS of a live viewer's MSE init segment (services/colour_evidence.observed_codec) - then None: no filter,
    because a filter of the wrong codec stops the stream (ffmpeg exits: no video at all) while the unfiltered stream only shows the
    recorder's colour flag (health: `mismatch`). Nothing seen yet: the registry's codec, as COLOR-FLAG-2620 built it. An unknown
    registry codec: None, as before (no filter).

    It reads memory only, and the result depends on (the registry codec, the latest observation, the M1 hold-off) alone, so the live
    open and the stream sync build the same source, and `Go2rtc.ensure_stream` rewrites a stream only when that source really changes -
    once when an observation first disagrees, once more when the registry is corrected to agree. A stream without the filter keeps being seen with its
    real codec, so the decision holds (no flapping); an export is never an observation (an old recording may be another codec).

    M1, the cold start: None too while the stream is held off because it did not start with this filter (a live viewer's socket got
    go2rtc's error instead of its answer - services/colour_evidence.withheld), until the bounded retry is due."""
    from ..colour_evidence import observed_codec, withheld
    from ..live_codec import codec_family

    family = codec_family({"codec": codec}) if codec else None
    if family not in COLOR_FIX_FILTERS:
        return codec  # unknown / another codec: no filter anyway (color_fix_params)
    key = (recorder_id, int(channel), profile)
    seen = observed_codec(key)
    if seen is not None and seen != family:
        return None
    return None if withheld(key, family) else codec


def two_way_talk(settings: Settings) -> bool:
    """`nvr_extra.backchannel`: the connection keeps go2rtc's ONVIF talk-back request (bool, or "true" from a stored form)."""
    extra = settings.nvr_extra if isinstance(settings.nvr_extra, dict) else {}
    v = extra.get("backchannel")
    return v is True or (isinstance(v, str) and v.strip().lower() == "true")


def with_backchannel_off(src: str) -> str:
    """`src` + go2rtc's `#backchannel=0`. go2rtc reads every `#key=value` after the first `#` of a source, so an existing
    fragment is kept and extended; a source that already names `backchannel` is left as it is."""
    head, sep, frag = src.partition("#")
    params = [p for p in frag.split("#") if p] if sep else []
    if any(p.split("=", 1)[0].strip().lower() == "backchannel" for p in params):
        return src
    return "#".join([head, *params, "backchannel=0"])
