"""SHADES-HOME-2590: the shades of the home interface (owner-approved mockup 2026-12-08, "תריסים בממשק הבית").

What lives here:

* `shade_info`: what a shade row of GET /home/overview adds for the home interface's shade card - the drawing it gets (`kind`), whether
  it can be set to a position (`has_position`) and whether its slats tilt (`has_tilt`). Both are read from what the cover itself
  reports: its current position / tilt attributes or the matching `supported_features` bits (Home Assistant
  `CoverEntityFeature.SET_POSITION` / `SET_TILT_POSITION`). A cover that reports neither is open / stop / close only (no slider).
* The favourite positions of each shade (owner decision 7: the percent is stored, a name may be added when editing; up to 4 per shade).
  They belong to the shade, not to one person: the household shares "בוקר" / "אוורור" of the living-room shade. Stored as one
  installation settings row (`home.shade_positions`, a JSON object entity id -> list), the convention of the other shared home settings
  (home.room_wallpapers): no table, no migration. Who may change them is decided by the router (the caller must be able to move the
  shade in their own home interface - the overview's own `can_control`); every change is audited there.

Nothing here talks to Home Assistant or moves anything: a position is still sent through POST /ha/entities/{id}/actions
(cover.set_cover_position / cover.set_cover_tilt_position, the "attention" risk class: the person confirms, the route audits).
"""
from __future__ import annotations

import json
import re
import sqlite3
from typing import Any

from ..db import get_setting, set_setting
from ..errors import ApiError

POSITIONS_KEY = "home.shade_positions"
MAX_FAVS = 4  # owner decision 7: up to 4 favourite positions per shade
MAX_NAME = 24
MAX_SHADES = 1000
COVER_RE = re.compile(r"^cover\.[a-z0-9_]{1,200}$")
# HA cover.CoverEntityFeature: OPEN 1, CLOSE 2, SET_POSITION 4, STOP 8, OPEN_TILT 16, CLOSE_TILT 32, STOP_TILT 64, SET_TILT_POSITION 128
SUPPORT_SET_POSITION = 4
SUPPORT_SET_TILT_POSITION = 128
# the drawing per kind (owner decision 8): a window and a gate have their own drawings; a roller shade, a curtain, a blind, an awning and
# a garage door use the shade drawing for now. A cover without a device class named like a gate (the locks' rule, home-api.ts
# GATE_WORDS) is drawn as a gate. Door / garage / gate classed covers are passages and stay out of the shades list (CR-007 slice 4).
GATE_WORDS = re.compile(r"שער|gate", re.IGNORECASE)
_NAME_BAD = re.compile(r"[\x00-\x1f\x7f<>]")


class ShadeError(ApiError):
    pass


def _feats(e: dict[str, Any]) -> int:
    a = e.get("attributes") or {}
    try:
        return int(e.get("supported_features") or a.get("supported_features") or 0)
    except (TypeError, ValueError):
        return 0


def shade_kind(device_class: Any, name: Any) -> str:
    dc = device_class.lower() if isinstance(device_class, str) else ""
    if dc == "window":
        return "window"
    if dc == "gate" or (not dc and isinstance(name, str) and GATE_WORDS.search(name)):
        return "gate"
    return "roller"


def shade_info(e: dict[str, Any], row: dict[str, Any]) -> dict[str, Any]:
    """The home card's extra fields of one cover row (`row` = services/devices.card_row of `e`)."""
    feats = _feats(e)
    has_position = row.get("position") is not None or bool(feats & SUPPORT_SET_POSITION)
    has_tilt = row.get("tilt") is not None or bool(feats & SUPPORT_SET_TILT_POSITION)
    return {"kind": shade_kind(row.get("device_class"), row.get("name")), "has_position": has_position, "has_tilt": has_tilt}


# ---------------------------------------------------------------- favourite positions

def _clean_one(item: Any) -> dict[str, Any]:
    if not isinstance(item, dict) or set(item) - {"v", "n"}:
        raise ShadeError(422, "validation", "המיקום המועדף אינו תקין.")
    v = item.get("v")
    if isinstance(v, bool) or not isinstance(v, int) or not 0 <= v <= 100:
        raise ShadeError(422, "validation", "מיקום מועדף הוא מספר שלם בין 0 ל-100.")
    out: dict[str, Any] = {"v": v}
    n = item.get("n")
    if n is not None:
        if not isinstance(n, str):
            raise ShadeError(422, "validation", "שם המיקום אינו תקין.")
        n = " ".join(n.split())
        if len(n) > MAX_NAME or _NAME_BAD.search(n):
            raise ShadeError(422, "validation", "שם המיקום ארוך מדי או אינו תקין.")
        if n:
            out["n"] = n
    return out


def clean_favourites(items: Any) -> list[dict[str, Any]]:
    """Up to MAX_FAVS positions, each 0-100 once, an optional short name; sorted by position (the slider's ticks read left to right)."""
    if not isinstance(items, list) or len(items) > MAX_FAVS:
        raise ShadeError(422, "validation", "עד 4 מיקומים מועדפים לכל תריס.")
    out = [_clean_one(x) for x in items]
    if len({x["v"] for x in out}) != len(out):
        raise ShadeError(422, "validation", "אותו מיקום נשמר פעמיים.")
    return sorted(out, key=lambda x: x["v"])


def stored(conn: sqlite3.Connection) -> dict[str, list[dict[str, Any]]]:
    """Every shade's favourite positions as stored; a damaged row reads as none (never an error on the overview)."""
    try:
        raw = json.loads(get_setting(conn, POSITIONS_KEY) or "{}")
    except ValueError:
        return {}
    if not isinstance(raw, dict):
        return {}
    out: dict[str, list[dict[str, Any]]] = {}
    for eid, items in raw.items():
        if not isinstance(eid, str) or not COVER_RE.match(eid):
            continue
        try:
            out[eid] = clean_favourites(items)
        except ShadeError:
            continue
    return out


def favourites_of(conn: sqlite3.Connection, entity_id: str) -> list[dict[str, Any]]:
    return stored(conn).get(entity_id, [])


def set_favourites(conn: sqlite3.Connection, entity_id: str, items: Any) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Replace one shade's favourite positions; returns (before, after). An empty list removes the shade's row."""
    if not COVER_RE.match(entity_id):
        raise ShadeError(422, "validation", "התריס אינו תקין.")
    clean = clean_favourites(items)
    allf = stored(conn)
    before = allf.get(entity_id, [])
    if clean:
        allf[entity_id] = clean
    else:
        allf.pop(entity_id, None)
    if len(allf) > MAX_SHADES:
        raise ShadeError(422, "validation", "יותר מדי תריסים עם מיקומים מועדפים.")
    set_setting(conn, POSITIONS_KEY, json.dumps(allf, ensure_ascii=False, sort_keys=True))
    return before, clean
