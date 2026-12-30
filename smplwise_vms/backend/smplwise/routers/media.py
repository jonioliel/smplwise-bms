"""Live media (T015/T016/T017 server side).

- `POST /media/streams/sync` — create/refresh the product's go2rtc streams for enabled cameras.
- `WS /media/live/{camera_id}/ws?profile=sub|main` — authorized relay to go2rtc's `/api/ws`. The browser
  speaks go2rtc's signalling (WebRTC offer/answer/candidates or MSE fragments) through this socket, so
  neither the go2rtc address nor any source URL is exposed. Sessions are counted and capped.
"""
from __future__ import annotations

import asyncio
import contextlib
import logging
import sqlite3
import time
import uuid
from dataclasses import dataclass, field
from functools import partial
from typing import Any, Callable

from fastapi import APIRouter, Depends, Query, Request, WebSocket
from starlette.concurrency import run_in_threadpool

from ..count_form import fmt
from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, maybe_bootstrap, resolve_principal, settings_of, touch_user
from ..config import Settings
from ..db import Database, retry_locked, unlocked
from ..errors import ApiError
from ..capabilities import ensure_capability  # NN1: 409 capability_unavailable, after ensure_nvr
from ..mode import ensure_nvr  # NVR-less mode: 409 nvr_not_configured
from ..rbac import INSTALLATION, Decision, Principal, authorize, require
from ..services import autosync
from ..services import media_routes_store as store
from ..services import camera_cards as cc
from ..services import ha_camera_streams as hls
from ..services import go2rtc as g2
from ..services import live_codec as lc
from ..services import stream_codecs, support_windows
from ..services.access import camera_decision, require_camera
from ..services.leases import CameraLease
from ..services import page_sources
from ..services.page_sources import SocketGate, Sources
from ..services.relay import MAIN_REFUSED_FRAMES, RECORDER_REFUSED, close_with_error, relay_ws, sanitize_main_frame, sanitize_upstream_frame
from .settings import read_settings
from ..services.settings_store import setting_value
from ._common import rid as _rid
from ..test_reset import register_reset

log = logging.getLogger("smplwise.media")
router = APIRouter()


@dataclass
class LiveSession:
    id: str
    camera_id: str
    stream: str
    user_id: str
    username: str
    started_at: float = field(default_factory=time.time)
    bytes_down: int = 0
    remote_chain: str | None = None  # CR-008 P2: the remote sign-in (session chain) this stream runs under; None = local


class SessionRegistry:
    def __init__(self) -> None:
        self.sessions: dict[str, LiveSession] = {}

    def count(self) -> int:
        return len(self.sessions)

    def by_user(self, user_id: str) -> int:
        return sum(1 for s in self.sessions.values() if s.user_id == user_id)


REGISTRY = SessionRegistry()


def remote_live_by_chain() -> dict[str, int]:
    """CR-008 P2: live streams per remote sign-in (the sessions list, the per-session cap, /health)."""
    out: dict[str, int] = {}
    for s in list(REGISTRY.sessions.values()):
        if s.remote_chain:
            out[s.remote_chain] = out.get(s.remote_chain, 0) + 1
    return out


REMOTE_CAP_HE = "הגעת למכסת הזרמים החיים בגישה מרחוק ({cap} במקביל לכל כניסה). סגור צפייה אחרת ונסה שוב."


def _remote_chain(conn) -> str | None:
    """The remote sign-in (session chain) a remote request / WebSocket runs under; None on the local channel."""
    from ..remote_channel import is_remote

    if not is_remote(conn):
        return None
    from ..services import ha_user_auth

    s = ha_user_auth.session_of(conn)
    return s.sign_in() if s is not None else None


CAP_AUDIT_EVERY_S = 60.0
_cap_audited: dict[str, tuple[float, int]] = {}  # sign-in -> (last audit row, refusals since)


def cap_audit_details(chain: str | None, cap: int) -> dict[str, Any] | None:
    """Review L2: a player retrying against the cap must not flood the audit log - one row per sign-in per minute, with
    the number of refusals folded into it (`suppressed`); None = count this one and write nothing."""
    key = chain or ""
    now = time.time()
    last, since = _cap_audited.get(key, (0.0, 0))
    if now - last < CAP_AUDIT_EVERY_S:
        _cap_audited[key] = (last, since + 1)
        return None
    if len(_cap_audited) > 2000:
        for k in [k for k, v in _cap_audited.items() if now - v[0] > CAP_AUDIT_EVERY_S]:
            _cap_audited.pop(k, None)
    _cap_audited[key] = (now, 0)
    return {"max": cap, **({"suppressed": since} if since else {})}


def remote_cap_refusal(chain: str | None, cap: int) -> ApiError | None:
    """CR-008 P2 `remote.max_live_streams`: the N+1st live stream of one remote sign-in is refused (429)."""
    if chain is None:
        return None
    active = remote_live_by_chain().get(chain, 0)
    if active < cap:
        return None
    return ApiError(429, "remote_live_cap", fmt(REMOTE_CAP_HE, cap=cap), retryable=True, details={"max": cap, "active": active})


def _stream_for(conn: sqlite3.Connection, camera_id: str) -> sqlite3.Row:
    cam = store.camera(conn, camera_id)
    if not cam:
        raise ApiError(404, "not_found", "המצלמה לא נמצאה.")
    if not cam["enabled"]:
        raise ApiError(409, "camera_disabled", "המצלמה מושבתת במערכת.")
    return cam


def ensure_camera_stream(settings: Settings, cam: sqlite3.Row, profile: str) -> str:
    from ..services import camera_sources

    if camera_sources.manual_of(cam) is not None:
        # CAMERA-STREAM-SOURCES-2410: the camera's own RTSP address (a `with_source` row) - its `smplwise_cam_` stream, never the recorder's
        return camera_sources.ensure_stream(settings, cam, profile)
    if camera_sources.is_standalone(cam):  # a camera without a recorder that was not given its source: never a recorder connection
        raise ApiError(409, "source_missing", camera_sources.MSG["source_missing"])
    name = g2.stream_name(cam["recorder_id"], cam["channel"], profile)
    client = g2.Go2rtc(settings)
    from ..recorder_scope import camera_settings

    from ..services.recorders import vendor_io

    rs = camera_settings(settings, cam)  # CR-024: the camera's recorder
    from ..services.recorders import frigate_io

    if frigate_io.handles(rs):
        # TKFRIGLIVE: live video only through Frigate's own restream (read-only toward Frigate, our `smplwise_` stream as the
        # consumer); without one the client keeps the refreshing still (GET /cameras/{id}/snapshot.jpg)
        from ..mode import ensure_recorder_enabled
        from ..services.recorders import frigate_restream

        ensure_recorder_enabled(rs)  # CR-024: a disabled recorder's stream is never (re)created
        try:
            found = frigate_io.restream_source(rs, cam["recorder_id"], cam["source_ref"] if "source_ref" in cam.keys() else None, profile, fetch=True)
        except ApiError as exc:
            if not exc.code.startswith("frigate_restream"):
                raise
            found = None
        if found is None:
            raise ApiError(409, "live_not_available", "למצלמה הזו אין כרגע וידאו חי; מוצגת תמונה מתעדכנת.", details={"fallback": "still", "recorder_id": cam["recorder_id"]})
        client.ensure_stream(name, found[1], check=frigate_restream.refuse_foreign(found[0]))
        return name
    if not vendor_io.handles(rs):
        client.ensure_stream(name, g2.hikvision_rtsp_url(rs, cam["channel"], profile))
        return name
    # COLOR-FOLLOWUP-2621: the listing ensure_stream fetches anyway is read first, so the colour fix's codec guard sees go2rtc's producer
    # codec of this stream before the source is built (vendor_io.live_fix_codec); no extra request. A stand-in without `streams=` is
    # called as before.
    try:
        listed = client.list_streams() if g2.takes_listing(client) else None
    except ApiError:
        listed = None  # go2rtc did not answer: built and ensured as before (ensure_stream reports go2rtc's failure as it did)
    try:
        # COLOR-FLAG-2620: the registry codec picks the colour fix's filter - the same value the stream sync uses, so both write one source
        src = vendor_io.LiveSources().url(rs, cam["recorder_id"], cam["channel"], profile, lc.registry_codecs(cam).get(profile))
    except ApiError as exc:
        if not _keep_existing_stream(client, name, exc, listed):
            raise
        return name
    if listed is None:
        client.ensure_stream(name, src)
    else:
        client.ensure_stream(name, src, streams=listed)
    return name


def _base_name(cam: Any, profile: str) -> str:
    """The camera's own go2rtc stream name of `profile`: `smplwise_cam_<id>_<profile>` for a manual source (CAMERA-STREAM-SOURCES-2410),
    else the recorder channel's `smplwise_<recorder>_ch<n>_<profile>`."""
    from ..services import camera_sources

    if camera_sources.manual_of(cam) is not None:
        return camera_sources.stream_name(str(cam["id"]), profile)
    return g2.stream_name(cam["recorder_id"], cam["channel"], profile)


def transcode_name(cam: Any, profile: str) -> str:
    """LIVE-H265-2341's H.264 variant of the camera's own stream (`<base>_h264`), for a manual source too."""
    from ..services import camera_sources

    if camera_sources.manual_of(cam) is not None:
        return camera_sources.transcode_name(str(cam["id"]), profile)
    return lc.transcode_stream_name(cam["recorder_id"], cam["channel"], profile)


def live_choice(settings: Settings, cam: sqlite3.Row, profile: str, can_h265: bool | None, policy: str, max_transcodes: int) -> lc.Choice:
    """LIVE-H265-2341: which stream this viewer gets (services/live_codec.py). The registry's codecs first; a profile the
    registry does not know is looked up in what go2rtc's producer reported (read-only `GET /api/streams`) - only when the
    browser said it cannot decode H.265, so an ordinary open costs nothing extra."""
    codecs = lc.registry_codecs(cam)
    if can_h265 is False and lc.normalize_policy(policy) != "off" and (codecs.get(profile) is None or codecs.get(lc.other_profile(profile)) is None):
        try:
            listed = g2.Go2rtc(settings).list_streams()
            observed = {p: getattr(listed.get(_base_name(cam, p)), "video_codec", None) for p in lc.PROFILES}
            codecs = lc.merge_observed(codecs, observed)
        except (ApiError, ValueError):
            pass  # go2rtc not reachable for the listing: the registry alone decides (the socket's own open reports an outage)
    return lc.choose(policy, profile, codecs, can_h265, max_transcodes=max_transcodes)


def ensure_live_stream(settings: Settings, cam: sqlite3.Row, choice: lc.Choice, *, hardware: bool = False) -> str:
    """The go2rtc stream for a choice: the camera's own stream of the chosen profile, or (transcode) that stream plus its
    H.264 variant in our namespace (`smplwise_<recorder>_ch<n>_<profile>_h264`, source `ffmpeg:<our stream>#video=h264`,
    `#hardware` appended when `media.h265_transcode_hw` is auto - H265-FIRST-2640)."""
    base = ensure_camera_stream(settings, cam, choice.profile)
    if choice.kind != "transcode":
        return base
    name = transcode_name(cam, choice.profile)
    g2.Go2rtc(settings).ensure_stream(name, lc.transcode_source(base, hardware=hardware))
    return name


async def _refuse_choice(websocket: WebSocket, value: str, message: str, code: int, **extra: Any) -> None:
    """LIVE-H265-2341: a live socket refused for its codec (`h265_unsupported`, close 4415) or the transcode cap
    (`transcode_cap`, close 4430): accepted first so the player sees the reason and its Hebrew text."""
    await close_with_error(websocket, {"type": "error", "value": value, "message": message, **extra}, code)


VIDEO_SERVICE_DOWN_HE = "שירות הווידאו לא זמין"
MEDIA_DOWN_CODES = frozenset({"media_unavailable", "media_not_configured"})


def _json_dumps_error(code: str, settings: Settings) -> str:
    """The relay's upstream-failure frame, with the video service's state so the player can tell "down" from "this stream" (HEALTH-GO2RTC-2430)."""
    import json as _json

    from ..services import media_reach

    return _json.dumps({"type": "error", "value": code, "media": media_reach.REACH.view(settings)["state"]})


async def refuse_media(websocket: WebSocket, settings: Settings, code: str) -> None:
    """HEALTH-GO2RTC-2430: a live / playback socket that cannot get its stream because the video service is down or not set (or is
    known unreachable): accepted first and told why in one
    `{"type":"error","value":<code>,"message":…,"media":<state>}` frame, then closed 4503. Lab 11.11: a close before accept (or a bare
    4503) reached the browser through HA ingress as a plain close 1000, so the player never knew the video service was down and
    retried blind. `media` is services/media_reach's state (reachable / unreachable / ...), never an address."""
    from ..services import media_reach

    state = media_reach.REACH.view(settings)["state"]
    if code not in MEDIA_DOWN_CODES and state != media_reach.UNREACHABLE:
        # a stream-level refusal (a recorder read, a station offline): unchanged - the bare 4503 each player already handles
        with contextlib.suppress(Exception):
            await websocket.close(code=4503)
        return
    await close_with_error(websocket, {"type": "error", "value": code, "message": VIDEO_SERVICE_DOWN_HE, "media": state}, 4503)


# AZIA-LIVE-2331: device reads that fail for a moment (the NVR's HTTP server busy or slow while many tiles open). A disabled
# recorder, a missing connection, a refused login or a changed TLS certificate are not here: those still refuse the socket.
LIVE_SOURCE_TRANSIENT = frozenset({"source_unavailable", "source_timeout", "deadline_exceeded", "nvr_busy", "source_invalid", "source_too_large"})


def _keep_existing_stream(client: g2.Go2rtc, name: str, exc: ApiError, listed: dict[str, g2.StreamInfo] | None = None) -> bool:
    """A Provision live source could not be rebuilt from the device (transient read failure): when go2rtc already holds our
    stream with a source (written by the stream sync or an earlier viewer), the viewer gets that stream instead of a refused
    socket. Nothing is written to go2rtc here."""
    if exc.code not in LIVE_SOURCE_TRANSIENT:
        return False
    try:
        existing = (listed if listed is not None else client.list_streams()).get(name)  # the caller's listing when it has one
    except ApiError:
        return False
    if existing is None or not existing.sources:
        return False
    log.warning("live source for %s not re-read from the recorder (%s); the existing go2rtc stream is used", name, exc.code)
    return True


@router.post("/media/streams/sync")
def sync_streams(request: Request, force: bool = Query(False), principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Pre-create our namespaced streams in go2rtc for every enabled camera (idempotent, bounded). Also runs
    automatically after each discovery when go2rtc is configured.

    FIX-2632-REVIEW: the answer names the recorders whose streams could not be built (`failed_recorders`, and
    `failed_recorder_details`: name, code, `streams` of `of`) - the run itself is a 200 since NMC-VIDEO-2632. `force=true` writes every
    recorder-channel stream again whatever go2rtc lists and whatever the add-on recorded (same permission; audited with `forced`);
    everyone watching is reconnected, so the screen asks first."""
    require(conn, principal, "sources.configure", INSTALLATION)
    ensure_nvr(settings_of(request))  # NVR-less mode: no camera streams to create (after the permission check)
    ensure_capability(settings_of(request), "live_video")  # NN1: no go2rtc = 409 capability_unavailable, never a 503
    closed = Sources(conn, principal).closed_recorders("sources.configure")  # PAGE-ACCESS-2770-SWEEP
    if force:  # reconnects everyone who watches any recorder: not for a person to whom one of them is closed
        for rid in sorted(closed)[:1]:
            page_sources.refuse(conn, principal, "recorder", rid, "sources.configure", _rid(request))
    out = autosync.ensure_streams(settings_of(request), conn, actor=principal, request_id=_rid(request), reason="manual", force=force)
    return _without_recorders(out, closed) if closed else out


def _without_recorders(out: dict[str, Any], closed: frozenset[str]) -> dict[str, Any]:
    """The sync's answer without the names of the closed recorders (its counts are the installation's)."""
    details = [d for d in out.get("failed_recorder_details") or [] if d["recorder_id"] not in closed]
    failed = out.get("failed_recorders")
    kept = {k: v for k, v in failed.items() if k not in closed} if isinstance(failed, dict) else [r for r in failed or [] if r not in closed]
    prefixes = tuple(f"{g2.STREAM_PREFIX}{rid}_ch" for rid in closed)
    return {**out, "streams": [n for n in out.get("streams") or [] if not str(n).startswith(prefixes)],
            **({"failed_recorder_details": details} if "failed_recorder_details" in out else {}), **({"failed_recorders": kept} if "failed_recorders" in out else {})}


def _open_streams(conn: sqlite3.Connection, closed: frozenset[str]) -> tuple[str, ...]:
    """The beginnings of the stream names that belong to the cameras left open (a recorder's channel, or a camera with its own address)."""
    from ..services import camera_sources

    out: list[str] = []
    for r in store.camera_streams(conn):
        if r["id"] in closed:
            continue
        for name in (lambda: g2.stream_name(r["recorder_id"], r["channel"], "sub"), lambda: camera_sources.stream_name(r["id"], "sub")):
            try:
                out.append(name().removesuffix("sub"))
            except (ValueError, TypeError):  # an id that gives no plain stream name has no stream
                continue
    return tuple(out)


@router.get("/media/streams")
def list_streams(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "sources.configure", INSTALLATION)
    ensure_capability(settings_of(request), "go2rtc")  # NN1: no go2rtc = 409 capability_unavailable, never a 503
    client = g2.Go2rtc(settings_of(request))
    with unlocked(conn):
        streams = client.list_streams()
    # GO2RTC-STREAM-SYNC-2436: `online` is "go2rtc pulls it right now"; an on-demand stream nobody watches is `state` "idle" (ready), not down
    ours = [{"name": s.name, "online": s.online, "state": s.state, "consumers": s.consumers, "sources": [g2.redact_source(s.name, u) for u in s.sources]}
            for s in streams.values() if s.name.startswith(g2.STREAM_PREFIX)]
    foreign = len(streams) - len(ours)
    closed = Sources(conn, principal).closed_cameras("sources.configure")
    if closed:  # PAGE-ACCESS-2770-SWEEP: only the streams of the cameras left open to him
        mine = _open_streams(conn, closed)
        ours = [s for s in ours if s["name"].startswith(mine)]
    info = client.info()
    # CR-LIVE-SOCKET-CAPS (03:F23, lead decision L9): go2rtc's whole `/api` answer carries its host and its configuration file
    # path; the one screen that reads this route (system diagnostics) shows the version only, so only the version leaves
    return {"go2rtc": {"version": info.get("version")}, "streams": ours, "foreign_streams": foreign}


@router.get("/media/sessions")
def list_sessions(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    require(conn, principal, "system.configure", INSTALLATION)
    now = time.time()
    sources = Sources(conn, principal)  # PAGE-ACCESS-2770-SWEEP: a session names its camera (an id that is no camera is a station's or a home camera's)
    closed = sources.closed_any("system.configure", "video.live")
    others = sources.recorder(None, "video.live")
    return {
        "sessions": [
            {"id": s.id, "camera_id": s.camera_id, "stream": s.stream, "username": s.username, "seconds": int(now - s.started_at), "bytes_down": s.bytes_down}
            for s in REGISTRY.sessions.values()
            if s.camera_id not in closed and (others or store.camera(conn, s.camera_id) is not None)
        ],
        "max_live_sessions": setting_value(conn, "media.max_live_sessions"),
    }


def video_policy_for(conn: sqlite3.Connection, principal: Principal, channel: str) -> dict[str, Any]:
    """VIDEO-TRANSPORT-2400: the transport policy of THIS viewer on THIS channel (services/video_transport.py) - the installation's
    `media.transport_default`, the viewer's own `video.transport` (/me/prefs) and the remote settings."""
    from ..services import user_prefs
    from ..services import video_transport as vt

    s = read_settings(conn)
    personal = user_prefs.get_prefs(conn, principal.user_id)["prefs"].get(vt.PERSONAL_KEY)
    remote = {k: v for k, v in s.items() if k.startswith("remote.")} if channel == "remote" else None
    return vt.policy(s[vt.INSTALLATION_KEY], personal, channel, remote)


@router.get("/media/video-policy")
def video_policy(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """VIDEO-TRANSPORT-2400: how every live player of the caller travels on this channel (`choice` auto | webrtc | mse, its `source`
    personal | installation | default, the ordered `order`, the remote settings that shape a remote plan). The one decision every
    player executes; an explicit choice is never overridden. Any signed-in caller (it reads only the caller's own preference and
    product settings every player already follows); no permission is granted by it."""
    from ..remote_channel import channel_of

    return video_policy_for(conn, principal, channel_of(request))


@router.get("/media/live/{camera_id}")
def live_info(camera_id: str, request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn), profile: str = Query("sub", pattern="^(sub|main)$")) -> dict[str, Any]:
    """What the player needs before opening the socket: permission, transport default and the relay path."""
    require_camera(conn, principal, camera_id, "video.live")  # T055: 403 before 404
    from ..services import camera_sources

    cam = camera_sources.with_source(conn, store.camera(conn, camera_id))
    if camera_sources.manual_of(cam) is None:
        ensure_nvr(settings_of(request))  # NVR-less mode: 409 after the permission check (CAMERA-STREAM-SOURCES-2410: not for a manual source)
    cam = camera_sources.with_source(conn, _stream_for(conn, camera_id))
    s = read_settings(conn)
    chain = _remote_chain(request)
    refusal = remote_cap_refusal(chain, s["remote.max_live_streams"])
    if refusal is not None:
        details = cap_audit_details(chain, s["remote.max_live_streams"])
        if details is not None:
            audit(conn, actor=principal, action="video.live", decision="denied", resource_type="camera", resource_id=camera_id, reason="remote_live_cap",
                  details=details)
        raise refusal
    return {
        "camera_id": cam["id"],
        "profile": profile,
        "ws_path": f"api/v1/media/live/{cam['id']}/ws?profile={profile}",
        "transport_default": s["media.transport_default"],
        # VIDEO-TRANSPORT-2400: the caller's policy and the steps a player of this profile walks (services/video_transport.py)
        "video_plan": _live_plan(conn, principal, request, cam, profile),
        "max_live_sessions": s["media.max_live_sessions"],
        "active_sessions": REGISTRY.count(),
        "media_configured": bool(settings_of(request).go2rtc_url),
        # LIVE-H265-2341: the codec of each profile as the registry knows it, and how an H.265 stream is handled
        "codecs": lc.registry_codecs(cam),
        "h265": {"policy": lc.normalize_policy(s["media.h265_policy"]), "max_transcodes": s["media.h265_max_transcodes"], "active_transcodes": len(lc.BUDGET.active()),
                 "transcode_hw": lc.normalize_transcode_hw(s.get("media.h265_transcode_hw"))},
        **({"remote_live": {"max": s["remote.max_live_streams"], "active": remote_live_by_chain().get(chain, 0)}} if chain else {}),
    }


def _live_plan(conn: sqlite3.Connection, principal: Principal, request: Request, cam: Any, profile: str) -> dict[str, Any]:
    from ..remote_channel import channel_of
    from ..services import video_transport as vt

    pol = video_policy_for(conn, principal, channel_of(request))
    import json as _json

    try:
        caps = _json.loads(cam["capabilities_json"] or "{}")
        encoding = caps.get("encoding") if isinstance(caps, dict) and isinstance(caps.get("encoding"), dict) else None
    except (ValueError, TypeError, KeyError, IndexError):  # the plan stays without the registry's WebRTC verdicts
        encoding = None
    remote = pol.get("remote") or {}
    steps = vt.plan_steps(pol["choice"], pol["channel"], profile, mse_fallback=remote.get("mse_fallback", True),
                          webrtc_ok=vt.webrtc_ok_from_encoding(encoding) if encoding else None)
    return {**pol, "steps": steps, "plan": vt.encode(steps)}


# VIDEO-SUB-FALLBACK-2402: why a player opened the MAIN stream of a tile whose quality is automatic (sw-live-player `subFallback`)
PROFILE_FALLBACKS = ("sub_no_media", "sub_connect", "sub_error", "sub_remembered")
# MAIN-REFUSED-SUB-2840: why a player opened the SUB stream of a tile that asked for the main one - the recorder refused it just now, or
# the tab remembers that it did
MAIN_FALLBACKS = ("main_refused", "main_remembered")
PROFILE_FALLBACK_PATTERN = "^(" + "|".join(PROFILE_FALLBACKS + MAIN_FALLBACKS) + ")$"


def profile_fallback_details(profile: str, fallback: str | None) -> dict[str, Any] | None:
    """The audit details of a sub -> main fallback socket (only a main-profile socket can be one), or of a main -> sub one
    (MAIN-REFUSED-SUB-2840: only a sub-profile socket); None otherwise."""
    if fallback in MAIN_FALLBACKS and profile == "sub":
        log.info("live stream: main -> sub fallback (%s)", fallback)
        return {"profile_fallback": {"from": "main", "to": "sub", "reason": fallback}}
    if not fallback or fallback not in PROFILE_FALLBACKS or profile != "main":
        return None
    log.info("live stream: sub -> main fallback (%s)", fallback)
    return {"profile_fallback": {"from": "sub", "to": "main", "reason": fallback}}


# WEBRTC-REACH-2590: why a player opened this MSE socket instead of WebRTC - its WebRTC attempt reached no ICE connection in the
# player's bound (`ice_timeout`), or the tab remembers such a miss and started on MSE (`ice_remembered`). NMC-VIDEO-2632: or go2rtc did
# not answer the offer within the player's answer bound (`answer_timeout`: the video server was slow to start the stream - not a
# network fact, so never counted for the "WebRTC from outside" check). A closed set.
TRANSPORT_FALLBACKS = ("ice_timeout", "ice_remembered", "answer_timeout")
TRANSPORT_FALLBACK_PATTERN = "^(" + "|".join(TRANSPORT_FALLBACKS) + ")$"


def transport_fallback_details(websocket: Any, reason: str | None, viewer: str | None = None) -> dict[str, Any] | None:
    """The audit details of an MSE socket that replaces WebRTC (no address: the reason and the channel only); an `ice_timeout` is also
    counted for the administrator's "WebRTC from outside" check (services/webrtc_reach.py) - at most once per viewer (the socket's
    signed-in user) per 10 minutes (SEC-2600-LOW finding 9: the parameter is the player's own report, so one viewer's many sockets
    must not tilt the verdict). The audit detail is written for every such socket. None when the socket names no reason."""
    if not reason or reason not in TRANSPORT_FALLBACKS:
        return None
    from ..remote_channel import channel_of
    from ..services import webrtc_reach

    channel = channel_of(websocket)
    if reason == "ice_timeout":
        webrtc_reach.OBSERVED.note_ice_timeout(channel, viewer=viewer)
    return {"transport_fallback": {"from": "webrtc", "to": "mse", "reason": reason, "channel": channel}}


def _merge(*parts: dict[str, Any] | None) -> dict[str, Any] | None:
    out: dict[str, Any] = {}
    for p in parts:
        if p:
            out.update(p)
    return out or None


def _tail(resource_id: str) -> str:
    """The last characters of a resource id for a log line (a station id is a device serial - never logged whole)."""
    return ("..." + resource_id[-6:]) if len(resource_id) > 6 else resource_id


async def _principal_for_ws(websocket: WebSocket) -> Principal | None:
    settings: Settings = websocket.app.state.settings
    db: Database = websocket.app.state.db

    from ..remote_channel import is_remote

    if is_remote(websocket):
        # CR-008: the /arx channel - Origin must be this host, then the Arx session cookie (or an HA bearer token,
        # validated without blocking the event loop); the socket closes when its session is revoked
        from ..services import ha_user_auth

        principal = await ha_user_auth.remote_principal_ws(websocket, settings)
        if principal is None:
            return None
    else:
        class _Req:  # duck-typed view of the websocket for resolve_principal
            headers = websocket.headers
            client = websocket.client
            scope = websocket.scope

        try:
            principal = resolve_principal(_Req(), settings)  # type: ignore[arg-type]
        except ApiError:
            return None

    def _touch() -> None:
        # XSECFOLLOW-297 (review follow-up a): the same checks as auth._principal on an HTTP request - the service Home Assistant user is
        # refused (403 service_account) and the required-sensors policy blocks a socket of a blocked user (presence.enforce: exact /
        # whole-segment exempt routes; no socket route is exempt, `/me/ws` included - it carries notifications). Every socket of the
        # product (live / Home Assistant camera / playback / intercom live, talk and listen / events / wall / me / ha) resolves its
        # caller here, so none of them is a way around the block. The refusal's audit row commits (Database.connection on ApiError).
        # LOWS-BACKEND-2550 (SEC-6): and the home-interface gate (auth.shared_steps runs it for every HTTP request) - a person limited to
        # the home interface opens only the home interface's own sockets, and not a category the administrator hid for them.
        # SUPPORT-WINDOW-2670: and the support window's own judgement once more (as auth.shared_steps does for HTTP), whatever kind of
        # session the socket came with - the product session judged it already (local_identity.remote_principal_ws), an app session did not.
        # PAGE-ACCESS-2770-SWEEP: and the page choice and the closed recorders (auth.shared_steps runs both for every HTTP request); a choice
        # that changes while the socket is open is followed by the socket itself (services/page_sources.SocketGate)
        from ..services import home_interface, page_access, page_sources, presence, service_identity, support_windows

        with db.connection() as conn:
            service_identity.refuse_service_principal(conn, principal, None)
            touch_user(conn, principal)
            maybe_bootstrap(conn, settings, principal, None)
            presence.enforce(conn, principal, websocket.scope.get("path") or "", websocket.headers.get("user-agent"), None,
                             root_path=websocket.scope.get("root_path") or "")
            home_interface.enforce(conn, principal, websocket.scope.get("path") or "", None,
                                   root_path=websocket.scope.get("root_path") or "", method="GET")
            page_access.enforce(conn, principal, websocket.scope.get("path") or "", None,
                                root_path=websocket.scope.get("root_path") or "", method="GET")
            page_sources.guard(conn, principal, websocket)
            support_windows.enforce(conn, principal, websocket.scope.get("path") or "", root_path=websocket.scope.get("root_path") or "", socket=True)

    try:
        await run_in_threadpool(_touch)
    except ApiError as exc:
        await _refuse_socket(websocket, exc)
    return principal


async def _refuse_socket(websocket: WebSocket, exc: ApiError) -> None:
    """XSECFOLLOW-297: a socket refused after its caller was identified (presence_required, service_account). Accepted first so the
    client sees the reason (a close before accept is a bare handshake failure), one `{"type":"error","value":<code>,"message":…}`
    frame, then close 4403 - raised as WebSocketException, so no route handler runs past _principal_for_ws (its own `None -> 4401`
    branch would read as "signed out" and send the app back to the sign-in page)."""
    from starlette.exceptions import WebSocketException

    await close_with_error(websocket, {"type": "error", "value": exc.code, "message": exc.user_message}, None)
    raise WebSocketException(code=4403, reason=exc.code)


async def _refuse_remote_cap(websocket: WebSocket, db: Database, principal: Principal, camera_id: str, refusal: ApiError, chain: str | None, resource_type: str = "camera") -> None:
    """The remote live cap on the socket: accepted first so the browser sees the reason (a close before accept is a
    bare handshake failure), then `{"type":"error","value":"remote_live_cap","message":…}` and close 4429 (the player
    shows its "stream quota reached" state for 4429). Audited like the HTTP refusal (throttled per sign-in)."""
    details = cap_audit_details(chain, int(refusal.details.get("max") or 0))

    def _write() -> None:
        with db.connection() as conn:
            audit(conn, actor=principal, action="video.live", decision="denied", resource_type=resource_type, resource_id=camera_id, reason="remote_live_cap",
                  details=details)

    if details is not None:
        with contextlib.suppress(Exception):
            await run_in_threadpool(_write)
    await close_with_error(websocket, {"type": "error", "value": "remote_live_cap", "message": refusal.user_message, "max": refusal.details.get("max")}, 4429)


async def _live_relay(
    websocket: WebSocket,
    *,
    settings: Settings,
    db: Database,
    principal: Principal,
    decision: Decision,
    resource_type: str,
    resource_id: str,
    make_stream: Callable[[], str],
    lease: CameraLease,
    chain: str | None,
    remote_cap: int,
    cap: int | None = None,
    on_text: Callable[[str], str | None] | None = None,
    on_end: Callable[[str, float], None] | None = None,
    hello: dict[str, Any] | None = None,
    extra: dict[str, Any] | None = None,
) -> None:
    """The part of a live socket that is the same for every source, once the viewer is authorized and both caps passed:
    make the go2rtc stream (sync, thread pool), register the session in the shared budget, relay, audit start / stop.
    `lease` (T055) keeps the stream only while the viewer still holds video.live on the resource (re-checked on every access
    change of the user and every leases.RECHECK_S). `on_text` rewrites go2rtc's text frames, `on_end(reason, seconds)` sees how
    the session ended - the Home Assistant camera's route uses both (services/ha_camera_streams.py)."""
    try:
        name = await run_in_threadpool(make_stream)
    except ApiError as exc:
        log.warning("live stream for %s %s refused: %s", resource_type, resource_id, exc.code)
        await refuse_media(websocket, settings, exc.code)
        return

    client = g2.Go2rtc(settings)
    session = LiveSession(id=uuid.uuid4().hex[:10], camera_id=resource_id, stream=name, user_id=principal.user_id, username=principal.username,
                          remote_chain=chain)

    def _audit(action: str, details: dict[str, Any]) -> None:
        def _write() -> None:
            with db.connection() as conn:
                audit(conn, actor=principal, action=action, decision="allowed", resource_type=resource_type, resource_id=resource_id, details=details, under=decision)

        try:
            retry_locked(_write, what=f"audit {action}")  # a busy database delays the row, it does not lose it
        except sqlite3.Error as exc:  # never let bookkeeping kill or leak a live session
            log.error("audit %s for live session %s failed: %s", action, session.id, exc)

    await websocket.accept()
    # CR-LIVE-SOCKET-CAPS (03:F07): the installation cap (`media.max_live_sessions`) again, with nothing awaited before the
    # registration. The route's own check ran before the codec choice and the stream creation (seconds): a wall opening
    # sixteen tiles at once passed sixteen checks before one registration. Only the racing surplus is refused, 4429 as there.
    if cap is not None and REGISTRY.count() >= cap:
        with contextlib.suppress(Exception):
            await websocket.close(code=4429)
        return
    # re-checked with nothing awaited before the registration: two starts of one sign-in cannot both pass the cap
    refusal = remote_cap_refusal(chain, remote_cap)
    if refusal is not None:
        await _refuse_remote_cap(websocket, db, principal, resource_id, refusal, chain, resource_type)
        return
    REGISTRY.sessions[session.id] = session
    lease.gate = SocketGate(db, principal, websocket)  # PAGE-ACCESS-2770-SWEEP: a page closed while the video plays ends it too
    if hello is not None:
        # LIVE-H265-2341: which stream the server chose (`arx/stream`), before go2rtc's own signalling; a player that does not
        # know the frame ignores it (an unknown `type`)
        import json as _json

        with contextlib.suppress(Exception):
            await websocket.send_text(_json.dumps({"type": "arx/stream", "value": hello}, ensure_ascii=False))

    # VIDEO-TRANSPORT-2400 (lab audit finding 8): what the sockets said - the transport asked for, the first media byte, go2rtc's
    # first error frame (sanitized) - so a session that ends at once is explainable (services/live_diag.py)
    from ..services.live_diag import LiveDiag

    diag = LiveDiag()
    # HEALTH-WARN-2620 / RECORDER-DOWN-2641: does this recorder's video play? Proven by the frames this session receives, when it
    # receives them - not by go2rtc's answer, and not by the moment the viewer leaves (services/video_evidence.py)
    from ..services.video_evidence import SessionWatch

    video_watch = SessionWatch(name)

    def on_down(n: int) -> None:
        session.bytes_down += n
        diag.down_bytes()
        video_watch.media()

    started = [False]
    refused = asyncio.Event()  # MAIN-REFUSED-SUB-2840: the recorder refused the main stream; the session ends (below)
    refused_frame: list[str] = []  # the frame that says so

    def observed_text(text: str) -> str | None:
        try:
            diag.down_text(text)
            if diag.transport and not started[0]:
                # COLOR-FOLLOWUP-2621 (M1): go2rtc answered, so the stream's source started (the codec guard's evidence, at once)
                started[0] = True
                colour_evidence.note_started(name)
        except Exception:  # noqa: BLE001 - an observer never breaks the relay
            pass
        # VIDEO-SECFIX-2520 (deep review V-01): no route forwards go2rtc's error text - a recorder or manual-source camera gets
        # the shared fixed code (services/relay.sanitize_upstream_frame); a route with its own rule passes one built on it
        out = (on_text or sanitize_upstream_frame)(text)
        if out in MAIN_REFUSED_FRAMES:
            refused_frame[:] = [out]
            refused.set()
            return None  # sent below, once this session is out of the viewing limits: the viewer's sub stream needs the place
        return out

    # COLOR-FOLLOWUP-2621: the SPS of the MSE init segment go2rtc sends first says whether this viewer receives the bad colour flag
    # (services/colour_evidence.py; a recorder camera's stream only, read once, a few KB, never a frame kept)
    from ..services import colour_evidence

    colour_probe = colour_evidence.InitProbe(name)

    def observed_up(payload: str | bytes) -> None:
        # REVIEW-FIXES-2631 (review 2630 M2): when the viewer's `mse` / WebRTC request went upstream - only the wait since then counts
        # as "go2rtc did not answer" (an idle or stalled client never asked, so it is no evidence about the colour filter)
        if isinstance(payload, str):
            diag.up_text(payload)

    reason = "ended"
    try:
        await run_in_threadpool(_audit, "video.live.start", {"session": session.id, "stream": name, **(extra or {})})
        probe_kw: dict[str, Any] = {"on_bytes": colour_probe.feed} if colour_probe.key is not None else {}
        if getattr(on_text, "func", None) is sanitize_main_frame:
            probe_kw["stop_event"] = refused
        reason = await relay_ws(websocket, client.ws_url(name), client.ws_headers(), on_down, should_stop=lease.should_stop, on_text=observed_text,
                                on_up=observed_up, **probe_kw)
        if lease.lost:
            reason = "access_lost"
        elif refused.is_set():
            reason = RECORDER_REFUSED
        # T074: `answer N ms` appended (WebRTC media flows outside this socket, so its first media is "-"; the answer is the
        # server-side time-to-camera proxy). scripts/gate/video_timing.py parses this line; keep the prefix stable.
        log.info("live session %s ended: %s (transport %s, first media %s ms, answer %s ms)", session.id, reason, diag.transport or "-",
                 diag.ttff_ms if diag.ttff_ms is not None else "-", diag.answer_ms if diag.answer_ms is not None else "-")
    except Exception as exc:  # upstream refused / dropped
        reason = "upstream_failure"
        log.warning("live session %s upstream failure: %s", session.id, type(exc).__name__)
        with contextlib.suppress(Exception):
            await websocket.send_text(_json_dumps_error("upstream_unavailable", settings))
    finally:
        REGISTRY.sessions.pop(session.id, None)
        with contextlib.suppress(Exception):
            if reason == "access_lost":
                await websocket.send_text('{"type":"error","value":"access_lost"}')
                await websocket.close(code=4403)
            else:
                if reason == RECORDER_REFUSED:
                    await websocket.send_text(refused_frame[0])
                await websocket.close()
        seconds = time.time() - session.started_at
        diag_details = diag.details()
        if diag_details.get("upstream_error"):
            log.warning("live session %s (%s %s): go2rtc error %s: %s", session.id, resource_type, _tail(resource_id), diag_details["upstream_error"],
                        diag_details.get("upstream_error_text", ""))
        with contextlib.suppress(Exception):
            video_watch.ended(failed=bool(diag_details.get("upstream_error")) or reason == "upstream_failure")
        # COLOR-FOLLOWUP-2621 (M1): a recorder camera stream built WITH the colour filter that never started for this socket is the
        # codec guard's cold-start evidence (services/colour_evidence.note_session: the next build leaves the filter out)
        with contextlib.suppress(Exception):
            colour_evidence.note_session(name, seconds=seconds, asked_seconds=diag.asked_seconds(), upstream_failed=reason == "upstream_failure",
                                         **diag.start_outcome())
        await run_in_threadpool(_audit, "video.live.stop", {"session": session.id, "seconds": int(seconds), "bytes_down": session.bytes_down, "reason": reason,
                                                            **diag_details, **(extra or {})})
        if on_end is not None:
            with contextlib.suppress(Exception):
                on_end(reason, seconds)


@router.websocket("/media/live/{camera_id}/ws")
async def live_ws(websocket: WebSocket, camera_id: str, profile: str = Query("sub", pattern="^(sub|main)$"),
                  h265: str | None = Query(None, pattern="^(0|1)$"),
                  fallback: str | None = Query(None, pattern=PROFILE_FALLBACK_PATTERN),
                  transport_fallback: str | None = Query(None, pattern=TRANSPORT_FALLBACK_PATTERN)) -> None:
    """`h265` (LIVE-H265-2341): whether this browser decodes H.265 over the transport the player is about to use; absent =
    an older player, the stream as it is. `fallback` (VIDEO-SUB-FALLBACK-2402): this main-profile socket replaces a sub stream that
    gave no media (`sub_no_media`), never connected (`sub_connect`), was refused by go2rtc (`sub_error`) or is remembered as such for
    this browser session (`sub_remembered`), or (MAIN-REFUSED-SUB-2840) this sub-profile socket replaces a main stream the recorder
    refused (`main_refused` / `main_remembered`); recorded on the session's audit rows as `profile_fallback` (a closed set: anything else is
    refused by the route's validation). `transport_fallback` (WEBRTC-REACH-2590): this MSE socket replaces a WebRTC attempt whose ICE never
    connected (`ice_timeout`) or that the tab remembers as such (`ice_remembered`); recorded on the audit rows as `transport_fallback`."""
    settings: Settings = websocket.app.state.settings
    db: Database = websocket.app.state.db

    principal = await _principal_for_ws(websocket)
    if principal is None:
        await websocket.close(code=4401)
        return

    h265_conf: dict[str, Any] = {}

    def _authorize() -> tuple[Decision | None, sqlite3.Row | None, int, int]:
        with db.connection() as conn:
            cam = store.camera(conn, camera_id)
            if not cam or not cam["enabled"]:
                return None, None, 0, 0
            from ..services import camera_sources

            cam = camera_sources.with_source(conn, cam)  # CAMERA-STREAM-SOURCES-2410: a manual source streams from its own address
            decision = camera_decision(conn, principal, camera_id, "video.live")
            if not decision.allowed:
                audit(conn, actor=principal, action="video.live", decision="denied", resource_type="camera", resource_id=camera_id, reason=decision.reason, under=decision)
            s = read_settings(conn)
            h265_conf.update(policy=s["media.h265_policy"], max=int(s["media.h265_max_transcodes"]), hw=lc.normalize_transcode_hw(s.get("media.h265_transcode_hw")))
            return decision, cam, s["media.max_live_sessions"], s["remote.max_live_streams"]

    decision, cam, cap, remote_cap = await run_in_threadpool(_authorize)
    allowed = bool(decision and decision.allowed)
    if not allowed or cam is None:
        await websocket.close(code=4403)
        return
    if REGISTRY.count() >= cap:
        await websocket.close(code=4429)
        return
    chain = _remote_chain(websocket)  # CR-008 P2: the remote sign-in's own budget (remote.max_live_streams)
    refusal = remote_cap_refusal(chain, remote_cap)
    if refusal is not None:
        await _refuse_remote_cap(websocket, db, principal, camera_id, refusal, chain)
        return

    can_h265 = None if h265 is None else h265 == "1"
    choice = await run_in_threadpool(live_choice, settings, cam, profile, can_h265, h265_conf.get("policy", lc.DEFAULT_POLICY),
                                     h265_conf.get("max", lc.DEFAULT_MAX_TRANSCODES))
    if choice.kind == "unsupported":
        log.info("live stream for camera %s (%s): H.265 the browser cannot decode, no alternative under the policy", camera_id, profile)
        await _refuse_choice(websocket, "h265_unsupported", choice.message, 4415)
        return
    token = uuid.uuid4().hex
    if choice.kind == "transcode":
        tname = transcode_name(cam, choice.profile)
        max_tc = h265_conf.get("max", lc.DEFAULT_MAX_TRANSCODES)
        if not lc.BUDGET.acquire(token, tname, max_tc):
            log.info("live stream for camera %s (%s): transcode cap %s reached", camera_id, profile, max_tc)
            await _refuse_choice(websocket, "transcode_cap", fmt(lc.TRANSCODE_CAP_HE, cap=max_tc), 4430, max=max_tc)
            return
    hello = {"requested": profile, "profile": choice.profile, "variant": choice.variant, "kind": choice.kind, "codec": choice.codec,
             **({"message": choice.message} if choice.fallback else {})} if can_h265 is not None else None
    try:
        await _live_relay(
            websocket, settings=settings, db=db, principal=principal, decision=decision, resource_type="camera", resource_id=camera_id,
            make_stream=lambda: ensure_live_stream(settings, cam, choice, hardware=h265_conf.get("hw", lc.DEFAULT_TRANSCODE_HW) == "auto"),
            # T055: the relay keeps the camera only while the viewer still holds video.live on it (re-checked on every access
            # change of the user and every leases.RECHECK_S) - a revoke of an unrelated camera no longer ends this stream
            # SUPPORT-WINDOW-2670: an installer's picture also ends with the support window itself, from memory (guard_lease)
            lease=support_windows.guard_lease(CameraLease(db, principal, camera_id, "video.live")), chain=chain, remote_cap=remote_cap, cap=cap, hello=hello,
            on_text=partial(sanitize_main_frame, has_main=stream_codecs.has_main(cam)) if profile == choice.profile == "main" else None,  # MAIN-REFUSED-SUB-2840
            extra=_merge(profile_fallback_details(profile, fallback), transport_fallback_details(websocket, transport_fallback, principal.user_id)),
        )
    finally:
        lc.BUDGET.release(token)


@router.websocket("/media/live-ha/{entity_id}/ws")
async def live_ha_ws(websocket: WebSocket, entity_id: str,
                     transport_fallback: str | None = Query(None, pattern=TRANSPORT_FALLBACK_PATTERN)) -> None:
    """Live video of a standalone Home Assistant camera the owner enabled (services/ha_camera_streams.py): the same relay,
    session budget, remote cap, lease and transport as an NVR camera's socket. Authorization: video.live installation-wide
    (a non-NVR camera has no camera scope - the rule of its picture), devices.read on the entity, and the camera opted in.
    go2rtc's error frames never reach the viewer (a fixed code replaces them: their text may carry the camera's address)."""
    settings: Settings = websocket.app.state.settings
    db: Database = websocket.app.state.db

    principal = await _principal_for_ws(websocket)
    if principal is None:
        await websocket.close(code=4401)
        return
    if not cc.HA_CAMERA_RE.fullmatch(entity_id):
        await websocket.close(code=4403)
        return

    def _authorize() -> tuple[Decision | None, int, int]:
        with db.connection() as conn:
            decision = authorize(conn, principal, "video.live", INSTALLATION)
            # PAGE-ACCESS-2770-SWEEP: a Home Assistant camera belongs to no recorder - the line "other" of the recorder choice
            other = Sources(conn, principal).recorder(None, "video.live")
            if not (decision.allowed and other and hls.viewer_allowed(conn, principal, entity_id)):
                audit(conn, actor=principal, action="video.live", decision="denied", resource_type="ha_entity", resource_id=entity_id,
                      reason=decision.reason if not decision.allowed else "not_available" if other else "recorder_closed", under=decision)
                return None, 0, 0
            s = read_settings(conn)
            return decision, s["media.max_live_sessions"], s["remote.max_live_streams"]

    decision, cap, remote_cap = await run_in_threadpool(_authorize)
    if decision is None:
        await websocket.close(code=4403)
        return
    if REGISTRY.count() >= cap:
        await websocket.close(code=4429)
        return
    chain = _remote_chain(websocket)
    refusal = remote_cap_refusal(chain, remote_cap)
    if refusal is not None:
        await _refuse_remote_cap(websocket, db, principal, entity_id, refusal, chain, "ha_entity")
        return

    await _live_relay(
        websocket, settings=settings, db=db, principal=principal, decision=decision, resource_type="ha_entity", resource_id=entity_id,
        make_stream=lambda: hls.ensure_ready(db, settings, entity_id),
        lease=hls.HaLiveLease(db, principal, entity_id), chain=chain, remote_cap=remote_cap, cap=cap,
        on_text=lambda text: hls.sanitize_frame(entity_id, text), on_end=lambda reason, seconds: hls.note_session_end(entity_id, reason, seconds),
        extra=transport_fallback_details(websocket, transport_fallback, principal.user_id),
    )


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    REGISTRY.sessions.clear()
    _cap_audited.clear()


register_reset(__name__, ("REGISTRY", "_cap_audited"), _reset_for_tests)  # CR-SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
