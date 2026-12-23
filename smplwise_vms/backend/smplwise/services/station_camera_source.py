"""AKUVOX-MEDIA-2700: where a WisKey station's camera picture and live video come from (the entry center's stills, the incoming call, the
station drawer, the home screen - every path that names the go2rtc stream `smplwise_wiskey_<station>`).

The order:
1. HOST - the station host WisKey reported with the served `overview` (server-side only, intercom_sync.station_host), when Arx has a video
   account that applies to the station (STATION-AKUVOX-NO-ACCOUNT-2780: wiskey_camera.has_account - the station's own, else the shared
   one): the station's own source with SMPLWISE's credentials (wiskey_camera.credentials):
   a. the RTSP route WisKey publishes on the row (candidate of 16.12, AKUVOX_ARX_MEDIA_WIRE_HE.md; intercom_sync.station_media):
      `media.rtsp` {scheme, port, path} for the live video and the still (taken from that stream), after Arx's own checks;
   b. no published RTSP route: the path of the station's maker on port 554 (go2rtc.station_rtsp_path): Hikvision - and any maker Arx
      does not know - `/Streaming/Channels/101` exactly as before, Akuvox `/live/ch00_0`. The maker is WisKey's `provider` in the same
      reply (intercom_sync.station_provider), else the one Arx verified through the station capabilities (akuvox_readonly.provider_of).
      AKUVOX-MEDIA-NOMEDIA-2700 (WisKey's answer of 17.12, the lead's decisions of 17.12): NOT for an Akuvox row of the media
      contract - `provider` akuvox and an `api_profile` of any value but None on the row - that has no published RTSP route Arx accepts
      (`no_media_now`: no media, only refused routes, or a still route alone). There the host is the station's connection only: WisKey
      publishes no media route now (camera off, station offline, a profile without one), so no source is inferred from it and the
      station goes on to 2. as if it had no host (`own_host` is None), ending in `no_media_route` instead of `no_host`. The decision and
      the source are taken from ONE copy of WisKey's reply (intercom_sync.station_source_facts), and `sources_with` checks the rule again
      on the copy it builds from. A row from before the contract (no `provider` or no `api_profile`: WisKey rc.23) keeps b.; Hikvision
      is unchanged.
   A published still route (`media.snapshot`) is never used: it is http(s), a class the camera-source policy refuses (go2rtc would GET
   it with Arx's credentials - in clear text over http - and an http(s) URL can reach go2rtc's own API). The still then comes from the
   RTSP stream of b.; a station WisKey published a still only for still offers no live video (`no_video`) - on a row from before the
   contract only: on a contract row a still route alone is "no route" (above).
   The host and the route are WisKey's row, so they are untrusted: every station source passes the camera-source policy before it is
   built into anything go2rtc sees (`source_refusal`: services/source_policy.py - rtsp(s) only; no loopback, localhost, link-local,
   multicast or IPv6 zone id, in any spelling or behind a name; and never go2rtc's own host, on ANY port: a station is a device, not
   the machine go2rtc runs on), and right before go2rtc is given it, the foreign-stream rule (`admit`: its path must not name another
   go2rtc stream - an alias of go2rtc's RTSP restream the address check cannot know; compared by the exact name, so station `st1` may
   not name `smplwise_wiskey_st10` either).
2. HA - no host, or no account for it, but the station names a Home Assistant camera entity (`camera_entity`) that is in Arx's catalogue (present, enabled)
   and is not an NVR channel (ha_camera_streams.enable's checks: `eligible`), and the bridge can answer `stream_source` (installed,
   paired, >= ha_camera_streams.BRIDGE_REQUIRED): that entity's stream source, read through the bridge exactly as
   services/ha_camera_streams.py reads a standalone camera's (the same transport, the same source policy and refusal codes, and on top
   the foreign-stream rule), registered IN GO2RTC'S MEMORY under the station's own stream name (go2rtc's GetOrPatch through a frame
   grab, as the HOST path - no go2rtc configuration write). No Arx credential is needed on this path. WisKey sends no host for an
   Akuvox station today (nor for a Hikvision one on its non-administrator channel), so this is what shows its camera.
   STATION-AKUVOX-NO-ACCOUNT-2780: WisKey rc.27 publishes an Akuvox station's host and RTSP route, so "no host" alone no longer says that
   Arx cannot reach the station by itself: without an account it cannot. The choice is made on every request (`route`), so an account
   added or removed while Arx runs changes it at once - under the station's one stream name, never a second stream. An account whose
   stored password cannot be opened is an account: the path stays 1. and fails closed.
3. neither: `no_credentials` for a station with a host and no account (whatever the bridge's version: the account is what an administrator
   can set here); `no_host` (`bridge_too_old` when the bridge is there but older than the stream-source service); `no_media_route` for a
   contract row without a media route (above): 503 `intercom_camera_no_media_route` on the still and live video, `unavailable` in the
   entry center's `camera_access` (its own words for "no picture from the camera right now").

Whose identity reads the source (the bridge answers an active Home Assistant administrator only: a raw camera source is a credential):
- the administrator who chose to show this very camera live (ha_camera_streams' opt-in, `camera_card.ha_live`) while they still hold
  `sources.configure` (ha_camera_streams.reread_blocked) - the rule of that feature's own re-read (lead's decision of 16.12: kept for a
  viewer with `access.read` on the station);
- else the viewer, when they hold `sources.configure` (installation) and are not an Arx-only identity (`l_` id or a local principal);
- else nobody: a stream go2rtc already holds from an earlier read is still shown, by name, while that read may still be served
  (`held`); otherwise `needs_admin`.

Reads: the delays are kept per station AND reading identity, so one identity's failures never hold back another's read. After a
success the source is read again at most once per REREAD_MIN_INTERVAL_S; after a failure that identity waits REREAD_MIN_INTERVAL_S,
doubling with every failure in a row up to BACKOFF_MAX_S (`intercom_camera_source_unavailable` with `retry_after_s` meanwhile). A
refusal of the identity itself (the bridge: `ha_admin_required`, `ha_user_unknown` - an Arx administrator who is not a Home Assistant
administrator) is not a failure of the station: it builds no streak - that identity waits the plain REREAD_MIN_INTERVAL_S - and while
the opt-in's identity is refused that way, a viewer who may read sources reads as themself. At most READ_BUDGET_PER_MIN reads a minute
over all stations - this feature's own budget, never ha_camera_streams' re-read budget of the standalone cameras. Audited
(`intercom.station_camera.source`, ids and codes only): one row per successful read and one per failure streak or run of identity
refusals (its first; the next success carries the streak's length in `failures`). The row's actor is the viewer who caused the read;
`read_as` / `read_by` say whose identity it was read as.

The station's stream name (`stream_name`): `smplwise_wiskey_<station id>`, which must be a plain station stream name - no dot (that is
how a leased `.w10.` or a sub-profile name is spelled) and not in the probe namespace. A station id that would give another name is
refused with 422 `intercom_station_id_unsupported` on every path (the still, live video, the thumbnail); the overview still answers.

Cleanup (`reconcile`, run by the janitor; `frame` / `stream` revoke on the way): a station stream go2rtc holds is deleted - by exact
name, inside `smplwise_wiskey_` only, never a leased (`.w10.`) or probe stream - once nothing wants it: the station left WisKey's
overview, its camera changed or went, the camera left the catalogue or became an NVR channel, the bridge can no longer be used, a host
appeared or an account for it did (the station's own source takes the name; for a contract row: a media route appeared), Arx's account
for the station was removed (`no_account`: the stream still holds it) or a station without a host holds no
read this process may serve (a host WisKey stopped sending - Arx's credentials do not stay in go2rtc - or a read of an earlier run; a
media route WisKey withdrew from a contract row: `no_media_route`), or the identity it was read as no longer may
(the opt-in turned off, that person lost `sources.configure`). `held` answers False for such a stream at once. Each removal is audited
(`intercom.station_camera.stream_removed`, the reason).

Secrets (ha_camera_streams' rule): a source travels bridge (or this process, for a host) -> go2rtc's API and nowhere else - never in a
log line, an audit row, the database, an API answer or an error. This process keeps only the digest go2rtc's adapter keeps for any
registration (`go2rtc._REGISTERED`). GET /media/streams shows such a station stream's source as the scheme only (go2rtc.redact_source).

Tests: tests/test_akuvox_media_2700.py, tests/test_akuvox_media_contract_2700.py, tests/test_akuvox_media_review_2700.py,
tests/test_akuvox_media_nomedia_2700.py, tests/test_station_akuvox_no_account_2780.py (fake WisKey overview, fake go2rtc, fake bridge transport; made-up addresses only)."""
from __future__ import annotations

import hashlib
import logging
import math
import re
import threading
import time
from collections import deque
from dataclasses import dataclass
from typing import Any

from ..config import Settings
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, authorize
from ..test_reset import register_reset
from . import go2rtc as g2
from . import intercom_sync
from . import source_policy

log = logging.getLogger("smplwise.station_camera")

HOST, HA, NO_HOST, BRIDGE_TOO_OLD = "host", "ha", "no_host", "bridge_too_old"
NO_MEDIA_ROUTE = "no_media_route"  # AKUVOX-MEDIA-NOMEDIA-2700: a contract row with a host but no media route (no_media_now)
NO_ACCOUNT = "no_credentials"  # STATION-AKUVOX-NO-ACCOUNT-2780: a host, but no Arx account for it and no way through Home Assistant
READY, NEEDS_ADMIN = "ready", "needs_admin"
UNAVAILABLE = "unavailable"  # camera_access of NO_MEDIA_ROUTE: the entry center's "no picture from the camera right now"
AUDIT_ACTION = "intercom.station_camera.source"
REMOVED_ACTION = "intercom.station_camera.stream_removed"
REREAD_MIN_INTERVAL_S = 30.0  # after a success a station's source is read again at most this often; also the first delay after a failure
BACKOFF_MAX_S = 600.0  # the longest delay after failures in a row (30 s, 60 s, 120 s ... 10 min)
READ_BUDGET_PER_MIN = 10  # reads over all stations per minute: this feature's own budget
RECONCILE_EVERY_S = 60.0  # the janitor runs every 30 s; the reconcile itself at most this often
_STATION_STREAM_RE = re.compile(r"smplwise_wiskey_(?!probe_)[A-Za-z0-9_-]{1,64}")  # no dot: never a leased (.w10.) or sub-profile stream
IDENTITY_REFUSALS = frozenset({"ha_admin_required", "ha_user_unknown"})  # the bridge refused the identity, not the camera (review N1)

_now = time.monotonic  # the clock of the delays and the budget (a test moves a fake one)


def _not_allowed(code: str = "source_not_allowed") -> ApiError:
    return ApiError(422, code, "כתובת מקור השידור של העמדה אינה מותרת.")


# ---------------------------------------------------------------- 1. the station's own source (a host from WisKey)

def provider(settings: Settings, station_id: str) -> str | None:
    """The station's maker, lower case: WisKey's `provider` in the served reply, else the maker the capabilities verified; None unknown."""
    return _maker(intercom_sync.SYNC.station_provider(settings, station_id), station_id)


def _maker(named: str | None, station_id: str) -> str | None:
    """`named` (WisKey's `provider` of the copy at hand), else the maker the capabilities verified; None unknown."""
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


def facts(settings: Settings, station_id: str) -> intercom_sync.SourceFacts | None:
    """The station's host, maker, `api_profile` mark and accepted routes from ONE served copy (intercom_sync.station_source_facts)."""
    return intercom_sync.SYNC.station_source_facts(settings, station_id)


def _no_route(f: intercom_sync.SourceFacts | None) -> bool:
    """`no_media_now` on one copy's facts."""
    return f is not None and bool(f.host) and f.provider == "akuvox" and f.api_profile and "rtsp" not in f.routes


def _own(f: intercom_sync.SourceFacts | None) -> str | None:
    """`own_host` on one copy's facts."""
    return f.host if f is not None and f.host and not _no_route(f) else None


def no_media_now(settings: Settings, station_id: str) -> bool:
    """AKUVOX-MEDIA-NOMEDIA-2700 (WisKey's answer of 17.12): the station's row is an Akuvox row of the media contract (`provider` akuvox,
    strip().lower(), in the served reply AND an `api_profile` of any value but None on the row) with a host but no published RTSP route
    Arx accepts - no media, only routes Arx refuses, or a still route alone (the lead's decision of 17.12: on a contract row RTSP is
    never guessed; a published still route is never fetched over http(s) either). WisKey then has no media route for the station now
    (its camera is off, it is offline, or its profile offers none): the host is the station's connection, never an RTSP source. False
    for a row from before the contract (no `provider` or no `api_profile`: WisKey rc.23) and for any other maker (Hikvision unchanged -
    the answer speaks of Akuvox rows only)."""
    return _no_route(facts(settings, station_id))


def own_host(settings: Settings, station_id: str) -> str | None:
    """The host the station's own source is built from: WisKey's host, None without one or when `no_media_now` (one copy). Every path
    that decides on the station's own source asks this one; `sources_with` checks the same rule again on the copy it builds from."""
    return _own(facts(settings, station_id))


def direct(conn: Any, settings: Settings, station_id: str, *, account: bool | None = None) -> bool:
    """STATION-AKUVOX-NO-ACCOUNT-2780: whether the station is shown from its own source now - it has a host of its own (`own_host`) and an
    Arx account applies to it. The one rule behind `route`, the still, the live video and the cleanup. `account`: a
    wiskey_camera.has_account the caller already has."""
    return _direct(conn, settings, station_id, facts(settings, station_id), account)


def _direct(conn: Any, settings: Settings, station_id: str, f: intercom_sync.SourceFacts | None, account: bool | None = None) -> bool:
    """`direct` on one copy's facts."""
    from . import wiskey_camera

    if not _own(f):
        return False
    return wiskey_camera.has_account(conn, settings, station_id) if account is None else account


def no_media_route() -> ApiError:
    """503 for a contract row without a media route (no_media_now) and no way through Home Assistant either; retryable: WisKey may
    publish the route again (the camera back on, the station back online)."""
    return ApiError(503, "intercom_camera_no_media_route", "WisKey לא מפרסם כרגע נתיב וידאו לעמדה (למשל המצלמה כבויה או שהעמדה אינה מחוברת), ולכן אין ממנה תמונה.",
                    retryable=True)


def video_only_off(settings: Settings, station_id: str) -> bool:
    """WisKey published a still and no live video for the station (a model without one, or its video turned off): no video here."""
    routes = published(settings, station_id)
    return "snapshot" in routes and "rtsp" not in routes


class _EveryPort:
    """Every port (source_policy compares `port in ports`): go2rtc's own host is refused for a station source whatever the port."""

    def __contains__(self, _port: object) -> bool:
        return True


def source_refusal(settings: Settings, src: str) -> str | None:
    """None when a station source may be handed to go2rtc, else the camera-source policy's code (`source_not_allowed`,
    `source_not_supported`). services/source_policy.py, with go2rtc's own host refused on every port. Never includes the value. A host
    name is resolved (at most source_policy.RESOLVE_TIMEOUT_S, off the event loop: every caller runs in a worker thread)."""
    every = _EveryPort()
    targets = [(hosts, every) for hosts, _ports in source_policy.go2rtc_targets(settings.go2rtc_url)]
    return source_policy.source_refusal(src, targets)  # type: ignore[arg-type] - _EveryPort stands in for the port set


def sources_with(settings: Settings, station_id: str, username: str, password: str) -> tuple[str | None, str]:
    """(live video source or None, still source) of the station's own source, with the given credentials, built from ONE served copy
    (`facts`): its host with WisKey's published `media.rtsp` (scheme, port and path as given), else the maker's default path on port 554
    (Akuvox `/live/ch00_0`, else Hikvision's). The still comes from that RTSP stream: the two share the station's stream name (go2rtc
    keeps one source per name), and a published still route (http(s)) is never used. None for the video when WisKey published a still
    only (a row from before the contract). AKUVOX-MEDIA-NOMEDIA-2700: the rule of `no_media_now` is checked here again on the same copy
    (review finding 1: a copy stored after the caller decided never yields a guessed source) - 503 `intercom_camera_no_media_route`; 503
    `intercom_camera_host_unknown` when that copy has no host (or one that is not a plain address or name); ApiError 422 when the
    camera-source policy refuses the source (review F1: the host, port and path are WisKey's row). Server-side only."""
    f = facts(settings, station_id)
    if f is None or not f.host:
        raise ApiError(503, "intercom_camera_host_unknown", "WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה.")
    if _no_route(f):
        raise no_media_route()
    host, routes = f.host, f.routes
    if "rtsp" in routes:
        video: str | None = g2.station_route_url(host, routes["rtsp"], username, password)
        still = video
    else:
        still = g2.wiskey_rtsp_url(host, username, password, provider=_maker(f.provider, station_id))
        video = None if "snapshot" in routes else still
    code = source_refusal(settings, still)  # type: ignore[arg-type]
    if code:
        raise _not_allowed(code)
    return video, still  # type: ignore[return-value]


def host_video_source(conn: Any, settings: Settings, station_id: str) -> str | None:
    """The station's own live-video source with the credentials SMPLWISE holds (policy-checked); None when WisKey published a still only."""
    from . import wiskey_camera

    return sources_with(settings, station_id, *wiskey_camera.credentials(conn, settings, station_id))[0]


def host_still_source(conn: Any, settings: Settings, station_id: str) -> str:
    """The station's own source for a still (its RTSP stream), with SMPLWISE's credentials (policy-checked)."""
    from . import wiskey_camera

    return sources_with(settings, station_id, *wiskey_camera.credentials(conn, settings, station_id))[1]


def admit(client: g2.Go2rtc, name: str, src: str) -> None:
    """Right before go2rtc is given a station source under `name`: the foreign-stream rule (go2rtc.names_foreign_stream - the source's
    path must not name any go2rtc stream but `name` itself, e.g. another project's door station behind an address the policy cannot
    recognise as go2rtc - compared by the exact name, so station `st1` may not name `smplwise_wiskey_st10`: review N6). ApiError 422
    `source_not_allowed`; a go2rtc that cannot list its streams refuses too (its error)."""
    if g2.names_foreign_stream(src, client.list_streams(), name, exact=True):
        raise _not_allowed()


# ---------------------------------------------------------------- which path

def bridge_state(conn: Any, settings: Settings) -> str:
    """`ok` (the bridge can answer `stream_source`), `too_old`, or `missing` (no go2rtc, no Home Assistant, no paired bridge)."""
    from . import ha_camera_streams as hls

    try:
        hls._ready(conn, settings)
    except ApiError as exc:
        return "too_old" if exc.code == "bridge_too_old" else "missing"
    return "ok"


def eligible(conn: Any, entity_id: str) -> bool:
    """ha_camera_streams.enable's checks (review F3): the camera is in Arx's catalogue - present and enabled - and is not an NVR channel
    (an NVR channel is live from the recorder already). An unreadable catalogue: not eligible (fail closed)."""
    from . import camera_cards as cc

    try:
        return cc._entity(conn, entity_id) is not None and entity_id not in cc.link_ha_cameras(conn)
    except Exception:  # noqa: BLE001
        return False


def route(conn: Any, settings: Settings, station: dict[str, Any], *, bridge: str | None = None, account: bool | None = None) -> str:
    """HOST | HA | BRIDGE_TOO_OLD | NO_HOST | NO_MEDIA_ROUTE | NO_ACCOUNT for one served station (`bridge` / `account`: a bridge_state /
    wiskey_camera.has_account the caller already has). A contract row without a media route (no_media_now) is not HOST: its Home
    Assistant camera stays the fallback, else NO_MEDIA_ROUTE. STATION-AKUVOX-NO-ACCOUNT-2780: a host without an Arx account is not HOST
    either: the Home Assistant camera, else NO_ACCOUNT."""
    f = facts(settings, station["id"])  # one copy for the whole decision
    if _direct(conn, settings, station["id"], f, account):
        return HOST
    unaccounted = bool(_own(f))
    gap = NO_ACCOUNT if unaccounted else NO_MEDIA_ROUTE if _no_route(f) else NO_HOST
    entity = station.get("camera_entity")
    if not entity or not eligible(conn, entity):
        return gap
    state = bridge if bridge is not None else bridge_state(conn, settings)
    return HA if state == "ok" else BRIDGE_TOO_OLD if state == "too_old" and not unaccounted else gap


def require_ha(conn: Any, settings: Settings, station: dict[str, Any]) -> None:
    """For a station that is not shown from its own source (`direct`): ApiError unless the Home Assistant path can be used (the codes the
    still route answers)."""
    r = route(conn, settings, station)
    if r == NO_ACCOUNT:
        from . import wiskey_camera

        raise wiskey_camera.not_configured()
    if r == BRIDGE_TOO_OLD:
        from . import ha_camera_streams as hls

        raise ApiError(503, "intercom_camera_bridge_too_old", "רכיב החיבור בתשתית המערכת ישן מדי להצגת מצלמת העמדה; יש לעדכן אותו.",
                       details={"required": hls.BRIDGE_REQUIRED})
    if r == NO_MEDIA_ROUTE:
        raise no_media_route()
    if r != HA:
        raise ApiError(503, "intercom_camera_host_unknown", "WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה.")


# ---------------------------------------------------------------- 2. the Home Assistant camera: whose identity reads it

@dataclass(frozen=True)
class Reader:
    user_id: str
    kind: str  # "camera_opt_in" (the administrator who enabled the camera's live video) | "viewer"


def viewer_of(actor: Any) -> Principal | None:
    """A Principal for a media actor (`wiskey_media_contract.Actor`: the authenticated viewer's id and name) - used to judge
    `sources.configure`, like ha_camera_streams.reread_blocked judges a stored user id, and as the audit row's actor."""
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
    station_id: str
    entity_id: str
    digest: str
    read_as: str  # Reader.kind of the read that registered it
    read_by: str  # Reader.user_id
    stale: bool = False


@dataclass
class _Tries:
    failures: int = 0  # failed reads in a row (the camera, the bridge, go2rtc: not a refusal of the identity)
    refused: int = 0  # refusals of the identity in a row (IDENTITY_REFUSALS: no doubling)
    next_at: float = 0.0  # no read before this (the `_now` clock)


_LOCK = threading.Lock()
_RECS: dict[str, _Rec] = {}  # stream name -> the Home Assistant source this process registered under it (its digest only)
_TRIES: dict[tuple[str, str], _Tries] = {}  # (station id, reading identity) -> its delay
_READS: deque[float] = deque()  # the reads of the last minute, all stations (READ_BUDGET_PER_MIN)
_STATION_LOCKS: dict[str, threading.Lock] = {}
_last_reconcile = float("-inf")


def _name_of(station_id: str) -> str | None:
    """The station's stream name when it is a plain station stream name (`_STATION_STREAM_RE`: no dot - a leased `.w10.` or a sub-profile
    name - and not the probe namespace), else None."""
    try:
        name = g2.wiskey_stream_name(station_id)
    except ValueError:
        return None
    return name if _STATION_STREAM_RE.fullmatch(name) else None


def stream_name(station: dict[str, Any]) -> str:
    """The station's go2rtc stream name; ApiError 422 `intercom_station_id_unsupported` for a station id that would not give a plain
    station stream name (review N2: never a 500, never a name the cleanup could mistake for a leased or probe stream)."""
    name = _name_of(station["id"])
    if name is None:
        raise ApiError(422, "intercom_station_id_unsupported", "מזהה העמדה שמסר WisKey אינו נתמך להצגת המצלמה שלה.")
    return name


def _station_lock(station_id: str) -> threading.Lock:
    with _LOCK:
        return _STATION_LOCKS.setdefault(station_id, threading.Lock())


def _registered_rec(name: str) -> _Rec | None:
    """This process's record of `name` while go2rtc's adapter still holds that very source under it (not the station's own source)."""
    with _LOCK:
        rec = _RECS.get(name)
    if rec is None:
        return None
    with g2._REGISTERED_LOCK:
        return rec if g2._REGISTERED.get(name) == rec.digest else None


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


def _reader_ok(conn: Any, rec: _Rec) -> bool:
    """The identity a registration was read as may still read it: the same opt-in, still in force and its administrator still holding
    `sources.configure`; or the viewer, still holding `sources.configure` and not an Arx-only identity."""
    from . import ha_camera_streams as hls
    from . import service_identity as si

    if rec.read_as == "camera_opt_in":
        opt = hls.enabled(conn).get(rec.entity_id)
        return (bool(opt) and str(opt.get("enabled_by") or "") == rec.read_by and not hls._local_off(conn, opt)
                and not hls.reread_blocked(conn, opt))
    return bool(rec.read_by) and not si.is_local(rec.read_by) and not hls.reread_blocked(conn, {"enabled_by": rec.read_by})


def _why_not(conn: Any, settings: Settings, station: dict[str, Any], rec: _Rec, *, bridge: str | None = None, account: bool | None = None) -> str | None:
    """None while the Home Assistant source registered under the station's stream may still be served, else why not (the reason a
    removal records). `bridge` / `account`: what the caller already asked (as `route`)."""
    if direct(conn, settings, station["id"], account=account):  # a contract row without a media route, and a host without an account, keep the fallback
        return "host_reported"
    entity = station.get("camera_entity")
    if not entity:
        return "no_camera"
    if entity != rec.entity_id:
        return "camera_changed"
    if not eligible(conn, entity):
        return "camera_not_allowed"
    if (bridge if bridge is not None else bridge_state(conn, settings)) != "ok":
        return "bridge_unavailable"
    if not _reader_ok(conn, rec):
        return "reader_revoked"
    return None


def held(conn: Any, settings: Settings, station: dict[str, Any], *, bridge: str | None = None, account: bool | None = None) -> bool:
    """go2rtc holds a Home Assistant source of this station from an earlier read that may still be served (anyone may then see it, by
    name). False at once when it may not (`_why_not`): the stream itself is removed by `frame` / `stream` / `reconcile`."""
    name = _name_of(station["id"])  # an unsupported station id holds nothing (the overview still answers)
    rec = _registered_rec(name) if name else None
    return rec is not None and _why_not(conn, settings, station, rec, bridge=bridge, account=account) is None


def access(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None, *, bridge: str | None = None,
           account: bool | None = None) -> str:
    """For a station that is not shown from its own source (`direct`): `ready`, `needs_admin`, `bridge_too_old`, `no_host`,
    `no_credentials` or `unavailable` (a contract row without a media route) (wiskey_camera.camera_access)."""
    r = route(conn, settings, station, bridge=bridge, account=account)
    if r == HOST:
        return READY
    if r == NO_MEDIA_ROUTE:
        return UNAVAILABLE
    if r != HA:
        return r
    if held(conn, settings, station, bridge=bridge, account=account) or reader(conn, settings, station["camera_entity"], viewer) is not None:
        return READY
    return NEEDS_ADMIN


def _needs_admin() -> ApiError:
    return ApiError(503, "intercom_camera_needs_admin", "מצלמת העמדה מוצגת דרך מצלמה של תשתית המערכת; מנהל צריך לפתוח אותה פעם אחת או להפעיל לה שידור חי.")


def _unavailable(details: dict[str, Any]) -> ApiError:
    return ApiError(503, "intercom_camera_source_unavailable", "מקור מצלמת העמדה אינו זמין כרגע.", retryable=True, details=details)


def require_reader(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None) -> None:
    """The still route's configuration gap: nobody may read the source and go2rtc holds no read that may be served."""
    if not held(conn, settings, station) and reader(conn, settings, station["camera_entity"], viewer) is None:
        raise _needs_admin()


# ---------------------------------------------------------------- removing a stream nobody wants (review F2)

def _audit_removed(db: Any, name: str, reason: str) -> None:
    from ..audit import audit

    if db is None:
        return
    try:
        with db.connection(label="station camera stream removed") as w:
            audit(w, actor=None, action=REMOVED_ACTION, decision="allowed", resource_type="go2rtc_stream", resource_id=name, reason=reason)
    except Exception as exc:  # noqa: BLE001 - bookkeeping never fails the removal
        log.error("audit of a station camera stream removal failed (%s)", type(exc).__name__)


def _remove(db: Any, client: g2.Go2rtc, name: str, reason: str, *, station_id: str | None, expect: _Rec | None) -> bool:
    """Delete ONE station stream from go2rtc - its exact name, inside `smplwise_wiskey_`, never a leased or probe stream - and forget it
    here. Under the station's lock, and only when it is still what the caller judged (`expect`: that very record; None: no record), so a
    read registered meanwhile is never dropped. True when go2rtc confirmed it (or no longer knew it); a refused delete keeps everything
    (the next reconcile tries again)."""
    if not _STATION_STREAM_RE.fullmatch(name):  # review N2: a name that is not a plain station stream is left alone (never raises)
        log.warning("station camera stream not removed: not a station stream name")
        return False
    lock = _station_lock(station_id) if station_id else threading.Lock()
    with lock:
        with _LOCK:
            current = _RECS.get(name)
        if current is not expect:
            return False
        try:
            client.delete_stream(name, strict=True)
        except ApiError as exc:
            log.warning("station camera stream not removed (%s)", exc.code)
            return False
        with g2._REGISTERED_LOCK:
            g2._REGISTERED.pop(name, None)  # go2rtc no longer holds the name, whatever was registered under it
        _forget(name)
    _audit_removed(db, name, reason)
    return True


def _revoke_if_unwanted(conn: Any, settings: Settings, station: dict[str, Any], client: g2.Go2rtc) -> None:
    """A Home Assistant source registered under the station's stream that may no longer be served is removed now (not by name again)."""
    from ..db import database_of, unlocked

    name = stream_name(station)
    rec = _registered_rec(name)
    if rec is None:
        return
    why = _why_not(conn, settings, station, rec)
    if why:
        with unlocked(conn):
            _remove(database_of(conn) if conn is not None else None, client, name, why, station_id=station["id"], expect=rec)


def reconcile(db: Any, settings: Settings, *, force: bool = False) -> dict[str, int]:
    """Make go2rtc hold only the station streams something still wants (see the module text). Throttled to RECONCILE_EVERY_S (the janitor
    runs every 30 s); never raises for a go2rtc that is down; nothing outside `smplwise_wiskey_` is touched, nor a leased or probe stream.
    Without a served WisKey copy only the reader rule is applied (the stations are unknown, so nothing is judged gone)."""
    global _last_reconcile
    out = {"deleted": 0, "forgotten": 0}
    if not settings.go2rtc_url:
        return out
    now = _now()
    if not force and now - _last_reconcile < RECONCILE_EVERY_S:
        return out
    _last_reconcile = now
    client = g2.Go2rtc(settings)
    try:
        listed = client.list_streams()
    except ApiError as exc:
        log.warning("station camera reconcile: go2rtc unavailable: %s", exc.code)
        return out
    _state, overview = intercom_sync.SYNC.served(settings)
    stations = {s["id"]: s for s in (overview.get("stations") or []) if isinstance(s, dict) and s.get("id")} if overview is not None else None
    verdicts: list[tuple[str, str, str | None, _Rec | None]] = []  # (name, reason, station id, the record judged)
    with db.connection(mode="read", label="station camera reconcile") as conn:
        with _LOCK:
            recs = dict(_RECS)
        for name, rec in recs.items():
            with g2._REGISTERED_LOCK:
                current = g2._REGISTERED.get(name)
            if current != rec.digest or name not in listed:  # rewritten (the station's own source took the name) or gone from go2rtc
                with _LOCK:
                    if _RECS.get(name) is rec:
                        _RECS.pop(name)
                        out["forgotten"] += 1
                continue
            if stations is None:
                why = None if _reader_ok(conn, rec) else "reader_revoked"
            else:
                st = stations.get(rec.station_id)
                why = "station_gone" if st is None else _why_not(conn, settings, st, rec)
            if why:
                verdicts.append((name, why, rec.station_id, rec))
        if stations is not None:
            by_name: dict[str, dict[str, Any]] = {}
            for sid, st in stations.items():
                own = _name_of(sid)  # an unsupported station id owns no stream (its name may be another station's leased stream)
                if own:
                    by_name[own] = st
            judged = {v[0] for v in verdicts}
            with _LOCK:
                known = set(_RECS)
            for name in listed:
                if name in judged or name in known:
                    continue
                st = by_name.get(name)
                if st is None:
                    if _STATION_STREAM_RE.fullmatch(name):
                        verdicts.append((name, "station_gone", None, None))
                elif not _direct(conn, settings, st["id"], f := facts(settings, st["id"])):
                    # no host, a contract row whose media route WisKey withdrew, or Arx's account for the station was removed
                    verdicts.append((name, "no_account" if _own(f) else NO_MEDIA_ROUTE if _no_route(f) else "not_held", st["id"], None))
    for name, why, sid, rec in verdicts:
        if _remove(db, client, name, why, station_id=sid, expect=rec):
            out["deleted"] += 1
    if stations is not None:  # the per-station tables of stations that left
        with _LOCK:
            for key in [k for k in _TRIES if k[0] not in stations]:
                _TRIES.pop(key, None)
            for sid in [s for s, lock in _STATION_LOCKS.items() if s not in stations and not lock.locked()]:
                _STATION_LOCKS.pop(sid, None)
    return out


# ---------------------------------------------------------------- reading the source and registering it

def _status(exc: ApiError) -> Any:
    return (exc.details or {}).get("status")


def backoff(failures: int) -> float:
    """The delay after `failures` failed reads in a row: REREAD_MIN_INTERVAL_S, doubling, at most BACKOFF_MAX_S."""
    return min(REREAD_MIN_INTERVAL_S * 2 ** min(max(failures, 1) - 1, 16), BACKOFF_MAX_S)


def _wait(station_id: str, user_id: str) -> float:
    with _LOCK:
        tries = _TRIES.get((station_id, user_id))
        return 0.0 if tries is None else tries.next_at - _now()


def _refused_identity(station_id: str, user_id: str) -> bool:
    """The bridge's last answer for this station and identity refused the identity itself (IDENTITY_REFUSALS)."""
    with _LOCK:
        tries = _TRIES.get((station_id, user_id))
        return tries is not None and tries.refused > 0


def _failed(station_id: str, user_id: str, code: str) -> int:
    """One more failure for the station and identity; returns how many in a row (the audit writes the first). A refusal of the identity
    (IDENTITY_REFUSALS) builds no streak: the plain interval, no doubling (review N1)."""
    with _LOCK:
        tries = _TRIES.setdefault((station_id, user_id), _Tries())
        if code in IDENTITY_REFUSALS:
            tries.refused += 1
            tries.next_at = _now() + REREAD_MIN_INTERVAL_S
            return tries.refused
        tries.refused = 0
        tries.failures += 1
        tries.next_at = _now() + backoff(tries.failures)
        return tries.failures


def _succeeded(station_id: str, user_id: str) -> int:
    """The streak ends; returns its length (0: there was none)."""
    with _LOCK:
        tries = _TRIES.setdefault((station_id, user_id), _Tries())
        failures, tries.failures, tries.refused = tries.failures, 0, 0
        tries.next_at = _now() + REREAD_MIN_INTERVAL_S
        return failures


def _budget() -> bool:
    """A read may go to the bridge: at most READ_BUDGET_PER_MIN over all stations per minute (this feature's own budget)."""
    now = _now()
    with _LOCK:
        while _READS and now - _READS[0] >= 60.0:
            _READS.popleft()
        if len(_READS) >= READ_BUDGET_PER_MIN:
            return False
        _READS.append(now)
        return True


def _audit(conn: Any, viewer: Principal | None, who: Reader, station: dict[str, Any], name: str, decision: str, reason: str | None,
           result: str | None, failures: int | None = None) -> None:
    """One row per successful read and one per failure streak (ids and codes only). The actor is the viewer who caused the read (None:
    no viewer - a system check); `read_as` / `read_by`: whose identity it was read as. Bookkeeping never fails the picture."""
    from ..audit import audit
    from ..db import database_of

    db = database_of(conn) if conn is not None else None
    if db is None:
        return
    details: dict[str, Any] = {"entity_id": station.get("camera_entity"), "stream": name, "read_as": who.kind, "read_by": who.user_id, "result": result}
    if failures is not None:
        details["failures"] = failures
    try:
        with db.connection(label="station camera source") as w:
            audit(w, actor=viewer, action=AUDIT_ACTION, decision=decision, resource_type="intercom_station", resource_id=station["id"],
                  reason=reason, details=details)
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
        raise _unavailable({"reason": "database"})
    with db.connection(label="station camera subject") as w:
        return hls._subject(w, who.user_id, quiet=True)


def _read(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None, client: g2.Go2rtc) -> bytes:
    """Read the entity's source through the bridge and register it under the station's stream with one frame grab (go2rtc's
    GetOrPatch, in memory). Returns the frame; ApiError when the read or the frame failed (a frame that failed AFTER go2rtc took the
    stream leaves it registered, marked stale). Under the station's lock: concurrent viewers read once."""
    from ..db import unlocked
    from . import ha_camera_streams as hls

    sid, entity = station["id"], station["camera_entity"]
    name = stream_name(station)
    with _station_lock(sid):
        if held(conn, settings, station) and not _stale(name):  # another viewer registered it while this one waited
            return client.frame_existing(name)
        who = reader(conn, settings, entity, viewer)
        if (who is not None and who.kind == "camera_opt_in" and _refused_identity(sid, who.user_id)
                and _viewer_may_read(conn, settings, viewer)):
            who = Reader(viewer.user_id, "viewer")  # type: ignore[union-attr] - review N1: the bridge refuses the opt-in's identity
        wait = _wait(sid, who.user_id) if who is not None else 0.0
        if who is None or wait > 0 or not _budget():
            if held(conn, settings, station):  # stale, but go2rtc still holds a read that may be served: by name, nothing read again
                return client.frame_existing(name)
            if who is None:
                raise _needs_admin()
            raise _unavailable({"retry_after_s": math.ceil(wait)} if wait > 0 else {"reason": "budget"})
        registered = False
        try:
            secret = hls._ready(conn, settings)
            payload = hls._payload(secret, who.user_id, entity, _subject(conn, who))
            with unlocked(conn):
                src = hls._fetch_source(settings, payload)  # checked by the source policy (codes only on refusal)
                try:
                    admit(client, name, src)  # it would re-publish another go2rtc stream (another project's door station, an NVR stream)
                    digest = hashlib.sha256(src.encode()).hexdigest()
                    failed = True
                    try:
                        data = client.frame_jpeg(name, src)
                        failed = False
                    finally:
                        with g2._REGISTERED_LOCK:
                            registered = g2._REGISTERED.get(name) == digest
                        if registered:  # review F5: a frame that failed leaves the record stale, so the next request waits its delay
                            with _LOCK:
                                _RECS[name] = _Rec(sid, entity, digest, who.kind, who.user_id, stale=failed)
                finally:
                    src = None  # noqa: F841 - the source lives on only inside go2rtc
        except Exception as exc:
            code = exc.code if isinstance(exc, ApiError) else "source_error"
            if _failed(sid, who.user_id, code) == 1:  # one row per failure streak (or run of identity refusals)
                _audit(conn, viewer, who, station, name, "allowed" if registered else "denied", code, "registered" if registered else None)
            raise
        _audit(conn, viewer, who, station, name, "allowed", None, "registered", failures=_succeeded(sid, who.user_id))
        return data


def frame(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None = None) -> bytes:
    """One JPEG of the station's camera through its Home Assistant source: by name while go2rtc holds a read that may be served, else
    read again (a registration that may no longer be served is removed first)."""
    name = stream_name(station)
    client = g2.Go2rtc(settings)
    _revoke_if_unwanted(conn, settings, station, client)
    if held(conn, settings, station) and not _stale(name):
        try:
            return client.frame_existing(name)
        except ApiError as exc:
            if _status(exc) != 404:
                _mark_stale(name)  # it failed: the next request after the station's delay reads the source again (it may have changed)
                raise
            _forget(name)  # go2rtc no longer knows the stream (it restarted)
    return _read(conn, settings, station, viewer, client)


def stream(conn: Any, settings: Settings, station: dict[str, Any], viewer: Principal | None = None) -> str:
    """The station's go2rtc stream name for live video, registered from its Home Assistant source when go2rtc does not hold a read that
    may be served (a registration that may no longer be served is removed first)."""
    name = stream_name(station)
    client = g2.Go2rtc(settings)
    _revoke_if_unwanted(conn, settings, station, client)
    if held(conn, settings, station):
        info = client.list_streams().get(name)
        if info is not None and any(info.sources):
            if not _stale(name):
                return name
        else:
            _forget(name)
    try:
        _read(conn, settings, station, viewer, client)
    except ApiError:
        if not held(conn, settings, station):
            raise
        # the frame failed after go2rtc took the stream (a cold camera, say): the live view tries it on its own
    return name


def _reset_all_for_tests() -> None:
    """Test seam (smplwise.test_reset; product code never calls it)."""
    global _last_reconcile
    with _LOCK:
        _RECS.clear()
        _TRIES.clear()
        _READS.clear()
        _STATION_LOCKS.clear()
    _last_reconcile = float("-inf")


register_reset(__name__, ("_RECS", "_TRIES", "_READS", "_STATION_LOCKS"), _reset_all_for_tests)
