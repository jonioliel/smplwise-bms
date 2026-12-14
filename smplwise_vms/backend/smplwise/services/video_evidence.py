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
  recorder's streams, by name - read only, no source sent, nothing written. One picture is proof. "No live video" needs more than a
  picture that did not come, because it is said about the whole recorder, to the people in charge (independent review of this row):
  - go2rtc itself answered with an error (5xx); our own limit running out is no word on the recorder;
  - two such checks on different streams with no proof between them, or every stream of the recorder;
  - the failure is the recorder's and not the video service's: a picture of a recorder that DOES answer comes through, or - when none
    answers - go2rtc says that it could not connect to the source (_NO_CONNECTION; its converter is not asked then);
  - no viewer proved the video since the check began.
- `view(recorder_id, since=...)`: `ok` needs a proof that is recent (RECENT_OK_S), newer than the last failed check, and - with `since`
  - from after the outage began. With `since` the failure of one viewer's session is no verdict on the recorder, only a reason to check.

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
# the check of a recorder whose API is silent: every CHECK_EVERY_S (at the next pass after a first failed check, or when a session failed
# since the last proof; not while a proof is younger than PROOF_FRESH_S), up to CHECK_STREAMS streams one after the other until one
# gives a picture. Each waits as long as a still of the product does (services/go2rtc.FRAME_TIMEOUT_S)
CHECK_EVERY_S = 300.0
PROOF_FRESH_S = 60.0
CHECK_STREAMS = 3
FAILED_ROUNDS = 2
REFERENCE_STREAMS = 2  # the streams of answering recorders asked when a check failed, until one gives a picture
FUTURE_SLACK_S = 5.0  # a stamp more than this in the future of the clock is no evidence (the wall clock went back since)
MEDIA_EVERY_S = 10.0  # a playing session notes its proof at most this often

# our own recorder stream names (services/go2rtc.stream_name), with an optional suffix (a transcode or fallback variant); never the
# Home Assistant camera streams (`smplwise_ha_`)
_NAME = re.compile(r"^smplwise_(?!ha_)(?P<rid>[A-Za-z0-9-]+?)_ch(?P<ch>\d+)_(?:main|sub)(?:_[A-Za-z0-9_-]*)?$")

_LOCK = threading.Lock()
# recorder id -> {"ok": {channel: epoch s}, "failed": {channel: epoch s}, "checked": epoch s | None, "check_failed": epoch s | None, "turn": n,
#                 "rounds": failed checks without a proof between them, "tried": the streams that failed in them, "once": the last check
#                 was the first of them, so the next pass makes the one that decides}
# A channel is in "ok" or in "failed", by its last word; `check_failed` (the checks found no video) withdraws every proof before it, a
# proof ends it and the failed checks that led to it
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
    return _SEEN.setdefault(rid, {"ok": {}, "failed": {}, "checked": None, "check_failed": None, "turn": 0, "rounds": 0, "tried": set(), "once": False})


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
            _forget_failures(seen)


def _forget_failures(seen: dict[str, Any]) -> None:
    """The caller holds _LOCK."""
    seen["check_failed"], seen["rounds"], seen["tried"], seen["once"] = None, 0, set(), False


def recovered(recorder_id: str) -> None:
    """The recorder answers again: what failed during its silence says nothing from now on, and the next silence gets its own first check
    at once, not CHECK_EVERY_S after the last one of this outage."""
    with _LOCK:
        seen = _SEEN.get(recorder_id)
        if seen is not None:
            seen["failed"], seen["checked"] = {}, None
            _forget_failures(seen)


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
    """`state`: `ok` (a camera of this recorder gave video less than RECENT_OK_S ago, and the checks did not fail since), `failed` (no such
    proof, and the checks - or, without `since`, a session - failed less than FAILED_HOLD_S ago) or `unknown`. `ok_age_s`: how long ago the
    last proof was. One camera that fails does not outweigh another one that plays. With `since` (the recorder is silent since then)
    nothing from before that instant counts, in either direction."""
    ts = _now() if now is None else now
    with _LOCK:
        seen = _SEEN.get(recorder_id) or {}
        oks = list((seen.get("ok") or {}).values())
        failures = [seen.get("check_failed"), *((seen.get("failed") or {}).values() if since is None else ())]
    last_ok = max((at for at in oks if at - ts <= FUTURE_SLACK_S), default=None)
    ok_age = None if last_ok is None else max(0.0, ts - last_ok)
    start = since if since is not None else float("-inf")
    if last_ok is not None and last_ok >= start and ts - last_ok < RECENT_OK_S:
        return {"state": "ok", "ok_age_s": ok_age}
    if any(at is not None and at >= start and -FUTURE_SLACK_S <= ts - at < FAILED_HOLD_S for at in failures):
        return {"state": "failed", "ok_age_s": ok_age}
    return {"state": "unknown", "ok_age_s": ok_age}


def pending(recorder_id: str) -> bool:
    """The last check failed and the one that decides has not been made yet. One that then ends without a word on the recorder ends the
    hurry: the next one is due after CHECK_EVERY_S, not at every pass of the outage."""
    with _LOCK:
        return bool((_SEEN.get(recorder_id) or {}).get("once"))


def last_checked(recorder_id: str) -> float:
    """When the recorder was last checked (0.0: not in this outage): the one that waited longest goes first."""
    with _LOCK:
        return float((_SEEN.get(recorder_id) or {}).get("checked") or 0.0)


def check_due(recorder_id: str, now: float | None = None) -> bool:
    """Whether a recorder whose API is silent should be checked in this pass: never checked, checked long ago, a first check failed (the
    second one decides), or a session failed after the last proof (a recorder that lost its API first and its video later is noticed at
    the next pass). Not when its video was proven just now: a viewer watches it."""
    ts = _now() if now is None else now
    with _LOCK:
        seen = _SEEN.get(recorder_id) or {}
        checked, oks, failed = seen.get("checked"), dict(seen.get("ok") or {}), dict(seen.get("failed") or {})
    proof = max((at for at in oks.values() if at - ts <= FUTURE_SLACK_S), default=float("-inf"))
    if ts - proof < PROOF_FRESH_S:
        return False
    if checked is None or not 0 <= ts - checked < CHECK_EVERY_S or pending(recorder_id):
        return True
    newest = max(failed.values(), default=None)
    return newest is not None and newest > checked and newest > proof


# go2rtc could not connect to the source, in its own words (Go's network errors): the recorder's side, whatever the converter does. Only
# these: a stream that runs through ffmpeg (the colour fix) fails with the converter's own start-up timeout too (`exec: timeout`), and a
# connection to this machine itself is go2rtc's own
_NO_CONNECTION = re.compile(r"\bdial (?:tcp|udp)\b.*\bi/o timeout|\bconnection refused|\bno route to host|\b(?:network|host) is unreachable", re.IGNORECASE)
_OWN_ADDRESS = re.compile(r"\b127\.\d+\.\d+\.\d+\b|\blocalhost\b|\[::1\]", re.IGNORECASE)


def _picture(client: Any, name: str) -> str:
    """One picture of `name`: `ok`, `source` (go2rtc answered that it could not connect to the recorder's stream), `failed` (go2rtc answered
    with another error: the stream, or its converter), `slow` (nothing within our own limit), `unknown` (a stream go2rtc does not know, an
    answer that is no picture) or `service` (go2rtc itself does not answer)."""
    from ..errors import ApiError
    from .go2rtc import FRAME_TIMEOUT_S

    try:
        status, head, err = client.picture_probe(name, FRAME_TIMEOUT_S)
    except ApiError:
        return "service"
    if status == 200 and head[:2] == b"\xff\xd8":
        return "ok"
    if status < 500:
        return "slow" if status == 0 else "unknown"
    return "source" if err.lstrip().startswith("streams:") and _NO_CONNECTION.search(err) and not _OWN_ADDRESS.search(err) else "failed"


def _reference(client: Any, names: Sequence[str]) -> bool | None:
    """Does the video service give a picture of a recorder that answers? None: there is none to ask (or go2rtc knows none of its streams)."""
    asked = False
    for name in names[:REFERENCE_STREAMS]:
        word = _picture(client, name)
        if word == "ok":
            record(name, ok=True)
            return True
        asked = asked or word != "unknown"
    return False if asked else None


def check(settings: Any, recorder_id: str, streams: Sequence[str], *, reference: Sequence[str] = (), until: float | None = None,
          now: float | None = None) -> str:
    """Ask go2rtc for one picture of this recorder's `streams`, one after the other (the next ones at every check), until one answers: `ok`,
    `failed` (no live video from this recorder; the rules are in the module's text), `once` (this check failed, the next one decides) or
    `unknown` (no word on the recorder). `reference`: streams of recorders that answer their API. `until` (monotonic): no further stream
    is asked after it. By name only, so nothing is created or changed in go2rtc."""
    from .go2rtc import Go2rtc

    began = _now() if now is None else now
    names = list(dict.fromkeys(s for s in streams if recorder_of(s) == recorder_id))
    with _LOCK:
        seen = _seen(recorder_id)
        if seen is None:
            return "unknown"
        seen["checked"], seen["once"] = began, False
        turn, seen["turn"] = seen["turn"], seen["turn"] + CHECK_STREAMS
    client = Go2rtc(settings)
    bad: dict[str, str] = {}
    for i in range(min(CHECK_STREAMS, len(names))):
        if i and until is not None and time.monotonic() >= until:
            break
        name = names[(turn + i) % len(names)]
        word = _picture(client, name)
        if word == "ok":
            record(name, ok=True, now=now)
            return "ok"
        if word == "service":
            return "unknown"  # the video service itself: services/media_reach says so
        if word in ("source", "failed"):
            bad[name] = word
    if bad:
        works = _reference(client, [s for s in reference if recorder_of(s) not in (None, recorder_id)])
        if works is None:  # no recorder answers (or there is only this one): only what go2rtc says about the source itself counts
            bad = {name: word for name, word in bad.items() if word == "source"}
        elif not works:
            bad = {}  # the video service fails for a recorder that answers too
    if not bad:
        return "unknown"
    with _LOCK:
        if any(at >= began for at in seen["ok"].values()):
            _forget_failures(seen)  # a viewer received video while this check waited
            return "ok"
        seen["rounds"] += 1
        seen["tried"] |= set(bad)
        if seen["rounds"] < FAILED_ROUNDS and not seen["tried"] >= set(names):
            seen["once"] = True
            return "once"
        seen["ok"] = {}  # every proof here is older than this check (above)
        seen["check_failed"] = began
    return "failed"


def reset() -> None:
    with _LOCK:
        _SEEN.clear()


register_reset(__name__, ("_SEEN",), reset)  # tests/test_singletons_registered.py
