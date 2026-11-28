#!/usr/bin/env python3
"""Migration dry run from the legacy "Hikvision NVR Panel" add-on (v1.5.27) to SMPLWISE VMS (T070).

Reads what the legacy add-on kept — its add-on options, its override file (`/config/hikvision_nvr_override.json`:
NVR overrides, camera aliases, the recording-display offset, manual-recording rows) and its local event store
(`/config/hikvision_nvr_event_store.jsonl`) — and produces a mapping report: which option lands where in the VMS,
which legacy camera alias maps to which VMS camera (by channel), what the time offset means for the VMS, what the
shared PINs become (Home Assistant users + VMS roles), which features have a counterpart and which do not, and the
staged rollout with a real rollback. It never touches the NVR. The only write it can do — with `--apply-aliases`
and `--vms-url` — is setting empty VMS camera aliases from the legacy names (VMS-local, audited by the API).

Secrets (passwords, PINs) are never printed: the report says whether they are set. Hosts are masked to the last
octet so the report can be shared.

Usage:
  python scripts/migrate_legacy.py --options options.json [--override hikvision_nvr_override.json]
      [--events hikvision_nvr_event_store.jsonl] [--vms-cameras cameras.json | --vms-url http://127.0.0.1:8099]
      [--vms-options vms_options.json] [--zone Asia/Jerusalem] [--date YYYY-MM-DD] [--nvr-utc-offset-minutes N]
      [--apply-aliases] [--keep DIR]
      [--json out.json] [--markdown out.md] [--export legacy_export.json]
  python scripts/migrate_legacy.py --backup <home-assistant-backup.tar | copy.zip | copy.tar.gz> --export legacy_export.json

LEGACY-MIGRATION-2550: `--backup` reads a whole (unprotected) Home Assistant backup or a ZIP / TAR of the legacy files with the
same reader Arx uses (smplwise_vms/backend/smplwise/services/legacy_source.py), and `--export` writes the small, SECRET-FREE
export document (no password, no PIN, hosts only as digests) that Arx's own import takes: POST /api/v1/migration/legacy/dry-run,
then /apply (system administrator, interactive session, typed confirm word, backup first, empty aliases only, audited). Prefer
that in-product apply to `--apply-aliases` (which has no backup step).
"""
from __future__ import annotations

import argparse
import datetime as dt
import http.client
import json
import re
import shutil
import socket
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

DEFAULT_ZONE = "Asia/Jerusalem"  # the product's default zone (settings › time.zone)
SECRET_KEYS = {"nvr_password", "app_pin", "technician_pin", "go2rtc_api_password"}
IP_RE = re.compile(r"^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$")

# legacy option -> where it goes in Arx. The target is typed so scripts/legacy_parity.py (C5) can verify it against the
# current Arx: `option:<key>` = an Arx add-on option (smplwise_vms/config.yaml, not a DEPRECATED transitional one),
# `connection:<field>` = Settings > Connections > NVR (CR-022: PUT /api/v1/nvr/connection, tested before it is saved,
# stored by Arx with the password encrypted; the add-on options are only a one-time first-start import),
# `setting:<key>` = an Arx setting, `secrets:<name>` = Settings > Connections > Secrets, `none` = no counterpart.
OPTION_MAP: list[tuple[str, str, str]] = [
    ("nvr_ip", "connection:host", "Settings > Connections > NVR - the same NVR host (a save is tested first; restart the add-on once)"),
    ("nvr_port", "connection:http_port", "Settings > Connections > NVR - the ISAPI HTTP port (90 on the lab NVR)"),
    ("nvr_rtsp_port", "connection:rtsp_port", "Settings > Connections > NVR - the RTSP port"),
    ("nvr_user", "connection:username", "Settings > Connections > NVR - prefer a dedicated NVR user; read-only is enough while the NVR-writes switch stays off"),
    ("nvr_password", "connection:password", "Settings > Connections > NVR - stored encrypted by Arx, never printed or returned (the nvr_password add-on option is a deprecated transitional field)"),
    ("go2rtc_url", "option:go2rtc_url", "Add-on option - the same go2rtc add-on; Arx uses only the smplwise_ stream namespace"),
    ("go2rtc_ingress_path", "none", "Not needed: Arx relays media through its own WebSocket, the browser never talks to go2rtc"),
    ("app_pin", "none", "Replaced by Home Assistant identity: every person signs in to HA; Arx grants roles per user"),
    ("technician_pin", "none", "Replaced by roles: system_admin (or a custom role) instead of a technician PIN"),
    ("pin_length", "none", "Not applicable (no PINs)"),
    ("session_minutes", "none", "Not applicable: sessions are Home Assistant's"),
    ("snapshot_seconds", "setting:snapshots.max_age_s", "Different meaning: Arx caches a snapshot up to N s (settings > media), the legacy refreshed every N s"),
    ("log_level", "option:log_level", "Add-on option"),
    ("event_search_debug", "none", "Not needed: Arx keeps its own events with ingest diagnostics (Settings > Connections)"),
]

# legacy feature -> Arx counterpart -> status (same / better / partial / replaced / missing / dropped); the full, checked table
# is docs/legacy/PARITY_MAP.json (scripts/legacy_parity.py check)
FEATURES: list[tuple[str, str, str]] = [
    ("Live grid (screens, picker, HD/SD)", "Live > all cameras + saved views; single camera main/sub", "same"),
    ("Recordings search, timeline, playback", "Investigate > recordings (timeline, seek generations, compare up to 4, slow motion, frame step)", "better"),
    ("Download / export MP4", "Investigate > exports (jobs, retention, hash) + evidence bundles", "better"),
    ("Snapshots", "Camera snapshots with cache (settings > media)", "same"),
    ("Events (disabled in the legacy)", "Investigate > event center: NVR alert stream + recording-derived + HA sensors; requires Notify Surveillance Center on the NVR for live alerts", "better"),
    ("Camera aliases", "Aliases on cameras (this tool can copy them)", "same"),
    ("Manual recording start/stop", "Camera > record start/stop behind the sensitive nvr.record.manual permission (an NVR write)", "same"),
    ("NVR reboot", "Settings > NVR system behind nvr.system.reboot with a typed confirmation", "same"),
    ("Camera (IPC) reboot", "No counterpart in Arx", "missing"),
    ("Storage: HDD list, SMART / bad-sector tests", "Settings > storage + NVR system (disks, S.M.A.R.T.); a SMART test behind nvr.storage.test; no bad-sector test", "partial"),
    ("Recorded days per month (daily distribution)", "No month summary; the recordings list is per day / range", "missing"),
    ("PIN gate + technician gate", "Home Assistant identity + Arx roles, custom roles with sensitive grants", "replaced"),
    ("Themes (dark / graphite / light)", "Arx designs and light / dark per user", "replaced"),
    ("Raw ISAPI proxy, go2rtc HTTP proxy, RTSP URL with credentials to the browser", "Not carried over (security, REUSE_MATRIX rows 10, 27, 28)", "dropped"),
    ("Floor maps, zones, spatial search, cases, rules, kiosk, Lovelace card", "New in Arx", "new"),
]


def mask_host(value: str | None) -> str:
    if not value:
        return "—"
    m = IP_RE.match(str(value).strip())
    if m:
        return f"[…].{m.group(4)}"
    return "[host]"


def load_json(path: Path | None) -> dict[str, Any]:
    if not path:
        return {}
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError) as exc:
        raise SystemExit(f"cannot read {path}: {exc}")


def count_jsonl(path: Path | None) -> dict[str, Any]:
    if not path or not Path(path).exists():
        return {"present": False, "rows": 0, "first": None, "last": None}
    rows = 0
    first = last = None
    for line in Path(path).read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except ValueError:
            continue  # the legacy store is JSON rows only; anything else is noise
        if not isinstance(row, dict):
            continue
        rows += 1
        stamp = row.get("storedAt")
        if stamp:
            first = first or stamp
            last = stamp
    return {"present": True, "rows": rows, "first": first, "last": last}


def zone_offsets(zone: str, on: dt.date) -> dict[str, Any]:
    """The installation zone's UTC offsets ON a date, from the IANA rules (review CD2-21: never a fixed number): the true offset of that
    day (DST included) and the zone's standard offset that day. Raises SystemExit for an unknown zone."""
    try:
        tz = ZoneInfo(zone)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise SystemExit(f"unknown time zone {zone!r}: {exc}")
    noon = dt.datetime(on.year, on.month, on.day, 12, tzinfo=tz)
    utc = noon.utcoffset() or dt.timedelta(0)
    dst = noon.dst() or dt.timedelta(0)
    return {"zone": zone, "date": on.isoformat(), "utc_offset_minutes": int(utc.total_seconds() // 60),
            "standard_offset_minutes": int((utc - dst).total_seconds() // 60), "dst": bool(dst)}


def legacy_auto_minutes(offsets: dict[str, Any]) -> int:
    """DEVICE QUIRK, kept apart from the time conversion (docs/legacy/KNOWN_QUIRKS.md T1): the NVR's `/ISAPI/System/time` localTime suffix
    is the zone's STANDARD offset even during DST, and the legacy 'auto' offset was read from that suffix. So what 'auto' resolved to is
    the standard offset of the zone on the date - not the true offset of that day."""
    return int(offsets["standard_offset_minutes"])


def effective_offset(override: dict[str, Any], nvr_utc_offset_minutes: int) -> dict[str, Any]:
    mode = str(override.get("recording_display_offset_mode", "auto_plus_manual") or "auto_plus_manual")
    if mode not in ("auto", "manual", "auto_plus_manual"):
        mode = "auto_plus_manual"
    direction = str(override.get("recording_display_offset_direction", "add") or "add")
    try:
        minutes = abs(int(override.get("recording_display_offset_minutes", 0) or 0))
    except (TypeError, ValueError):
        minutes = 0
    manual = minutes if direction == "add" else -minutes
    auto = nvr_utc_offset_minutes if mode in ("auto", "auto_plus_manual") else 0
    manual_part = manual if mode in ("manual", "auto_plus_manual") else 0
    eff = auto + manual_part
    return {"mode": mode, "direction": direction, "minutes": minutes, "auto_minutes": auto, "manual_minutes": manual_part, "effective_minutes": eff}


def fetch_vms(vms_url: str, dev_user: str | None) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    def get(path: str) -> Any:
        req = urllib.request.Request(vms_url.rstrip("/") + path, headers={"X-SW-Dev-User": dev_user} if dev_user else {})
        with urllib.request.urlopen(req, timeout=30) as r:  # noqa: S310 - local VMS
            return json.loads(r.read().decode("utf-8"))

    cams = get("/api/v1/cameras")
    settings = get("/api/v1/settings").get("settings", {})
    return cams.get("cameras", []), settings


def plan_cameras(override: dict[str, Any], vms_cameras: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[str]]:
    names = override.get("camera_names") or {}
    if not isinstance(names, dict):
        names = {}
    by_channel: dict[int, dict[str, Any]] = {}
    for c in vms_cameras:
        try:
            by_channel[int(c.get("channel"))] = c
        except (TypeError, ValueError):
            continue
    rows: list[dict[str, Any]] = []
    warnings: list[str] = []
    for key, name in sorted(names.items(), key=lambda kv: (0, int(str(kv[0]).strip())) if str(kv[0]).strip().isdigit() else (1, 0)):
        try:
            ch = int(str(key).strip())
        except ValueError:
            warnings.append(f"legacy camera alias with a non-numeric channel key: {key!r}")
            continue
        cam = by_channel.get(ch)
        if cam is None:
            rows.append({"channel": ch, "legacy_alias": str(name), "vms_camera_id": None, "vms_name": None, "vms_alias": None, "action": "no_vms_camera", "note": "no VMS camera on this channel yet — run 'סנכרון מה־NVR' first"})
            continue
        vms_alias = cam.get("alias") or None
        if vms_alias and vms_alias != str(name):
            action, note = "keep_vms_alias", f"the VMS already has a different alias ({vms_alias}); kept — use --force-aliases to overwrite"
        elif vms_alias == str(name):
            action, note = "same", "already identical"
        else:
            action, note = "set_alias", "the legacy alias would be copied to the VMS camera"
        rows.append({"channel": ch, "legacy_alias": str(name), "vms_camera_id": cam.get("id"), "vms_name": cam.get("name_source") or cam.get("name"), "vms_alias": vms_alias, "action": action, "note": note})
    known = {r["channel"] for r in rows}
    for ch, cam in sorted(by_channel.items()):
        if ch not in known:
            rows.append({"channel": ch, "legacy_alias": None, "vms_camera_id": cam.get("id"), "vms_name": cam.get("name_source") or cam.get("name"), "vms_alias": cam.get("alias") or None, "action": "vms_only", "note": "discovered by the VMS, no legacy alias"})
    return rows, warnings


def _may_have_landed(exc: BaseException) -> bool:
    """FIX-CORE3-2571 (CD3-17): did the PATCH possibly reach the server? A refused connection or a name that does not resolve never
    sent it; a time-out, a reset or a broken HTTP exchange may have been applied."""
    reason = getattr(exc, "reason", exc)  # URLError wraps the cause
    if isinstance(reason, (ConnectionRefusedError, socket.gaierror)):
        return False
    return isinstance(reason, (TimeoutError, ConnectionError, http.client.HTTPException)) or isinstance(exc, http.client.HTTPException)


def apply_aliases(rows: list[dict[str, Any]], vms_url: str, dev_user: str | None, force: bool = False) -> list[dict[str, Any]]:
    """VMS-local writes only: PATCH /api/v1/cameras/{id} with the legacy alias (never the NVR). Review CD2-21: each camera is judged on its
    own - an HTTP or network error is a `failed` row (the HTTP status or the error class, never a response body) and the next camera is
    still tried; an interrupt (Ctrl+C) stops the writes: the request in flight is `unknown` (it may have been applied - re-read that alias) and the rest are
    `not_attempted`; a time-out or broken exchange after the request left is `unknown` too, never `failed`. The caller always writes the report, so what
    was already written is never lost. The aliases before the write are in each row's `before` (and the report's `cameras[].vms_alias`)."""
    done: list[dict[str, Any]] = []
    todo = [r for r in rows if r["action"] == "set_alias" or (force and r["action"] == "keep_vms_alias")]
    for i, r in enumerate(todo):
        row = {"channel": r["channel"], "camera_id": r["vms_camera_id"], "alias": r["legacy_alias"], "before": r.get("vms_alias")}
        body = json.dumps({"alias": r["legacy_alias"]}).encode("utf-8")
        req = urllib.request.Request(vms_url.rstrip("/") + f"/api/v1/cameras/{r['vms_camera_id']}", data=body, method="PATCH", headers={"Content-Type": "application/json", **({"X-SW-Dev-User": dev_user} if dev_user else {})})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:  # noqa: S310 - local VMS
                done.append({**row, "status": resp.status, "result": "written"})
        except urllib.error.HTTPError as exc:
            done.append({**row, "status": exc.code, "result": "failed", "error": f"http_{exc.code}"})
        except (urllib.error.URLError, OSError, ValueError, http.client.HTTPException) as exc:
            done.append({**row, "status": None, "result": "unknown" if _may_have_landed(exc) else "failed", "error": type(exc).__name__})
        except KeyboardInterrupt:
            done.append({**row, "status": None, "result": "unknown", "error": "interrupted"})
            done.extend({"channel": x["channel"], "camera_id": x["vms_camera_id"], "alias": x["legacy_alias"], "before": x.get("vms_alias"), "status": None,
                         "result": "not_attempted", "error": "interrupted"} for x in todo[i + 1:])
            break
    return done


def build_report(options: dict[str, Any], override: dict[str, Any], events: dict[str, Any], vms_cameras: list[dict[str, Any]] | None, vms_settings: dict[str, Any] | None, vms_options: dict[str, Any] | None, nvr_utc_offset_minutes: int | None = None,
                 zone: str = DEFAULT_ZONE, on: dt.date | None = None) -> dict[str, Any]:
    warnings: list[str] = []
    # effective legacy connection = options + override (the override wins, like the legacy did)
    eff = dict(options)
    for k in ("nvr_ip", "nvr_port", "nvr_rtsp_port", "nvr_user", "nvr_password"):
        if k in override and str(override.get(k) or "").strip():
            eff[k] = override[k]
    opt_rows = []
    for legacy_key, vms_key, note in OPTION_MAP:
        present = legacy_key in eff
        value: Any
        if legacy_key in SECRET_KEYS:
            value = "set" if str(eff.get(legacy_key) or "").strip() else "empty"
        elif legacy_key == "nvr_ip":
            value = mask_host(eff.get(legacy_key))
        elif legacy_key == "go2rtc_url":
            value = "set" if eff.get(legacy_key) else "empty"
        else:
            value = eff.get(legacy_key)
        opt_rows.append({"legacy": legacy_key, "present": present, "value": value, "vms": vms_key, "note": note})  # vms_key is typed (OPTION_MAP)
    nvr = {"host": mask_host(eff.get("nvr_ip")), "http_port": eff.get("nvr_port"), "rtsp_port": eff.get("nvr_rtsp_port"), "user": eff.get("nvr_user"), "password": "set" if str(eff.get("nvr_password") or "").strip() else "empty"}
    if vms_options:
        same_host = str(vms_options.get("nvr_host", "")).strip() == str(eff.get("nvr_ip", "")).strip()
        same_ports = int(vms_options.get("nvr_http_port", 0) or 0) == int(eff.get("nvr_port", 0) or 0) and int(vms_options.get("nvr_rtsp_port", 0) or 0) == int(eff.get("nvr_rtsp_port", 0) or 0)
        nvr["vms_same_host"] = same_host
        nvr["vms_same_ports"] = same_ports
        if not same_host:
            warnings.append("the VMS points at a different NVR host than the legacy add-on")
        if not same_ports:
            warnings.append("the VMS uses different NVR ports than the legacy add-on")
    offsets = zone_offsets(zone, on or dt.datetime.now(dt.timezone.utc).date())
    auto_given = nvr_utc_offset_minutes is not None
    time_info = effective_offset(override, int(nvr_utc_offset_minutes) if auto_given else legacy_auto_minutes(offsets))
    time_info.update(offsets)
    time_info["auto_source"] = ("given (--nvr-utc-offset-minutes)" if auto_given
                                else "the zone's standard offset on the date (device quirk: KNOWN_QUIRKS T1, the NVR reports standard time)")
    time_info["vms"] = "the VMS shows the NVR's wall-clock times as they are, in settings › time.zone" + (f" ({vms_settings.get('time.zone')})" if vms_settings else "") + " — no display offset (T014)"
    if time_info["effective_minutes"] != 0:
        warnings.append(f"the legacy displayed recordings shifted by {time_info['effective_minutes']:+d} minutes; the VMS does not shift — confirm one known event's time on both before the switch")
    cameras, cam_warnings = plan_cameras(override, vms_cameras or [])
    warnings.extend(cam_warnings)
    pins = {
        "app_pin": "set" if str(options.get("app_pin") or "").strip() else "empty",
        "technician_pin": "set" if str(options.get("technician_pin") or "").strip() else "empty",
        "vms": "one Home Assistant user per person (HA › Settings › People); the first VMS admin is the add-on option bootstrap_admin_username; then הגדרות › משתמשים והרשאות: viewer / operator per floor or installation, site_admin for delegation, custom roles for door.unlock / alarm.disarm / video.export",
        "recommended": ["viewer at the installation for everyone who only watched with the shared PIN", "operator where people acknowledged events or exported video", "system_admin for the technician PIN holder"],
    }
    manual = override.get("manual_recording") or []
    manual_info = {"rows": len(manual) if isinstance(manual, list) else 0, "vms": "not migrated - Arx has manual recording (camera > record, behind nvr.record.manual) but a legacy row is a running NVR command with a legacy auto-stop timer; stop it in the legacy UI before the cutover"}
    if manual_info["rows"]:
        warnings.append(f"{manual_info['rows']} manual-recording rows in the legacy override: stop them in the legacy UI before stopping the legacy add-on (its auto-stop timer dies with it and the NVR would keep recording)")
    events_info = {**events, "vms": "not imported - Arx derives motion events from recordings and stores NVR alerts itself; the legacy JSONL stays in /config as an archive"}
    # the staged plan in full: docs/operations/LEGACY_MIGRATION_PLAN.md (T070)
    rollout = [
        "1. Keep the legacy add-on installed and running; install SmplWise Arx next to it (different slug, different Ingress panel).",
        "2. In Arx: Settings > Connections > NVR - the same NVR (tested before saving), the same go2rtc; restart the add-on once. Turn the NVR-writes switch OFF for the shadow period.",
        "3. Run this dry run; fix what it flags (missing cameras -> sync from the NVR; aliases -> --apply-aliases; time -> confirm one known event).",
        "4. Shadow period: both add-ons run; compare a day of recordings, a known event time, the live wall and one export in both; nothing on the NVR changes.",
        "5. Give people HA users and Arx roles; stop running legacy manual recordings; stop the legacy add-on (do not uninstall) once the owner confirms parity.",
        "6. Decommission only on written approval, after an Arx project backup and a Home Assistant backup that includes the legacy add-on - keep /config/hikvision_nvr_override.json and the event store as archive.",
    ]
    rollback = [
        "Start the legacy add-on again (its options and /config files are untouched by the migration; the legacy go2rtc streams hik_ch* / pb_* are outside the Arx namespace and never touched).",
        "Arx can stay installed and stopped; a pre-upgrade backup of the Arx project exists in /data/backups for every version step.",
    ]
    return {
        "schema": "smplwise-migration-dry-run/1",
        "generated_at": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "source": {"options_keys": sorted(options.keys()), "override_keys": sorted(k for k in override.keys()), "legacy_version": "1.5.27"},
        "nvr": nvr,
        "options": opt_rows,
        "cameras": cameras,
        "time": time_info,
        "users": pins,
        "manual_recording": manual_info,
        "events": events_info,
        "features": [{"legacy": a, "vms": b, "status": c} for a, b, c in FEATURES],
        "rollout": rollout,
        "rollback": rollback,
        "writes": {"nvr": "none", "vms": "only camera aliases, and only with --apply-aliases"},
        "warnings": warnings,
    }


def to_markdown(rep: dict[str, Any]) -> str:
    L: list[str] = []
    L.append(f"# Migration dry run — legacy Hikvision NVR Panel {rep['source']['legacy_version']} → SmplWise Arx")
    L.append(f"Generated {rep['generated_at']} · schema {rep['schema']} · NVR writes: {rep['writes']['nvr']} · VMS writes: {rep['writes']['vms']}")
    L.append("")
    if rep["warnings"]:
        L.append("## Warnings")
        L.extend(f"- {w}" for w in rep["warnings"])
        L.append("")
    n = rep["nvr"]
    L.append("## NVR connection")
    L.append(f"- host {n['host']} · HTTP {n['http_port']} · RTSP {n['rtsp_port']} · user `{n['user']}` · password {n['password']}")
    if "vms_same_host" in n:
        L.append(f"- VMS points at the same host: {'yes' if n['vms_same_host'] else 'NO'} · same ports: {'yes' if n['vms_same_ports'] else 'NO'}")
    L.append("")
    L.append("## Options → VMS")
    L.append("| legacy option | present | value | VMS | note |")
    L.append("|---|---|---|---|---|")
    for o in rep["options"]:
        L.append(f"| {o['legacy']} | {'yes' if o['present'] else 'no'} | {o['value'] if o['value'] is not None else '—'} | {o['vms']} | {o['note']} |")
    L.append("")
    L.append("## Cameras (by channel)")
    L.append("| channel | legacy alias | VMS camera | VMS alias | action | note |")
    L.append("|---|---|---|---|---|---|")
    for c in rep["cameras"]:
        L.append(f"| {c['channel']} | {c['legacy_alias'] or '—'} | {c['vms_name'] or '—'} | {c['vms_alias'] or '—'} | {c['action']} | {c['note']} |")
    L.append("")
    t = rep["time"]
    L.append("## Time")
    L.append(f"- legacy display offset: mode `{t['mode']}`, direction `{t['direction']}`, {t['minutes']} min → auto {t['auto_minutes']:+d} + manual {t['manual_minutes']:+d} = **{t['effective_minutes']:+d} min**")
    if "zone" in t:
        L.append(f"- zone {t['zone']} on {t['date']}: UTC{t['utc_offset_minutes']:+d} min ({'daylight saving' if t['dst'] else 'standard time'}; standard UTC{t['standard_offset_minutes']:+d} min) · legacy auto = {t['auto_source']}")
    L.append(f"- {t['vms']}")
    L.append("")
    u = rep["users"]
    L.append("## People and roles")
    L.append(f"- legacy: shared app PIN {u['app_pin']}, technician PIN {u['technician_pin']}")
    L.append(f"- VMS: {u['vms']}")
    L.extend(f"  - {r}" for r in u["recommended"])
    L.append("")
    if rep.get("applied_aliases"):
        L.append("## Alias writes")
        L.append("| channel | alias | before | result | detail |")
        L.append("|---|---|---|---|---|")
        for a in rep["applied_aliases"]:
            L.append(f"| {a['channel']} | {a['alias']} | {a.get('before') or '—'} | {a.get('result', 'written')} | {a.get('error') or a.get('status') or ''} |")
        L.append("")
    L.append("## Not migrated")
    L.append(f"- manual recording rows: {rep['manual_recording']['rows']} — {rep['manual_recording']['vms']}")
    e = rep["events"]
    L.append(f"- legacy event store: {'present' if e['present'] else 'absent'}, {e['rows']} rows{f' ({e['first']} … {e['last']})' if e.get('first') else ''} — {e['vms']}")
    L.append("")
    L.append("## Feature parity")
    L.append("| legacy | VMS | status |")
    L.append("|---|---|---|")
    for f in rep["features"]:
        L.append(f"| {f['legacy']} | {f['vms']} | {f['status']} |")
    L.append("")
    L.append("## Rollout")
    L.extend(f"- {s}" for s in rep["rollout"])
    L.append("")
    L.append("## Rollback")
    L.extend(f"- {s}" for s in rep["rollback"])
    L.append("")
    return "\n".join(L)


def legacy_reader() -> Any:
    """Arx's own reader of the legacy files (standard library only), loaded from the add-on source."""
    import importlib.util

    path = Path(__file__).resolve().parents[1] / "smplwise_vms" / "backend" / "smplwise" / "services" / "legacy_source.py"
    spec = importlib.util.spec_from_file_location("smplwise_legacy_source", path)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    sys.modules.setdefault("smplwise_legacy_source", mod)
    spec.loader.exec_module(mod)
    return mod


def write_export(src: Any, out: Path) -> None:
    out.write_text(json.dumps(src.to_export(), ensure_ascii=False, indent=1), encoding="utf-8")


def backup_export(path: Path, out: Path | None) -> int:
    """Read a backup / archive copy and print what was found; with `out`, write the secret-free export Arx's import takes."""
    reader = legacy_reader()
    try:
        src = reader.read_path(path)
    except reader.SourceError as exc:
        print(f"cannot read {path.name}: {exc.code}", file=sys.stderr)
        return 2
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
    except AttributeError:
        pass
    names = src.override.get("camera_names") if isinstance(src.override.get("camera_names"), dict) else {}
    print(f"# Legacy copy - {src.container}, version {src.legacy_version or 'unknown'}, sha256 {src.sha256[:16]}...")
    print(f"- found: {', '.join(src.found) or 'nothing'}; camera names: {len(names)}; event rows: {src.events.get('rows', 0)}")
    print(f"- secrets present (values never read out): {', '.join(k for k, v in sorted(src.secrets_present.items()) if v) or 'none'}")
    if src.warnings:
        print(f"- warnings: {', '.join(src.warnings)}")
    if out:
        write_export(src, out)
        print(f"- export written: {out.name} (upload it to Arx's legacy import: dry run first, then apply)")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--options", help="legacy add-on options.json (or use --backup)")
    ap.add_argument("--backup", help="a Home Assistant backup, or a ZIP / TAR / JSON copy of the legacy files (read with Arx's own reader)")
    ap.add_argument("--export", help="write the secret-free export document for Arx's import here")
    ap.add_argument("--override", help="legacy /config/hikvision_nvr_override.json")
    ap.add_argument("--events", help="legacy /config/hikvision_nvr_event_store.jsonl")
    ap.add_argument("--vms-cameras", help="a saved GET /api/v1/cameras response (offline comparison)")
    ap.add_argument("--vms-url", help="a running VMS to compare with (and to write aliases to with --apply-aliases)")
    ap.add_argument("--vms-dev-user", help="X-SW-Dev-User for a developer backend")
    ap.add_argument("--vms-options", help="the VMS add-on options.json (host / port comparison; never printed)")
    ap.add_argument("--zone", default=DEFAULT_ZONE, help=f"the installation's IANA time zone (default {DEFAULT_ZONE}, as Arx's settings › time.zone)")
    ap.add_argument("--date", type=dt.date.fromisoformat, default=None, help="the date the offsets are computed for, YYYY-MM-DD (default: today, UTC)")
    ap.add_argument("--nvr-utc-offset-minutes", type=int, default=None,
                    help="what the legacy 'auto' offset resolved to; default: derived from --zone on --date (the zone's standard offset, KNOWN_QUIRKS T1)")
    ap.add_argument("--apply-aliases", action="store_true", help="write empty VMS camera aliases from the legacy names (VMS-local)")
    ap.add_argument("--force-aliases", action="store_true", help="with --apply-aliases: overwrite differing VMS aliases too")
    ap.add_argument("--keep", help="copy the legacy files into this directory as an archive before anything else")
    ap.add_argument("--json", help="write the report as JSON here")
    ap.add_argument("--markdown", help="write the report as Markdown here (default: print)")
    args = ap.parse_args(argv)
    if not args.options and not args.backup:
        ap.error("--options or --backup is required")
    if args.backup:
        return backup_export(Path(args.backup), Path(args.export) if args.export else None)
    if args.export:
        write_export(legacy_reader().read_parts(options=Path(args.options).read_bytes(),
                                                override=Path(args.override).read_bytes() if args.override else None,
                                                events=Path(args.events).read_bytes() if args.events and Path(args.events).exists() else None),
                     Path(args.export))

    options = load_json(Path(args.options))
    override = load_json(Path(args.override)) if args.override else {}
    events = count_jsonl(Path(args.events)) if args.events else {"present": False, "rows": 0, "first": None, "last": None}
    if args.keep:
        keep = Path(args.keep) / f"legacy-{dt.datetime.now().strftime('%Y%m%d-%H%M%S')}"
        keep.mkdir(parents=True, exist_ok=True)
        for src in (args.options, args.override, args.events):
            if src and Path(src).exists():
                shutil.copy2(src, keep / Path(src).name)
    vms_cameras: list[dict[str, Any]] | None = None
    vms_settings: dict[str, Any] | None = None
    if args.vms_cameras:
        data = load_json(Path(args.vms_cameras))
        vms_cameras = data.get("cameras", []) if isinstance(data, dict) else []
    elif args.vms_url:
        vms_cameras, vms_settings = fetch_vms(args.vms_url, args.vms_dev_user)
    vms_options = load_json(Path(args.vms_options)) if args.vms_options else None
    rep = build_report(options, override, events, vms_cameras, vms_settings, vms_options, args.nvr_utc_offset_minutes, zone=args.zone, on=args.date)
    rc = 0
    if args.apply_aliases:
        if not args.vms_url:
            raise SystemExit("--apply-aliases needs --vms-url")
        rep["applied_aliases"] = applied = apply_aliases(rep["cameras"], args.vms_url, args.vms_dev_user, force=args.force_aliases)
        n = {k: sum(1 for a in applied if a.get("result") == k) for k in ("written", "failed", "unknown", "not_attempted")}
        rep["writes"]["vms"] = f"{n['written']} camera aliases written" + "".join(f", {v} {k.replace('_', ' ')}" for k, v in n.items() if k != "written" and v)
        if n["failed"] or n["not_attempted"] or n["unknown"]:
            rep["warnings"].append(f"alias writes incomplete: {n['failed']} failed, {n['unknown']} unknown (the request may have been applied - re-read those aliases), {n['not_attempted']} not attempted - see 'Alias writes'; a re-run writes only the aliases still empty")
            rc = 130 if n["not_attempted"] else 1
    md = to_markdown(rep)
    if args.json:
        Path(args.json).write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.markdown:
        Path(args.markdown).write_text(md, encoding="utf-8")
    else:
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
        except AttributeError:
            pass
        print(md)
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
