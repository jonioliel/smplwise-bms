"""HEALTH-WARN-2620 / RECORDER-DOWN-2641: does a recorder's OWN video play? The evidence the health levels need.

Owner 10.12 (a Provision-ISR site on 2.61.0): the recorder's HTTP API did not answer, yet live video played - RTSP and the HTTP API are
separate services on that recorder, so a silent API alone is a warning. 14.12 (a site with three of them on 2.63.2): the primary
recorder was completely down for hours and the health screen still said "live video and recordings work as usual". The recorder was
right, the evidence was not:
- a live session was counted as "it played" at the moment it ENDED, so a wall tile that played before the outage and was closed during it
  was fresh proof that the dead recorder works;
- "go2rtc answered" was taken for "video arrived" (go2rtc answers a viewer also while its source is being reconnected);
- for a Provision recorder such a proof never expired, and nothing ever asked whether the video works NOW.

So the evidence is now:
- `SessionWatch` (routers/media.py): a live session proves video while it RECEIVES video - media frames after the init segment, at the
  time they arrive. WebRTC media does not pass through the add-on, so a WebRTC session proves nothing. A session that go2rtc answered
  with an error and that never got media is a failure, at its end.
- `check()` (the recorder health poller, only while a recorder's API is silent): go2rtc is asked for one picture of a few of THIS
  recorder's streams, by name - read only, no source sent, nothing written. One picture is proof; none is a failure.
- `view(recorder_id, since=...)`: `ok` needs a proof that is recent (RECENT_OK_S), newer than the last failed check, and - with `since`
  - from after the outage began.

The stream name carries the recorder (`smplwise_<recorder>_ch<n>_<main|sub>`), so one recorder's video never speaks for another. Process
memory only (a restart starts with no evidence); never an address or a stream source."""
from __future__ import annotations

import re
import threading
import time
from collections.abc import Sequence
from typing import Any

from ..test_reset import register_reset

# a failure younger than this means "the video of this recorder fails now"
FAILED_HOLD_S = 3600.0
# a proof younger than this says the video plays now
RECENT_OK_S = 900.0
# the check of a recorder whose API is silent: every CHECK_EVERY_S (at the next pass when a failure is newer than the last proof), up to
# CHECK_STREAMS streams one after the other until one gives a picture
CHECK_EVERY_S = 300.0
CHECK_STREAMS = 3
CHECK_TIMEOUT_S = 10.0
CHECK_CAP_BYTES = 8 * 1024 * 1024
MEDIA_EVERY_S = 10.0  # a playing session notes its proof at most this often

# our own recorder stream names (services/go2rtc.stream_name), with an optional suffix (a transcode or fallback variant); never the
# Home Assistant camera streams (`smplwise_ha_`)
_NAME = re.compile(r"^smplwise_(?!ha_)(?P<rid>[A-Za-z0-9-]+?)_ch(?P<ch>\d+)_(?:main|sub)(?:_[A-Za-z0-9_-]*)?$")

_LOCK = threading.Lock()
# recorder id -> {"ok": {channel: epoch s}, "failed": {channel: epoch s}, "checked": epoch s | None, "check_failed": epoch s | None, "turn": n}
# A channel is in "ok" or in "failed", by its last word; a failed check withdraws every proof before it, a proof ends a failed check
_SEEN: dict[str, dict[str, Any]] = {}
MAX_RECORDERS = 64


def _now() -> float:
    """The notification core's clock (tests move it): the outage's start, the holds and this evidence agree on "now"."""
    from . import notify

    return notify.now_utc().timestamp()


def _parts(stream: str | None) -> tuple[str, int] | None:
    m = _NAME.match(stream or "")
    return (m.group("rid"), int(m.group("ch"))) if m else None


def recorder_of(stream: str | None) -> str | None:
    parts = _parts(stream)
    return parts[0] if parts else None


def _seen(rid: str) -> dict[str, Any] | None:
    """The recorder's entry (the caller holds _LOCK); None when the table is full."""
    if rid not in _SEEN and len(_SEEN) >= MAX_RECORDERS:
        return None
    return _SEEN.setdefault(rid, {"ok": {}, "failed": {}, "checked": None, "check_failed": None, "turn": 0})


def record(stream: str | None, *, ok: bool, now: float | None = None) -> None:
    """Video of `stream` arrived now (`ok`), or the stream gave none. A stream that is not a recorder camera's is ignored. Never raises."""
    parts = _parts(stream)
    if parts is None:
        return
    ts = _now() if now is None else now
    with _LOCK:
        seen = _seen(parts[0])
        if seen is None:
            return
        seen["failed" if ok else "ok"].pop(parts[1], None)
        seen["ok" if ok else "failed"][parts[1]] = ts
        if ok:
            seen["check_failed"] = None


class SessionWatch:
    """What one live session says about its recorder's video. `media()` per binary frame of the socket: the first one is go2rtc's init
    segment (a description of the stream, no video), the next ones are video. `ended(failed=...)` once."""

    def __init__(self, stream: str) -> None:
        self.stream = stream if _parts(stream) else None
        self.frames = 0
        self._noted: float | None = None

    def media(self) -> None:
        self.frames += 1
        if self.stream is None or self.frames < 2:
            return
        t = time.monotonic()
        if self._noted is None or t - self._noted >= MEDIA_EVERY_S:
            self._noted = t
            record(self.stream, ok=True)

    def ended(self, *, failed: bool) -> None:
        """`failed`: go2rtc answered with an error, or the upstream socket failed. With video seen before it, that is no word on the recorder."""
        if failed and self.frames < 2 and self.stream is not None:
            record(self.stream, ok=False)


def view(recorder_id: str, now: float | None = None, since: float | None = None) -> dict[str, Any]:
    """`state`: `ok` (a camera of this recorder gave video less than RECENT_OK_S ago, and no check failed since), `failed` (no such proof, and
    a session or a check failed less than FAILED_HOLD_S ago) or `unknown`. `ok_age_s`: how long ago the last proof was. One camera that
    fails does not outweigh another one that plays. With `since` nothing from before that instant counts, in either direction."""
    ts = _now() if now is None else now
    with _LOCK:
        seen = _SEEN.get(recorder_id) or {}
        last_ok = max((seen.get("ok") or {}).values(), default=None)
        failures = [at for at in (*(seen.get("failed") or {}).values(), seen.get("check_failed")) if at is not None]
    ok_age = None if last_ok is None else max(0.0, ts - last_ok)
    start = since if since is not None else float("-inf")
    if last_ok is not None and last_ok >= start and ts - last_ok < RECENT_OK_S:
        return {"state": "ok", "ok_age_s": ok_age}
    if any(at >= start and ts - at < FAILED_HOLD_S for at in failures):
        return {"state": "failed", "ok_age_s": ok_age}
    return {"state": "unknown", "ok_age_s": ok_age}


def check_due(recorder_id: str, now: float | None = None) -> bool:
    """Whether a recorder whose API is silent should be checked in this pass: never checked, checked long ago, or a session failed after
    the last proof (a recorder that lost its API first and its video later is noticed at the next pass)."""
    ts = _now() if now is None else now
    with _LOCK:
        seen = _SEEN.get(recorder_id) or {}
        checked, oks, failed = seen.get("checked"), dict(seen.get("ok") or {}), dict(seen.get("failed") or {})
    if checked is None or not 0 <= ts - checked < CHECK_EVERY_S:
        return True
    newest = max(failed.values(), default=None)
    return newest is not None and newest > checked and newest > max(oks.values(), default=float("-inf"))


def check(settings: Any, recorder_id: str, streams: Sequence[str], now: float | None = None) -> str:
    """Ask go2rtc for one picture of this recorder's `streams`, one after the other (the next ones at every check), until one answers:
    `ok`, `failed` (go2rtc tried and got none) or `unknown` (nothing to ask, go2rtc does not know the streams or does not answer - no word
    on the recorder). By name only, so nothing is created or changed in go2rtc."""
    from ..errors import ApiError
    from .go2rtc import Go2rtc

    ts = _now() if now is None else now
    names = [s for s in streams if recorder_of(s) == recorder_id]
    with _LOCK:
        seen = _seen(recorder_id)
        if seen is None:
            return "unknown"
        seen["checked"] = ts
        turn, seen["turn"] = seen["turn"], seen["turn"] + CHECK_STREAMS
    tried = 0
    client = Go2rtc(settings)
    for i in range(min(CHECK_STREAMS, len(names))):
        name = names[(turn + i) % len(names)]
        try:
            status, body = client.fetch_capped("/api/frame.jpeg", {"src": name}, CHECK_CAP_BYTES, CHECK_TIMEOUT_S)
        except ApiError as exc:
            if (exc.details or {}).get("error") != "ReadTimeout":
                break  # the video service itself: services/media_reach says so
            status, body = 504, b""  # go2rtc waited for the recorder and got nothing
        if status == 200 and body[:2] == b"\xff\xd8":
            record(name, ok=True, now=ts)
            return "ok"
        if status >= 500:
            tried += 1
    if not tried:
        return "unknown"
    with _LOCK:
        seen["ok"].clear()
        seen["check_failed"] = ts
    return "failed"


def reset() -> None:
    with _LOCK:
        _SEEN.clear()


register_reset(__name__, ("_SEEN",), reset)  # tests/test_singletons_registered.py
