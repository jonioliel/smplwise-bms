"""BULK-REBOOT-2631: the expected downtime after a reboot Arx sent - "rebooting", not an alarm storm (docs/changes/BULK-REBOOT-2631.md).

A camera reboot (one camera, CAMERA-REBOOT-2407, or the bulk job of services/bulk_reboot.py) and a recorder reboot (nvr_system.reboot /
bulk_reboot.reboot_recorder) are rows of the NVR change log (`nvr_changes`, kind `camera_reboot` / `reboot`). For a BOUNDED window after
such a row the notification passes do not announce what the reboot itself causes:

- `camera.offline`, `camera.image` and `recorder.recording` for a camera that was sent a reboot, or whose recorder was (CAMERA_WINDOW_S /
  RECORDER_WINDOW_S after the command);
- `recorder.*` and `nvr.offline` (and the first recorder's `system.health` API / push items) for a recorder that was sent a reboot.

The condition is still ACTIVE in those passes (an open notification is not resolved, the hold timer keeps running), it is only not DUE:
when the window ends and the camera or the recorder is still down, the notification is raised at once - a device that never came back is
an alarm again, never hidden for longer than the window. A command that was refused (`failed`) opens no window; one whose outcome is
unknown does (it may have been executed). The health view marks the recorder `rebooting` with the window's end.

Read-only: one indexed query on `nvr_changes.created_at` per pass, no device I/O, nothing stored."""
from __future__ import annotations

import datetime as dt
import sqlite3
from dataclasses import dataclass, field

CAMERA_WINDOW_S = 600  # a camera takes 1-2 minutes to come back; the window allows for a slow one and the health poll's minute
RECORDER_WINDOW_S = 900  # a recorder restart (disks, every channel reconnecting) takes several minutes
OPEN_STATUSES = ("applied", "unknown", "sending")  # sent (or maybe sent); `failed` never opens a window


def _iso(t: dt.datetime) -> str:
    return t.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _parse(s: str) -> dt.datetime | None:
    try:
        v = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None
    return v if v.tzinfo else v.replace(tzinfo=dt.timezone.utc)


@dataclass
class Expected:
    """What is expected to be down at `now`: camera id -> window end, recorder id -> window end (UTC)."""
    now: dt.datetime
    cameras: dict[str, dt.datetime] = field(default_factory=dict)
    recorders: dict[str, dt.datetime] = field(default_factory=dict)

    def camera(self, camera_id: str | None) -> dt.datetime | None:
        return self.cameras.get(str(camera_id)) if camera_id is not None else None

    def recorder(self, recorder_id: str | None) -> dt.datetime | None:
        return self.recorders.get(str(recorder_id)) if recorder_id is not None else None

    def __bool__(self) -> bool:
        return bool(self.cameras or self.recorders)


def _later(d: dict[str, dt.datetime], key: str, until: dt.datetime) -> None:
    if key not in d or d[key] < until:
        d[key] = until


def expected(conn: sqlite3.Connection, now: dt.datetime | None = None) -> Expected:
    """The open windows at `now`. Never raises (a database before the columns exist, a bad row): nothing expected."""
    now = now or dt.datetime.now(dt.timezone.utc)
    out = Expected(now=now)
    since = _iso(now - dt.timedelta(seconds=max(CAMERA_WINDOW_S, RECORDER_WINDOW_S)))
    marks = ",".join("?" * len(OPEN_STATUSES))
    try:
        rows = conn.execute(f"SELECT kind, recorder_id, camera_id, created_at FROM nvr_changes WHERE created_at >= ? AND kind IN ('camera_reboot', 'reboot') "
                            f"AND status IN ({marks}) ORDER BY created_at", (since, *OPEN_STATUSES)).fetchall()
    except sqlite3.Error:
        return out
    for r in rows:
        at = _parse(r["created_at"])
        if at is None:
            continue
        if r["kind"] == "camera_reboot" and r["camera_id"]:
            until = at + dt.timedelta(seconds=CAMERA_WINDOW_S)
            if until > now:
                _later(out.cameras, str(r["camera_id"]), until)
        elif r["kind"] == "reboot":
            until = at + dt.timedelta(seconds=RECORDER_WINDOW_S)
            if until > now:
                _later(out.recorders, str(r["recorder_id"] or "nvr-1"), until)
    if out.recorders:
        ids = list(out.recorders)
        try:
            cams = conn.execute(f"SELECT id, recorder_id FROM cameras WHERE recorder_id IN ({','.join('?' * len(ids))})", ids).fetchall()
        except sqlite3.Error:
            cams = []
        for c in cams:
            _later(out.cameras, str(c["id"]), out.recorders[str(c["recorder_id"])])
    return out


def until_iso(value: dt.datetime | None) -> str | None:
    return _iso(value) if value is not None else None
