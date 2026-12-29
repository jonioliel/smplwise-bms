"""AUTOMATIONS-WRITE-UNKNOWN-2850: what Home Assistant has after a write whose answer was lost.

A save, a delete, an enable or a disable that left the add-on and got no answer (a time-out, a dropped link, a 5xx, an answer that cannot be read)
may have been carried out. The item is read ONCE: what the read proves is finished as usual, anything else stays "not known". Nothing is sent again."""
from __future__ import annotations

import datetime as dt
import sqlite3
from typing import Any

from ..db import unlocked
from ..errors import ApiError
from . import automation_model as model
from . import automation_transport as tr
from . import automations as store

# how long a request that was lost is looked for before the same one is sent again (the janitor gives trash claims back after the same time)
TWIN_WINDOW = dt.timedelta(hours=1)
TWINS_READ = 3


def is_unknown(exc: ApiError) -> bool:
    return (exc.details or {}).get("outcome") == "unknown"


def read_back(conn: sqlite3.Connection, kind: str, item_id: str) -> tuple[str, dict[str, Any] | None]:
    """("there", its config) | ("gone", None) | ("unread", None): only a definite answer of Home Assistant is one of the first two."""
    with unlocked(conn):
        res = store.fetch_config(tr.get_transport(), store.Cand(kind, item_id, item_id, None, None))
    if res["status"] == "ok" and isinstance(res["config"], dict):
        return "there", res["config"]
    return ("gone", None) if res["status"] == "yaml" else ("unread", None)  # "yaml": the editor's file has no such item


def _content(cfg: dict[str, Any]) -> str:
    return model.canonical_json({k: v for k, v in cfg.items() if k != "id"})


def _entity_of(conn: sqlite3.Connection, kind: str, item_id: str) -> str | None:
    return next((c.entity_id for c in store.candidates(conn) if c.kind == kind and c.item_id == item_id), None)


def written(conn: sqlite3.Connection, kind: str, item_id: str, config: dict[str, Any]) -> dict[str, Any] | None:
    """The answer the bridge would have given, when the item is there with exactly this content; None when that is not proven."""
    state, cfg = read_back(conn, kind, item_id)
    if state != "there" or cfg is None or _content(cfg) != _content(config):
        return None
    return {"ok": True, "loaded": True, "entity_id": _entity_of(conn, kind, item_id), "revision_after": model.revision_of(cfg)}


def switched(conn: sqlite3.Connection, kind: str, item_id: str, entity_id: str | None, on: bool) -> bool:
    entity_id = entity_id or _entity_of(conn, kind, item_id)
    if entity_id is None:
        return False
    try:
        with unlocked(conn):
            st = tr.get_transport().state(entity_id)
    except ApiError:
        return False
    return isinstance(st, dict) and st.get("state") == ("on" if on else "off")


def lost_twin(conn: sqlite3.Connection, user_id: str, op: str, op_id: str, kind: str, config: dict[str, Any]) -> tuple[str, str, dict[str, Any]] | None:
    """The same new item, asked for before by the same person and never answered: (its op, its id, the answer) when Home Assistant has it, so a second
    press does not make a second one. When that cannot be read the caller is refused before anything is sent."""
    since = store._iso(store.MIRROR.now() - TWIN_WINDOW)
    rows = conn.execute("SELECT id, item_id FROM automation_ops WHERE principal_user_id = ? AND op = ? AND kind = ? AND status = 'unknown' AND id != ? AND item_id IS NOT NULL "
                        "AND requested_at >= ? ORDER BY requested_at DESC LIMIT ?", (user_id, op, kind, op_id, since, TWINS_READ)).fetchall()
    for r in rows:
        state, cfg = read_back(conn, kind, r["item_id"])
        if state == "unread":
            raise ApiError(503, "ha_unavailable", "תשתית המערכת אינה זמינה כרגע.", retryable=True, details={"outcome": "not_sent"})
        if cfg is not None and _content(cfg) == _content(config):
            return r["id"], r["item_id"], {"ok": True, "loaded": True, "entity_id": _entity_of(conn, kind, r["item_id"]), "revision_after": model.revision_of(cfg)}
    return None
