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

The cold start of that guard (M1): after a restart nothing is observed, so the first build takes the registry's codec, and a stale
registry gives the filter of the wrong codec - ffmpeg exits and go2rtc never attaches a consumer (it does so only after a producer
started), so its listing shows that stream with no consumer and no codec, exactly like an idle one, and nothing is ever observed. What a
live viewer's socket says does tell (`note_session`, `note_started`, from routers/media.py's relay): go2rtc answers a dead stream with an
error frame instead of its `mse` / `webrtc/answer`. For a stream this process built WITH the filter (`note_build`, from
vendor_io.LiveSources.url) that is a SUSPECT mark - at once when ffmpeg's words name the bitstream filter, otherwise once the stream has
failed for SUSPECT_AFTER_S with no start in between (a wait without an answer counts only from the viewer's own stream request: an idle
or stalled client is no evidence, review 2630 M2) - and `withheld` makes the next build leave the filter out. A failure on the
recorder's side (a refused login, a timeout, a wrong path: ffmpeg's INPUT, before the filter) is no evidence, and go2rtc's
`codecs not matched` means its producer ran. A bounded retry: the filter is tried again only after the unfiltered stream was seen with
the filter's codec, RETRY_S after the first mark and twice that after the second; after MAX_TRIES marks in a row with no start of the
filtered stream in between, it stays off in this process. A start of the filtered stream clears the count.

`findings` (the health report and the summary): a camera stream whose latest delivered reading is bad; or, without a delivered reading,
whose source reading is bad while the live fix cannot apply to it (`vendor_io.color_fix_state`); or whose live codec disagrees with the
registry (the guard withholds the fix) unless a clean reading shows its viewers are fine. A clean delivered reading clears the rest.
Each finding says why the fix did not help (`reason`: off | vendor | native | codec | mismatch | suspect | pending; `mismatch`: the
stream is another codec than the camera registry says - seen live, or in an export - so the fix, built for the registry's codec, is not
applied; `suspect`: the stream did not start with the filter, so it is held off - stage `start` until a reading exists).

Process memory only (a restart starts empty), at most MAX_STREAMS streams. Names, numbers and states only - never a frame, an
address or a stream source."""
from __future__ import annotations

import logging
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
log = logging.getLogger("smplwise.colour_evidence")

# M1, the cold start of the codec guard. N: how long a filtered stream must keep failing (no start in between) before an unexplained
# failure is a suspect - above go2rtc's normal start of an ffmpeg source (ffmpeg's 5 s RTSP timeout, its input probe, a keyframe of a
# GOP up to ~4-6 s), and below the player's own give-up on an MSE start (20 s), so a socket left waiting is still counted.
SUSPECT_AFTER_S = 15.0
RETRY_S = 600.0  # the first retry of a held-off filter, after the mark (one stream-sync interval, autosync.INTERVAL_S); doubled per mark
MAX_TRIES = 3  # marks in a row with no start of the filtered stream between them: then the filter stays off in this process
# services/live_diag.classify: the recorder's side failed (ffmpeg's input, before its output and the filter) - no evidence about the filter
INPUT_FAILURES = frozenset({"auth", "timeout", "refused", "not_found", "busy"})

_LOCK = threading.Lock()
_SEEN: dict[tuple[str, int, str], dict[str, dict[str, Any]]] = {}  # (recorder, channel, profile) -> stage -> reading
_CODECS: dict[tuple[str, int, str], dict[str, Any]] = {}  # (recorder, channel, profile) -> {codec, origin, at}: what the live stream carries
# L5: the health summary's copy of `findings` - every summary would otherwise read and parse every enabled camera row once any listing
# was noted. `_GEN` moves whenever a reading or a codec changes what `findings` can say (a repeated equal observation does not move it),
# so a new observation is seen at once; a camera or settings change is seen within SUMMARY_CACHE_S.
SUMMARY_CACHE_S = 30.0
_GEN = [0]
_SUMMARY: dict[str, Any] = {}  # {"key": (generation, settings id, data dir), "at": monotonic, "found": [...]}
# M1: (recorder, channel, profile) -> {"built": filter family of this process's last live build (None: no filter), "failing_since",
# "suspect": {"filter", "at", "why", "agreed_at"} | None, "tries", "tries_filter"}
_GUARD: dict[tuple[str, int, str], dict[str, Any]] = {}


def _now() -> float:
    return time.time()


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
    t = _now() if now is None else now
    with _LOCK:
        _seen_running(key, family, t)
        if key not in _CODECS and len(_CODECS) >= MAX_STREAMS:
            return
        if (_CODECS.get(key) or {}).get("codec") != family:
            _GEN[0] += 1
        _CODECS[key] = {"codec": family, "origin": origin, "at": t}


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


# ------------------------------------------------------------------------------------------------ M1: the cold start of the codec guard


def _name(key: tuple[str, int, str]) -> str:
    return f"smplwise_{key[0]}_ch{key[1]}_{key[2]}"


def _seen_running(key: tuple[str, int, str], family: str, now: float) -> None:
    """(under _LOCK) The stream was seen running with `family` (a producer codec, a delivered init segment): its failing clock stops; a
    held-off filter of that codec may be retried (`withheld`); and when this process built it WITH that filter, the filter runs."""
    g = _GUARD.get(key)
    if g is None:
        return
    g["failing_since"] = None
    s = g.get("suspect")
    if s is not None and family == s["filter"] and now >= s["at"] and s.get("agreed_at") is None:
        s["agreed_at"] = now
        _GEN[0] += 1
    if g.get("built") is not None and g["built"] == family:
        _filter_ran(key, g)


def _filter_ran(key: tuple[str, int, str], g: dict[str, Any]) -> None:
    """(under _LOCK) The stream ran with the filter this process built: any mark is cleared, the count starts over."""
    if g.get("suspect") is not None or g.get("tries"):
        log.info("colour fix runs on %s with its %s filter again", _name(key), g["built"])
        g["suspect"] = None
        g["tries"] = 0
        _GEN[0] += 1


def note_build(key: tuple[str, int, str] | None, filter_family: str | None) -> None:
    """vendor_io.LiveSources.url built the live source of `key` with the colour filter of `filter_family` (None: without a filter). The
    one builder of the live open and the stream sync, so this is what go2rtc holds. A build that retries a held-off filter clears the
    mark (the count stays); a changed source starts the failing clock over. Never raises."""
    if key is None:
        return
    with _LOCK:
        g = _GUARD.get(key)
        if g is None:
            if len(_GUARD) >= MAX_STREAMS:
                return
            g = _GUARD[key] = {"built": None, "failing_since": None, "suspect": None, "tries": 0, "tries_filter": None}
        elif g["built"] == filter_family:
            return
        g["built"] = filter_family
        g["failing_since"] = None
        s = g.get("suspect")
        if filter_family is not None and s is not None and s["filter"] == filter_family:
            g["suspect"] = None  # the retry: the next start clears the count, the next failure marks again
            _GEN[0] += 1
            log.info("colour fix on %s: the %s filter is tried again (after %d failed start%s)", _name(key), filter_family, g["tries"],
                     "" if g["tries"] == 1 else "s")


def note_started(stream: str | None) -> None:
    """go2rtc answered a live socket of `stream` (its `mse` codec line or `webrtc/answer`): go2rtc attaches a consumer only once the
    producer started, so the source runs - with the filter, when this process built it so. Never raises."""
    key = key_of(stream)
    if key is None:
        return
    with _LOCK:
        g = _GUARD.get(key)
        if g is None:
            return
        g["failing_since"] = None
        if g.get("built") is not None:
            _filter_ran(key, g)


def note_session(stream: str | None, *, answered: bool, error_class: str | None, filter_error: bool, producer_ran: bool, seconds: float,
                 asked_seconds: float | None = None, upstream_failed: bool = False, now: float | None = None) -> str | None:
    """A live socket of `stream` ended (routers/media._live_relay; `answered`, `error_class`, `filter_error`, `producer_ran`:
    live_diag.LiveDiag.start_outcome; `asked_seconds`: live_diag.LiveDiag.asked_seconds - how long ago the viewer's `mse` / WebRTC request
    was forwarded to go2rtc, None when it never asked). For a recorder camera stream this process built WITH the colour filter - the
    camera's own stream or its transcode variant, which reads it through go2rtc - a socket that never got go2rtc's answer is evidence the
    filter stopped it:

    - ffmpeg's words name the bitstream filter: a suspect at once;
    - another error frame (for the camera's own stream: not a failure on the recorder's side, INPUT_FAILURES), or no answer at all for
      SUSPECT_AFTER_S SINCE THE VIEWER ASKED: a failure; a suspect once the stream has failed for SUSPECT_AFTER_S with no start in between;
    - a socket closed sooner without an answer or an error (the viewer left), a viewer that never asked (review 2630 M2: an idle or
      stalled client - go2rtc was not asked to start anything), or the add-on's own socket to go2rtc failing: nothing.

    Returns `started` | `suspect` | `failing` | None. Never raises."""
    try:
        asked = None if asked_seconds is None else float(asked_seconds)
        return _note_session(stream, answered, error_class, filter_error, producer_ran, float(seconds), asked, upstream_failed, now)
    except Exception:  # noqa: BLE001 - an observer never breaks the live route
        return None


def _note_session(stream: str | None, answered: bool, error_class: str | None, filter_error: bool, producer_ran: bool, seconds: float,
                  asked_seconds: float | None, upstream_failed: bool, now: float | None) -> str | None:
    key = key_of(stream)
    if key is None or upstream_failed:
        return None
    variant = own_stream(stream) is None
    t = _now() if now is None else now
    with _LOCK:
        g = _GUARD.get(key)
        if g is None:
            return None
        if answered or producer_ran:
            g["failing_since"] = None
            if g.get("built") is not None:
                _filter_ran(key, g)
            return "started"
        built = g.get("built")
        if built is None:
            return None  # built without the filter (or by no one yet): a failure here says nothing about the filter
        if filter_error:
            why = "filter"
        elif error_class:
            if not variant and error_class in INPUT_FAILURES:
                return None  # the recorder's side failed before ffmpeg's output: the unfiltered stream would fail the same way
            why = "failed"
        elif asked_seconds is not None and asked_seconds >= SUSPECT_AFTER_S:
            why = "no_answer"  # review 2630 M2: counted from the viewer's request, never from the socket's open
        else:
            return None  # closed before go2rtc answered (the viewer left), or the viewer never asked (an idle or stalled client)
        start = t - max(0.0, asked_seconds if why == "no_answer" and asked_seconds is not None else seconds)
        since = g["failing_since"] = start if g["failing_since"] is None else min(g["failing_since"], start)
        if why != "filter" and t - since < SUSPECT_AFTER_S:
            return "failing"
        if g.get("suspect") is not None:
            return "suspect"  # already held off (a socket opened before the next build)
        if g.get("tries_filter") != built:
            g["tries"], g["tries_filter"] = 0, built
        g["tries"] += 1
        g["suspect"] = {"filter": built, "at": t, "why": why, "agreed_at": None}
        g["failing_since"] = None
        _GEN[0] += 1
        tries = g["tries"]
    if tries >= MAX_TRIES:
        log.warning("colour fix held off on %s for good: the stream did not start with its %s filter %d times (%s); it stays off until "
                    "the add-on restarts or camera discovery changes the codec", _name(key), built, tries, why)
    else:
        log.warning("colour fix held off on %s: the stream did not start with its %s filter (%s; try %d of %d); the next build leaves it "
                    "out", _name(key), built, why, tries, MAX_TRIES)
    return "suspect"


def withheld(key: tuple[str, int, str], family: str | None, now: float | None = None) -> bool:
    """True when the live source of `key` must not carry the `family` filter now (vendor_io.live_fix_codec): the stream did not start
    with it, and the retry is not due - due once the unfiltered stream was seen with that codec and RETRY_S * 2^(tries-1) passed since
    the mark, never after MAX_TRIES marks in a row. Memory only."""
    if not family:
        return False
    with _LOCK:
        g = _GUARD.get(key)
        s = None if g is None else g.get("suspect")
        if s is None or s["filter"] != family:
            return False
        if g["tries"] >= MAX_TRIES or s.get("agreed_at") is None:
            return True
        t = _now() if now is None else now
        return t < s["at"] + RETRY_S * 2 ** (g["tries"] - 1)


def guard_view(key: tuple[str, int, str]) -> dict[str, Any] | None:
    """The guard's state of one stream (health, support, tests): `built`, `failing_since`, `tries`, `suspect` ({why, filter, at,
    agreed_at, final}) or None."""
    with _LOCK:
        g = _GUARD.get(key)
        if g is None:
            return None
        s = g.get("suspect")
        return {"built": g["built"], "failing_since": g["failing_since"], "tries": g["tries"],
                "suspect": None if s is None else {**s, "final": g["tries"] >= MAX_TRIES}}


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
        held = {k for k, g in _GUARD.items() if g.get("suspect") is not None}
    if not seen and not codecs and not held:
        return []
    from ..recorder_scope import PRIMARY, settings_for
    from .live_codec import codec_family
    from .recorders import vendor_io
    from .stream_codecs import camera_name

    try:
        rows = conn.execute("SELECT * FROM cameras WHERE enabled = 1").fetchall()
    except sqlite3.Error:
        return []
    cams = {(r["recorder_id"] or PRIMARY, int(r["channel"])): r for r in rows}
    out: list[dict[str, Any]] = []
    for (rid, ch, profile) in sorted(set(seen) | set(codecs) | held):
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
        family = codec_family({"codec": registry}) if registry else None
        if state == "applies" and live not in (None, registry):
            state = "mismatch"  # the live stream is another codec than the registry: the guard withholds the fix (vendor_io.live_fix_codec)
        elif state == "applies" and (rid, ch, profile) in held and withheld((rid, ch, profile), family):
            state = "suspect"  # M1: the stream did not start with the filter, so the guard holds it off
        elif state == "applies" and delivered is None and (source or {}).get("codec") not in (None, registry):
            # an export shows another codec than the registry: the live fix is built for the registry's codec, and a filter of the
            # wrong codec stops the stream
            state = "mismatch"
        if reading is None and state not in ("mismatch", "suspect"):
            continue  # only a codec was seen, and it agrees: nothing to say
        if delivered is None and state == "applies":
            continue  # only the recorder's own stream is known to be bad, and the live fix applies to it
        stage = "delivered" if delivered is not None else "source" if source is not None else "start" if state == "suspect" else "codec"
        finding = {"camera_id": row["id"], "name": camera_name(row), "recorder_id": rid, "channel": ch, "profile": profile,
                   "stage": stage, "codec": (reading or {}).get("codec") or live, "stream_profile": (reading or {}).get("profile"),
                   "level": (reading or {}).get("level"), "vui": (reading or {}).get("vui"),
                   "reason": "pending" if state == "applies" else state}
        if state == "suspect":
            g = guard_view((rid, ch, profile)) or {}
            s = g.get("suspect") or {}
            finding["suspect"] = {"why": s.get("why"), "tries": g.get("tries", 0), "final": bool(s.get("final"))}
        out.append(finding)
    return out


def summary_findings(conn: sqlite3.Connection, settings: Any, now: float | None = None) -> list[dict[str, Any]]:
    """`findings` for the health summary (L5): nothing seen -> [] without a query; otherwise the last result while no reading or codec
    changed and it is younger than SUMMARY_CACHE_S. The full health report calls `findings` itself (always fresh)."""
    with _LOCK:
        if not _SEEN and not _CODECS and not any(g.get("suspect") is not None for g in _GUARD.values()):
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
        _GUARD.clear()
        _GEN[0] += 1


register_reset(__name__, ("_SEEN", "_CODECS", "_GEN", "_SUMMARY", "_GUARD"), reset)  # tests/test_singletons_registered.py

__all__ = ["InitProbe", "findings", "summary_findings", "key_of", "note_listing", "observe_codec", "observed_codec", "own_stream", "readings", "record", "reset",
           "guard_view", "note_build", "note_session", "note_started", "withheld",
           "CODEC_ORIGINS", "INPUT_FAILURES", "MAX_TRIES", "RETRY_S", "STAGES", "SUSPECT_AFTER_S"]
