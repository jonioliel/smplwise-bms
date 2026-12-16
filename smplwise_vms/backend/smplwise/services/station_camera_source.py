"""AKUVOX-MEDIA-2700: where a WisKey station's camera picture and live video come from (the entry center's stills, the incoming call, the
station drawer, the home screen - every path that names the go2rtc stream `smplwise_wiskey_<station>`).

The order:
1. HOST - the station host WisKey reported with the served `overview` (server-side only, intercom_sync.station_host): the station's own
   source with SMPLWISE's credentials (wiskey_camera.credentials):
   a. the media routes WisKey publishes on the row (candidate of 16.12, AKUVOX_ARX_MEDIA_WIRE_HE.md; intercom_sync.station_media):
      `media.rtsp` {scheme, port, path} for the live video - and the still, taken from that stream - or, for a station with a still only,
      `media.snapshot` (go2rtc pulls the JPEG over HTTP(S)); scheme, port and path as published, after Arx's own checks;
   b. no published route: the path of the station's maker on port 554 (go2rtc.station_rtsp_path): Hikvision - and any maker Arx does
      not know - `/Streaming/Channels/101` exactly as before, Akuvox `/live/ch00_0`. The maker is WisKey's `provider` in the same reply
      (intercom_sync.station_provider), else the one Arx verified through the station capabilities (akuvox_readonly.provider_of).
2. HA - no host, but the station names a Home Assistant camera entity (`camera_entity`) and the bridge can answer `stream_source`
   (installed, paired, >= ha_camera_streams.BRIDGE_REQUIRED): that entity's stream source, read through the bridge exactly as
   services/ha_camera_streams.py reads a standalone camera's (the same transport, the same source policy and refusal codes, and on top
   the check that the source does not name another go2rtc stream), registered IN GO2RTC'S MEMORY under the station's own stream name
   (go2rtc's GetOrPatch through a frame grab, as the HOST path - no go2rtc configuration write). No Arx credential is needed on this path.
   WisKey sends no host for an Akuvox station today, so this is what shows its camera.
3. neither: `no_host` (`bridge_too_old` when the bridge is there but older than the stream-source service).

Whose identity reads the source (the bridge answers an active Home Assistant administrator only: a raw camera source is a credential):
- the administrator who chose to show this very camera live (ha_camera_streams' opt-in, `camera_card.ha_live`) while they still hold
  `sources.configure` (ha_camera_streams.reread_blocked) - the rule of that feature's own re-read;
- else the viewer, when they hold `sources.configure` (installation) and are not an Arx-only identity;
- else nobody: a stream go2rtc already holds from an earlier read is still shown, by name; otherwise `needs_admin`.
A read happens at most once per REREAD_MIN_INTERVAL_S per station and within ha_camera_streams' global re-read budget, and it is audited
(`intercom.station_camera.source`: the station, the entity, the stream, whose kind of identity read it, the outcome - never the source).

Secrets (ha_camera_streams' rule): the source travels bridge -> this process -> go2rtc's API and nowhere else - never in a log line, an
audit row, the database, an API answer or an error. This process keeps only the digest go2rtc's adapter keeps for any registration
(`go2rtc._REGISTERED`). GET /media/streams shows such a station stream's source as the scheme only (go2rtc.redact_source).

Tests: tests/test_akuvox_media_2700.py (fake WisKey overview, fake go2rtc, fake bridge transport; made-up addresses only)."""
from __future__ import annotations

import hashlib
import logging
import threading
import time
from dataclasses import dataclass
from typing import Any

from ..config import Settings
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, authorize
from ..test_reset import register_reset
from . import go2rtc as g2
from . import intercom_sync

log = logging.getLogger("smplwise.station_camera")

HOST, HA, NO_HOST, BRIDGE_TOO_OLD = "host", "ha", "no_host", "bridge_too_old"
READY, NEEDS_ADMIN = "ready", "needs_admin"
AUDIT_ACTION = "intercom.station_camera.source"
REREAD_MIN_INTERVAL_S = 30.0  # a station's source is read again at most this often (a failing source must not become a request loop)


# ---------------------------------------------------------------- 1. the station's own source (a host from WisKey)

def provider(settings: Settings, station_id: str) -> str | None:
    """The station's maker, lower case: WisKey's `provider` in the served reply, else the maker the capabilities verified; None unknown."""
    named = intercom_sync.SYNC.station_provider(settings, station_id)
    if named:
        return named
    from . import akuvox_readonly

    try:
        found = akuvox_readonly.provider_of(station_id)
    except Exception:  # noqa: BLE001 - an unreadable capabilities cache: the maker is unknown (the Hikvision path, as before)
        found = None
    if not isinstance(found, str) or not found.strip():
        return None
    return found.strip().lower()


def published(settings: Settings, station_id: str) -> dict[str, tuple[str, int, str]]:
    """The media routes WisKey published for the station (`rtsp`, `snapshot`), checked; {} when none (intercom_sync.station_media)."""
    return intercom_sync.SYNC.station_media(settings, station_id)


def video_only_off(settings: Settings, station_id: str) -> bool:
    """WisKey published a still and no live video for the station (a model without one, or its video turned off): no video here."""
    routes = published(settings, station_id)
    return "snapshot" in routes and "rtsp" not in routes


def sources_with(settings: Settings, station_id: str, host: str, username: str, password: str) -> tuple[str | None, str]:
    """(live video source or None, still source) of a station with a host, with the given credentials. In order: WisKey's published
    routes (`media.rtsp` - scheme, port and path as given; `media.snapshot` for a station with a still only), else the maker's default
    path on port 554 (Akuvox `/live/ch00_0`, else Hikvision's). The still comes from the video stream whenever there is one: the two share
    the station's stream name, and go2rtc keeps one source per name. Server-side only."""
    routes = published(settings, station_id)
    if "rtsp" in routes:
        video = g2.station_route_url(host, routes["rtsp"], username, password)
        return video, video
    if "snapshot" in routes:
        return None, g2.station_route_url(host, routes["snapshot"], username, password)
    video = g2.wiskey_rtsp_url(host, username, password, provider=provider(settings, station_id))
    return video, video


def host_video_source(conn: Any, settings: Settings, station_id: str, host: str) -> str | None:
    """The station's own live-video source with the credentials SMPLWISE holds; None when WisKey published a still only."""
    from . import wiskey_camera

    return sources_with(settings, station_id, host, *wiskey_camera.credentials(conn, settings, station_id))[0]


def host_still_source(conn: Any, settings: Settings, station_id: str, host: str) -> str:
    """The station's own source for a still (its video stream, else WisKey's published still route), with SMPLWISE's credentials."""
    from . import wiskey_camera

    return sources_with(settings, station_id, host, *wiskey_camera.credentials(conn, settings, station_id))[1]


# ---------------------------------------------------------------- which path

def bridge_state(conn: Any, settings: Settings) -> str:
    """`ok` (the bridge can answer `stream_source`), `too_old`, or `missing` (no go2rtc, no Home Assistant, no paired bridge)."""
    from . import ha_camera_streams as hls

    try:
        hls._ready(conn, settings)
    except ApiError as exc:
        return "too_old" if exc.code == "bridge_too_old" else "missing"
    return "ok"


def route(conn: Any, settings: Settings, station: dict[str, Any], *, bridge: str | None = None) -> str:
    """HOST | HA | BRIDGE_TOO_OLD | NO_HOST for one served station (`bridge`: a bridge_state the caller already has)."""
    if intercom_sync.SYNC.station_host(settings, station["id"]):
        return HOST
    if not station.get("camera_entity"):
        return NO_HOST
    state = bridge if bridge is not None else bridge_state(conn, settings)
    return HA if state == "ok" else BRIDGE_TOO_OLD if state == "too_old" else NO_HOST


def require_ha(conn: Any, settings: Settings, station: dict[str, Any]) -> None:
    """For a station without a host: ApiError unless the Home Assistant path can be used (the codes the still route answers)."""
    r = route(conn, settings, station)
    if r == BRIDGE_TOO_OLD:
        from . import ha_camera_streams as hls

        raise ApiError(503, "intercom_camera_bridge_too_old", "רכיב החיבור בתשתית המערכת ישן מדי להצגת מצלמת העמדה; יש לעדכן אותו.",
                       details={"required": hls.BRIDGE_REQUIRED})
    if r != HA:
        raise ApiError(503, "intercom_camera_host_unknown", "WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה.")


# ---------------------------------------------------------------- 2. the Home Assistant camera: whose identity reads it

@dataclass(frozen=True)
class Reader:
    user_id: str
    kind: str  # "camera_opt_in" (the administrator who enabled the camera's live video) | "viewer"


def viewer_of(actor: Any) -> Principal | None:
    """A Principal for a media actor (`wiskey_media_contract.Actor`: the authenticated viewer's id and name) - used only to judge
    `sources.configure`, like ha_camera_streams.reread_blocked judges a stored user id."""
    if actor is None or not getattr(actor, "id", None):
        return None
    name = str(getattr(actor, "display_name", "") or "")
    return Principal(user_id=str(actor.id), username=name, display_name=name, source="system")


def _viewer_may_read(conn: Any, settings: Settings, viewer: Principal | None) -> bool:
    from . import service_identity as si

    if viewer is None or not viewer.user_id or si.is_local(viewer):
        return False
    return authorize(conn, viewer, "sources.configure", INSTALLATION).allowed


def reader(conn: Any, settings: Settings, entity_id: str, viewer: Principal | None) -> Reader | None:
    """Whose Home Assistant identity may read the entity's stream source now (see the module text), or None."""
    from . import ha_camera_streams as hls

    rec = hls.enabled(conn).get(entity_id)
    if rec and rec.get("enabled_by") and not hls._local_off(conn, rec) and not hls.reread_blocked(conn, rec):
        return Reader(str(rec["enabled_by"]), "camera_opt_in")
    if _viewer_may_read(conn, settings, viewer):
        return Reader(viewer.user_id, "viewer")  # type: ignore[union-attr]
    return None


# ---------------------------------------------------------------- what go2rtc holds (this process's record; the source itself is nowhere)

@dataclass
class _Rec:
    entity_id: str
    digest: str
    stale: bool = False


_LOCK = threading.Lock()
_RECS: dict[str, _Rec] = {}  # stream name -> the Home Assistant source this process registered under it (its digest only)
_LAST_READ: dict[str, float] = {}  # station id -> monotonic time of its last read attempt
_STATION_LOCKS: dict[str, threading.Lock] = {}


def stream_name(station: dict[str, Any]) -> str:
    return g2.wiskey_stream_name(station["id"])


def _registered(name: str, entity_id: str) -> bool:
    """go2rtc's adapter still holds, under `name`, the source this process last read for `entity_id` (not WisKey's host source)."""
    with _LOCK:
        rec = _RECS.get(name)
    if rec is None or rec.entity_id != entity_id:
        return False
    with g2._REGISTERED_LOCK:
        return g2._REGISTERED.get(name) == rec.digest


def _stale(name: str) -> bool:
    with _LOCK:
        rec = _RECS.get(name)
        return rec is None or rec.stale


def _mark_stale(name: str) -> None:
    with _LOCK:
        if name in _RECS:
            _RECS[name].stale = True


def _forget(name: str) -> None:
    with _LOCK:
        _RECS.pop(name, None)


def held(station: dict[str, Any]) -> bool:
    """A Home Assistant source of this station is registered in go2rtc from an earlier read (anyone may then see it, by name)."""
    entity = station.get("camera_entity")
    return bool(entity) and _registered(stream_name(station), entity)


def access(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None, *, bridge: str | None = None) -> str:
    """For a station WITHOUT a host: `ready`, `needs_admin`, `bridge_too_old` or `no_host` (wiskey_camera.camera_access)."""
    r = route(conn, settings, station, bridge=bridge)
    if r == HOST:
        return READY
    if r != HA:
        return r
    if held(station) or reader(conn, settings, station["camera_entity"], viewer) is not None:
        return READY
    return NEEDS_ADMIN


def _needs_admin() -> ApiError:
    return ApiError(503, "intercom_camera_needs_admin", "מצלמת העמדה מוצגת דרך מצלמה של תשתית המערכת; מנהל צריך לפתוח אותה פעם אחת או להפעיל לה שידור חי.")


def require_reader(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None) -> None:
    """The still route's configuration gap: nobody may read the source and go2rtc holds no earlier read."""
    if not held(station) and reader(conn, settings, station["camera_entity"], viewer) is None:
        raise _needs_admin()


# ---------------------------------------------------------------- reading the source and registering it

def _status(exc: ApiError) -> Any:
    return (exc.details or {}).get("status")


def _audit(conn: Any, viewer: Principal | None, who: Reader, station: dict[str, Any], name: str, decision: str, reason: str | None,
           result: str | None) -> None:
    """One row per read attempt (ids and codes only). Bookkeeping never fails the picture."""
    from ..audit import audit
    from ..db import database_of

    db = database_of(conn) if conn is not None else None
    if db is None:
        return
    try:
        with db.connection(label="station camera source") as w:
            audit(w, actor=viewer if who.kind == "viewer" else None, action=AUDIT_ACTION, decision=decision, resource_type="intercom_station",
                  resource_id=station["id"], reason=reason,
                  details={"entity_id": station.get("camera_entity"), "stream": name, "read_as": who.kind, "result": result})
    except Exception as exc:  # noqa: BLE001
        log.error("audit of a station camera source read failed (%s)", type(exc).__name__)


def _subject(conn: Any, who: Reader) -> dict[str, Any] | None:
    """An Arx-only administrator's opt-in is read through the service identity (SVCIDENT2), as ha_camera_streams.ensure_ready does."""
    if not who.user_id.startswith("l_"):
        return None
    from ..db import database_of
    from . import ha_camera_streams as hls

    db = database_of(conn)
    if db is None:
        raise ApiError(503, "intercom_camera_source_unavailable", "מקור מצלמת העמדה אינו זמין כרגע.", retryable=True)
    with db.connection(label="station camera subject") as w:
        return hls._subject(w, who.user_id, quiet=True)


def _read(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None, client: g2.Go2rtc) -> bytes:
    """Read the entity's source through the bridge and register it under the station's stream with one frame grab (go2rtc's
    GetOrPatch, in memory). Returns the frame; ApiError when the read or the frame failed (a frame that failed AFTER go2rtc took the
    stream leaves it registered - `held` says so). Under the station's lock: concurrent viewers read once."""
    from ..db import unlocked
    from . import ha_camera_streams as hls

    sid, entity = station["id"], station["camera_entity"]
    name = stream_name(station)
    with _LOCK:
        lock = _STATION_LOCKS.setdefault(sid, threading.Lock())
    with lock:
        if _registered(name, entity) and not _stale(name):  # another viewer registered it while this one waited
            return client.frame_existing(name)
        who = reader(conn, settings, entity, viewer)
        with _LOCK:
            recent = time.monotonic() - _LAST_READ.get(sid, -1e9) < REREAD_MIN_INTERVAL_S
        if who is None or recent or not hls._reread_budget():
            if _registered(name, entity):  # stale, but go2rtc still holds the earlier read: by name, nothing read again
                return client.frame_existing(name)
            if who is None:
                raise _needs_admin()
            raise ApiError(503, "intercom_camera_source_unavailable", "מקור מצלמת העמדה אינו זמין כרגע.", retryable=True)
        with _LOCK:
            _LAST_READ[sid] = time.monotonic()  # the attempt counts, success or not
        registered = False
        try:
            secret = hls._ready(conn, settings)
            payload = hls._payload(secret, who.user_id, entity, _subject(conn, who))
            with unlocked(conn):
                src = hls._fetch_source(settings, payload)  # checked by the source policy (codes only on refusal)
                try:
                    if g2.names_foreign_stream(src, client.list_streams(), name):
                        # the source would re-publish another go2rtc stream (another project's door station, an NVR stream of ours)
                        raise ApiError(422, "source_not_allowed", "כתובת מקור השידור של המצלמה אינה מותרת.")
                    digest = hashlib.sha256(src.encode()).hexdigest()
                    try:
                        data = client.frame_jpeg(name, src)
                    finally:
                        with g2._REGISTERED_LOCK:
                            registered = g2._REGISTERED.get(name) == digest
                        if registered:
                            with _LOCK:
                                _RECS[name] = _Rec(entity, digest)
                finally:
                    src = None  # noqa: F841 - the source lives on only inside go2rtc
        except ApiError as exc:
            _audit(conn, viewer, who, station, name, "allowed" if registered else "denied", exc.code, "registered" if registered else None)
            raise
        _audit(conn, viewer, who, station, name, "allowed", None, "registered")
        return data


def frame(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None = None) -> bytes:
    """One JPEG of the station's camera through its Home Assistant source: by name while go2rtc holds an earlier read, else read again."""
    name, entity = stream_name(station), station["camera_entity"]
    client = g2.Go2rtc(settings)
    if _registered(name, entity) and not _stale(name):
        try:
            return client.frame_existing(name)
        except ApiError as exc:
            if _status(exc) != 404:
                _mark_stale(name)  # it failed: the next request after REREAD_MIN_INTERVAL_S reads the source again (it may have changed)
                raise
            _forget(name)  # go2rtc no longer knows the stream (it restarted)
    return _read(conn, settings, station, viewer, client)


def stream(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None = None) -> str:
    """The station's go2rtc stream name for live video, registered from its Home Assistant source when go2rtc does not hold it."""
    name, entity = stream_name(station), station["camera_entity"]
    client = g2.Go2rtc(settings)
    if _registered(name, entity):
        info = client.list_streams().get(name)
        if info is not None and any(info.sources):
            if not _stale(name):
                return name
        else:
            _forget(name)
    try:
        _read(conn, settings, station, viewer, client)
    except ApiError:
        if not _registered(name, entity):
            raise
        # the frame failed after go2rtc took the stream (a cold camera, say): the live view tries it on its own
    return name


def _reset_all_for_tests() -> None:
    """Test seam (smplwise.test_reset; product code never calls it)."""
    with _LOCK:
        _RECS.clear()
        _LAST_READ.clear()
        _STATION_LOCKS.clear()


register_reset(__name__, ("_RECS", "_LAST_READ", "_STATION_LOCKS"), _reset_all_for_tests)
