"""Response models of the recorder reboot API (routers/recorder_reboot.py; BULK-REBOOT-2631): reboot every camera of one recorder
(a server-side job, staggered) and reboot the recorder itself, for Hikvision and Provision-ISR. Camera names and channels only; never an
address, a user name, a password, a serial or a MAC. Field order is the order services/bulk_reboot.py builds its dicts in."""
from __future__ import annotations

from typing import Literal

from . import Num, WireModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()

BulkRebootResult = Literal["queued", "sending", "sent", "refused", "not_sent", "timeout", "unknown"]
BulkRebootJobState = Literal["running", "done", "stopped", "halted", "interrupted"]


class BulkRebootItem(WireModel):
    """One camera of a bulk job. `result` is honest: `sent` = the recorder accepted the command (not "rebooted"); `not_sent` = nothing
    left Arx (`reason`: stopped / forbidden / writes_off / not_found / cooldown / recorder_unreachable / not_configured / error);
    `refused` = the recorder said no (`reason` = its code); `timeout` / `unknown` = the command left and no clear answer came back."""
    camera_id: str
    channel: int
    name: str
    result: BulkRebootResult
    reason: str | None
    method: str | None
    """GET or PUT: the request the recorder accepted (the CAMERA-REBOOT-2407 method step)."""
    sent_at: str | None
    finished_at: str | None
    connected: bool | None
    """The recorder health poll's last reading of the channel after a send (true back / false down), None when no fresh reading says."""


class BulkRebootCounts(WireModel):
    queued: int
    sending: int
    sent: int
    refused: int
    not_sent: int
    timeout: int
    unknown: int


class BulkRebootJob(WireModel):
    """A bulk camera reboot job of one recorder (kept in this process; a restart ends a running job)."""
    id: str
    recorder_id: str
    state: BulkRebootJobState
    halt: str | None
    """Why the rest was not sent (`writes_off`: the switch was turned off while the job ran)."""
    started_at: str
    finished_at: str | None
    started_by: str | None
    concurrency: int
    stagger_s: Num
    total: int
    counts: BulkRebootCounts
    camera_down_s: int
    items: list[BulkRebootItem]


class RebootCameras(WireModel):
    supported: bool
    evidence: str | None
    """`legacy` (the legacy add-on sent this request) / `vendor_doc` (the vendor's guide; never executed by Arx) / None."""
    verified_on_device: bool
    reason: str | None
    """Why the caller cannot start now: no_channel_reboot / not_supported / no_permission / writes_off / job_running /
    recorder_rebooting / no_cameras; None = can start."""
    permitted: bool
    can_start: bool
    count: int
    cooling: int
    """Cameras of the count inside their 5-minute cooldown (they will be reported `not_sent`)."""
    down_s: int


class RebootRecorder(WireModel):
    supported: bool
    evidence: str | None
    verified_on_device: bool
    reason: str | None
    """not_supported / no_permission / writes_off / job_running / cooldown; None = can reboot."""
    permitted: bool
    can_reboot: bool
    hold_s: int
    down_s: int


class RebootDefaults(WireModel):
    concurrency: int
    stagger_s: Num
    concurrency_max: int


class RecorderRebootState(WireModel):
    """GET /recorders/{id}/reboot: what the caller may reboot on this recorder now, and why not. Nothing is sent."""
    recorder_id: str
    vendor: str
    writes_enabled: bool
    cameras: RebootCameras
    recorder: RebootRecorder
    defaults: RebootDefaults
    rebooting_until: str | None
    """The end of the expected-downtime window of a recorder reboot Arx sent (services/reboot_window.py), None when none is open."""
    job: BulkRebootJob | None


class RecorderRebootDone(WireModel):
    """POST /recorders/{id}/reboot: the recorder accepted the restart command (`sent`, not "restarted")."""
    recorder_id: str
    vendor: str
    change_id: str
    status: str
    created_at: str
    verified_on_device: bool
    down_s: int
    rebooting_until: str | None
