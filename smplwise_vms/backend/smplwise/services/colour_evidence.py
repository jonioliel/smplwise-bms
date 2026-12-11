"""COLOR-FOLLOWUP-2621: which camera streams carry the bad colour flag of COLOR-FLAG-2620 (an SPS VUI that marks ordinary YCbCr
4:2:0 video as identity / GBR, `0/0/0`), read from what the product already handles - no device call, no go2rtc call, no polling:

- `delivered`: the SPS in the MSE init segment go2rtc sends a live viewer, which routers/media.py relays anyway (`InitProbe`, a few
  KB at the start of a session). This is the stream AFTER the colour fix: a bad flag here means the viewer's browser receives it -
  the fix is off, or it does not apply to this stream;
- `source`: the SPS at the head of a Provision-ISR export download (services/exports.py, the file the add-on's ffmpeg wrote). This is
  the recorder's own stream, BEFORE any fix.

A WebRTC session carries its media outside the add-on, so it gives no reading; an MSE session (the fallback of the automatic transport,
the camera wall, the MSE choice) or an export does.

The codec each live stream really carries (`observe_codec` / `observed_codec`), for the colour fix's codec guard
(`vendor_io.live_fix_codec`): go2rtc's producer codec from the listings the add-on makes anyway (`go2rtc.Go2rtc.list_streams` /
`probe_video_codec` -> `note_listing`) and the delivered SPS. Only the camera's own stream counts - never a transcode variant
(`<stream>_h264`, another codec by design) and never an export (old recordings may be another codec than the live stream: the guard
would flip). The latest observation wins; an unknown codec never replaces a known one.

`findings` (the health report and the summary): a camera stream whose latest delivered reading is bad; or, without a delivered reading,
whose source reading is bad while the live fix cannot apply to it (`vendor_io.color_fix_state`); or whose live codec disagrees with the
registry (the guard withholds the fix) unless a clean reading shows its viewers are fine. A clean delivered reading clears the rest.
Each finding says why the fix did not help (`reason`: off | vendor | native | codec | mismatch | pending; `mismatch`: the stream is
another codec than the camera registry says - seen live, or in an export - so the fix, built for the registry's codec, is not applied).

Process memory only (a restart starts empty), at most MAX_STREAMS streams. Names, numbers and states only - never a frame, an
address or a stream source."""
from __future__ import annotations

import re
import sqlite3
import threading
import time
from typing import Any

from ..test_reset import register_reset
from .video_vui import StreamFacts, from_mp4

STAGES = ("delivered", "source")
MAX_STREAMS = 1024
# the MSE init segment is go2rtc's first binary message; a probe looks at no more than this before it gives up
PROBE_MAX_MESSAGES = 3
PROBE_MAX_BYTES = 1 << 20

# our own recorder stream names (services/go2rtc.stream_name), with an optional suffix (a transcode variant); never the Home Assistant
# camera streams (`smplwise_ha_`) nor the playback streams (`smplwise_pb_`, they name no camera). The recorder id and the suffix take
# every character go2rtc.NAME_RE takes (`_` and `.` too, L4): a narrower class left such a recorder's streams silently unguarded
_NAME = re.compile(r"^smplwise_(?!ha_|pb_)(?P<rid>[A-Za-z0-9_.-]+?)_ch(?P<ch>\d{1,4})_(?P<profile>main|sub)(?P<variant>_[A-Za-z0-9_.-]*)?$")
CODEC_ORIGINS = ("producer", "delivered")

_LOCK = threading.Lock()
_SEEN: dict[tuple[str, int, str], dict[str, dict[str, Any]]] = {}  # (recorder, channel, profile) -> stage -> reading
_CODECS: dict[tuple[str, int, str], dict[str, Any]] = {}  # (recorder, channel, profile) -> {codec, origin, at}: what the live stream carries
# L5: the health summary's copy of `findings` - every summary would otherwise read and parse every enabled camera row once any listing
# was noted. `_GEN` moves whenever a reading or a codec changes what `findings` can say (a repeated equal observation does not move it),
# so a new observation is seen at once; a camera or settings change is seen within SUMMARY_CACHE_S.
SUMMARY_CACHE_S = 30.0
_GEN = [0]
_SUMMARY: dict[str, Any] = {}  # {"key": (generation, settings id, data dir), "at": monotonic, "found": [...]}


def key_of(stream: str | None) -> tuple[str, int, str] | None:
    """(recorder id, channel, profile) of one of our recorder camera streams, None for any other name."""
    m = _NAME.match(stream or "")
    return (m.group("rid"), int(m.group("ch")), m.group("profile")) if m else None


def own_stream(stream: str | None) -> tuple[str, int, str] | None:
    """`key_of` for the camera's OWN stream only: None for a transcode variant (`<stream>_h264`) too."""
    m = _NAME.match(stream or "")
    return (m.group("rid"), int(m.group("ch")), m.group("profile")) if m and not m.group("variant") else None


def observe_codec(key: tuple[str, int, str] | None, codec: str | None, origin: str, now: float | None = None) -> None:
    """The codec the live stream `key` was seen to carry (`origin`: producer | delivered). An unknown codec is no observation. Never
    raises."""
    if key is None or not codec or origin not in CODEC_ORIGINS:
        return
    from .live_codec import codec_family

    family = codec_family({"codec": codec}) or str(codec).lower()
    with _LOCK:
        if key not in _CODECS and len(_CODECS) >= MAX_STREAMS:
            return
        if (_CODECS.get(key) or {}).get("codec") != family:
            _GEN[0] += 1
        _CODECS[key] = {"codec": family, "origin": origin, "at": time.time() if now is None else now}


def observed_codec(key: tuple[str, int, str]) -> str | None:
    """The codec family the live stream was last seen to carry; None when it was never seen (since this process started)."""
    with _LOCK:
        seen = _CODECS.get(key)
    return seen["codec"] if seen else None


def note_listing(streams: Any) -> None:
    """go2rtc's producer codecs from a listing the add-on fetched anyway (`{name: StreamInfo}`): our camera streams' own codecs. Never
    raises (a listing is never refused because of this)."""
    try:
        for name, info in (streams or {}).items():
            observe_codec(own_stream(name), getattr(info, "video_codec", None), "producer")
    except Exception:  # noqa: BLE001 - an observer never breaks its caller
        return


def record(key: tuple[str, int, str] | None, facts: StreamFacts | None, stage: str, now: float | None = None) -> None:
    """Keep the latest reading of one stream at one stage. Never raises."""
    if key is None or facts is None or stage not in STAGES:
        return
    reading = {**facts.as_dict(), "at": time.time() if now is None else now}
    with _LOCK:
        if key not in _SEEN and len(_SEEN) >= MAX_STREAMS:
            return
        _GEN[0] += 1
        _SEEN.setdefault(key, {})[stage] = reading


def readings() -> dict[tuple[str, int, str], dict[str, dict[str, Any]]]:
    with _LOCK:
        return {k: {s: dict(r) for s, r in v.items()} for k, v in _SEEN.items()}


class InitProbe:
    """Sees the first binary messages of a live relay (routers/media.py -> services/relay.relay_ws `on_bytes`) and reads the SPS of
    go2rtc's MSE init segment once. `feed` returns False when it is done (found, or not in the first PROBE_MAX_MESSAGES messages):
    the relay then stops calling it. A WebRTC session sends no binary message and records nothing."""

    def __init__(self, stream: str | None) -> None:
        self.key = key_of(stream)
        self.own = own_stream(stream)  # the codec counts for the guard only from the camera's own stream, never a transcode variant
        self.facts: StreamFacts | None = None
        self._buf = bytearray()
        self._seen = 0

    def feed(self, msg: bytes) -> bool:
        if self.key is None:
            return False
        self._seen += 1
        self._buf += msg[:PROBE_MAX_BYTES - len(self._buf)]
        facts = from_mp4(bytes(self._buf))
        if facts is not None:
            self.facts = facts
            record(self.key, facts, "delivered")
            observe_codec(self.own, facts.codec, "delivered")
            self._buf = bytearray()
            return False
        if self._seen >= PROBE_MAX_MESSAGES or len(self._buf) >= PROBE_MAX_BYTES:
            self._buf = bytearray()
            return False
        return True


def _registry_codec(row: sqlite3.Row, profile: str) -> str | None:
    from .live_codec import registry_codecs

    return registry_codecs(row).get(profile)


def findings(conn: sqlite3.Connection, settings: Any) -> list[dict[str, Any]]:
    """The camera streams whose viewers get the bad colour flag, with the reason the fix does not help. Enabled cameras only; a stream
    of a camera that is gone is skipped. Never a device call: memory, the camera rows and the recorder connections in memory."""
    seen = readings()
    with _LOCK:
        codecs = {k: dict(v) for k, v in _CODECS.items()}
    if not seen and not codecs:
        return []
    from ..recorder_scope import PRIMARY, settings_for
    from .recorders import vendor_io
    from .stream_codecs import camera_name

    try:
        rows = conn.execute("SELECT * FROM cameras WHERE enabled = 1").fetchall()
    except sqlite3.Error:
        return []
    cams = {(r["recorder_id"] or PRIMARY, int(r["channel"])): r for r in rows}
    out: list[dict[str, Any]] = []
    for (rid, ch, profile) in sorted(set(seen) | set(codecs)):
        row = cams.get((rid, ch))
        if row is None:
            continue
        by_stage = seen.get((rid, ch, profile), {})
        delivered, source = by_stage.get("delivered"), by_stage.get("source")
        reading = delivered or source
        if reading is not None and not reading.get("bad_colour"):
            continue  # the viewer's stream is clean (a clean delivered reading wins over a bad source one)
        registry = _registry_codec(row, profile)
        state = vendor_io.color_fix_state(settings_for(settings, rid), registry)
        live = (codecs.get((rid, ch, profile)) or {}).get("codec")
        if state == "applies" and live not in (None, registry):
            state = "mismatch"  # the live stream is another codec than the registry: the guard withholds the fix (vendor_io.live_fix_codec)
        elif state == "applies" and delivered is None and (source or {}).get("codec") not in (None, registry):
            # an export shows another codec than the registry: the live fix is built for the registry's codec, and a filter of the
            # wrong codec stops the stream
            state = "mismatch"
        if reading is None and state != "mismatch":
            continue  # only a codec was seen, and it agrees: nothing to say
        if delivered is None and state == "applies":
            continue  # only the recorder's own stream is known to be bad, and the live fix applies to it
        stage = "delivered" if delivered is not None else "source" if source is not None else "codec"
        out.append({"camera_id": row["id"], "name": camera_name(row), "recorder_id": rid, "channel": ch, "profile": profile,
                    "stage": stage, "codec": (reading or {}).get("codec") or live, "stream_profile": (reading or {}).get("profile"),
                    "level": (reading or {}).get("level"), "vui": (reading or {}).get("vui"),
                    "reason": "pending" if state == "applies" else state})
    return out


def summary_findings(conn: sqlite3.Connection, settings: Any, now: float | None = None) -> list[dict[str, Any]]:
    """`findings` for the health summary (L5): nothing seen -> [] without a query; otherwise the last result while no reading or codec
    changed and it is younger than SUMMARY_CACHE_S. The full health report calls `findings` itself (always fresh)."""
    with _LOCK:
        if not _SEEN and not _CODECS:
            return []
        key = (_GEN[0], id(settings), str(getattr(settings, "data_dir", "")))
        cached = dict(_SUMMARY)
    t = time.monotonic() if now is None else now
    if cached.get("key") == key and 0 <= t - cached["at"] < SUMMARY_CACHE_S:
        return [dict(f) for f in cached["found"]]
    found = findings(conn, settings)
    with _LOCK:
        if _GEN[0] == key[0]:  # an observation that arrived meanwhile is not hidden behind an older result
            _SUMMARY.clear()
            _SUMMARY.update({"key": key, "at": t, "found": [dict(f) for f in found]})
    return found


def reset() -> None:
    with _LOCK:
        _SEEN.clear()
        _CODECS.clear()
        _SUMMARY.clear()
        _GEN[0] += 1


register_reset(__name__, ("_SEEN", "_CODECS", "_GEN", "_SUMMARY"), reset)  # tests/test_singletons_registered.py

__all__ = ["InitProbe", "findings", "summary_findings", "key_of", "note_listing", "observe_codec", "observed_codec", "own_stream", "readings", "record", "reset",
           "CODEC_ORIGINS", "STAGES"]
