"""SEND-ONCE-2820: a send whose answer was lost and that was pressed again leaves once.

The one store for it is the tickets module's `ticket_requests` (migration 0079: scope + `client_request_id`, kept
retention.REQUESTS_KEEP_H hours, pruned with the module on or off): it is written in the send's own transaction, so it survives a
restart and never exists without the send. The connection already holds the write lock when the row is looked up, so two presses at
once cannot both find nothing. (services/recent_requests.py is the in-memory one, for calls that write no row of their own.)

    seen = sent_once.earlier(conn, principal.user_id, body.client_request_id, "ticket.vendor_message", {"ticket": tid, "text": msg})
    if seen is not None:
        return answer_of(seen)          # built from the stored ids, with what the caller may see now
    ... send ...
    sent_once.keep(conn, principal.user_id, body.client_request_id, "ticket.vendor_message", {...the same...}, {"event_id": eid})

`content` is everything the id stands for; only its digest is stored. `ids` never carries the words of the message."""
from __future__ import annotations

import json
import sqlite3
from typing import Any, Mapping

from pydantic import Field

from ..errors import ApiError
from .tickets import store, store_links

REQUEST_ID = r"^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$"  # tickets.model.CLIENT_REQUEST_RE


def request_id_field() -> Any:
    """The optional `client_request_id` of a body: a caller that sends none works as before (every call sends)."""
    return Field(default=None, min_length=8, max_length=64, pattern=REQUEST_ID)


def _scope(user_id: str) -> str:
    return f"user:{user_id}"


def earlier(conn: sqlite3.Connection, user_id: str, request_id: str | None, action: str, content: Mapping[str, Any]) -> dict[str, Any] | None:
    """What this person's first press with the id left behind (the `ids` given to `keep`), or None when nothing was sent with it.
    409 `request_id_reused` (the id of another action) / `request_body_changed` (the same action, other content; details: the ids)."""
    if not request_id:
        return None
    row = store.request_get(conn, _scope(user_id), request_id)
    if row is None:
        return None
    ids: dict[str, Any] = json.loads(row["response_json"])
    match = store_links.request_match(row["route"], store_links.route_key(action, dict(content)))
    if match == "route":
        raise ApiError(409, "request_id_reused", "מזהה הבקשה כבר שימש לפעולה אחרת.")
    if match == "body":
        raise ApiError(409, "request_body_changed", "התוכן השתנה אחרי השליחה הקודמת.", details=ids)
    return ids


def keep(conn: sqlite3.Connection, user_id: str, request_id: str | None, action: str, content: Mapping[str, Any], ids: Mapping[str, Any]) -> None:
    """In the send's own transaction, after it was written."""
    if request_id:
        store.request_put(conn, _scope(user_id), request_id, store_links.route_key(action, dict(content)), 200, dict(ids))
