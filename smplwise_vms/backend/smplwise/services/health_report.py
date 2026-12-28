"""Health report (T033): one check per subsystem with its own status, so the operator sees which part is fine,
which is not configured and which is failing — never one green light for everything. Device probes are
cached for a short while so the settings page cannot hammer the NVR."""
from __future__ import annotations

import datetime as dt
import os
import shutil
import sqlite3
import time
from pathlib import Path
from typing import Any, Callable

from .. import __version__
from . import media_reach
from ..capabilities import NVR_WITHOUT_GO2RTC, UNSUPPORTED_ACTIONS, UNSUPPORTED_MESSAGES, go2rtc_url, installation_block
from ..capabilities import resolve as resolve_capabilities
from ..config import Settings
from ..db import get_setting, now_iso, permission_revision, recent_storage_refusal_age
from ..errors import reason_of
from ..i18n import Lit, cat, join, t
from . import health_report_text  # noqa: F401 - registers the `health.*` texts (I18N-BACKEND-2490)
from . import autosync, events_derive, events_ingest, ha_bridge, ha_client, ha_sync, media_store, thumbnails
from . import backup as backup_svc
from . import restore_files
from . import health_levels
from . import public_origin
from .timeutil import site_zone
from .ttl_cache import TtlCache
from ..mode import installation_mode, is_ha_only
from ..test_reset import register_reset

PROBE_TTL_S = 20
HA_GRACE_S = 60  # NVR-less mode: a Home Assistant disconnection longer than this is an error
STORAGE_WARN_FREE = 2 * 1024**3  # less than this is a warning, while there is still time
STORAGE_ERROR_FREE = 512 * 1024**2  # less free space than this on /data is an error (the report's storage check and the top-bar summary)
STARTED = time.time()
# CR-HEALTH-POLLERS (03:F21, F14): the shared TTL cache; one probe per key at a time, so two report builds probe once
_probe_cache: TtlCache[str, dict[str, Any]] = TtlCache(PROBE_TTL_S)


def _check(id: str, label: str, status: str, detail: str, **meta: Any) -> dict[str, Any]:
    return {"id": id, "label": label, "status": status, "detail": detail, "meta": meta}


def _dir_size(p: Path) -> int:
    total = 0
    if not p.exists():
        return 0
    for root, _dirs, files in os.walk(p):
        for f in files:
            try:
                total += os.path.getsize(os.path.join(root, f))
            except OSError:
                pass
    return total


def _fmt_bytes(n: int) -> str:
    if n >= 1024**3:
        return f"{n / 1024**3:.1f} GB"
    if n >= 1024**2:
        return f"{n / 1024**2:.0f} MB"
    return f"{n / 1024:.0f} KB"


def _age_s(iso: str | None) -> float | None:
    if not iso:
        return None
    import datetime as dt

    try:
        t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        return None
    return (dt.datetime.now(dt.timezone.utc) - t).total_seconds()


def _cached(key: str, fn) -> dict[str, Any]:
    return _probe_cache.load(key, fn, ttl=PROBE_TTL_S)


def invalidate() -> None:
    _probe_cache.clear()


def cached_status(key: str) -> str | None:
    """The status of the last probe of `key` ("nvr" | "go2rtc") at any age, None before the first one. Never probes."""
    hit = _probe_cache.peek(key)
    return hit[1].get("status") if hit else None


def _recent_reading(recorder_id: str) -> dict[str, Any] | None:
    """CR-HEALTH-POLLERS (03:F14): the recorder-health poller's reading of this recorder when it is online and younger than the
    probe TTL - the same device call the probe would repeat. Anything else (no reading, old, unreachable) returns None and the
    probe runs as before."""
    from . import recorder_health

    hit = recorder_health.recent_online(recorder_id, PROBE_TTL_S)
    if hit is None:
        return None
    return {"status": "ok", "detail": _connected(hit["model"], hit["firmware"]), "configured": True, "model": hit["model"],
            "firmware": hit["firmware"], "ms": hit["latency_ms"]}


def _connected(model: Any, firmware: Any) -> Any:
    return t("health.nvr.connected", model=model or t("health.model_unknown"), firmware=firmware or "?")


def _probe_nvr(settings: Settings) -> dict[str, Any]:
    from . import nvr

    if not (settings.nvr_host and settings.nvr_user):
        return {"status": "warn", "detail": t("health.nvr.not_configured"), "configured": False}
    recent = _recent_reading(getattr(settings, "nvr_recorder_id", None) or "nvr-1")
    if recent is not None:
        return recent
    t0 = time.time()
    from .recorders import vendor_io

    if vendor_io.handles(settings) or (settings.nvr_vendor or "") == "frigate":  # CR-025: a Provision-ISR / NN5: Frigate recorder answers through its adapter
        if (settings.nvr_vendor or "") == "frigate":
            from .recorders.frigate import FrigateAdapter

            h = FrigateAdapter(getattr(settings, "nvr_recorder_id", None) or "nvr-1", settings).health()
        else:
            h = vendor_io.adapter(settings, getattr(settings, "nvr_recorder_id", None) or "nvr-1").health()
        if not h.online:
            reason = getattr(h, "reason", None)  # HEALTH-WARN-2620: the command and the exception class (log-safe), when known
            return {"status": "error", "detail": t("health.nvr.no_answer", error=reason or h.error), "configured": True, "error": h.error,
                    **({"reason": reason} if reason else {})}
        return {"status": "ok", "detail": _connected(h.model, h.firmware), "configured": True, "model": h.model, "firmware": h.firmware,
                "ms": int((time.time() - t0) * 1000)}
    try:
        info = nvr.device_info(settings)
    except Exception as exc:  # noqa: BLE001 - the report must never fail because a device is down
        return {"status": "error", "detail": t("health.nvr.no_answer", error=reason_of(exc)), "configured": True, "error": reason_of(exc)}
    return {"status": "ok", "detail": _connected(info.get("model"), info.get("firmware")), "configured": True, "model": info.get("model"), "firmware": info.get("firmware"), "ms": int((time.time() - t0) * 1000)}


def _probe_go2rtc(settings: Settings) -> dict[str, Any]:
    from .go2rtc import STREAM_PREFIX, Go2rtc

    if not settings.go2rtc_url:
        return {"status": "warn", "detail": t("health.go2rtc.no_url"), "configured": False}
    try:
        g = Go2rtc(settings)
        info = g.info()
        streams = g.list_streams()
    except Exception as exc:  # noqa: BLE001
        return {"status": "error", "detail": t("health.go2rtc.unavailable", error=reason_of(exc)), "configured": True, "error": reason_of(exc)}
    ours = [s for s in streams if s.startswith(STREAM_PREFIX)]
    online = sum(1 for s in ours if streams[s].online)
    idle = sum(1 for s in ours if streams[s].state == "idle")  # GO2RTC-STREAM-SYNC-2436: ready, connected when someone watches
    return {"status": "ok", "detail": t("health.go2rtc.ok", version=info.get("version", "?"), ours=len(ours), online=online, idle=idle, foreign=len(streams) - len(ours)), "configured": True, "version": info.get("version"), "streams": len(ours), "online": online, "idle": idle, "foreign": len(streams) - len(ours)}


def _unasked() -> dict[str, Any]:
    """HANDOVER-FIX-2641: a device this report did not ask is not known - never a warning."""
    return {"status": "unknown", "detail": t("health.not_checked")}


VIDEO_REASON = {"h265": "H.265", "mjpeg": "MJPEG", "b_frames": "B-frames", "svc": "SVC"}


def _video_check(settings: Settings, conn: sqlite3.Connection) -> dict[str, Any]:
    """CR-008 D7: which main / sub streams play over WebRTC (from the last discovery). A warning only when it matters:
    the remote channel is on and remote viewers get the main stream first; otherwise the same facts, status ok."""
    from . import stream_codecs

    s = stream_codecs.summary(conn, with_names=True)
    blocked = s["main_not_webrtc"]
    if not s["checked"]:
        return _check("video_webrtc", t("health.video.label"), "ok", t("health.video.unread"), **s)
    m, sub = s["main"], s["sub"]
    detail: Any = t("health.video.counts", m_ok=m["ok"], m_no=m["no"], m_unknown=m["unknown"], s_ok=sub["ok"], s_no=sub["no"], s_unknown=sub["unknown"])
    if blocked:
        names = ", ".join(f"{b['name']} ({VIDEO_REASON.get(str(b['reason']), b['reason'])})" for b in blocked[:6])
        detail = cat(detail, t("health.video.blocked", list=names, more=t("health.video.more", n=len(blocked) - 6) if len(blocked) > 6 else ""))
    remote_main = bool(settings.remote_access) and (get_setting(conn, "remote.default_profile", "main") or "main") == "main"
    status = "warn" if blocked and remote_main else "ok"
    return _check("video_webrtc", t("health.video.label"), status, detail, remote_main_first=remote_main, **s)


# CR-BE-COMPLEXITY-2450 (code review 03:F22): build() was one 160-line function (cyclomatic complexity 104). It is now the list of
# check families below, called in the same order with the same reads; each helper returns the checks it adds (none, one or more).
# tests/test_health_report_char_2450.py pins the output recorded before the split.


def _db_check(settings: Settings, conn: sqlite3.Connection) -> dict[str, Any]:
    try:
        integrity = conn.execute("PRAGMA quick_check").fetchone()[0]
        journal = conn.execute("PRAGMA journal_mode").fetchone()[0]
        db_bytes = settings.db_path.stat().st_size if settings.db_path.exists() else 0
        detail = t("health.db.detail", integrity=t("health.db.ok") if integrity == "ok" else integrity, journal=journal.upper(), size=_fmt_bytes(db_bytes),
                   schema=backup_svc.schema_version(conn), revision=permission_revision(conn))
        return _check("db", t("health.db.label"), "ok" if integrity == "ok" else "error", detail, integrity=integrity, journal=journal, bytes=db_bytes, schema=backup_svc.schema_version(conn))
    except sqlite3.Error as exc:
        return _check("db", t("health.db.label"), "error", t("health.db.error", error=type(exc).__name__))


def _storage_check(settings: Settings) -> dict[str, Any]:
    try:
        du = shutil.disk_usage(settings.data_dir)
        sizes = {"plans": _dir_size(settings.plans_dir), "thumbs": _dir_size(settings.data_dir / "thumbs"), "backups": _dir_size(settings.data_dir / "backups"), "exports": _dir_size(settings.data_dir / "exports"), "imported": _dir_size(settings.data_dir / "imported")}
        free_ratio = du.free / du.total if du.total else 1
        st = "error" if du.free < STORAGE_ERROR_FREE else "warn" if (du.free < STORAGE_WARN_FREE or free_ratio < 0.10) else "ok"
        refused = recent_storage_refusal_age()  # T068-EDGE-2450: a write was refused for lack of space although `free` looks fine (quota)
        if refused is not None:
            st = "error"
        detail = t("health.storage.detail", free=_fmt_bytes(du.free), total=_fmt_bytes(du.total), plans=_fmt_bytes(sizes["plans"]), thumbs=_fmt_bytes(sizes["thumbs"]),
                   backups=_fmt_bytes(sizes["backups"]), exports=_fmt_bytes(sizes["exports"]), imported=_fmt_bytes(sizes["imported"]))
        if refused is not None:
            detail = join(" · ", [detail, t("health.storage.refused")])
        return _check("storage", t("health.storage.label"), st, detail, free=du.free, total=du.total, **sizes)
    except OSError as exc:
        return _check("storage", t("health.storage.label"), "error", t("health.storage.unreadable", error=type(exc).__name__))


def _device_states(settings: Settings, caps: Any, ha_only: bool, probe: bool) -> tuple[dict[str, Any], dict[str, Any]]:
    """The NVR and go2rtc states (probed and cached, or a fixed answer when not probed / not part of this installation)."""
    if ha_only:
        # NVR-less mode (mode.py): the NVR is not part of this installation - a neutral "off", never a warning; go2rtc is
        # optional (WisKey station video) and is probed only when it is configured
        nvr = {"status": "off", "detail": t("health.nvr.ha_only"), "configured": False, "mode": "ha_only"}  # its Hebrew starts with mode.NVR_LESS_LABEL
        go = _cached("go2rtc", lambda: _probe_go2rtc(settings)) if (probe and settings.go2rtc_url) else (
            {"status": "off", "detail": t("health.go2rtc.optional_off"), "configured": False} if not settings.go2rtc_url else _unasked())
    elif probe:
        nvr = _cached("nvr", lambda: _probe_nvr(settings))
        go = _cached("go2rtc", lambda: _probe_go2rtc(settings))
        if caps.unsupported_reason == NVR_WITHOUT_GO2RTC and settings.nvr_user:
            # NN1, owner decision 2026-10-03: a connected NVR without go2rtc is not a supported installation - an error that
            # says why (a fresh install whose NVR is not connected yet keeps the "not configured" warning above)
            go = {"status": "error", "detail": t("health.go2rtc.unsupported", message=UNSUPPORTED_MESSAGES[NVR_WITHOUT_GO2RTC], action=UNSUPPORTED_ACTIONS[NVR_WITHOUT_GO2RTC]),
                  "configured": False, "required": True}
    else:
        # HANDOVER-FIX-2641: what is not set up is a finding nobody has to ask a device about; the rest was simply not asked
        nvr = _unasked() if settings.nvr_host and settings.nvr_user else {"status": "warn", "detail": t("health.nvr.not_configured"), "configured": False}
        go = _unasked() if settings.go2rtc_url else {"status": "warn", "detail": t("health.go2rtc.no_url"), "configured": False}
    return nvr, go


LAST_KNOWN_MAX_S = 1800.0  # three stream syncs (autosync.INTERVAL_S): every one of them contacts the recorder and the video service


def _recent(at: float | None) -> bool:
    return at is not None and -5.0 <= time.time() - at <= LAST_KNOWN_MAX_S


def _last_known(settings: Settings, conn: sqlite3.Connection) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """RECORDER-DOWN-2641: the first recorder's and the video service's state as last known, for a report that must not probe (the
    module page reads it at every look): the last probe, or what the health pollers saw since - the recorder poller's fresh check, the
    video service's last contact. None: nothing is known, or only from longer than LAST_KNOWN_MAX_S ago - "connected" without a check
    behind it is no state. Never a network call."""
    from . import recorder_health

    rid = _primary(settings)
    nvr, go = (hit[1] if (hit := _probe_cache.peek(key)) and _recent(hit[0]) else None for key in ("nvr", "go2rtc"))
    if settings.nvr_host and settings.nvr_user:
        seen = recorder_health.last_check(conn, rid)
        if seen is not None and seen["reachable"]:
            nvr = {"status": "ok", "detail": _connected(seen["model"], seen["firmware"]), "configured": True, "model": seen["model"], "firmware": seen["firmware"]}
        elif seen is not None:
            nvr = {"status": "error", "detail": t("health.nvr.no_answer", error=seen["error"] or "?"), "configured": True, "error": seen["error"]}
    if go2rtc_url(settings):
        state = media_reach.REACH.view(settings)["state"]
        if state == media_reach.REACHABLE and _recent(media_reach.REACH.last_ok_at):
            go = go if go is not None and go.get("status") != "error" else {"status": "ok", "detail": t("health.go2rtc.reachable"), "configured": True}
        elif state == media_reach.UNREACHABLE:
            go = {"status": "error", "detail": t("health.go2rtc.unavailable", error=media_reach.REACH.last_error or "?"), "configured": True}
    return nvr, go


def _device_checks(settings: Settings, conn: sqlite3.Connection, caps: Any, ha_only: bool, probe: bool) -> list[dict[str, Any]]:
    nvr, go = _device_states(settings, caps, ha_only, probe)
    from .recorders import vendor_io

    if not probe and not ha_only:
        known_nvr, known_go = _last_known(settings, conn)
        # nothing known: the check says so (`unchecked`) and nobody judges a module by it (services/module_health.modules_view)
        nvr = known_nvr or {**nvr, "unchecked": True}
        go = known_go or {**go, "unchecked": True}
    rid = _primary(settings)
    name = health_levels.recorder_name(conn, rid) or "NVR"  # never discovered: no name is saved yet
    if nvr.get("status") == "error" and nvr.get("configured") and not ha_only:
        # HEALTH-WARN-2620 / RECORDER-DOWN-2641: the recorder's API does not answer - by the one verdict, a warning or an error
        from .recorder_health import silence_text

        prob = health_levels.recorder_problem(settings, conn, rid)
        why = nvr.get("reason") or nvr.get("error")  # without a code the probe's own words are all there is
        nvr = {**nvr, "detail": silence_text("health.nvr", prob, name=name, error=why) if why else nvr["detail"], "video": prob["video"],
               "recorder_id": rid, "recorder_name": name}
        if not prob["blocking"]:
            nvr = {**nvr, "status": "warn", "degraded": True}

    nvr_label = "NVR (Provision-ISR)" if vendor_io.handles(settings) else "NVR (Hikvision ISAPI)"
    from ..recorder_scope import ready_ids

    if len(ready_ids(settings)) > 1:  # RECORDER-DOWN-2641: several recorders - this check is the first one's, by its name
        nvr_label = f"{nvr_label} · {name}"
    checks = [_check("nvr", nvr_label, nvr["status"], nvr["detail"], **{k: v for k, v in nvr.items() if k not in ("status", "detail")})]
    if not ha_only:
        checks.extend(_check(f"recorder_api_{r['id']}", t("health.recorder_api.label", name=r["name"]), "error" if r["problem"]["blocking"] else "warn",
                             r["detail"], recorder_id=r["id"], recorder_name=r["name"], error=r["problem"]["error"], video=r["problem"]["video"])
                      for r in _silent_recorders(settings, conn, "health.nvr"))
    checks.extend(_recorder_time_checks(settings, conn))
    checks.append(_check("go2rtc", t("health.go2rtc.label"), go["status"], go["detail"], **{k: v for k, v in go.items() if k not in ("status", "detail")}))
    return checks


def _silent_recorders(settings: Settings, conn: sqlite3.Connection, prefix: str) -> list[dict[str, Any]]:
    """RECORDER-DOWN-2641: the recorders BESIDE the first one whose silence counts (recorder_health.outage), each with the one verdict
    and its text of the family `prefix` (the first recorder has its own items). Cached state only."""
    from ..recorder_scope import ready_ids
    from . import recorder_health

    out = []
    for rid in ready_ids(settings):
        if rid != _primary(settings) and recorder_health.counts(conn, rid, settings):
            prob = health_levels.recorder_problem(settings, conn, rid)
            name = health_levels.recorder_name(conn, rid) or rid
            out.append({"id": rid, "name": name, "problem": prob, "detail": recorder_health.silence_text(prefix, prob, name=name, error=prob["error"] or "?")})
    return out


def _conn_word(connected: Any) -> Any:
    return t("health.connected") if connected else t("health.disconnected")


def _ha_sync_check(settings: Settings) -> dict[str, Any]:
    hs = ha_sync.STATE.as_dict()
    if not ha_client.configured(settings):
        return _check("ha_sync", t("health.ha.label"), "error" if is_ha_only(settings) else "warn", t("health.ha.not_configured"), configured=False)
    else:
        age = _age_s(hs.get("last_event_at") or hs.get("last_snapshot_at"))
        st = "ok" if hs.get("connected") else ("warn" if hs.get("last_snapshot_at") else "error")
        if is_ha_only(settings) and not hs.get("connected") and ha_sync.STATE.down_for() > HA_GRACE_S:
            st = "error"  # NVR-less mode: Home Assistant is the product
        pending = bool(hs.get("connected")) and ha_sync.STATE.snapshot_pending  # FIX-CORE3-2571 (CD3-11)
        if pending:
            st = "warn"
        detail = t("health.ha.detail", state=_conn_word(hs.get("connected")), entities=hs.get("entities", 0), version=hs.get("ha_version") or "?",
                   age=t("health.s_ago", n=int(age)) if age is not None else "—", error=" · " + str(hs.get("last_error")) if hs.get("last_error") else "")
        if pending:
            detail += " · " + t("health.ha.snapshot_pending")
        return _check("ha_sync", t("health.ha.label"), st, detail, **hs, **_feed_meta())


def _feed_meta() -> dict[str, Any]:
    """FIX-CORE-DATA-2570 (additive): the rule-notification delivery counters (CD-04) and the state feed / reconcile counters, under
    the HA sync check's `meta` (`delivery`, `state_feed`). The report never fails because of them."""
    from . import ha_state_worker

    try:
        return {"delivery": ha_state_worker.delivery_view(), "state_feed": ha_sync.feed_view()}
    except Exception:  # noqa: BLE001
        return {}


def _bridge_check(conn: sqlite3.Connection) -> dict[str, Any]:
    paired = ha_bridge.is_paired_secret(conn) and bool(get_setting(conn, "bridge.paired_at"))
    users = conn.execute("SELECT COUNT(*) FROM ha_users").fetchone()[0] if "ha_users" in {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")} else 0
    dir_age = _age_s(get_setting(conn, "bridge.directory_at") or None)
    bridge_v = get_setting(conn, "bridge.integration_version")
    bridge_old = paired and bool(bridge_v) and media_store.version_tuple(bridge_v) < media_store.version_tuple(ha_bridge.BRIDGE_EQUIPMENT_REQUIRED)
    detail = t("health.bridge.detail", paired=t("health.bridge.paired") if paired else t("health.bridge.not_paired"), version=get_setting(conn, "bridge.integration_version") or "?",
               outdated=t("health.bridge.outdated", required=ha_bridge.BRIDGE_EQUIPMENT_REQUIRED) if bridge_old else "", users=users,
               age=t("health.min_ago", n=int(dir_age // 60)) if dir_age is not None else t("health.bridge.not_yet"))
    return _check("bridge", t("health.bridge.label"), "ok" if paired and not bridge_old and (dir_age is None or dir_age < 15 * 60) else ("warn" if paired else "warn"), detail, paired=paired, integration_version=get_setting(conn, "bridge.integration_version"), bridge_required=ha_bridge.BRIDGE_EQUIPMENT_REQUIRED, bridge_outdated=bridge_old, directory_users=users, directory_age_s=dir_age)


def _event_checks(settings: Settings, conn: sqlite3.Connection, ha_only: bool) -> list[dict[str, Any]]:
    checks: list[dict[str, Any]] = []
    ing = events_ingest.STATE.as_dict()
    if ha_only:
        pass  # NVR-less mode: no alert stream, no derived events, no discovery, thumbnails or exports (see the nvr check)
    elif not (settings.nvr_host and settings.nvr_user):
        checks.append(_check("events_ingest", t("health.ingest.label_short"), "warn", t("health.ingest.not_configured"), configured=False))
    else:
        checks.append(_ingest_check(settings, conn, ing))
    dv = dict(events_derive.STATE)
    dage = _age_s(dv.get("last_ok"))
    if not ha_only:
        state = (t("health.derive.error", error=str(dv["last_error"])) if dv.get("last_error")
                 else t("health.updated_min_ago", n=int(dage // 60)) if dage is not None else t("health.not_run_yet"))
        detail = t("health.derive.detail", state=state, derived=dv.get("derived", 0), events=conn.execute("SELECT COUNT(*) FROM events").fetchone()[0])
        # HEALTH-WARN-2620: a failing derive job is degraded (live video, recordings and alerts work), not blocking
        checks.append(_check("events_derive", t("health.derive.label"), "warn" if dv.get("last_error") or not dv.get("last_ok") else "ok", detail, **dv))
    return checks


def _primary(settings: Settings) -> str:
    return getattr(settings, "nvr_recorder_id", None) or "nvr-1"


def _ingest_check(settings: Settings, conn: sqlite3.Connection, ing: dict[str, Any]) -> dict[str, Any]:
    """The first recorder's alarm channel. HEALTH-WARN-2620 (owner 10.12): a recorder whose alarms come by push (Provision-ISR) does not
    use the alert stream - "not in use - events by push", ok while events arrive, a warning with the push-setup help (`push_help`) when
    they do not. Any other recorder: connected is ok; disconnected is an error, or a warning when its video still plays
    (health_levels.recorder_problem)."""
    rid = _primary(settings)
    label = t("health.ingest.label")
    if health_levels.push_recorder(settings, rid):
        from .recorders import vendor_io

        try:
            push_mode = vendor_io.adapter(settings, rid).event_mode() == "push"
        except Exception:  # noqa: BLE001
            push_mode = False
        # RECORDER-ALERT-LINK-2630: the card's "איך מגדירים?" opens the steps of this recorder (its id and saved name in the meta)
        who = {"recorder_id": rid, "recorder_name": health_levels.recorder_name(conn, rid)}
        if not push_mode:
            return _check("events_ingest", label, "warn", t("health.ingest.push_not_set"), events="push", push_help=True, **who, **ing)
        if ing.get("connected"):
            return _check("events_ingest", label, "ok", t("health.ingest.push_ok", stored=ing.get("events_stored", 0)), events="push", push_help=False, **ing)
        return _check("events_ingest", label, "warn", t("health.ingest.push_silent"), events="push", push_help=True, **who, **ing)
    hb = _age_s(ing.get("last_heartbeat_at"))
    detail = t("health.ingest.detail", state=_conn_word(ing.get("connected")), heartbeat=t("health.s_ago", n=int(hb)) if hb is not None else "—",
               stored=ing.get("events_stored", 0), reconnects=ing.get("reconnects", 0), error=" · " + str(ing.get("last_error")) if ing.get("last_error") else "")
    if ing.get("connected"):
        return _check("events_ingest", label, "ok", detail, **ing)
    prob = health_levels.recorder_problem(settings, conn, rid)
    if prob["blocking"]:
        return _check("events_ingest", label, "error", detail, **ing)
    return _check("events_ingest", label, "warn", join(" · ", [detail, t(f"health.video_note.{prob['video']}")]), degraded=True, video=prob["video"], **ing)


def _job_checks(settings: Settings, conn: sqlite3.Connection, ha_only: bool) -> list[dict[str, Any]]:
    """discovery / video / thumbnails / exports / sessions / backups"""
    checks: list[dict[str, Any]] = []
    ds = dict(autosync.STATE)
    cams = conn.execute("SELECT COUNT(*) FROM cameras").fetchone()[0]
    cage = _age_s(ds.get("cameras_last_ok"))
    if not ha_only:
        detail = t("health.discovery.detail", cameras=cams, age=t("health.updated_min_ago", n=int(cage // 60)) if cage is not None else t("health.not_run_yet"),
                   every=autosync.INTERVAL_S // 60, error=" · " + str(ds.get("cameras_last_error")) if ds.get("cameras_last_error") else "")
        st = "error" if ds.get("cameras_last_error") else ("ok" if ds.get("cameras_last_ok") else "warn")
        extra: dict[str, Any] = {}
        if st == "error":
            # HEALTH-WARN-2620: the camera list already known keeps live video and recordings going - a warning, unless nothing can play
            prob = health_levels.recorder_problem(settings, conn, _primary(settings))
            if not prob["blocking"]:
                st, extra = "warn", {"degraded": True, "video": prob["video"]}
                detail = join(" · ", [detail, t("health.discovery.kept"), t(f"health.video_note.{prob['video']}")])
        checks.append(_check("discovery", t("health.discovery.label"), st, detail, cameras=cams, **extra, **ds))
    if not ha_only:
        sync = _stream_sync_check(conn)  # NMC-VIDEO-2632
        if sync is not None:
            checks.append(sync)
        checks.append(_video_check(settings, conn))
    th = dict(thumbnails.STATE)
    if not ha_only:
        detail = t("health.thumbs.detail", generated=th.get("generated", 0), failed=th.get("failed", 0), queued=th.get("queued", 0),
                   last=t("health.thumbs.last", error=str(th.get("last_error"))) if th.get("last_error") else "")
        # HEALTH-WARN-2620: no event pictures (ffmpeg missing) is degraded, not blocking (the summary always said `warn`)
        checks.append(_check("thumbnails", t("health.thumbs.label"), "warn" if th.get("last_error") == "ffmpeg_missing" or (th.get("failed", 0) > th.get("generated", 0) and th.get("failed", 0) > 3) else "ok", detail, **th))
    jobs = {r[0]: r[1] for r in conn.execute("SELECT state, COUNT(*) FROM export_jobs GROUP BY state").fetchall()}
    from . import exports as exports_svc

    disk = exports_svc.disk_state(settings, exports_svc.min_free_mb(conn))  # T068: a full data disk pauses exports
    disk_note = t("health.exports.disk_low", free=disk["free_mb"], min=disk["min_free_mb"]) if disk["low"] else ""
    if not ha_only:
        checks.append(_check("exports", t("health.exports.label"), "warn" if jobs.get("failed") or jobs.get("paused_disk_full") or disk["low"] else "ok",
                             cat(" · ".join(f"{n} {s}" for s, n in jobs.items()) if jobs else t("health.exports.none"), disk_note), data_disk=disk, **jobs))
    from ..routers.media import REGISTRY as LIVE
    from .playback import REGISTRY as PB

    live_n = LIVE.count()
    pb_n = len(PB.active())
    checks.append(_check("sessions", t("health.sessions.label"), "ok", t("health.sessions.detail", live=live_n, playback=pb_n), live=live_n, playback=pb_n))
    backups = backup_svc.list_backups(settings)
    last = next(iter(backup_svc.own(backups)), None)
    bage = _age_s(last["created_at"]) if last else None
    detail = t("health.backups.detail", count=len(backup_svc.complete(backups)), last=last["name"] + " (" + last["kind"] + ")" if last else t("health.backups.none_yet"),
               age=t("health.backups.h_ago", n=int(bage // 3600)) if bage is not None else "")
    uncopied = _no_copy(conn, backups)
    if uncopied is not None:
        detail = join(" · ", [uncopied, t("health.pre_upgrade.until"), detail])
    if last and last.get("missing_parts"):
        detail = join(" · ", [_left_out(last), detail])
    cut = restore_files.last_outcome(settings)  # RESTORE-SAFE-2820
    if cut is not None:
        said = t("health.restore.undone", archive=cut["archive"]) if cut["undone"] else t("health.restore.left", archive=cut["archive"], n=cut["left_count"])
        detail = join(" · ", [said, detail])
    if last and last.get("missing_files"):  # BACKUP-HONEST-REST-2830: a number and no warning, the files are gone from the disk and not from the backup
        detail = join(" · ", [detail, t("health.backups.missing_files", n=last["missing_files"])])
    # HEALTH-WARN-2620: no backup yet is a warning (nothing stops working; the summary always said `warn`)
    checks.append(_check("backups", t("health.backups.label"), "warn" if uncopied is not None or cut is not None or not last or last.get("missing_parts") or (bage is not None and bage > 2 * 86400) else "ok", detail, count=len(backup_svc.complete(backups)), last=last["name"] if last else None, last_kind=last["kind"] if last else None, last_age_s=bage))
    return checks


def _left_out(backup: dict[str, Any]) -> Any:
    """BACKUP-HONEST-2820: the sentence about a backup that was made without the measurements of a meter kind (`missing_parts`)."""
    return t("health.backups.without_" + "_".join(backup["missing_parts"]))


def _no_copy(conn: sqlite3.Connection, backups: list[dict[str, Any]]) -> Any:
    """PRE-UPGRADE-COPY-2800: the sentence about an upgrade that went on without its safety copy, or None."""
    r = backup_svc.no_pre_upgrade_copy(conn, backups)
    if r and r["reason"] == "without_files":  # BACKUP-SIZE-2820
        return t("health.pre_upgrade.without_files", version=r["to"])
    return t("health.pre_upgrade.none", version=r["to"], reason=t(f"health.pre_upgrade.{r['reason']}")) if r else None


def _portal_check() -> dict[str, Any] | None:
    # PUBCOUNT-295 / D-04: the vendor portal's start worker (switch OFF by default) answers "sent" even when its queue dropped the request;
    # the administrator sees the counts here (shown once a worker ran or anything was counted; a drop within the last hour is a warning)
    from .tickets import public_portal

    ps = public_portal.worker_stats()
    if ps["running"] or ps["accepted"] or ps["dropped"]:
        return _check("portal_start", t("health.portal.label"), "warn" if ps["dropped_1h"] else "ok",
                      t("health.portal.detail", accepted=ps["accepted"], dropped=ps["dropped"], dropped_1h=ps["dropped_1h"], depth=ps["depth"], max=ps["max"]), **ps)
    return None


def tickets_outbox_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """TICKET-QUEUE-ALONE-2830: messages of requests that an unexpected error of the system stopped. An orange line of the report, never the top banner:
    how many, and never a text, a recipient or the error's own words."""
    from .tickets import access, messaging

    try:
        n = messaging.RUNTIME.faults(conn) if access.module_on(conn) else {}
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    said = [t(f"health.tickets_outbox.{kind}_one") if n[kind] == 1 else t(f"health.tickets_outbox.{kind}", n=n[kind]) for kind in ("lost", "delayed", "unrecorded") if n.get(kind)]
    if n.get("again"):
        said.insert(1, t("health.tickets_outbox.again"))
    if not said:
        return None
    return _check("tickets_outbox", t("health.tickets_outbox.label"), "warn", join(" ", [*said, t("health.tickets_outbox.what_now")]), **n)


def tenants_gate_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """TENANTS-GATE-2690, security review L6: one line on why the residents' gate is (not) active - only while Tenant Relations is on.
    A warning when the gate is switched on but cannot open (the add-on option of the public listener is off, the listener is not
    running, or the gate's prefix is a reserved name or the tickets prefix - security review L4), and while a saved prefix that the
    settings page would refuse (an older database, a restore) is not used (`prefix_ignored`); the gate switched off is said as it is
    (ok)."""
    try:
        from .tenants.gate_app import listener_state
        from .tickets import links
        from .tickets import settings_doc as tickets_doc
        from .tickets.public_runtime import RUNTIME

        pub = tickets_doc.read(conn)["public"]
        theirs = links.effective_prefix(pub["base_url"], pub["path_prefix"])  # the prefix the tickets family keeps (L4)
        state = listener_state(conn, bool(RUNTIME.option_on), bool(RUNTIME.listening), theirs)
    except Exception:  # noqa: BLE001 - a database before the module's migrations: nothing to say
        return None
    if state is None:
        return None
    status = "warn" if state in ("option_off", "listener_down", "conflict", "prefix_ignored") else "ok"
    return _check("tenants_gate", t("health.tenants_gate.label"), status, t(f"health.tenants_gate.{state}"), state=state)


def public_origin_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """PUBLIC-ORIGIN-SPLIT-2730 (security review F1, H1): whether the public pages have a hostname of their own - shown only while the
    residents' gate is open (`listener_state` = open), so an installation whose gate is off sees no change. An orange warning, never the
    banner (owner rule 10.12: a report check, not a `summary` item) when no https public address is set, when the operator's remote
    interface answered on the public hostname, or when the public pages answered on the operator's hostname in the last 24 hours
    (services/public_origin.verdict). A state word only - never a hostname.
    HEALTH-PUBLIC-LINES-2730: before the hostnames are compared after a start (`not_compared`) the line is neutral (`unknown`), not green;
    while so, a warning kept from before the restart (public_origin.kept_warning: a state word and a time) is shown as an orange
    warning that says it was seen before the restart and how long ago."""
    try:
        from .tenants.gate_app import listener_state
        from .tickets import links
        from .tickets import settings_doc as tickets_doc
        from .tickets.public_runtime import RUNTIME

        pub = tickets_doc.read(conn)["public"]
        theirs = links.effective_prefix(pub["base_url"], pub["path_prefix"])
        if listener_state(conn, bool(RUNTIME.option_on), bool(RUNTIME.listening), theirs) != "open":
            return None
    except Exception:  # noqa: BLE001 - a database before the module's migrations: nothing to say
        return None
    now = time.time()
    state = public_origin.verdict(pub["base_url"], now)
    kept = public_origin.kept_warning(conn, now) if state == public_origin.NOT_COMPARED else None
    if kept is not None:
        hours = max(1, int((now - kept[1] + 3599) // 3600))  # whole hours, rounded up
        return _check("public_origin", t("health.public_origin.label"), "warn", t(f"health.public_origin.kept_{kept[0]}", hours=hours),
                      state=state, last_warning=kept[0], last_warning_at=int(kept[1]))
    status = "warn" if state in public_origin.WARN else "unknown" if state == public_origin.NOT_COMPARED else "ok"
    return _check("public_origin", t("health.public_origin.label"), status, t(f"health.public_origin.{state}"), state=state,
                  last_warning=None, last_warning_at=None)


# HEALTH-PUBLIC-LINES-2730: requests that reached the gate from a trusted proxy without the client-address header warn when they are at
# least this share of the gate's requests in the last 24 hours, and at least this many (one stray probe from the add-ons' network is
# not a proxy that drops the header - when the proxy drops it, nearly every request comes that way)
NO_HEADER_PERCENT = 10
NO_HEADER_MIN = 5


def tenants_gate_networks_check(conn: sqlite3.Connection, family: Any = None) -> dict[str, Any] | None:
    """TENANTS-ANSWERS-A-2690 (owner Q5, Q55): how many client networks found their join limit full in the last 24 hours - many residents
    of one cellular carrier look like one network - and whether the gate's tracking table was full. Only while Tenant Relations is on
    and the gate's family exists. An orange warning, never a banner (owner rule 10.12); a count only, never a network. Every part reads
    the last 24 hours (HEALTH-PUBLIC-LINES-2730: also the requests without the client-address header - as a share of the gate's
    requests - and the requests that failed inside the gate)."""
    try:
        from .tenants import settings_doc as tenants_settings

        if not tenants_settings.module_on(conn):
            return None
        if family is None:
            from .tickets.public_runtime import RUNTIME

            family = getattr(RUNTIME.app, "gate_family", None) if RUNTIME.app is not None else None
        if family is None:
            return None
        n = int(family.gate.capped_networks())
        full = bool(family.gate.full_recently())
        joins = family.gate.join_windows_full()  # GATE-PUBLIC-HARDEN-2730: building links / the installation whose join window was full
        buildings, installation = int(joins["buildings"]), bool(joins["installation"])
        shares = int(joins.get("shares", 0))  # GATE-JOIN-LIMITS-2730: building links in which one network's share refused a request
        # GATE-EDGE-VISIBILITY-2730: the gate's own counters; HEALTH-PUBLIC-LINES-2730: the header-less requests and the 5xx answers of
        # the last 24 hours (since the listener started, one stray request kept the line orange for weeks)
        edge = family.stats.snapshot()
        requests = int(edge.get("requests_24h", 0))
        no_header = int((edge.get("recent_24h") or {}).get("client_trusted_no_header", 0))
        route_errors = int(edge.get("errors_24h", 0))
        malformed = int(edge["counters"].get("headers_too_large", 0)) + int(edge["counters"].get("invalid_requests", 0))
    except Exception:  # noqa: BLE001 - a database before the module's migrations: nothing to say
        return None
    no_header_share = no_header * 100 // requests if requests else 0
    no_header_warn = no_header >= NO_HEADER_MIN and no_header_share >= NO_HEADER_PERCENT
    parts = [t("health.tenants_gate_networks.capped", n=n) if n else None,
             t("health.tenants_gate_networks.share_full", n=shares) if shares else None,
             t("health.tenants_gate_networks.buildings_full", n=buildings) if buildings else None,
             t("health.tenants_gate_networks.installation_full") if installation else None,
             t("health.tenants_gate_networks.no_header", n=no_header, share=no_header_share) if no_header_warn else None,
             t("health.tenants_gate_networks.route_errors", n=route_errors) if route_errors else None]
    parts = [p for p in parts if p is not None]
    detail = cat(*[x for i, p in enumerate(parts) for x in ((" ", p) if i else (p,))]) if parts else t("health.tenants_gate_networks.ok")
    if full:
        detail = cat(detail, t("health.tenants_gate_networks.full"))
    return _check("tenants_gate_networks", t("health.tenants_gate_networks.label"), "warn" if n or full or shares or buildings or installation or no_header_warn or route_errors else "ok",
                  detail, networks=n, table_full=full, share_full=shares, buildings_full=buildings, installation_full=installation,
                  no_header=no_header, no_header_share=no_header_share, route_errors=route_errors, requests_24h=requests,
                  malformed_heads=malformed)


def tenants_privacy_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 11): erasure requests of residents open for more than 30 days -
    typically one that needs another manager on a site with one - are an orange warning, never a banner (owner rule 10.12). Only while
    Tenant Relations is on, and only when there is one; a count over the installation, never a name or a building."""
    try:
        from .tenants import privacy as tenants_privacy
        from .tenants import settings_doc as tenants_settings

        if not tenants_settings.module_on(conn):
            return None
        n = tenants_privacy.overdue_erasures(conn)
    except Exception:  # noqa: BLE001 - a database before the module's migrations: nothing to say
        return None
    if not n:
        return None
    days = tenants_privacy.OVERDUE_ERASE_DAYS
    return _check("tenants_privacy", t("health.tenants_privacy.label"), "warn", t("health.tenants_privacy.overdue", n=n, days=days),
                  erasures=n, days=days)


PAIR_HOLDS_SHOWN = 5  # TENANTS-GATE-PAIR-HOLD-ALERT-2750: cards named in the line's text (the rest is "and N more"; the meta has 20)


def tenants_pair_holds_check(conn: sqlite3.Connection, now: float | None = None) -> dict[str, Any] | None:
    """TENANTS-GATE-PAIR-HOLD-ALERT-2750 (what was left of M-3 of the internal review of 2.73): anyone who holds a building link and a
    resident's number can put the number's new pairings on hold, again after every resume. A resident card whose number entered the
    hold `pairing.hold_alert_times` times (3) in the last `pairing.hold_alert_hours` hours (24), and was not resumed since the latest,
    is an orange warning that names the building and the unit - never the number - and never a banner (owner rule 10.12: a report
    check, not a `summary` item); nothing is sent to the resident. It clears when the pairing is resumed on the card, when another
    number is written on the card or the number is removed (review F3), or when the window passes. The report is the system
    administrator's (`system.configure`, review F4). Only while Tenant Relations is on, and only when there is such a card. `now`: a
    test seam (the activity log's time)."""
    try:
        from .tenants import gate_devices
        from .tenants import settings_doc as tenants_settings

        if not tenants_settings.module_on(conn):
            return None
        values = tenants_settings.read(conn)["values"]
        times, hours = int(values["pairing.hold_alert_times"]), int(values["pairing.hold_alert_hours"])
        n, cards = gate_devices.repeated_holds(conn, time.time() if now is None else now, times, hours)
    except Exception:  # noqa: BLE001 - a database before the module's migrations: nothing to say
        return None
    if not n:
        return None
    shown = [t("health.tenants_pair_holds.card", building=c["building"], unit=Lit(c["unit_name"]) if c.get("unit_name") else c["unit"], n=c["holds"]) for c in cards[:PAIR_HOLDS_SHOWN]]
    listing = join("; ", shown)
    if n > len(shown):
        listing = cat(listing, t("health.tenants_pair_holds.more", n=n - len(shown)))
    return _check("tenants_pair_holds", t("health.tenants_pair_holds.label"), "warn",
                  t("health.tenants_pair_holds.detail", times=times, hours=hours, cards=listing), cards=n, times=times, hours=hours,
                  items=[{k: c[k] for k in ("card_id", "building_id", "unit_id", "holds")} for c in cards])


def step_up_methods_check(conn: sqlite3.Connection, *, names: bool = False) -> dict[str, Any] | None:
    """TENANTS-STEPUP-NO-MFA-WARNING-2750 (the re-check of F6, S4: residual risk R1 of TENANTS-COMMITTEE-STEPUP-2740): while step-up is
    on, an administrator or a management user with no step-up method is never asked (services/step_up_coverage.uncovered). An orange
    WARNING with how many (owner rule 10.12: never the top banner - the summary does not carry it); shown only while step-up is on and
    someone is concerned. `names` (the report's answer to a system administrator only, routers/health.py): who, the first
    `step_up_coverage.NAMES_MAX` of them by name, the rest counted. The card's key opens Users & permissions › Two-step verification
    (screens/system-diagnostics-health-view.ts)."""
    from . import step_up, step_up_coverage

    try:
        if not step_up.enabled(conn):
            return None
        people = step_up_coverage.uncovered(conn)
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    if not people:
        return None
    n = len(people)
    detail: Any = t("health.step_up_methods.one") if n == 1 else t("health.step_up_methods.many", n=n)
    if names:
        cap = step_up_coverage.NAMES_MAX
        # review N5: a person with no name is a neutral word in the reader's language, never the internal id
        listed: Any = join(", ", [p["name"] or t("health.step_up_methods.unnamed") for p in people[:cap]])
        if n > cap:
            listed = cat(listed, t("health.step_up_methods.more", n=n - cap))
        detail = cat(detail, t("health.step_up_methods.names", names=listed))
    return _check("step_up_methods", t("health.step_up_methods.label"), "warn", detail, missing=n)


def critical_mail_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """MAIL-BY-PERSON-2800: critical notifications of the last week that no address of the outgoing mail may get, now either
    (services/notify_mail_unsent). An orange warning in the report, never the top banner (owner rule 10.12); a count, never a place or an
    address. The card's key opens Settings › Notifications › Outgoing mail (screens/system-diagnostics-health-view.ts)."""
    try:
        from . import notify_mail_unsent

        n = notify_mail_unsent.count(conn)
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    if not n:
        return None
    return _check("critical_mail", t("health.critical_mail.label"), "warn", t("health.critical_mail.one") if n == 1 else t("health.critical_mail.many", n=n), unsent=n)


def critical_reach_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """ALERTS-REACH-2820: critical notifications of the last week that no channel brought to anybody and that nobody has seen (services/notify_reach).
    Like `critical_mail`: an orange line of the report, a count, never the top banner."""
    try:
        from . import notify_reach

        n = notify_reach.count(conn)
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    if not n:
        return None
    return _check("critical_reach", t("health.critical_reach.label"), "warn", t("health.critical_reach.one") if n == 1 else t("health.critical_reach.many", n=n), unreached=n)


def offbox_key_check(settings: Settings, conn: sqlite3.Connection) -> dict[str, Any] | None:
    """OFFBOX-OWN-COPIES-2820: the key of the encrypted copies outside the computer was never exported (offbox_keys.not_exported), also after
    the key was replaced. An orange warning in the report, never the top banner (owner rule 10.12), until the key in use is exported. The card's
    key opens Backup and restore (screens/system-diagnostics-health-view.ts)."""
    from . import offbox_keys

    try:
        if offbox_keys.not_exported(conn, settings.data_dir) is None:
            return None
        detail = t("health.offbox_key.detail")
    except offbox_keys.OffboxError:
        detail = t("health.offbox_key.unreadable")
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    return _check("offbox_key", t("health.offbox_key.label"), "warn", detail)


# what does not happen while a job fails, in the order it is said; every other job is said with one sentence, by their number
TOLD_JOBS = ("ticket messages", "water alerts", "water sampler", "energy sampler", "meter alerts", "water billing", "energy billing", "maintenance")
# the jobs that go over things one by one, and where their names are
TOLD_ITEMS = {"water alerts": ("water_meters", "display_name"), "water sampler": ("water_meters", "display_name"), "energy sampler": ("energy_meters", "display_name"),
              "meter alerts": ("energy_meters", "display_name"), "generator alerts": ("generator_devices", "name"), "elevator alerts": ("infra_elevators", "name")}


def background_jobs_check(conn: sqlite3.Connection, *, names: bool = False) -> dict[str, Any] | None:
    """JOBS-FAIL-SILENT-2820: work in the background that failed `background_jobs.MANY` times in a row (services/background_jobs.py). An orange
    warning in the report, never the top banner (owner rule 10.12). It says what does not happen, never the name of a job; the names of the meters,
    generators and elevators for a system administrator only (`names`)."""
    from .background_jobs import JOBS

    try:
        failing = JOBS.failing()
        jobs = {job: r for (job, item), r in failing.items() if not item}
        items = {job: {item: r for (j, item), r in failing.items() if j == job and item} for job in TOLD_ITEMS if job not in jobs}
        items = {job: of for job, of in items.items() if of}
        if not jobs and not items:
            return None
        tz = site_zone(conn)

        def since(records: Any) -> str:
            return dt.datetime.fromtimestamp(min(r.since for r in records), tz).strftime("%d.%m, %H:%M")

        parts: list[Any] = [t(f"health.background_jobs.{job.replace(' ', '_')}", since=since([jobs[job]])) for job in TOLD_JOBS if job in jobs]
        for job, of in items.items():
            parts.append(t(f"health.background_jobs.some_{job.replace(' ', '_')}", n=len(of), since=since(of.values())))
            if names:
                table, name = TOLD_ITEMS[job]
                called = [r[0] for r in conn.execute(f"SELECT {name} FROM {table} WHERE id IN ({','.join('?' * len(of))}) ORDER BY {name}", list(of))]
                if called:
                    parts.append(t("health.background_jobs.names", names=", ".join(called[:5]) + (" …" if len(called) > 5 else "")))
        if others := [r for job, r in jobs.items() if job not in TOLD_JOBS]:
            parts.append(t("health.background_jobs.others", n=len(others), since=since(others)))
        parts.append(t("health.background_jobs.what_now"))
        return _check("background_jobs", t("health.background_jobs.label"), "warn", join(" ", parts), jobs=len(jobs), items=sum(len(of) for of in items.values()))
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None


# TENANTS-STEPUP-NO-MFA-WARNING-2750 (independent review N2): the fleet report (services/fleet_report.collect) shows 13 components and drops
# this check, so its overall status must not count it. HEALTH-SUPPORT-DOC-RULE-2760: the support document no longer uses this list (its rule
# is derived from its own allow-list: `status_among`, support_technical.is_shown); the fleet report is still on it - a decision for the
# owner (docs/changes/HEALTH-SUPPORT-DOC-RULE-2760.md, question 1). The health screen, the module page and the log export count every check.
LOCAL_ONLY_CHECKS = frozenset({"step_up_methods", "critical_mail", "critical_reach", "offbox_key", "background_jobs", "tickets_outbox", "people_writes"})


def status_outside(report: dict[str, Any]) -> str:
    """The report's overall status for a document that leaves the installation: as `status`, without LOCAL_ONLY_CHECKS. A report that
    carries none of them keeps its own status as it is."""
    checks = [c for c in report.get("checks") or [] if isinstance(c, dict)]
    if not any(c.get("id") in LOCAL_ONLY_CHECKS for c in checks):
        return str(report.get("status"))
    return _worst([c for c in checks if c.get("id") not in LOCAL_ONLY_CHECKS])


def status_among(report: dict[str, Any], shown: Callable[[Any], bool]) -> str:
    """HEALTH-SUPPORT-DOC-RULE-2760: the report's overall status for a document that shows only the checks `shown(id)` accepts (the support
    window's allow-list, services/support_technical.is_shown): the worst of those, as `build` does. When it leaves nothing out the report's
    own status is returned as it is. The health screen never calls this: it shows and counts every check."""
    checks = [c for c in report.get("checks") or [] if isinstance(c, dict)]
    if all(shown(c.get("id")) for c in checks):
        return str(report.get("status"))
    return _worst([c for c in checks if shown(c.get("id"))])


def _transit_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    # BUSTIMES-295: the public-transport source (only while the module is in use): last success, age of the data, error count. No ticket action.
    from datetime import datetime, timezone

    from .transit import health as transit_health

    tv = transit_health.view(conn, datetime.now(timezone.utc))
    if tv["state"] != "off":
        age = tv["age_s"]
        age_text = t("health.transit.no_data") if age is None else t("health.transit.age", n=age // 60)
        # BUSSTATUS-297: a provider outage (5xx / timeout) is a calm "external data source unavailable" with the last good time, not a warning
        # (it escalates to a warning after `outage_warn_h`, default 6 h)
        source_down = tv["state"] == "source_down"
        lead = t("health.transit.source_down", last=tv["last_good_at"] or t("health.unknown")) if source_down else ""
        detail = cat(lead, t("health.transit.detail", age=age_text, codes=tv["codes_in_use"], errors=tv["errors"]),
                     t("health.transit.last_error", error=tv["last_error"]) if tv["last_error"] else "")
        return _check("transit", t("health.transit.label"), "ok" if tv["state"] in ("ok", "source_down") else "warn", detail,
                      state=tv["state"], age_s=age, last_ok_at=tv["last_ok_at"], last_good_at=tv["last_good_at"], outage=tv["outage"], errors=tv["errors"],
                      codes_in_use=tv["codes_in_use"])
    return None


def _self_heal_check(settings: Settings, conn: sqlite3.Connection, ha_only: bool, skip: frozenset[str] = frozenset()) -> dict[str, Any] | None:
    # SELF-HEAL-2660: the automatic camera restart - shown only while it is on (off, the default, has nothing to say), with its counts; a
    # warning when a camera did not come back, when the tickets module is on without a department for its tickets, or when no supported
    # recorder allows changes. No device I/O.
    if ha_only:
        return None
    from . import self_heal
    from .tickets import access as taccess, store as tstore
    from .timeutil import parse_utc, site_zone

    cfg = self_heal.read_settings(conn)
    if not cfg["enabled"]:
        return None
    clk = self_heal.clock_now()
    s = self_heal.summary(conn, clk)
    recs = sorted({str(r[0] or "nvr-1") for r in conn.execute("SELECT DISTINCT recorder_id FROM cameras WHERE enabled = 1 AND channel IS NOT NULL "
                                                                "AND COALESCE(recorder_id, '') <> 'standalone'").fetchall()})
    able = any(sup and writes for sup, writes, _v in (self_heal.recorder_caps(settings, rid) for rid in recs))
    dept = cfg["ticket_department_id"]
    no_dept = taccess.module_on(conn) and (not dept or not (tstore.department(conn, dept) or {}).get("active"))
    paused = [p for p in self_heal.paused_recorders(conn, recs, clk) if p["id"] not in skip]
    names = {str(r[0]): str(r[1] or r[0]) for r in conn.execute("SELECT id, name FROM recorders").fetchall()} if paused else {}
    zone = site_zone(conn)
    local = lambda iso: (parse_utc(iso).astimezone(zone).strftime("%H:%M") if iso else "")  # noqa: E731
    clock = self_heal.clock_state(clk.now)
    slow, interval, minutes = self_heal.readings_slow(conn, cfg)
    detail = cat(t("health.self_heal.detail", attempts=s["attempts_24h"], recovered=s["recovered_24h"], waiting=s["watching"] + s["rebooting"]),
                 t("health.self_heal.escalated", n=s["escalated"]) if s["escalated"] else "", t("health.self_heal.no_department") if no_dept else "",
                 "" if able else t("health.self_heal.no_writes"),
                 *(t("health.self_heal.paused", name=names.get(p["id"], p["id"]), until=local(p["until"]), n=p["streak"]) for p in paused),
                 t("health.self_heal.clock_behind", until=local(clock["behind_until"])) if clock["behind_until"] else
                 (t("health.self_heal.clock_jump") if clock["jump_at"] else ""),
                 t("health.self_heal.slow_readings", interval=interval, minutes=minutes) if slow else "")
    status = "warn" if (s["escalated"] or no_dept or not able or paused or clock["behind_until"] or clock["jump_at"]) else "ok"
    return _check("self_heal", t("health.self_heal.label"), status, detail, enabled=True, **s, no_department=bool(no_dept), can_restart=able,
                  paused_recorders=[p["id"] for p in paused], clock_jump=bool(clock["jump_at"]), clock_behind=bool(clock["behind_until"]),
                  slow_readings=slow)


def _secret_options_check() -> dict[str, Any] | None:
    # 2.6.3 transitional (delta review S-1): a former secret option still holds a value in the add-on configuration (names only)
    from . import secrets_store

    if secrets_store.LINGERING_OPTIONS:
        names = ", ".join(secrets_store.LINGERING_OPTIONS)
        return _check("secret_options", t("health.secrets.label"), "warn", t("health.secrets.detail", names=names),
                      names=list(secrets_store.LINGERING_OPTIONS))
    return None


COLOUR_LIST_MAX = 6  # cameras named in the check's detail; the rest are counted
REASON_ORDER = ("off", "native", "codec", "mismatch", "suspect", "pending", "vendor")  # services/colour_evidence.findings `reason`, the most actionable first
ACTION_OF = {"mismatch": "codec", "suspect": "codec"}  # a reason that shares another one's action


def _colour_findings(settings: Settings, conn: sqlite3.Connection, summary: bool = False) -> list[dict[str, Any]]:
    from . import colour_evidence

    try:
        # L5: the summary (every operator's health poll) reads the short-lived copy; the administrator's report is always fresh
        return colour_evidence.summary_findings(conn, settings) if summary else colour_evidence.findings(conn, settings)
    except Exception:  # noqa: BLE001 - the report never fails because of a colour reading
        return []


def _colour_check(settings: Settings, conn: sqlite3.Connection, skip: frozenset[str] = frozenset()) -> dict[str, Any] | None:
    """COLOR-FOLLOWUP-2621: camera streams whose viewers receive the bad colour flag of COLOR-FLAG-2620 (an identity / GBR colour
    description on ordinary YCbCr video: green and purple in browsers), read from the MSE init segments the live relay forwards and from
    the exports the add-on remuxes (services/colour_evidence.py) - no device call, no poll; and streams whose live codec disagrees with
    the registry, where the codec guard withholds the fix (`mismatch`, vendor_io.live_fix_codec); and streams that did not start with
    the fix, which the guard holds off (`suspect`, M1 - the video plays without it). A WARNING (orange, HEALTH-WARN-2620): the video
    plays, only its colours are wrong. Shown only when there is something to say."""
    found = [f for f in _colour_findings(settings, conn) if f["camera_id"] not in skip]
    if not found:
        return None
    items = [t("health.colour.item", name=f["name"], stream=t(f"health.colour.stream.{f['profile']}"), reason=t(f"health.colour.reason.{f['reason']}"))
             for f in found[:COLOUR_LIST_MAX]]
    if len(found) > COLOUR_LIST_MAX:
        items.append(t("health.colour.more", n=len(found) - COLOUR_LIST_MAX))
    reasons = sorted({f["reason"] for f in found}, key=lambda r: REASON_ORDER.index(r))
    actions = list(dict.fromkeys(t(f"health.colour.action.{ACTION_OF.get(r, r)}") for r in reasons))
    detail = join(" · ", [t("health.colour.meaning", n=len(found)), join(", ", items), *actions])
    streams = [{**{k: f[k] for k in ("camera_id", "recorder_id", "channel", "profile", "stage", "codec", "stream_profile", "level", "vui", "reason")},
                **({"suspect": f["suspect"]} if "suspect" in f else {})} for f in found]
    return _check("video_colour", t("health.colour.label"), "warn", detail, streams=streams, reasons=reasons)


def _wiskey_requirements_check(settings: Settings) -> dict[str, Any] | None:
    """HA-2701-READY-2640: the installed WisKey integration declares requirements (its manifest.json) that the running platform's own
    packages break - Home Assistant 2027.1 pins `cryptography` 51.0.1 while WisKey 2.0.1-rc.10 asks for `<51` (services/ha_requirements.py).
    A WARNING (orange, HEALTH-WARN-2620, owner: never a permanent top banner for a non-blocking issue): the rest of the system works,
    only WisKey does not load. Shown only when both facts are readable (the config folder is mapped and WisKey is installed; the
    platform's version is known) and a known pin is broken; never a device call, never a platform call. Advance warning: when the running
    version is fine but the next known release's pin breaks the installed requirements, the same check says "do not upgrade" (`when: next`);
    the running-version problem (`when: now`) wins when both apply."""
    from . import ha_requirements, wiskey_package

    try:
        cfg = wiskey_package.ha_config_dir()
        ha = ha_sync.STATE.ha_version
        if cfg is None or ha_requirements.ha_key(ha) is None:
            return None
        target = wiskey_package.target_dir(cfg)
        reqs = wiskey_package.read_installed_requirements(target)
        found = ha_requirements.conflicts(reqs, ha)
        ahead = None if found else ha_requirements.advance_conflicts(reqs, ha)  # the running version's problem wins over the advance one
        version = wiskey_package.read_installed_version(target) or "?"
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    if not found and not ahead:
        return None
    if ahead:
        found = ahead["conflicts"]
    items = [t("health.wiskey_req.item", package=f["package"], requirement=f["requirement"], pin=f["pin"]) for f in found]
    if ahead:
        # HA-2701-READY-2640 (advance warning): the running version still loads WisKey; the NEXT known release will not - do not upgrade
        detail = join(" · ", [t("health.wiskey_req.next_meaning", next=ahead["version"]), join(", ", items)])
        return _check("wiskey_requirements", t("health.wiskey_req.label"), "warn", detail, when="next", next_version=ahead["version"], conflicts=found,
                      ha_version=ha, wiskey_version=version)
    actions = [t("health.wiskey_req.action", package=f["package"], pin=f["pin"]) for f in found]
    detail = join(" · ", [t("health.wiskey_req.meaning", version=version, ha=ha), join(", ", items), *actions])
    return _check("wiskey_requirements", t("health.wiskey_req.label"), "warn", detail, when="now", conflicts=found, ha_version=ha, wiskey_version=version)


def people_writes_check(conn: sqlite3.Connection, now: float | None = None) -> dict[str, Any] | None:
    """PEOPLE-WRITES-OPEN-2830: writes to people that WisKey never clearly answered (services/people_writes_open), per channel, with the time
    of the oldest. An orange warning in the report, never the top banner; shown only while there is one. Counts only, never a person."""
    from datetime import datetime, timezone

    from . import people_writes_open
    from .timeutil import iso_from_epoch_or_none, site_zone

    try:
        v = people_writes_open.view(conn, now)
        since = v.pop("since_ts")
        at = None if since is None else datetime.fromtimestamp(since, timezone.utc).astimezone(site_zone(conn)).strftime("%d.%m %H:%M")
    except Exception:  # noqa: BLE001 - the report never fails because of this reading
        return None
    n, unread = v["regular"] + (v["direct"] or 0), v["direct"] is None
    if not n and not unread:
        return None
    parts: list[Any] = []
    if n:
        parts = [t("health.people_writes.one") if n == 1 else t("health.people_writes.many", n=n), t("health.people_writes.rule")]
        if at:
            parts.append(t("health.people_writes.since", at=at))
        if not unread:
            parts.append(t("health.people_writes.channels", regular=v["regular"], direct=v["direct"]))
    if unread:
        parts.append(t("health.people_writes.unread"))
    return _check("people_writes", t("health.people_writes.label"), "warn", join(" · ", parts), since=iso_from_epoch_or_none(since), **v)


def _recording_proof_check(conn: sqlite3.Connection) -> dict[str, Any] | None:
    """RECORDING-PROOF-2640: the newest night's recording proof (stored results, no device call) - a WARNING (orange) while a camera has a gap
    or keeps fewer days than its target; shown only while the check is on and has cameras."""
    from . import recording_proof

    try:
        c = recording_proof.summary_counts(conn)
    except Exception:  # noqa: BLE001 - the report never fails because of the recording proof
        return None
    if not c or not c["cameras"]:
        return None
    return _check("recording_proof", t("health.recproof.label"), "warn" if c["warn"] else "ok",
                  join(" · ", [t("health.recproof.detail", cameras=c["cameras"], gap=c["gap"], below=c["below"], unknown=c["unknown"]),
                               *[t(f"health.recproof.{k}", n=c[k]) for k in ("filling", "weaker") if c[k]]]), **c)


def _warranty_check(conn: sqlite3.Connection, skip: frozenset[str] = frozenset()) -> dict[str, Any] | None:
    """SITE-HANDOVER-2640: a WARNING (orange, never the banner) while a device in the equipment register has a warranty that ends within
    `handover.warranty_notice_days` local days (0 = off). Shown only when there is something to say; never a device call."""
    from . import equipment_register, site_handover

    try:
        days = site_handover.number(conn, "handover.warranty_notice_days")
        soon = [d for d in equipment_register.warranty_soon(conn, days) if d["device_id"] not in skip]
    except Exception:  # noqa: BLE001 - the health report never fails because of the register
        return None
    if not soon:
        return None
    first = soon[0]
    when = f'{first["warranty_until"][8:10]}.{first["warranty_until"][5:7]}.{first["warranty_until"][:4]}'
    return _check("warranty", t("handover.health.label"), "warn", t("handover.health.detail", n=len(soon), days=days, first=first["name"], date=when),
                  items=len(soon), days=days)


def _worst(checks: list[dict[str, Any]]) -> str:
    worst = "ok"  # "off" (not part of this installation) never lowers the overall status
    for c in checks:
        if (c.get("meta") or {}).get("unchecked"):
            continue  # RECORDER-DOWN-2641: a device nobody asked yet is no fault
        if c["status"] == "error":
            worst = "error"
            break
        if c["status"] == "warn":
            worst = "warn"
    return worst


def build(settings: Settings, conn: sqlite3.Connection, probe: bool = True, names: bool = False) -> dict[str, Any]:
    """`names` (TENANTS-STEPUP-NO-MFA-WARNING-2750): the report goes to a system administrator, who is told who has no step-up method;
    every other reader (the module page, the support and fleet documents, readiness) gets the count only."""
    checks: list[dict[str, Any]] = [_db_check(settings, conn), _storage_check(settings)]
    # devices (probed, cached)
    ha_only = is_ha_only(settings)
    caps = resolve_capabilities(settings, conn)  # NVRLESS-CAMERAS-2411: cameras without a recorder count
    checks += _device_checks(settings, conn, caps, ha_only, probe)
    # Home Assistant sync + bridge
    checks += [_ha_sync_check(settings), _bridge_check(conn)]
    checks += _event_checks(settings, conn, ha_only)
    checks += _job_checks(settings, conn, ha_only)
    # the optional checks: each shows only when it has something to say
    for extra in (_portal_check(), tickets_outbox_check(conn), tenants_gate_check(conn), tenants_gate_networks_check(conn), public_origin_check(conn), tenants_privacy_check(conn), tenants_pair_holds_check(conn), _transit_check(conn), _restarts_check(settings), _secret_options_check(), _colour_check(settings, conn), _wiskey_requirements_check(settings),
                  _recording_proof_check(conn), _warranty_check(conn), _self_heal_check(settings, conn, ha_only), step_up_methods_check(conn, names=names),
                  critical_mail_check(conn), critical_reach_check(conn), offbox_key_check(settings, conn), background_jobs_check(conn, names=names),
                  people_writes_check(conn)):
        if extra:
            checks.append(extra)
    health_levels.add_levels(checks)  # HEALTH-WARN-2620: `level` (ok | warning | error) beside every status
    worst = _worst(checks)
    return {"status": worst, "level": health_levels.level_of(worst), "mode": installation_mode(settings), "version": __version__, "uptime_s": int(time.time() - STARTED), "checked_at": now_iso(), "probe_ttl_s": PROBE_TTL_S,
            # NN1: the report is for system administrators only, so the recorder detail is included
            "capabilities": caps.as_dict(with_recorders=True), "installation": installation_block(caps), "checks": checks}


def _restarts_view(settings: Settings) -> dict[str, Any]:
    from .. import crashguard

    try:
        return crashguard.state_view(settings.data_dir)
    except Exception:  # noqa: BLE001 - the report never fails because of the crash record
        return {"count_total": 0, "crashes_24h": 0, "safe_mode": False, "last_at": None, "last_signal": None, "last_uptime_s": None, "supervised": False}


def _restarts_check(settings: Settings) -> dict[str, Any] | None:
    """The crash guard's record (smplwise/crashguard.py): how often the server process died from a signal and was started again.
    Shown only once there is something to show; warn while a crash is less than 24 hours old or safe mode is on."""
    rv = _restarts_view(settings)
    if not rv["count_total"] and not rv["safe_mode"]:
        return None
    parts: list[Any] = [t("health.restarts.day", n=rv["crashes_24h"]), t("health.restarts.total", n=rv["count_total"])]
    if rv["last_at"]:
        parts.append(t("health.restarts.last", at=rv["last_at"], signal=rv["last_signal"], uptime=int(rv["last_uptime_s"] or 0)))
    if rv["safe_mode"]:
        parts.append(t("health.restarts.safe_mode"))
    parts.append(t("health.restarts.trace"))
    status = "warn" if rv["crashes_24h"] or rv["safe_mode"] else "ok"
    return _check("process_restarts", t("health.restarts.label"), status, join(" · ", parts), **rv)


def summary(settings: Settings, conn: sqlite3.Connection) -> dict[str, Any]:
    """Cheap status for every signed-in user (top-bar pill): only cached job states and the backup age, never a
    network probe. `items` lists what is wrong in operator words; `status` is the worst of them."""
    items: list[dict[str, Any]] = []
    nvr = bool(settings.nvr_host and settings.nvr_user)
    ing = events_ingest.STATE
    if is_ha_only(settings):
        pass  # NVR-less mode: no NVR is expected, so its absence is not something to check (mode.py)
    elif nvr:
        items += _recorder_items(settings, conn, ing)
        items += [{"id": f"nvr_down_{r['id']}" if r["problem"]["blocking"] else f"nvr_api_{r['id']}", "status": "error" if r["problem"]["blocking"] else "warn",
                   "label": r["detail"], "recorder_id": r["id"], "recorder_name": r["name"]} for r in _silent_recorders(settings, conn, "health.sum")]
        ds = autosync.STATE
        if ds.get("cameras_last_error") and not ds.get("cameras_last_ok"):
            pass  # HEALTH-WARN-2620: judged with the recorder's other problems (_recorder_items)
        elif ds.get("cameras_last_error"):
            items.append({"id": "discovery", "status": "warn", "label": t("health.sum.discovery_last_failed")})
        if not go2rtc_url(settings):
            # NN1, owner decision 2026-10-03: an NVR without go2rtc is not a supported installation (operator wording)
            items.append({"id": "go2rtc", "status": "error", "label": t("health.sum.go2rtc_missing")})
        elif ds.get("streams_last_error") and not media_reach.REACH.unreachable(settings):  # unreachable: the item below says it all
            items.append({"id": "go2rtc", "status": "warn", "label": t("health.sum.go2rtc_sync")})
        if go2rtc_url(settings) and not media_reach.REACH.unreachable(settings):
            items += _stream_sync_items(conn)
    else:
        items.append({"id": "nvr", "status": "warn", "label": t("health.sum.nvr_not_set")})
    if media_reach.REACH.unreachable(settings):
        # HEALTH-GO2RTC-2430 (lab 11.11: two days of silent "ok"): the video service did not answer the add-on's last contact - every
        # live, playback and snapshot path is down. Operator wording, no component name; system.health raises the administrators'
        # notice once this held for the policy's after_s (300 s) and resolves it on recovery (notify_sources.HEALTH_ITEMS).
        items.append({"id": "video_service", "status": "error", "label": t("health.sum.video_service"), "since": media_reach.REACH.view(settings)["since"]})
    hs_now = ha_sync.STATE
    if ha_client.configured(settings) and not hs_now.connected and hs_now.last_error == "ha_forbidden":
        # T035 (outage run): the platform refused the add-on's token - this does not heal by waiting, so it is said plainly
        items.append({"id": "ha", "status": "error", "label": t("health.sum.ha_forbidden")})
    elif is_ha_only(settings):
        # NVR-less mode: Home Assistant is the whole product - missing, or down past a minute, is an error
        hs = ha_sync.STATE
        if not ha_client.configured(settings):
            items.append({"id": "ha", "status": "error", "label": t("health.sum.ha_missing_nvrless")})
        elif not hs.connected and hs.down_for() > HA_GRACE_S:
            items.append({"id": "ha", "status": "error", "label": t("health.sum.ha_down")})
        elif not hs.connected and hs.last_snapshot_at:
            items.append({"id": "ha", "status": "warn", "label": t("health.sum.ha_stale")})
    elif ha_client.configured(settings):
        hs = ha_sync.STATE
        if not hs.connected and hs.last_snapshot_at:
            items.append({"id": "ha", "status": "warn", "label": t("health.sum.ha_stale")})
        elif not hs.connected and not hs.last_snapshot_at and hs.last_error:
            items.append({"id": "ha", "status": "warn", "label": t("health.sum.ha_none")})
    if ha_client.configured(settings) and ha_sync.STATE.connected and ha_sync.STATE.snapshot_pending:
        items.append({"id": "ha_snapshot", "status": "warn", "label": t("health.sum.ha_snapshot")})  # FIX-CORE3-2571 (CD3-11)
    if thumbnails.STATE.get("last_error") == "ffmpeg_missing":
        items.append({"id": "thumbnails", "status": "warn", "label": t("health.sum.ffmpeg")})
    try:  # T035 (outage run): a full data disk reaches every operator, not only the administrator's health report (same threshold)
        free = shutil.disk_usage(settings.data_dir).free
        if free < STORAGE_ERROR_FREE:
            items.append({"id": "storage", "status": "error", "label": t("health.sum.storage")})
        elif recent_storage_refusal_age() is not None:  # T068-EDGE-2450: writes are being refused although the volume reports free space
            items.append({"id": "storage", "status": "error", "label": t("health.sum.storage_refused")})
        elif free < STORAGE_WARN_FREE:  # ALERTS-REACH-2820: said before it is full
            items.append({"id": "storage", "status": "warn", "label": t("health.sum.storage_low")})
    except OSError:
        pass
    backups = backup_svc.list_backups(settings)
    whole = backup_svc.own(backups)
    last_age = _age_s(whole[0]["created_at"]) if whole else None
    uncopied = _no_copy(conn, backups)
    if uncopied is not None:
        items.append({"id": "backups", "status": "warn", "label": uncopied})
    elif not whole:
        items.append({"id": "backups", "status": "warn", "label": t("health.sum.no_backup")})
    elif last_age is not None and last_age > 2 * 86400:
        items.append({"id": "backups", "status": "warn", "label": t("health.sum.backup_old")})
    elif whole[0].get("missing_parts"):
        items.append({"id": "backups", "status": "warn", "label": _left_out(whole[0])})
    from .tickets import public_portal

    dropped_1h = public_portal.worker_stats()["dropped_1h"]
    if dropped_1h:  # PUBCOUNT-295 / D-04: the operator notice - a vendor's code request was dropped (the vendor saw "sent")
        items.append({"id": "portal_start", "status": "warn", "label": t("health.sum.portal_dropped", n=dropped_1h)})
    from datetime import datetime, timezone

    from .transit import health as transit_health

    from .transit import model as transit_model

    tv_s = transit_health.view(conn, datetime.now(timezone.utc))
    if tv_s["state"] == "down":  # BUSTIMES-295: the screens show "unavailable" - the installer sees why
        provider = tv_s["consecutive_errors"] > 0 and transit_model.is_outage(tv_s["last_error"])  # BUSSTATUS-297: only after the outage outlasted outage_warn_h
        items.append({"id": "transit", "status": "warn", "label": t("health.sum.transit_provider") if provider else t("health.sum.transit_stale")})
    rv = _restarts_view(settings)
    if rv["crashes_24h"]:
        items.append({"id": "process_restarts", "status": "warn", "label": t("health.sum.crashed", n=rv["crashes_24h"])})
    colour = _colour_findings(settings, conn, summary=True)
    if colour:  # COLOR-FOLLOWUP-2621: a warning, never the banner (HEALTH-WARN-2620); not a notification source (notify_sources.HEALTH_ITEMS)
        n = len({f["camera_id"] for f in colour})
        off = any(f["reason"] == "off" for f in colour)
        items.append({"id": "video_colour", "status": "warn", "label": t("health.sum.video_colour_off" if off else "health.sum.video_colour", n=n)})
    from . import recording_proof

    try:  # RECORDING-PROOF-2640: a warning (orange), never the banner; its own notification source, not system.health
        rproof = recording_proof.summary_counts(conn)
    except Exception:  # noqa: BLE001 - the summary never fails because of the recording proof
        rproof = None
    if rproof and rproof["warn"]:
        items.append({"id": "recording_proof", "status": "warn", "label": t("health.sum.recording_proof", n=rproof["warn"])})
    worst = "ok"
    for it in items:
        if it["status"] == "error":
            worst = "error"
            break
        worst = "warn"
    health_levels.add_levels(items)  # HEALTH-WARN-2620: `level` (ok | warning | error) beside every status
    return {"status": worst, "level": health_levels.level_of(worst), "mode": installation_mode(settings), "items": items, "checked_at": now_iso(),
            "version": __version__, "banner_warnings": health_levels.banner_warnings(conn)}


def _stream_failures(conn: sqlite3.Connection) -> list[tuple[str, str, dict[str, Any]]]:
    """NMC-VIDEO-2632: (recorder id, its saved name or the id, the failure) of every recorder the last complete stream sync could not
    build streams for (autosync.STREAM_FAILURES; cached state only)."""
    return [(rid, health_levels.recorder_name(conn, rid) or rid, f) for rid, f in sorted(autosync.STREAM_FAILURES.items())]


def _stream_sync_items(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """NMC-VIDEO-2632: one warning per such recorder (never the top banner by default: HEALTH-WARN-2620) - its existing streams keep
    playing, only their refresh failed. Each item names its recorder. A recorder that does not answer at all is told once, by its own
    item, and one that was switched off since is no fault (RECORDER-DOWN-2641)."""
    from . import recorder_health

    off = recorder_health.switched_off(conn)
    return [{"id": f"stream_sync_{rid}", "status": "warn", "recorder_id": rid, "recorder_name": name,
             "label": t("health.sum.streams_recorder", name=name, n=int(f.get("streams") or 0), m=int(f.get("of") or f.get("streams") or 0))}
            for rid, name, f in _stream_failures(conn) if rid not in off and not recorder_health.counts(conn, rid)]


def _stream_sync_check(conn: sqlite3.Connection, skip: frozenset[str] = frozenset()) -> dict[str, Any] | None:
    """NMC-VIDEO-2632: the report's line for the recorders above (None when every recorder was synced). `skip` here and in the other checks
    that write names into their sentence: what is closed to one reader (services/health_for_reader.py)."""
    failed = [f for f in _stream_failures(conn) if f[0] not in skip]
    if not failed:
        return None
    listed = ", ".join(t("health.stream_sync.item", name=name, n=int(f.get("streams") or 0), m=int(f.get("of") or f.get("streams") or 0), code=str(f.get("code"))) for _rid, name, f in failed)
    return _check("stream_sync", t("health.stream_sync.label"), "warn", t("health.stream_sync.detail", list=listed), degraded=True,
                  recorders=[{"recorder_id": rid, "code": f.get("code"), "streams": f.get("streams"), "of": f.get("of"), "at": f.get("at")} for rid, _n, f in failed])


def _recorder_items(settings: Settings, conn: sqlite3.Connection, ing: Any) -> list[dict[str, Any]]:
    """The first recorder's summary items: its alarm channel and its camera discovery. HEALTH-WARN-2620 (owner 10.12): a recorder whose
    API, alarm channel or discovery fails while its video plays (health_levels.recorder_problem) is a WARNING that says what still
    works (`nvr_api`, `discovery` warn) - never the red top banner; a recorder that takes its alarms by push and receives none is a
    warning too (`nvr_push`). Blocking (no video, no camera known, a Hikvision recorder without a recent live session) stays the error
    it was (`nvr`, `discovery` error). RECORDER-DOWN-2641: the items name the recorder, and a recorder the health poller finds silent
    long enough is told by that one item - not also by "no events arrive" and "discovery failed", which follow from it."""
    from . import recorder_health

    out: list[dict[str, Any]] = []
    rid = _primary(settings)
    who = {"recorder_id": rid, "recorder_name": health_levels.recorder_name(conn, rid)}

    def api_item(prob: dict[str, Any]) -> dict[str, Any]:
        return {"id": "nvr" if prob["blocking"] else "nvr_api", "status": "error" if prob["blocking"] else "warn",
                "label": recorder_health.silence_text("health.sum", prob, name=who["recorder_name"] or "NVR"), **who}
    # PILOT-ROLLBACK-2550: the monotonic length (a wall clock moved back made a down stream read as negative: silent top bar)
    measured = events_ingest.outage_of(ing)
    down_for = (measured if measured is not None else time.time() - ing.disconnected_since) if (not ing.connected and ing.disconnected_since) else 0
    down = not ing.connected and (down_for > 60 or not ing.last_heartbeat_at)
    prob: dict[str, Any] | None = None

    def problem() -> dict[str, Any]:
        nonlocal prob
        if prob is None:
            prob = health_levels.recorder_problem(settings, conn, rid)
        return prob

    if rid in recorder_health.switched_off(conn):
        return []  # the administrator's choice, no fault: its alert stream and its discovery do not run
    if recorder_health.counts(conn, rid, settings):
        return [api_item(problem())]
    push = health_levels.push_recorder(settings, rid)
    api_down = False

    def push_item() -> dict[str, Any]:
        # RECORDER-ALERT-LINK-2630: the item names its recorder, so the alert's "איך מגדירים?" opens the push-setup steps of THAT one
        return {"id": "nvr_push", "status": "warn", "label": t("health.sum.push_silent"), **who}

    if not ing.connected and ing.last_error == "push_silent":
        # SEC-2590-FIXES finding 1: the recorder answers (video works) but its push path is silent - say that, not "NVR disconnected";
        # HEALTH-WARN-2620: a missing event channel is a warning (the health card links to the push-setup help)
        out.append(push_item())
    elif down and push:
        # a push recorder that is not connected: no pushed event arrives; its last error, when any, is the API's (the fallback poll)
        out.append(push_item())
        api_down = bool(ing.last_error)
    elif down:
        if problem()["blocking"]:
            out.append(api_item(problem()))
        else:
            api_down = True
    ds = autosync.STATE
    if ds.get("cameras_last_error") and not ds.get("cameras_last_ok"):
        if problem()["blocking"]:
            out.append({"id": "discovery", "status": "error", "label": t("health.sum.discovery_failed")})
        else:
            out.append({"id": "discovery", "status": "warn", "label": t("health.sum.discovery_kept")})
            api_down = True
    if api_down and (push or not problem()["blocking"]):
        out.insert(0, api_item(problem()))
    return out



def _recorder_time_checks(settings: Settings, conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """CR-025 (owner decision 2026-10-04): per Provision recorder, the time basis (device clock or Israel time) and a note
    when the device's clock rule differs from the installation zone. Cached facts only, never a device call."""
    from ..recorder_scope import configured_ids, settings_for
    from .recorders import vendor_io

    try:
        tz_name = get_setting(conn, "time.zone") or "Asia/Jerusalem"
    except Exception:  # noqa: BLE001
        tz_name = "Asia/Jerusalem"
    out = []
    for rid in configured_ids(settings):
        rs = settings_for(settings, rid)
        if not vendor_io.handles(rs):
            continue
        note = vendor_io.time_note(rs, rid, str(tz_name))
        if note is None:
            continue
        basis = t("health.clock.israel") if note["basis"] == "iana" else t("health.clock.device")
        label = t("health.clock.label", rid=rid)
        if not note.get("known"):
            out.append(_check(f"recorder_time_{rid}", label, "ok", t("health.clock.unread", basis=basis), **note))
        elif note.get("differs_now") or note.get("differs_periods"):
            when = t("health.clock.now") if note.get("differs_now") else t("health.clock.periods")
            out.append(_check(f"recorder_time_{rid}", label, "warn", t("health.clock.differs", basis=basis, when=when), **note))
        else:
            out.append(_check(f"recorder_time_{rid}", label, "ok", t("health.clock.matches", basis=basis), **note))
    return out


register_reset(__name__, ("_probe_cache",), invalidate)  # CR-BE-COMPLEXITY-2450: a shared-class singleton (tests/test_singletons_registered.py)
