"""SYSTEM-DOWN-2820 (owner 25.12): after the system did not run, the managers are told from when until when.

While it does not run nobody is told of anything. A small file in the data folder holds the last minute in which the monitor pass ran; the first pass of a new
process reads it. A gap shorter than MIN_GAP_S - an update, a restart - is not said.

A machine without a clock of its own starts with the time at which it stopped, and gets the right one a little later: in the first hour a clock that jumps
forward is the outage."""
from __future__ import annotations

import datetime as dt
import logging
import os
import sqlite3
import time
from pathlib import Path
from typing import Any

from ..test_reset import register_reset
from . import notify
from .timeutil import iso_utc, parse_utc, zone

log = logging.getLogger("smplwise.notify")

SOURCE = "system.was_down"
FILE = "last_alive"
EVERY_S = 60
MIN_GAP_S = 600
CLOCK_WAIT_S = 3600  # so long for the right time to arrive
monotonic = time.monotonic  # a test has its own
_state: dict[str, Any] = {}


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
        with open(tmp, "w", encoding="ascii") as f:
            f.write(iso_utc(now))
            f.flush()
            os.fsync(f.fileno())  # a power cut is what this file is for
        os.replace(tmp, path)
    except OSError:  # a full disk has its own notification
        log.warning("the time of the last pass could not be written")


def tick(conn: sqlite3.Connection, data_dir: Path, started: dt.datetime, now: dt.datetime) -> bool:
    """Beside the monitor pass; True when this pass told of a gap."""
    path, ts, mono, told = Path(data_dir) / FILE, now.timestamp(), monotonic(), False
    if "last" not in _state:
        last = _read(path)
        up = started if last is not None and last < started <= now else now
        told = last is not None and (up - last).total_seconds() >= MIN_GAP_S and _tell(conn, last, up)
        _state.update(last=None if told else last, wall=ts, mono=mono)
    elif _state["last"] is not None:
        ran = mono - _state["mono"]
        if ts - _state["wall"] - ran >= MIN_GAP_S and (now - _state["last"]).total_seconds() - ran >= MIN_GAP_S:
            told = _tell(conn, _state["last"], now - dt.timedelta(seconds=ran))
            _state["last"] = None
        elif ran >= CLOCK_WAIT_S:
            _state["last"] = None
    behind = _state["last"] is not None and _state["last"] > now  # the old clock: the file keeps the better time
    if not behind and not 0 <= ts - _state.get("wrote", float("-inf")) < EVERY_S:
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


register_reset(__name__, ("_state",), reset)
