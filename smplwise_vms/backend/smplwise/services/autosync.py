"""Automatic discovery (chapter 19/21): when the add-on has NVR credentials it discovers the channels by
itself at start-up and every few minutes (read-only ISAPI), and when go2rtc is configured it keeps the
product's `smplwise_*` live streams in place. Nobody has to press "sync" before the first camera appears;
the manual buttons remain for an immediate refresh. Results and the last error are visible in /health.

CR-024 (multi-NVR): discovery runs for EVERY recorder this process loaded (recorder_scope.ready_ids), each with its own
connection, its own state (`RECORDER_STATE`) and its own try - one recorder that is down or refuses the login never stops
another. `STATE` stays the first recorder's (the shape /health, the health report and the setup wizard read). Discovery
matches a channel to its row by `(recorder_id, source_ref)` (ADP section 3.2; Hikvision `source_ref` = the channel number),
so the same channel number, name or camera serial on two recorders never merges two rows. A camera whose keyed fingerprint
changed (another physical camera in the slot, ADP section 3.3) is disabled and audited `cameras.replaced`; re-enabling it in
the camera table accepts the new one."""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import secrets
import sqlite3
import time
from typing import Any

from ..audit import audit
from ..config import Settings
from ..db import Database, get_setting, has_column, new_id, now_iso, set_setting, unlocked
from ..errors import ApiError
from ..recorder_scope import PRIMARY, ready, ready_ids, settings_for
from . import default_names as dn
from . import go2rtc as g2
from . import nvr, stream_codecs
from ..test_reset import register_reset

log = logging.getLogger("smplwise.autosync")
DEFAULT_RECORDER = PRIMARY
INTERVAL_S = 600
FINGERPRINT_SALT_KEY = "cameras.fingerprint_salt"  # a project setting: travels with a backup, so a restore keeps the fingerprints

_EMPTY_STATE = {"cameras_last_ok": None, "cameras_last_error": None, "cameras_last_run": None, "streams_last_ok": None, "streams_last_error": None,
                "streams_last_run": None, "last_reason": None}
STATE: dict[str, Any] = dict(_EMPTY_STATE)
# CR-024: every recorder's discovery outcome (the first recorder's is also in STATE); never an address
RECORDER_STATE: dict[str, dict[str, Any]] = {}
# NMC-VIDEO-2632: the recorders whose streams the last complete stream sync could not build - recorder id -> {"code", "streams", "of",
# "at"} (the first error code of the run, how many streams failed or were skipped, of how many the recorder's enabled cameras need
# (FIX-2632-REVIEW), when). Read by the health summary and report (a warning);
# replaced by every complete run, so a recorder that works again leaves it. Codes and counts only, never an address.
STREAM_FAILURES: dict[str, dict[str, Any]] = {}
_STREAM_FAILURE_LOGGED: dict[str, str] = {}  # recorder -> the code its failure was last logged with (one warning per change)
# A refusal of ONE stream by a recorder that answered (the channel has no such stream, a document we cannot read, an API permission
# refusal): the recorder's other cameras are still tried. Anything else - unreachable, a refused login, busy, disabled, not configured -
# would fail the same way for every camera of that recorder, so its remaining cameras are skipped for this run (no timeout storm).
_SOFT_SOURCE_ERRORS = frozenset({"nvr_not_supported", "source_error", "source_invalid", "value_not_allowed", "validation", "not_found"})


def recorder_state(recorder_id: str) -> dict[str, Any]:
    if recorder_id == DEFAULT_RECORDER:
        return STATE
    return RECORDER_STATE.setdefault(recorder_id, {k: None for k in ("cameras_last_ok", "cameras_last_error", "cameras_last_run", "last_reason")})


def ensure_recorder(conn: sqlite3.Connection, name: str | None = None, model: str | None = None, firmware: str | None = None,
                    recorder_id: str = DEFAULT_RECORDER, lang: str = "he") -> None:
    """Create the recorder row (first discovery of `nvr-1`) or refresh its model / firmware / last-seen. A recorder added in
    Settings already has its row (with the installer's name); its name is never overwritten here. I18N-DEFAULT-NAMES-2490 (owner
    N53): the first recorder's default name is made in `lang`, the interface language of the person whose request creates the row
    (the background discovery passes none: Hebrew)."""
    label = name or (dn.name("recorder.primary", lang) if recorder_id == DEFAULT_RECORDER else recorder_id)
    conn.execute(
        """INSERT INTO recorders(id, name, model, firmware, last_seen_at, created_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET model = COALESCE(excluded.model, recorders.model), firmware = COALESCE(excluded.firmware, recorders.firmware), last_seen_at = excluded.last_seen_at""",
        (recorder_id, label, model, firmware, now_iso(), now_iso()),
    )


def _salt(conn: sqlite3.Connection) -> bytes:
    raw = get_setting(conn, FINGERPRINT_SALT_KEY)
    if not raw:
        raw = secrets.token_hex(16)
        set_setting(conn, FINGERPRINT_SALT_KEY, raw)
    return str(raw).encode("utf-8")


def fingerprint(conn: sqlite3.Connection, recorder_id: str, model: str | None, serial: str | None) -> str | None:
    """ADP section 3.3: HMAC-SHA256(installation salt, recorder_id | model | serial)[:16]; None without a serial (ONVIF channels
    and fakes often have none - then nothing is ever disabled). Honest limit: the salt lives in the database, so this keeps
    the serial out of the database and out of every answer, not away from someone who holds the whole database."""
    if not serial:
        return None
    msg = f"{recorder_id}|{(model or '').strip()}|{serial.strip()}".encode("utf-8")
    return hmac.new(_salt(conn), msg, hashlib.sha256).hexdigest()[:16]


def device_identity(conn: sqlite3.Connection, model: str | None, serial: str | None) -> str | None:
    """CR-024: the keyed identity of a RECORDER (not of a slot): HMAC-SHA256(installation salt, "recorder" | model | serial)[:16].
    None without a serial - an unknown identity is never treated as "the same device". Neither the serial nor an address is kept."""
    if not serial or not str(serial).strip():
        return None
    msg = f"recorder|{(model or '').strip()}|{str(serial).strip()}".encode("utf-8")
    return hmac.new(_salt(conn), msg, hashlib.sha256).hexdigest()[:16]


def store_identity(conn: sqlite3.Connection, recorder_id: str, fp: str | None) -> None:
    if not fp:
        return
    try:
        conn.execute("UPDATE recorders SET device_fingerprint = ? WHERE id = ?", (fp, recorder_id))
    except sqlite3.OperationalError:  # a database before 0055
        pass


def _store_capabilities(conn: sqlite3.Connection, settings: Settings, recorder_id: str) -> None:
    """The recorder row keeps the adapter's last declaration (CR-024 / NN1 P5: the per-recorder capability model)."""
    from dataclasses import asdict

    from .recorders.registry import constructor_for

    try:
        caps = asdict(constructor_for(settings)(recorder_id, settings).capabilities())
        caps["encoding_fields"] = sorted(caps.get("encoding_fields") or [])
        caps["features"] = sorted(caps.get("features") or [])
        conn.execute("UPDATE recorders SET capabilities_json = ?, vendor = ? WHERE id = ?", (json.dumps(caps, ensure_ascii=False, sort_keys=True), caps["vendor"], recorder_id))
    except (ApiError, sqlite3.OperationalError):
        pass  # a database before 0055 or a vendor without an adapter: the discovery itself still counts


def sync_cameras(settings: Settings, conn: sqlite3.Connection, actor: Any | None = None, request_id: str | None = None, reason: str = "manual",
                 recorder_id: str | None = None) -> dict[str, Any]:
    """Read-only discovery from ONE recorder (default `nvr-1`): channels, online flag and track ids. Existing aliases/order
    survive. `settings` is the process-wide settings; the recorder's own connection is taken from it."""
    rid = recorder_id or DEFAULT_RECORDER
    rs = settings_for(settings, rid)
    from .recorders import frigate_io, vendor_io

    is_frigate = frigate_io.handles(rs)
    cmap = frigate_io.channel_map(conn, rid) if is_frigate else {}
    with unlocked(conn):
        encodings: dict[int, dict[str, Any]] = {}
        enc_error: str | None = None
        if is_frigate:  # NN5 F1: Frigate discovery through its adapter (config summary; read-only)
            info, channels, encodings, enc_error = frigate_io.discover(rs, rid, cmap)
        elif vendor_io.handles(rs):  # CR-025: Provision-ISR discovery through its adapter (names, status, encodings)
            info, channels, encodings, enc_error = vendor_io.discover(rs, rid)
        else:
            info = nvr.device_info(rs)
            channels = nvr.discover_channels(rs)
            # CR-008 D7: the main / sub stream encodings (one more read-only GET); a failure never fails the discovery
            try:
                encodings = nvr.fetch_stream_encodings(rs)
            except ApiError as exc:
                enc_error = exc.code
            except Exception as exc:  # noqa: BLE001 - an unparsable document
                enc_error = type(exc).__name__
    ensure_recorder(conn, model=info.get("model") or None, firmware=info.get("firmware") or None, recorder_id=rid)
    store_identity(conn, rid, device_identity(conn, info.get("model"), info.get("serial")))  # CR-024: which physical recorder this is
    # owner decision 2026-12-12 (CR-024 section 7.4): the serial this read-only discovery already read is kept in the equipment register
    # (no audit, never logged); a camera's below, by its row id
    from .equipment_register import note_device_serial
    from .notify_sources import settled_status

    note_device_serial(conn, "recorder", rid, info.get("serial"))
    _store_capabilities(conn, rs, rid)
    has_source_ref = _has_column(conn, "cameras", "source_ref")
    now = now_iso()
    created = updated = replaced = 0
    for ch in channels:
        status = "online" if ch.online else "offline" if ch.online is False else "unknown"
        source_ref = getattr(ch, "source_ref", None) or str(ch.channel)  # Frigate: the camera's config key (ADP 3.2)
        if has_source_ref:
            existing = conn.execute("SELECT * FROM cameras WHERE recorder_id = ? AND source_ref = ?", (rid, source_ref)).fetchone()
            if existing is None:  # a row restored from an older backup (no source_ref yet): matched by its channel once
                existing = conn.execute("SELECT * FROM cameras WHERE recorder_id = ? AND channel = ? AND source_ref IS NULL", (rid, ch.channel)).fetchone()
        else:
            existing = conn.execute("SELECT * FROM cameras WHERE recorder_id = ? AND channel = ?", (rid, ch.channel)).fetchone()
        previous = stream_codecs.encoding_of(existing) if existing else None
        encoding = stream_codecs.build(ch, encodings.get(ch.channel), previous, error=enc_error, now=now)
        caps = json.dumps({**({"stream": ch.stream} if ch.stream else {}), **({"encoding": encoding} if encoding else {})}, ensure_ascii=False)
        fp = fingerprint(conn, rid, getattr(ch, "device_model", None), getattr(ch, "device_serial", None)) if has_source_ref else None
        if existing:
            status = settled_status(existing["id"], existing["status"], status)  # MAP-LIVE-STATE-2820: the minute check's word stands
            conn.execute(
                "UPDATE cameras SET name_source = ?, main_track = COALESCE(?, main_track), sub_track = COALESCE(?, sub_track), capabilities_json = ?, status = ?, last_seen_at = ?, updated_at = ? WHERE id = ?",
                (ch.name, ch.main_track, ch.sub_track, caps, status, now, now, existing["id"]),
            )
            if has_source_ref:
                old_fp = existing["device_fingerprint"]
                if fp and old_fp and fp != old_fp and existing["enabled"]:
                    # another physical camera in a known slot: disabled until the administrator re-enables it (ADP section 3.3)
                    conn.execute("UPDATE cameras SET enabled = 0 WHERE id = ?", (existing["id"],))
                    audit(conn, actor=None, action="cameras.replaced", decision="allowed", resource_type="camera", resource_id=existing["id"], request_id=request_id,
                          details={"recorder_id": rid, "channel": ch.channel, "disabled": True})
                    replaced += 1
                conn.execute("UPDATE cameras SET source_ref = COALESCE(source_ref, ?), device_fingerprint = COALESCE(?, device_fingerprint) WHERE id = ?",
                             (source_ref, fp, existing["id"]))
            note_device_serial(conn, "camera", existing["id"], getattr(ch, "device_serial", None))
            updated += 1
        else:
            cid = new_id()
            conn.execute(
                "INSERT INTO cameras(id, recorder_id, channel, name_source, sort_order, main_track, sub_track, capabilities_json, status, last_seen_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (cid, rid, ch.channel, ch.name, ch.channel, ch.main_track, ch.sub_track, caps, status, now, now, now),
            )
            if has_source_ref:
                conn.execute("UPDATE cameras SET source_ref = ?, device_fingerprint = ? WHERE id = ?", (source_ref, fp, cid))
            if getattr(ch, "frigate_enabled", True) is False:
                conn.execute("UPDATE cameras SET enabled = 0 WHERE id = ?", (cid,))  # disabled in Frigate: the row is kept, disabled, with the reason in its capabilities
            note_device_serial(conn, "camera", cid, getattr(ch, "device_serial", None))
            created += 1
    removed = 0
    if is_frigate and has_source_ref:  # a camera renamed / removed in Frigate's config: the old row stays (history) but is marked, never deleted
        keys = [getattr(c, "source_ref", "") for c in channels]
        for row in conn.execute("SELECT id, source_ref FROM cameras WHERE recorder_id = ?", (rid,)).fetchall():
            if row["source_ref"] not in keys:
                conn.execute("UPDATE cameras SET status = 'offline', enabled = 0, updated_at = ? WHERE id = ? AND (status != 'offline' OR enabled = 1)", (now, row["id"]))
                removed += 1
    # ONVIF-DISCOVER-2500 (owner Q58): the cameras this recorder reaches, by address, so a camera scan marks them "already through the
    # recorder" (memory only, never stored)
    from .camera_discovery import known as discovery_known

    discovery_known.note_channel_hosts(rid, [getattr(ch, "device_address", None) for ch in channels])
    if is_frigate:  # reviews / events stored before their camera existed (first poll raced the first import) get their camera now
        from .recorders import frigate_events

        frigate_events.backfill_cameras(conn, rid)
    audit(conn, actor=actor, action="cameras.sync", decision="allowed", resource_type="recorder", resource_id=rid, request_id=request_id,
          details={"channels": len(channels), "created": created, "updated": updated, "model": info.get("model"), "reason": reason,
                   **({"replaced": replaced} if replaced else {}), **({"removed_from_recorder": removed} if removed else {})})
    return {"channels": len(channels), "created": created, "updated": updated, "recorder_id": rid,
            "recorder": {"model": info.get("model"), "firmware": info.get("firmware")}}


def _has_column(conn: sqlite3.Connection, table: str, column: str) -> bool:
    return has_column(conn, table, column)  # CR-SCHEMA-PROBES-2440 (review 05:P2-10): the cached schema answer


def _removed_recorders(conn: sqlite3.Connection) -> list[str]:
    try:
        return [r["id"] for r in conn.execute("SELECT id FROM recorders WHERE removed_at IS NOT NULL").fetchall()]
    except sqlite3.OperationalError:
        return []


FRIGATE_DISCOVERY_BACKOFF_S = (0.0, 2.0, 6.0)  # delta review F-1: attempts per recorder and run, the wait before each
_PLAN_FAILED: dict[str, str] = {}  # FRIGATE-FORBIDDEN-2341: recorder -> the code its last failed plan was logged with (one line per change)


def _frigate_plan(rs: Settings, recorder_id: str, reason: str) -> dict[str, dict[str, str]] | None:
    """The recorder's restream plan, computed ONCE per run. None = Frigate could not be read (every attempt failed): the caller
    leaves that recorder's streams exactly as they are. A manual run tries once (a person waits); the background run backs off."""
    from .recorders import frigate_io

    delays = (0.0,) if reason == "manual" else FRIGATE_DISCOVERY_BACKOFF_S
    code = "?"
    for wait in delays:
        if wait:
            time.sleep(wait)
        try:
            plan = frigate_io.restream_plan(rs, recorder_id, fetch=True)
            _PLAN_FAILED.pop(recorder_id, None)
            return plan
        except ApiError as exc:
            code = exc.code
    if _PLAN_FAILED.get(recorder_id) != code:
        _PLAN_FAILED[recorder_id] = code
        log.info("frigate discovery for %s failed after %d attempt(s): %s - its live streams are left untouched", recorder_id, len(delays), code)
    else:
        log.debug("frigate discovery for %s still failing: %s", recorder_id, code)
    return None


def _soft_source_error(exc: ApiError) -> bool:
    """NMC-VIDEO-2632: True when a stream source error concerns that stream only (see _SOFT_SOURCE_ERRORS)."""
    if exc.code in _SOFT_SOURCE_ERRORS:
        return True
    details = exc.details if isinstance(exc.details, dict) else {}
    return exc.code == "source_forbidden" and details.get("device_code") == 4


def _note_stream_failures(failures: dict[str, dict[str, Any]], reason: str) -> bool:
    """NMC-VIDEO-2632: the outcome of a complete stream sync per recorder - kept for health, and logged once per change (the periodic run
    would otherwise say the same every 10 minutes). FIX-2632-REVIEW: True when the set of failing recorders or one's code changed since
    the run before (a new failure, another code, a recorder synced again) - the audit row of a run that changed nothing else is
    written only then (one channel a recorder never serves was an audit row every 10 minutes for good)."""
    STREAM_FAILURES.clear()
    STREAM_FAILURES.update(failures)
    changed = False
    for rid, f in sorted(failures.items()):
        if _STREAM_FAILURE_LOGGED.get(rid) != f["code"]:
            _STREAM_FAILURE_LOGGED[rid] = f["code"]
            changed = True
            log.warning("go2rtc stream sync (%s): recorder %s: %d of %d stream(s) not built (%s); the other recorders were synced", reason, rid,
                        f["streams"], f.get("of") or f["streams"], f["code"])
    for rid in [r for r in _STREAM_FAILURE_LOGGED if r not in failures]:
        _STREAM_FAILURE_LOGGED.pop(rid, None)
        changed = True
        log.info("go2rtc stream sync (%s): recorder %s synced again", reason, rid)
    return changed


def stream_failure_details(conn: sqlite3.Connection, failures: dict[str, dict[str, Any]] | None = None) -> list[dict[str, Any]]:
    """FIX-2632-REVIEW: the failing recorders of a stream sync as a caller shows them - `recorder_id`, `name` (as the administrator
    saved it; the id when it has none), `code`, `streams` not built `of` how many. No address."""
    from . import health_levels

    src = STREAM_FAILURES if failures is None else failures
    return [{"recorder_id": rid, "name": health_levels.recorder_name(conn, rid) or rid, "code": f.get("code"), "streams": int(f.get("streams") or 0),
             "of": int(f.get("of") or f.get("streams") or 0)} for rid, f in sorted(src.items())]


def ensure_streams(settings: Settings, conn: sqlite3.Connection, actor: Any | None = None, request_id: str | None = None, reason: str = "manual",
                   force: bool = False) -> dict[str, Any]:
    """Create/refresh the product's namespaced live streams in go2rtc for every enabled camera (idempotent). CR-024: each
    camera's source is built from its own recorder's connection; a camera whose recorder has no usable connection is skipped
    (counted), and the streams of a REMOVED recorder are deleted by their exact names (`smplwise_{recorder}_ch{n}_{profile}`)
    so its credentials do not stay in go2rtc. Nothing outside the `smplwise_` namespace is ever created, changed or deleted.

    NMC-VIDEO-2632: a recorder whose source cannot be built (or whose stream go2rtc refuses) never stops the run - it used to end at the
    first such error (NMC 12.12: one recorder's `nvr_not_supported` 60 times a day, so another recorder's 31 streams kept an old
    source). The failure is counted per recorder (`failed_recorders`, STREAM_FAILURES for health) and the run goes on; only go2rtc itself
    being unavailable (or its listing failing) is still the run's outcome.

    FIX-2632-REVIEW: `force` (the administrator's "write every stream again", never a background run) writes each recorder-channel
    stream whatever go2rtc lists and whatever the add-on recorded (Go2rtc.ensure_stream `force`); the result says `forced`."""
    client = g2.Go2rtc(settings)
    result: dict[str, Any] = {"created": 0, "updated": 0, "unchanged": 0, "skipped": 0, "removed": 0, "streams": []}
    failures: dict[str, dict[str, Any]] = {}  # NMC-VIDEO-2632: recorder -> {"code", "streams", "at"}
    given_up: set[str] = set()  # recorders whose source failed in a way every camera of them would (see _SOFT_SOURCE_ERRORS)

    totals: dict[str, int] = {}  # FIX-2632-REVIEW: recorder -> the streams its enabled cameras need in this run ("N of M")

    def failed(rid: str, code: str, n: int = 1) -> None:
        f = failures.setdefault(rid, {"code": code, "streams": 0, "of": 0, "at": now_iso()})
        f["streams"] += n
        result["skipped"] += n
    from ..recorder_scope import DISABLED

    disabled = set(DISABLED)  # CR-024: a disabled recorder's streams leave go2rtc (by exact name) and are not re-created
    cams = [c for c in conn.execute("SELECT * FROM cameras WHERE enabled = 1 ORDER BY recorder_id, channel").fetchall() if c["recorder_id"] not in disabled]
    removed_ids = sorted(set(_removed_recorders(conn)) | disabled)
    gone = [g2.stream_name(r["recorder_id"], r["channel"], p) for r in conn.execute(
        f"SELECT recorder_id, channel FROM cameras WHERE recorder_id IN ({','.join('?' * len(removed_ids))})", removed_ids).fetchall()
        for p in ("sub", "main")] if removed_ids else []
    # LOWS-BACKEND-2550 (V-06): a DISABLED camera is treated like a disabled recorder - its streams (with the recorder's credentials in
    # their source) leave go2rtc by exact name, unless an enabled camera row names the same stream
    keep = {(c["recorder_id"], c["channel"]) for c in cams}
    for r in conn.execute("SELECT recorder_id, channel FROM cameras WHERE enabled = 0 AND recorder_id IS NOT NULL AND channel IS NOT NULL").fetchall():
        if (r["recorder_id"], r["channel"]) in keep or r["recorder_id"] in removed_ids:
            continue
        for p in ("sub", "main"):
            try:
                gone.append(g2.stream_name(r["recorder_id"], r["channel"], p))
            except ValueError:
                continue
    from . import live_codec

    # LIVE-H265-2341: the H.264 variants a viewer had go2rtc transcode go with their camera's streams (exact names, our namespace)
    gone += [f"{n}{live_codec.TRANSCODE_SUFFIX}" for n in gone]
    from .recorders import vendor_io

    sources = vendor_io.LiveSources()  # CR-025: a Provision recorder's source path comes from the device
    from .recorders import frigate_io

    from .recorders import frigate_restream

    stale: list[str] = []  # TKFRIGLIVE: our streams of a Frigate camera that has no restream (any more): removed by exact name
    from . import camera_sources

    # CAMERA-STREAM-SOURCES-2410: a camera with its own RTSP address gets ITS streams (`smplwise_cam_<id>_<profile>`), never the recorder's;
    # a camera without a recorder is never built from a recorder connection
    cams = [camera_sources.with_source(conn, c) for c in cams]
    # CR-GO2RTC-ADAPTER-2436 (review 03 F03): ONE listing of go2rtc for the whole run (was one per stream plus one), fetched where
    # the first stream needed it and kept current by each write; the deletes and the foreign count below read the same copy
    shared = g2.takes_listing(client)
    takes_force = shared and g2.takes_force(client)
    held: dict[str, Any] = {}

    def listing() -> dict[str, Any]:
        if "error" in held:
            raise held["error"]  # the early read below failed: the same failure, where the run met it before (no second request)
        if "streams" not in held:
            held["streams"] = client.list_streams()
        return held["streams"]

    def ensure(name: str, src: str, check: Any = None) -> str:
        if not shared:
            return client.ensure_stream(name, src, check=check) if check is not None else client.ensure_stream(name, src)
        if force and takes_force:
            return client.ensure_stream(name, src, check=check, streams=listing(), force=True)
        return client.ensure_stream(name, src, check=check, streams=listing())

    with unlocked(conn):
        if shared:
            # COLOR-FOLLOWUP-2621: the run's one listing is read BEFORE the first source is built (it was read at the first write), so
            # the colour fix's codec guard sees go2rtc's producer codecs of this very listing (vendor_io.live_fix_codec); no extra request.
            # A failure is kept and raised where the listing is first needed, so the run fails where and how it did before.
            try:
                listing()
            except ApiError as exc:
                held["error"] = exc
        plans: dict[str, dict[str, dict[str, str]] | None] = {}  # F-1: one discovery per Frigate recorder and run
        for cam in cams:
            if camera_sources.manual_of(cam) is not None:
                for profile in ("sub", "main"):
                    try:
                        name, outcome = camera_sources.ensure_stream_outcome(settings, cam, profile)
                    except ApiError as exc:
                        log.info("manual camera source skipped: %s", exc.code)  # never the address; the source's health records it
                        result["skipped"] += 1
                        continue
                    result[outcome] += 1
                    result["streams"].append(name)
                continue
            rs = settings_for(settings, cam["recorder_id"])
            if frigate_io.handles(rs):
                # TKFRIGLIVE: a Frigate camera gets live video only through Frigate's own restream (read-only toward Frigate); without
                # one it stays a refreshing still and nothing is created
                if cam["recorder_id"] not in plans:
                    plans[cam["recorder_id"]] = _frigate_plan(rs, cam["recorder_id"], reason)
                plan = plans[cam["recorder_id"]]
                if plan is None:  # Frigate unreachable: an outage is not "no restream" - nothing is created and NOTHING is deleted
                    result["skipped"] += 2
                    continue
                for profile in ("sub", "main"):
                    name = g2.stream_name(cam["recorder_id"], cam["channel"], profile)
                    try:
                        found = frigate_io.restream_source(rs, cam["recorder_id"], cam["source_ref"] if "source_ref" in cam.keys() else None, profile, plan=plan)
                    except ApiError as exc:
                        log.info("frigate restream for %s skipped: %s", name, exc.code)
                        found = None
                    if found is None:
                        result["skipped"] += 1
                        stale.append(name)
                        continue
                    try:
                        outcome = ensure(name, found[1], check=frigate_restream.refuse_foreign(found[0]))
                    except ApiError as exc:
                        if not exc.code.startswith("frigate_restream"):
                            raise  # go2rtc itself failed: the run's outcome, as for every other recorder
                        log.info("frigate restream for %s refused: %s", name, exc.code)
                        result["skipped"] += 1
                        stale.append(name)
                        continue
                    result[outcome] += 1
                    result["streams"].append(name)
                continue
            rid = cam["recorder_id"]
            totals[rid] = totals.get(rid, 0) + 2
            if rid in given_up:
                failed(rid, failures[rid]["code"], 2)  # NMC-VIDEO-2632: its connection already failed in this run - not asked again
                continue
            for i, profile in enumerate(("sub", "main")):
                name = g2.stream_name(rid, cam["channel"], profile)
                try:
                    # COLOR-FLAG-2620: the registry codec picks the colour fix's filter (routers/media.py passes the same)
                    src = (sources.url(rs, rid, cam["channel"], profile, live_codec.registry_codecs(cam).get(profile)) if vendor_io.handles(rs)
                           else g2.hikvision_rtsp_url(rs, cam["channel"], profile))
                except ApiError as exc:
                    # NMC-VIDEO-2632: counted for this recorder; the run goes on (it used to end here for the first recorder)
                    if _soft_source_error(exc):
                        failed(rid, exc.code)
                        continue
                    given_up.add(rid)
                    failed(rid, exc.code, 2 - i)  # this stream and the camera's remaining one
                    break
                try:
                    outcome = ensure(name, src)
                except ApiError as exc:
                    if exc.code != "media_error" or not isinstance(exc.details, dict) or exc.details.get("stream") != name:
                        raise  # go2rtc itself is unavailable: the run's outcome, as before
                    failed(rid, exc.code)  # go2rtc refused this one stream's source
                    continue
                result[outcome] += 1
                result["streams"].append(name)
        listed = listing()
        for name in [*gone, *stale]:
            if name in listed and name.startswith(g2.STREAM_PREFIX):
                client.delete_stream(name)
                result["removed"] += 1
        foreign = [n for n in listed if not n.startswith(g2.STREAM_PREFIX)]
    result["foreign_streams_untouched"] = len(foreign)
    for rid, f in failures.items():
        f["of"] = totals.get(rid, f["streams"])
    result["failed_recorders"] = {rid: f["code"] for rid, f in sorted(failures.items())}
    # FIX-2632-REVIEW: what a caller shows of them (the manual sync's message): name, code, N of M
    result["failed_recorder_details"] = stream_failure_details(conn, failures)
    if force:
        result["forced"] = bool(takes_force)
    failures_changed = _note_stream_failures(failures, reason)
    if result["created"] or result["updated"] or result["removed"] or failures_changed or reason == "manual":
        audit(conn, actor=actor, action="media.streams.sync", decision="allowed", resource_type="installation", resource_id="*", request_id=request_id,
              details={**{k: v for k, v in result.items() if k != "streams"}, "reason": reason})
    return result


def _discover_one(db: Database, settings: Settings, rid: str, reason: str) -> bool:
    st = recorder_state(rid)
    st["last_reason"] = reason
    st["cameras_last_run"] = now_iso()
    try:
        with db.connection() as conn:
            r = sync_cameras(settings, conn, actor=None, reason=reason, recorder_id=rid)
        st["cameras_last_ok"] = now_iso()
        st["cameras_last_error"] = None
        log.info("auto discovery (%s, %s): %d channels, %d new", reason, rid, r["channels"], r["created"])
        return True
    except ApiError as exc:
        repeat = st.get("cameras_last_error") == exc.code and reason == "periodic"
        st["cameras_last_error"] = exc.code
        # FRIGATE-FORBIDDEN-2341: the same failure of the periodic run is logged once (it was every 10 minutes for days); a new code,
        # a start, an enable or a manual run is always logged
        (log.debug if repeat else log.warning)("auto discovery (%s, %s) failed: %s %s", reason, rid, exc.code, exc.details)
    except Exception as exc:  # never die; one recorder never stops another
        st["cameras_last_error"] = type(exc).__name__
        log.exception("auto discovery (%s, %s) crashed", reason, rid)
    return False


def run_once(db: Database, settings: Settings, reason: str = "startup") -> None:
    """Background discovery of every recorder: never raises; the outcome is kept in STATE / RECORDER_STATE for /health."""
    STATE["last_reason"] = reason
    STATE["cameras_last_run"] = now_iso()
    rids = ready_ids(settings)
    if not ready(settings):
        STATE["cameras_last_error"] = "nvr_not_configured"
    if not rids:
        return
    ok = [rid for rid in rids if _discover_one(db, settings, rid, reason)]
    if not ok:
        return
    STATE["streams_last_run"] = now_iso()  # the stream sync's own attempt time (the setup wizard dates a failure by it)
    if not settings.go2rtc_url:
        STATE["streams_last_error"] = "media_not_configured"
        return
    try:
        with db.connection() as conn:
            r = ensure_streams(settings, conn, actor=None, reason=reason)
        STATE["streams_last_ok"] = now_iso()
        STATE["streams_last_error"] = None
        if r["created"] or r["updated"] or r["removed"]:
            log.info("go2rtc streams (%s): %d created, %d updated, %d removed, %d foreign untouched", reason, r["created"], r["updated"], r["removed"],
                     r["foreign_streams_untouched"])
    except ApiError as exc:
        STATE["streams_last_error"] = exc.code
        log.warning("go2rtc stream sync (%s) failed: %s", reason, exc.code)
    except Exception as exc:
        STATE["streams_last_error"] = type(exc).__name__
        log.exception("go2rtc stream sync (%s) crashed", reason)


class Periodic:
    def __init__(self) -> None:
        self.last = 0.0

    def due(self) -> bool:
        return time.time() - self.last >= INTERVAL_S

    def mark(self) -> None:
        self.last = time.time()


PERIODIC = Periodic()


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    RECORDER_STATE.clear()
    STATE.clear()
    STATE.update(dict(_EMPTY_STATE))
    _PLAN_FAILED.clear()
    STREAM_FAILURES.clear()
    _STREAM_FAILURE_LOGGED.clear()


register_reset(__name__, ("RECORDER_STATE", "STATE", "_PLAN_FAILED", "STREAM_FAILURES", "_STREAM_FAILURE_LOGGED"), _reset_for_tests)  # CR-SINGLETON-RESETS-2460: module-level tables (tests/test_singletons_registered.py)
