"""BACKUP-HONEST-2820: a measurement file that is gone, or that was replaced by an empty one, raises nothing when a backup is made - the archive only has
fewer days. So the days of the last archive that had them are looked for in the one being made.

Compared: the daily totals of the year before the newest of them (the retention keeps a year at least), of the meters that are still registered. An
installation that never had measurements has nothing to compare, and a meter somebody removed is not missed. When more than half of the days are gone the
part is marked `error`, like one that could not be read. That ends when the days are back (a restore), when the older archive is deleted by hand, or
when a manager says that it is meant (BACKUP-HONEST-REST-2830): the backup made then is compared with nothing and starts a new count - `measured_from`
in its manifest and in every later one. The good archive from before it stays HOLD_DAYS more.

The hourly history of the other measurements (`measure.db`), when the setting puts it in: the hours of the last HOURS_BACK, counted in the manifest."""
from __future__ import annotations

import datetime as dt
import json
import logging
import time
import zipfile
from collections.abc import Collection, Mapping
from pathlib import Path
from typing import Any, NamedTuple

log = logging.getLogger("smplwise.backup")

PARTS = {"energy": ("energy_meters", "energy/daily.json"), "water": ("water_meters", "water/daily.json")}
SPAN_DAYS = 360
HOURS_BACK = 28 * 24  # within the shortest time the hours can be kept for (a month)
HOLD_DAYS = 30
MAX_BYTES = 128 * 1024 * 1024

Days = frozenset[tuple[str, str]]


class Was(NamedTuple):
    """What the backups before this one had."""

    days: dict[str, Days] = {}
    hours: tuple[int, int] | None = None  # (how many, the last of them)
    since: str | None = None  # `measured_from`


def _said(path: Path) -> dict[str, Any]:
    from .backup import read_manifest

    try:
        return read_manifest(path)
    except Exception:  # noqa: BLE001 - a damaged file says nothing
        return {}


def since(settings: Any, mine: list[dict[str, Any]]) -> str | None:
    """From when on backups are compared, as the newest one made here says."""
    from . import backup

    said = _said(backup.backups_dir(settings) / mine[0]["name"]).get("measured_from") if mine else None
    return backup._date(said)


def held(settings: Any) -> set[str]:
    """The names of the archives with the measurements from before `measured_from`, the newest of each kind, for HOLD_DAYS after it."""
    from . import backup

    mine = backup.own(backup.list_backups(settings))
    start = since(settings, mine)
    if start is None or time.time() - (backup._iso_epoch(start) or 0) > HOLD_DAYS * 86400:
        return set()
    old = [b["name"] for b in mine if b["created_at"] < start]
    return {n for part in PARTS if (n := next((n for n in old if has_days(backup.backups_dir(settings) / n, part)), None))}


def held_before(settings: Any) -> str | None:
    """The same for the off-box copies: the newest whole one dated before this stays. None when nothing is held."""
    from . import backup

    start = since(settings, backup.own(backup.list_backups(settings)))
    return start if start and time.time() - (backup._iso_epoch(start) or 0) <= HOLD_DAYS * 86400 else None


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
    start = since(settings, listed)
    mine = [backup.backups_dir(settings) / b["name"] for b in listed if not start or b["created_at"] >= start]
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
    return Was(out, next((h for p in mine if (h := _hours(_said(p).get("energy")))), None), start)


def _hours(said: Any) -> tuple[int, int] | None:
    n, last = (said.get("hours"), said.get("last_hour")) if isinstance(said, dict) and said.get("error") is not True else (None, None)
    return (n, last) if type(n) is int and type(last) is int and n > 0 else None


def history(was: tuple[int, int] | None, store: Any) -> dict[str, Any]:
    """What the manifest says of the hourly history (`store`: meter_history.MeasureStore, None = there is no file)."""
    out: dict[str, Any] = {} if store is None else {"measurements": True}
    last = store.last_hour() if store is not None else None
    if last is not None:
        out |= {"hours": store.hours_in(last - HOURS_BACK, last), "last_hour": last}
    if was:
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
