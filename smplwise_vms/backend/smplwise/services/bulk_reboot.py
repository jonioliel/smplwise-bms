"""BULK-REBOOT-2631 (owner request 11.12): "reboot all cameras" of one recorder, and "reboot the recorder", for Hikvision and Provision-ISR
recorders (docs/changes/BULK-REBOOT-2631.md).

Per vendor (evidence in the change record):
- Hikvision: a camera reboot is the existing CAMERA-REBOOT-2407 request through the NVR (GET, one PUT when the GET was proven not
  executed, `/ISAPI/ContentMgmt/InputProxy/channels/{ch}/reboot` - the legacy add-on's request); the recorder reboot is the existing
  `PUT /ISAPI/System/reboot` (services/nvr_system.reboot).
- Provision-ISR: the recorder reboot is the documented whole-device `POST /Reboot` (ProvisionIsrAdapter.reboot_device; never executed on a
  real unit - reported `verified_on_device: false` and listed for the NMC check). There is NO per-camera reboot through a Provision NVR in
  either API edition (`Reboot` takes no channel): the bulk camera reboot is reported unsupported for this vendor (`no_channel_reboot`) and
  refused before anything is sent - guessing `/Reboot/{ch}` could restart the NVR itself.

The bulk camera job (one per recorder at a time):
- needs `nvr.camera.reboot` at installation scope AND on every target camera (T055), the recorder's writes switch on, `confirm: true` and,
  when the screen sends it, the camera count it showed (`expected_count`; a different count = 409 `count_changed`, nothing sent);
- refused 409 `bulk_reboot_running` while another job of the same recorder runs, 409 `recorder_rebooting` while a recorder reboot of it is
  being sent or was sent in the last nvr_system.REBOOT_HOLD_S;
- runs on the SERVER in a background thread (closing the page never stops it; "stop" does): at most `concurrency` commands in flight
  (default 4) and a pause of `stagger_s` (default 3 s) between two sends, so the cameras do not all restart in the same second (PoE inrush,
  the recorder's own load);
- every camera is the CAMERA-REBOOT-2407 command: checked again just before its send (permission + camera scope, the writes switch - off
  stops the rest -, the camera still on this recorder, its 5-minute cooldown), a change-log row `sending` committed BEFORE the request
  (batch_id = the job), the device call outside any lock, then the outcome; never retried;
- per camera an honest result: `sent` (the recorder accepted the command - NOT "rebooted"), `refused` (the recorder said no), `not_sent`
  (nothing left Arx: cooldown, switch off, stopped, no permission, recorder unreachable), `timeout` (the command left, no answer in time) or
  `unknown` (the command left, the link dropped / a 5xx); the screen adds the recorder health poll's last reading of the channel;
- audit: one `nvr.write` row per request (kind `camera_reboot_bulk`: start, refusal, stop, end with the counts) and one per camera
  (kind `camera_reboot`, `batch_id`);
- the health passes treat the expected downtime as "rebooting" for a bounded window (services/reboot_window.py).

The recorder reboot of either vendor is refused 409 `bulk_reboot_running` while a camera job of that recorder runs.

Single process (as services/nvr_batch.py): the jobs live in this process; a restart ends a running job (its cameras already sent keep their
change-log rows, the rest were never sent). No device address, user name or password in any answer, audit row or log line."""
from __future__ import annotations

import contextlib
import datetime as dt
import logging
import threading
import time
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any

from ..audit import audit
from ..config import Settings
from ..db import new_id, now_iso
from ..errors import ApiError
from ..rbac import INSTALLATION, authorize
from ..recorder_scope import PRIMARY
from ..sysnote import note as sysnote
from ..test_reset import register_reset
from . import camera_reboot, nvr_system, reboot_window
from . import nvr_write_store as store
from .nvr_write import _record

log = logging.getLogger(__name__)

PERMISSION = camera_reboot.PERMISSION  # nvr.camera.reboot - the single camera reboot's sensitive permission
NVR_PERMISSION = "nvr.system.reboot"  # the existing recorder reboot's sensitive permission
JOB_KIND = "camera_reboot_bulk"
CONCURRENCY_DEFAULT = 4
CONCURRENCY_MAX = 8
STAGGER_DEFAULT_S = 3.0
STAGGER_MIN_S = 1.0
STAGGER_MAX_S = 60.0
CAMERA_DOWN_S = 120  # what the confirmation says: a camera is back in 1-2 minutes
RECORDER_DOWN_S = 300  # a recorder restart: several minutes
KEEP_FINISHED = 20  # finished jobs kept for the status route (memory bounded)
SLOT_POLL_S = 0.25
RESULTS = ("queued", "sending", "sent", "refused", "not_sent", "timeout", "unknown")
TIMEOUT_ERRORS = frozenset({"ReadTimeout", "WriteTimeout", "TimeoutException"})
HIKVISION = ("hikvision", "")  # as camera_reboot.vendor_of: an empty vendor is the Hikvision default; "none" (no recorder) supports nothing
PROVISION = "provision_isr"
RUNNING_TEXT = "מתבצע אתחול של מצלמות במקליט הזה. המתינו לסיומו."
REBOOTING_TEXT = "המקליט מופעל מחדש עכשיו או הופעל מחדש לפני רגע. המתינו כמה דקות לפני אתחול המצלמות."
# the per-camera result line of the change log / audit (`not_sent` reasons; the screen words them)
NOT_SENT_REASONS = ("stopped", "forbidden", "writes_off", "not_found", "cooldown", "recorder_unreachable", "not_configured", "error")


def _wait(event: threading.Event, seconds: float) -> bool:
    """The stagger pause (interrupted by stop). Tests replace it with a fake clock."""
    return event.wait(seconds)


def _monotonic() -> float:
    return time.monotonic()


# ------------------------------------------------------------------------------------------------ vendor capabilities

def vendor_of(settings: Settings) -> str:
    return str(settings.nvr_vendor or "").strip().lower()


def capabilities(vendor: str) -> dict[str, dict[str, Any]]:
    """What Arx can reboot on a recorder of this vendor, and how sure it is. `evidence`: `legacy` (the legacy add-on sent this exact
    request), `vendor_doc` (the vendor's guide and the device's own API list; never executed by Arx), None (no supported request).
    `verified_on_device`: Arx has executed it on a real unit (none so far: the NMC / lab check of the change record)."""
    if vendor in HIKVISION:
        return {"cameras": {"supported": True, "evidence": "legacy", "verified_on_device": False, "reason": None},
                "recorder": {"supported": True, "evidence": "vendor_doc", "verified_on_device": False, "reason": None}}
    if vendor == PROVISION:
        return {"cameras": {"supported": False, "evidence": None, "verified_on_device": False, "reason": "no_channel_reboot"},
                "recorder": {"supported": True, "evidence": "vendor_doc", "verified_on_device": False, "reason": None}}
    return {"cameras": {"supported": False, "evidence": None, "verified_on_device": False, "reason": "not_supported"},
            "recorder": {"supported": False, "evidence": None, "verified_on_device": False, "reason": "not_supported"}}


def writes_on(settings: Settings) -> bool:
    from . import nvr_write_switch

    vendor = vendor_of(settings) or "hikvision"
    return nvr_write_switch.effective(settings.nvr_recorder_id or PRIMARY, "hikvision" if vendor in HIKVISION else vendor, dict(settings.nvr_extra or {}))


# ------------------------------------------------------------------------------------------------ jobs (this process)

@dataclass
class Item:
    index: int
    camera_id: str
    channel: int
    name: str
    result: str = "queued"
    reason: str | None = None
    change_id: str | None = None
    method: str | None = None
    sent_at: str | None = None
    finished_at: str | None = None


@dataclass
class Job:
    id: str
    recorder_id: str
    principal: Any
    settings: Settings
    concurrency: int
    stagger_s: float
    items: list[Item]
    request_id: str | None
    started_by: str | None
    started_at: str = field(default_factory=now_iso)
    state: str = "running"  # running | done | stopped | halted | interrupted
    finished_at: str | None = None
    halt: str | None = None  # why the rest was not sent (writes_off)
    stop: threading.Event = field(default_factory=threading.Event)
    thread: threading.Thread | None = None


_LOCK = threading.Lock()
_JOBS: dict[str, Job] = {}
_ACTIVE: dict[str, str] = {}  # recorder id -> running job id
_NVR_SENDING: set[str] = set()  # recorder ids whose recorder reboot is being sent right now


def _reset() -> None:
    with _LOCK:
        for job in _JOBS.values():
            job.stop.set()
        _JOBS.clear()
        _ACTIVE.clear()
        _NVR_SENDING.clear()


register_reset(__name__, ("_JOBS", "_ACTIVE", "_NVR_SENDING"), _reset)


def running_job_id(recorder_id: str | None) -> str | None:
    with _LOCK:
        return _ACTIVE.get(str(recorder_id or PRIMARY))


def get_job(job_id: str) -> Job | None:
    with _LOCK:
        return _JOBS.get(job_id)


def latest_job(recorder_id: str) -> Job | None:
    with _LOCK:
        jobs = [j for j in _JOBS.values() if j.recorder_id == recorder_id]
    return max(jobs, key=lambda j: j.started_at) if jobs else None


def _forget_old() -> None:
    """Keep at most KEEP_FINISHED finished jobs (called under _LOCK)."""
    done = sorted((j for j in _JOBS.values() if j.state != "running"), key=lambda j: j.started_at)
    for j in done[:-KEEP_FINISHED] if len(done) > KEEP_FINISHED else []:
        _JOBS.pop(j.id, None)


def wait_idle(timeout: float = 30.0) -> bool:
    """Tests / shutdown: wait until no job thread runs."""
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        with _LOCK:
            threads = [j.thread for j in _JOBS.values() if j.thread is not None and j.thread.is_alive()]
        if not threads:
            return True
        threads[0].join(max(0.0, min(0.5, end - time.monotonic())))
    return False


# ------------------------------------------------------------------------------------------------ views

def _channel_seen(recorder_id: str, channel: int) -> bool | None:
    """The recorder health poll's last reading of this channel (cache only, no device I/O): True connected, False not, None unknown."""
    from . import recorder_health

    try:
        return recorder_health.channel_connected(recorder_id, channel)
    except Exception:  # noqa: BLE001 - a view never fails because of the cache
        return None


def job_view(job: Job, visible: Any = None) -> dict[str, Any]:
    """The job as the screen shows it. `visible(camera_id)`: the reader's camera scope (None = every camera)."""
    items = [it for it in job.items if visible is None or visible(it.camera_id)]
    counts = {k: 0 for k in RESULTS}
    for it in items:
        counts[it.result] += 1
    return {
        "id": job.id, "recorder_id": job.recorder_id, "state": job.state, "halt": job.halt, "started_at": job.started_at, "finished_at": job.finished_at,
        "started_by": job.started_by, "concurrency": job.concurrency, "stagger_s": job.stagger_s, "total": len(items), "counts": counts,
        "camera_down_s": CAMERA_DOWN_S,
        "items": [{"camera_id": it.camera_id, "channel": it.channel, "name": it.name, "result": it.result, "reason": it.reason, "method": it.method,
                   "sent_at": it.sent_at, "finished_at": it.finished_at,
                   "connected": _channel_seen(job.recorder_id, it.channel) if it.result in ("sent", "timeout", "unknown") else None} for it in items],
    }


def _targets(conn: Any, principal: Any, recorder_id: str) -> list[Any]:
    """The recorder's enabled cameras with a channel that this caller may reboot (camera scope of nvr.camera.reboot)."""
    from .access import camera_scope

    scope = camera_scope(conn, principal, PERMISSION)
    return [r for r in store.enabled_channel_rows(conn, recorder_id) if scope.allows(r["id"])]


def _name(row: Any) -> str:
    return str(row["alias"] or row["name_source"] or f"ערוץ {row['channel']}")


def state(conn: Any, settings: Settings, principal: Any, recorder_id: str, visible: Any = None) -> dict[str, Any]:
    """GET /recorders/{id}/reboot: what this caller may do on this recorder now, and why not (closed reason lists). Nothing is sent."""
    vendor = vendor_of(settings)
    caps = capabilities(vendor)
    writes = writes_on(settings) if (caps["cameras"]["supported"] or caps["recorder"]["supported"]) else False
    may_cams = authorize(conn, principal, PERMISSION, INSTALLATION).allowed
    may_nvr = authorize(conn, principal, NVR_PERMISSION, INSTALLATION).allowed
    targets = _targets(conn, principal, recorder_id) if may_cams else []
    cooling = sum(1 for r in targets if camera_reboot.cooldown_left(conn, str(r["id"])) > 0)
    running = running_job_id(recorder_id)
    hold = nvr_system.hold_left(conn, "reboot", recorder_id, "system", ("applied", "unknown"), nvr_system.REBOOT_HOLD_S)
    with _LOCK:
        nvr_sending = recorder_id in _NVR_SENDING

    cam_reason: str | None = None
    if not caps["cameras"]["supported"]:
        cam_reason = caps["cameras"]["reason"]
    elif not may_cams:
        cam_reason = "no_permission"
    elif not writes:
        cam_reason = "writes_off"
    elif running:
        cam_reason = "job_running"
    elif hold > 0 or nvr_sending:
        cam_reason = "recorder_rebooting"
    elif not targets:
        cam_reason = "no_cameras"
    rec_reason: str | None = None
    if not caps["recorder"]["supported"]:
        rec_reason = caps["recorder"]["reason"]
    elif not may_nvr:
        rec_reason = "no_permission"
    elif not writes:
        rec_reason = "writes_off"
    elif running:
        rec_reason = "job_running"
    elif hold > 0 or nvr_sending:
        rec_reason = "cooldown"
    exp = reboot_window.expected(conn)
    latest = latest_job(recorder_id)
    return {
        "recorder_id": recorder_id, "vendor": vendor or "hikvision", "writes_enabled": writes,
        "cameras": {**caps["cameras"], "reason": cam_reason, "permitted": may_cams, "can_start": cam_reason is None, "count": len(targets),
                    "cooling": cooling, "down_s": CAMERA_DOWN_S},
        "recorder": {**caps["recorder"], "reason": rec_reason, "permitted": may_nvr, "can_reboot": rec_reason is None, "hold_s": hold, "down_s": RECORDER_DOWN_S},
        "defaults": {"concurrency": CONCURRENCY_DEFAULT, "stagger_s": STAGGER_DEFAULT_S, "concurrency_max": CONCURRENCY_MAX},
        "rebooting_until": reboot_window.until_iso(exp.recorder(recorder_id)),
        "job": job_view(latest, visible) if latest is not None else None,
    }


# ------------------------------------------------------------------------------------------------ start

def _deny(conn: Any, principal: Any, rec_id: str, code: str, status: int, message: str, request_id: str | None, /, **details: Any) -> ApiError:
    audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="recorder", resource_id=rec_id, reason=code, request_id=request_id,
          details={"kind": JOB_KIND, **details})
    return ApiError(status, code, message, details=details or None)


def start_job(db: Any, conn: Any, settings: Settings, principal: Any, recorder_id: str, *, confirm: bool, camera_ids: list[str] | None,
              expected_count: int | None, concurrency: int, stagger_s: float, request_id: str | None) -> dict[str, Any]:
    """POST /recorders/{id}/reboot-cameras. The router checked `nvr.camera.reboot` at installation scope and the recorder exists."""
    from ..mode import ensure_nvr, ensure_recorder_enabled
    from .access import require_camera

    ensure_nvr(settings)  # no recorder at all / a further recorder without a connection: 409, nothing sent
    ensure_recorder_enabled(settings)  # a recorder an administrator disabled: 409 recorder_unavailable
    vendor = vendor_of(settings)
    caps = capabilities(vendor)["cameras"]
    if not caps["supported"]:
        raise _deny(conn, principal, recorder_id, "camera_reboot_not_supported", 409, "אתחול מצלמות אינו נתמך עבור סוג המקליט הזה.", request_id,
                    vendor=vendor or "hikvision", reason=caps["reason"])
    if not writes_on(settings):
        raise _deny(conn, principal, recorder_id, "nvr_writes_off", 409, "שינויים ב־NVR כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.", request_id,
                    recorder_id=recorder_id)
    if confirm is not True:
        raise _deny(conn, principal, recorder_id, "confirm_required", 422, "יש לאשר את אתחול המצלמות.", request_id)
    if camera_ids is None:
        rows = _targets(conn, principal, recorder_id)
    else:
        rows = []
        by_id = {str(r["id"]): r for r in store.enabled_channel_rows(conn, recorder_id)}
        for cid in dict.fromkeys(camera_ids):  # order kept, duplicates dropped
            require_camera(conn, principal, cid, PERMISSION)  # T055: a denied camera is refused (403, audited)
            row = by_id.get(cid)
            if row is None:
                raise _deny(conn, principal, recorder_id, "camera_not_on_recorder", 422, "אחת המצלמות שנבחרו אינה מצלמה פעילה של המקליט הזה.", request_id,
                            camera_id=cid)
            rows.append(row)
    if not rows:
        raise _deny(conn, principal, recorder_id, "no_cameras", 409, "אין במקליט הזה מצלמות שאפשר לאתחל.", request_id)
    if expected_count is not None and expected_count != len(rows):
        raise _deny(conn, principal, recorder_id, "count_changed", 409, "מספר המצלמות השתנה מאז שנפתח האישור. פתחו אותו שוב.", request_id,
                    expected=expected_count, actual=len(rows))
    hold = nvr_system.hold_left(conn, "reboot", recorder_id, "system", ("applied", "unknown"), nvr_system.REBOOT_HOLD_S)
    items = [Item(index=i, camera_id=str(r["id"]), channel=int(r["channel"]), name=_name(r)) for i, r in enumerate(rows)]
    job = Job(id=new_id(), recorder_id=recorder_id, principal=principal, settings=settings, concurrency=concurrency, stagger_s=float(stagger_s), items=items,
              request_id=request_id, started_by=getattr(principal, "username", None))
    with _LOCK:
        running = _ACTIVE.get(recorder_id)
        rebooting = recorder_id in _NVR_SENDING or hold > 0
        if running is None and not rebooting:
            _ACTIVE[recorder_id] = job.id
            _JOBS[job.id] = job
            _forget_old()
    if running is not None:
        raise _deny(conn, principal, recorder_id, "bulk_reboot_running", 409, RUNNING_TEXT, request_id, job_id=running)
    if rebooting:
        raise _deny(conn, principal, recorder_id, "recorder_rebooting", 409, REBOOTING_TEXT, request_id, retry_after_s=hold or None)
    audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="recorder", resource_id=recorder_id, request_id=request_id,
          details={"kind": JOB_KIND, "phase": "start", "job_id": job.id, "count": len(items), "all": camera_ids is None, "concurrency": concurrency,
                   "stagger_s": float(stagger_s), "permission": PERMISSION})
    job.thread = threading.Thread(target=_run, args=(db, job), name=f"bulk-reboot-{job.id[:8]}", daemon=True)
    job.thread.start()
    return job_view(job)


def stop_job(conn: Any, principal: Any, job: Job, request_id: str | None) -> dict[str, Any]:
    """Stop a running job: nothing more is sent (a command already in flight finishes and keeps its result)."""
    if job.state == "running" and not job.stop.is_set():
        job.stop.set()
        audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="recorder", resource_id=job.recorder_id, request_id=request_id,
              details={"kind": JOB_KIND, "phase": "stop", "job_id": job.id})
    return job_view(job)


# ------------------------------------------------------------------------------------------------ the runner

def _run(db: Any, job: Job) -> None:
    """The dispatcher: one camera at a time it waits the stagger (after a camera that was sent), a free slot, then checks and claims the
    camera HERE (so a refusal, a stop or the switch turned off is known before the next one); the device call runs in the pool."""
    try:
        slots = threading.BoundedSemaphore(job.concurrency)
        pause = False
        with ThreadPoolExecutor(max_workers=job.concurrency, thread_name_prefix=f"bulk-reboot-{job.id[:6]}") as pool:
            for item in job.items:
                if job.stop.is_set() or job.halt is not None:
                    break
                if pause:
                    _wait(job.stop, job.stagger_s)  # the stagger between two sends (PoE inrush, the recorder's own load)
                    pause = False
                    if job.stop.is_set():
                        break
                got = False
                while not job.stop.is_set() and not (got := slots.acquire(timeout=SLOT_POLL_S)):
                    pass  # wait for a free slot (at most `concurrency` commands in flight)
                if not got:
                    break
                try:
                    ticket = _claim(db, job, item)
                except Exception:  # noqa: BLE001 - nothing was sent for this camera
                    log.exception("bulk camera reboot %s: claim of %s failed", job.id, item.camera_id)
                    item.result, item.reason, item.finished_at = "not_sent", "error", now_iso()
                    ticket = None
                if ticket is None:
                    slots.release()
                    continue

                def one(it: Item = item, t: dict[str, Any] = ticket) -> None:
                    try:
                        _send_one(db, job, it, t)
                    finally:
                        slots.release()

                pool.submit(one)
                pause = True
        _close_rest(db, job)
    except Exception:  # noqa: BLE001 - the job must end and release the recorder whatever happened
        log.exception("bulk camera reboot %s failed", job.id)
        job.state = "interrupted"
        with contextlib.suppress(Exception):
            _close_rest(db, job)
    finally:
        _finish(db, job)


def _not_sent_audit(conn: Any, job: Job, it: Item, reason: str) -> None:
    audit(conn, actor=job.principal, action="nvr.write", decision="denied", resource_type="camera", resource_id=it.camera_id, reason=reason,
          request_id=job.request_id, details={"kind": camera_reboot.KIND, "batch_id": job.id, "result": "not_sent", "recorder_id": job.recorder_id})


def _close_rest(db: Any, job: Job) -> None:
    """Every item still queued after the loop was never sent: `not_sent` with why (stopped / the switch turned off), audited per camera."""
    rest = [it for it in job.items if it.result == "queued"]
    if not rest:
        return
    reason = job.halt or ("stopped" if job.stop.is_set() else "error")
    with db.connection(label="bulk_reboot.rest") as conn:
        for it in rest:
            it.result, it.reason, it.finished_at = "not_sent", reason, now_iso()
            _not_sent_audit(conn, job, it, reason)


def _claim(db: Any, job: Job, it: Item) -> dict[str, Any] | None:
    """The checks just before this camera's send, then its change-log row `sending` (committed before the request). None = not sent."""
    from .access import camera_scope

    settings = job.settings

    def skip(conn: Any, reason: str) -> None:
        it.result, it.reason, it.finished_at = "not_sent", reason, now_iso()
        _not_sent_audit(conn, job, it, reason)

    with db.connection(label="bulk_reboot.claim") as conn:
        if job.stop.is_set():
            skip(conn, "stopped")
            return None
        if not (authorize(conn, job.principal, PERMISSION, INSTALLATION).allowed and camera_scope(conn, job.principal, PERMISSION).allows(it.camera_id)):
            skip(conn, "forbidden")
            return None
        if not writes_on(settings):
            job.halt = "writes_off"  # the switch turned off while the job ran: the rest is not sent either
            skip(conn, "writes_off")
            return None
        cam = conn.execute("SELECT recorder_id, channel, enabled FROM cameras WHERE id = ?", (it.camera_id,)).fetchone()
        if cam is None or not cam["enabled"] or str(cam["recorder_id"]) != job.recorder_id or cam["channel"] is None or int(cam["channel"]) != it.channel:
            skip(conn, "not_found")
            return None
        if camera_reboot.cooldown_left(conn, it.camera_id) > 0:
            skip(conn, "cooldown")
            return None
        path = camera_reboot.reboot_path(it.channel)
        rec = _record(conn, job.principal, kind=camera_reboot.KIND, permission=PERMISSION, target=f"camera-{it.channel}", path=path, before=None, after=None,
                      status="sending", note=sysnote("nvr.camera_restart", channel=it.channel), recorder_id=job.recorder_id, camera_id=it.camera_id)
        conn.execute("UPDATE nvr_changes SET batch_id = ?, batch_index = ? WHERE id = ?", (job.id, it.index, rec["id"]))
    it.change_id = rec["id"]
    it.result = "sending"
    it.sent_at = now_iso()
    return {"change_id": rec["id"], "path": path}


def classify(ok: bool, detail: str, status: int, transport: str | None) -> tuple[str, str | None]:
    """(result, reason) of one camera's send - honest words: a sent reboot is `sent`, never "rebooted"."""
    if ok:
        return "sent", None
    if detail == camera_reboot.UNKNOWN:
        return ("timeout" if transport in TIMEOUT_ERRORS else "unknown"), detail
    if camera_reboot.outcome_unknown(detail, status):
        return "unknown", detail
    if detail == "source_unavailable":
        return "not_sent", "recorder_unreachable"
    if detail in ("source_not_configured", "nvr_not_configured", "recorder_unavailable", "vendor_unsupported"):
        return "not_sent", "not_configured"
    return "refused", detail


CHANGE_STATUS = {"sent": "applied", "refused": "failed", "not_sent": "failed", "timeout": "unknown", "unknown": "unknown"}


def _send_one(db: Any, job: Job, it: Item, ticket: dict[str, Any]) -> None:
    """The one device command of a claimed camera (no lock held), then its outcome on the change-log row and its audit row."""
    try:
        ok, detail, status, transport = camera_reboot.send_detail(job.settings, ticket["path"])
    except Exception:  # noqa: BLE001 - the request may have left: unknown, never "failed"
        log.exception("bulk camera reboot %s: send to %s failed", job.id, it.camera_id)
        ok, detail, status, transport = False, camera_reboot.UNKNOWN, 0, "error"
    result, reason = classify(ok, detail, status, transport)
    try:
        with db.connection(label="bulk_reboot.settle") as conn:
            conn.execute("UPDATE nvr_changes SET status = ?, error = ? WHERE id = ?", (CHANGE_STATUS[result], None if ok else detail, ticket["change_id"]))
            details: dict[str, Any] = {"kind": camera_reboot.KIND, "batch_id": job.id, "change_id": ticket["change_id"], "path": ticket["path"], "result": result,
                                       "status": status, "recorder_id": job.recorder_id}
            if ok:
                details["method"] = detail
            if transport:
                details["transport"] = transport
            audit(conn, actor=job.principal, action="nvr.write", decision="allowed" if result in ("sent", "timeout", "unknown") else "denied", resource_type="camera",
                  resource_id=it.camera_id, reason=reason, request_id=job.request_id, details=details)
    except Exception:  # noqa: BLE001 - the result is still the device's answer
        log.exception("bulk camera reboot %s: recording %s failed", job.id, it.camera_id)
    it.result, it.reason, it.finished_at = result, (None if ok else reason), now_iso()
    it.method = detail if ok else None


def _finish(db: Any, job: Job) -> None:
    if job.state == "running":
        job.state = "halted" if job.halt else "stopped" if job.stop.is_set() else "done"
    job.finished_at = now_iso()
    counts = {k: sum(1 for it in job.items if it.result == k) for k in RESULTS}
    try:
        with db.connection(label="bulk_reboot.finish") as conn:
            audit(conn, actor=job.principal, action="nvr.write", decision="allowed", resource_type="recorder", resource_id=job.recorder_id, request_id=job.request_id,
                  details={"kind": JOB_KIND, "phase": "end", "job_id": job.id, "state": job.state, "halt": job.halt, "counts": counts})
    except Exception:  # noqa: BLE001
        log.exception("bulk camera reboot %s: the end row failed", job.id)
    finally:
        with _LOCK:
            if _ACTIVE.get(job.recorder_id) == job.id:
                _ACTIVE.pop(job.recorder_id, None)


# ------------------------------------------------------------------------------------------------ the recorder reboot (both vendors)

@contextlib.contextmanager
def recorder_reboot_slot(conn: Any, principal: Any, recorder_id: str, request_id: str | None) -> Iterator[None]:
    """Around a recorder reboot (either route): refused 409 `bulk_reboot_running` while a camera job of this recorder runs, audited;
    while it is being sent, a new camera job of the recorder is refused (`recorder_rebooting`)."""
    with _LOCK:
        running = _ACTIVE.get(recorder_id)
        if running is None:
            _NVR_SENDING.add(recorder_id)
    if running is not None:
        audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id="system", reason="bulk_reboot_running", request_id=request_id,
              details={"kind": "reboot", "recorder_id": recorder_id, "job_id": running})
        raise ApiError(409, "bulk_reboot_running", RUNNING_TEXT, details={"job_id": running, "recorder_id": recorder_id})
    try:
        yield
    finally:
        with _LOCK:
            _NVR_SENDING.discard(recorder_id)


REBOOT_PATH_PROVISION = "/Reboot"


def reboot_recorder(conn: Any, settings: Settings, principal: Any, recorder_id: str, *, request_id: str | None) -> dict[str, Any]:
    """POST /recorders/{id}/reboot after the router's checks (permission, writes switch, the typed word, the slot). Hikvision: the existing
    nvr_system.reboot. Provision-ISR: `POST /Reboot` once - the same hold, change-log row and audit as the Hikvision path."""
    vendor = vendor_of(settings)
    if vendor in HIKVISION:
        rec = nvr_system.reboot(settings, conn, principal, request_id=request_id)
    else:
        rec = _reboot_provision(conn, settings, principal, recorder_id, request_id=request_id)
    until = dt.datetime.fromisoformat(str(rec["created_at"]).replace("Z", "+00:00")) + dt.timedelta(seconds=reboot_window.RECORDER_WINDOW_S)
    return {"recorder_id": recorder_id, "vendor": vendor or "hikvision", "change_id": rec["id"], "status": rec["status"], "created_at": rec["created_at"],
            "verified_on_device": capabilities(vendor)["recorder"]["verified_on_device"], "down_s": RECORDER_DOWN_S, "rebooting_until": reboot_window.until_iso(until)}


def _reboot_provision(conn: Any, settings: Settings, principal: Any, recorder_id: str, *, request_id: str | None) -> dict[str, Any]:
    from .recorders import registry

    with nvr_system.command_lock(recorder_id):
        nvr_system._hold(conn, principal, kind="reboot", recorder_id=recorder_id, target="system", statuses=("applied", "unknown"), hold_s=nvr_system.REBOOT_HOLD_S,
                         text=nvr_system.REBOOT_HOLD_TEXT, scope="recorder", request_id=request_id)
        adapter = registry.constructor_for(settings)(recorder_id, settings)

        def refused(exc: ApiError) -> None:  # nothing left Arx: the switch, the device's API list, the credentials, an unreachable device
            _record(conn, principal, kind="reboot", permission=NVR_PERMISSION, target="system", path=REBOOT_PATH_PROVISION, before=None, after=None, status="failed",
                    error=exc.code, note=sysnote("nvr.restart"), recorder_id=recorder_id)
            audit(conn, actor=principal, action="nvr.write", decision="denied", resource_type="nvr", resource_id="system", reason=exc.code, request_id=request_id,
                  details={"kind": "reboot", "path": REBOOT_PATH_PROVISION, "outcome": "refused", "vendor": PROVISION, "recorder_id": recorder_id})

        try:
            adapter.reboot_check()  # type: ignore[attr-defined]
        except ApiError as exc:
            refused(exc)
            raise
        try:
            adapter.reboot_device(checked=True)  # type: ignore[attr-defined]
        except ApiError as exc:
            if (exc.details or {}).get("op") != "Reboot":
                refused(exc)
                raise
            out = nvr_system._command_failed(conn, principal, exc, kind="reboot", permission=NVR_PERMISSION, target="system", path=REBOOT_PATH_PROVISION, after=None,
                                             note=sysnote("nvr.restart"), request_id=request_id, unknown_text=nvr_system.REBOOT_UNKNOWN_TEXT, recorder_id=recorder_id)
            if out is exc:
                raise
            raise out from exc
        rec = _record(conn, principal, kind="reboot", permission=NVR_PERMISSION, target="system", path=REBOOT_PATH_PROVISION, before=None, after=None, status="applied",
                      note=sysnote("nvr.restart_done"), recorder_id=recorder_id)
    audit(conn, actor=principal, action="nvr.write", decision="allowed", resource_type="nvr", resource_id="system", request_id=request_id,
          details={"kind": "reboot", "change_id": rec["id"], "vendor": PROVISION, "recorder_id": recorder_id, "verified_on_device": False})
    return rec
