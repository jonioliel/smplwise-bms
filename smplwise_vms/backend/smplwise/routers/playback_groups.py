"""Playback groups API (chapter 25): create → seek (all members, new generation) → close."""
from __future__ import annotations

import datetime as dt
import sqlite3
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..config import Settings
from ..db import unlocked
from ..errors import ApiError
from ..capabilities import ensure_capability  # NN1: 409 capability_unavailable, after ensure_nvr
from ..mode import ensure_nvr  # NVR-less mode: 409 nvr_not_configured
from ..rbac import INSTALLATION, Principal, audited_refusal, authorize
from ..services import playback as pb
from ..services import playback_groups as pg
from ..services import playback_groups_store as store
from ..services import recorder_clock
from ..services.access import camera_scope
from ..services.page_sources import Sources
from ..services.timeutil import iso_utc, parse_utc
from .playback import SeekBody, _segment_for
from .recordings import camera_for_playback
from .settings import read_settings
from ..services.settings_store import setting_value
from ._common import rid as _rid
from ..wire import playback_groups as W
from ..wire import wire
from ..error_text import tpl

router = APIRouter()
GAP_TOLERANCE_S = 60  # a member whose next recording starts later than this is a gap, not a late starter


class GroupBody(BaseModel):
    camera_ids: list[str]
    start_at: str


def _owned(conn: sqlite3.Connection, principal: Principal, group_id: str) -> pg.PlaybackGroup:
    group = pg.GROUPS.get(group_id)
    if not group:
        raise ApiError(404, "not_found", "קבוצת הניגון לא נמצאה (אולי פגה).")
    if group.user_id != principal.user_id and (
            not authorize(conn, principal, "system.configure", INSTALLATION).allowed
            or not Sources(conn, principal).closed_any("system.configure", "video.playback").isdisjoint({s.camera_id for s in pg.sessions_of(group)} | set(group.missing))):
        raise audited_refusal(conn, principal, ApiError(403, "forbidden", "קבוצת הניגון שייכת למשתמש אחר."), action="video.playback",  # SA2-04
                              resource_type="playback_group", resource_id=group_id, reason="not_owner")
    return group


def _start_many(settings: Settings, conn: sqlite3.Connection, principal: Principal, cams: list[sqlite3.Row], start: dt.datetime, tz_name: str, cap: int, group: pg.PlaybackGroup, existing: dict[str, pb.PlaybackSession]) -> None:
    """One session per camera (create, or seek the member's existing session). Searches are serialized by the
    recordings service; go2rtc stream creation runs in parallel so the tiles start together.
    CR-024 experimental cross-recorder group (`group.clocks` set): each member is searched and played in its recorder's zone and
    clock offset - the search asks for [start + offset) on the recorder's clock and the segment it answers is turned back into
    server time (- offset); a recorder whose clock was refused leaves its members missing with the reason."""
    max_seeks = int(setting_value(conn, "playback.max_seeks_per_min"))  # PLAYBACK-SCRUB-2341, per member session
    waits = [w for w in (pb.seek_retry_after(x, max_seeks) for x in existing.values()) if w is not None]
    if waits:  # all members or none: a group never seeks some tiles and leaves one behind on the rate cap
        raise pb.seek_rate_error(max_seeks, max(waits))

    def one(cam: sqlite3.Row) -> tuple[str, pb.PlaybackSession | None, str | None]:
        clock = group.clocks.get(str(cam["recorder_id"])) if group.clocks else None
        if clock and clock.get("refused"):
            return cam["id"], None, str(clock["refused"])
        off = dt.timedelta(seconds=float(clock["offset_s"] or 0)) if clock else dt.timedelta(0)
        zone_name = clock["time_zone"] if clock else tz_name
        try:
            dev_start, dev_end = _segment_for(settings, conn, cam, start + off, zone_name)
        except ApiError as exc:
            return cam["id"], None, exc.code
        actual_start, seg_end = dev_start - off, dev_end - off
        if (actual_start - start).total_seconds() > GAP_TOLERANCE_S:
            return cam["id"], None, "gap"
        try:
            if cam["id"] in existing:
                return cam["id"], pb.seek(settings, existing[cam["id"]], actual_start, seg_end, max_per_min=max_seeks), None
            return cam["id"], pb.create(settings, principal, cam, actual_start, seg_end, zone_name, cap, clock_offset_s=off.total_seconds()), None
        except ApiError as exc:
            return cam["id"], None, exc.code

    with unlocked(conn), ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(one, cams))
    group.session_ids = [s.id for _, s, _ in results if s]
    group.missing = {cid: reason for cid, s, reason in results if not s and reason}
    for cid, x in existing.items():  # a member that fell into a gap this time releases its stream
        if x.id not in group.session_ids and x.state not in pb.TERMINAL_STATES:
            pb.close(settings, x)


@router.post("/playback/groups", status_code=201, **wire(W.PlaybackGroup))
def create_group(body: GroupBody, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    settings = settings_of(request)
    ids = list(dict.fromkeys(body.camera_ids))
    if not 1 <= len(ids) <= 4:
        raise ApiError(422, "validation", "קבוצת ניגון: 1 עד 4 מצלמות.")
    cams = [camera_for_playback(conn, principal, cid) for cid in ids]
    if any(not c["main_track"] for c in cams):
        raise ApiError(409, "no_track", "לאחת המצלמות אין track הקלטה ידוע.")
    recorders = sorted({str(c["recorder_id"]) for c in cams})
    cross = len(recorders) > 1
    if cross and str(setting_value(conn, "playback.cross_recorder_sync")) != "true":
        # CR-024 section 3: each recorder has its own clock, zone and drift, and no measurement of anchors / seek generations /
        # rendered time on two real recorders exists (AGENTS) - off unless an administrator turns the experimental setting on
        raise ApiError(409, "sync_cross_recorder_unproven", "ניגון מסונכרן אפשרי רק למצלמות של אותו NVR.", details={"recorders": recorders})
    try:
        start = parse_utc(body.start_at)
    except ValueError:
        raise ApiError(422, "validation", "start_at חייב להיות UTC (Z).")
    s = read_settings(conn)
    ensure_nvr(settings)  # NVR-less mode: 409 after the camera permission, before the go2rtc check
    ensure_capability(settings, "playback")  # NN1: no go2rtc = 409 capability_unavailable (was 503 media_not_configured)
    if len(pb.REGISTRY.active()) + len(ids) > s["playback.max_sessions"]:
        raise ApiError(429, "playback_quota", tpl("קבוצה של {ids} מצלמות חורגת ממכסת סשני הניגון ({playback_max_sessions}).", ids=len(ids), playback_max_sessions=s['playback.max_sessions']), retryable=True)
    group = pg.PlaybackGroup(id=uuid.uuid4().hex[:10], user_id=principal.user_id, requested_at=start)
    if cross:  # CR-024 experimental: every recorder's zone and clock offset, read once for the group's life (seeks reuse them)
        zones = recorder_clock.recorder_zones(conn, recorders, s["time.zone"])
        with unlocked(conn):
            group.clocks = {rid: recorder_clock.measure(settings, rid, zones[rid]) for rid in recorders}
    _start_many(settings, conn, principal, cams, start, s["time.zone"], s["playback.max_sessions"], group, {})
    if not group.session_ids:
        raise ApiError(409, "no_recording", "אין הקלטה בזמן הזה באף אחת מהמצלמות.", details={"missing": group.missing})
    pg.GROUPS[group.id] = group
    audit(conn, actor=principal, action="video.playback.group", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request), details={"group": group.id, "cameras": ids, "sessions": group.session_ids, "missing": group.missing, "start_at": iso_utc(start),
                                                                              **({"experimental_cross_recorder": {k: {"offset_s": v["offset_s"], "time_zone": v["time_zone"], "clock": v["clock"], "refused": v["refused"]} for k, v in group.clocks.items()}} if group.clocks else {})})
    return pg.to_dict(group, s["playback.lease_s"])


@router.post("/playback/groups/{group_id}/seek", **wire(W.PlaybackGroup))
def seek_group(group_id: str, body: SeekBody, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    settings = settings_of(request)
    group = _owned(conn, principal, group_id)
    try:
        start = parse_utc(body.start_at)
    except ValueError:
        raise ApiError(422, "validation", "start_at חייב להיות UTC (Z).")
    s = read_settings(conn)
    existing = {x.camera_id: x for x in pg.sessions_of(group) if x.state not in pb.TERMINAL_STATES}
    # T055: a seek re-checks every member - a camera the caller lost since the group started is dropped (its session
    # closed), never re-opened by the seek
    scope = camera_scope(conn, principal, "video.playback")
    lost = [c for c in existing if not scope.allows(c)]
    if lost:
        with unlocked(conn):
            for cid in lost:
                pb.close(settings, existing.pop(cid), "revoked")
                group.missing[cid] = "forbidden"
    cam_ids = list(existing) + [c for c in group.missing if c not in existing and scope.allows(c)]
    cams = [c for c in (store.camera(conn, cid) for cid in cam_ids) if c]
    group.generation += 1
    group.requested_at = start
    _start_many(settings, conn, principal, cams, start, s["time.zone"], s["playback.max_sessions"], group, existing)
    audit(conn, actor=principal, action="video.playback.group.seek", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request), details={"group": group.id, "generation": group.generation, "start_at": iso_utc(start), "missing": group.missing})
    return pg.to_dict(group, s["playback.lease_s"])


class SyncReport(BaseModel):
    """What the browser measured against its master clock (T042): |drift| p95 per member, quality, sample count."""
    p95_s: float | None = None
    quality: str
    samples: int = 0
    partial: bool = False
    members: dict[str, Any] = {}


SYNC_QUALITIES = ("waiting", "synced", "slight", "out_of_sync")


@router.post("/playback/groups/{group_id}/sync", **wire(W.GroupSyncStored))
def report_sync(group_id: str, body: SyncReport, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Store the measurement on the group (owner only). Nothing is seeked here: the browser re-seeks a late tile alone."""
    group = _owned(conn, principal, group_id)
    if body.quality not in SYNC_QUALITIES:
        raise ApiError(422, "validation", "quality לא מוכר.", details={"allowed": list(SYNC_QUALITIES)})
    if body.p95_s is not None and not 0 <= body.p95_s <= 3600:
        raise ApiError(422, "validation", "p95_s מחוץ לטווח.")
    if body.samples < 0:
        raise ApiError(422, "validation", "samples חייב להיות אי־שלילי.")
    members = {k: v for k, v in list(body.members.items())[:8]}
    group.sync_report = {"p95_s": body.p95_s, "quality": body.quality, "samples": body.samples, "partial": body.partial, "members": members, "reported_at": iso_utc(dt.datetime.now(dt.timezone.utc))}
    return {"ok": True, "sync_report": group.sync_report}


@router.get("/playback/groups/{group_id}", **wire(W.PlaybackGroup))
def get_group(group_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    group = _owned(conn, principal, group_id)
    return pg.to_dict(group, setting_value(conn, "playback.lease_s"))


@router.post("/playback/groups/{group_id}/close", **wire(W.GroupClosed))
def close_group_beacon(group_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Same as DELETE, reachable by navigator.sendBeacon on page unload."""
    group = _owned(conn, principal, group_id)
    pg.close_group(settings_of(request), group)
    audit(conn, actor=principal, action="video.playback.group.stop", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request), details={"group": group.id, "via": "beacon"})
    return {"id": group.id, "state": "closed"}


@router.delete("/playback/groups/{group_id}", **wire(W.GroupClosed))
def close_group(group_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    group = _owned(conn, principal, group_id)
    pg.close_group(settings_of(request), group)
    audit(conn, actor=principal, action="video.playback.group.stop", decision="allowed", resource_type="installation", resource_id="*",
          request_id=_rid(request), details={"group": group.id})
    return {"id": group.id, "state": "closed"}
