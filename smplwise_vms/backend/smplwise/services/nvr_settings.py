"""CR-020: the cameras' video settings (docs/architecture/NVR_SETTINGS_API.md).

S1 - the read-only table (sections 3.1-3.3). Reads go through the recorder adapter (services/recorders) - for the add-on's
Hikvision NVR the proven ISAPI code of services/nvr.py. A device that cannot be read never makes a 5xx: the cameras then
come from the codec registry (`cameras.capabilities_json["encoding"]`, main and sub only) with `stale: true`.

S2 - the guarded write of ONE stream's encoding (sections 3.4, 3.5, 4, 5) and its undo. The two-phase rule:
1. reads and validation first (device reads inside `with unlocked(conn):`, nothing written);
2. under the request's write lock: refuse a second pending change of the same stream, INSERT the change as `pending`
   and the audit row `phase:"attempt"` - committed BEFORE the device is touched;
3. `with unlocked(conn):` the adapter call - and nothing else: no SQLite access inside that block, adapters never see `conn`;
4. outcome: the change row, the audit row `phase:"outcome"` and the codec registry in one transaction.
A device action therefore always has a row; a row left `pending` (crash, busy database at re-lock, an answer that leaves
the device state unknown) is settled by `settle_pending` from a fresh read - it never writes to the device. Nothing is
retried. No response, audit row or log line carries a device address, user name, password, serial number or MAC.

S2 phase C (services/nvr_batch.py) runs this same path per camera: `write_stream` / `rollback_stream` take `batch` (kept in
the audit rows) and `adopt` (the item's `queued` placeholder, claimed atomically in `_insert_pending`); a single write or
undo is refused 409 `batch_in_progress` while a batch holds the device (`batch_guard`, keyed by `adapter.device_key`).
"""
from __future__ import annotations

import datetime as dt
import json
import logging
import sqlite3
import threading
import time
import xml.etree.ElementTree as ET
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from ..audit import audit
from ..config import Settings
from ..db import is_busy, new_id, now_iso, unlocked
from ..errors import ApiError, field_error
from .. import sysnote
from . import nvr, stream_codecs, xmlsafe
from .access import CameraScope
from .nvr_write import _row as change_row
from .recorders import registry
from .recorders.base import RecorderAdapter, StreamEncoding, StreamOptions, StreamSnapshot
from ..error_text import tpl
from ..test_reset import register_reset

log = logging.getLogger(__name__)

MAX_CAMERAS = 256
WRITE_PERMISSION = "nvr.configure"
KIND = "stream_encoding"
PENDING_SETTLE_S = 120  # a pending row older than this is settled by reading the device (API 4 step 7)
# Review M2: a change whose device answer was unknown (timeout, 5xx, failed verify) is settled no sooner than this after it
# was recorded - the device may still be applying the PUT (whose answer it waits PUT_READ_TIMEOUT_S = 25 s for). Until then a
# second write of the stream is 409 `write_in_progress` and the janitor leaves the row alone.
UNKNOWN_SETTLE_MIN_S = 45
WRITE_FIELDS = ("codec", "profile", "resolution", "fps", "bitrate_mode", "bitrate_kbps", "quality", "gop", "svc", "smart_codec", "b_frames")
REFUSED = ("stale", "nvr_busy", "nvr_not_supported", "nvr_rejected")
# CR-020 S2 phase C: the recorder-level lock of a multi-camera batch (services/nvr_batch.py). While the key exists, a single
# write or undo on that recorder is refused 409 `batch_in_progress` - a queued stream's etag must not move under the batch.
# Security review (2026-10-04, finding 6): the lock is keyed by the DEVICE the adapter talks to (`adapter.device_key`), not
# by the recorder row - two rows that reach the same NVR (a re-discovery) share one lock.
BATCH_ACTIVE_KEY = "nvr.batch.active.{}"


def _stream_document(adapter: Any) -> Callable[[str, dict[str, Any]], str]:
    """CR-025 seam: the adapter's own document editor when it has one (Provision-ISR), else the Hikvision one."""
    return getattr(adapter, "stream_document", None) or nvr.stream_document


def batch_lock_key(adapter: Any, recorder_id: str) -> str:
    """The `settings` key of the batch lock of the device behind `adapter` (an adapter without `device_key`: its row)."""
    return BATCH_ACTIVE_KEY.format(str(getattr(adapter, "device_key", None) or f"recorder-{recorder_id}"))


def batch_guard(conn: sqlite3.Connection, lock_key: str) -> None:
    """409 `batch_in_progress` while a multi-camera batch runs on this device (owner decision: "מתבצע שינוי מרובה").
    `lock_key` from `batch_lock_key`."""
    if conn.execute("SELECT 1 FROM settings WHERE key = ?", (lock_key,)).fetchone() is not None:
        raise ApiError(409, "batch_in_progress", "מתבצע שינוי מרובה.", retryable=True)


def _batch_details(batch: tuple[str, int] | None) -> dict[str, Any]:
    return {"batch_id": batch[0], "batch_index": batch[1]} if batch else {}


def _recorder_name(conn: sqlite3.Connection, recorder_id: str) -> tuple[str, str | None, str | None]:
    row = conn.execute("SELECT name, model, firmware FROM recorders WHERE id = ?", (recorder_id,)).fetchone()
    if row is None:
        return "NVR ראשי", None, None
    return row["name"], row["model"], row["firmware"]


def recorder_card(conn: sqlite3.Connection, adapter: RecorderAdapter) -> dict[str, Any]:
    """One recorder as API section 3.1 shows it. `online` / `error` come from the adapter's health (one deviceInfo GET)."""
    name, model, firmware = _recorder_name(conn, adapter.recorder_id)
    caps = adapter.capabilities()
    used = conn.execute("SELECT COUNT(*) FROM cameras WHERE recorder_id = ?", (adapter.recorder_id,)).fetchone()[0]
    with unlocked(conn):
        health = adapter.health()
    return {
        "recorder_id": adapter.recorder_id, "name": name, "vendor": caps.vendor, "model": health.model or model, "firmware": health.firmware or firmware,
        "enabled": True, "online": health.online, "checked_at": now_iso(),
        "capabilities": {
            "read_encodings": caps.read_encodings, "write_encodings": caps.write_encodings, "add_channel": caps.add_channel, "remove_channel": caps.remove_channel,
            "max_channels": caps.max_channels, "used_channels": used, "encoding_fields": sorted(caps.encoding_fields),
        },
        "error": health.error,
    }


def list_recorders(conn: sqlite3.Connection, settings: Settings, can_write: bool = False, recorder_ok: Callable[[str], bool] = lambda _rid: True) -> dict[str, Any]:
    cards = [recorder_card(conn, registry.adapter_for(conn, settings, rid)) for rid in registry.recorder_ids(conn) if recorder_ok(rid)]
    return {"recorders": cards, "can_write": can_write and any(c["capabilities"]["write_encodings"] for c in cards)}


# ------------------------------------------------------------------------------------------------ cameras (read)

# NN2B: why a vendor's stream cannot be written although writes are on - the NVR itself cannot (support gate), as opposed to
# `capabilities_unreadable` (its capability document could not be read). These end as 409 `nvr_not_supported`, never a 5xx.
NOT_SUPPORTED_REASONS = frozenset({"write_api_missing", "device_refused", "no_caps"})


def not_writable_error(opts: StreamOptions, unreadable_message: str, details: dict[str, Any] | None = None) -> ApiError:
    """The refusal for a stream whose options say not writable: `nvr_not_supported` for a support-gate reason, else the
    existing 503 `capabilities_unreadable`."""
    if opts.reason in NOT_SUPPORTED_REASONS:
        return ApiError(409, "nvr_not_supported", "ה־NVR אינו מאפשר לשנות את הזרם הזה.", details={**(details or {}), "reason": opts.reason})
    if opts.reason == "writes_disabled":  # NVR-H264-BULK-2341: the recorder's switch is off - a 409 with its own words, never "unreadable"
        return ApiError(409, "nvr_not_supported", "שינויי הגדרות ב־NVR הזה כבויים. אפשר להפעיל אותם בהגדרות החיבור.", details={**(details or {}), "reason": opts.reason})
    return ApiError(503, "capabilities_unreadable", unreadable_message, details={**(details or {}), "reason": opts.reason})


def _writability(opts: StreamOptions | None) -> tuple[bool | None, str | None]:
    """`writable` of a stream: True / False from its capability discovery, None when not discovered yet (the list view
    never probes 20 capability documents; the detail view and the write itself do)."""
    if opts is None:
        return None, None
    return opts.writable, (None if opts.writable else (opts.reason or "capabilities_unreadable"))


def _stream_fields(stream_ref: str, role: str, enabled: Any, e: dict[str, Any], fields: dict[str, Any], etag: str | None, opts: StreamOptions | None) -> dict[str, Any]:
    writable, reason = _writability(opts)
    return {
        "stream_ref": stream_ref, "role": role, "enabled": enabled,
        "codec": e.get("codec"), "codec_raw": e.get("codec_raw"), "codec_plus": e.get("codec_plus"), "profile": e.get("profile"),
        "resolution": e.get("resolution"), "fps": e.get("fps"), "fps_full": bool(e.get("fps_full")),
        "bitrate_mode": e.get("bitrate_mode"), "bitrate_kbps": e.get("bitrate_kbps"), "quality": e.get("quality"), "gop": e.get("gop"),
        "svc": e.get("svc"), "smart_codec": e.get("smart_codec"), "b_frames": e.get("b_frames"),
        "webrtc": e.get("webrtc") or "unknown", "webrtc_reason": e.get("webrtc_reason") or "codec_unknown",
        "fields": fields, "writable": writable, "not_writable_reason": reason, "etag": etag,
    }


def _stream_dict(s: StreamEncoding, opts: StreamOptions | None = None) -> dict[str, Any]:
    return _stream_fields(s.stream_ref, s.role, s.enabled, s.encoding, s.fields, s.etag, opts)


def stream_from_parsed(p: dict[str, Any], opts: StreamOptions | None = None) -> dict[str, Any]:
    """A stream from one parsed LIST element (nvr.parse_stream_element), in the shape of section 3.2."""
    return _stream_fields(str(p["stream_ref"]), str(p["role"]), p.get("enabled"), p, p.get("fields") or {}, p.get("etag"), opts)


def _registry_streams(row: sqlite3.Row | None, channel: int) -> list[dict[str, Any]]:
    """The last reading of the main / sub stream from the codec registry (the device could not be read now)."""
    enc = (stream_codecs.encoding_of(row) or {}) if row is not None else {}
    out: list[dict[str, Any]] = []
    for role, kind in (("main", 1), ("sub", 2)):
        e = enc.get(role)
        if not isinstance(e, dict):
            continue
        raw = e.get("codec_raw")
        out.append({
            "stream_ref": f"{channel}0{kind}", "role": role, "enabled": None,
            # COLOR-FOLLOWUP-2621: this is the encoding editor's view - its `profile` is the recorder's SETTING, which a Provision-ISR
            # registry entry keeps as `profile_setting` (its `profile`, the stream's own, is not reported: None)
            "codec": e.get("codec"), "codec_raw": raw, "codec_plus": (str(raw).endswith("+") or e.get("smart_codec") is True) if raw else None,
            "profile": e.get("profile_setting", e.get("profile")),
            "resolution": e.get("resolution"), "fps": e.get("fps"), "fps_full": False,
            "bitrate_mode": None, "bitrate_kbps": None, "quality": None, "gop": e.get("gov_length"),
            "svc": e.get("svc"), "smart_codec": e.get("smart_codec"), "b_frames": e.get("b_frames"),
            "webrtc": e.get("webrtc") or "unknown", "webrtc_reason": e.get("reason") or "codec_unknown",
            "fields": {}, "writable": False, "not_writable_reason": "stale", "etag": None,
        })
    return out


def _arx_rows(conn: sqlite3.Connection, recorder_id: str) -> dict[int, sqlite3.Row]:
    rows = conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled, status, capabilities_json FROM cameras WHERE recorder_id = ? ORDER BY channel", (recorder_id,)).fetchall()
    return {int(r["channel"]): r for r in rows}


def _camera(recorder_id: str, channel: int, device_name: str | None, online: bool | None, row: sqlite3.Row | None, streams: list[dict[str, Any]], error: str | None) -> dict[str, Any]:
    name = (stream_codecs.camera_name(row) if row is not None else (device_name or f"ערוץ {channel}"))[:128]
    if online is None and row is not None:
        online = {"online": True, "offline": False}.get(str(row["status"]))
    return {
        "camera_id": row["id"] if row is not None else None, "recorder_id": recorder_id, "source_ref": str(channel), "channel": channel,
        "name": name, "online": online, "enabled_in_arx": bool(row["enabled"]) if row is not None else False, "streams": streams, "error": error,
    }



def read_recorder(conn: sqlite3.Connection, adapter: RecorderAdapter) -> dict[str, Any]:
    """The cameras of one recorder: {"cameras": [...], "stale": bool, "error": code | None}."""
    rid = adapter.recorder_id
    channels: list[Any] | None = None
    by_channel: dict[str, list[StreamEncoding]] = {}
    channels_error: str | None = None
    streams_error: str | None = None
    with unlocked(conn):
        try:
            channels = adapter.list_channels()
        except ApiError as exc:
            if exc.code == "nvr_not_configured":
                raise
            channels_error = exc.code
        if channels is not None:
            try:
                by_channel = adapter.read_stream_encodings()
            except ApiError as exc:
                streams_error = exc.code
    rows = _arx_rows(conn, rid)
    cameras: list[dict[str, Any]] = []
    if channels is None:  # the device list is unreadable: every camera Arx knows, from the registry
        for ch, row in rows.items():
            cameras.append(_camera(rid, ch, None, None, row, _registry_streams(row, ch), channels_error))
        return {"cameras": cameras, "stale": True, "error": channels_error}
    for c in sorted(channels, key=lambda x: (x.channel if x.channel is not None else 10**9))[:MAX_CAMERAS]:
        ch = int(c.channel) if c.channel is not None else 0
        row = rows.get(ch)
        if streams_error is not None:
            streams = _registry_streams(row, ch)
        else:
            streams = [_stream_dict(s) for s in by_channel.get(c.source_ref, [])]  # `writable` null: the list never discovers
        cameras.append(_camera(rid, ch, c.name, c.online, row, streams, streams_error))
    return {"cameras": cameras, "stale": streams_error is not None, "error": streams_error}


def list_cameras(conn: sqlite3.Connection, settings: Settings, scope: CameraScope, recorder_id: str | None = None, can_write: bool = False,
                 recorder_ok: Callable[[str], bool] = lambda _rid: True) -> dict[str, Any]:
    """API section 3.2: every channel of the recorder(s) with every stream. A camera outside the caller's scope (T055 deny) is
    left out; a channel Arx has no camera row for yet (discovery has not run) is shown to installation-wide holders only."""
    # PAGE-ACCESS-2770-SWEEP: a recorder none of whose cameras can be in the answer is not read (and its state is not told)
    ids = [recorder_id] if recorder_id else [rid for rid in registry.recorder_ids(conn) if recorder_ok(rid)]
    out: list[dict[str, Any]] = []
    failed: list[str] = []
    stale = False
    error: str | None = None
    for rid in ids:
        res = read_recorder(conn, registry.adapter_for(conn, settings, rid))
        if res["stale"]:
            stale = True
            failed.append(rid)
            error = error or res["error"]
        for cam in res["cameras"]:
            if not (scope.allows(cam["camera_id"]) if cam["camera_id"] else scope.everything):
                continue
            for s in cam["streams"]:  # frozen API shape: `writable` is null in lists, a boolean only in the detail / options
                s["writable"], s["not_writable_reason"] = None, None
            out.append(cam)
    return {"cameras": out, "recorders_failed": failed, "stale": stale, "error": error, "can_write": can_write, "checked_at": now_iso()}


def camera_detail(conn: sqlite3.Connection, settings: Settings, camera_id: str, can_write: bool = False) -> dict[str, Any]:
    """API section 3.3: the one camera as in the list, plus each stream's `options` (capability discovery, cached per
    process) and its computed `writable`. The caller has already passed `require_camera` for this id."""
    row = conn.execute("SELECT id, recorder_id, channel FROM cameras WHERE id = ?", (camera_id,)).fetchone()
    if row is None:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    adapter = registry.adapter_for(conn, settings, row["recorder_id"])
    res = read_recorder(conn, adapter)
    cam = next((c for c in res["cameras"] if c["camera_id"] == camera_id), None)
    options: dict[str, Any] = {}
    if cam is None:  # the channel is no longer on the recorder: the Arx row alone, from the registry
        full = conn.execute("SELECT id, recorder_id, channel, alias, name_source, enabled, status, capabilities_json FROM cameras WHERE id = ?", (camera_id,)).fetchone()
        cam = _camera(row["recorder_id"], int(row["channel"]), None, None, full, _registry_streams(full, int(row["channel"])), "channel_missing")
        res = {**res, "stale": True, "error": "channel_missing"}
    elif not res["stale"]:
        refs = [s["stream_ref"] for s in cam["streams"]]
        found: dict[str, StreamOptions | str] = {}
        with unlocked(conn):  # capability documents: device reads only
            for ref in refs:
                try:
                    found[ref] = adapter.stream_options(ref)
                except ApiError as exc:
                    found[ref] = exc.code
        for s in cam["streams"]:
            got = found.get(s["stream_ref"])
            if isinstance(got, StreamOptions):
                options[s["stream_ref"]] = effective_options(row["recorder_id"], s["stream_ref"], got.options, s)  # H265PLUS-HIK-2640
                s["writable"], s["not_writable_reason"] = _writability(got)
            else:
                options[s["stream_ref"]] = None
                s["writable"], s["not_writable_reason"] = False, got or "capabilities_unreadable"
    return {"camera": cam, "options": options, "stale": res["stale"], "can_write": can_write}


def audit_details(result: dict[str, Any]) -> dict[str, Any]:
    """What the read audit row keeps: counts and the error code - never a name, address or document."""
    cams = result.get("cameras") or []
    return {"cameras": len(cams), "streams": sum(len(c["streams"]) for c in cams), "stale": bool(result.get("stale")), "error": result.get("error")}


# ------------------------------------------------------------------------------------------------ S2: the guarded write

@dataclass
class WriteRequest:
    if_match: str
    changes: dict[str, Any] = field(default_factory=dict)


def parse_write_body(body: Any) -> WriteRequest:
    """The PUT body (API 3.4). `confirm` is checked first and only the JSON literal `true` passes (no "true", 1 or a default):
    a missing confirmation never reaches a device read. Then the shape: `if_match` (16 hex), `changes` with at least one
    known field, strict JSON types."""
    if not isinstance(body, dict) or body.get("confirm") is not True:
        raise ApiError(422, "confirm_required", "יש לאשר את השינוי.")
    extra = set(body) - {"if_match", "confirm", "changes"}
    etag = body.get("if_match")
    changes = body.get("changes")
    if extra or not isinstance(etag, str) or len(etag) != 16 or any(ch not in "0123456789abcdef" for ch in etag) or not isinstance(changes, dict) or not changes:
        raise ApiError(422, "validation", "בקשה לא תקינה.", details={"extra": sorted(extra)[:5]} if extra else None)
    unknown = sorted(k for k in changes if k not in WRITE_FIELDS)
    if unknown:
        raise ApiError(422, "validation", "שדה לא מוכר.", details={"fields": [str(k)[:32] for k in unknown[:5]]})
    for k, v in changes.items():
        ok = {
            "codec": isinstance(v, str) and len(v) <= 32, "profile": isinstance(v, str) and len(v) <= 32,
            "resolution": isinstance(v, str) and len(v) <= 11,
            "fps": v == "full" or (isinstance(v, (int, float)) and not isinstance(v, bool)),
            "bitrate_mode": v in ("CBR", "VBR"),
            "bitrate_kbps": isinstance(v, int) and not isinstance(v, bool), "quality": isinstance(v, int) and not isinstance(v, bool),
            "gop": isinstance(v, int) and not isinstance(v, bool),
            "svc": isinstance(v, bool), "smart_codec": isinstance(v, bool), "b_frames": isinstance(v, bool),
        }[k]
        if not ok:
            raise field_error("ערך בסוג לא תקין.", [k], legacy={"field": k})
    return WriteRequest(if_match=etag, changes=dict(changes))


def field_value(p: dict[str, Any], name: str) -> Any:
    """A field's current value in the shape a request carries (fps: number or "full")."""
    if name == "fps":
        return "full" if p.get("fps_full") else p.get("fps")
    return p.get(name)


def _same(a: Any, b: Any) -> bool:
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return round(float(a), 2) == round(float(b), 2)
    return a == b


def _not_allowed(name: str, allowed: Any = None) -> ApiError:
    return field_error("הערך אינו בין הערכים שהמכשיר מקבל.", [name], code="value_not_allowed", legacy={"field": name},
                       extra={"allowed": allowed} if allowed is not None else None)


_KEPT_HE = {"profile": "הפרופיל הנוכחי אינו נתמך", "resolution": "הרזולוציה הנוכחית אינה נתמכת"}
# PROVISION-H265-PROFILES-2640: range fields whose CURRENT value may sit outside the range the device publishes (the NMC main streams:
# 4096 kbps under a published maximum of 3072) - asking for the value the stream already holds is a no-op, never a refusal
_HELD_RANGE_FIELDS = ("bitrate_kbps", "gop")


def smart_offered(options: dict[str, Any], codec: Any) -> bool:
    """PROVISION-H265-PROFILES-2640: whether smart codec ("+": H.265+) exists under `codec`. A device that names it per codec
    (`options.smart_codec_by_codec`, Provision-ISR's `h265plus` / `h264plus` tokens) decides per codec; otherwise `options.smart_codec`."""
    if not options.get("smart_codec"):
        return False
    by = options.get("smart_codec_by_codec")
    if isinstance(by, dict) and isinstance(codec, str) and codec in by:
        return bool(by[codec])
    return True


# ------------------------------------------------------------------------------------------------ H265PLUS-HIK-2640: smart codec from the stream

# A stream whose recorder answered OK to smart codec ON and whose read-back still showed it off: the offer that came from the stream's
# own document (nvr.smart_codec_from_stream) is withdrawn for that codec, so no screen and no batch offers it again and nothing is retried.
# In memory only, per process, for SMART_REFUSED_TTL_S (a camera firmware update may add it; a restart also clears it). Never consulted
# for an offer the capability document makes.
SMART_REFUSED_TTL_S = 24 * 3600.0
SMART_NOT_ACCEPTED = "nvr_smart_codec_not_accepted"
_SMART_REFUSED: dict[tuple[str, str, str], float] = {}  # (recorder, stream, codec) -> monotonic expiry
_SMART_LOCK = threading.Lock()
_monotonic = time.monotonic  # tests move this clock


def clear_smart_refused() -> None:
    with _SMART_LOCK:
        _SMART_REFUSED.clear()


register_reset(__name__, ("_SMART_REFUSED",), clear_smart_refused)


def _smart_key(recorder_id: Any, stream_ref: Any, codec: Any) -> tuple[str, str, str]:
    return (str(recorder_id), str(stream_ref), str(codec))


def smart_refused(recorder_id: Any, stream_ref: Any, codec: Any) -> bool:
    """Whether this stream's recorder did not accept smart codec ON under `codec` lately (verify-after-write)."""
    key = _smart_key(recorder_id, stream_ref, codec)
    with _SMART_LOCK:
        until = _SMART_REFUSED.get(key)
        if until is not None and until <= _monotonic():
            del _SMART_REFUSED[key]
            until = None
    return until is not None


def _remember_smart_refused(recorder_id: Any, stream_ref: Any, codec: Any) -> None:
    with _SMART_LOCK:
        _SMART_REFUSED[_smart_key(recorder_id, stream_ref, codec)] = _monotonic() + SMART_REFUSED_TTL_S


def _forget_smart_refused(recorder_id: Any, stream_ref: Any, codec: Any) -> None:
    with _SMART_LOCK:
        _SMART_REFUSED.pop(_smart_key(recorder_id, stream_ref, codec), None)


def effective_options(recorder_id: Any, stream_ref: Any, options: dict[str, Any] | None, stream: dict[str, Any]) -> dict[str, Any] | None:
    """The options a screen, the planner and the write check use: the adapter's capability discovery, plus smart codec offered from the
    stream's own document where the Hikvision capability document is silent about it (nvr.smart_codec_from_stream). Any other options
    (every other vendor, a document that lists or refuses smart codec) come back as the same object. Pure apart from the
    refusal memory above; never a device call."""
    if not isinstance(options, dict) or options.get("smart_codec_cap") != "silent":
        return options
    codec = stream.get("codec")
    withdrawn = smart_refused(recorder_id, stream_ref, codec)
    if withdrawn and stream.get("smart_codec") is True:  # the stream runs "+" now: the device does take it
        _forget_smart_refused(recorder_id, stream_ref, codec)
        withdrawn = False
    return nvr.smart_codec_from_stream(options, stream, withdrawn=withdrawn)


def _plus_name(codec: Any) -> str:
    return "H.265+" if codec == "H.265" else "H.264+"


def _smart_alone(effective: dict[str, Any], current: dict[str, Any], options: dict[str, Any], codec_after: Any) -> None:
    """H265PLUS-HIK-2640: smart codec ON offered only by the stream's own document is written ALONE - one PUT that changes nothing else,
    so a recorder that ignores it leaves the stream exactly as it was (never half of a change). Turning it off is not limited."""
    if options.get("smart_codec_source") == "stream" and effective.get("smart_codec") is True and current.get("smart_codec") is not True \
            and set(effective) - {"smart_codec"}:
        raise field_error(tpl("את {plus} מפעילים בשמירה נפרדת, בלי שינוי נוסף. שמרו קודם את שאר השינויים, ואז הפעילו את {plus} לבד.",
                              plus=_plus_name(codec_after)),
                          ["smart_codec"], code="smart_codec_alone", legacy={"field": "smart_codec"}, extra={"codec": codec_after})


def smart_not_accepted(status: str, fields: dict[str, list[Any]], options: dict[str, Any] | None) -> bool:
    """H265PLUS-HIK-2640, verify-after-write: the recorder answered OK, the read-back shows nothing of the change (`no_effect`), and the
    change asked for smart codec - on a Hikvision stream (its options name where smart codec comes from)."""
    # review M1: only when smart codec was the ONLY field - a mixed change that changed nothing keeps the old `nvr_no_effect` answer
    return status == "no_effect" and set(fields) == {"smart_codec"} and isinstance(options, dict) \
        and options.get("smart_codec_source") in ("stream", "capabilities")


def smart_not_accepted_error(cid: str, fields: dict[str, list[Any]], codec: Any) -> ApiError:
    """409 `nvr_smart_codec_not_accepted`: a known code with one plain Hebrew line. Never retried; the change row is `no_effect`."""
    on = fields["smart_codec"][1] is True
    plus = _plus_name(codec)  # one literal per tpl() call: the i18n inventory reads the template from the call
    message = tpl("המקליט לא קיבל את השינוי: {plus} לא הופעל, וההגדרות נשארו כפי שהיו.", plus=plus) if on else \
        tpl("המקליט לא קיבל את השינוי: {plus} לא כובה, וההגדרות נשארו כפי שהיו.", plus=plus)
    return ApiError(409, SMART_NOT_ACCEPTED, message, details={"change_id": cid, "fields": ["smart_codec"], "field": "smart_codec", "codec": codec,
                                                               "requested": fields["smart_codec"][1]})


def _kept_not_allowed(name: str, codec: str, allowed: Any) -> ApiError:
    """A value the stream keeps through a codec change that the new codec does not offer: the person must choose one (smart codec:
    turn it off - the only other value)."""
    if name == "smart_codec":
        return field_error(tpl("Smart codec אינו קיים בקידוד {codec}. כבו את Smart codec ושמרו שוב.", codec=codec), [name], code="value_not_allowed",
                           legacy={"field": name}, extra={"codec": codec, "allowed": allowed})
    return field_error(tpl("{kept_he} בקידוד {codec}. בחרו ערך אחר ושמרו שוב.", kept_he=_KEPT_HE[name], codec=codec), [name], code="value_not_allowed", legacy={"field": name}, extra={"codec": codec, "allowed": allowed})


def _not_supported(name: str) -> ApiError:
    return field_error("המכשיר אינו מאפשר לשנות את השדה הזה בזרם הזה.", [name], code="field_not_supported", legacy={"field": name})


def validate_changes(current: dict[str, Any], options: dict[str, Any], requested: dict[str, Any]) -> tuple[dict[str, Any], dict[str, list[Any]], list[str]]:
    """(the changes to write, {field: [from, to]}, the unchanged field names). Every check of API 3.4, before any write:
    membership in the device's options, ranges, the field present in the stream's document, cross-field locks."""
    unsupported = set((current.get("fields") or {}).keys())
    codec_after = requested.get("codec", current.get("codec"))
    mode_after = requested.get("bitrate_mode", current.get("bitrate_mode"))
    smart_after = requested.get("smart_codec", current.get("smart_codec"))
    for name, value in requested.items():
        if name == "smart_codec" and value is False and name not in unsupported and current.get("smart_codec") is not None:
            continue  # review M2b: OFF is always allowed where the stream carries the block (the device's offer concerns ON only)
        if name in _HELD_RANGE_FIELDS and "bitrate_mode" not in requested and name not in unsupported and _same(value, field_value(current, name)):
            continue  # the value the stream holds now: nothing is written for it (PROVISION-H265-PROFILES-2640)
        _check_requested(name, value, options, requested, unsupported, codec_after, mode_after)
    _check_smart_locks(current, options, requested, smart_after)
    _check_kept_under_new_codec(current, options, requested, codec_after)
    effective, fields, unchanged = _stream_diff(current, requested)
    _smart_alone(effective, current, options, codec_after)  # H265PLUS-HIK-2640
    return effective, fields, unchanged


def _check_requested(name: str, value: Any, options: dict[str, Any], requested: dict[str, Any], unsupported: set[str], codec_after: Any, mode_after: Any) -> None:
    """One requested field: supported by the device and the stream, then its value (validate_changes)."""
    if name == "b_frames":
        if not options.get("b_frames"):
            raise _not_supported(name)
        return
    if name in unsupported and not (name == "bitrate_kbps" and mode_after == "CBR" and "bitrate_mode" in requested):
        raise _not_supported(name)
    _check_field_value(name, value, options, codec_after, mode_after)


def _check_field_value(name: str, value: Any, options: dict[str, Any], codec_after: Any, mode_after: Any) -> None:
    """The value of one requested field: membership in the device's options, ranges, the bitrate-mode lock of quality."""
    if name == "codec":
        if value not in (options.get("codec") or []):
            raise _not_allowed(name, options.get("codec"))
    elif name == "profile":
        allowed = (options.get("profile") or {}).get(str(codec_after)) or []
        if value not in allowed:
            raise _not_allowed(name, allowed)
    elif name == "resolution":
        allowed = (options.get("resolution") or {}).get(str(codec_after)) or []
        if value not in allowed:
            raise _not_allowed(name, allowed)
    elif name == "fps":
        if value == "full":
            if not options.get("fps_full"):
                raise _not_allowed(name, options.get("fps"))
        elif not any(_same(value, f) for f in (options.get("fps") or [])):
            raise _not_allowed(name, options.get("fps"))
    elif name == "bitrate_mode":
        if value not in (options.get("bitrate_mode") or []):
            raise _not_allowed(name, options.get("bitrate_mode"))
    elif name in ("bitrate_kbps", "gop"):
        bounds = options.get(name)
        if not isinstance(bounds, dict) or not bounds["min"] <= value <= bounds["max"]:
            raise _not_allowed(name, bounds)
    elif name == "quality":
        if mode_after != "VBR":
            raise field_error("השדה נעול בגלל ערך של שדה אחר.", [name], code="field_locked", legacy={"field": name}, extra={"by": "bitrate_mode"})
        if value not in (options.get("quality") or []):
            raise _not_allowed(name, options.get("quality"))
    elif name == "svc":
        if not options.get(name):
            raise _not_supported(name)
    elif name == "smart_codec":
        if not options.get(name):  # review M2b: OFF on a stream that carries the block never gets here (validate_changes lets it through)
            raise _not_supported(name)
        if value is True and not smart_offered(options, codec_after):  # e.g. H.264 on a camera whose only "+" token is h265plus
            raise _not_allowed(name, {"codec": codec_after, "offered": False})


def _check_smart_locks(current: dict[str, Any], options: dict[str, Any], requested: dict[str, Any], smart_after: Any) -> None:
    """The fields the smart codec locks (validate_changes)."""
    if smart_after is True:
        for name in (options.get("locks") or {}).get("smart_codec", []):
            if name in requested and not _same(requested[name], field_value(current, name)):
                raise field_error("השדה נעול בגלל ערך של שדה אחר.", [name], code="field_locked", legacy={"field": name}, extra={"by": "smart_codec"})


def _check_kept_under_new_codec(current: dict[str, Any], options: dict[str, Any], requested: dict[str, Any], codec_after: Any) -> None:
    """The profile / resolution a stream keeps through a codec change must exist under the new codec (validate_changes)."""
    codec_changes = "codec" in requested and requested["codec"] != current.get("codec")
    if codec_changes and current.get("profile") is not None and "profile" not in requested:
        allowed = (options.get("profile") or {}).get(str(codec_after)) or []
        if current.get("profile") not in allowed:
            raise _kept_not_allowed("profile", str(codec_after), allowed)
    # 2026-10-04 (owner report, H.265 -> H.264): the resolution the stream keeps must exist under the new codec too (a device
    # often offers fewer sizes under H.264); refused here with a clear line instead of a device refusal after the write
    if codec_changes and current.get("resolution") and "resolution" not in requested:
        allowed = (options.get("resolution") or {}).get(str(codec_after)) or []
        if allowed and current.get("resolution") not in allowed:
            raise _kept_not_allowed("resolution", str(codec_after), allowed)
    # PROVISION-H265-PROFILES-2640: smart codec kept ON through a codec change needs the new codec's own "+" variant
    if codec_changes and current.get("smart_codec") is True and "smart_codec" not in requested and not smart_offered(options, codec_after):
        raise _kept_not_allowed("smart_codec", str(codec_after), [False])


def _stream_diff(current: dict[str, Any], requested: dict[str, Any]) -> tuple[dict[str, Any], dict[str, list[Any]], list[str]]:
    """(the changes to write, {field: [from, to]}, the unchanged field names) (validate_changes)."""
    effective: dict[str, Any] = {}
    fields: dict[str, list[Any]] = {}
    unchanged: list[str] = []
    for name in WRITE_FIELDS:
        if name not in requested:
            continue
        before = field_value(current, name)
        if _same(before, requested[name]):
            unchanged.append(name)
            continue
        effective[name] = requested[name]
        fields[name] = [before, requested[name]]
    return effective, fields, unchanged


def classify(parsed: dict[str, Any], fields: dict[str, list[Any]]) -> str:
    """Compare a device reading with the change: `applied` (every field has its new value), `no_effect` (every field has
    its old value), otherwise `diverged`."""
    now = {name: field_value(parsed, name) for name in fields}
    if all(_same(now[n], ft[1]) for n, ft in fields.items()):
        return "applied"
    if all(_same(now[n], ft[0]) for n, ft in fields.items()):
        return "no_effect"
    return "diverged"


def device_changed(before: dict[str, Any] | None, after: dict[str, Any], fields: dict[str, list[Any]]) -> dict[str, list[Any]]:
    """PROVISION-H265-PROFILES-2640: the encoding fields the DEVICE changed although the write did not name them - {field: [before,
    after]} from the reading right before the write (`before`, the etag-checked snapshot) and the verified reading after it. A codec
    switch may move the bitrate into the new codec's range, smart codec may reset the GOP: such a value is recorded with the change
    (its `fields`), shown in the change log and the answer, and written back by the undo with its exact old value (never clamped; the
    device may still refuse it, and the undo then reports what is missing) - never lost silently. Window (safety review finding 5,
    re-review R11): a foreign change made between the pre-write read and the verify read cannot be told apart and is recorded here as
    the device's own. That window is the duration of the write itself - usually a few seconds, at most the write timeout (25 s for the
    Provision-ISR Set and for the Hikvision PUT) plus the verify read. It is never reverted silently: the change-log row lists it and
    only the operator's undo of THAT change (its one confirmation) writes it back. A write whose outcome is unknown has no such bound -
    its other changes are recorded as unconfirmed (`unconfirmed_changes`) and need the separate explicit "restore the remaining
    values"."""
    if not before:
        return {}
    return {name: [field_value(before, name), field_value(after, name)] for name in WRITE_FIELDS
            if name not in fields and not _same(field_value(before, name), field_value(after, name))}


def not_applied(parsed: dict[str, Any], fields: dict[str, list[Any]]) -> list[str]:
    """The fields of a change that do not show their new value in `parsed` (a diverged write or undo: what the device did not take)."""
    return sorted(n for n, ft in fields.items() if not _same(field_value(parsed, n), ft[1]))


# PROVISION-H265-PROFILES-2640 (safety review 2026-12-13): what an undo may write back, and what it leaves for the operator.
# A change's `fields` hold two kinds of entries: `[from, to]` - the fields the change asked for and the fields the device changed
# itself during a CONFIRMED write (the undo puts them back) - and `{"from", "to", "unconfirmed": true}` - fields that changed while a
# write's outcome was unknown (the janitor's settle): not provably ours, so never reverted by the undo itself, only by the operator's
# explicit "restore the remaining values" (`rollback_stream(remaining=True)`). An undo row may carry `{"from", "to", "not_restored": true}`:
# a recorded value that cannot be written back (no value before, B-frames, a field the stream no longer has) and still differs.
PARTIAL = "partially_restored"  # nvr_changes.error of a change whose undo left recorded before-values behind (status stays)
NOT_WRITTEN_BACK = ("b_frames",)  # no adapter writes it (Hikvision refuses it, Provision-ISR has none)


def _list_entry(v: Any) -> bool:
    return isinstance(v, list) and len(v) == 2


def _unconfirmed_entry(v: Any) -> bool:
    return isinstance(v, dict) and v.get("unconfirmed") is True


def unconfirmed_changes(before: dict[str, Any] | None, now: dict[str, Any], fields: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """The encoding fields a write did not name that read differently now than right before it, as unconfirmed entries - recorded by
    the settle of a write whose outcome was unknown (they may be the device's side effect or someone else's change)."""
    if not before:
        return {}
    return {name: {"from": field_value(before, name), "to": field_value(now, name), "unconfirmed": True} for name in WRITE_FIELDS
            if name not in fields and not _same(field_value(before, name), field_value(now, name))}


def _restorable(name: str, target: Any, parsed: dict[str, Any], targets: dict[str, Any]) -> bool:
    """Whether an undo can write `target` back into `name` on the stream as `parsed` shows it: never None (the field had no value),
    never B-frames, never a field the stream's document does not carry (except the CBR bitrate, inserted with a switch back to CBR)."""
    if name in NOT_WRITTEN_BACK or name not in WRITE_FIELDS or target is None:
        return False
    if name in (parsed.get("fields") or {}):
        return name == "bitrate_kbps" and targets.get("bitrate_mode") == "CBR"
    return True


def undo_remaining(original: dict[str, Any], parsed: dict[str, Any]) -> tuple[dict[str, list[Any]], dict[str, list[Any]], dict[str, list[Any]]]:
    """The recorded before-values of a change that the stream (`parsed`) does not show, each `{field: [shown now, before]}`:
    (`ours` - list entries an undo writes back, `unconfirmed` - entries only the operator's explicit action writes back,
    `lost` - entries of either kind that cannot be written back at all)."""
    want: dict[str, Any] = {}
    kinds: dict[str, str] = {}
    for k, v in original.items():
        if _list_entry(v):
            want[k], kinds[k] = v[0], "ours"
        elif _unconfirmed_entry(v):
            want[k], kinds[k] = v.get("from"), "unconfirmed"
    out: dict[str, dict[str, list[Any]]] = {"ours": {}, "unconfirmed": {}, "lost": {}}
    for k, before in want.items():
        now = field_value(parsed, k)
        if _same(now, before):
            continue
        out[kinds[k] if _restorable(k, before, parsed, want) else "lost"][k] = [now, before]
    return out["ours"], out["unconfirmed"], out["lost"]


def _loads_fields(raw: Any) -> dict[str, Any]:
    try:
        value = json.loads(raw or "{}")
    except (ValueError, TypeError):
        return {}
    return value if isinstance(value, dict) else {}


def _parse_before(before_xml: Any, parse: Callable[[str], dict[str, Any]] | None = None) -> dict[str, Any] | None:
    """A stored stream element (`before_xml`) parsed by the adapter's own parser (else the ISAPI one); None when unreadable."""
    if not before_xml:
        return None
    try:
        return (parse or nvr.parse_stream_element)(str(before_xml))
    except (ApiError, ET.ParseError, ValueError):
        return None


# Re-review 2026-12-13 (R2, R9, R10): the partial state of a change is DERIVED on read. The stored `error = partially_restored` says an
# undo left recorded values behind at some point; the change is partially restored NOW only while it is applied / diverged and the
# newest row that left a reading of its stream is the change itself or one of its own undo rows - an undo of that undo, or any newer
# change of the stream, ends it without touching the row. A reading Arx takes that shows every recorded before-value closes it as
# `rolled_back` (`_recheck_partials`). "השארה כפי שהוא" closes it as CLOSED without any device write (`leave_partial`).
CLOSED = "closed_partial"
_READING = ("applied", "diverged", "no_effect", "rolled_back")  # the statuses of rows that left a verified reading of their stream


def _newest_reading(conn: sqlite3.Connection, rid: Any, stream_ref: Any) -> sqlite3.Row | None:
    return conn.execute("SELECT id, rollback_of, status, after_xml, etag_after FROM nvr_changes WHERE kind = ? AND recorder_id = ? AND stream_ref = ?"
                        " AND status IN (?, ?, ?, ?) ORDER BY created_at DESC, rowid DESC LIMIT 1", (KIND, rid, stream_ref, *_READING)).fetchone()


def is_partial(conn: sqlite3.Connection, row: sqlite3.Row) -> bool:
    """Whether a change is partially restored now (derived on read, see above)."""
    if row["kind"] != KIND or row["error"] != PARTIAL or row["status"] not in ("applied", "diverged"):
        return False
    newest = _newest_reading(conn, row["recorder_id"], row["stream_ref"])
    return newest is None or newest["id"] == row["id"] or newest["rollback_of"] == row["id"]


def partial_ids(conn: sqlite3.Connection, ids: Any) -> set[str]:
    """Of these change ids, the partially restored ones (only rows carrying the stored mark are looked at)."""
    out: set[str] = set()
    for cid in {str(i) for i in ids if i}:
        row = conn.execute("SELECT * FROM nvr_changes WHERE id = ? AND error = ?", (cid, PARTIAL)).fetchone()
        if row is not None and is_partial(conn, row):
            out.add(cid)
    return out


def partial_changes(conn: sqlite3.Connection, *, camera_id: str | None = None, recorder_id: str | None = None, limit: int = 50) -> list[sqlite3.Row]:
    """Re-review R5: the partially restored changes (newest first), whatever their age - the editor pins them above its last five."""
    conds, args = ["kind = ?", "error = ?", "status IN ('applied', 'diverged')"], [KIND, PARTIAL]
    if camera_id:
        conds.append("camera_id = ?")
        args.append(camera_id)
    if recorder_id:
        conds.append("recorder_id = ?")
        args.append(recorder_id)
    rows = conn.execute(f"SELECT * FROM nvr_changes WHERE {' AND '.join(conds)} ORDER BY created_at DESC, rowid DESC", args).fetchall()
    return [r for r in rows if is_partial(conn, r)][:limit]


def _recheck_partials(conn: sqlite3.Connection, rid: Any, stream_ref: Any, parsed: dict[str, Any], *, actor: Any = None,
                      request_id: str | None = None) -> list[str]:
    """Re-review R9: a fresh reading of the stream that shows every recorded before-value (that can be written back) of a partially
    restored change closes it - `rolled_back`, no write, audited (phase `closed`). Only a change that is partially restored now
    (`is_partial`) is closed: one a newer change has taken over keeps its history. Returns the ids closed."""
    closed: list[str] = []
    for r in conn.execute("SELECT * FROM nvr_changes WHERE kind = ? AND recorder_id = ? AND stream_ref = ? AND error = ?"
                          " AND status IN ('applied', 'diverged')", (KIND, rid, stream_ref, PARTIAL)).fetchall():
        if not is_partial(conn, r):
            continue
        ours, unconfirmed, _lost = undo_remaining(_loads_fields(r["fields_json"]), parsed)
        if ours or unconfirmed:
            continue
        if conn.execute("UPDATE nvr_changes SET status = 'rolled_back', error = NULL WHERE id = ? AND error = ? AND status IN ('applied', 'diverged')",
                        (r["id"], PARTIAL)).rowcount:
            audit(conn, actor=actor, action="nvr.rollback", decision="allowed", resource_type="camera", resource_id=r["camera_id"], request_id=request_id,
                  details={"phase": "closed", "recorder_id": rid, "stream_ref": stream_ref, "change_id": r["id"], "status": "rolled_back",
                           "reason": "values_shown"})
            closed.append(str(r["id"]))
    return closed


def refresh_registry(conn: sqlite3.Connection, camera_id: str | None, role: str, element: str, adapter: Any = None) -> None:
    """API 5.3: the verified document of a main / sub stream becomes the camera's registry entry for that role (the same
    shape the discovery builds), so the player verdict, /health and the hints change at once. Other roles: nothing."""
    if not camera_id or role not in ("main", "sub"):
        return
    row = conn.execute("SELECT capabilities_json FROM cameras WHERE id = ?", (camera_id,)).fetchone()
    if row is None:
        return
    vendor_parse = getattr(adapter, "registry_encoding", None)  # CR-025: a vendor whose element is not ISAPI
    if vendor_parse is not None:
        got = vendor_parse(element)
        parsed = (0, got) if got is not None else None
    else:
        parsed = nvr.parse_streaming_channel(xmlsafe.parse(element))
    if parsed is None:
        return
    try:
        caps = json.loads(row["capabilities_json"] or "{}")
    except (ValueError, TypeError):
        caps = {}
    if not isinstance(caps, dict):
        caps = {}
    enc = caps.get("encoding") if isinstance(caps.get("encoding"), dict) else {}
    enc = {**enc, role: parsed[1], "checked_at": now_iso(), "error": None}
    caps["encoding"] = enc
    conn.execute("UPDATE cameras SET capabilities_json = ? WHERE id = ?", (json.dumps(caps, ensure_ascii=False), camera_id))


def _camera_row(conn: sqlite3.Connection, camera_id: str) -> sqlite3.Row:
    row = conn.execute("SELECT id, recorder_id, channel FROM cameras WHERE id = ?", (camera_id,)).fetchone()
    if row is None or row["channel"] is None:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    return row


def _pending(conn: sqlite3.Connection, recorder_id: str, stream_ref: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM nvr_changes WHERE recorder_id = ? AND stream_ref = ? AND status = 'pending'", (recorder_id, stream_ref)).fetchone()


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)  # tests move this clock


def _age_s(created_at: str) -> float:
    try:
        then = dt.datetime.fromisoformat(created_at.replace("Z", "+00:00"))
    except ValueError:
        return 10**9
    if then.tzinfo is None:
        then = then.replace(tzinfo=dt.timezone.utc)
    return (_utcnow() - then).total_seconds()


def _settle_due(r: sqlite3.Row, older_than_s: float = PENDING_SETTLE_S) -> bool:
    """A pending row is settled when it is older than `older_than_s` (crash, busy database at re-lock), or - when the
    device answer was unknown - once it is UNKNOWN_SETTLE_MIN_S old (never at once: the PUT may still be landing)."""
    age = _age_s(r["created_at"])
    if r["error"] == "outcome_unknown":
        return age >= UNKNOWN_SETTLE_MIN_S
    return age > older_than_s


def _clear_pending(conn: sqlite3.Connection, settings: Settings, recorder_id: str, stream_ref: str) -> None:
    """A pending change of this stream: settled now from a device read when it is due (old, or its outcome unknown),
    otherwise 409 `write_in_progress`. Never a device write."""
    p = _pending(conn, recorder_id, stream_ref)
    if p is None:
        return
    if _settle_due(p):
        _settle_one(conn, settings, p)
        if _pending(conn, recorder_id, stream_ref) is None:
            return
    raise ApiError(409, "write_in_progress", "שינוי אחר של הזרם הזה עדיין מתבצע.", retryable=True)


def _details(rid: str, stream_ref: str, role: Any, **extra: Any) -> dict[str, Any]:
    return {"recorder_id": rid, "stream_ref": stream_ref, "role": role, **extra}


def _refuse(conn: sqlite3.Connection, principal: Any, action: str, camera_id: str, exc: ApiError, details: dict[str, Any], request_id: str | None) -> ApiError:
    """An authorized attempt that ends before any device write: one denied audit row with the reason code."""
    audit(conn, actor=principal, action=action, decision="denied", resource_type="camera", resource_id=camera_id, reason=exc.code, request_id=request_id,
          details={"phase": "attempt", **details})
    return exc


def refuse_attempt(conn: sqlite3.Connection, principal: Any, camera_id: str, stream_ref: str, exc: ApiError, request_id: str | None, action: str = "nvr.stream.write") -> ApiError:
    """For the router: an authorized request refused before the service (confirm missing, bad body)."""
    return _refuse(conn, principal, action, camera_id, exc, {"stream_ref": stream_ref}, request_id)


def _insert_pending(conn: sqlite3.Connection, principal: Any, *, rid: str, camera_id: str, stream_ref: str, path: str, before: str, after: str,
                    fields: dict[str, list[Any]], etag_before: str, rollback_of: str | None = None, note: Any = "", adopt: str | None = None) -> str:
    # I18N-SYSNOTES-2630: a system note keeps its key + params in `note_i18n` (a plain note leaves the placeholder's own key in place)
    if adopt is not None:  # phase C: a batch item claims its `queued` placeholder (a user stop that won the race leaves 0 rows)
        try:
            n = conn.execute(
                "UPDATE nvr_changes SET status = 'pending', error = NULL, path = ?, before_xml = ?, after_xml = ?, rollback_of = ?, note = ?, actor_id = ?, actor_username = ?,"
                " created_at = ?, recorder_id = ?, camera_id = ?, stream_ref = ?, fields_json = ?, etag_before = ?, note_i18n = COALESCE(?, note_i18n)"
                " WHERE id = ? AND status = 'queued'",
                (path, before, after, rollback_of, sysnote.plain(note), getattr(principal, "user_id", None), getattr(principal, "username", None), now_iso(), rid, camera_id,
                 stream_ref, json.dumps(fields), etag_before, sysnote.dumps(note), adopt),
            ).rowcount
        except sqlite3.IntegrityError as exc:  # the partial unique index: another pending change of this stream
            raise ApiError(409, "write_in_progress", "שינוי אחר של הזרם הזה עדיין מתבצע.", retryable=True) from exc
        if not n:
            raise ApiError(409, "batch_stopped", "השינוי המרובה נעצר.")
        return adopt
    cid = new_id()
    try:
        conn.execute(
            "INSERT INTO nvr_changes(id, kind, permission, target, path, before_xml, after_xml, status, error, rollback_of, note, actor_id, actor_username, created_at,"
            " recorder_id, camera_id, stream_ref, fields_json, etag_before, note_i18n) VALUES (?,?,?,?,?,?,?,'pending',NULL,?,?,?,?,?,?,?,?,?,?,?)",
            (cid, KIND, WRITE_PERMISSION, f"stream-{stream_ref}", path, before, after, rollback_of, sysnote.plain(note), getattr(principal, "user_id", None),
             getattr(principal, "username", None), now_iso(), rid, camera_id, stream_ref, json.dumps(fields), etag_before, sysnote.dumps(note)),
        )
    except sqlite3.IntegrityError as exc:  # the partial unique index: a parallel request inserted its pending row first
        raise ApiError(409, "write_in_progress", "שינוי אחר של הזרם הזה עדיין מתבצע.", retryable=True) from exc
    return cid


def _device_write(conn: sqlite3.Connection, adapter: RecorderAdapter, stream_ref: str, expect_etag: str, element: str, write_via: str,
                  restore: dict[str, Any] | None = None) -> tuple[Any, ApiError | None]:
    """Phase 3: the adapter call with the write lock released - the block touches no SQLite. A busy database while taking
    the lock back propagates: the committed pending row stays and `settle_pending` settles it. `restore` (an undo): the values
    put back from the change log, passed to the adapter only when there are any (PROVISION-H265-PROFILES-2640)."""
    outcome: Any = None
    error: ApiError | None = None
    try:
        with unlocked(conn):
            try:
                outcome = adapter.write_stream_encoding(stream_ref, expect_etag, element, write_via, **({"restore": restore} if restore else {}))
            except ApiError as exc:
                error = exc
    except sqlite3.OperationalError as exc:
        if is_busy(exc):
            log.warning("nvr stream write: database busy after the device call; the pending change is settled by the janitor")
        raise
    return outcome, error


def _forget_options(adapter: Any, stream_ref: str) -> None:
    """The device changed the stream: its cached capability discovery is dropped (review L1). In memory only."""
    forget = getattr(adapter, "forget_options", None)
    if forget is not None:
        forget(stream_ref)


def _row_note(conn: sqlite3.Connection, cid: str) -> Any:
    row = conn.execute("SELECT note, note_i18n FROM nvr_changes WHERE id = ?", (cid,)).fetchone()
    return sysnote.restore(row["note"], row["note_i18n"], ("nvr",)) if row is not None and row["note"] else None


def _note_after(old: Any, key: str) -> Any:
    """A note `key` ("the NVR also changed...", "values changed during an unclear write...") alone, or after the row's own note (e.g.
    an undo's "Undo of ...") as `key_after`. Stored language-neutral (I18N-SYSNOTES-2630)."""
    return sysnote.note(key + "_after", note=old) if old else sysnote.note(key)


def _note_columns(note: Any) -> tuple[Any, Any]:
    return (sysnote.plain(note), sysnote.dumps(note)) if note is not None else (None, None)


def not_restored(kept: dict[str, list[Any]] | None, parsed: dict[str, Any]) -> dict[str, list[Any]]:
    """Of the values an undo could not write back (`kept`, {field: [shown, before]}), those the stream still does not show after it
    ({field: [shown now, before]}); a value the device put back by itself (e.g. no quality under CBR) is not listed."""
    return {k: [field_value(parsed, k), v[1]] for k, v in (kept or {}).items() if not _same(field_value(parsed, k), v[1])}


def _finish_undo(conn: sqlite3.Connection, orig_id: str, parsed: dict[str, Any]) -> tuple[dict[str, list[Any]], dict[str, list[Any]]]:
    """An undo of `orig_id` left the device changed (`parsed`, its verified reading). The change is `rolled_back` only when the stream
    shows every recorded before-value that can be written back; otherwise it keeps its status and is marked `partially_restored`, and
    the values still missing are returned as (ours, unconfirmed), each {field: [shown, before]} - an unconfirmed one is put back only by
    the operator's explicit "restore the remaining values". Values that cannot be written back at all never hold the change open (they
    are reported). Re-review R9: when the change undone is itself an undo row, its own change is no longer partially restored."""
    row = conn.execute("SELECT fields_json, rollback_of FROM nvr_changes WHERE id = ?", (orig_id,)).fetchone()
    ours, unconfirmed, _lost = undo_remaining(_loads_fields(row["fields_json"]) if row is not None else {}, parsed)
    if ours or unconfirmed:
        conn.execute("UPDATE nvr_changes SET error = ? WHERE id = ? AND status IN ('applied', 'diverged')", (PARTIAL, orig_id))
    elif conn.execute("UPDATE nvr_changes SET status = 'rolled_back', error = CASE WHEN error = ? THEN NULL ELSE error END WHERE id = ?"
                      " AND status IN ('applied', 'diverged')", (PARTIAL, orig_id)).rowcount and row is not None and row["rollback_of"]:
        conn.execute("UPDATE nvr_changes SET error = NULL WHERE id = ? AND error = ?", (row["rollback_of"], PARTIAL))
    return ours, unconfirmed


def _partial_details(ours: dict[str, list[Any]], unconfirmed: dict[str, list[Any]]) -> dict[str, Any]:
    """Re-review R3: what an audit row says about an undo that left values behind (names only)."""
    return {"outcome": PARTIAL, "remaining": sorted({**ours, **unconfirmed}), "unconfirmed": sorted(unconfirmed)} if ours or unconfirmed else {}


def _record_outcome(conn: sqlite3.Connection, principal: Any, *, cid: str, action: str, camera_id: str, role: str, base: dict[str, Any], fields: dict[str, list[Any]],
                    outcome: Any, error: ApiError | None, request_id: str | None, rollback_of: str | None = None, adapter: Any = None,
                    before: dict[str, Any] | None = None, kept: dict[str, list[Any]] | None = None) -> tuple[dict[str, Any], str, Any]:
    """Phase 4 in one transaction: the change row, the outcome audit row, the registry. Returns (row, status, verified).
    Every UPDATE is guarded by `status = 'pending'`: when the janitor settled the row meanwhile (review L5) the request
    records nothing more - no second outcome audit row, no registry write - and answers with the janitor's verdict.
    PROVISION-H265-PROFILES-2640: `before` (the etag-checked reading the write was built on) lets the outcome record the fields the
    device changed on its own (`device_changed`): they join the row's `fields` (so the undo tries to put them back), the row gets a
    note and the audit row names them (`device_fields`). `kept` (an undo): recorded values it could not write back ({field: [shown,
    before]}); those still differing after the write are recorded as `not_restored` entries, in the note and in the audit row. An undo
    that left the device changed settles the change it undid (`_finish_undo`)."""
    if error is not None:
        if error.details.get("outcome") == "unknown":
            error.retryable = False  # review M2: an unknown device outcome is never retried by a client
            n = conn.execute("UPDATE nvr_changes SET error = 'outcome_unknown' WHERE id = ? AND status = 'pending'", (cid,)).rowcount
            status = "pending"
        else:
            status = "refused" if error.code in REFUSED else "failed"
            n = conn.execute("UPDATE nvr_changes SET status = ?, error = ? WHERE id = ? AND status = 'pending'", (status, error.code, cid)).rowcount
        row = conn.execute("SELECT * FROM nvr_changes WHERE id = ?", (cid,)).fetchone()
        if not n:
            return change_row(row), str(row["status"]), None
        audit(conn, actor=principal, action=action, decision="denied", resource_type="camera", resource_id=camera_id, reason=error.code, request_id=request_id,
              details={"phase": "outcome", **base, "fields": fields, "change_id": cid, "status": status, **({"rollback_of": rollback_of} if rollback_of else {})})
        return change_row(row), status, None
    verified: StreamSnapshot = outcome.verified
    status = classify(verified.parsed, fields)
    side = device_changed(before, verified.parsed, fields) if status in ("applied", "diverged") else {}
    if status != "no_effect":
        _forget_options(adapter, verified.stream_ref)
    lost = not_restored(kept, verified.parsed) if status != "no_effect" else {}
    note = None
    if side or lost:
        note = _row_note(conn, cid)
        if side:
            note = _note_after(note, "nvr.device_changed")
        if lost:
            note = _note_after(note, "nvr.not_restored")
    note_text, note_json = _note_columns(note)
    marks = {k: {"from": v[0], "to": v[1], "not_restored": True} for k, v in lost.items() if k not in side}
    if not conn.execute(
        "UPDATE nvr_changes SET status = ?, error = ?, after_xml = ?, etag_after = ?, device_status = ?, reboot_required = ?, fields_json = ?,"
        " note = COALESCE(?, note), note_i18n = CASE WHEN ? IS NULL THEN note_i18n ELSE ? END WHERE id = ? AND status = 'pending'",
        (status, None if status == "applied" else status, verified.element, verified.etag, outcome.device_status, 1 if outcome.reboot_required else 0,
         json.dumps({**fields, **side, **marks}), note_text, note_text, note_json, cid),
    ).rowcount:
        row = conn.execute("SELECT * FROM nvr_changes WHERE id = ?", (cid,)).fetchone()
        return change_row(row), str(row["status"]), verified
    if status != "no_effect":
        refresh_registry(conn, camera_id, role, verified.element, adapter)
    left: dict[str, Any] = {}
    if rollback_of and status in ("applied", "diverged"):
        left = _partial_details(*_finish_undo(conn, rollback_of, verified.parsed))
    _recheck_partials(conn, base.get("recorder_id"), base.get("stream_ref"), verified.parsed, actor=principal, request_id=request_id)
    ok = status == "applied" and not left
    audit(conn, actor=principal, action=action, decision="allowed" if ok else "denied", resource_type="camera", resource_id=camera_id,
          reason=None if ok else (status if status != "applied" else PARTIAL), request_id=request_id,
          details={"phase": "outcome", **base, "fields": fields, "change_id": cid, "status": status, "device_status": outcome.device_status,
                   "reboot_required": outcome.reboot_required, **({"device_fields": side} if side else {}),
                   **({"not_applied": not_applied(verified.parsed, fields)} if status == "diverged" else {}),
                   **({"not_restored": lost} if lost else {}), **left,
                   **({"rollback_of": rollback_of} if rollback_of else {})})
    return change_row(conn.execute("SELECT * FROM nvr_changes WHERE id = ?", (cid,)).fetchone()), status, verified


def _raise_for(status: str, error: ApiError | None, cid: str, verified: Any = None, fields: dict[str, list[Any]] | None = None) -> None:
    if error is not None:
        error.details = {**{k: v for k, v in error.details.items() if k in ("op", "code", "sub", "status", "outcome", "device_code")}, "change_id": cid}
        raise error
    if status in ("no_effect", "failed"):  # "failed": the janitor settled the row meanwhile and found the old values
        raise ApiError(409, "nvr_no_effect", "ה־NVR אישר את הכתיבה אבל לא שינה את ההגדרה.", details={"change_id": cid})
    if status == "diverged":
        # PROVISION-H265-PROFILES-2640: which fields the device did not take (e.g. an undo whose bitrate the NVR would not put back)
        missing = not_applied(verified.parsed, fields) if verified is not None and fields else []
        raise ApiError(409, "nvr_diverged", "ה־NVR שינה רק חלק מההגדרות. בדקו את הזרם.", details={"change_id": cid, **({"not_applied": missing} if missing else {})})


def _with_codec_lists(options: dict[str, Any], for_codec: dict[str, Any] | None, codec: str) -> dict[str, Any]:
    """`options` with the profile and resolution lists of `codec` taken from that codec's own options (when it has them)."""
    if not for_codec:
        return options
    out = dict(options)
    for key in ("profile", "resolution"):
        lists = for_codec.get(key) or {}
        if codec in lists:
            out[key] = {**(options.get(key) or {}), codec: lists[codec]}
    return out


def write_stream(conn: sqlite3.Connection, settings: Settings, principal: Any, camera_id: str, stream_ref: str, req: WriteRequest, *, request_id: str | None = None,
                 batch: tuple[str, int] | None = None, adopt: str | None = None, authorize: Callable[[sqlite3.Connection], None] | None = None,
                 options_codec: str | None = None) -> dict[str, Any]:
    """API 3.4 / section 4. The caller has passed `require(nvr.configure, INSTALLATION)`, `require_camera` and the body parse.
    Phase C: a batch item passes `batch=(batch_id, index)` (kept in its audit rows), `adopt` (its queued placeholder row) and
    `authorize` (re-run under the write lock right before the claim - review finding 11); a single write (`batch` None) is
    refused while a batch runs on the same device. Phase D (bulk encoding): `options_codec` reads the stream's options for
    the codec the change switches to (the device's resolution list of that codec, API 3.3 `?codec=`), the same reading the
    preview planned against; None (every single write) keeps the codec-less reading."""
    cam = _camera_row(conn, camera_id)
    rid = cam["recorder_id"]
    adapter = registry.adapter_for(conn, settings, rid)
    lock_key = batch_lock_key(adapter, rid)
    base = _details(rid, stream_ref, None, **_batch_details(batch))
    try:
        if batch is None:
            batch_guard(conn, lock_key)
        _clear_pending(conn, settings, rid, stream_ref)
        with unlocked(conn):  # phase 1: fresh device reads, nothing written
            snap = adapter.read_stream(stream_ref)
            opts = adapter.stream_options(stream_ref, options_codec) if snap.parsed.get("channel") == cam["channel"] else None
        base["role"] = snap.parsed.get("role")
        if snap.parsed.get("channel") != cam["channel"]:  # the stream belongs to another camera: never written through this one
            raise ApiError(404, "not_found", "הזרם אינו שייך למצלמה הזו.", details={"stream_ref": stream_ref})
        if snap.etag != req.if_match:
            raise ApiError(409, "stale", "ההגדרות השתנו ב־NVR. נטען מחדש.", details={"stream": stream_from_parsed(snap.parsed, opts)})
        assert opts is not None
        if not opts.writable or opts.options is None or opts.write_via is None:
            raise not_writable_error(opts, "ה־NVR אינו מפרסם את יכולות הזרם הזה, ולכן השינוי בוטל.")
        check = effective_options(rid, stream_ref, opts.options, snap.parsed) or {}  # H265PLUS-HIK-2640: smart codec from the stream's own document
        new_codec = req.changes.get("codec")
        if isinstance(new_codec, str) and new_codec != snap.parsed.get("codec") and new_codec in (check.get("codec") or []):
            # a codec change is checked against the lists of the NEW codec (the editor read them with `options?codec=`;
            # dynamicCap may offer fewer resolutions there). Unreadable: the static lists of the capability document stay.
            with unlocked(conn):
                for_codec = adapter.stream_options(stream_ref, new_codec)
            check = _with_codec_lists(check, for_codec.options, new_codec)
        effective, fields, unchanged = validate_changes(snap.parsed, check, req.changes)
        if effective:
            document = _stream_document(adapter)(snap.element, effective)
    except ApiError as exc:
        raise _refuse(conn, principal, "nvr.stream.write", camera_id, exc, base, request_id) from None
    if not effective:  # every requested value is already the device's: no change row, nothing sent
        audit(conn, actor=principal, action="nvr.stream.write", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
              details={"phase": "outcome", **base, "status": "unchanged", "unchanged_fields": unchanged})
        return {"change": None, "stream": stream_from_parsed(snap.parsed, opts), "applied_fields": [], "unchanged_fields": unchanged, "reboot_required": False}
    # phase 2: pending row + attempt audit, committed before the device is touched
    try:
        if batch is None:
            batch_guard(conn, lock_key)  # under the write lock again: a batch may have started during the device reads
        if authorize is not None:
            authorize(conn)
        _clear_pending(conn, settings, rid, stream_ref)
        cid = _insert_pending(conn, principal, rid=rid, camera_id=camera_id, stream_ref=stream_ref, path=f"{opts.write_via}:{stream_ref}",
                              before=snap.element, after=document, fields=fields, etag_before=snap.etag, adopt=adopt)
    except ApiError as exc:
        raise _refuse(conn, principal, "nvr.stream.write", camera_id, exc, base, request_id) from None
    audit(conn, actor=principal, action="nvr.stream.write", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
          details={"phase": "attempt", **base, "fields": fields, "change_id": cid})
    outcome, error = _device_write(conn, adapter, stream_ref, snap.etag, document, opts.write_via)
    rec, status, verified = _record_outcome(conn, principal, cid=cid, action="nvr.stream.write", camera_id=camera_id, role=str(base["role"]), base=base,
                                            fields=fields, outcome=outcome, error=error, request_id=request_id, adapter=adapter, before=snap.parsed)
    if error is None and smart_not_accepted(status, fields, check):
        # H265PLUS-HIK-2640, verify-after-write: the recorder said OK and the read-back still shows the old value. The row stays `no_effect`
        # (nothing changed, nothing to undo) with the known code; an offer made from the stream's own document is withdrawn; no retry
        codec_after = req.changes.get("codec", snap.parsed.get("codec"))
        conn.execute("UPDATE nvr_changes SET error = ? WHERE id = ? AND status = 'no_effect'", (SMART_NOT_ACCEPTED, cid))
        if check.get("smart_codec_source") == "stream" and fields["smart_codec"][1] is True:
            _remember_smart_refused(rid, stream_ref, codec_after)
        audit(conn, actor=principal, action="nvr.stream.write", decision="denied", resource_type="camera", resource_id=camera_id, reason=SMART_NOT_ACCEPTED,
              request_id=request_id, details={"phase": "answer", **base, "change_id": cid, "fields": fields, "smart_codec_source": check.get("smart_codec_source")})
        raise smart_not_accepted_error(cid, fields, codec_after)
    _raise_for(status, error, cid, verified, fields)
    # PROVISION-H265-PROFILES-2640: `device_changed` - fields the device changed on its own (recorded with the change; the undo writes them back)
    return {"change": rec, "stream": stream_from_parsed(verified.parsed, opts), "applied_fields": sorted(fields), "unchanged_fields": unchanged,
            "device_changed": device_changed(snap.parsed, verified.parsed, fields), "reboot_required": bool(outcome.reboot_required)}


def rollback_stream(conn: sqlite3.Connection, settings: Settings, principal: Any, orig: sqlite3.Row, *, request_id: str | None = None,
                    batch: tuple[str, int] | None = None, adopt: str | None = None, authorize: Callable[[sqlite3.Connection], None] | None = None,
                    remaining: bool = False, expect: dict[str, Any] | None = None) -> dict[str, Any]:
    """API 3.5: undo of an applied `stream_encoding` change - a write of its own (same two phases), allowed only while the
    stream still shows exactly what the change left (etag of its `after`). The caller has checked `nvr.configure` at
    installation scope and on the change's camera, and `confirm`.

    Security review (2026-10-04, finding 1): the undo document is built from the CURRENT device reading with only the
    fields this change modified put back (`stream_document`), never the stored whole `before_xml` - a field someone else
    changed meanwhile (e.g. the bitrate, when an unknown outcome was settled as `diverged`) is never silently reverted.

    PROVISION-H265-PROFILES-2640 (safety review 2026-12-13):
    - only values that CAN be written back are written: never None (the field had no value), never B-frames, never a field the stream
      no longer carries - those are reported (`not_restored` in the answer, the undo row and its audit row) and the undo is judged on
      the fields it wrote (codec and smart codec still go back);
    - values recorded as unconfirmed (changed during a write whose outcome was unknown) are not written back by the undo; while one of
      them still differs the change is NOT `rolled_back`: it is marked `partially_restored` and the answer is 409
      `nvr_partially_restored` listing the remaining values. `remaining=True` (the operator's explicit, confirmed "restore the remaining
      values") writes exactly the recorded before-values still missing - authorized, audited, behind the write switch and the batch lock;
    - resume: when the stream shows exactly what an earlier undo row of this change left (its etag_after - a completing write refused,
      a restart between the two writes, a deadline), the undo continues from there: only the bitrate / GOP still missing (or, with
      `remaining`, every remaining value) - one write, never a repeat of the codec switch.

    Re-review 2026-12-13:
    - R1: `remaining` is bound to what the operator's dialog showed - `expect` = {"if_match": the etag of the reading the dialog was built
      from, "fields": {field: value to write}}; a different etag or a different set answers 409 `stale` and writes nothing;
    - R9: a fresh reading that shows every recorded before-value closes a partially restored change (`rolled_back`) without a write;
    - R10: resume only while no newer change of the stream exists after the undo row it resumes from (`_undo_row_at`);
    - R3: an answer of 409 `nvr_partially_restored` after a write is audited (phase `answer`) after the outcome row."""
    if orig["kind"] != KIND:
        raise ApiError(409, "not_rollbackable", "השינוי הזה אינו שינוי קידוד.")
    camera_id, stream_ref, rid = orig["camera_id"], orig["stream_ref"], orig["recorder_id"]
    base = _details(rid, stream_ref, None, rollback_of=orig["id"], **_batch_details(batch), **({"remaining": True} if remaining else {}))
    try:
        adapter = registry.adapter_for(conn, settings, rid)
        lock_key = batch_lock_key(adapter, rid)
        if batch is None:
            batch_guard(conn, lock_key)
        # review L4: a `diverged` change (the device took only part of it) is undone like an applied one - the same guards,
        # and only while the stream still shows exactly what that change left (its etag_after)
        if orig["status"] not in ("applied", "diverged") or not orig["before_xml"] or not orig["etag_after"] or not stream_ref or not camera_id:
            raise ApiError(409, "not_rollbackable", "אי אפשר לבטל את השינוי הזה.", details={"status": orig["status"]})
        cam = _camera_row(conn, camera_id)
        _clear_pending(conn, settings, rid, stream_ref)
        with unlocked(conn):
            snap = adapter.read_stream(stream_ref)
            opts = adapter.stream_options(stream_ref)
        base["role"] = snap.parsed.get("role")
        if snap.parsed.get("channel") != cam["channel"]:
            raise ApiError(404, "not_found", "הזרם אינו שייך למצלמה הזו.", details={"stream_ref": stream_ref})
        if orig["id"] in _recheck_partials(conn, rid, stream_ref, snap.parsed, actor=principal, request_id=request_id):
            # R9: the stream already shows every recorded before-value - the change is undone, nothing is written
            return {"change": change_row(conn.execute("SELECT * FROM nvr_changes WHERE id = ?", (orig["id"],)).fetchone()), "stream": stream_from_parsed(snap.parsed, opts),
                    "rollback_of": orig["id"], "written": False, "device_changed": {}, "not_restored": {}, "reboot_required": False}
        if remaining and (expect is None or snap.etag != expect.get("if_match")):
            raise ApiError(409, "stale", _SHOWN_HE, details={"stream": stream_from_parsed(snap.parsed, opts)})
        resume = None
        if snap.etag != orig["etag_after"]:
            resume = _undo_row_at(conn, orig, snap.etag)
            if resume is None:
                raise ApiError(409, "stale", "הזרם השתנה מאז השינוי, ולכן אי אפשר לבטל אותו.", details={"stream": stream_from_parsed(snap.parsed, opts)})
        if not opts.writable or opts.write_via is None:
            raise not_writable_error(opts, "ה־NVR אינו מפרסם את יכולות הזרם הזה, ולכן הביטול בוטל.")
        original = _loads_fields(orig["fields_json"])
        # from what the stream shows now back to the recorded values: for a diverged change only the fields the device really
        # changed (the others already have their old value); every field the change recorded, the device's own changes of a
        # confirmed write included, put back EXACTLY - never clamped into today's published range (`restore` lets them past the
        # adapter's range check, the device still decides)
        ours, unconfirmed, lost = undo_remaining(original, snap.parsed)
        if remaining:
            fields = {**ours, **unconfirmed}
            shown = (expect or {}).get("fields")
            if not isinstance(shown, dict) or set(shown) != set(fields) or any(not _same(shown[k], v[1]) for k, v in fields.items()):
                raise ApiError(409, "stale", _SHOWN_HE, details={"remaining": fields, "stream": stream_from_parsed(snap.parsed, opts)})
        elif resume is not None and ours and not set(ours) <= set(_HELD_RANGE_FIELDS):
            raise ApiError(409, "stale", "הזרם השתנה מאז השינוי, ולכן אי אפשר לבטל אותו.", details={"stream": stream_from_parsed(snap.parsed, opts)})
        else:
            fields = ours
        if not fields:
            if unconfirmed:  # only values the operator must confirm are left: say so, and mark the change for the explicit action
                conn.execute("UPDATE nvr_changes SET error = ? WHERE id = ? AND status IN ('applied', 'diverged')", (PARTIAL, orig["id"]))
                raise _partial_error(_REMAINING_HE, orig["id"], unconfirmed, unconfirmed, lost, etag=snap.etag)
            raise ApiError(409, "not_rollbackable", "אי אפשר לבטל את השינוי הזה.", details={"not_restored": lost} if lost else None)
        restore = {k: v[1] for k, v in fields.items()}
        document = _stream_document(adapter)(snap.element, {**restore, **_codec_hint(adapter, orig, restore)})
        if batch is None:
            batch_guard(conn, lock_key)
        if authorize is not None:
            authorize(conn)
        _clear_pending(conn, settings, rid, stream_ref)
        note = sysnote.note("nvr.rollback_remaining" if remaining else "nvr.rollback_rest" if resume is not None else "nvr.rollback", id=orig["id"])
        cid = _insert_pending(conn, principal, rid=rid, camera_id=camera_id, stream_ref=stream_ref, path=f"{opts.write_via}:{stream_ref}", before=snap.element,
                              after=document, fields=fields, etag_before=snap.etag, rollback_of=orig["id"], note=note, adopt=adopt)
    except ApiError as exc:
        raise _refuse(conn, principal, "nvr.rollback", camera_id or "*", exc, base, request_id) from None
    audit(conn, actor=principal, action="nvr.rollback", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
          details={"phase": "attempt", **base, "fields": fields, "change_id": cid, **({"resumes": resume["id"]} if resume is not None else {}),
                   **({"not_restorable": lost} if lost else {})})
    outcome, error = _device_write(conn, adapter, stream_ref, snap.etag, document, opts.write_via, restore)
    rec, status, verified = _record_outcome(conn, principal, cid=cid, action="nvr.rollback", camera_id=camera_id, role=str(base["role"]), base=base,
                                            fields=fields, outcome=outcome, error=error, request_id=request_id, rollback_of=orig["id"], adapter=adapter,
                                            before=snap.parsed, kept=lost)
    asked = fields
    rest = _undo_rest(status, error, fields, verified)
    if rest:
        # the codec went back but the device moved a range value again while switching (a bitrate above the published maximum): ONE
        # more write puts exactly that value back, now without a codec change - its own pending row, audit and outcome (CR-020), behind
        # the same batch lock / pending checks as any single write (review finding 4), never a repeat of the same request
        cid, rec, status, verified, outcome, error = _completing_write(conn, settings, principal, adapter=adapter, lock_key=lock_key, batch=batch,
                                                                       authorize=authorize, orig=orig, first_id=cid, between=verified, rest=rest,
                                                                       write_via=str(opts.write_via), base=base, request_id=request_id)
        fields = rest
    if status == "applied" and (rest or resume is not None):
        _complete_undo_rows(conn, principal, orig["id"], verified.parsed, by=cid, camera_id=camera_id, base=base, request_id=request_id)
    _raise_for(status, error, cid, verified, fields)
    ours, unconfirmed, lost = undo_remaining(original, verified.parsed)
    if ours or unconfirmed:  # never "undone" while a recorded value that can be written back is still missing
        audit(conn, actor=principal, action="nvr.rollback", decision="denied", resource_type="camera", resource_id=camera_id, reason="nvr_partially_restored",
              request_id=request_id, details={"phase": "answer", **base, "change_id": cid, **_partial_details(ours, unconfirmed)})
        raise _partial_error(_PARTIAL_HE, orig["id"], {**ours, **unconfirmed}, unconfirmed, lost, cid, etag=verified.etag)
    return {"change": rec, "stream": stream_from_parsed(verified.parsed, opts), "rollback_of": orig["id"], "written": True,
            "device_changed": device_changed(snap.parsed, verified.parsed, asked), "not_restored": lost, "reboot_required": bool(outcome.reboot_required)}


# re-review R2: both answers offer both actions, and say to check the values first
_PARTIAL_HE = ("השינוי בוטל חלקית: חלק מהערכים הקודמים עדיין לא הוחזרו. בדקו אותם קודם: \"החזרת הערכים הנותרים\" כותבת אותם, "
               "\"השארה כפי שהוא\" סוגרת את השינוי בלי לכתוב דבר.")
_REMAINING_HE = ("נותרו ערכים שהשתנו בזמן כתיבה שתוצאתה לא ברורה, וייתכן שמנהל אחר הגדיר אותם. בדקו אותם קודם: \"החזרת הערכים הנותרים\" "
                 "כותבת אותם, \"השארה כפי שהוא\" סוגרת את השינוי בלי לכתוב דבר.")
_SHOWN_HE = "הערכים השתנו מאז שהוצגו לאישור, ולכן לא נכתב דבר. בדקו אותם שוב."


def _partial_error(message: str, orig_id: str, rest: dict[str, list[Any]], unconfirmed: dict[str, list[Any]], lost: dict[str, list[Any]],
                   cid: str | None = None, etag: str | None = None) -> ApiError:
    """409 `nvr_partially_restored`: the change is not undone yet - `remaining` ({field: [shown, before]}) is what is still missing,
    `unconfirmed` the names among them that only the operator's explicit "restore the remaining values" writes back, `etag` the
    reading they were judged on (re-review R1: what a "restore the remaining values" built from this answer sends as `if_match`).
    Both actions are offered: restore (`restore_remaining`) and leave (`leave_as_is`, re-review R2)."""
    return ApiError(409, "nvr_partially_restored", message, details={"rollback_of": orig_id, "remaining": rest, "unconfirmed": sorted(unconfirmed),
                                                                    "actions": ["restore_remaining", "leave_as_is"],
                                                                    **({"not_restored": lost} if lost else {}), **({"change_id": cid} if cid else {}),
                                                                    **({"etag": etag} if etag else {})})


def _undo_row_at(conn: sqlite3.Connection, orig: sqlite3.Row, etag: str) -> sqlite3.Row | None:
    """Review finding 3: the newest undo row of `orig` that left the stream exactly as it reads now (its etag_after) - the undo
    is resumed from there instead of refusing `stale` forever. Re-review R10: equal content is not enough - no newer change of the
    same stream (any row that is not one of this change's own undo rows, whatever its status) may exist after that undo row; a
    stream that went 3072 -> 2048 -> 3072 through later changes reads alike but is someone else's now."""
    m = conn.execute("SELECT *, rowid AS row_no FROM nvr_changes WHERE rollback_of = ? AND kind = ? AND etag_after = ? AND status IN ('applied', 'diverged', 'no_effect')"
                     " ORDER BY created_at DESC, rowid DESC LIMIT 1", (orig["id"], KIND, etag)).fetchone()
    if m is None:
        return None
    newer = conn.execute("SELECT 1 FROM nvr_changes WHERE kind = ? AND recorder_id = ? AND stream_ref = ? AND (created_at > ? OR (created_at = ? AND rowid > ?))"
                         " AND (rollback_of IS NULL OR rollback_of != ?) LIMIT 1",
                         (KIND, orig["recorder_id"], orig["stream_ref"], m["created_at"], m["created_at"], m["row_no"], orig["id"])).fetchone()
    return None if newer is not None else m


def _codec_hint(adapter: Any, orig: sqlite3.Row, restore: dict[str, Any]) -> dict[str, Any]:
    """Review finding 6: the device's own codec token before the change (Provision-ISR `h265smart` vs `h265plus`), so an undo that puts
    the codec / smart codec back writes the same variant. Only for an adapter with its own document editor; never part of `fields`."""
    if not ("codec" in restore or "smart_codec" in restore) or getattr(adapter, "stream_document", None) is None:
        return {}
    raw = (_parse_before(orig["before_xml"], getattr(adapter, "parse_element", None)) or {}).get("codec_raw")
    return {"codec_raw": raw} if isinstance(raw, str) and raw else {}


def _completing_write(conn: sqlite3.Connection, settings: Settings, principal: Any, *, adapter: Any, lock_key: str, batch: tuple[str, int] | None,
                      authorize: Callable[[sqlite3.Connection], None] | None, orig: sqlite3.Row, first_id: str, between: Any, rest: dict[str, list[Any]],
                      write_via: str, base: dict[str, Any], request_id: str | None) -> tuple[str, dict[str, Any], str, Any, Any, ApiError | None]:
    """The second write of a two-write undo (`_undo_rest`): the batch lock, the permission and the pending check again (review finding 4),
    its own pending row, attempt audit (`completes`) and outcome. Returns (change id, row, status, verified, outcome, error)."""
    camera_id, stream_ref, rid = orig["camera_id"], orig["stream_ref"], orig["recorder_id"]
    back = {k: v[1] for k, v in rest.items()}
    try:
        document = _stream_document(adapter)(between.element, back)
        if batch is None:
            batch_guard(conn, lock_key)
        if authorize is not None:
            authorize(conn)
        _clear_pending(conn, settings, rid, stream_ref)
        cid = _insert_pending(conn, principal, rid=rid, camera_id=camera_id, stream_ref=stream_ref, path=f"{write_via}:{stream_ref}", before=between.element,
                              after=document, fields=rest, etag_before=between.etag, rollback_of=orig["id"], note=sysnote.note("nvr.rollback_rest", id=orig["id"]))
    except ApiError as exc:
        raise _refuse(conn, principal, "nvr.rollback", camera_id, exc, base, request_id) from None
    audit(conn, actor=principal, action="nvr.rollback", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
          details={"phase": "attempt", **base, "fields": rest, "change_id": cid, "completes": first_id})
    outcome, error = _device_write(conn, adapter, stream_ref, between.etag, document, write_via, back)
    rec, status, verified = _record_outcome(conn, principal, cid=cid, action="nvr.rollback", camera_id=camera_id, role=str(base["role"]), base=base,
                                            fields=rest, outcome=outcome, error=error, request_id=request_id, rollback_of=orig["id"], adapter=adapter,
                                            before=between.parsed)
    return cid, rec, status, verified, outcome, error


def _complete_undo_rows(conn: sqlite3.Connection, principal: Any, orig_id: str, parsed: dict[str, Any], *, by: str, camera_id: str, base: dict[str, Any],
                        request_id: str | None) -> None:
    """Review finding 7: after a completing (or resumed) write `by`, an earlier `diverged` undo row of the same change whose every value
    the stream shows now is complete - `applied`, with an audit row of its own (phase `complete`, `completed_by`)."""
    for r in conn.execute("SELECT id, fields_json FROM nvr_changes WHERE rollback_of = ? AND kind = ? AND status = 'diverged' AND id != ?",
                          (orig_id, KIND, by)).fetchall():
        own = {k: v for k, v in _loads_fields(r["fields_json"]).items() if _list_entry(v)}
        if own and not not_applied(parsed, own) and conn.execute(
                "UPDATE nvr_changes SET status = 'applied', error = NULL WHERE id = ? AND status = 'diverged'", (r["id"],)).rowcount:
            audit(conn, actor=principal, action="nvr.rollback", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
                  details={"phase": "complete", **base, "change_id": r["id"], "completed_by": by, "status": "applied"})


def leave_partial(conn: sqlite3.Connection, settings: Settings, principal: Any, orig: sqlite3.Row, *, request_id: str | None = None) -> dict[str, Any]:
    """Re-review R2, "השארה כפי שהוא": a partially restored change is closed as the stream holds it - status CLOSED, NO device write (so
    neither the write switch nor the batch lock is needed), one audit row naming the values left behind ({field: [shown, before]} from
    the newest reading Arx holds of the stream, and which of them were unconfirmed). The caller checked nvr.configure on the camera and
    `confirm`. Anything that is not partially restored now is refused 409 `not_partially_restored`."""
    camera_id, stream_ref, rid = orig["camera_id"], orig["stream_ref"], orig["recorder_id"]
    base = _details(rid, stream_ref, None, rollback_of=orig["id"])
    try:
        if orig["kind"] != KIND or not is_partial(conn, orig):
            raise ApiError(409, "not_partially_restored", _NOT_PARTIAL_HE, details={"status": orig["status"]})
        left, unconfirmed = _left_values(conn, settings, orig)
    except ApiError as exc:
        raise _refuse(conn, principal, "nvr.rollback", camera_id or "*", exc, base, request_id) from None
    note_text, note_json = _note_columns(_note_after(_row_note(conn, orig["id"]), "nvr.left_as_is"))
    if not conn.execute("UPDATE nvr_changes SET status = ?, error = NULL, note = COALESCE(?, note), note_i18n = CASE WHEN ? IS NULL THEN note_i18n ELSE ? END"
                        " WHERE id = ? AND error = ? AND status IN ('applied', 'diverged')",
                        (CLOSED, note_text, note_text, note_json, orig["id"], PARTIAL)).rowcount:
        raise _refuse(conn, principal, "nvr.rollback", camera_id or "*", ApiError(409, "not_partially_restored", _NOT_PARTIAL_HE), base, request_id)
    audit(conn, actor=principal, action="nvr.rollback", decision="allowed", resource_type="camera", resource_id=camera_id, request_id=request_id,
          details={"phase": "leave", **base, "change_id": orig["id"], "status": CLOSED, "left": left, "unconfirmed": sorted(unconfirmed), "written": False})
    return {"change": change_row(conn.execute("SELECT * FROM nvr_changes WHERE id = ?", (orig["id"],)).fetchone()), "left": left, "written": False}


_NOT_PARTIAL_HE = "השינוי אינו בוטל חלקית, ולכן אין מה להשאיר."


def _left_values(conn: sqlite3.Connection, settings: Settings, orig: sqlite3.Row) -> tuple[dict[str, list[Any]], dict[str, list[Any]]]:
    """The recorded before-values a partially restored change leaves behind, judged on the newest reading Arx holds of the stream (no
    device call): ({field: [shown, before]} of everything still missing, the unconfirmed ones). Unreadable: ({}, {})."""
    newest = _newest_reading(conn, orig["recorder_id"], orig["stream_ref"])
    try:
        parse = getattr(registry.adapter_for(conn, settings, orig["recorder_id"]), "parse_element", None)  # builds only, no device call
    except ApiError:
        parse = None
    parsed = _parse_before(newest["after_xml"], parse) if newest is not None else None
    if parsed is None:
        return {}, {}
    ours, unconfirmed, _lost = undo_remaining(_loads_fields(orig["fields_json"]), parsed)
    return {**ours, **unconfirmed}, unconfirmed


def _undo_rest(status: str, error: ApiError | None, fields: dict[str, list[Any]], verified: Any) -> dict[str, list[Any]]:
    """PROVISION-H265-PROFILES-2640: after an undo that switched the codec back, the range values the device did not take (it moved them
    again while switching) - {field: [shown now, the value to put back]}; empty when anything else is missing (a real divergence)."""
    if status != "diverged" or error is not None or verified is None or "codec" not in fields:
        return {}
    missing = not_applied(verified.parsed, fields)
    if not missing or not set(missing) <= set(_HELD_RANGE_FIELDS):
        return {}
    return {k: [field_value(verified.parsed, k), fields[k][1]] for k in missing}


def stream_options(conn: sqlite3.Connection, settings: Settings, camera_id: str, stream_ref: str, codec: str | None = None) -> dict[str, Any]:
    """API 3.3 `GET .../streams/{stream_ref}/options[?codec=]`: one stream's options (capability discovery, device reads only)."""
    cam = _camera_row(conn, camera_id)
    adapter = registry.adapter_for(conn, settings, cam["recorder_id"])
    with unlocked(conn):
        snap = adapter.read_stream(stream_ref)
        if snap.parsed.get("channel") != cam["channel"]:
            raise ApiError(404, "not_found", "הזרם אינו שייך למצלמה הזו.", details={"stream_ref": stream_ref})
        opts = adapter.stream_options(stream_ref, codec)
    writable, reason = _writability(opts)
    options = effective_options(cam["recorder_id"], stream_ref, opts.options, snap.parsed)  # H265PLUS-HIK-2640
    return {"camera_id": camera_id, "stream_ref": stream_ref, "codec": codec or snap.parsed.get("codec"), "options": options, "writable": writable, "not_writable_reason": reason}


# ------------------------------------------------------------------------------------------------ S2: the pending janitor

def _settle_one(conn: sqlite3.Connection, settings: Settings, r: sqlite3.Row) -> str | None:
    """Settle one pending change from a fresh device read: `applied` (the device shows the new values), `failed` with
    `error:"interrupted"` (it shows the old ones), `diverged` (anything else). Audited with no actor. Reads only; a device
    that cannot be read leaves the row pending for the next pass."""
    try:
        adapter = registry.adapter_for(conn, settings, r["recorder_id"])
    except ApiError:
        return None
    with unlocked(conn):
        try:
            snap: StreamSnapshot | None = adapter.read_stream(r["stream_ref"])
        except ApiError:
            snap = None
    if snap is None:
        return None
    fields = {k: v for k, v in _loads_fields(r["fields_json"]).items() if _list_entry(v)}
    verdict = classify(snap.parsed, fields) if fields else "diverged"
    # Security review (2026-10-04, finding 1): after an unknown outcome the device may also have been changed by someone
    # else (the NVR's own interface). `applied` only when our fields have their new values AND every other encoding field
    # still has its value from before our change; otherwise the change is not provably ours alone -> `diverged`.
    parse = getattr(adapter, "parse_element", None)
    foreign = verdict == "applied" and not _others_unchanged(r["before_xml"], snap.parsed, fields, parse)
    if foreign:
        verdict = "diverged"
    status, error = {"applied": ("applied", None), "no_effect": ("failed", "interrupted")}.get(verdict, ("diverged", "diverged"))
    # PROVISION-H265-PROFILES-2640 (safety review 2026-12-13, finding 2): a diverged settle records the other encoding fields that read
    # differently than right before the write, marked unconfirmed ("changed during an unclear write - not confirmed as ours"): shown in
    # the change log, never written back by the undo itself - only by the operator's explicit "restore the remaining values"
    unconfirmed = unconfirmed_changes(_parse_before(r["before_xml"], parse), snap.parsed, fields) if status == "diverged" else {}
    note_text, note_json = _note_columns(_note_after(_row_note(conn, r["id"]), "nvr.unclear_changed") if unconfirmed else None)
    if not conn.execute("UPDATE nvr_changes SET status = ?, error = ?, after_xml = CASE WHEN ? = 'failed' THEN after_xml ELSE ? END, etag_after = ?,"
                        " fields_json = COALESCE(?, fields_json), note = COALESCE(?, note), note_i18n = CASE WHEN ? IS NULL THEN note_i18n ELSE ? END"
                        " WHERE id = ? AND status = 'pending'",
                        (status, error, status, snap.element, snap.etag, json.dumps({**fields, **unconfirmed}) if unconfirmed else None, note_text, note_text,
                         note_json, r["id"])).rowcount:
        return None  # settled by someone else meanwhile
    if status != "failed":
        refresh_registry(conn, r["camera_id"], str(snap.parsed.get("role")), snap.element, adapter)
        _forget_options(adapter, str(r["stream_ref"]))
    left: dict[str, Any] = {}
    if r["rollback_of"] and status in ("applied", "diverged"):
        left = _partial_details(*_finish_undo(conn, r["rollback_of"], snap.parsed))
    if r["rollback_of"] and status == "applied":  # re-review R8: the janitor completes an earlier diverged undo row like the request does
        _complete_undo_rows(conn, None, r["rollback_of"], snap.parsed, by=r["id"], camera_id=r["camera_id"],
                            base={"recorder_id": r["recorder_id"], "stream_ref": r["stream_ref"], "rollback_of": r["rollback_of"]}, request_id=None)
    _recheck_partials(conn, r["recorder_id"], r["stream_ref"], snap.parsed)
    ok = status == "applied" and not left
    audit(conn, actor=None, action="nvr.rollback" if r["rollback_of"] else "nvr.stream.write", decision="allowed" if ok else "denied",
          resource_type="camera", resource_id=r["camera_id"], reason=None if ok else (error or PARTIAL),
          details={"phase": "settle", "recorder_id": r["recorder_id"], "stream_ref": r["stream_ref"], "change_id": r["id"], "status": status, "fields": fields,
                   **({"foreign_change": True} if foreign else {}), **left,
                   **({"unconfirmed_fields": {k: [v["from"], v["to"]] for k, v in unconfirmed.items()}} if unconfirmed else {})})
    return status


def _others_unchanged(before_xml: Any, now: dict[str, Any], fields: dict[str, Any], parse: Callable[[str], dict[str, Any]] | None = None) -> bool:
    """True when every encoding field our change did not touch reads now as it did before the change (`before_xml`, the
    element read right before the PUT). An unreadable or missing before document proves nothing: False."""
    before = _parse_before(before_xml, parse)
    if before is None:
        return False
    return all(_same(field_value(before, name), field_value(now, name)) for name in WRITE_FIELDS if name not in fields)


def settle_pending(db: Any, settings: Settings, older_than_s: float = PENDING_SETTLE_S) -> int:
    """Janitor (start-up and the housekeeping pass): every due pending stream change is settled from a device read."""
    n = 0
    with db.connection() as conn:
        try:
            rows = conn.execute("SELECT * FROM nvr_changes WHERE status = 'pending' AND kind = ? AND stream_ref IS NOT NULL ORDER BY created_at", (KIND,)).fetchall()
        except sqlite3.OperationalError:
            return 0
        for r in rows:
            if _settle_due(r, older_than_s) and _settle_one(conn, settings, r):
                n += 1
    return n
