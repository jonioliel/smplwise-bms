"""Home Assistant Core API access (read: states and registries over REST/WebSocket; write: only the bridge
integration's `smplwise_bridge.execute` service, which re-issues the action with the VMS user's Context so
HA's own permission check applies — the add-on's token never impersonates a user by itself).

Inside the add-on the Supervisor proxy is used (`http://supervisor/core`, `SUPERVISOR_TOKEN`); outside, a
developer supplies HA_URL / HA_TOKEN. Nothing here logs URLs or tokens."""
from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import socket
import threading
from typing import Any, Callable

import httpx

from ..config import Settings
from ..errors import ApiError
from ..test_reset import register_reset

log = logging.getLogger("smplwise.ha")

RESERVED_FRAME_KEYS = frozenset({"id", "type"})  # WisKey R4-08: set by `call` itself, never by a caller's keyword


def configured(settings: Settings) -> bool:
    return bool(settings.ha_url and settings.ha_token)


def _rest_base(settings: Settings) -> str:
    return (settings.ha_url or "").rstrip("/") + "/api"


def _ws_url(settings: Settings) -> str:
    base = (settings.ha_url or "").rstrip("/")
    if base.startswith("https://"):
        return "wss://" + base[len("https://"):] + ("/websocket" if base.endswith("/core") else "/api/websocket")
    return "ws://" + base[len("http://"):] + ("/websocket" if base.endswith("/core") else "/api/websocket")


def _headers(settings: Settings) -> dict[str, str]:
    return {"Authorization": f"Bearer {settings.ha_token}", "Content-Type": "application/json"}


def get_states(settings: Settings) -> list[dict[str, Any]]:
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת (SUPERVISOR_TOKEN חסר).")
    try:
        r = _rest_client(settings).get(_rest_base(settings) + "/states", headers=_headers(settings), timeout=20)
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    if r.status_code in (401, 403):
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את הגישה.", details={"status": r.status_code})
    if r.status_code != 200:
        raise ApiError(503, "ha_error", "תשתית המערכת החזירה שגיאה.", retryable=True, details={"status": r.status_code})
    return r.json()


def get_state(settings: Settings, entity_id: str) -> dict[str, Any] | None:
    try:
        r = _rest_client(settings).get(_rest_base(settings) + f"/states/{entity_id}", headers=_headers(settings), timeout=10)
    except httpx.HTTPError:
        return None
    return r.json() if r.status_code == 200 else None


CAMERA_IMAGE_MAX = 4 * 1024 * 1024  # a still of a camera card; more than that is not a snapshot
_CAMERA_ENTITY_RE = re.compile(r"^camera\.[A-Za-z0-9_]{1,200}$")
JPEG_MAGIC = bytes([0xFF, 0xD8, 0xFF])
PNG_MAGIC = bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])


def camera_image(settings: Settings, entity_id: str) -> tuple[bytes, str]:
    """One picture of a Home Assistant camera entity (`GET /api/camera_proxy/<entity>`, read-only): (bytes, media type),
    JPEG or PNG only, at most CAMERA_IMAGE_MAX. The add-on's own token authorizes the call and never leaves this
    function: it is not stored, logged or returned (the camera card's still, docs/design/CAMERA_CARD_HA_SOURCE.md)."""
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת (SUPERVISOR_TOKEN חסר).")
    if not _CAMERA_ENTITY_RE.fullmatch(entity_id or ""):
        raise ValueError("not a camera entity id")
    body = bytearray()
    try:
        with _rest_client(settings).stream("GET", _rest_base(settings) + f"/camera_proxy/{entity_id}", headers=_headers(settings), timeout=15) as r:
            status = r.status_code
            if status == 200:
                for chunk in r.iter_bytes():
                    body += chunk
                    if len(body) > CAMERA_IMAGE_MAX:
                        raise ApiError(503, "snapshot_unavailable", "המצלמה לא סיפקה תמונה תקינה.", retryable=True, details={"reason": "too_large"})
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    if status in (401, 403):
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את הגישה.", details={"status": status})
    data = bytes(body)
    if status != 200 or not (data.startswith(JPEG_MAGIC) or data.startswith(PNG_MAGIC)):
        raise ApiError(503, "snapshot_unavailable", "המצלמה לא סיפקה תמונה תקינה.", retryable=True, details={"status": status})
    return data, "image/jpeg" if data.startswith(JPEG_MAGIC) else "image/png"


MEDIA_ART_MAX = 512 * 1024  # content art of a screen card; more than that is not a thumbnail
_MEDIA_ART_PATH = re.compile(r"^/api/media_player_proxy/media_player\.[A-Za-z0-9_]{1,200}(\?[A-Za-z0-9_=&.%:-]{0,400})?$")
WEBP_MAGIC = b"RIFF"


def media_artwork(settings: Settings, path: str) -> tuple[bytes, str]:
    """One content picture of a media_player (CR-015, `entity_picture`, read-only): (bytes, media type), JPEG / PNG / WebP only, at most
    MEDIA_ART_MAX. `path` is the path HA reported (`/api/media_player_proxy/media_player.<id>?token=...`): it is fetched from HA's own
    host through the add-on's session and from nowhere else - an absolute URL or another path is refused (never a fetch of an
    address a device named). The token inside the path and the add-on's own token never leave this function: not stored, not logged,
    not returned, not put in an error."""
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת (SUPERVISOR_TOKEN חסר).")
    if not isinstance(path, str) or not _MEDIA_ART_PATH.fullmatch(path):
        raise ApiError(404, "not_found", "אין תמונה.")
    base = (settings.ha_url or "").rstrip("/")
    body = bytearray()
    try:
        with _rest_client(settings).stream("GET", base + path, headers=_headers(settings), timeout=10) as r:
            status = r.status_code
            if status == 200:
                for chunk in r.iter_bytes():
                    body += chunk
                    if len(body) > MEDIA_ART_MAX:
                        raise ApiError(404, "not_found", "אין תמונה.", details={"reason": "too_large"})
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    data = bytes(body)
    if status != 200:
        raise ApiError(404, "not_found", "אין תמונה.")
    if data.startswith(JPEG_MAGIC):
        return data, "image/jpeg"
    if data.startswith(PNG_MAGIC):
        return data, "image/png"
    if data.startswith(WEBP_MAGIC) and data[8:12] == b"WEBP":
        return data, "image/webp"
    raise ApiError(404, "not_found", "אין תמונה.")


def get_config(settings: Settings) -> tuple[dict[str, Any], str | None]:
    """GET /api/config (read-only): Home Assistant's version and time zone, plus the response's `Date` header - HA's own
    clock at one-second resolution, which the setup wizard compares with the add-on's (T071)."""
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת (SUPERVISOR_TOKEN חסר).")
    try:
        r = _rest_client(settings).get(_rest_base(settings) + "/config", headers=_headers(settings), timeout=8)
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    if r.status_code in (401, 403):
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את הגישה.", details={"status": r.status_code})
    if r.status_code != 200:
        raise ApiError(503, "ha_error", "תשתית המערכת החזירה שגיאה.", retryable=True, details={"status": r.status_code})
    try:
        body = r.json()
    except ValueError as exc:
        raise ApiError(503, "ha_error", "תשתית המערכת החזירה תשובה שאינה JSON.", retryable=True) from exc
    return (body if isinstance(body, dict) else {}), r.headers.get("date")


_BRIDGE_KEEPALIVE_S = 30.0  # below aiohttp's own keep-alive (75 s) behind the Supervisor proxy: we close an idle socket first


class _Pool:
    """One kept-alive httpx.Client per Home Assistant base URL (LAT1 for the execute calls; code review 2026-11-13 04:F12 for every other
    REST call - before it each one opened a new TCP connection and HTTP session). Thread-safe (httpx.Client pools connections behind a
    thread-safe transport). The token is sent per request, never stored on the client; the timeout is given per request. The key also
    holds the client factory (`httpx.Client` at the time of the call), so a client built by another factory - a test's transport - is
    never reused by a later caller."""

    def __init__(self, limits: httpx.Limits) -> None:
        self._limits = limits
        self._lock = threading.Lock()
        self._session: tuple[tuple[str, Any], httpx.Client] | None = None

    def client(self, settings: Settings) -> httpx.Client:
        factory = httpx.Client
        key = (_rest_base(settings), factory)
        with self._lock:
            if self._session is None or self._session[0] != key:
                if self._session is not None:
                    _close_quietly(self._session[1])
                # TCP_NODELAY: on a kept-alive connection a small request split into header and body segments must not wait
                # for the peer's delayed ACK (the 40 ms Nagle stall a fresh connection hides behind TCP quick-ack)
                transport = httpx.HTTPTransport(socket_options=[(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)])
                self._session = (key, factory(transport=transport, limits=self._limits))
            return self._session[1]

    def reset(self) -> None:
        with self._lock:
            if self._session is not None:
                _close_quietly(self._session[1])
            self._session = None


def _close_quietly(client: Any) -> None:
    try:
        client.close()
    except Exception:  # noqa: BLE001 - a replaced client that will not close is simply dropped
        pass


# the device commands (call_bridge_execute) keep a pool of their own, so a slow read (a camera still) never holds one of their slots
_BRIDGE_POOL = _Pool(httpx.Limits(max_connections=8, max_keepalive_connections=4, keepalive_expiry=_BRIDGE_KEEPALIVE_S))
# every other REST call: no cap on concurrent connections (as many at once as before the pool), up to 8 idle ones kept
_REST_POOL = _Pool(httpx.Limits(max_connections=None, max_keepalive_connections=8, keepalive_expiry=_BRIDGE_KEEPALIVE_S))


def _bridge_client(settings: Settings) -> httpx.Client:
    """LAT1: one keep-alive HTTP client for the execute calls (a device command is the hot path - before this every toggle
    opened a new TCP connection and HTTP session to Home Assistant). Keyed by HA's base URL; thread-safe (httpx.Client
    pools connections per thread-safe transport). The token is sent per request, never stored on the client."""
    return _BRIDGE_POOL.client(settings)


def _rest_client(settings: Settings) -> httpx.Client:
    """The kept-alive client of every REST call except the execute calls (code review 2026-11-13 04:F12). A transport error is reported
    to the caller and leaves the pool alone: a broken connection is discarded by the pool itself, and closing the client would cut the
    other calls in flight on it."""
    return _REST_POOL.client(settings)


def reset_bridge_session() -> None:
    """Drop the kept connections (after a transport error, and in tests): the next call connects afresh. Never a retry."""
    _BRIDGE_POOL.reset()


# test-only: test seam / test double - product code never calls it; used by tests/test_ha_client_2438.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def reset_rest_session() -> None:
    """Drop the kept connections of the other REST calls (tests; a changed base URL replaces the client by itself)."""
    _REST_POOL.reset()


def _guard_subject(payload: dict[str, Any]) -> None:
    """USR2 P3: the last line before a signed message leaves - see services/service_identity.guard_payload (raised before anything is sent)."""
    from . import service_identity  # local import: ha_client stays free of the identity modules at load time

    service_identity.guard_payload(payload)


def _bridge_ready(settings: Settings, payload: dict[str, Any]) -> None:
    """The two checks every bridge service call makes before anything is sent."""
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת.")
    _guard_subject(payload)  # USR2 P3: never a local id as user_id; on_behalf_of well formed


def _bridge_post(settings: Settings, service: str, payload: dict[str, Any], timeout: float, *, missing: tuple[str, str, dict[str, Any]],
                 missing_statuses: tuple[int, ...] = (400, 404), timeout_error: tuple[str, str] | None = None,
                 client: httpx.Client | None = None, on_transport_error: Callable[[], None] | None = None) -> httpx.Response:
    """POST /api/services/smplwise_bridge/<service>?return_response, sent ONCE (never retried), and the one status mapping of the bridge
    calls (code review 2026-11-13 04:F12). The caller has run `_bridge_ready` and reads the answer itself. Returns the response of a status
    below 400. Errors carry a status or a class name, never the body (lead decision L8: a refusal text could echo a URL or an address):
    - transport error -> 503 `ha_unavailable` (a time-out -> 504 `timeout_error` when given: the call may have been applied);
    - a status in `missing_statuses` whose text says "not found" -> 503 `missing` (code, text, extra details): the service is absent;
    - 401 / 403 -> 503 `ha_forbidden`; any other status from 400 -> 503 `bridge_error`."""
    try:
        r = (client if client is not None else _rest_client(settings)).post(_rest_base(settings) + f"/services/smplwise_bridge/{service}?return_response",
                                                     headers=_headers(settings), content=json.dumps(payload), timeout=timeout)
    except httpx.HTTPError as exc:
        if on_transport_error is not None:
            on_transport_error()
        if timeout_error is not None and isinstance(exc, httpx.TimeoutException):
            raise ApiError(504, timeout_error[0], timeout_error[1], details={"error": type(exc).__name__}) from exc
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    if r.status_code in missing_statuses and "not found" in r.text.lower():
        code, text, extra = missing
        raise ApiError(503, code, text, details={"status": r.status_code, **extra})
    if r.status_code in (401, 403):
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את הקריאה.", details={"status": r.status_code})
    if r.status_code >= 400:
        raise ApiError(503, "bridge_error", "הגשר החזיר שגיאה.", retryable=False, details={"status": r.status_code})
    return r


def call_bridge_execute(settings: Settings, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/smplwise_bridge/execute?return_response — the only write path to HA. Sent ONCE over the kept
    connection (LAT1); a transport error drops the pool and is reported, never retried (a command that may have left is not
    sent twice - AGENTS.md: never blindly retry physical commands). A WisKey door is never sent here (CR-033 T3,
    services/door_execute_guard.py: refused before the request, `wiskey_door_execute_blocked`, nothing sent)."""
    _bridge_ready(settings, payload)
    from . import door_execute_guard  # local import: ha_client stays free of the door modules at load time

    door_execute_guard.check_payload(settings, payload)
    r = _bridge_post(settings, "execute", payload, timeout, missing=("bridge_not_installed", "הגשר אינו מותקן.", {}), missing_statuses=(400,),
                     client=_bridge_client(settings), on_transport_error=reset_bridge_session)
    try:
        body = r.json()
    except ValueError:
        return {}
    return body.get("service_response") or body


def call_bridge_set_area(settings: Settings, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/smplwise_bridge/set_entity_area?return_response (CR-007 slice 4) - the one Home Assistant
    CONFIG write this product makes: move an entity to an area through the bridge's registry-write path, never a
    domain service call. Same envelope and error handling as call_bridge_execute; a distinct function (not a shared
    helper) so each write path stays a single, easily audited block of code. Errors never carry the body (lead decision L8)."""
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת.")
    _guard_subject(payload)  # USR2 P3: never a local id as user_id; on_behalf_of well formed
    try:
        r = _rest_client(settings).post(_rest_base(settings) + "/services/smplwise_bridge/set_entity_area?return_response", headers=_headers(settings),
                                        content=json.dumps(payload), timeout=timeout)
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    if r.status_code == 400 and "not found" in r.text.lower():
        raise ApiError(503, "bridge_not_installed", "הגשר אינו מותקן (או ישן מדי לתמוך בשיוך אזור).", details={"status": r.status_code})
    if r.status_code in (401, 403):
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את הקריאה.", details={"status": r.status_code})
    if r.status_code >= 400:
        raise ApiError(503, "bridge_error", "הגשר החזיר שגיאה.", retryable=False, details={"status": r.status_code})
    try:
        body = r.json()
    except ValueError:
        return {}
    return body.get("service_response") or body


def call_bridge_schedule(settings: Settings, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/smplwise_bridge/schedule?return_response (CR-014, bridge >= 0.3.0) - the only write path to the
    scheduler component: the bridge verifies and re-validates the signed payload and calls the component with the
    caller's own Context. Never retried: a call that timed out may have been applied (504 `scheduler_timeout`, the
    operation is then recorded as unknown). Same envelope as call_bridge_execute; the answer is the service response."""
    _bridge_ready(settings, payload)
    r = _bridge_post(settings, "schedule", payload, timeout, missing=("bridge_too_old", "נדרש עדכון של רכיב החיבור כדי לשמור תזמונים.", {}),
                     timeout_error=("scheduler_timeout", "רכיב התזמונים לא ענה בזמן; ייתכן שהשינוי נשמר. רעננו לפני ניסיון נוסף."))
    try:
        body = r.json()
    except ValueError:
        return {}
    return (body.get("service_response") or body) if isinstance(body, dict) else {}


_CONFIG_KINDS = ("automation", "script", "scene")


def get_config_item(settings: Settings, kind: str, config_id: str) -> tuple[int, Any]:
    """GET /api/config/<automation|script|scene>/config/<id> (CR-017, read-only): (status, body). Home Assistant answers 200 with the stored item,
    404 `{"message": "Resource not found"}` for an id that is not in the editor's file (a YAML-managed item) and 404 with a plain-text body when the
    config component's view does not exist - the caller tells the last two apart by the body (None = not JSON). Never logs the item or the URL."""
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת (SUPERVISOR_TOKEN חסר).")
    if kind not in _CONFIG_KINDS:
        raise ValueError("unknown kind")
    from urllib.parse import quote

    try:
        r = _rest_client(settings).get(_rest_base(settings) + f"/config/{kind}/config/{quote(config_id, safe='')}", headers=_headers(settings), timeout=10)
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    try:
        body = r.json()
    except ValueError:
        body = None
    return r.status_code, body


def call_bridge_config_item(settings: Settings, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/smplwise_bridge/config_item?return_response (CR-017, bridge >= 0.6.0) - the only write path to automations, scripts and scenes:
    the bridge verifies and re-judges the signed payload and, for a runtime op, calls the service with the caller's own Context. Never retried: a call
    that timed out may have been applied (504 `config_timeout`, the operation is then recorded as unknown). Same envelope as call_bridge_execute."""
    _bridge_ready(settings, payload)
    r = _bridge_post(settings, "config_item", payload, timeout, missing=("bridge_too_old", "נדרש עדכון של רכיב החיבור כדי לשמור אוטומציות.", {}),
                     timeout_error=("config_timeout", "תשתית המערכת לא ענתה בזמן; ייתכן שהשינוי נשמר. רעננו לפני ניסיון נוסף."))
    try:
        body = r.json()
    except ValueError:
        return {}
    return (body.get("service_response") or body) if isinstance(body, dict) else {}


def call_bridge_cast_stream(settings: Settings, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/smplwise_bridge/cast_stream?return_response (CR-028, bridge >= 0.7.0) - the only path by which a camera
    reaches a screen: `play` (a relay URL of this add-on's own cast origin, re-checked by the bridge's cast_policy.py), `stop`
    and `off` on ONE Cast media_player, as the caller's own HA user. Never retried (a play that timed out may have started).
    The error never carries the body: a refusal could echo the URL, whose path is the token."""
    _bridge_ready(settings, payload)
    r = _bridge_post(settings, "cast_stream", payload, timeout,
                     missing=("bridge_outdated", "השידור לא זמין: נדרש עדכון של רכיב החיבור.", {"required": "0.7.0"}))
    try:
        body = r.json()
    except ValueError:
        return {}
    answer = (body.get("service_response") or body) if isinstance(body, dict) else {}
    return {k: answer[k] for k in ("ok", "request_id", "context_id", "error") if isinstance(answer, dict) and k in answer}


STREAM_SOURCE_ANSWER_MAX = 8192  # bytes of the bridge's answer we are willing to read (a source is <= 2048 characters)


def call_bridge_stream_source(settings: Settings, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/smplwise_bridge/stream_source?return_response (bridge >= 0.3.1): the stream source Home Assistant
    reports for ONE camera entity - READ-ONLY. The answer's `stream_source` is a credential-bearing URL: it is returned
    to the caller and to nobody else (never logged, never put in an error), and only the four keys of the bridge's
    answer are kept. Errors carry a status or a class name, never the body (a refusal text could echo an address)."""
    _bridge_ready(settings, payload)
    r = _bridge_post(settings, "stream_source", payload, timeout,
                     missing=("bridge_too_old", "נדרש עדכון של רכיב החיבור כדי להציג מצלמה בזרם חי.", {}))
    if len(r.content) > STREAM_SOURCE_ANSWER_MAX:
        raise ApiError(503, "bridge_error", "הגשר החזיר תשובה גדולה מדי.", details={"reason": "too_large"})
    try:
        body = r.json()
    except ValueError:
        return {}
    answer = (body.get("service_response") or body) if isinstance(body, dict) else {}
    return {k: answer[k] for k in ("ok", "request_id", "error", "stream_source") if isinstance(answer, dict) and k in answer}


# FOLLOWUPS-2406: a token Home Assistant REFUSED at the WebSocket `auth` step (`auth_invalid`) is not tried again on the
# reconnect loops' normal back-off (at least once a minute, by three loops): Home Assistant's IP ban
# (`http: login_attempts_threshold`) counts failed logins, so a revoked token retried for hours could get the add-on's
# address banned. After a refusal every WebSocket session with THAT token waits on one shared, slow ladder - 30 s, 60 s,
# 120 s ... capped at REFUSED_MAX_S (15 minutes) - and only one attempt is let through per step, whichever loop asks
# first; a session asked for in between is refused at once with the same `ha_forbidden` (details `held: true`), without
# contacting Home Assistant. The ledger is keyed by a hash of the token (never the token), so a NEW token is never held;
# `auth_ok` forgets it, and `reset_refusals()` (the add-on restarted the platform, a secret was saved) clears it all and
# wakes the waiting loops at once. REST calls are not gated: they are made on demand, at a person's pace.
REFUSED_FIRST_S = 30.0
REFUSED_MAX_S = 900.0
_refusals_lock = threading.Lock()
_refusals: dict[str, dict[str, Any]] = {}  # token hash -> {"count", "next" (monotonic), "since" (wall clock)}
_refusals_generation = 0  # bumped by reset_refusals(): a loop waiting out a refusal wakes when it changes


def _token_key(token: str | None) -> str:
    import hashlib

    return hashlib.sha256((token or "").encode("utf-8")).hexdigest()[:24]


def refused_step(count: int) -> float:
    """The wait after the `count`-th consecutive refusal (1 = the first): 30, 60, 120, 240, 480, 900, 900 ..."""
    return min(REFUSED_MAX_S, REFUSED_FIRST_S * 2 ** min(32, max(0, count - 1)))


def refused_wait(token: str | None) -> float:
    """Seconds until a session with this token may contact Home Assistant again (0 = not held)."""
    with _refusals_lock:
        entry = _refusals.get(_token_key(token))
        return 0.0 if entry is None else max(0.0, entry["next"] - _monotonic())


def refusal_state(token: str | None) -> dict[str, Any] | None:
    """{refusals, since, next_attempt_at} for a refused token (wall-clock ISO times), None when it is not refused."""
    import datetime as _dt

    with _refusals_lock:
        entry = _refusals.get(_token_key(token))
        if entry is None:
            return None
        wait = max(0.0, entry["next"] - _monotonic())
        nxt = _dt.datetime.now(_dt.timezone.utc) + _dt.timedelta(seconds=wait)
        return {"refusals": entry["count"], "since": entry["since"], "next_attempt_at": nxt.isoformat(timespec="seconds").replace("+00:00", "Z")}


def _claim_attempt(token: str | None) -> float:
    """0 = go ahead (for a refused token: this caller takes the one attempt of the current step, the others keep waiting);
    otherwise the seconds still to wait."""
    with _refusals_lock:
        entry = _refusals.get(_token_key(token))
        if entry is None:
            return 0.0
        now = _monotonic()
        if now < entry["next"]:
            return entry["next"] - now
        entry["next"] = now + refused_step(entry["count"])  # reserved: one attempt per step, whatever its outcome
        return 0.0


def note_refused(token: str | None) -> None:
    import datetime as _dt

    with _refusals_lock:
        key = _token_key(token)
        entry = _refusals.setdefault(key, {"count": 0, "next": 0.0, "since": _dt.datetime.now(_dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")})
        entry["count"] += 1
        entry["next"] = _monotonic() + refused_step(entry["count"])
        count, wait = entry["count"], entry["next"] - _monotonic()
    log.warning("Home Assistant refused the add-on's token (%d in a row); the next attempt in %.0f s", count, wait)


def note_accepted(token: str | None) -> None:
    with _refusals_lock:
        _refusals.pop(_token_key(token), None)


def reset_refusals() -> None:
    """A new token or setting may have arrived (the add-on restarted the platform, a secret was saved): forget every refusal
    and wake the loops that wait one out."""
    global _refusals_generation
    with _refusals_lock:
        _refusals.clear()
        _refusals_generation += 1


register_reset(__name__, ("_refusals",), reset_refusals)


def refusals_generation() -> int:
    return _refusals_generation


async def wait_or_reset(delay: float, stop: asyncio.Event) -> None:
    """Sleep `delay` seconds, ending early when `stop` is set or reset_refusals() was called meanwhile."""
    gen = _refusals_generation
    loop = asyncio.get_running_loop()
    end = loop.time() + delay
    while not stop.is_set() and _refusals_generation == gen:
        left = end - loop.time()
        if left <= 0:
            return
        try:
            await asyncio.wait_for(stop.wait(), timeout=min(1.0, left))
        except asyncio.TimeoutError:
            pass


def _monotonic() -> float:
    import time

    return time.monotonic()


# HA-CONNECT-HANG-2850: how long the platform may take for its first word, and again for its answer to the sign-in. A peer that takes the connection
# and answers the pings without saying either held the session forever: no error, no other attempt. A platform that is starting is slow, hence half a minute.
HANDSHAKE_WAIT_S = 30.0


async def ws_session(
    settings: Settings,
    on_ready: Callable[[Callable[[str, dict[str, Any]], Any]], Any],
    on_event: Callable[[dict[str, Any]], None],
    stop: asyncio.Event,
    on_message: Callable[[dict[str, Any]], None] | None = None,
    *,
    url: str | None = None,
    token: str | None = None,
    internal_tls: bool = False,
) -> None:
    """One authenticated WebSocket session. `on_ready(call)` receives an async `call(type, **kw)` helper;
    `on_event` gets every `state_changed` event data; `on_message`, when given, gets every raw `event` frame
    first (subscriptions whose events carry no `entity_id`, e.g. an integration's own `subscribe` command or
    `subscribe_entities`); returns when the socket closes or `stop` is set.

    `url` / `token` replace the Supervisor-proxy endpoint and SUPERVISOR_TOKEN for a session under another identity
    (the WisKey background channel, B0: a dedicated account's token is valid only on Home Assistant core itself, never on
    the Supervisor proxy); `internal_tls` accepts core's certificate for its internal name, as the remote channel's own
    dial does (services/ha_user_auth._dial). The token is never logged."""
    import websockets

    auth_token = token or settings.ha_token
    held = _claim_attempt(auth_token)
    if held > 0:  # FOLLOWUPS-2406: this token was refused; Home Assistant is not asked again before its step
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את האסימון.", details={"held": True, "retry_in_s": int(held) + 1})
    kw: dict[str, Any] = {}
    target = url or _ws_url(settings)
    if internal_tls and target.startswith("wss://"):
        import ssl

        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        kw["ssl"] = ctx
    async with websockets.connect(target, max_size=None, open_timeout=15, ping_interval=25, **kw) as ws:
        hello = json.loads(await asyncio.wait_for(ws.recv(), HANDSHAKE_WAIT_S))
        if hello.get("type") != "auth_required":
            raise RuntimeError("unexpected hello")
        await ws.send(json.dumps({"type": "auth", "access_token": auth_token}))
        auth = json.loads(await asyncio.wait_for(ws.recv(), HANDSHAKE_WAIT_S))
        if auth.get("type") != "auth_ok":
            if auth.get("type") == "auth_invalid":  # a refusal (anything else is a broken handshake, not counted)
                note_refused(auth_token)
            raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את האסימון.")
        note_accepted(auth_token)
        counter = {"id": 0}
        pending: dict[int, asyncio.Future] = {}

        async def call(msg_type: str, **kw: Any) -> dict[str, Any]:
            # WisKey R4-08: `id` and `type` are the transport's own keys - a payload field of that name could replace the checked
            # frame type or the correlation id, so it is refused before anything is sent (payload fields nest under `data`)
            reserved = RESERVED_FRAME_KEYS.intersection(kw)
            if reserved:
                raise ValueError(f"reserved frame key(s) {sorted(reserved)}")
            counter["id"] += 1
            mid = counter["id"]
            fut: asyncio.Future = asyncio.get_event_loop().create_future()
            pending[mid] = fut
            await ws.send(json.dumps({**kw, "id": mid, "type": msg_type}))
            return await asyncio.wait_for(fut, timeout=60)

        async def reader() -> None:
            async for raw in ws:
                msg = json.loads(raw)
                mid = msg.get("id")
                if msg.get("type") == "result" and mid in pending:
                    fut = pending.pop(mid)
                    if not fut.done():
                        fut.set_result(msg)
                elif (msg.get("type") == "result" and msg.get("success") is False
                      and isinstance(msg.get("error"), dict)
                      and msg["error"].get("code") == "media_subscription_closed"):
                    # Terminal control for an already-answered media subscription.
                    # Its id belongs to that subscription, not a pending command.
                    if on_message is not None:
                        on_message(msg)
                elif msg.get("type") == "event":
                    if on_message is not None:
                        on_message(msg)
                    event = msg.get("event")
                    data = (event.get("data") if isinstance(event, dict) else None) or {}
                    if isinstance(data, dict) and data.get("entity_id"):
                        on_event(data)

        reader_task = asyncio.create_task(reader())
        stop_task: asyncio.Task | None = None
        try:
            await on_ready(call)
            stop_task = asyncio.create_task(stop.wait())
            done, _ = await asyncio.wait({reader_task, stop_task}, return_when=asyncio.FIRST_COMPLETED)
            if reader_task in done and reader_task.exception():
                raise reader_task.exception()  # type: ignore[misc]
        finally:
            reader_task.cancel()
            if stop_task is not None:
                stop_task.cancel()  # a socket that closed first left it waiting forever ("Task was destroyed but it is pending")
            for fut in pending.values():
                if not fut.done():
                    fut.cancel()


def _device_name(device: dict[str, Any] | None) -> str:
    d = device or {}
    return str(d.get("name_by_user") or d.get("name") or "")


def registry_maps(entities: list[dict[str, Any]], devices: list[dict[str, Any]], areas: list[dict[str, Any]], floors: list[dict[str, Any]]) -> dict[str, Any]:
    """Resolve names and area/floor per entity: the entity's own area, else its device's, else - for a child device without
    an area of its own - its parent device's (HA-2026-11-COMPAT-2404, core `dr.async_get_effective_area_id`).

    `name` is the name Home Assistant shows for the entity, composed by the rule of the listing's shape (services/ha_naming.py:
    the 2026.11 registry, the 2026.9/10 one, an older one); `short_name` is the entity's own part (the device's name for a main
    entity) for screens that show the device beside it; `main_entity` marks the "main entity of the device"."""
    from . import ha_naming

    area_by_id = {a["area_id"]: a for a in areas}
    floor_by_id = {f["floor_id"]: f for f in floors}
    device_by_id = {d["id"]: d for d in devices if isinstance(d, dict) and d.get("id")}
    shape = ha_naming.registry_shape(entities)
    out: dict[str, dict[str, Any]] = {}
    for e in entities:
        device = device_by_id.get(e.get("device_id") or "")
        area_id = e.get("area_id") or ha_naming.effective_area_id(device, device_by_id)
        area = area_by_id.get(area_id or "", {}) if area_id else {}
        floor_id = area.get("floor_id") if area else None
        names = ha_naming.entity_names(e, device_by_id, shape)
        out[e["entity_id"]] = {
            "registry_id": e.get("id"),
            "unique_id": e.get("unique_id"),
            "platform": e.get("platform"),
            # CR-010: one alarm system's zones / bypass controls are told apart from a second system of the same
            # integration by the config entry (services/alarm.py)
            "config_entry_id": e.get("config_entry_id"),
            "device_id": e.get("device_id"),
            "area_id": area_id,
            "area_name": area.get("name") if area else None,
            "ha_floor_id": floor_id,
            "ha_floor_name": (floor_by_id.get(floor_id or "", {}) or {}).get("name") if floor_id else None,
            # an entity that has neither a name of its own nor an original one (a device's main feature, e.g. a climate)
            # goes by its device's name - so does this, rather than showing the raw entity id until a state arrives
            "name": names["display"],
            "short_name": names["short"],
            "main_entity": 1 if names["main_entity"] else 0,
            "naming": shape,
            "original_name": e.get("original_name"),
            "icon": e.get("icon"),
            "entity_category": e.get("entity_category"),
            "disabled": 1 if e.get("disabled_by") else 0,
            "hidden": 1 if e.get("hidden_by") else 0,
        }
    return out


def supervisor_token() -> str | None:
    return os.environ.get("SUPERVISOR_TOKEN") or None


def post_discovery(settings: Settings, service: str, config: dict[str, Any]) -> dict[str, Any]:
    """Supervisor discovery API: makes Home Assistant offer `service` (the bridge) with `config` prefilled. Sent through the single door
    of the add-on's infrastructure calls (`self_update.send`: allow-list, body shape, no redirects). Returns the answer's `data`."""
    from . import self_update

    token = supervisor_token()
    if not token:
        raise ApiError(503, "supervisor_unavailable", "שירות הניהול אינו זמין (מחוץ להתקנה).")
    base = os.environ.get("SW_SUPERVISOR_URL", self_update.DEFAULT_BASE).rstrip("/")
    reply = self_update.send("POST", self_update.P_DISCOVERY, base=base, token=token, body={"service": service, "config": config}, timeout=10)
    if reply.kind in ("unreachable", "dropped"):
        raise ApiError(503, "supervisor_unavailable", "שירות הניהול אינו זמין כרגע.", retryable=True, details={"error": reply.kind})
    if reply.kind != "ok":
        raise ApiError(503, "supervisor_error", "שירות הניהול דחה את הודעת הגילוי.", details={"status": reply.status})
    return reply.data or {}


def delete_discovery(settings: Settings, uuid: str) -> str:
    """BRIDGE-STALE-DISCOVERY-2383: remove one of THIS add-on's own Supervisor discovery messages (`DELETE /discovery/{uuid}`, the add-on's
    Supervisor token; the Supervisor answers 403 for a message of another add-on and 404 for an unknown uuid). Through the same single door.
    Returns `deleted` | `gone` (404: already removed) | `forbidden` (not ours - never retried) | `failed` (no answer / another error: retried
    later). Never raises for the infrastructure's answer."""
    from . import self_update

    token = supervisor_token()
    if not token:
        return "failed"
    base = os.environ.get("SW_SUPERVISOR_URL", self_update.DEFAULT_BASE).rstrip("/")
    reply = self_update.send("DELETE", self_update.P_DISCOVERY_ITEM, base=base, token=token, uuid=uuid, timeout=10)
    if reply.kind == "ok":
        return "deleted"
    if reply.kind == "error" and reply.status == 404:
        return "gone"
    if reply.kind == "forbidden" and reply.status == 403:
        return "forbidden"
    return "failed"


# WISKEY-PKG-2590 (Arx's promise to WisKey, 08.12): services Arx never calls. call_service is the one generic "a service by name" path
# of the add-on; a name here is refused before any request leaves (the bridge's own paths are allow-lists and never reach it either).
DENIED_SERVICES: frozenset[tuple[str, str]] = frozenset({("hikvision_intercom", "akuvox_lab_test")})


def call_service(settings: Settings, domain: str, service: str, data: dict[str, Any], return_response: bool = False, timeout: float = 15.0) -> dict[str, Any]:
    """POST /api/services/<domain>/<service> on Home Assistant Core (only used for the bridge's own services). A DENIED_SERVICES name is
    refused (403 `service_denied`) before anything is sent."""
    if (str(domain).strip().lower(), str(service).strip().lower()) in DENIED_SERVICES:
        raise ApiError(403, "service_denied", "השירות חסום ואינו נקרא מהמערכת.", details={"service": f"{domain}.{service}"})
    if not configured(settings):
        raise ApiError(503, "ha_not_configured", "אין גישה לתשתית המערכת (SUPERVISOR_TOKEN חסר).")
    url = _rest_base(settings) + f"/services/{domain}/{service}" + ("?return_response" if return_response else "")
    try:
        r = _rest_client(settings).post(url, headers=_headers(settings), json=data, timeout=timeout)
    except httpx.HTTPError as exc:
        raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"error": type(exc).__name__}) from exc
    if r.status_code in (400, 404):
        raise ApiError(503, "service_not_found", "השירות אינו רשום בתשתית המערכת (האינטגרציה חסרה או ישנה).", details={"status": r.status_code})
    if r.status_code in (401, 403):
        raise ApiError(503, "ha_forbidden", "תשתית המערכת דחתה את הקריאה.", details={"status": r.status_code})
    if r.status_code >= 300:
        raise ApiError(503, "ha_error", "תשתית המערכת החזירה שגיאה.", retryable=True, details={"status": r.status_code})
    try:
        body = r.json()
    except ValueError:
        return {}
    return body.get("service_response", body) if isinstance(body, dict) else {}
