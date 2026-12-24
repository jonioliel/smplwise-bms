"""SENSOR-PICK-FAST-2810: the sensors of the mirror to choose a meter from, for electricity and for water: the likeliest first, and each group in the order a
person counts. Of every sensor only what the order needs is read; the whole row, with its attributes, only of the ones that are looked at."""
from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from heapq import nsmallest
from itertools import islice
from typing import Any

from .natural_name import name_key

# The device's name as the platform shows it: the user's own name when set, else the device's own (same rule as media_store / automation_scope).
DEVICE_NAME_SQL = "COALESCE(NULLIF(d.name_by_user, ''), NULLIF(d.name, ''))"
UNLIKELY = 2  # the last group: whatever is no meter by its unit or its class

_FROM = "FROM ha_entities e LEFT JOIN ha_devices d ON d.device_id = e.device_id AND d.removed_at IS NULL"
_ROW = f"""e.entity_id, e.unique_id, e.name, e.original_name, e.domain, e.device_class, e.unit, e.state, e.attributes_json, e.area_id, e.area_name, e.device_id,
           e.ha_floor_id, e.ha_floor_name, {DEVICE_NAME_SQL} AS device_name"""
_LIVE = "e.removed_at IS NULL AND e.disabled = 0"
_PAGE_MAX = 500  # the largest page that is read by its ids; whoever wants more goes over nearly every sensor, and one read of them all is shorter


def in_order(conn: sqlite3.Connection, likely: str, q: str | None, area_id: str | None, most: int, page: int) -> Iterator[sqlite3.Row]:
    """The first `most` sensors, read as the caller goes on, about `page` at a time. `likely`: SQL that says the group of a sensor, 0 to UNLIKELY."""
    where, args = [_LIVE, "e.domain = 'sensor'"], []
    if q:
        where.append("(e.name LIKE ? OR e.original_name LIKE ? OR e.entity_id LIKE ? OR d.name LIKE ? OR d.name_by_user LIKE ?)")
        args += [f"%{q.strip()}%"] * 5
    if area_id:
        where.append("e.area_id = ?")
        args.append(area_id)
    chosen = f"{_FROM} WHERE {' AND '.join(where)}"
    if page > _PAGE_MAX:
        rows = conn.execute(f"SELECT {_ROW}, {likely} AS likely {chosen}", args).fetchall()
        yield from sorted(rows, key=lambda r: (r["likely"], name_key(r["name"]), r["entity_id"]))[:most]
        return
    # the last group is most of the sensors: without a search it is read only when the likely ones are fewer than what is asked
    reads = [chosen] if args else [f"{chosen} AND ({likely}) {group}" for group in (f"< {UNLIKELY}", f"= {UNLIKELY}")]
    refs = islice(_refs(conn, likely, reads, args, most), most)
    while part := list(islice(refs, page)):
        found = {r["entity_id"]: r for r in conn.execute(f"SELECT {_ROW} {_FROM} WHERE e.entity_id IN ({', '.join('?' * len(part))}) AND {_LIVE}", part).fetchall()}
        yield from (found[ref] for ref in part if ref in found)  # one that was removed between the two reads is not offered


def _refs(conn: sqlite3.Connection, likely: str, reads: list[str], args: list[Any], most: int) -> Iterator[str]:
    """The ids in their order. The order of a whole name is worked out only for the names that begin with a letter that is reached."""
    for chosen in reads:
        begin: dict[tuple[int, str], list[tuple[str, str]]] = {}
        for kind, name, ref in conn.execute(f"SELECT {likely}, e.name, e.entity_id {chosen}", args).fetchall():
            begin.setdefault((kind, _letter(name)), []).append((name, ref))
        for part in sorted(begin):
            yield from (ref for _key, ref in nsmallest(most, [(name_key(name), ref) for name, ref in begin[part]]))


def _letter(name: str) -> str:
    """The letter the words of a name begin with, as `name_key` sees it; nothing for a name that begins with a number, which is before every letter."""
    first = name[:1].casefold()[:1]
    if first.isalpha():
        return first
    key = name_key(name)
    return key[0][2][:1] if key else ""
