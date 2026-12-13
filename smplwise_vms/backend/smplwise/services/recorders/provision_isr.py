"""The Provision-ISR adapter, phase P1: read-only over the vendor's HTTP API v1 (CR-025).

Study: `docs/integrations/provision-isr/API_STUDY.md`. Change request: `docs/changes/CR-025-PROVISION-ISR.md`.

v1 in one paragraph: XML over HTTP, `POST http://<host>[:port]/<Command>[/<channelId>][/<action>]`, HTTP Basic (v1 guide)
or Digest (v2 guide, chosen by the device's configuration), `200` + data document or `400` + `<config status="failed"
errorCode="n"/>`. An NVR lists channels with `GetChannelList`; an IP camera is channel 1. Live video is RTSP
(`rtsp://host:port?chID=<n>&streamType=main|sub` on an NVR, `rtsp://host:port/<streamName>` on a camera).

What P1 reads (and nothing else - `READ_COMMANDS` is an allow-list, every other command is refused before a byte is sent):
device info, channels (+ the OSD name, the only channel name v1 has), every stream's encoding, stream capabilities, a JPEG
snapshot, disks, recording state, ports, device clock, and the alarm status (short polling). The long-polling session
(`PullSubscription`, REALTIME_SUBSCRIBE) is implemented and tested against the fake but is experimental: the guide
documents it for IP cameras only and it was never run against a real unit.

Rules kept from the Hikvision adapter (ADP section 1): device I/O only (no SQLite, no audit, no permission decisions),
synchronous and bounded (the `nvr.deadline` contract applies), declared not guessed (`capabilities()`), errors are `ApiError`
with the shared codes, and no address / user name / password / serial / MAC in any error detail.

Multi-NVR (CR-024, branch pilot/multi-nvr, not merged when this was written): the constructor has the registry's
signature `(recorder_id, settings)`; `settings` is that recorder's effective settings (`recorder_scope.settings_for`), and
`device_key` hashes that connection the same way CR-024's Hikvision adapter does. Registration
(`registry.register_vendor`) is deliberately NOT done here: the catalogue keeps Provision-ISR "coming soon" until the
owner's unit has been validated live (CR-025 section 6)."""
from __future__ import annotations

import hashlib
import json
import logging
import re
import ssl
import threading
import time
import xml.etree.ElementTree as ET
from collections.abc import Callable, Mapping
from typing import Any, ClassVar
from urllib.parse import quote

import httpx

from ...config import Settings
from ...errors import ApiError, field_error
from .. import nvr
from ..events_ingest import ParsedAlert
from . import provision_isr_auth as pauth
from . import provision_isr_xml as px
from .base import (ChannelInfo, ChannelReading, DiskReading, HealthReading, RecorderCapabilities, RecorderHealth, StreamEncoding, StreamOptions,
                   StreamSnapshot, WriteOutcome)
from ...test_reset import register_reset

VENDOR = "provision_isr"

# Every command P1 may send. Nothing here changes device state.
READ_COMMANDS = frozenset({
    "GetDeviceInfo", "GetChannelList", "GetDiskInfo", "GetRecordStatusInfo", "GetPortConfig", "GetDateAndTime",
    "GetStreamCaps", "GetVideoStreamConfig", "GetImageOsdConfig", "GetSnapshot", "GetAlarmStatus", "GetAlarmServerConfig",
    "GetSupportedAPIs",  # v2 2.1.1; a v1 device answers errorCode 1 (NN2A: decides whether a push write is possible; NN2B: whole-streams v1 vs partial v2 write)
    # PROVISION-V2-2590: the v2 reads, sent only when the device's own GetSupportedAPIs lists them (or, for the alarm read, as the
    # fallback when GetAlarmStatus is refused); a v1 device keeps its v1 path
    "GetChannelInfo", "GetAlarmStatusInfo",
})
V2_READS = frozenset({"GetChannelInfo", "GetAlarmStatusInfo"})
ALARM_READS = ("GetAlarmStatus", "GetAlarmStatusInfo")  # v1 short polling, v2 short polling
# The long-polling session commands: named Set*, but they manage this client's own subscription, not the device's
# configuration (v1 long-polling guide 2.1-2.4).
EVENT_SESSION_COMMANDS = frozenset({"SetSubscribe", "SetRenew", "SetUnSubscribe", "GetPullMessages"})
# Device writes (P2): only with nvr_extra.writes_enabled (owner approval per unit), only through write_stream_encoding /
# configure_push, never retried. Reads used around them stay in READ_COMMANDS.
WRITE_COMMANDS = frozenset({"SetVideoStreamConfig", "SetAlarmServerConfig"})
# BULK-REBOOT-2631: the whole-device restart (v1 guide 8.3.1 "POST or GET /Reboot", v2 guide 8.2.1 "POST /Reboot", Channel ID: None -
# the device itself, never a channel's camera; listed by the NMC units' GetSupportedAPIs). Sent only by reboot_device: writes switch on,
# owner-approved route, once, never retried. NOT executed on a real unit yet (docs/changes/BULK-REBOOT-2631.md, NMC check).
REBOOT_COMMANDS = frozenset({"Reboot"})
REBOOT_TIMEOUT_S = 10.0

XML_MAX_BYTES = 2_000_000
SNAPSHOT_MAX_BYTES = 8_000_000
READ_TIMEOUT_S = 8.0
HEALTH_TIMEOUT_S = 4.0
AUTH_TTL_S = 600.0  # the detected auth scheme is re-probed after this (a firmware change or a device reconfiguration)

REFUSED_BACKOFF_S = 300.0  # after the device refuses the credentials, no further login attempt for this long (lockout guard)

_AUTH: dict[str, tuple[float, str]] = {}  # device_key -> (expires at, scheme)
_CHALLENGE: dict[str, dict[str, Any]] = {}
_PINNED: dict[str, float] = {}  # device_key -> pinned certificate verified until (monotonic)
PIN_TTL_S = 600.0  # device_key -> non-secret facts of the last challenge (provision_isr_auth.describe)
_REFUSED: dict[str, float] = {}  # device_key -> no login attempt before this (monotonic)
_AUTH_LOCK = threading.Lock()
_monotonic = time.monotonic
_CERTS: dict[str, tuple[float, dict[str, Any]]] = {}  # device_key -> (expires at, certificate facts) - CR-026
CERT_TTL_S = 6 * 3600.0
# NN2B: v2 capability discovery per device (GetSupportedAPIs; None = the device does not answer it = v1) and the channels whose
# encoding writes the device refused (R2: an NVR may not pass writes to some cameras) - both per device_key.
# PROVISION-V2-2590: a definite answer (the list, or "unknown command" = v1) holds for SUPPORT_TTL_S or until the event loop
# reconnects or the device reports another firmware (device_info); an inconclusive one (a device error) is asked again sooner.
_SUPPORT: dict[str, tuple[float, frozenset[str] | None, str | None]] = {}  # device_key -> (expires at, commands, firmware)
SUPPORT_TTL_S = 6 * 3600.0
SUPPORT_SOFT_TTL_S = 300.0
# PROVISION-V2-2590: the alarm read that last answered, per device_key (GetAlarmStatus or GetAlarmStatusInfo), and the reads a
# device refused recently (device_key -> {command: not before}), so a refusing device is not asked twice every poll round and
# the log names the refusal once, not every 2 s
_ALARM_READ: dict[str, tuple[float, str]] = {}
_READ_OFF: dict[str, dict[str, float]] = {}
_WRITE_REFUSED: dict[str, dict[int, float]] = {}  # device_key -> {channel: refused until (monotonic)}
WRITE_REFUSED_TTL_S = 600.0
# AZIA-LIVE-2331: the stream capabilities a live source path is read from, per device_key and channel, across requests. A live
# socket and the stream sync each build a fresh adapter, so without this every viewer opening a camera was one GetStreamCaps
# call to the NVR's small HTTP server (a 16-tile wall: 16 at once, 8 s timeout each) and one failed read refused that tile.
# Not secret (no address, no credentials); write validation keeps reading the device itself.
_LIVE_CAPS: dict[tuple[str, int], tuple[float, dict[str, Any]]] = {}
LIVE_CAPS_TTL_S = 600.0
# device error codes that mean "this device / channel does not take this write" (not "this value is wrong"): 1 unsupported,
# 4 permission denied (the NVR's account may not configure that camera), 11 / 12 (see ERROR_CODES)
CHANNEL_REFUSAL_CODES = frozenset({1, 4, 11, 12})

# CR-026 health detail: the device's words -> the normalized values of base.DISK_STATES / ChannelReading.record_state
DISK_STATE = {"read/write": "ok", "readwrite": "ok", "normal": "ok", "read": "read_only", "readonly": "read_only", "locked": "locked",
              "unformat": "unformatted", "unformatted": "unformatted", "formatting": "formatting", "exception": "error", "error": "error",
              "abnormal": "error", "nodisk": "missing"}
RECORD_STATE = {"recording": "recording", "norecording": "idle", "exception": "exception"}
OFFLINE_ALARMS = frozenset({"chlOfflineAlarm", "videoLossAlarm", "chlVideoLoss"})
NATIVE_OFFLINE = OFFLINE_ALARMS  # the device reports camera offline itself: no channel-list derivation (no double event)
DISK_ALARM = re.compile(r"disk|hdd", re.IGNORECASE)
# a health read stops at these (the recorder is not answering, or must not be asked again now); other part failures are recorded
STOP_CODES = frozenset({"source_forbidden", "source_unavailable", "source_timeout", "deadline_exceeded", "nvr_not_configured", "recorder_unavailable",
                        "source_not_configured", "tls_pin_mismatch", "tls_pin_missing"})


def disk_state(raw: str | None) -> str:
    return DISK_STATE.get((raw or "").replace(" ", "").lower(), "unknown")


def _time_doc(xml: str | bytes) -> dict[str, Any]:
    """GetDateAndTime with `daylight_switch` (provision_playback.parse_time_doc, imported late: playback imports this module)."""
    from .provision_playback import parse_time_doc

    return parse_time_doc(xml)


def _info_and_serial(xml: str | bytes) -> tuple[dict[str, Any], str | None]:
    """GetDeviceInfo: the device info (never with the serial) and, apart from it, the serial for the equipment register."""
    return px.parse_device_info(xml), px.parse_device_serial(xml)


def clock_drift(facts: dict[str, Any], host_ts: float) -> float | None:
    """Device clock minus host clock, seconds: the device's wall clock read with the device's own POSIX rule (the rule that
    produced the digits; CR-025 P3), the IANA default zone when the rule is missing or unreadable. None when unreadable."""
    from . import provision_time as pt

    raw = facts.get("current_time")
    if not raw:
        return None
    tz, _source = pt.device_zone(facts.get("time_zone"), facts.get("daylight_switch"), None)
    try:
        device = pt.wall_to_utc(str(raw), tz)
    except ValueError:
        return None
    return round(device.timestamp() - host_ts, 1)


def clear_auth_cache() -> None:
    with _AUTH_LOCK:
        _AUTH.clear()
        _REFUSED.clear()
        _CHALLENGE.clear()
        _PINNED.clear()
        _CERTS.clear()
        _SUPPORT.clear()
        _WRITE_REFUSED.clear()
        _LIVE_CAPS.clear()
        _ALARM_READ.clear()
        _READ_OFF.clear()


AUTH_FLOOR_NAME = "provision_auth_floor.json"  # device_key -> strongest scheme seen in auto mode (no address, no secret)
_FLOOR_LOCK = threading.Lock()


def _floor_path(settings: Any):  # noqa: ANN202
    from ..connection_store import key_path

    return key_path(settings).parent / AUTH_FLOOR_NAME


def _read_floor(settings: Any) -> dict[str, str]:
    try:
        data = json.loads(_floor_path(settings).read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _auth_floor(settings: Any, device_key: str) -> str | None:
    """Finding 10: the strongest scheme this device ever challenged with in auto mode. Kept on disk (keys/, 0600) so a
    restart does not reopen the downgrade window."""
    return _read_floor(settings).get(device_key)


def _raise_auth_floor(settings: Any, device_key: str) -> None:
    import os
    import secrets

    with _FLOOR_LOCK:
        data = _read_floor(settings)
        if data.get(device_key) == "digest":
            return
        data[device_key] = "digest"
        p = _floor_path(settings)
        try:
            p.parent.mkdir(parents=True, exist_ok=True)
            tmp = p.with_name(f".{p.name}.{secrets.token_hex(4)}.tmp")
            tmp.write_text(json.dumps(data, sort_keys=True), encoding="utf-8")
            try:
                os.chmod(tmp, 0o600)
            except OSError:
                pass
            os.replace(tmp, p)
        except OSError as exc:
            logging.getLogger("smplwise").warning("provision: could not store the auth floor: %s", type(exc).__name__)


def _unavailable(op: str, exc: Exception) -> ApiError:
    return ApiError(503, "source_unavailable", "ה־NVR אינו זמין כרגע.", retryable=True, details={"op": op, "error": type(exc).__name__})


def _invalid(op: str, exc: Exception | None = None) -> ApiError:
    return ApiError(503, "source_invalid", "תשובת ה־NVR אינה מסמך תקין.", details={"op": op, "error": type(exc).__name__ if exc else "shape"})


def _device_error(op: str, status: int, body: str) -> ApiError:
    """Map a non-200 answer. 400 carries the vendor's errorCode (v1 guide 1.3.6, v2 table for newer firmware)."""
    if status == 401:
        return ApiError(503, "source_forbidden", "ה־NVR דחה את פרטי הגישה.", details={"op": op, "status": status})
    _st, code, _desc = px.response_status(body or "")
    name = px.ERROR_CODES.get(code or -1)
    details: dict[str, Any] = {"op": op, "status": status, "device_code": code}
    if code in (4, 8, 9, 10) or status == 403:  # 8 (v2): the account's password expired
        return ApiError(503, "source_forbidden", "ה־NVR דחה את הבקשה (הרשאות המשתמש ב־NVR).", details={**details, "reason": name})
    if code in (1, 11, 12):
        return ApiError(409, "nvr_not_supported", "ה־NVR אינו תומך בבקשה הזו.", details={**details, "reason": name})
    if code == 7:
        return ApiError(409, "nvr_busy", "ה־NVR עסוק כרגע.", retryable=True, details={**details, "reason": name})
    return ApiError(503, "source_error", "ה־NVR החזיר שגיאה.", retryable=True, details={**details, "reason": name})


def error_summary(exc: ApiError) -> str:
    """One log-safe line for a device failure: the ApiError code plus, when known, the command, the HTTP status, the vendor
    errorCode and its name (PROVISION-V2-2590: the live NMC log said only `source_error`). Never the device's own errorDesc
    text, an address or a credential - only our own words and integers."""
    d = exc.details if isinstance(exc.details, dict) else {}
    bits = []
    if isinstance(d.get("op"), str):
        bits.append(d["op"][:40])
    if isinstance(d.get("status"), int):
        bits.append(f"HTTP {d['status']}")
    if isinstance(d.get("device_code"), int):
        name = px.ERROR_CODES.get(d["device_code"])
        bits.append(f"errorCode {d['device_code']}" + (f" {name}" if name else ""))
    elif isinstance(d.get("error"), str):
        bits.append(d["error"][:40])
    return f"{exc.code} ({', '.join(bits)})" if bits else str(exc.code)


def _soft_read_error(exc: ApiError) -> bool:
    """A refusal of ONE read by a device that answered and accepted the credentials: unsupported, a device error, a document we
    cannot read, or an API permission refusal (errorCode 4) - another read may still work. Not the credentials (401,
    errorCode 9 / 10), not an unreachable or busy device."""
    if exc.code in ("nvr_not_supported", "source_error", "source_invalid"):
        return True
    return exc.code == "source_forbidden" and exc.details.get("device_code") == 4


_log = logging.getLogger("smplwise.provision")


class ProvisionIsrAdapter:
    """`RecorderAdapter` for Provision-ISR NVRs and IP cameras over HTTP API v1 (read-only in P1).

    Connection extras (`settings.nvr_extra`, all optional): `scheme` ("http" | "https", default http), `https_port`
    (default 443), `tls_verify` (bool, default True; a device's self-signed certificate needs False or, later, pinning),
    `auth` ("basic" | "digest", default: detected from the device's 401 challenge), `rtsp_style` ("query" | "path",
    default "query" = the guide's `?chID=` form), `device_kind` ("nvr" | "ipc", default from GetDeviceInfo),
    `osd_names` (bool, default True: read each channel's OSD name), `long_polling_port` (int, default from GetPortConfig),
    `go2rtc_source` ("ffmpeg" | "rtsp"), `backchannel` (bool, default False: go2rtc sources carry `#backchannel=0`,
    see `vendor_io.go2rtc_source`) and `color_fix` ("auto" | "on" | "off", default auto = on: the ffmpeg source rewrites the
    stream's colour description to BT.709, COLOR-FLAG-2620, see `vendor_io.color_fix_on`)."""

    vendor: ClassVar[str] = VENDOR

    def __init__(self, recorder_id: str, settings: Settings, *, transport: httpx.BaseTransport | None = None) -> None:
        self.recorder_id = recorder_id
        self._settings = settings
        self._transport = transport  # tests: httpx.MockTransport(fake.handle)
        self._info: dict[str, Any] | None = None
        self._serial: str | None = None  # GetDeviceInfo <sn>: kept OUT of `_info` (which health / kind / capabilities answer from)
        self._caps: dict[int, dict[str, Any]] = {}

    # ------------------------------------------------------------------------------------------ connection

    @property
    def _extra(self) -> dict[str, Any]:
        return self._settings.nvr_extra if isinstance(self._settings.nvr_extra, dict) else {}

    @property
    def device_key(self) -> str:
        """The physical device (CR-024 rule): a hash of the destination, never the address itself."""
        dest = f"{(self._settings.nvr_host or '').strip('[]').lower()}|{self._settings.nvr_http_port}|{self.scheme}"
        return "pisr-" + hashlib.sha256(dest.encode("utf-8")).hexdigest()[:16]

    @property
    def scheme(self) -> str:
        return "https" if str(self._extra.get("scheme", "http")).lower() == "https" else "http"

    def transport_info(self) -> dict[str, Any]:
        """For the settings screen / health: how this connection authenticates. `insecure`: HTTP Basic over plain HTTP
        (the password crosses the network in base64 on every request). `challenge`: non-secret facts of the device's last
        401 (scheme, qop, algorithm, vendor `AuthVersion`)."""
        auth = self._cached_auth()
        with _AUTH_LOCK:
            challenge = dict(_CHALLENGE.get(self.device_key) or {})
        return {"scheme": self.scheme, "auth": auth, "insecure": self.scheme == "http" and auth == "basic", "challenge": challenge or None}

    def warnings(self) -> list[dict[str, Any]]:
        """Settings-screen warnings (owner decision 2026-10-04: Basic over HTTP is allowed, with a warning that can be
        dismissed in the UI or suppressed for this recorder by `nvr_extra.suppress_insecure_warning`)."""
        out: list[dict[str, Any]] = []
        info = self.transport_info()
        if info["insecure"] and not self._extra.get("suppress_insecure_warning"):
            out.append({"code": "basic_over_http", "severity": "warning", "dismissible": True,
                        "message": "החיבור ל־NVR שולח את הסיסמה בלי הצפנה (Basic על HTTP). מומלץ להפעיל HTTPS או Digest במכשיר."})
        if self.scheme == "https" and self.tls_mode() == "trust" and not self._extra.get("suppress_tls_warning"):
            out.append({"code": "tls_trust_any", "severity": "warning", "dismissible": True,
                        "message": "תעודת ה־HTTPS של ה־NVR אינה נבדקת. מומלץ לנעוץ את התעודה בבדיקת החיבור."})
        challenge = info.get("challenge") or {}
        if challenge.get("auth_version") and info["auth"] != "vendor_v1_1":
            out.append({"code": "vendor_auth_version", "severity": "info", "dismissible": True,
                        "message": "ה־NVR מבקש גרסת אימות של היצרן שעדיין לא מומשה; אם הכניסה נכשלת, החליפו בשרת ה־API של המכשיר את סוג ההצפנה."})
        if self.push_only_cached():  # PROVISION-V2-2590: no alarm-status read on this device - events only by push
            out.append({"code": "events_push_only", "severity": "info", "dismissible": False,
                        "message": "ה־NVR הזה שולח התראות רק בדחיפה (שרת התראות). הגדירו במכשיר את יעד הדחיפה שמוצג במסך החיבור, "
                                   "ומפו את פורט TCP 18091 בהגדרות הרשת של התוסף."})
        return out
    def _base_url(self, port: int | None = None) -> str:
        if self.scheme == "https":
            port = port or int(self._extra.get("https_port") or 443)
        else:
            port = port or self._settings.nvr_http_port
        return f"{self.scheme}://{self._settings.nvr_host}:{port}"

    def tls_mode(self) -> str:
        """HTTPS certificate handling: `verify` (system CAs; default), `pin` (the device's own certificate, SHA-256 in
        `tls_pin`, recorded by the connection test - the right fix for a self-signed NVR) or `trust` (any certificate;
        warned). The legacy `tls_verify: false` means `trust`."""
        mode = str(self._extra.get("tls_mode") or "").lower()
        if mode in ("verify", "pin", "trust"):
            return mode
        return "trust" if self._extra.get("tls_verify") is False else "verify"

    def _pin(self) -> str:
        pin = str(self._extra.get("tls_pin") or "").strip().lower().replace(":", "")
        if not re.fullmatch(r"[0-9a-f]{64}", pin):
            raise ApiError(409, "tls_pin_missing", "לא נשמרה טביעת אצבע של תעודת ה־NVR. בצעו בדיקת חיבור ושמרו.", details={"op": "tls"})
        return pin

    def tls_legacy(self) -> bool:
        """PROVISION-TEST-CLARITY-2590: the TLS compatibility level for an old device (`tls_compat`) - only with HTTPS AND a pinned
        certificate AND `nvr_extra.tls_legacy` true. Any other mode ignores the switch."""
        return self.scheme == "https" and self.tls_mode() == "pin" and self._extra.get("tls_legacy") is True

    def _peer_certificate(self, timeout: float) -> dict[str, Any]:
        port = int(self._extra.get("https_port") or 443)
        if self.tls_legacy():
            return PEER_CERTIFICATE(self._settings.nvr_host or "", port, timeout, compat=True)
        return PEER_CERTIFICATE(self._settings.nvr_host or "", port, timeout)

    def _verify(self) -> Any:
        if self.scheme == "https" and self.tls_mode() == "pin":
            # security review (2026-10-04): the pin is checked on the SAME connection that carries the request, right after the
            # handshake and before any request byte (PinnedContext), not on a separate handshake
            return pinned_context(self._pin(), compat=self.tls_legacy())
        if self.scheme == "https" and self.tls_mode() == "trust":
            return False
        return nvr._ssl_context()

    def _check_pin(self) -> None:
        """Stand-in for an INJECTED transport only (tests): the TLS layer is then the transport's, so the pin is compared on a
        bare handshake. Real clients check it on the request's own connection (`_verify` -> PinnedContext)."""
        if self.scheme != "https" or self.tls_mode() != "pin" or self._transport is None:
            return
        pin = str(self._extra.get("tls_pin") or "").strip().lower().replace(":", "")
        if not re.fullmatch(r"[0-9a-f]{64}", pin):
            raise ApiError(409, "tls_pin_missing", "לא נשמרה טביעת אצבע של תעודת ה־NVR. בצעו בדיקת חיבור ושמרו.", details={"op": "tls"})
        with _AUTH_LOCK:
            ok_until = _PINNED.get(self.device_key)
        if ok_until and ok_until > _monotonic():
            return
        try:
            got = self._peer_certificate(HEALTH_TIMEOUT_S)
        except OSError as exc:
            raise _unavailable("tls", exc) from exc
        if got.get("sha256") != pin:
            raise ApiError(503, "tls_pin_mismatch", "תעודת ה־NVR השתנתה. יש לאשר את התעודה החדשה בהגדרות החיבור.", details={"op": "tls"})
        with _AUTH_LOCK:
            _PINNED[self.device_key] = _monotonic() + PIN_TTL_S

    def _client(self, timeout: float = READ_TIMEOUT_S, auth: httpx.Auth | None = None, port: int | None = None) -> httpx.Client:
        from ...mode import ensure_nvr

        ensure_nvr(self._settings)  # NVR-less mode: 409 nvr_not_configured
        from ...mode import ensure_recorder_enabled

        ensure_recorder_enabled(self._settings)  # security review M3: a recorder disabled while running is never contacted
        s = self._settings
        if not s.nvr_host or not s.nvr_user or not s.nvr_password:
            raise ApiError(503, "source_not_configured", "פרטי ה־NVR לא הוגדרו.")
        self._check_pin()
        kwargs: dict[str, Any] = {"base_url": self._base_url(port), "timeout": timeout, "verify": self._verify()}  # _verify raises tls_pin_missing
        if auth is not None:
            kwargs["auth"] = auth
        if self._transport is not None:
            kwargs["transport"] = self._transport
        return httpx.Client(**kwargs)

    def _cached_auth(self) -> str | None:
        forced = str(self._extra.get("auth") or "").lower()
        if forced in pauth.SCHEMES:
            return forced
        with _AUTH_LOCK:
            hit = _AUTH.get(self.device_key)
        return hit[1] if hit and hit[0] > _monotonic() else None

    def _detect_auth(self) -> str:
        """One unauthenticated read (GetDeviceInfo) to learn the scheme from `WWW-Authenticate`. Basic when the device
        says Basic or says nothing usable (the v1 guide's only scheme); Digest when it challenges with Digest."""
        cached = self._cached_auth()
        if cached:
            return cached
        nvr.check_deadline("auth")
        with self._client(timeout=HEALTH_TIMEOUT_S) as client:
            try:
                r = client.post("/GetDeviceInfo", timeout=nvr.bounded_timeout(client.timeout))
            except httpx.HTTPError as exc:
                if nvr.past_deadline():
                    raise nvr.deadline_error("auth") from exc
                raise _unavailable("auth", exc) from exc
        challenge = r.headers.get("www-authenticate", "")
        scheme = pauth.detect(challenge)
        if scheme == "digest":
            _raise_auth_floor(self._settings, self.device_key)
        elif _auth_floor(self._settings, self.device_key) == "digest":
            # security review finding 10: this device challenged with Digest before; a Basic (or missing) challenge now is
            # what a man in the middle would send to harvest the password. Refused, nothing sent; choosing Basic explicitly in
            # the connection settings (a deliberate device change) is the only way down.
            with _AUTH_LOCK:
                _CHALLENGE[self.device_key] = pauth.describe(challenge)
            raise ApiError(503, "auth_downgrade_refused", "ה־NVR ביקש שיטת אימות חלשה מבעבר. אם שיניתם את הגדרות ה־NVR, בחרו את שיטת האימות במפורש בהגדרות החיבור.",
                           details={"op": "auth", "was": "digest", "offered": scheme})
        with _AUTH_LOCK:
            _AUTH[self.device_key] = (_monotonic() + AUTH_TTL_S, scheme)
            _CHALLENGE[self.device_key] = pauth.describe(challenge)
        return scheme

    def _check_refused(self, op: str) -> None:
        """Live finding 2026-10-04: a device that refuses the credentials must not see another login per call (the account
        locks after repeated failures, v2 error 10). Until REFUSED_BACKOFF_S has passed every call fails locally."""
        with _AUTH_LOCK:
            until = _REFUSED.get(self.device_key)
        if until is not None and until > _monotonic():
            raise ApiError(503, "source_forbidden", "ה־NVR דחה את פרטי הגישה. ניסיון נוסף יתאפשר בעוד כמה דקות.",
                           details={"op": op, "reason": "credentials_refused_backoff"})

    def _auth(self) -> httpx.Auth:
        s = self._settings
        self._check_refused("auth")
        return pauth.build(self._detect_auth(), s.nvr_user or "", s.nvr_password or "")

    def _forget_auth(self) -> None:
        with _AUTH_LOCK:
            _AUTH.pop(self.device_key, None)

    # ------------------------------------------------------------------------------------------ one request

    def _call(self, command: str, channel: int | None = None, *, body: str | None = None, max_bytes: int = XML_MAX_BYTES,
              timeout: float = READ_TIMEOUT_S, client: httpx.Client | None = None, allowed: frozenset[str] = READ_COMMANDS) -> tuple[bytes, str]:
        """POST one allow-listed command; (body bytes, content type). Raises ApiError for everything but a 200."""
        if command not in allowed:
            raise ApiError(409, "nvr_not_supported", "הפעולה אינה מותרת בשלב הזה.", details={"op": command, "reason": "not_allowed"})
        path = f"/{command}" + (f"/{int(channel)}" if channel is not None else "")
        own = client is None
        c = client or self._client(timeout=timeout, auth=self._auth())
        try:
            nvr.check_deadline(command)
            content = body.encode("utf-8") if body is not None else b""
            headers = {"Content-Type": 'application/xml; charset="UTF-8"'} if body is not None else {}
            try:
                with c.stream("POST", path, content=content, headers=headers, timeout=nvr.bounded_timeout(c.timeout)) as r:
                    declared = r.headers.get("content-length")
                    if declared and declared.isdigit() and int(declared) > max_bytes:
                        raise ApiError(503, "source_too_large", "תשובת ה־NVR גדולה מהצפוי.", details={"op": command})
                    data = nvr.read_capped(r, max_bytes, command)
                    status, ctype = r.status_code, r.headers.get("content-type", "")
            except httpx.HTTPError as exc:
                if nvr.past_deadline():
                    raise nvr.deadline_error(command) from exc
                if PIN_MISMATCH in str(exc):
                    raise ApiError(503, "tls_pin_mismatch", "תעודת ה־NVR השתנתה. יש לאשר את התעודה החדשה בהגדרות החיבור.", details={"op": command}) from exc
                raise _unavailable(command, exc) from exc
        finally:
            if own:
                c.close()
        if status != 200:
            if status == 401:
                self._forget_auth()  # the scheme may have changed; the next attempt (after the backoff) probes again
                with _AUTH_LOCK:
                    _REFUSED[self.device_key] = _monotonic() + REFUSED_BACKOFF_S
            raise _device_error(command, status, data.decode("utf-8", "replace"))
        return data, ctype

    def _xml(self, command: str, channel: int | None = None, parser: Callable[..., Any] | None = None, *args: Any, **kw: Any) -> Any:
        data, _ = self._call(command, channel, **kw)
        status, code, _desc = px.response_status(data)
        if status == "failed":  # a 200 carrying a failure document (seen on several ODM firmwares)
            raise _device_error(command, 400, data.decode("utf-8", "replace"))
        if parser is None:
            return data
        try:
            return parser(data, *args)
        except (ET.ParseError, ValueError) as exc:
            raise _invalid(command, exc) from exc

    # ------------------------------------------------------------------------------------------ RecorderAdapter

    @property
    def writes_enabled(self) -> bool:
        """Device writes are off unless the recorder's connection says `writes_enabled: true` (set only after the owner's
        approval for that unit). With it off every write method refuses before a request is built. NVR-H264-BULK-2341: the
        per-recorder switch of the connection settings ("אפשר שינויי הגדרות ב־NVR", recorder_scope.WRITES) wins when set."""
        from ...recorder_scope import writes_override

        override = writes_override(self.recorder_id)
        if override is not None:
            return override
        return self._extra.get("writes_enabled") is True

    def event_mode(self) -> str:
        """`poll` (default, owner decision 2026-10-04) or `push` (the device posts alarms to the add-on's listener),
        selected per recorder by `nvr_extra.event_mode`."""
        return "push" if self._extra.get("event_mode") == "push" else "poll"

    def capabilities(self) -> RecorderCapabilities:
        return RecorderCapabilities(
            vendor=self.vendor, read_encodings=True, write_encodings=self.writes_enabled, encoding_fields=frozenset(px.ENCODING_FIELDS),
            add_channel=False, remove_channel=False, max_channels=(self._info or {}).get("chl_max_count"),
            live="rtsp", playback="rtsp", events=self.event_mode(),  # P3: RTSP playback (provision_playback)  # type: ignore[arg-type]
            health_detail=True,  # CR-026: read_health
        )
    def device_info(self, *, refresh: bool = False) -> dict[str, Any]:
        if self._info is None or refresh:
            self._info, self._serial = self._xml("GetDeviceInfo", None, _info_and_serial, timeout=HEALTH_TIMEOUT_S)
            firmware = self._info.get("firmware")
            changed = False
            with _AUTH_LOCK:
                hit = _SUPPORT.get(self.device_key)
                if hit is not None and firmware:
                    if hit[2] is None:  # probed before the firmware was known (an adapter that had not read the device yet)
                        _SUPPORT[self.device_key] = (hit[0], hit[1], firmware)
                    else:
                        changed = hit[2] != firmware
            if changed:
                self.invalidate_support()  # PROVISION-V2-2590: another firmware may speak another API generation
        return self._info

    def device_serial(self) -> str | None:
        """The serial the last `device_info` read reported, for the equipment register only (owner decision 2026-12-12, CR-024 section
        7.4: services/autosync stores it there). Never in an answer, a log line or the audit."""
        return self._serial

    def kind(self) -> str:
        forced = str(self._extra.get("device_kind") or "").lower()
        return forced if forced in ("nvr", "ipc") else self.device_info()["kind"]

    def health(self) -> RecorderHealth:
        try:
            info = self.device_info(refresh=True)
        except ApiError as exc:
            if exc.code == "nvr_not_configured":
                raise
            return RecorderHealth(online=False, model=None, firmware=None, error=exc.code, reason=error_summary(exc))
        return RecorderHealth(online=True, model=info.get("model"), firmware=info.get("firmware"), error=None)

    def list_channels(self) -> list[ChannelInfo]:
        v2 = self.channel_info_v2()
        if v2:  # PROVISION-V2-2590: names, status and type in one call (no OSD read per channel)
            out = []
            for c in v2:
                online = px.CHANNEL_ONLINE.get(c["status"] or "")
                name = c["name"] or (self._channel_name(c["channel"]) if online is not False else None)
                out.append(ChannelInfo(source_ref=str(c["channel"]), channel=c["channel"], name=name or f"ערוץ {c['channel']}", online=online))
            return out
        if self.kind() == "ipc":
            return [ChannelInfo(source_ref="1", channel=1, name=self._channel_name(1) or "ערוץ 1", online=True)]
        out = []
        for ch, status, listed in self._xml("GetChannelList", None, px.parse_channel_list_named):
            online = px.CHANNEL_ONLINE.get(status or "")
            # live firmware names each channel in the list itself; the OSD read is the fallback for firmware that does not
            name = listed or (self._channel_name(ch) if online is not False else None)
            out.append(ChannelInfo(source_ref=str(ch), channel=ch, name=name or f"ערוץ {ch}", online=online))
        return out

    def _channel_name(self, ch: int) -> str | None:
        """The OSD channel name, best-effort: a channel whose OSD cannot be read keeps the generic name."""
        if self._extra.get("osd_names") is False:
            return None
        try:
            return self._xml("GetImageOsdConfig", ch, px.parse_osd_channel_name)
        except ApiError as exc:
            if exc.code in ("source_unavailable", "source_forbidden", "source_timeout", "nvr_not_configured"):
                raise
            return None

    def _channel_ids(self) -> list[int]:
        if self.kind() == "ipc":
            return [1]
        return [ch for ch, _status in self._xml("GetChannelList", None, px.parse_channel_list)]

    def _streams(self, ch: int) -> list[dict[str, Any]]:
        return self._xml("GetVideoStreamConfig", ch, px.parse_video_stream_config, ch)

    def read_stream_encodings(self) -> dict[str, list[StreamEncoding]]:
        """Every stream of every channel (one GetVideoStreamConfig per channel). A channel the device refuses (offline,
        unsupported) is left out; an unreachable or refusing device raises."""
        out: dict[str, list[StreamEncoding]] = {}
        for ch in self._channel_ids():
            try:
                streams = self._streams(ch)
            except ApiError as exc:
                if exc.code in ("source_error", "nvr_not_supported", "source_invalid"):
                    continue
                # R2: the NVR's account may not read some cameras (device errorCode 4 on one channel); a login refusal (401) has no
                # device code and still stops the read
                if exc.code == "source_forbidden" and exc.details.get("device_code") in CHANNEL_REFUSAL_CODES:
                    continue
                raise
            out[str(ch)] = [self._encoding(s) for s in streams]
        return out

    @staticmethod
    def _encoding(s: dict[str, Any]) -> StreamEncoding:
        enc = {k: v for k, v in s.items() if k not in ("stream_ref", "stream_id", "stream_no", "channel", "role", "fields", "etag", "element", "limits", "name", "url_path")}
        return StreamEncoding(stream_ref=s["stream_ref"], role=s["role"], enabled=True, encoding=enc, fields=s["fields"], etag=s["etag"])

    def _find_stream(self, ref: str) -> tuple[int, dict[str, Any]]:
        try:
            ch, sid = px.split_stream_ref(ref)
        except ValueError as exc:
            raise field_error("הערך אינו מותר.", ["stream_ref"], code="value_not_allowed", legacy={"field": "stream_ref"}) from exc
        for s in self._streams(ch):
            if s["stream_no"] == sid:
                return ch, s
        raise ApiError(404, "not_found", "הזרם לא נמצא ב־NVR.", details={"stream_ref": ref})

    def read_stream(self, stream_ref: str) -> StreamSnapshot:
        _ch, s = self._find_stream(stream_ref)
        parsed = {k: v for k, v in s.items() if k != "element"}
        return StreamSnapshot(stream_ref=stream_ref, element=s["element"], etag=s["etag"], parsed=parsed)

    def stream_caps(self, ch: int, *, refresh: bool = False) -> dict[str, Any]:
        if refresh or ch not in self._caps:
            self._caps[ch] = self._xml("GetStreamCaps", ch, px.parse_stream_caps)
        return self._caps[ch]

    def _live_caps(self, ch: int) -> dict[str, Any]:
        """`stream_caps` for the live source path, shared across adapters for LIVE_CAPS_TTL_S (AZIA-LIVE-2331): the stream
        names an NVR gives its channels do not change between two viewers. A failed read is not cached."""
        key = (self.device_key, int(ch))
        with _AUTH_LOCK:
            hit = _LIVE_CAPS.get(key)
        if hit is not None and hit[0] > _monotonic():
            self._caps.setdefault(int(ch), hit[1])
            return hit[1]
        caps = self.stream_caps(ch)
        with _AUTH_LOCK:
            _LIVE_CAPS[key] = (_monotonic() + LIVE_CAPS_TTL_S, caps)
        return caps

    def stream_options(self, stream_ref: str, codec: str | None = None) -> StreamOptions:
        """API 3.3 options for one stream, in the shape `nvr_settings.validate_changes` reads: codec families, profiles and
        resolutions per codec, fps values, bitrate / GOP bounds, bitrate modes, quality 1..5, smart codec. Built from
        GetStreamCaps + the stream's own bounds and codec tokens. `writable` only when writes are enabled for this recorder."""
        ch, s = self._find_stream(stream_ref)
        try:
            caps = self.stream_caps(ch).get("streams", {}).get(s["stream_no"], {})
        except ApiError as exc:
            if exc.code in ("source_error", "nvr_not_supported", "source_invalid"):  # R2: the NVR does not publish this camera's caps
                return StreamOptions(writable=False, reason="capabilities_unreadable", options=None, write_via=None, source=None)
            raise
        tokens = [t.lower() for t in (s["limits"]["codecs"] or caps.get("codecs") or [s["codec_raw"] or ""]) if t]
        families: list[str] = []
        for tok in tokens:
            fam = {"h264": "H.264", "h265": "H.265", "mjpeg": "MJPEG"}.get(tok.replace("plus", "").replace("smart", ""))
            if fam and fam not in families:
                families.append(fam)
        resolutions = [r["resolution"] for r in caps.get("resolutions", [])] or ([s["resolution"]] if s["resolution"] else [])
        top = max([r["max_fps"] or 0 for r in caps.get("resolutions", [])] + [int(s["fps"] or 0)])
        profiles = [p for p in (caps.get("profiles") or []) if p in ("baseline", "main", "high")]
        smart = any(t.endswith(("plus", "smart")) for t in tokens)
        # PROVISION-H265-PROFILES-2640: `encodeLevel` is ONE setting of the stream - the device lists it per stream (`encodeLevelCaps`),
        # never per codec, and every captured unit keeps it on H.265 streams too (`baseLine` on H.265, provision_isr_xml.registry_profile_fields).
        # So every H.26x family the device offers gets that same list, whatever codec the stream is on now. Before, H.265 got a profile
        # only when the stream was ALREADY H.265, so H.264 -> H.265 was refused (`profile_unavailable`, NMC 2026-12-12).
        levels = profiles or ([s["profile"]] if s["profile"] else [])
        options: dict[str, Any] = {
            "codec": families,
            "profile": {f: list(levels) for f in families if f in ("H.264", "H.265") and levels},
            # the "+" / smart variant per family (`h265plus` = H.265+): a family without its own token cannot keep smart codec on
            "smart_codec_by_codec": {f: any(t in tokens for t in (base + "plus", base + "smart"))
                                     for f, base in (("H.264", "h264"), ("H.265", "h265")) if f in families},
            "resolution": {f: list(resolutions) for f in families},
            "fps": [float(v) for v in range(1, top + 1)],
            "fps_full": False,
            "bitrate_mode": ["CBR", "VBR"] if s["bitrate_mode"] else [],
            "bitrate_kbps": s["limits"]["bitrate"],
            "bitrate_list": s["limits"]["bitrate_list"],
            "quality": list(range(1, len(px.QUALITY_WORDS) + 1)) if s["quality"] is not None else [],
            "gop": s["limits"]["gop"],
            "svc": False, "smart_codec": smart, "b_frames": False, "locks": {},
            "max_fps": {r["resolution"]: r["max_fps"] for r in caps.get("resolutions", []) if r.get("max_fps")},
            "source": "stream_caps",
        }
        if not self.writes_enabled:
            return StreamOptions(writable=False, reason="writes_disabled", options=options, write_via=None, source="stream_caps")
        why = self.write_gate(ch, caps)
        if why is not None:  # declared per stream AFTER validation (NN2B): the editor shows the reason, the planner skips the stream
            return StreamOptions(writable=False, reason=why, options=options, write_via=None, source="stream_caps")
        return StreamOptions(writable=True, reason=None, options=options, write_via="direct", source="stream_caps")

    # -- vendor hooks used by services/nvr_settings.py (getattr seam; Hikvision keeps nvr.stream_document / parse_stream_element)

    @staticmethod
    def stream_document(element: str, changes: dict[str, Any]) -> str:
        """The edited stream item (no attributes) for write_stream_encoding. Raises ApiError 422 for a value it cannot write."""
        try:
            return px.edited_item(element, changes)
        except (ValueError, ET.ParseError) as exc:
            raise field_error("הערך אינו בין הערכים שהמכשיר מקבל.", [str(exc)[:32]], code="value_not_allowed", legacy={"field": str(exc)[:32]}) from exc

    @staticmethod
    def parse_element(element: str) -> dict[str, Any]:
        return px.parse_element(element)

    @staticmethod
    def registry_encoding(element: str) -> dict[str, Any] | None:
        """The codec-registry entry of a verified stream item (the keys the player reads)."""
        try:
            p = px.parse_element(element)
        except ET.ParseError:
            return None
        keep = ("codec", "codec_raw", "b_frames", "svc", "smart_codec", "resolution", "fps", "gop", "webrtc", "webrtc_reason")
        out = {k: p.get(k) for k in keep}
        out.update(px.registry_profile_fields(p.get("profile")))  # COLOR-FOLLOWUP-2621: encodeLevel is a setting, not the stream's profile
        out["reason"] = out.pop("webrtc_reason")
        out["source"] = "provision_isr"
        return out

    # -- NN2B: support gate, write mode, value validation

    def supported_apis(self) -> frozenset[str] | None:
        """v2 GetSupportedAPIs, or None when the device does not answer it (every v1 firmware: errorCode 1). Cached per device
        (PROVISION-V2-2590: once per connection - SUPPORT_TTL_S, dropped when the event loop reconnects or the firmware changes;
        an inconclusive answer for SUPPORT_SOFT_TTL_S). An unreachable device or refused credentials still raise."""
        now = _monotonic()
        firmware = (self._info or {}).get("firmware")
        with _AUTH_LOCK:
            hit = _SUPPORT.get(self.device_key)
        if hit is not None and hit[0] > now and not (firmware and hit[2] and firmware != hit[2]):
            return hit[1]
        ttl = SUPPORT_TTL_S
        try:
            got: frozenset[str] | None = self._xml("GetSupportedAPIs", None, px.parse_supported_apis)
        except ApiError as exc:
            if not _soft_read_error(exc):
                raise
            got = None
            if exc.code != "nvr_not_supported":  # a device error, not "unknown command": not proof of a v1 device
                ttl = SUPPORT_SOFT_TTL_S
                _log.warning("provision (%s): GetSupportedAPIs failed: %s; v1 reads until it is asked again", self.recorder_id, error_summary(exc))
        with _AUTH_LOCK:
            before = _SUPPORT.get(self.device_key)
            _SUPPORT[self.device_key] = (now + ttl, got, firmware)
        if before is None or before[1] != got:
            used = sorted(c for c in V2_READS if got and c in got)
            _log.info("provision (%s): API %s (%s commands listed; v2 reads: %s)", self.recorder_id, "v2" if got is not None else "v1",
                      len(got) if got is not None else "no", ", ".join(used) or "none")
        return got

    def invalidate_support(self) -> None:
        """Forget this device's API list and alarm-read choice (a reconnect or a firmware change): the next read asks again."""
        with _AUTH_LOCK:
            _SUPPORT.pop(self.device_key, None)
            _ALARM_READ.pop(self.device_key, None)
            _READ_OFF.pop(self.device_key, None)

    def _read_off(self, command: str) -> bool:
        with _AUTH_LOCK:
            return _READ_OFF.get(self.device_key, {}).get(command, 0.0) > _monotonic()

    def _refused_read(self, command: str, exc: ApiError, then: str) -> None:
        """Remember a soft refusal of `command` for SUPPORT_SOFT_TTL_S; the warning (with the device's errorCode) is logged
        when the refusal starts, not on every round."""
        with _AUTH_LOCK:
            offs = _READ_OFF.setdefault(self.device_key, {})
            fresh = offs.get(command, 0.0) <= _monotonic()
            offs[command] = _monotonic() + SUPPORT_SOFT_TTL_S
        if fresh:  # "unknown command" is what a v1 device says to a v2 read: worth a line, not a warning
            _log.log(logging.INFO if exc.code == "nvr_not_supported" else logging.WARNING, "provision (%s): %s refused: %s; %s",
                     self.recorder_id, command, error_summary(exc), then)

    def has_api(self, command: str) -> bool:
        """True only when the device's own GetSupportedAPIs lists `command` (a v1 device lists nothing: always False)."""
        apis = self.supported_apis()
        return apis is not None and command in apis

    def push_only(self) -> bool:
        """True when the device's own GetSupportedAPIs is known and lists neither GetAlarmStatus nor GetAlarmStatusInfo (the
        NMC units, 2026-12-08: 140/141 commands, both reads answer HTTP 400). Such a device sends alarms only by push (its
        alarm-server page); polling it has no command. Unknown list (v1, or not answered) = False: the v1 path is unchanged."""
        apis = self.supported_apis()
        return apis is not None and not any(c in apis for c in ALARM_READS)

    def reboot_listed_cached(self) -> bool | None:
        """BULK-REBOOT-2631: from the cache only (no request) - True / False when this device's GetSupportedAPIs list is known (it
        does / does not list `Reboot`), None when it was never read or the device answers no list (a v1 firmware: the v1 guide
        documents Reboot for every device)."""
        with _AUTH_LOCK:
            hit = _SUPPORT.get(self.device_key)
        if hit is None or hit[0] <= _monotonic() or hit[1] is None:
            return None
        return "Reboot" in hit[1]

    def reboot_check(self) -> None:
        """BULK-REBOOT-2631: everything before the restart request - refused (nothing sent) while the recorder's writes switch is off,
        and when the device's own GetSupportedAPIs list is known and lacks Reboot; the credentials scheme is settled here too (a
        read), so a failure in this step is never taken for a restart that may have happened."""
        if not self.writes_enabled:
            raise ApiError(409, "nvr_writes_off", "שינויים ב־NVR כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.",
                           details={"op": "Reboot", "reason": "writes_disabled"})
        apis = self.supported_apis()
        if apis is not None and "Reboot" not in apis:
            raise ApiError(409, "nvr_not_supported", "ה־NVR אינו תומך בבקשה הזו.", details={"op": "Reboot", "reason": "not_listed"})
        self._auth()

    def reboot_device(self, *, checked: bool = False) -> None:
        """BULK-REBOOT-2631: restart the whole device (`POST /Reboot`, no channel, empty body) after `reboot_check`. Sent ONCE, never
        retried; the device usually drops the link while it restarts, so a transport failure after the request left is an unknown
        outcome for the caller (nvr_write.put_outcome_unknown), never a refusal. Every error of the request itself carries op Reboot."""
        if not checked:
            self.reboot_check()
        self._xml("Reboot", None, allowed=REBOOT_COMMANDS, timeout=REBOOT_TIMEOUT_S)

    def push_only_known(self) -> bool | None:
        """push_only() from the cache only (no request): None when the API list was never read for this device (or it expired)."""
        with _AUTH_LOCK:
            hit = _SUPPORT.get(self.device_key)
        if hit is None or hit[0] <= _monotonic():
            return None
        apis = hit[1]
        return apis is not None and not any(c in apis for c in ALARM_READS)

    def push_only_cached(self) -> bool:
        """push_only() from the cache only (no request): for the settings-screen warnings."""
        return self.push_only_known() is True

    def api_level(self) -> str:
        """`v2` when the device answers GetSupportedAPIs (v2.1 firmware: NVR 1.4.12+, IPC 5.3.0+), else `v1`. Never guessed from
        the model or the firmware string."""
        return "v2" if self.supported_apis() is not None else "v1"

    def api_facts(self) -> dict[str, Any]:
        """For the health card's vendor details (JSON only, no screen): the API level, the device's `apiVersion`, how many
        commands it lists, which v2 reads are in use and which alarm read answered last. No address, no secret."""
        apis = self.supported_apis()
        with _AUTH_LOCK:
            memo = _ALARM_READ.get(self.device_key)
        return {"level": "v2" if apis is not None else "v1", "api_version": (self._info or {}).get("api_version"),
                "commands": len(apis) if apis is not None else None, "v2_reads": sorted(c for c in V2_READS if apis and c in apis),
                "alarm_read": memo[1] if memo and memo[0] > _monotonic() else None,
                "events": "push" if apis is not None and not any(c in apis for c in ALARM_READS) else "poll"}

    def channel_info_v2(self) -> list[dict[str, Any]] | None:
        """v2 GetChannelInfo (names, status and type in one call), or None when the device does not list it, answers an empty
        list or refuses the read - the caller then takes the v1 path, so a v2 quirk never costs the channel list."""
        if not self.has_api("GetChannelInfo") or self._read_off("GetChannelInfo"):
            return None
        try:
            got = self._xml("GetChannelInfo", None, px.parse_channel_info)
        except ApiError as exc:
            if not _soft_read_error(exc):
                raise
            self._refused_read("GetChannelInfo", exc, "using the v1 channel list")
            return None
        return got or None

    def write_mode(self) -> str:
        """`whole` (v1: SetVideoStreamConfig carries every stream of the channel) or `partial` (v2: only the target item with the
        changed fields). `nvr_extra.stream_write` forces one; otherwise partial only when the device itself lists the command."""
        forced = self._extra.get("stream_write")
        if forced in ("whole", "partial"):
            return str(forced)
        apis = self.supported_apis()
        return "partial" if apis is not None and "SetVideoStreamConfig" in apis else "whole"

    def write_gate(self, ch: int, caps: dict[str, Any] | None = None) -> str | None:
        """None when this channel's streams may be written, else the reason code: `write_api_missing` (a v2 device that does not
        list SetVideoStreamConfig), `device_refused` (the device refused a write for this channel recently - R2), `no_caps`
        (the NVR publishes no capability document for this stream, so no value can be validated)."""
        apis = self.supported_apis()
        if apis is not None and "SetVideoStreamConfig" not in apis:
            return "write_api_missing"
        with _AUTH_LOCK:
            until = _WRITE_REFUSED.get(self.device_key, {}).get(ch, 0.0)
        if until > _monotonic():
            return "device_refused"
        if caps is not None and not (caps.get("resolutions") or caps.get("codecs")):
            return "no_caps"
        return None

    def _mark_refused(self, ch: int) -> None:
        with _AUTH_LOCK:
            _WRITE_REFUSED.setdefault(self.device_key, {})[ch] = _monotonic() + WRITE_REFUSED_TTL_S

    def _check_limits(self, ch: int, item: str, before: dict[str, Any] | None = None, restore: Mapping[str, Any] | None = None) -> None:
        """The value check against the device's own documents (GetStreamCaps + the stream's bounds), the last line of defence
        behind `nvr_settings.validate_changes`: resolution listed for the stream, fps within the resolution's maximum, bitrate and
        GOP inside the stream's bounds (and in its list when it publishes one), codec token in the stream's list.

        PROVISION-H265-PROFILES-2640: only a value this write INTRODUCES is checked. A value the stream holds now (`before`) is the
        device's own - the NMC main streams hold 4096 kbps under a published maximum of 3072, and re-sending it unchanged (v1 sends the
        whole item) must not refuse a codec change. A value an undo puts back (`restore`, from Arx's own change log: the device held it
        before the change) is not refused either; the device itself still decides, and a refusal is reported, never clamped."""
        p = px.parse_element(item, ch)
        caps = next((c for c in self.stream_caps(ch).get("streams", {}).values() if c.get("device_id") == p["stream_id"]), {})
        res = {r["resolution"]: r["max_fps"] for r in caps.get("resolutions", [])}
        held = before or {}
        back = restore or {}

        def new(field: str) -> bool:
            v = p.get(field)
            return v is not None and v != held.get(field) and not (field in back and v == back[field])

        def bad(field: str, allowed: Any = None) -> ApiError:
            return field_error("הערך אינו בין הערכים שהמכשיר מקבל.", [field], code="value_not_allowed", legacy={"field": field},
                               extra={"allowed": allowed} if allowed else None)

        if res and p["resolution"] and new("resolution") and p["resolution"] not in res:
            raise bad("resolution")
        top = res.get(p["resolution"])
        if top and p["fps"] and p["fps"] > top and (new("fps") or new("resolution")):
            raise field_error("קצב הפריימים גבוה מהמותר ברזולוציה הזו.", ["fps"], code="value_not_allowed", legacy={"field": "fps"}, extra={"allowed": {"max": top}})
        lim = held.get("limits") or {}
        for field, key in (("bitrate_kbps", "bitrate"), ("gop", "gop")):
            bounds, v = lim.get(key), p.get(field)
            if bounds and v is not None and new(field) and not bounds["min"] <= v <= bounds["max"]:
                raise bad(field, bounds)
        tokens = [t.lower() for t in (lim.get("codecs") or caps.get("codecs") or [])]
        if tokens and p["codec_raw"] and p["codec_raw"] != held.get("codec_raw") and p["codec_raw"].lower() not in tokens:
            raise bad("codec")

    def write_stream_encoding(self, stream_ref: str, expect_etag: str, element: str, write_via: str, *,
                              restore: Mapping[str, Any] | None = None) -> WriteOutcome:
        """CR-020 contract: read the channel again, refuse 409 `stale` when the stream's etag moved, send
        SetVideoStreamConfig/{ch} with every stream of the channel (v1 guide 3.3.4: the whole `streams` element, no
        attributes; `element` replaces the target), read again. Never retried; a failure after the request was sent is
        `outcome: unknown`. Refused locally unless writes are enabled for this recorder. `restore` (an undo: {field: value}
        put back from the change log) lets those exact values past the published-range check (`_check_limits`)."""
        if not self.writes_enabled:
            raise ApiError(409, "nvr_not_supported", "כתיבה ל־NVR הזה כבויה עד לאישור.", details={"op": "put", "reason": "writes_disabled"})
        if write_via != "direct":
            raise ApiError(409, "nvr_not_supported", "ה־NVR אינו תומך בשינוי הזה בזרם הזה.", details={"op": "put"})
        try:
            ch, sid = px.split_stream_ref(stream_ref)
            target = px.to_int(px.parse(element).attrib.get("id"))
        except (ValueError, ET.ParseError) as exc:
            raise field_error("הערך אינו מותר.", ["stream_ref"], code="value_not_allowed", legacy={"field": "stream_ref"}) from exc
        get_xml = self._xml("GetVideoStreamConfig", ch)
        before = next((s for s in px.parse_video_stream_config(get_xml, ch) if s["stream_no"] == sid), None)
        if before is None:
            raise ApiError(404, "not_found", "הזרם לא נמצא ב־NVR.", details={"stream_ref": stream_ref})
        if target != before["stream_id"]:  # the element must name the device's own id of this stream
            raise field_error("הערך אינו מותר.", ["stream_ref"], code="value_not_allowed", legacy={"field": "stream_ref"})
        if before["etag"] != expect_etag:
            raise ApiError(409, "stale", "ההגדרות השתנו ב־NVR. נטען מחדש.", details={"op": "pre_put", "etag": before["etag"]})
        try:
            caps = self.stream_caps(ch).get("streams", {}).get(sid, {})
        except ApiError as exc:
            if exc.code not in ("source_error", "nvr_not_supported", "source_invalid"):
                raise
            caps = {}  # no capability document: no value can be validated, so the gate refuses (`no_caps`)
        why = self.write_gate(ch, caps)
        if why is not None:  # the support gate: a clean refusal before anything is built or sent
            raise ApiError(409, "nvr_not_supported", "ה־NVR אינו מאפשר לשנות את הזרם הזה.", details={"op": "put", "reason": why})
        self._check_limits(ch, element, before, restore)
        mode = self.write_mode()
        if mode == "partial":
            body, changed = px.streams_partial_document(get_xml, element)
            if not changed:  # nothing differs from what the device shows: nothing is sent
                return WriteOutcome(device_status="unchanged", reboot_required=False, verified=self.read_stream(stream_ref))
        else:
            body = px.set_streams_document(get_xml, element)
        nvr.check_deadline("put")  # past the deadline before anything was sent: a plain refusal, never unknown
        try:
            data, _ = self._call("SetVideoStreamConfig", ch, body=body, allowed=WRITE_COMMANDS, timeout=25.0)
        except ApiError as exc:
            code = exc.details.get("device_code")
            if exc.code in ("source_unavailable", "source_timeout", "source_too_large"):
                exc.retryable = False
                exc.details = {**exc.details, "op": "put", "outcome": "unknown"}
            elif exc.code == "source_error" and code in (3, 15, 16, 18, 19):
                raise ApiError(409, "nvr_rejected", "ה־NVR דחה את ההגדרות.", details={"op": "put", "device_code": code}) from exc
            elif code in CHANNEL_REFUSAL_CODES and exc.code in ("nvr_not_supported", "source_forbidden"):
                self._mark_refused(ch)  # R2: this NVR does not pass writes to this camera; the stream is declared not writable
                raise ApiError(409, "nvr_not_supported", "ה־NVR אינו מאפשר לשנות את הזרם הזה.",
                               details={"op": "put", "reason": "device_refused", "device_code": code}) from exc
            raise
        status, code, _desc = px.response_status(data)
        if status == "failed":
            raise ApiError(409, "nvr_rejected", "ה־NVR דחה את ההגדרות.", details={"op": "put", "device_code": code})
        try:
            verified = self.read_stream(stream_ref)
        except ApiError as exc:
            raise ApiError(503, "source_unavailable", "ה־NVR קיבל את השינוי אבל לא ניתן לאמת אותו. המצב ייבדק מחדש.", retryable=False,
                           details={"op": "verify", "cause": exc.code, "outcome": "unknown"}) from exc
        return WriteOutcome(device_status="success", reboot_required=False, verified=verified)

    # ------------------------------------------------------------------------------------------ device push (events)

    def push_config(self) -> dict[str, Any]:
        """GetAlarmServerConfig: where the device posts alarms today (address redacted to a boolean)."""
        return self._xml("GetAlarmServerConfig", None, px.parse_alarm_server)

    def alarm_server_support(self, before: dict[str, Any]) -> tuple[bool, str]:
        """(supported, reason) for SetAlarmServerConfig on this device; `before` = parse_alarm_server of its answer."""
        return px.alarm_server_support(self.kind(), set(before.get("fields") or ()), self.supported_apis())

    def configure_push(self, server: str, port: int, *, heartbeat_s: int = 30, path: str | None = None) -> dict[str, Any]:
        """SetAlarmServerConfig (a device configuration write: needs writes enabled for this recorder). Points the device's
        alarm push at the add-on's listener; reads the configuration back to verify. NVR-PUSH-AUTOCONF-2620: the product caller is
        POST /recorders/{id}/push-setup/apply (services/recorders/provision_push_apply.py). Sent once, never retried; the url
        (path with the token) is verified too when the device's form has it; a read-back that fails after the Set is an unknown
        outcome (503 `source_unavailable`, `outcome: unknown`), never "not applied". `readback` = booleans and numbers only (never
        the address or the path)."""
        if not self.writes_enabled:
            raise ApiError(409, "nvr_not_supported", "כתיבה ל־NVR הזה כבויה עד לאישור.", details={"op": "push_config", "reason": "writes_disabled"})
        before = self._xml("GetAlarmServerConfig", None, px.parse_alarm_server, True)
        supported, why = self.alarm_server_support(before)
        if not supported:  # NN2A protocol fix: a v1 NVR rejects the Set (owner's unit, firmware 1.4.7) - never send it
            raise ApiError(409, "nvr_not_supported", "ה־NVR הזה אינו מקבל הגדרת שרת התראות דרך ה־API. נשארים בדגימה.",
                           details={"op": "push_config", "reason": why})
        try:
            body = px.alarm_server_document(server, port, heartbeat_s, path=path, fields=set(before.get("fields") or ()))
        except ValueError as exc:
            raise field_error("הערך אינו מותר.", [str(exc)], code="value_not_allowed", legacy={"field": str(exc)}) from exc
        self._xml("SetAlarmServerConfig", None, body=body, allowed=WRITE_COMMANDS)
        try:
            got = self._xml("GetAlarmServerConfig", None, px.parse_alarm_server, True)
        except ApiError as exc:
            raise ApiError(503, "source_unavailable", "ה־NVR קיבל את השינוי אבל לא ניתן לאמת אותו. המצב ייבדק מחדש.", retryable=False,
                           details={"op": "verify", "cause": exc.code, "outcome": "unknown"}) from exc
        path_sent = bool(path) and bool(before.get("has_url"))
        readback = {"address_configured": bool(got.get("configured")), "address_matches": got.get("address") == server,
                    "port": got.get("port"), "port_matches": got.get("port") == port,
                    "heartbeat_enabled": got.get("heartbeat"), "heartbeat_s": got.get("heartbeat_s"), "enabled": got.get("enabled"),
                    "path_supported": bool(before.get("has_url")), "path_matches": (got.get("url") == path) if path_sent else None}
        ok = (readback["address_matches"] and readback["port_matches"] and (got.get("heartbeat") is not False)
              and (got.get("enabled") is not False) and readback["path_matches"] is not False)
        return {"applied": ok, "port": got.get("port"), "heartbeat_s": got.get("heartbeat_s"), "path_supported": bool(before.get("has_url")),
                "previous": {"configured": before.get("configured"), "port": before.get("port")}, "readback": readback}

    # ------------------------------------------------------------------------------------------ smart events

    def smart_events(self) -> list[str]:
        """The smart event kinds this device offers (GetDeviceInfo `support*` flags), as alarm-status element names."""
        info = self.device_info()
        offered = [kind for flag, kind in SMART_FLAGS.items() if (info.get("support") or {}).get(flag)]
        return ["motionAlarm", "sensorAlarmIn"] + sorted(set(offered))

    def subscribe_types(self) -> tuple[str, ...]:
        """Long-polling smartTypes for what this device offers (falls back to the default list when it says nothing)."""
        try:
            kinds = self.smart_events()
        except ApiError:
            return SUBSCRIBE_TYPES
        out: list[str] = []
        for k in kinds:
            t = SUBSCRIBE_KIND.get(k)
            if t and t not in out:
                out.append(t)
        return tuple(out) or SUBSCRIBE_TYPES

    # ------------------------------------------------------------------------------------------ media

    def live_source(self, source_ref: str, role: str) -> str:
        """The server-side RTSP URL go2rtc pulls (credentials inside; never returned to a browser or logged).
        NVR: `rtsp://u:p@host:port?chID=<n>&streamType=main|sub` (guide 3.1.1; `rtsp_style: path` gives
        `.../chID=<n>&streamType=...`, the form the playback URL uses - which one a given firmware accepts is the first item
        of the live validation). IPC: `rtsp://u:p@host:port/<streamName>` with the name from GetStreamCaps."""
        from ...mode import ensure_nvr, ensure_recorder_enabled

        ensure_nvr(self._settings)
        ensure_recorder_enabled(self._settings)  # security review M3: no source URL for a disabled recorder
        s = self._settings
        if not s.nvr_host or not s.nvr_user or not s.nvr_password:
            raise ApiError(503, "source_not_configured", "פרטי ה־NVR לא הוגדרו.")
        if not str(source_ref).isdigit() or int(source_ref) < 1:
            raise field_error("הערך אינו מותר.", ["source_ref"], code="value_not_allowed", legacy={"field": "source_ref"})
        ch = int(source_ref)
        base = f"rtsp://{quote(s.nvr_user, safe='')}:{quote(s.nvr_password, safe='')}@{s.nvr_host}:{s.nvr_rtsp_port}"
        no = {"main": 1, "sub": 2, "third": 3}.get(role)
        style = self._extra.get("rtsp_style")
        if self.kind() == "nvr" and style in ("query", "path"):  # forced by the connection: no discovery call
            if role not in ("main", "sub"):
                raise ApiError(409, "nvr_not_supported", "ה־NVR מספק זרם ראשי ומשני בלבד.", details={"role": role})
            query = f"chID={ch}&streamType={role}"
            return f"{base}/{query}" if style == "path" else f"{base}?{query}"
        stream = self._live_caps(ch).get("streams", {}).get(no or 0, {}) if no else {}
        # live 2026-10-04: the NVR names each stream by its own RTSP URL (`/chID=1&streamType=main`, sub = `sub1`); the
        # path is taken from the device, the host / port / credentials are always the connection's
        if stream.get("url_path"):
            return f"{base}{stream['url_path']}"
        if stream.get("name"):
            return f"{base}/{stream['name']}"
        if self.kind() == "nvr" and role in ("main", "sub"):
            return f"{base}/chID={ch}&streamType={role}"  # the form the live unit uses, when the caps name nothing
        raise ApiError(409, "nvr_not_supported", "הזרם המבוקש אינו קיים.", details={"role": role})

    def snapshot(self, source_ref: str) -> bytes:
        """One JPEG of the channel (GetSnapshot). The device's Content-Type is often application/octet-stream (Postman
        example), so the JPEG signature decides."""
        if not str(source_ref).isdigit():
            raise field_error("הערך אינו מותר.", ["source_ref"], code="value_not_allowed", legacy={"field": "source_ref"})
        data, _ctype = self._call("GetSnapshot", int(source_ref), max_bytes=SNAPSHOT_MAX_BYTES)
        if not data.startswith(b"\xff\xd8\xff"):
            raise ApiError(503, "snapshot_unavailable", "ה־NVR לא סיפק תמונה לערוץ זה.", retryable=True, details={"op": "snapshot"})
        return data

    # ------------------------------------------------------------------------------------------ status reads

    def storage(self) -> list[dict[str, Any]]:
        return self._xml("GetDiskInfo", None, px.parse_disk_info)

    def record_status(self) -> dict[int, dict[str, Any]]:
        return self._xml("GetRecordStatusInfo", None, px.parse_record_status)

    def ports(self) -> dict[str, Any]:
        return self._xml("GetPortConfig", None, px.parse_port_config)

    def device_time(self) -> dict[str, Any]:
        """The device's wall clock (local, no offset) and POSIX zone string; drift is computed by the caller in the
        recorder's IANA zone (KNOWN_QUIRKS T2: keep the raw string as evidence)."""
        return self._xml("GetDateAndTime", None, px.parse_date_time)

    def alarm_status(self) -> dict[tuple[str, int | None], bool]:
        return self._xml("GetAlarmStatus", None, px.parse_alarm_status)

    def alarm_status_v2(self) -> dict[tuple[str, int | None], bool]:
        """v2 GetAlarmStatusInfo: the per-channel alarms plus `deviceAlarmStatus` (diskFull, noDisk, hddPullOut, diskRWError,
        illegalAccess, ...) and, on an NVR, chlOfflineAlarm / chlVideoLoss. Only active alarms are reported (guide tip 2)."""
        return self._xml("GetAlarmStatusInfo", None, px.parse_alarm_status_v2)

    def alarm_levels(self) -> dict[tuple[str, int | None], bool]:
        """The alarm read of one poll round and of the health read (PROVISION-V2-2590).

        Order: GetAlarmStatusInfo first when the device's own GetSupportedAPIs lists it, else GetAlarmStatus (every v1 device,
        and any device whose list is unknown - exactly the v1 behaviour). When a read is refused softly (a device error,
        unsupported, an unreadable document, errorCode 4 - never the credentials or an unreachable device) the other read is
        tried in the same round, and the refused one is skipped for SUPPORT_SOFT_TTL_S. Both refused: the FIRST refusal is
        raised (with its device errorCode), so the log names the read the device was expected to answer, and the next round
        tries both again in the same order."""
        if self.push_only():  # NMC run 3: the list names neither read and both answer HTTP 400 - never ask (no 400 every round)
            with _AUTH_LOCK:
                before = _ALARM_READ.get(self.device_key)
                _ALARM_READ[self.device_key] = (_monotonic() + SUPPORT_TTL_S, "none")
            if before is None or before[1] != "none":
                _log.info("provision (%s): GetSupportedAPIs lists no alarm-status read; alarms arrive only by push (alarm server)", self.recorder_id)
            return {}
        reads = {"GetAlarmStatus": self.alarm_status, "GetAlarmStatusInfo": self.alarm_status_v2}
        order = list(ALARM_READS)
        if self.has_api("GetAlarmStatusInfo"):
            order.reverse()
        live = [c for c in order if not self._read_off(c)] or order
        first: ApiError | None = None
        for n, command in enumerate(live):
            try:
                got = reads[command]()
            except ApiError as exc:
                if not _soft_read_error(exc):
                    raise
                first = first or exc
                self._refused_read(command, exc, f"trying {live[n + 1]}" if n + 1 < len(live) else "no other alarm read left")
                continue
            with _AUTH_LOCK:
                _ALARM_READ[self.device_key] = (_monotonic() + SUPPORT_TTL_S, command)
                _READ_OFF.get(self.device_key, {}).pop(command, None)  # it answers (again)
            return got
        if first is None:  # unreachable: `live` is never empty
            raise _invalid("alarms")
        raise first

    def channel_states(self) -> dict[int, bool | None]:
        v2 = self.channel_info_v2()
        if v2:  # PROVISION-V2-2590: GetChannelInfo when the device lists it (GetChannelList is "hidden" in v2)
            return {c["channel"]: px.CHANNEL_ONLINE.get(c["status"] or "") for c in v2}
        if self.kind() == "ipc":
            return {1: True}
        return {ch: px.CHANNEL_ONLINE.get(st or "") for ch, st in self._xml("GetChannelList", None, px.parse_channel_list)}

    # ------------------------------------------------------------------------------------------ health detail (CR-026)

    def read_health(self) -> HealthReading:
        """Disks, recording state, channel connectivity, disk alarms, clock drift and (pinned HTTPS) the certificate's expiry:
        GetDiskInfo, GetRecordStatusInfo, GetChannelList (NVR), GetAlarmStatus, GetDateAndTime, plus at most one TLS handshake per
        CERT_TTL_S. PROVISION-V2-2590: on a v2 device the channel and alarm parts are GetChannelInfo / GetAlarmStatusInfo
        (`deviceAlarmStatus` gives the disk alarms: diskFull, noDisk, hddPullOut, diskRWError), and `details.provision_api`
        names the API level in use (JSON only). Each part is read on its own; a failed part is named in `errors`, but a refusal of the credentials or an
        unreachable device stops the read (STOP_CODES: the caller reports the recorder as not answering)."""
        errors: dict[str, str] = {}

        def part(name: str, fn: Callable[[], Any]) -> Any:
            try:
                return fn()
            except ApiError as exc:
                if exc.code in STOP_CODES:
                    raise
                errors[name] = exc.code
                return None

        raw_disks = part("disks", self.storage)
        disks: tuple[DiskReading, ...] | None = None
        if raw_disks is not None:
            disks = tuple(DiskReading(ref=str(i + 1), state=disk_state(d.get("status")), raw=(d.get("status") or None),
                                      total_mb=d.get("total_mb"), free_mb=d.get("free_mb")) for i, d in enumerate(raw_disks))
            if not disks and self.kind() == "nvr":
                disks = (DiskReading(ref="0", state="missing", raw=None, total_mb=None, free_mb=None),)
        record = part("recording", self.record_status)
        states = part("channels", self.channel_states)
        alarms = part("alarms", self.alarm_levels) or {}
        offline_by_alarm = {i for (k, i), on in alarms.items() if on and i is not None and k in OFFLINE_ALARMS}
        disk_alarms = tuple(sorted({k for (k, _i), on in alarms.items() if on and DISK_ALARM.search(k)}))
        channels: tuple[ChannelReading, ...] | None = None
        if states is not None or record is not None:
            out = []
            for ch in sorted(set(states or {}) | set(record or {})):
                connected = (states or {}).get(ch)
                if ch in offline_by_alarm:
                    connected = False
                st = ((record or {}).get(ch) or {}).get("state")
                out.append(ChannelReading(channel=int(ch), connected=connected, record_state=RECORD_STATE.get(st or "") if record is not None else None))
            channels = tuple(out)
        drift, sync = None, None
        t0 = time.time()
        facts = part("clock", lambda: self._xml("GetDateAndTime", None, _time_doc, timeout=HEALTH_TIMEOUT_S))
        t1 = time.time()
        if facts:
            sync = facts.get("sync")
            drift = clock_drift(facts, (t0 + t1) / 2)
            if drift is None:
                errors["clock"] = "unparsable"
        cert = part("certificate", self.certificate_facts)
        api = part("api", self.api_facts)
        return HealthReading(disks=disks, channels=channels, clock_drift_s=drift, clock_sync=sync, disk_alarms=disk_alarms,
                             certificate=cert, errors=errors, details={"provision_api": api} if api else None)

    def certificate_facts(self) -> dict[str, Any] | None:
        """Pinned HTTPS only: the device certificate's expiry (one TLS handshake, no credentials), cached CERT_TTL_S per device."""
        if self.scheme != "https" or self.tls_mode() != "pin":
            return None
        key = self.device_key
        with _AUTH_LOCK:
            hit = _CERTS.get(key)
        if hit and hit[0] > _monotonic():
            return dict(hit[1])
        try:
            got = self._peer_certificate(HEALTH_TIMEOUT_S)
        except OSError as exc:
            raise _unavailable("tls", exc) from exc
        facts ={"not_after": got.get("not_after"), "self_signed": got.get("self_signed")}
        with _AUTH_LOCK:
            _CERTS[key] = (_monotonic() + CERT_TTL_S, facts)
        return dict(facts)

    def poll_events(self, tracker: "AlarmTracker", *, channels: bool = True) -> list[ParsedAlert]:
        """One short-polling round: the alarm levels (`alarm_levels`: GetAlarmStatus, or GetAlarmStatusInfo on a v2 device or
        when GetAlarmStatus is refused) + the channel states on an NVR for camera offline / back online (GetChannelList, or
        GetChannelInfo on a v2 device), turned into edge events by `tracker`. The caller decides the interval (CR-025: 2 s
        default, never below 1 s)."""
        status = self.alarm_levels()
        alerts = tracker.update(status, ipc=self.kind() == "ipc")
        native_offline = any(k in NATIVE_OFFLINE for k, _i in status)  # live 1.4.7 reports chlOfflineAlarm in v1
        if channels and self.kind() == "nvr" and not native_offline and not tracker.native_offline:
            alerts += tracker.update_channels(self.channel_states())
        return alerts

    # test-only: no product caller; used by tests/test_provision_isr.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
    def pull_subscription(self) -> "PullSubscription":
        return PullSubscription(self)


# ---------------------------------------------------------------------------------------------- events

# device alarm element -> the eventType vocabulary `events_ingest.TYPE_MAP` already normalizes (motion / line / field /
# tamper / person / vehicle / io / offline); kinds without a product type keep their own name and become "other".
ALARM_TYPES: dict[str, str] = {
    "motionAlarm": "VMD",
    "tripwireAlarm": "linedetection",
    "perimeterAlarm": "fielddetection",
    "aoiEntryAlarm": "regionEntrance",
    "aoiLeaveAlarm": "regionExiting",
    "ipdAlarm": "intrusion",
    "avdAlarm": "tamperdetection",
    "sceneChange": "tamperdetection",
    "clarityAbnormal": "tamperdetection",
    "colorAbnormal": "tamperdetection",
    "vfdAlarm": "facedetection",
    "vehicleAlarm": "vehicledetection",
    "sensorAlarmIn": "IO",
    # every further smart kind the device may report (owner decision 2026-10-04: as many as the device offers). They keep
    # a vendor-neutral raw type; events_ingest.TYPE_MAP files them as "other" until a product type exists, and the raw kind
    # stays in raw_tags["kind"] for filters.
    "vfdMatchAlarm": "faceMatch",
    "oscAlarm": "objectStatusChange",
    "cpcAlarm": "peopleCounting",
    "cddAlarm": "crowdDensity",
    "passlineAlarm": "lineCounting",
    "trafficAlarm": "areaCounting",
    "pvdAlarm": "illegalParking",
    "loiteringAlarm": "loitering",
    "asdAlarm": "audioException",
    "crowdGatheringAlarm": "crowdGathering",
    "fireAlarm": "fire",
    "temperatureAlarm": "temperature",
    "soundAbruptUpAlarm": "audioException",
    "soundAbruptDownAlarm": "audioException",
    "chlOfflineAlarm": "IPCDisconnect",
    "videoLossAlarm": "IPCDisconnect",
    # PROVISION-V2-2590: v2 GetAlarmStatusInfo (chlVideoLoss on an NVR; deviceAlarmStatus = device-level alarms, no channel) ->
    # the Hikvision event words events_ingest.TYPE_MAP already files as offline / storage / system
    "chlVideoLoss": "IPCDisconnect",
    "diskFull": "diskfull",
    "noDisk": "diskerror",
    "hddPullOut": "diskerror",
    "diskRWError": "diskerror",
    "illegalAccess": "illaccess",
    "ipConflict": "ipconflict",
}
# kinds that belong to the device, not to a channel: never channel 1 on a camera; diskRWError's id is the disk's position
DEVICE_KINDS = frozenset({"diskFull", "noDisk", "hddPullOut", "diskRWError", "illegalAccess", "ipConflict"})
INPUT_KINDS = {"sensorAlarmIn"}  # ids are alarm-input numbers, not channels (guide 5.3.1 tip)

# GetDeviceInfo / GetDeviceDetail support flag (lower-case) -> the alarm-status kind it produces
SMART_FLAGS: dict[str, str] = {
    "supportpea": "tripwireAlarm", "supporttripwire": "tripwireAlarm", "supportperimeter": "perimeterAlarm",
    "supportosc": "oscAlarm", "supportavd": "avdAlarm", "supportvfd": "vfdAlarm", "supportvfdmatch": "vfdMatchAlarm",
    "supportcpc": "cpcAlarm", "supportcdd": "cddAlarm", "supportipd": "ipdAlarm", "supportvehice": "vehicleAlarm",
    "supportvehicle": "vehicleAlarm", "supportaoientry": "aoiEntryAlarm", "supportaoileave": "aoiLeaveAlarm",
    "supportpasslinecount": "passlineAlarm", "supporttraffic": "trafficAlarm", "supportpvd": "pvdAlarm",
    "supportloitering": "loiteringAlarm", "supportasd": "asdAlarm",
}
# alarm kind -> long-polling smartType (v1 guide), for a subscription built from what the device offers
SUBSCRIBE_KIND: dict[str, str] = {
    "motionAlarm": "MOTION", "sensorAlarmIn": "SENSOR", "tripwireAlarm": "PEA", "perimeterAlarm": "PEA", "avdAlarm": "AVD",
    "oscAlarm": "OSC", "cpcAlarm": "CPC", "cddAlarm": "CDD", "ipdAlarm": "IPD", "vfdAlarm": "VFD", "vfdMatchAlarm": "VFD_MATCH",
    "vehicleAlarm": "VEHICLE", "aoiEntryAlarm": "AOIENTRY", "aoiLeaveAlarm": "AOILEAVE", "passlineAlarm": "PASSLINECOUNT",
    "trafficAlarm": "TRAFFIC",
}


class AlarmTracker:
    """Edge detector over successive alarm-status reads (levels -> active / inactive events). The first read reports what
    is active now and nothing inactive; a kind that disappears from a later read is inactive (v2 firmware reports only the
    alarms that are on). Thread-unsafe by design: one tracker per recorder poll loop.

    SEC-2590-FIXES (security review 2.59 finding 3): at most MAX_ACTIVE keys are tracked as active. A read that would make more
    active keeps the keys already active first; the rest raise no event and are counted in `overflow` (a push receiver counts
    the message as invalid). Before, every active key of every push was kept for ever and sorted again on each message."""

    MAX_ACTIVE = 4096

    def __init__(self) -> None:
        self._last: dict[tuple[str, int | None], bool] = {}
        self.overflow = 0
        self.native_offline = False  # the device has reported chlOfflineAlarm at least once
        self._channels: dict[int, bool | None] = {}
        self._primed = False

    def active(self) -> list[tuple[str, int | None]]:
        return [k for k, v in self._last.items() if v]

    def update(self, status: dict[tuple[str, int | None], bool], *, ipc: bool = False, device_time: str = "") -> list[ParsedAlert]:
        out: list[ParsedAlert] = []
        if any(k in NATIVE_OFFLINE for k, _i in status):
            self.native_offline = True
        on = [k for k, v in status.items() if v]
        if len(on) > self.MAX_ACTIVE:
            keep = [k for k in on if self._last.get(k)]
            room = self.MAX_ACTIVE - len(keep)
            new = [k for k in on if not self._last.get(k)]
            refused = set(new[max(0, room):])
            self.overflow += len(refused)
            status = {k: v for k, v in status.items() if k not in refused}
        keys = set(status) | {k for k, v in self._last.items() if v}
        for key in sorted(keys, key=lambda k: (k[0], k[1] if k[1] is not None else -1)):
            now = bool(status.get(key, False))
            was = bool(self._last.get(key, False))
            if now == was:
                continue
            if not now and not self._primed:
                continue
            out.append(self._alert(key, now, ipc, device_time))
        self._last = {k: v for k, v in status.items() if v}
        self._primed = True
        return out

    def update_channels(self, states: dict[int, bool | None]) -> list[ParsedAlert]:
        """Camera behind an NVR channel went offline / came back (GetChannelList status). `ipcdisconnect` is used rather
        than `videoloss` because the Hikvision ingest treats `videoloss/inactive` as its heartbeat."""
        out: list[ParsedAlert] = []
        for ch, online in sorted(states.items()):
            before = self._channels.get(ch)
            if online is None or online == before:
                continue
            if before is None and online:
                continue  # first sighting of an online channel is not an event (an offline one is: it is offline now)
            out.append(ParsedAlert(raw_type="IPCDisconnect", state="inactive" if online else "active", channel=ch, dyn_channel=None,
                                   device_time="", description="channel offline" if not online else "channel online", target="",
                                   active_post_count=0, raw_tags={"vendor": VENDOR, "kind": "channelStatus"}))
        self._channels = {**self._channels, **{ch: v for ch, v in states.items() if v is not None}}
        return out

    @staticmethod
    def _alert(key: tuple[str, int | None], active: bool, ipc: bool, device_time: str) -> ParsedAlert:
        kind, ident = key
        raw = ALARM_TYPES.get(kind, kind)
        if kind in INPUT_KINDS:
            channel = None
        else:
            channel = ident if ident is not None else (1 if ipc else None)
        if kind in DEVICE_KINDS:
            channel = None
        tags = {"vendor": VENDOR, "kind": kind}
        if kind in INPUT_KINDS and ident is not None:
            tags["input"] = str(ident)
        if kind in DEVICE_KINDS and ident is not None:
            tags["disk"] = str(ident)
        return ParsedAlert(raw_type=raw, state="active" if active else "inactive", channel=channel, dyn_channel=None,
                           device_time=device_time, description=kind, target="", active_post_count=0, raw_tags=tags)


SUBSCRIBE_TYPES = ("MOTION", "SENSOR", "PEA", "AVD", "OSC", "IPD", "VFD", "VEHICLE", "AOIENTRY", "AOILEAVE")


def subscribe_document(init_term_s: int = 60, types: tuple[str, ...] = SUBSCRIBE_TYPES) -> str:
    """SetSubscribe body: REALTIME_SUBSCRIBE (the client pulls), relation ALARM (status only, no feature images)."""
    items = "".join(f"<item><smartType>{t}</smartType><subscribeRelation>ALARM</subscribeRelation></item>" for t in types)
    return ('<?xml version="1.0" encoding="UTF-8"?><config version="1.0" xmlns="http://www.ipc.com/ver10">'
            f"<channelID>1</channelID><initTermTime>{int(init_term_s)}</initTermTime>"
            f"<subscribeFlag>REALTIME_SUBSCRIBE</subscribeFlag><subscribeList type=\"list\" count=\"{len(types)}\">{items}</subscribeList></config>")


def _address_document(address: str, extra: str = "") -> str:
    # security review Low: a single replace("]]>", "") is bypassed by "]]]]>>>" (the removal re-forms "]]>"); px.cdata splits
    # every "]]>" across two sections, so the value can never close the section
    return ('<?xml version="1.0" encoding="UTF-8"?><config version="1.0" xmlns="http://www.ipc.com/ver10">'
            f"<serverAddress>{px.cdata(address)}</serverAddress>{extra}</config>")


class PullSubscription:
    """EXPERIMENTAL long-polling session (v1 long-polling guide, REALTIME_SUBSCRIBE) on the device's `longPollingPort`.
    The device ends the subscription when the TCP connection drops and expects SetSubscribe within 10 s of connecting,
    so one `httpx.Client` (one keep-alive connection) carries the whole session. Documented for IP cameras only; an NVR
    is served by `poll_events` (short polling). Never run against a real unit yet (CR-025 live-validation list)."""

    def __init__(self, adapter: ProvisionIsrAdapter, *, port: int | None = None, pull_timeout_s: int = 20) -> None:
        self._a = adapter
        self._port = port
        self.pull_timeout_s = max(1, min(int(pull_timeout_s), 60))
        self._client: httpx.Client | None = None
        self.address: str | None = None
        self.termination_time: int | None = None
        self.tracker = AlarmTracker()

    def _resolve_port(self) -> int:
        port = self._port or self._a._extra.get("long_polling_port")
        if not port:
            ports = self._a.ports()
            if ports.get("long_polling_enabled") is False:
                raise ApiError(409, "nvr_not_supported", "שירות ה־Long Polling כבוי ב־NVR.", details={"op": "subscribe"})
            port = ports.get("long_polling")
        if not port:
            raise ApiError(409, "nvr_not_supported", "ה־NVR אינו מפרסם פורט Long Polling.", details={"op": "subscribe"})
        return int(port)

    def open(self, init_term_s: int = 60) -> dict[str, Any]:
        port = self._resolve_port()
        auth = self._a._auth()
        self._client = self._a._client(timeout=self.pull_timeout_s + 10.0, auth=auth, port=port)
        data, _ = self._a._call("SetSubscribe", body=subscribe_document(init_term_s, self._a.subscribe_types()), client=self._client, allowed=EVENT_SESSION_COMMANDS)
        try:
            sub = px.parse_subscribe(data)
        except ET.ParseError as exc:
            self.close()
            raise _invalid("SetSubscribe", exc) from exc
        self.address, self.termination_time = sub["server_address"], sub["termination_time"]
        return sub

    def pull(self, message_limit: int = 10) -> list[ParsedAlert]:
        if not self._client or not self.address:
            raise ApiError(409, "conflict", "אין מנוי פעיל.", details={"op": "GetPullMessages"})
        body = _address_document(self.address, f"<timeout>{self.pull_timeout_s}</timeout><messageLimit>{max(1, min(int(message_limit), 30))}</messageLimit>")
        data, _ = self._a._call("GetPullMessages", body=body, client=self._client, allowed=EVENT_SESSION_COMMANDS)
        try:
            got = px.parse_pull_messages(data)
        except ET.ParseError as exc:
            raise _invalid("GetPullMessages", exc) from exc
        self.termination_time = got["termination_time"] or self.termination_time
        ipc = self._a.kind() == "ipc"
        alerts: list[ParsedAlert] = []
        for m in got["messages"]:
            alerts += self.tracker.update(m["status"], ipc=ipc, device_time=m["data_time"] or "")
        return alerts

    def renew(self, seconds: int = 60) -> None:
        if not self._client or not self.address:
            raise ApiError(409, "conflict", "אין מנוי פעיל.", details={"op": "SetRenew"})
        data, _ = self._a._call("SetRenew", body=_address_document(self.address, f"<renewTime>{int(seconds)}</renewTime>"),
                                client=self._client, allowed=EVENT_SESSION_COMMANDS)
        try:
            self.termination_time = px.to_int(px.text(px.parse(data), "terminationTime")) or self.termination_time
        except ET.ParseError:
            pass

    def close(self) -> None:
        """SetUnSubscribe (best-effort) and drop the connection (which ends the subscription anyway)."""
        if self._client is not None:
            try:
                if self.address:
                    self._a._call("SetUnSubscribe", body=_address_document(self.address), client=self._client, allowed=EVENT_SESSION_COMMANDS)
            except ApiError:
                pass
            finally:
                self._client.close()
        self._client, self.address = None, None


# ---------------------------------------------------------------------------------------------- registration (CR-024 seam)

def register(*, selectable: bool = False) -> Callable[[], None] | None:
    """Register the adapter and its connection-form spec through CR-024's `registry.register_vendor` when that seam exists
    (branch pilot/multi-nvr). Returns the undo function, or None on a registry without the seam (g0/intake today), where
    nothing is changed. `selectable=False` keeps Provision-ISR "coming soon" (CR-022 D1) until the owner's unit is
    validated; the extra fields map to `recorder_connections` extras (`nvr_extra`)."""
    from . import registry

    reg = getattr(registry, "register_vendor", None)
    if reg is None:
        return None
    base = tuple(getattr(registry, "_NETWORK_FIELDS", ()))
    VF = registry.VendorField
    def sel(key: str, label: str, options: tuple[tuple[str, str], ...], advanced: bool = False) -> Any:
        try:
            return VF(key, label, "select", False, options=options, advanced=advanced)
        except TypeError:  # a registry without select fields: plain text
            return VF(key, label, "text", False)

    def adv(key: str, label: str, kind: str) -> Any:
        try:
            return VF(key, label, kind, False, advanced=True)
        except TypeError:
            return VF(key, label, kind, False)

    extra = (
        sel("scheme", "חיבור", (("https", "HTTPS (מוצפן)"), ("http", "HTTP"))),
        VF("https_port", "פורט HTTPS", "port", False),
        sel("tls_mode", "תעודת HTTPS", (("pin", "נעיצת תעודת המכשיר"), ("verify", "אימות רגיל"), ("trust", "לסמוך על כל תעודה"))),
        adv("tls_pin", "טביעת אצבע של התעודה (SHA-256)", "text"),
        # PROVISION-TEST-CLARITY-2590: an old device TLS stack (TLS 1.2 still; pinned certificate only, see tls_compat)
        adv("tls_legacy", "תאימות TLS למכשיר ישן (רק עם נעיצת תעודה)", "bool"),
        sel("auth", "שיטת אימות", (("", "אוטומטי"), ("basic", "Basic"), ("digest", "Digest"))),
        sel("event_mode", "אירועים", (("poll", "דגימה כל 2 שניות"), ("push", "דחיפה מהמכשיר"))),
        sel("time_basis", "זמני ההקלטות", (("device", "לפי שעון המכשיר"), ("iana", "תמיד שעון ישראל"))),
        adv("poll_interval_s", "מרווח דגימה (שניות)", "text"),
        adv("push_port", "פורט קבלת דחיפות", "port"),
        adv("push_advertise_host", "כתובת התוסף כפי שה־NVR רואה אותה", "text"),
        adv("push_advertise_port", "פורט התוסף כפי שה־NVR רואה אותו", "port"),
        sel("push_auth", "אימות דחיפות", (("token", "מפתח בנתיב"), ("address", "לפי כתובת המכשיר"), ("token_and_address", "מפתח וכתובת")), advanced=True),
        sel("rtsp_style", "כתובת RTSP", (("", "לפי המכשיר"), ("path", "/chID=…"), ("query", "?chID=…")), advanced=True),
        sel("go2rtc_source", "חיבור go2rtc לווידאו", (("ffmpeg", "דרך ffmpeg (מומלץ למכשיר הזה)"), ("rtsp", "RTSP ישיר")), advanced=True),
        # live 2026-10-31: off (default) adds go2rtc's `#backchannel=0` - with the talk-back request this NVR sends no video
        adv("backchannel", "דיבור דו-כיווני דרך המקליט", "bool"),
        # COLOR-FLAG-2620 (NMC 10.12): the recorder marks its YCbCr video as GBR; auto (default) = on here, lossless (vendor_io.color_fix_on)
        sel("color_fix", "תיקון צבעים בזרם", (("auto", "אוטומטי (מומלץ)"), ("on", "מופעל"), ("off", "כבוי")), advanced=True),
        adv("suppress_insecure_warning", "להסתיר את אזהרת החיבור הלא מוצפן", "bool"),
        adv("suppress_tls_warning", "להסתיר את אזהרת התעודה", "bool"),
    )
    spec = registry.VendorSpec(VENDOR, "Provision-ISR", "available" if selectable else "planned", {"http_port": 80, "rtsp_port": 554}, base + extra)
    return reg(spec, ProvisionIsrAdapter)


# PROVISION-TEST-CLARITY-2590: OpenSSL's reason tokens of a failed handshake, by what the installer can do about it. The NMC site's
# NVR (08.12) serves its web client over HTTPS 443 to a browser, yet our bare handshake failed: an embedded TLS stack that a
# browser still accepts but OpenSSL 3's defaults (TLS 1.2+, security level 2, RFC 5746 secure renegotiation) refuse.
TLS_TOO_OLD = frozenset({"UNSUPPORTED_PROTOCOL", "TLSV1_ALERT_PROTOCOL_VERSION", "NO_PROTOCOLS_AVAILABLE", "VERSION_TOO_LOW",
                         "WRONG_SSL_VERSION", "UNKNOWN_PROTOCOL"})
TLS_LEGACY_RENEGOTIATION = frozenset({"UNSAFE_LEGACY_RENEGOTIATION_DISABLED"})
TLS_WEAK = frozenset({"DH_KEY_TOO_SMALL", "EE_KEY_TOO_SMALL", "CA_KEY_TOO_SMALL", "CA_MD_TOO_WEAK", "KEY_TOO_SMALL", "BAD_DH_VALUE",
                      "NO_SHARED_CIPHER", "NO_CIPHERS_AVAILABLE", "NO_CIPHER_MATCH", "SSLV3_ALERT_HANDSHAKE_FAILURE",
                      "TLSV1_ALERT_INSUFFICIENT_SECURITY", "INSUFFICIENT_SECURITY", "LEGACY_SIGALG_DISALLOWED_OR_UNSUPPORTED",
                      "NO_SUITABLE_SIGNATURE_ALGORITHM", "WRONG_SIGNATURE_TYPE", "NO_SUITABLE_KEY_SHARE"})
_TLS_TOKEN = re.compile(r"^[A-Z0-9_]{1,64}$")
# the compatibility level (`nvr_extra.tls_legacy`, pinned certificates only): security level 1 (1024-bit DH / RSA, SHA-1 MACs) and
# servers without RFC 5746 secure renegotiation. NEVER below TLS 1.2: TLS 1.0 / 1.1 stays refused (an open question to the owner).
TLS_COMPAT_CIPHERS = "DEFAULT:!aNULL:!eNULL:@SECLEVEL=1"


def tls_token(exc: BaseException | None) -> str | None:
    """OpenSSL's fixed reason token of an ssl.SSLError (e.g. DH_KEY_TOO_SMALL), never free text; None otherwise."""
    token = str(getattr(exc, "reason", "") or "").upper()
    return token if _TLS_TOKEN.match(token) else None


def tls_category(token: str | None) -> str:
    """The connection test's `reason` for a failed handshake with this OpenSSL token."""
    if token in TLS_TOO_OLD:
        return "tls_protocol_too_old"
    if token in TLS_LEGACY_RENEGOTIATION:
        return "tls_legacy_renegotiation"
    if token in TLS_WEAK:
        return "tls_weak_crypto"
    return "tls_handshake_failed"  # incl. WRONG_VERSION_NUMBER: the port answers, but not with TLS (plain HTTP there)


def tls_compat(ctx: ssl.SSLContext) -> ssl.SSLContext:
    """The narrow compatibility level for an old NVR TLS stack. Applied ONLY with a pinned certificate (the pin, not the chain, is
    the device's identity there) and only when the installer turned on `tls_legacy`: TLS 1.2 minimum (unchanged), security level
    1, and legacy servers without secure renegotiation are accepted."""
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    ctx.set_ciphers(TLS_COMPAT_CIPHERS)
    ctx.options |= getattr(ssl, "OP_LEGACY_SERVER_CONNECT", 0x4)
    return ctx


class TlsHandshakeFailed(OSError):
    """PROVISION-TEST-CLARITY-2590: the TCP connection to the HTTPS port was accepted, but the TLS handshake failed. `token` is
    OpenSSL's reason (None for a reset / EOF), `category` the test's `reason`. An OSError, so every existing `except OSError`
    keeps its behaviour."""

    def __init__(self, message: str, token: str | None = None) -> None:
        super().__init__(message)
        self.token = token
        self.category = tls_category(token)


def peer_certificate(host: str, port: int, timeout: float, *, compat: bool = False) -> dict[str, Any]:
    """One TLS handshake without verification (no HTTP request, no credentials): the certificate's SHA-256 (hex) and whether
    it is self-signed. Used to record a pin at the connection test and to check it before every client. `compat`: the
    compatibility level of `tls_compat` (pinned certificates with `tls_legacy` only)."""
    import socket
    import ssl

    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    if compat:
        tls_compat(ctx)
    with socket.create_connection((host, port), timeout=timeout) as sock:
        # PROVISION-TEST-CLARITY-2590: the TCP connection is up; a failure from here on is the TLS handshake itself (the port
        # answers but does not speak HTTPS), told apart from a closed port. A timeout stays a timeout (callers map it).
        try:
            tls = ctx.wrap_socket(sock, server_hostname=host)
        except TimeoutError:
            raise
        except (ssl.SSLError, ConnectionResetError, ConnectionAbortedError, BrokenPipeError, EOFError) as exc:
            raise TlsHandshakeFailed("the TLS handshake failed", tls_token(exc)) from exc
        with tls:
            der = tls.getpeercert(binary_form=True) or b""
    self_signed: bool | None = None
    not_after: str | None = None
    try:
        from cryptography import x509

        cert = x509.load_der_x509_certificate(der)
        self_signed = cert.issuer == cert.subject
        end = getattr(cert, "not_valid_after_utc", None) or cert.not_valid_after  # CR-026: expiry for the health monitor
        not_after = end.strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:  # noqa: BLE001 - optional detail
        pass
    return {"sha256": hashlib.sha256(der).hexdigest(), "self_signed": self_signed, "not_after": not_after}


PEER_CERTIFICATE = peer_certificate  # tests replace this (no sockets)



PIN_MISMATCH = "certificate pin mismatch"


class PinnedContext(ssl.SSLContext):
    """TLS client context that accepts exactly one certificate: after the handshake of EVERY connection the peer certificate's
    SHA-256 must equal `pin`, otherwise the socket is closed before a request byte (credentials included) is written. Chain
    and host-name checks are off on purpose (a self-signed NVR certificate); the pin replaces them."""

    pin = ""

    def wrap_socket(self, sock, *args, **kwargs):  # noqa: ANN001, ANN002, ANN003
        tls = super().wrap_socket(sock, *args, **kwargs)
        der = tls.getpeercert(binary_form=True) or b""
        if hashlib.sha256(der).hexdigest() != self.pin:
            tls.close()
            raise ssl.SSLError(PIN_MISMATCH)
        return tls


def pinned_context(pin: str, *, compat: bool = False) -> PinnedContext:
    """`compat` (PROVISION-TEST-CLARITY-2590): the `tls_compat` level for an old NVR TLS stack - only ever on a pinned context."""
    ctx = PinnedContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    ctx.pin = pin
    if compat:
        tls_compat(ctx)
    return ctx


register_reset(__name__, ("_AUTH", "_REFUSED", "_CHALLENGE", "_PINNED", "_CERTS", "_SUPPORT", "_WRITE_REFUSED", "_LIVE_CAPS", "_ALARM_READ", "_READ_OFF"), clear_auth_cache)  # CR-BE-COMPLEXITY-B-2450: module-level tables (tests/test_singletons_registered.py)
