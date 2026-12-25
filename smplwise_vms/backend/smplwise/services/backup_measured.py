"""BACKUP-HONEST-2820: a measurement file that is gone, or that was replaced by an empty one, raises nothing when a backup is made - the archive only has
fewer days. So the days of the last archive that had them are looked for in the one being made.

Compared: the daily totals of the year before the newest of them (the retention keeps a year at least), of the meters that are still registered. An
installation that never had measurements has nothing to compare, and a meter somebody removed is not missed. When more than half of the days are gone the
part is marked `error`, like one that could not be read. That ends when the days are back (a restore), or when the older archive is deleted by hand."""
from __future__ import annotations

import datetime as dt
import json
import logging
import zipfile
from collections.abc import Collection, Mapping
from pathlib import Path
from typing import Any

log = logging.getLogger("smplwise.backup")

PARTS = {"energy": ("energy_meters", "energy/daily.json"), "water": ("water_meters", "water/daily.json")}
SPAN_DAYS = 360
MAX_BYTES = 128 * 1024 * 1024

Days = frozenset[tuple[str, str]]


def has_days(path: Path, part: str) -> bool:
    """Whether the archive has measurements of this kind, and nobody says that some are missing."""
    from .backup import read_manifest

    try:
        said = read_manifest(path).get(part)
    except Exception:  # noqa: BLE001 - a damaged file has nothing
        return False
    return isinstance(said, dict) and said.get("error") is not True and type(said.get("daily")) is int and said["daily"] > 0


def before(settings: Any, data: Mapping[str, list[dict[str, Any]]]) -> dict[str, Days]:
    """Per kind, the days that the newest archive made here with measurements has, of the meters in `data`. Never raises: a backup is made whatever
    is found in an older one."""
    from . import backup

    out: dict[str, Days] = {}
    try:
        mine = [backup.backups_dir(settings) / b["name"] for b in backup.own(backup.list_backups(settings))]
    except OSError:
        return out
    for part, (table, member) in PARTS.items():
        meters = {str(r.get("id")) for r in data.get(table, [])}
        for last in (p for p in mine if meters and has_days(p, part)):
            try:
                with zipfile.ZipFile(last) as z:
                    rows = json.loads(backup.read_member_capped(z, member, MAX_BYTES))
                days = {(r["meter"], r["date"]) for r in rows if r["meter"] in meters and (r["wh"] or r["covered_s"])}
                since = (dt.date.fromisoformat(max(d for _, d in days)) - dt.timedelta(days=SPAN_DAYS)).isoformat() if days else ""
                out[part] = frozenset(d for d in days if d[1] >= since)
                break
            except Exception:  # noqa: BLE001 - the one before it is compared instead
                log.warning("the measurements of the backup %s could not be compared", last.name, exc_info=True)
    return out


def lost(was: Collection[tuple[str, str]], rows: list[dict[str, Any]]) -> dict[str, Any]:
    """What the manifest says of a kind whose days are gone: nothing when most of them are there."""
    here = {(r["meter"], r["date"]) for r in rows}
    gone = sum(1 for d in was if d not in here)
    if gone * 2 <= len(was):
        return {}
    log.warning("%d of the %d days of measurements in the last backup are gone", gone, len(was))
    return {"error": True, "lost_days": gone}
