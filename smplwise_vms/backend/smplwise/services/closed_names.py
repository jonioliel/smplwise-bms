"""CAMERA-DENY-REPORTS-2780: what a stored text or document may not say to a person - the ids and the names of the cameras and the recorders
closed to him (services/page_sources.Sources). A list of stored rows (the action log, the open issues of the hand-over report) keeps its
rows and leaves these out of them.

    closed = ClosedNames(conn, cameras, recorders)
    closed.is_source(x)   x is the id of a closed camera or recorder, or the name of one of its streams
    closed.said_in(x)     somewhere in the value x (a text, a list, a document) one of them is named
    closed.without(doc)   the document without what is about them

Words: an id counts wherever it stands on its own (`smplwise_nvr-2_ch3_sub` names nvr-2); a name counts inside a longer text too, a name of
one or two characters only as the whole text. The name of an open camera or recorder is its own: it counts neither when a closed one has
the same name nor when a closed one's name is a part of it. A name a camera had before is not known here: a document that carries it beside the camera's
id is left out as a whole, the way `without` reads "about"."""
from __future__ import annotations

import re
import sqlite3
from typing import Any, Iterable

SHORT_NAME = 2
_GONE = object()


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
        for r in conn.execute("SELECT id, recorder_id, channel, alias, name_source FROM cameras").fetchall() if ids else ():
            (names if r["id"] in cams else opened).update(str(n).strip() for n in (r["alias"], r["name_source"]) if n)
            if r["id"] in cams:
                ids.add(f"{r['recorder_id']}_ch{r['channel']}")  # its streams are named by the recorder and the channel
        for r in conn.execute("SELECT id, name FROM recorders").fetchall() if ids else ():
            (names if r["id"] in recs else opened).add(str(r["name"] or "").strip())
        names -= opened | {""}
        self._opened = _alone(o for o in opened if any(n in o for n in names))
        self._exact = frozenset(ids | names)
        self._ids = _alone(ids)
        self._words = _alone(ids | {n for n in names if len(n) > SHORT_NAME})

    def __bool__(self) -> bool:
        return self._ids is not None

    def is_source(self, value: Any) -> bool:
        return self._ids is not None and value is not None and self._ids.search(str(value)) is not None

    def _said(self, text: str) -> bool:
        if self._words is None:
            return False
        rest = self._opened.sub(" ", text) if self._opened is not None and not self.is_source(text) else text
        return text.strip() in self._exact or self._words.search(rest) is not None

    def said_in(self, value: Any) -> bool:
        if isinstance(value, str):
            return self._said(value)
        if isinstance(value, dict):
            return any(self._said(str(k)) or self.said_in(v) for k, v in value.items())
        return isinstance(value, (list, tuple)) and any(self.said_in(v) for v in value)

    def _clean(self, value: Any) -> Any:
        if isinstance(value, str):
            return _GONE if self._said(value) else value
        if isinstance(value, dict):
            if any(isinstance(v, str) and v.strip() in self._exact for v in value.values()):
                return _GONE  # it is ABOUT the closed one: what stands beside its id or name (an older name, a room) goes with it
            kept = ((k, self._clean(v)) for k, v in value.items() if not self._said(str(k)))
            return {k: v for k, v in kept if v is not _GONE}
        if isinstance(value, (list, tuple)):
            return [v for v in map(self._clean, value) if v is not _GONE]
        return value

    def without(self, doc: dict[str, Any]) -> dict[str, Any] | None:
        """The document without every part that names a closed one; None when the document itself is about one."""
        got = self._clean(doc) if self else doc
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
        kept = None if about else self._names.without(details)
        if kept is None:
            kept = {k: details[k] for k in PLAIN_DETAILS if k in details and not self._names.said_in(details[k])}
        return {**r, **{k: None for k in about}, "details": kept}
