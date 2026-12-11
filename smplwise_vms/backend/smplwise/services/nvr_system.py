"""Owner-approved NVR system writes (0.1.71): clock / NTP (D2), OSD and channel name (D1), alarm outputs (A3),
disk S.M.A.R.T. test (C3) and reboot (D3); the VMS-side connection edit (D4) moved to services/connection_store.py and
routers/nvr_connection.py with CR-022 (stored in Arx, no Supervisor options write). Every device write goes through the
change log in `nvr_write` (GET → mutate → PUT → verify, audited); one-shot commands (pulse, test, reboot, clock)
are recorded without a "before" document, so they cannot be rolled back by mistake."""
from __future__ import annotations

import datetime as dt
import html
import re
import sqlite3
import threading
import time
from typing import Any

import httpx
from zoneinfo import ZoneInfo

from ..audit import audit
from ..config import Settings
from ..errors import ApiError
from .nvr import _client, _get
from .nvr_write import NOT_SENT_TRANSPORT_ERRORS as NOT_SENT_TRANSPORT_ERRORS, _put, _record, apply_change, put_outcome_unknown  # re-exported (FIX-NVR-PULSE-2560 name)
from ..error_text import tpl
from ..recorder_scope import PRIMARY
from ..sysnote import note as sysnote
from ..test_reset import register_reset

TIME_PATH = "/ISAPI/System/time"
NTP_PATH = "/ISAPI/System/time/ntpServers/1"
IO_OUTPUTS = "/ISAPI/System/IO/outputs"
HDD_LIST = "/ISAPI/ContentMgmt/Storage/hdd"
REBOOT_PATH = "/ISAPI/System/reboot"
CLOCK_VERIFY_S = 120  # a clock write that leaves the device further off than this is reported as failed
XMLNS = 'xmlns="http://www.hikvision.com/ver20/XMLSchema"'


# ---------------------------------------------------------------- XML helpers

def tag(xml: str, name: str) -> str | None:
    m = re.search(rf"<{name}(?:\s[^>]*)?>(.*?)</{name}>", xml, re.S)
    return m.group(1).strip() if m else None


def set_tag(xml: str, name: str, value: str) -> str:
    """Replace the first <name>…</name>; the document is returned unchanged when the tag is missing."""
    return re.sub(rf"(<{name}(?:\s[^>]*)?>)(.*?)(</{name}>)", lambda m: m.group(1) + html.escape(value, quote=False) + m.group(3), xml, count=1, flags=re.S)


def set_in_block(xml: str, block: str, name: str, value: str) -> str:
    """Replace <name> inside the first <block>…</block> only (OSD overlays keep several `enabled` tags)."""
    m = re.search(rf"<{block}(?:\s[^>]*)?>.*?</{block}>", xml, re.S)
    if not m:
        return xml
    return xml[: m.start()] + set_tag(m.group(0), name, value) + xml[m.end():]


def blocks(xml: str, name: str) -> list[str]:
    return re.findall(rf"<{name}(?:\s[^>]*)?>.*?</{name}>", xml, re.S)


# ---------------------------------------------------------------- D2: clock and NTP

def device_instant(local: str | None, tz: ZoneInfo | None = None) -> dt.datetime | None:
    """The instant an NVR's `localTime` stands for. Hikvision reports the WALL clock (already moved by its own summer
    time rule) but tags it with the zone's STANDARD offset, e.g. `12:04:09+02:00` at 12:04 in Israel in September
    (+03:00). Taken literally that is an hour ahead of the real time (+3599 s of drift). When the installation zone is known and the tag is that zone's
    standard or current offset, the digits are read as the zone's wall clock; any other tag (a device set to another
    zone) is honoured as written, and a naive value is the zone's wall clock (UTC without a zone)."""
    if not local:
        return None
    try:
        d = dt.datetime.fromisoformat(local.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if tz is None:
        return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
    wall = d.replace(tzinfo=tz)
    if d.tzinfo is None:
        return wall
    off = d.utcoffset()
    cur = wall.utcoffset()
    std = cur - (wall.dst() or dt.timedelta(0)) if cur is not None else None
    return wall if off in (cur, std) else d


_parse_device_time = device_instant  # the previous name; the zone is optional


def time_status(settings: Settings, *, client: httpx.Client | None = None, now: dt.datetime | None = None, tz: ZoneInfo | None = None) -> dict[str, Any]:
    """The NVR clock as it reports it, its drift from this server's clock, and the first NTP server."""
    own = client is None
    c = client or _client(settings)
    try:
        t = _get(c, TIME_PATH)
        try:
            n = _get(c, NTP_PATH)
        except ApiError:
            n = ""
    finally:
        if own:
            c.close()
    local = tag(t, "localTime")
    device = device_instant(local, tz)
    ref = now or dt.datetime.now(dt.timezone.utc)
    drift = round((device - ref).total_seconds()) if device else None
    return {
        "mode": tag(t, "timeMode"), "local_time": local, "time_zone": tag(t, "timeZone"), "windows_zone": tag(t, "windowsZone"), "drift_s": drift,
        "ntp": {"host": tag(n, "hostName") or tag(n, "ipAddress"), "port": int(tag(n, "portNo") or 123), "interval_min": int(tag(n, "synchronizeInterval") or 0)} if n else None,
    }


def time_document(xml: str, *, mode: str | None, at: dt.datetime | None, tz: ZoneInfo | None = None) -> str:
    """Set the mode and / or the clock. The clock is written the way the device reports it: the wall clock in the
    installation zone (summer time included) when `tz` is given and the device's tag is that zone's standard or
    current offset, otherwise the device's own offset applied to UTC (taken from its localTime)."""
    out = xml
    if mode:
        out = set_tag(out, "timeMode", mode)
    if at:
        current = device_instant(tag(xml, "localTime"))
        offset = current.utcoffset() if current else dt.timedelta(0)
        stamp = tag(xml, "localTime")
        try:
            parsed_stamp = dt.datetime.fromisoformat(stamp.strip().replace("Z", "+00:00")) if stamp else None
        except ValueError:  # an unreadable clock value: fall back to UTC digits, never a 500
            parsed_stamp = None
        tag_offset = parsed_stamp.utcoffset() if parsed_stamp else None
        if tz is not None and parsed_stamp is not None and tag_offset is None:
            # no offset reported: the read treats the value as the zone's wall clock, so write it the same way
            out = set_tag(out, "localTime", at.astimezone(tz).strftime("%Y-%m-%dT%H:%M:%S"))
            return out
        if tz is not None and tag_offset is not None and device_instant(stamp, tz) != current:
            wall = at.astimezone(tz).replace(tzinfo=None)  # the zone's wall clock, tagged with the device's own offset
            offset = tag_offset
        else:
            wall = (at.astimezone(dt.timezone.utc) + (offset or dt.timedelta(0))).replace(tzinfo=None)
        local = wall.replace(tzinfo=dt.timezone(offset or dt.timedelta(0)))
        out = set_tag(out, "localTime", local.strftime("%Y-%m-%dT%H:%M:%S%z")[:-2] + ":" + local.strftime("%z")[-2:])
    return out


def sync_clock(settings: Settings, conn: sqlite3.Connection, principal: Any, *, mode: str | None = None, request_id: str | None = None,
               client: httpx.Client | None = None, now: dt.datetime | None = None, tz: ZoneInfo | None = None) -> dict[str, Any]:
    """Write this server's time to the NVR (manual mode for the write), then put the mode back (NTP stays NTP)."""
    own = client is None
    c = client or _client(settings)
    try:
        before_mode = tag(_get(c, TIME_PATH), "timeMode") or "manual"
        at = now or dt.datetime.now(dt.timezone.utc)
        rec = apply_change(settings, conn, principal, kind="time", permission="nvr.config.time", target="clock", path=TIME_PATH,
                           mutate=lambda x: time_document(x, mode="manual", at=at, tz=tz), note=sysnote("nvr.clock_sync"), request_id=request_id, client=c, keep_before=False)
        # read the clock back: the write's encoding (wall clock under the device's own offset tag) is inferred from how the
        # device reports its time, so a device that reads the tag literally would end up an hour off - say so instead of
        # leaving it unseen (a check against the real time only when the caller did not fix `now`)
        drift = None
        if now is None:
            try:
                drift = time_status(settings, client=c, tz=tz).get("drift_s")
            except ApiError:
                drift = None
        final = mode or before_mode
        if final != "manual":
            apply_change(settings, conn, principal, kind="time", permission="nvr.config.time", target="time-mode", path=TIME_PATH,
                         mutate=lambda x: time_document(x, mode=final, at=None), note=sysnote("nvr.clock_mode", mode=final), request_id=request_id, client=c, keep_before=False)
        if drift is not None and abs(drift) > CLOCK_VERIFY_S:
            audit(conn, actor=principal, action="nvr.clock.verify_failed", decision="denied", resource_type="nvr", resource_id="clock", request_id=request_id, details={"drift_s": drift})
            raise ApiError(502, "clock_verify_failed", tpl("אחרי הסנכרון שעון ה־NVR סוטה ב־{drift} שניות. בדקו את השעון במסך המערכת; במצב NTP הוא יתוקן בסנכרון הבא.", drift=drift), details={"drift_s": drift})
    finally:
        if own:
            c.close()
    return rec


def set_time_mode(settings: Settings, conn: sqlite3.Connection, principal: Any, *, mode: str, request_id: str | None = None, client: httpx.Client | None = None) -> dict[str, Any]:
    return apply_change(settings, conn, principal, kind="time", permission="nvr.config.time", target="time-mode", path=TIME_PATH,
                        mutate=lambda x: time_document(x, mode=mode, at=None), note=sysnote("nvr.clock_mode", mode=mode), request_id=request_id, client=client, keep_before=False)


def ntp_document(xml: str, *, host: str, port: int, interval_min: int | None) -> str:
    is_ip = bool(re.fullmatch(r"(\d{1,3}\.){3}\d{1,3}", host))
    out = set_tag(xml, "addressingFormatType", "ipaddress" if is_ip else "hostname")
    out = set_tag(out, "ipAddress" if is_ip else "hostName", host)
    out = set_tag(out, "portNo", str(port))
    if interval_min:
        out = set_tag(out, "synchronizeInterval", str(interval_min))
    return out


def set_ntp(settings: Settings, conn: sqlite3.Connection, principal: Any, *, host: str, port: int = 123, interval_min: int | None = None,
            request_id: str | None = None, client: httpx.Client | None = None) -> dict[str, Any]:
    return apply_change(settings, conn, principal, kind="time", permission="nvr.config.time", target="ntp", path=NTP_PATH,
                        mutate=lambda x: ntp_document(x, host=host, port=port, interval_min=interval_min), note=sysnote("nvr.ntp", host=host), request_id=request_id, client=client)


# ---------------------------------------------------------------- D1: OSD and channel name

def overlays_path(channel: int) -> str:
    return f"/ISAPI/System/Video/inputs/channels/{channel}/overlays"


def proxy_channel_path(channel: int) -> str:
    return f"/ISAPI/ContentMgmt/InputProxy/channels/{channel}"


def osd_status(settings: Settings, channel: int, *, client: httpx.Client | None = None) -> dict[str, Any]:
    own = client is None
    c = client or _client(settings)
    try:
        o = _get(c, overlays_path(channel))
        try:
            p = _get(c, proxy_channel_path(channel))
        except ApiError:
            p = ""
    finally:
        if own:
            c.close()
    name_block = next(iter(blocks(o, "channelNameOverlay")), "")
    dt_block = next(iter(blocks(o, "DateTimeOverlay")), "")
    return {
        "nvr_name": html.unescape(tag(p, "name") or "") if p else None,
        "screen": {"width": int(tag(o, "normalizedScreenWidth") or 0), "height": int(tag(o, "normalizedScreenHeight") or 0)},
        "channel_name": {"enabled": tag(name_block, "enabled") == "true", "x": int(tag(name_block, "positionX") or 0), "y": int(tag(name_block, "positionY") or 0)} if name_block else None,
        "datetime": {"enabled": tag(dt_block, "enabled") == "true", "x": int(tag(dt_block, "positionX") or 0), "y": int(tag(dt_block, "positionY") or 0),
                     "date_style": tag(dt_block, "dateStyle"), "time_style": tag(dt_block, "timeStyle"), "display_week": tag(dt_block, "displayWeek") == "true"} if dt_block else None,
    }


DATE_STYLES = ("MM-DD-YYYY", "DD-MM-YYYY", "YYYY-MM-DD", "MM/DD/YYYY", "DD/MM/YYYY", "YYYY/MM/DD")


def osd_document(xml: str, *, name_enabled: bool | None, datetime_enabled: bool | None, date_style: str | None, time_style: str | None, display_week: bool | None) -> str:
    out = xml
    if name_enabled is not None:
        out = set_in_block(out, "channelNameOverlay", "enabled", "true" if name_enabled else "false")
    if datetime_enabled is not None:
        out = set_in_block(out, "DateTimeOverlay", "enabled", "true" if datetime_enabled else "false")
    if date_style:
        out = set_in_block(out, "DateTimeOverlay", "dateStyle", date_style)
    if time_style:
        out = set_in_block(out, "DateTimeOverlay", "timeStyle", time_style)
    if display_week is not None:
        out = set_in_block(out, "DateTimeOverlay", "displayWeek", "true" if display_week else "false")
    return out


def set_channel_name(settings: Settings, conn: sqlite3.Connection, principal: Any, channel: int, name: str, *, request_id: str | None = None,
                     client: httpx.Client | None = None, camera_id: str | None = None) -> dict[str, Any]:
    """The camera's name on the NVR (and so on its OSD) becomes the VMS name; the InputProxy document is written back as read.
    `camera_id` (VIDEO-SECFIX-2520): recorded on the change row, so its undo keeps the camera scope."""
    return apply_change(settings, conn, principal, kind="osd", permission="nvr.config.osd", target=f"name-{channel}", path=proxy_channel_path(channel),
                        mutate=lambda x: set_tag(x, "name", name), note=sysnote("nvr.channel_name", channel=channel, name=name), request_id=request_id, client=client, camera_id=camera_id)


# ---------------------------------------------------------------- A3: alarm outputs

def alarm_outputs(settings: Settings, *, client: httpx.Client | None = None) -> list[dict[str, Any]]:
    own = client is None
    c = client or _client(settings)
    try:
        xml = _get(c, IO_OUTPUTS)
    finally:
        if own:
            c.close()
    out = []
    for b in blocks(xml, "IOOutputPort"):
        oid = tag(b, "id")
        if not oid:
            continue
        out.append({"id": int(oid), "name": html.unescape(tag(b, "name") or ""), "use_type": tag(b, "IOUseType") or "", "enabled": tag(b, "enabled") == "true",
                    "io_type": tag(b, "IOType") or "", "pulse_ms": int(tag(b, "pulseDuration") or 0) or None, "default_state": tag(b, "defaultState") or "",
                    # the lab NVR triggers its own relay; a camera's output (id 8xx, digitalChannel) answers invalidOperation through the NVR
                    "pulse_supported": (tag(b, "IOType") or "") == "local"})
    return out


PULSE_XML = f'<IOPortData version="2.0" {XMLNS}><outputState>high</outputState></IOPortData>'


# FIX-NVR-PULSE-2560 (deep review VD-02): a transport failure before the request left the host (no connection) is a refusal;
# any other one (a read time-out, a dropped connection after the body) may follow a delivered command. FIX-VIDEO-2570: the one rule
# (NOT_SENT_TRANSPORT_ERRORS, put_outcome_unknown) lives in services/nvr_write.py and is shared with every settings write.
PULSE_UNKNOWN_TEXT = "לא ידוע אם היציאה הופעלה: הקשר עם ה־NVR נפסק אחרי שהפקודה נשלחה. בדקו במקום לפני הפעלה חוזרת."
PULSE_UNKNOWN_TEXT_EN = "It is not known whether the output was triggered: the link to the NVR dropped after the command was sent. Check on site before triggering it again."


def pulse_outcome_unknown(exc: ApiError) -> bool:
    """True when the pulse may have reached the recorder although no good answer came back: a transport failure other than
    'could not connect', or a 5xx from the recorder itself. A refusal (401/403, an ISAPI rejection, a connect error) is False."""
    return put_outcome_unknown(exc)


# VD-04: a repeated (user, recorder, client request id) within this window answers the first result and never pulses again
PULSE_DEDUPE_SECONDS = 120.0
_PULSE_LOCK = threading.Lock()
_PULSE_SEEN: dict[tuple[str, str, int, str], tuple[float, dict[str, Any] | ApiError]] = {}


def _reset_pulse_seen() -> None:
    with _PULSE_LOCK:
        _PULSE_SEEN.clear()
    with _COMMAND_LOCKS_GUARD:
        _COMMAND_LOCKS.clear()  # FIX-VD4-2572: the per-recorder command locks (none is held between tests)


register_reset(__name__, ("_PULSE_SEEN", "_COMMAND_LOCKS"), _reset_pulse_seen)  # tests/test_singletons_registered.py: the VD-04 dedupe table


def _pulse_key(principal: Any, settings: Settings, output_id: int, request_id: str) -> tuple[str, str, int, str]:
    return (str(getattr(principal, "user_id", "")), str(getattr(settings, "nvr_recorder_id", "") or ""), output_id, request_id)


def pulse_output(settings: Settings, conn: sqlite3.Connection, principal: Any, output_id: int, *, request_id: str | None = None, client: httpx.Client | None = None,
                 client_request_id: str | None = None) -> dict[str, Any]:
    """Trigger the output once (the port's own pulse duration ends it); recorded, audited, not rollbackable. `client_request_id`
    (VD-04): a repeat of the same id inside PULSE_DEDUPE_SECONDS returns the first result (or re-raises the first 'unknown') and sends nothing.
    The lock is held across the call, so two simultaneous copies cannot both pulse."""
    if client_request_id is None:
        return _pulse_once(settings, conn, principal, output_id, request_id=request_id, client=client)
    key = _pulse_key(principal, settings, output_id, client_request_id)
    with _PULSE_LOCK:
        now = time.monotonic()
        for k in [k for k, (t, _) in _PULSE_SEEN.items() if now - t > PULSE_DEDUPE_SECONDS]:
            del _PULSE_SEEN[k]
        seen = _PULSE_SEEN.get(key)
        if seen is not None:
            if isinstance(seen[1], ApiError):
                raise seen[1]
            return {**seen[1], "duplicate": True}
        try:
            rec = _pulse_once(settings, conn, principal, output_id, request_id=request_id, client=client)
        except ApiError as exc:
            if (exc.details or {}).get("outcome") == "unknown":  # a refusal sent nothing: the same id may try again
                _PULSE_SEEN[key] = (time.monotonic(), exc)
            raise
        _PULSE_SEEN[key] = (time.monotonic(), rec)
        return rec


def _pulse_once(settings: Settings, conn: sqlite3.Connection, principal: Any, output_id: int, *, request_id: str | None, client: httpx.Client | None) -> dict[str, Any]:
    path = f"{IO_OUTPUTS}/{output_id}/trigger"
    own = client is None
    c = client or _client(settings)
    try:
        try:
            _put(c, path, PULSE_XML)
        except ApiError as exc:
            if pulse_outcome_unknown(exc):
                # VD-02: sent, no good answer: neither "failed" nor "denied" - the operator is told to check on site
                _record(conn, principal, kind="alarm_output", permission="nvr.alarm_output", target=f"output-{output_id}", path=path, before=None, after=PULSE_XML, status="unknown", error=exc.code, note=sysnote("nvr.output_unknown"))
                audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="nvr", resource_id=f"output-{output_id}", reason=exc.code, request_id=request_id,
                      details={"kind": "alarm_output", "path": path, "outcome": "unknown"})
                raise ApiError(504, "action_outcome_unknown", PULSE_UNKNOWN_TEXT, retryable=False,
                               details={**(exc.details or {}), "outcome": "unknown", "message_en": PULSE_UNKNOWN_TEXT_EN}) from exc
            _record(conn, principal, kind="alarm_output", permission="nvr.alarm_output", target=f"output-{output_id}", path=path, before=None, after=PULSE_XML, status="failed", error=exc.code, note=sysnote("nvr.output_failed"))
            audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id=f"output-{output_id}", reason=exc.code, request_id=request_id, details={"kind": "alarm_output", "path": path, "outcome": "refused"})
            raise
    finally:
        if own:
            c.close()
    rec = _record(conn, principal, kind="alarm_output", permission="nvr.alarm_output", target=f"output-{output_id}", path=path, before=None, after=PULSE_XML, status="applied", note=sysnote("nvr.output_pulse"))
    audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="nvr", resource_id=f"output-{output_id}", request_id=request_id, details={"kind": "alarm_output", "path": path, "change_id": rec["id"]})
    return rec


# ---------------------------------------------------------------- C3: disks and S.M.A.R.T.

def hdd_list(settings: Settings, *, client: httpx.Client | None = None) -> list[dict[str, Any]]:
    own = client is None
    c = client or _client(settings)
    try:
        xml = _get(c, HDD_LIST)
        disks = []
        for b in blocks(xml, "hdd"):
            hid = tag(b, "id")
            if not hid:
                continue
            d = {"id": int(hid), "name": tag(b, "hddName") or f"hdd{hid}", "type": tag(b, "hddType") or "", "status": tag(b, "status") or "", "capacity_mb": int(tag(b, "capacity") or 0),
                 "free_mb": int(tag(b, "freeSpace") or 0), "property": tag(b, "property") or "", "smart": None}
            try:
                s = _get(c, f"{HDD_LIST}/{hid}/SMARTTest/status")
                d["smart"] = {"temperature_c": int(tag(s, "temprature") or tag(s, "temperature") or 0) or None, "power_on_days": int(tag(s, "powerOnDay") or 0) or None,
                              "self_eval": tag(s, "selfEvaluaingStatus"), "all_eval": tag(s, "allEvaluaingStatus"), "test_percent": int(tag(s, "selfTestPercent") or 0),
                              "test_status": tag(s, "selfTestStatus"), "test_type": tag(s, "selfTestType")}
            except ApiError:
                d["smart"] = None
            disks.append(d)
        return disks
    finally:
        if own:
            c.close()


# FIX-VIDEO-2570 (second review: VD-02 still open for the disk check and the NVR reboot): a command that was sent but got no good
# answer is recorded "unknown" and audited "allowed" with outcome "unknown" - never failed / denied, never re-sent. The NVR reboot is the
# case where this is the rule rather than the exception: the recorder often drops the link while it restarts.
COMMAND_UNKNOWN_TEXT = "לא ידוע אם ה־NVR ביצע את הפקודה: הקשר נפסק אחרי שהיא נשלחה. בדקו את מצב ה־NVR לפני שליחה חוזרת."
REBOOT_UNKNOWN_TEXT = "לא ידוע אם ה־NVR מופעל מחדש: הקשר נפסק אחרי שהפקודה נשלחה (בזמן הפעלה מחדש זה צפוי). חכו כמה דקות ובדקו שהוא חזר, לפני שליחה חוזרת."


def _command_failed(conn: sqlite3.Connection, principal: Any, exc: ApiError, *, kind: str, permission: str, target: str, path: str, after: str | None,
                    note: Any, request_id: str | None, unknown_text: str, recorder_id: str = PRIMARY) -> ApiError:
    """The change-log row and the audit row of a device command whose PUT raised; the error to raise. Sent with no good answer
    (`put_outcome_unknown`): `unknown` / `allowed` + outcome unknown, 504 `action_outcome_unknown`. Otherwise `failed` / `denied`."""
    if put_outcome_unknown(exc):
        rec = _record(conn, principal, kind=kind, permission=permission, target=target, path=path, before=None, after=after, status="unknown", error=exc.code,
                      note=sysnote("nvr.outcome_unknown", note=note), recorder_id=recorder_id)
        audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="nvr", resource_id=target, reason=exc.code, request_id=request_id,
              details={"kind": kind, "path": path, "change_id": rec["id"], "outcome": "unknown"})
        return ApiError(504, "action_outcome_unknown", unknown_text, retryable=False,
                        details={**(exc.details or {}), "cause": exc.code, "change_id": rec["id"], "outcome": "unknown"})
    _record(conn, principal, kind=kind, permission=permission, target=target, path=path, before=None, after=after, status="failed", error=exc.code, note=note,
            recorder_id=recorder_id)
    audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id=target, reason=exc.code, request_id=request_id,
          details={"kind": kind, "path": path, "outcome": "refused"})
    return exc


# FIX-VIDEO3-2571 (VD3-08): a hold before a second press. A reboot the recorder took - or may have taken (`unknown`) - holds the next
# reboot of the same recorder for REBOOT_HOLD_S (the camera reboot holds 5 minutes the same way); a disk check whose answer was lost
# holds the next check of that disk for SMART_HOLD_S. Refused with 429 `rate_limited` (retry_after_s, scope recorder / disk), audited,
# nothing sent. One lock spans the check, the send and the record, so two presses at once cannot both pass.
REBOOT_HOLD_S = 300
SMART_HOLD_S = 120
REBOOT_HOLD_TEXT = "ה־NVR קיבל פקודת הפעלה מחדש לפני רגע, או שלא ידוע אם קיבל אותה. חכו כמה דקות ובדקו שהוא חזר לפני לחיצה חוזרת."
SMART_HOLD_TEXT = "לא ידוע אם בדיקת הדיסק הקודמת התחילה. חכו כשתי דקות ובדקו את מצב הדיסק לפני לחיצה חוזרת."
# FIX-VD4-2572 (VD4-12): one lock PER RECORDER spans the hold check, the send and the record - a reboot of one recorder whose PUT hangs
# for the device time-out no longer holds the disk check or the reboot of another recorder
_COMMAND_LOCKS_GUARD = threading.Lock()
_COMMAND_LOCKS: dict[str, threading.Lock] = {}


def command_lock(recorder_id: str) -> threading.Lock:
    """The command lock of one recorder (created on first use)."""
    with _COMMAND_LOCKS_GUARD:
        return _COMMAND_LOCKS.setdefault(recorder_id, threading.Lock())


def _recorder_of(settings: Settings) -> str:
    return str(getattr(settings, "nvr_recorder_id", "") or PRIMARY)


def hold_left(conn: sqlite3.Connection, kind: str, recorder_id: str, target: str, statuses: tuple[str, ...], hold_s: int) -> int:
    """Seconds until this command may be sent again to this recorder / target (0 = now)."""
    marks = ",".join("?" * len(statuses))
    r = conn.execute(f"SELECT created_at FROM nvr_changes WHERE kind = ? AND recorder_id = ? AND target = ? AND status IN ({marks}) ORDER BY created_at DESC LIMIT 1",
                     (kind, recorder_id, target, *statuses)).fetchone()
    if r is None:
        return 0
    try:
        at = dt.datetime.fromisoformat(str(r["created_at"]).replace("Z", "+00:00"))
    except ValueError:
        return 0
    return max(0, hold_s - int((dt.datetime.now(dt.timezone.utc) - at).total_seconds()))


def _hold(conn: sqlite3.Connection, principal: Any, *, kind: str, recorder_id: str, target: str, statuses: tuple[str, ...], hold_s: int, text: str,
          scope: str, request_id: str | None) -> None:
    left = hold_left(conn, kind, recorder_id, target, statuses, hold_s)
    if left <= 0:
        return
    audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id=target, reason="cooldown", request_id=request_id,
          details={"kind": kind, "recorder_id": recorder_id, "retry_after_s": left})
    raise ApiError(429, "rate_limited", text, retryable=True, details={"retry_after_s": left, "scope": scope, "recorder_id": recorder_id})


def smart_test_xml(hdd_id: int, kind: str) -> str:
    return f'<SMARTTest version="2.0" {XMLNS}><hddID>{hdd_id}</hddID><selfTestType>{kind}</selfTestType></SMARTTest>'


def start_smart_test(settings: Settings, conn: sqlite3.Connection, principal: Any, hdd_id: int, kind: str = "short", *, request_id: str | None = None,
                     client: httpx.Client | None = None) -> dict[str, Any]:
    path = f"{HDD_LIST}/{hdd_id}/SMARTTest"
    xml = smart_test_xml(hdd_id, kind)
    rid = _recorder_of(settings)
    with command_lock(rid):
        _hold(conn, principal, kind="storage_test", recorder_id=rid, target=f"hdd-{hdd_id}", statuses=("unknown",), hold_s=SMART_HOLD_S, text=SMART_HOLD_TEXT,
              scope="disk", request_id=request_id)
        own = client is None
        c = client or _client(settings)
        try:
            try:
                _put(c, path, xml)
            except ApiError as exc:
                out = _command_failed(conn, principal, exc, kind="storage_test", permission="nvr.storage.test", target=f"hdd-{hdd_id}", path=path, after=xml,
                                      note=sysnote("nvr.smart_test", kind=kind), request_id=request_id, unknown_text=COMMAND_UNKNOWN_TEXT, recorder_id=rid)
                if out is exc:
                    raise
                raise out from exc
        finally:
            if own:
                c.close()
        rec = _record(conn, principal, kind="storage_test", permission="nvr.storage.test", target=f"hdd-{hdd_id}", path=path, before=None, after=xml, status="applied",
                      note=sysnote("nvr.smart_test", kind=kind), recorder_id=rid)
    audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="nvr", resource_id=f"hdd-{hdd_id}", request_id=request_id, details={"kind": "storage_test", "path": path, "change_id": rec["id"]})
    return rec


# ---------------------------------------------------------------- D3: reboot

def reboot(settings: Settings, conn: sqlite3.Connection, principal: Any, *, request_id: str | None = None, client: httpx.Client | None = None) -> dict[str, Any]:
    """PUT /ISAPI/System/reboot: no live video and no recording for a minute or two; recorded and audited first."""
    rid = _recorder_of(settings)
    with command_lock(rid):
        _hold(conn, principal, kind="reboot", recorder_id=rid, target="system", statuses=("applied", "unknown"), hold_s=REBOOT_HOLD_S, text=REBOOT_HOLD_TEXT,
              scope="recorder", request_id=request_id)
        own = client is None
        c = client or _client(settings)
        try:
            try:
                _put(c, REBOOT_PATH, "")
            except ApiError as exc:
                out = _command_failed(conn, principal, exc, kind="reboot", permission="nvr.system.reboot", target="system", path=REBOOT_PATH, after=None,
                                      note=sysnote("nvr.restart"), request_id=request_id, unknown_text=REBOOT_UNKNOWN_TEXT, recorder_id=rid)
                if out is exc:
                    raise
                raise out from exc
        finally:
            if own:
                c.close()
        rec = _record(conn, principal, kind="reboot", permission="nvr.system.reboot", target="system", path=REBOOT_PATH, before=None, after=None, status="applied",
                      note=sysnote("nvr.restart_done"), recorder_id=rid)
    audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="nvr", resource_id="system", request_id=request_id, details={"kind": "reboot", "change_id": rec["id"]})
    return rec

