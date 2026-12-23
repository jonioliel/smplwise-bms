"""CAMERA-DENY-REST-2790: one message about several cameras, as a person reads it to whom some of them are closed.

A row that is about several cameras keeps their ids in `origin.cameras` (services/recording_proof.py: one row of a recorder about the
cameras that keep fewer days than required, or that share a gap). Such a person reads the same row about the cameras left open to him, and
that there is one more: "..., and one more camera that is not open to you". A row whose cameras are all closed to him is not his at all.

    left(n, closed)          is anything of the row left to him?
    shown(conn, n, closed)   the decoded row (notify._row_note) as he reads it; the very same object when nothing of it is closed

Both are pure readers: nothing stored is rewritten, and the texts stay system notes, so every reader gets them in his own language. Every
place that shows a row to a person asks them - the notification centre and the pushes through notify_visibility.Reach, the hand-over
report through its own list of closed cameras."""
from __future__ import annotations

import sqlite3
from typing import Any

from .. import sysnote
from . import notify_policy

SLOT = "detail"  # the param of the source's template that says what is wrong with the cameras
COUNTED = frozenset({"note.recproof.rec_gap", "note.recproof.rec_gaps", "note.recproof.rec_nothing"})  # they count the cameras and name none
LOWEST = frozenset({"note.recproof.rec_below", "note.recproof.rec_below_one"})  # they name the lowest one


def cameras_of(n: dict[str, Any]) -> frozenset[str]:
    """The cameras the decoded row is about, when it is about several of them."""
    cams = n["origin"].get("cameras") if isinstance(n.get("origin"), dict) else None
    return frozenset(str(c) for c in cams) if isinstance(cams, list) else frozenset()


def left(n: dict[str, Any], closed: frozenset[str]) -> bool:
    cams = cameras_of(n)
    return not cams or not cams <= closed


def shown(conn: sqlite3.Connection, n: dict[str, Any], closed: frozenset[str]) -> dict[str, Any]:
    cams = cameras_of(n)
    hidden = cams & closed
    if not hidden:
        return n
    from .notify import _note_params

    opened = sorted(cams - hidden)
    said = _about(conn, n, opened)
    more = sysnote.note("cameras.more_one", text=said) if len(hidden) == 1 else sysnote.note("cameras.more", text=said, n=len(hidden))
    params = _note_params({**n["params"], SLOT: more})
    title, body = notify_policy.render(n["source"], params)
    return {**n, "title": title, "body": body, "params": params, "origin": {**n["origin"], "cameras": opened}}


def _about(conn: sqlite3.Connection, n: dict[str, Any], opened: list[str]) -> Any:
    """What the row says about the `opened` cameras alone; their names when its own words cannot be told again without the others."""
    from .recording_proof import lowest_note, names_of

    over = n["params"].get(notify_policy.I18N_PARAM)
    keys = over.get("keys") if isinstance(over, dict) else None
    packed = keys.get(SLOT) if isinstance(keys, dict) else None
    key = packed.get("k") if isinstance(packed, dict) else None
    if key in COUNTED:
        try:
            return sysnote.unpack({"k": key, "p": {**(packed.get("p") or {}), "n": len(opened)}})
        except (KeyError, TypeError):
            pass
    if key in LOWEST:
        note = lowest_note(conn, opened, str(n["origin"].get("day") or "9999"))
        if note is not None:
            return note
    return ", ".join(names_of(conn, opened))
