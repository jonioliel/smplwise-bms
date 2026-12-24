"""CAMERA-DENY-REPORTS-2780: what a stored text or document may not say to a person - the ids and the names of the cameras and the recorders
closed to him (services/page_sources.Sources). A list of stored rows (the action log, the open issues of the hand-over report) keeps its
rows and leaves these out of them.

    closed = ClosedNames(conn, cameras, recorders)
    closed.is_source(x)   x is the id of a closed camera or recorder, or the name of one of its streams
    closed.said_in(x)     somewhere in the value x (a text, a list, a document) one of them is named
    closed.without(doc)   the document without what is about them
    closed.places_in(doc) the names in it that a place of the site has too (see below); a text about that document may say them

Words: an id counts wherever it stands on its own (`smplwise_nvr-2_ch3_sub` names nvr-2); a name counts inside a longer text too, a name of
one or two characters only as the whole text. The name of an open camera or recorder is its own: it counts neither when a closed one has
the same name nor when a closed one's name is a part of it.

CAMERA-DENY-REST-2790:
- the names of a camera are all of them: the one it has, the one its recorder gives it (and its key there), and the ones it had before, as
  the action log and the stored copies of its recordings keep them (`_older`);
- a place of the site (an area, a zone, a floor, a building, a site, a door) that has the same name keeps it: as the whole value of a field
  that is not about a camera, the name is the place's. Inside a longer text it cannot be told apart, and the closed one decides."""
from __future__ import annotations

import json
import re
import sqlite3
from typing import Any, Iterable

SHORT_NAME = 2
_GONE = object()
_CAMERA_KEY = re.compile(r"cam(?:era)?s?(?![a-z])|channel|stream", re.IGNORECASE)
_IN_CHUNK = 500


def _older(conn: sqlite3.Connection, cameras: Iterable[str]) -> set[str]:
    """The names these cameras had: what a rename or a registration wrote to the action log, and the name each stored copy was made under."""
    ids, out = sorted(cameras), set()
    for i in range(0, len(ids), _IN_CHUNK):
        chunk = ids[i:i + _IN_CHUNK]
        marks = ",".join("?" * len(chunk))
        for sql in (f"SELECT json_extract(details_json, '$.alias') FROM audit_log WHERE resource_type = 'camera' AND resource_id IN ({marks}) AND details_json LIKE '%\"alias\"%' AND json_valid(details_json)",
                    f"SELECT DISTINCT camera_name FROM export_jobs WHERE camera_id IN ({marks})"):
            out.update(str(r[0]).strip() for r in conn.execute(sql, chunk).fetchall() if isinstance(r[0], str))
    return out


def _places(conn: sqlite3.Connection, names: set[str]) -> frozenset[str]:
    """Those of the `names` that a place of the site has too."""
    if not names:
        return frozenset()
    from . import intercom_sync

    wanted = json.dumps(sorted(names), ensure_ascii=False)
    out = {str(s.get("name") or "").strip() for s in intercom_sync.SYNC.stations()} & names
    for table, where in (("ha_areas", ""), ("ha_floors", ""), ("spatial_zones", "AND deleted_at IS NULL"), ("floors", "AND deleted_at IS NULL"), ("buildings", "AND deleted_at IS NULL"),
                         ("sites", "AND deleted_at IS NULL"), ("ticket_org_locations", ""), ("ha_entities", "AND domain = 'lock'")):
        out.update(r[0] for r in conn.execute(f"SELECT DISTINCT TRIM(name) FROM {table} WHERE TRIM(name) IN (SELECT value FROM json_each(?)) {where}", (wanted,)).fetchall())
    return frozenset(out)


def _alone(words: Iterable[str]) -> re.Pattern[str] | None:
    """Any of the words, not as a part of a longer Latin word or number (a Hebrew name may follow a one-letter prefix)."""
    parts = sorted({w for w in words if w}, key=len, reverse=True)
    return re.compile(r"(?<![0-9A-Za-z-])(?:" + "|".join(re.escape(w) for w in parts) + r")(?![0-9A-Za-z-])") if parts else None


class ClosedNames:
    def __init__(self, conn: sqlite3.Connection, cameras: Iterable[str] = (), recorders: Iterable[str] = ()) -> None:
        cams, recs = set(cameras), set(recorders)
        names: set[str] = set()
        opened: set[str] = set()
        ids = cams | recs
        for r in conn.execute("SELECT id, recorder_id, channel, alias, name_source, source_ref FROM cameras").fetchall() if ids else ():
            key = r["source_ref"] if r["source_ref"] and not str(r["source_ref"]).isdecimal() else None  # a recorder that names its cameras by a key
            (names if r["id"] in cams else opened).update(str(n).strip() for n in (r["alias"], r["name_source"], key) if n)
            if r["id"] in cams:
                ids.add(f"{r['recorder_id']}_ch{r['channel']}")  # its streams are named by the recorder and the channel
        for r in conn.execute("SELECT id, name FROM recorders").fetchall() if ids else ():
            (names if r["id"] in recs else opened).add(str(r["name"] or "").strip())
        names |= _older(conn, cams)
        names -= opened | {""}
        self._places = _places(conn, names)
        self._opened = _alone(o for o in opened if any(n in o for n in names))
        self._exact = frozenset(ids | names)
        self._ids = _alone(ids)
        self._words = _alone(ids | {n for n in names if len(n) > SHORT_NAME})

    def __bool__(self) -> bool:
        return self._ids is not None

    def is_source(self, value: Any) -> bool:
        return self._ids is not None and value is not None and self._ids.search(str(value)) is not None

    def _said(self, text: str, camera: bool = True) -> bool:
        """`camera`: the text stands where a camera is spoken of, so a name it shares with a place is the camera's."""
        if self._words is None or (not camera and text.strip() in self._places):
            return False
        rest = self._opened.sub(" ", text) if self._opened is not None and not self.is_source(text) else text
        return text.strip() in self._exact or self._words.search(rest) is not None

    @staticmethod
    def _of_camera(doc: dict[Any, Any]) -> bool:
        """The document is about a camera: it says so by its kind, or carries a camera's id or name."""
        return any(str(k) in ("camera", "camera_id") or (isinstance(v, str) and v.strip().lower() == "camera") for k, v in doc.items())

    def said_in(self, value: Any, places: Iterable[str] = (), camera: bool = False) -> bool:
        """`places`: names that are a place's here (`places_in` of the document a text was made from), also inside a longer text."""
        if isinstance(value, str):
            for p in places:
                value = value.replace(p, " ")
            return self._said(value, camera)
        if isinstance(value, dict):
            camera = camera or self._of_camera(value)
            return any(self._said(str(k)) or self.said_in(v, places, camera or _CAMERA_KEY.search(str(k)) is not None) for k, v in value.items())
        return isinstance(value, (list, tuple)) and any(self.said_in(v, places, camera) for v in value)

    def places_in(self, doc: dict[str, Any]) -> frozenset[str]:
        if not self or not self._places or self._of_camera(doc):
            return frozenset()
        return self._places & {v.strip() for k, v in doc.items() if isinstance(v, str) and not _CAMERA_KEY.search(str(k))}

    def _clean(self, value: Any, camera: bool = False) -> Any:
        if isinstance(value, str):
            return _GONE if self._said(value, camera) else value
        if isinstance(value, dict):
            camera = camera or self._of_camera(value)
            inside = {k: camera or _CAMERA_KEY.search(str(k)) is not None for k in value}
            if any(isinstance(v, str) and v.strip() in self._exact and self._said(v, inside[k]) for k, v in value.items()):
                return _GONE  # it is ABOUT the closed one: what stands beside its id or name (a room, a number) goes with it
            kept = ((k, self._clean(v, inside[k])) for k, v in value.items() if not self._said(str(k)))
            return {k: v for k, v in kept if v is not _GONE}
        if isinstance(value, (list, tuple)):
            return [v for v in (self._clean(v, camera) for v in value) if v is not _GONE]
        return value

    def without(self, doc: dict[str, Any], camera: bool = False) -> dict[str, Any] | None:
        """The document without every part that names a closed one; None when the document itself is about one. `camera`: it is told of a camera."""
        got = self._clean(doc, camera) if self else doc
        return None if got is _GONE else got


# ---------------------------------------------------------------- the action log

PLAIN_DETAILS = ("channel", "via", "identity")  # where the actor came from: says nothing of what the row is about


class LogReader:
    """The rows of the action log as one person reads them. No row is left out - the log stays whole, with its time, actor, action and
    decision; a row about a closed camera or recorder gives no id and no details of it, and any other row loses the parts that name one."""

    def __init__(self, conn: sqlite3.Connection, principal: Any, permission: str = "audit.read") -> None:
        from .page_sources import Sources

        sources = Sources(conn, principal)
        self._names: ClosedNames | None = None
        self._known: dict[str, frozenset[str]] = {}
        if not sources.narrowed:
            return
        self._names = ClosedNames(conn, sources.closed_cameras(permission), sources.closed_recorders(permission))
        if sources.limited:  # one that was deleted since belongs to nothing that is open to him
            self._known = {k: frozenset(str(r[0]) for r in conn.execute(f"SELECT id FROM {k}s").fetchall()) for k in ("camera", "recorder")}

    def closed(self, kind: str | None, resource_id: str | None) -> bool:
        if self._names is None or not resource_id:
            return False
        return self._names.is_source(resource_id) or (kind in self._known and resource_id not in self._known[kind])

    def row(self, r: dict[str, Any]) -> dict[str, Any]:
        """`r`: an `audit_log` row with its `details` parsed."""
        if self._names is None:
            return r
        about = [k for kind, k in (("resource_type", "resource_id"), ("scope_type", "scope_id")) if self.closed(r[kind], r[k])]
        details = r["details"] if isinstance(r["details"], dict) else {}
        kept = None if about else self._names.without(details, r["resource_type"] == "camera")
        if kept is None:
            kept = {k: details[k] for k in PLAIN_DETAILS if k in details and not self._names.said_in(details[k])}
        return {**r, **{k: None for k in about}, "details": kept}
