"""COLOR-FOLLOWUP-2621: which camera streams carry the bad colour flag of COLOR-FLAG-2620 (an SPS VUI that marks ordinary YCbCr
4:2:0 video as identity / GBR, `0/0/0`), read from what the product already handles - no device call, no go2rtc call, no polling:

- `delivered`: the SPS in the MSE init segment go2rtc sends a live viewer, which routers/media.py relays anyway (`InitProbe`, a few
  KB at the start of a session). This is the stream AFTER the colour fix: a bad flag here means the viewer's browser receives it -
  the fix is off, or it does not apply to this stream;
- `source`: the SPS at the head of a Provision-ISR export download (services/exports.py, the file the add-on's ffmpeg wrote). This is
  the recorder's own stream, BEFORE any fix.

A WebRTC session carries its media outside the add-on, so it gives no reading; an MSE session (the fallback of the automatic transport,
the camera wall, the MSE choice) or an export does.

`findings` (the health report and the summary): a camera stream whose latest delivered reading is bad; or, without a delivered reading,
whose source reading is bad while the live fix cannot apply to it (`vendor_io.color_fix_state`). A clean delivered reading clears it.
Each finding says why the fix did not help (`reason`: off | vendor | native | codec | mismatch | pending; `mismatch`: the export's
stream is another codec than the camera registry says, so the live fix, built for the registry's codec, cannot apply).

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
# camera streams (`smplwise_ha_`) nor the playback streams (`smplwise_pb_`, they name no camera)
_NAME = re.compile(r"^smplwise_(?!ha_|pb_)(?P<rid>[A-Za-z0-9-]+?)_ch(?P<ch>\d{1,4})_(?P<profile>main|sub)(?:_[A-Za-z0-9_-]*)?$")

_LOCK = threading.Lock()
_SEEN: dict[tuple[str, int, str], dict[str, dict[str, Any]]] = {}  # (recorder, channel, profile) -> stage -> reading


def key_of(stream: str | None) -> tuple[str, int, str] | None:
    """(recorder id, channel, profile) of one of our recorder camera streams, None for any other name."""
    m = _NAME.match(stream or "")
    return (m.group("rid"), int(m.group("ch")), m.group("profile")) if m else None


def record(key: tuple[str, int, str] | None, facts: StreamFacts | None, stage: str, now: float | None = None) -> None:
    """Keep the latest reading of one stream at one stage. Never raises."""
    if key is None or facts is None or stage not in STAGES:
        return
    reading = {**facts.as_dict(), "at": time.time() if now is None else now}
    with _LOCK:
        if key not in _SEEN and len(_SEEN) >= MAX_STREAMS:
            return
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
    if not seen:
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
    for (rid, ch, profile), by_stage in sorted(seen.items()):
        row = cams.get((rid, ch))
        if row is None:
            continue
        delivered, source = by_stage.get("delivered"), by_stage.get("source")
        reading = delivered or source
        if reading is None or not reading.get("bad_colour"):
            continue  # the viewer's stream is clean (a clean delivered reading wins over a bad source one)
        registry = _registry_codec(row, profile)
        state = vendor_io.color_fix_state(settings_for(settings, rid), registry)
        if state == "applies" and delivered is None and (source or {}).get("codec") not in (None, registry):
            # the export shows the recorder sends another codec than its registry entry says: the live fix is built for the registry's
            # codec, and a filter of the wrong codec stops the stream (a delivered reading - maybe a transcode - is not compared)
            state = "mismatch"
        if delivered is None and state == "applies":
            continue  # only the recorder's own stream is known to be bad, and the live fix applies to it
        out.append({"camera_id": row["id"], "name": camera_name(row), "recorder_id": rid, "channel": ch, "profile": profile,
                    "stage": "delivered" if delivered is not None else "source", "codec": reading.get("codec"),
                    "stream_profile": reading.get("profile"), "level": reading.get("level"), "vui": reading.get("vui"),
                    "reason": "pending" if state == "applies" else state})
    return out


def reset() -> None:
    with _LOCK:
        _SEEN.clear()


register_reset(__name__, ("_SEEN",), reset)  # tests/test_singletons_registered.py

__all__ = ["InitProbe", "findings", "key_of", "readings", "record", "reset", "STAGES"]
