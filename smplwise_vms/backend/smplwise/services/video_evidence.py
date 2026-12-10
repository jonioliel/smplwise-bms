"""HEALTH-WARN-2620: has a recorder's video actually played lately? The cheap evidence the health levels need.

Owner 10.12 (a Provision-ISR site on 2.61.0): the recorder's HTTP API did not answer (discovery, the alarm poll and the health probe
all `source_unavailable`), yet live video and recordings played - RTSP and the HTTP API are separate services on that recorder. The
health summary made that a permanent red banner. Whether a recorder problem is BLOCKING depends on whether its video still plays,
and the summary may never probe a device, so it reads what the live sessions already saw:

- every live session of a recorder camera (`smplwise_<recorder>_ch<n>_<main|sub>[...]`, routers/media.py) reports its outcome when it
  ends: `ok` when go2rtc answered the session with a transport (WebRTC answer or MSE codec line - go2rtc had the recorder's stream)
  and sent no error frame; `failed` when go2rtc answered with an error frame or the upstream socket failed;
- `view(recorder_id)` gives the last instants of both, process memory only (a restart starts with no evidence: `unknown`).

Never a device call, never an address or a stream source: the recorder id parsed from our own stream name and two timestamps."""
from __future__ import annotations

import re
import threading
import time
from typing import Any

from ..test_reset import register_reset

# a failure newer than the last success, and younger than this, means "the video of this recorder fails now"
FAILED_HOLD_S = 3600.0
# a success younger than this proves the video plays now (used where the evidence must be fresh: a Hikvision recorder)
RECENT_OK_S = 900.0

# our own recorder stream names (services/go2rtc.stream_name), with an optional suffix (a transcode or fallback variant); never the
# Home Assistant camera streams (`smplwise_ha_`)
_NAME = re.compile(r"^smplwise_(?!ha_)(?P<rid>[A-Za-z0-9-]+?)_ch\d+_(?:main|sub)(?:_[A-Za-z0-9_-]*)?$")

_LOCK = threading.Lock()
_SEEN: dict[str, dict[str, float]] = {}  # recorder id -> {"ok": epoch s, "failed": epoch s}
MAX_RECORDERS = 64


def recorder_of(stream: str | None) -> str | None:
    m = _NAME.match(stream or "")
    return m.group("rid") if m else None


def record(stream: str | None, *, ok: bool, now: float | None = None) -> None:
    """One live session of `stream` ended: it played (`ok`) or go2rtc / the upstream failed. A stream that is not a recorder camera's
    is ignored. Never raises."""
    rid = recorder_of(stream)
    if rid is None:
        return
    ts = time.time() if now is None else now
    with _LOCK:
        if rid not in _SEEN and len(_SEEN) >= MAX_RECORDERS:
            return
        _SEEN.setdefault(rid, {})["ok" if ok else "failed"] = ts


def view(recorder_id: str, now: float | None = None) -> dict[str, Any]:
    """`state`: `ok` (the last outcome played; `ok_age_s` says how long ago), `failed` (the last outcome failed, less than
    FAILED_HOLD_S ago) or `unknown` (no live session of this recorder ended since the start, or only an old failure)."""
    ts = time.time() if now is None else now
    with _LOCK:
        seen = dict(_SEEN.get(recorder_id) or {})
    ok_at, failed_at = seen.get("ok"), seen.get("failed")
    ok_age = None if ok_at is None else max(0.0, ts - ok_at)
    if failed_at is not None and (ok_at is None or failed_at > ok_at) and ts - failed_at < FAILED_HOLD_S:
        return {"state": "failed", "ok_age_s": ok_age}
    if ok_at is not None and (failed_at is None or ok_at >= failed_at):
        return {"state": "ok", "ok_age_s": ok_age}
    return {"state": "unknown", "ok_age_s": ok_age}


def reset() -> None:
    with _LOCK:
        _SEEN.clear()


register_reset(__name__, ("_SEEN",), reset)  # tests/test_singletons_registered.py
