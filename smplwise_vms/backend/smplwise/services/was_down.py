"""SYSTEM-DOWN-2820 (owner 25.12): after the system did not run, the managers are told from when until when.

While it does not run nobody is told of anything. A small file in the data folder holds the last minute in which the monitor pass ran; the first pass of a new
process reads it. A gap shorter than MIN_GAP_S - an update, a restart - is not said."""
from __future__ import annotations

import datetime as dt
import logging
import os
import sqlite3
from pathlib import Path

from . import notify
from .timeutil import iso_utc, parse_utc, zone

log = logging.getLogger("smplwise.notify")

SOURCE = "system.was_down"
FILE = "last_alive"
EVERY_S = 60
MIN_GAP_S = 600
CLOCK_WAIT_S = 3600  # a machine that started with an old clock: so long for the time to arrive
_state: dict[str, float | bool] = {}


def reset() -> None:
    _state.clear()


def _read(path: Path) -> dt.datetime | None:
    try:
        return parse_utc(path.read_text(encoding="ascii").strip())
    except (OSError, ValueError):
        return None


def _write(path: Path, now: dt.datetime) -> None:
    tmp = path.with_name(FILE + ".tmp")
    try:
        tmp.write_text(iso_utc(now), encoding="ascii")
        os.replace(tmp, path)
    except OSError:  # a full disk has its own notification
        log.warning("the time of the last pass could not be written")


def tick(conn: sqlite3.Connection, data_dir: Path, started: dt.datetime, now: dt.datetime) -> bool:
    """Beside the monitor pass; True when this pass told of a gap."""
    path, ts, told = Path(data_dir) / FILE, now.timestamp(), False
    if not _state.get("judged"):
        last = _read(path)
        if last is not None and last > now and ts - _state.setdefault("since", ts) < CLOCK_WAIT_S:
            return False
        up = started if last is not None and last < started <= now else now
        if last is not None and (up - last).total_seconds() >= MIN_GAP_S:
            told = _tell(conn, last, up)
        _state["judged"] = True
    if ts - _state.get("wrote", 0.0) >= EVERY_S or ts < _state.get("wrote", 0.0):
        _write(path, now)
        _state["wrote"] = ts
    return told


def _tell(conn: sqlite3.Connection, last: dt.datetime, up: dt.datetime) -> bool:
    from .settings_store import setting_value

    z = zone(setting_value(conn, "time.zone"))
    a, b = last.astimezone(z), up.astimezone(z)
    res = notify.emit_full(conn, notify.Signal(SOURCE, "system", "downtime", dedupe_key=f"{SOURCE}:{iso_utc(last)}",
                                               params={"since": a.strftime("%d.%m %H:%M"), "until": b.strftime("%H:%M" if a.date() == b.date() else "%d.%m %H:%M")}))
    return res.action == "created"
