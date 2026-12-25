"""BACKUP-HONEST-2820: a measurement file that is gone, or that was replaced by an empty one, raises nothing when a backup is made - the archive only has
fewer days. So the days of the last archive that had them are looked for in the one being made.

Compared: the daily totals of the year before the newest of them (the retention keeps a year at least), of the meters that are still registered. An
installation that never had measurements has nothing to compare, and a meter somebody removed is not missed. When more than half of the days are gone the
part is marked `error`, like one that could not be read. That ends when the days are back (a restore), when the older archive is deleted by hand, or
when a manager says that it is meant (BACKUP-HONEST-REST-2830): the backup made then starts a new count, when every file could be read - `measured_from`
in its manifest and in every later one. The good archive from before it stays for a while (the setting `backup.measurements_hold_days`).

The hourly history of the other measurements (`measure.db`), when the setting puts it in: the hours of the last HOURS_BACK, counted in the manifest."""
from __future__ import annotations

import contextlib
import datetime as dt
import json
import logging
import sqlite3
import time
import zipfile
from collections.abc import Collection, Mapping
from pathlib import Path
from typing import Any, NamedTuple

log = logging.getLogger("smplwise.backup")

PARTS = {"energy": ("energy_meters", "energy/daily.json"), "water": ("water_meters", "water/daily.json")}
SPAN_DAYS = 360
HOURS_BACK = 28 * 24  # within the shortest time the hours can be kept for (a month)
HOLD_SETTING = "backup.measurements_hold_days"
HOLD_DAYS, HOLD_LEAST, HOLD_MOST = 30, 7, 365
MAX_BYTES = 128 * 1024 * 1024

Days = frozenset[tuple[str, str]]


class Was(NamedTuple):
    """What the backups before this one had."""

    days: dict[str, Days] = {}
    hours: tuple[int, int] | None = None  # (how many, the last of them)
    starts: tuple[str, ...] = ()  # `measured_from`


def _said(path: Path) -> dict[str, Any]:
    from .backup import read_manifest

    try:
        return read_manifest(path)
    except Exception:  # noqa: BLE001 - a damaged file says nothing
        return {}


def starts(settings: Any, mine: list[dict[str, Any]]) -> tuple[str, ...]:
    """Every "start from here" that the backups made here know of, the newest first. All of them are asked: one that was being written at the same time,
    or that an older version made, does not know of it."""
    from . import backup

    said = [_said(backup.backups_dir(settings) / b["name"]).get("measured_from") for b in mine]
    return tuple(sorted({d for s in said if isinstance(s, list) for v in s if (d := backup._date(v))}, reverse=True))


def new_start(parts: Collection[dict[str, Any]], asked: bool) -> bool:
    """Whether the archive being made starts a new count; what it misses of the last one is then no fault. Not when a file could not be read: nobody knows
    what is in it, so the older ones go on being compared and held, for every kind. `parts`: what the manifest says of each kind, made final here."""
    unread = [p.pop("unread", False) for p in parts]
    if not asked or any(unread):
        return False
    for p in parts:
        for key in ("error", "lost_days", "lost_hours"):
            p.pop(key, None)
    return True


def begun(path: Path) -> bool:
    """Whether the archive is itself a "start from here"."""
    said = _said(path)
    return bool(said.get("created_at")) and said.get("created_at") in (said.get("measured_from") or ())


def _number(settings: Any, key: str, default: int, least: int, most: int) -> int:
    """A whole number from the settings, for the callers that have no connection. The default when it cannot be read."""
    try:
        with contextlib.closing(sqlite3.connect(f"file:{Path(settings.db_path).as_posix()}?mode=ro", uri=True, timeout=5)) as conn:
            return max(least, min(most, int(conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()[0])))
    except (sqlite3.Error, OSError, TypeError, ValueError):
        return default


def hold_days(settings: Any) -> int:
    return _number(settings, HOLD_SETTING, HOLD_DAYS, HOLD_LEAST, HOLD_MOST)


def _recent(found: tuple[str, ...], days: int) -> tuple[str, ...]:
    from . import backup

    return tuple(s for s in found if time.time() - (backup._iso_epoch(s) or 0) <= days * 86400)


def carried(found: tuple[str, ...]) -> list[str]:
    """What a new manifest says: the newest one, and the others for as long as a backup from before them may be held."""
    return sorted({*found[:1], *_recent(found, HOLD_MOST)}, reverse=True)


def held(settings: Any) -> set[str]:
    """The names of the archives with the measurements from before every "start from here" of the last `hold_days`, the newest of each kind."""
    from . import backup

    mine = backup.own(backup.list_backups(settings))
    recent = _recent(starts(settings, mine), hold_days(settings))
    if not recent:
        return set()
    good = [[b for b in mine if has_days(backup.backups_dir(settings) / b["name"], part)] for part in PARTS]
    return {n for start in recent for kind in good if (n := next((b["name"] for b in kind if b["created_at"] < start), None))}


def held_before(settings: Any) -> tuple[str, ...]:
    """The same for the off-box copies: the newest whole one dated before each of these stays."""
    from . import backup

    return _recent(starts(settings, backup.own(backup.list_backups(settings))), hold_days(settings))


def has_days(path: Path, part: str) -> bool:
    """Whether the archive has measurements of this kind, and nobody says that some are missing."""
    said = _said(path).get(part)
    return isinstance(said, dict) and said.get("error") is not True and type(said.get("daily")) is int and said["daily"] > 0


def before(settings: Any, data: Mapping[str, list[dict[str, Any]]]) -> Was:
    """Per kind of meter, the days that the newest archive made here with measurements has, of the meters in `data`. Never raises: a backup is made whatever
    is found in an older one."""
    from . import backup

    out: dict[str, Days] = {}
    try:
        listed = backup.own(backup.list_backups(settings))
    except OSError:
        return Was()
    found = starts(settings, listed)
    mine = [backup.backups_dir(settings) / b["name"] for b in listed if not found or b["created_at"] >= found[0]]
    for part, (table, member) in PARTS.items():
        meters = {str(r.get("id")) for r in data.get(table, [])}
        for last in (p for p in mine if meters and has_days(p, part)):
            try:
                with zipfile.ZipFile(last) as z:
                    rows = json.loads(backup.read_member_capped(z, member, MAX_BYTES))
                days = {(r["meter"], r["date"]) for r in rows if r["meter"] in meters and (r["wh"] or r["covered_s"])}
                first = (dt.date.fromisoformat(max(d for _, d in days)) - dt.timedelta(days=SPAN_DAYS)).isoformat() if days else ""
                out[part] = frozenset(d for d in days if d[1] >= first)
                break
            except Exception:  # noqa: BLE001 - the one before it is compared instead
                log.warning("the measurements of the backup %s could not be compared", last.name, exc_info=True)
    return Was(out, next((h for p in mine if (h := _hours(_said(p).get("energy")))), None), found)


def _hours(said: Any) -> tuple[int, int] | None:
    n, last = (said.get("hours"), said.get("last_hour")) if isinstance(said, dict) and said.get("error") is not True else (None, None)
    return (n, last) if type(n) is int and type(last) is int and n > 0 else None


def kept_from(settings: Any) -> int:
    """The first hour that the retention of the hourly history keeps now."""
    from . import energy_settings as es

    months = _number(settings, "energy.measure_summary_months", 26, 1, 120)
    return int(time.time() / 3600 - months * es.DAYS_PER_MONTH * 24)


def history(was: tuple[int, int] | None, store: Any, first: int = 0) -> dict[str, Any]:
    """What the manifest says of the hourly history (`store`: meter_history.MeasureStore, None = there is no file). `first`: `kept_from`; hours of the
    last backup from before it may be gone by the retention, so nothing is said of them."""
    out: dict[str, Any] = {} if store is None else {"measurements": True}
    last = store.last_hour() if store is not None else None
    if last is not None:
        out |= {"hours": store.hours_in(last - HOURS_BACK, last), "last_hour": last}
    if was and (store is None or was[1] - HOURS_BACK >= first):
        here = store.hours_in(was[1] - HOURS_BACK, was[1]) if store is not None else 0
        if here * 2 < was[0]:
            log.warning("%d of the %d hours of measurements in the last backup are gone", was[0] - here, was[0])
            out |= {"error": True, "lost_hours": was[0] - here}
    return out


def lost(was: Collection[tuple[str, str]], rows: list[dict[str, Any]]) -> dict[str, Any]:
    """What the manifest says of a kind whose days are gone: nothing when most of them are there."""
    here = {(r["meter"], r["date"]) for r in rows}
    gone = sum(1 for d in was if d not in here)
    if gone * 2 <= len(was):
        return {}
    log.warning("%d of the %d days of measurements in the last backup are gone", gone, len(was))
    return {"error": True, "lost_days": gone}
