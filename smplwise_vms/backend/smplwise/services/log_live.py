"""LIVE-LOGS-2610 (owner plan 2026-12-07, item 9, wave C / 2.61): the live log screen - the add-on's recent log lines inside the
product, for a system administrator only.

The lines are the same in-memory ring the redacted export reads (services/log_export.py, T033): nothing is written to disk, a restart
empties it. Everything shown goes through the export's own `redact()` - tokens, passwords, credentials inside URLs, cookies, IP and MAC
addresses, serial numbers, e-mail addresses, phone numbers and embedded frames never leave raw - and the SEARCH runs on the redacted
text, so a search can never be used to confirm a secret that the screen hides.

What one answer holds (`GET /health/logs/live`, routers/health.py):
- `records`: the newest lines first, filtered by the lowest level shown, one component (logger name, or a prefix of it) and a search
  text; at most `limit` (1..MAX_LIMIT). `after` (the `seq` of the newest line the screen already has) returns only the newer ones -
  the screen's "live" polling; `seq` numbers the ring's lines for the life of the process.
- `components`: per component (the logger name without the `smplwise.` prefix), how many errors and warnings the ring holds now -
  over the whole ring, whatever the filter, so the counts never depend on what is being looked at.
- `ring`: its capacity, how many lines it holds and how many were pushed out since the start.

Saved searches are a preference of the administrator (`logs.searches`, services/user_prefs.py); this module only reads the ring.
Redacted texts are kept per line (`_CACHE`), so a poll every few seconds redacts only the new lines. The cache is pruned by SEQUENCE -
the lines the ring no longer holds (below its first held number) go - never by insertion order: the view walks newest first, so an
insertion-order eviction dropped exactly the next line the walk needed and one new line re-redacted the whole ring (review finding 5)."""
from __future__ import annotations

import logging
import threading
import time
from typing import Any

from ..test_reset import register_reset
from . import log_export as lx

MAX_LIMIT = 200
DEFAULT_LIMIT = 100
MAX_QUERY = 200
MAX_COMPONENT = 120
MAX_COMPONENTS = 40
PREFIX = "smplwise."

AUDIT_EVERY_S = 300.0  # a user reading the log writes a `health.logs.view` row at least this often, whatever `after` is

_LOCK = threading.Lock()
# user id -> (when his last `health.logs.view` row was written, the ring's newest line number at that read)
_AUDITED: dict[str, tuple[float, int]] = {}
_CACHE: dict[tuple[int, float], tuple[str, str]] = {}  # (seq, created) -> (component, message), redacted


def component_of(logger_name: str) -> str:
    """The component a line belongs to: its logger name without the product's own prefix ("smplwise.services.ha_sync" ->
    "services.ha_sync"; "smplwise" -> "smplwise"; a library's logger as it is)."""
    return logger_name[len(PREFIX):] if logger_name.startswith(PREFIX) and len(logger_name) > len(PREFIX) else logger_name


def _redacted(key: tuple[int, float], name: str, text: str) -> tuple[str, str]:
    with _LOCK:
        hit = _CACHE.get(key)
    if hit is not None:
        return hit
    out = (lx.redact(component_of(name)), lx.redact(text))
    with _LOCK:
        _CACHE[key] = out
    return out


def _prune(first: int, last: int, capacity: int) -> None:
    """Drop what the ring no longer holds: keys below its first held number (or above its newest, a cleared ring's leftovers). A cache
    still over twice the capacity after that (lines of another ring - tests) is emptied; one view refills at most `capacity` keys."""
    with _LOCK:
        for k in [k for k in _CACHE if k[0] < first or k[0] > last]:
            del _CACHE[k]
        if len(_CACHE) > 2 * max(capacity, 1):
            _CACHE.clear()


def view(*, min_level: str = "INFO", query: str | None = None, component: str | None = None, after: int | None = None,
         limit: int = DEFAULT_LIMIT, ring: lx.LogRing | None = None) -> dict[str, Any]:
    ring = ring or lx.RING
    first, lines = ring.snapshot_seq()
    _prune(first, first + len(lines) - 1, ring.capacity)
    floor = lx.LEVELS[min_level]
    needle = (query or "").strip().casefold() or None
    comp = (component or "").strip() or None
    limit = max(1, min(int(limit), MAX_LIMIT))
    per: dict[str, list[int]] = {}
    matched = 0
    records: list[dict[str, Any]] = []
    for i in range(len(lines) - 1, -1, -1):  # newest first
        seq = first + i
        created, levelno, name, cid, text = lines[i]
        if levelno >= logging.WARNING:
            # the counts are over the whole ring, on the redacted component name (a component name can carry an address)
            shown_name = _redacted((seq, created), name, text)[0]
            row = per.setdefault(shown_name, [0, 0])
            row[0 if levelno >= logging.ERROR else 1] += 1
        if after is not None and seq <= after:
            continue
        if levelno < floor:
            continue
        shown_name, shown_text = _redacted((seq, created), name, text)
        if comp is not None and not (shown_name == comp or shown_name.startswith(comp + ".")):
            continue
        if needle is not None and needle not in shown_text.casefold() and needle not in shown_name.casefold():
            continue
        matched += 1
        if len(records) < limit:
            records.append({"seq": seq, "at": lx._iso(created), "level": logging.getLevelName(levelno), "component": shown_name,
                            "correlation_id": cid, "message": shown_text})
    components = sorted(({"component": k, "errors": v[0], "warnings": v[1]} for k, v in per.items()),
                        key=lambda r: (-r["errors"], -r["warnings"], r["component"]))[:MAX_COMPONENTS]
    return {
        "records": records,
        "matched": matched,
        "last_seq": first + len(lines) - 1 if lines else (after or 0),
        "components": components,
        "totals": {"errors": sum(v[0] for v in per.values()), "warnings": sum(v[1] for v in per.values())},
        "ring": {"capacity": ring.capacity, "held": len(lines), "dropped_since_start": ring.dropped},
        "filters": {"min_level": min_level, "component": comp, "query": query or None, "after": after, "limit": limit},
    }


def _clock() -> float:
    return time.monotonic()


def audit_due(user_id: str, *, after: int | None, first: int, doc: dict[str, Any], now: float | None = None) -> bool:
    """Does this read write a `health.logs.view` row? (LIVE-LOGS-2610 review fixes, finding 4 and the coordinator's decision of
    09.12.) Yes for a full read - `after` absent or below the ring's first held line `first` -, when the user has no row in the last
    AUDIT_EVERY_S seconds (whatever `after` is), and when the read returns a line that is not newer than the user's last audited read
    (`after` set low to re-read the ring - `after` = the first held line included). The screen's own poll returns only newer lines
    and writes no row inside the interval. When it answers yes the read is remembered as the user's last audited one."""
    now = _clock() if now is None else now
    with _LOCK:
        last = _AUDITED.get(user_id)
        due = (after is None or after < first or last is None or now - last[0] >= AUDIT_EVERY_S
               or any(r["seq"] <= last[1] for r in doc["records"]))
        if due:
            _AUDITED[user_id] = (now, int(doc["last_seq"]))
    return due


def _reset() -> None:
    with _LOCK:
        _CACHE.clear()
        _AUDITED.clear()


register_reset(__name__, ("_CACHE", "_AUDITED"), _reset)
