"""PASSWORD-CHANGE-2860: a notice about a change that signs the user's devices out still goes to THOSE devices, and to the user's own mail.

The channels look the devices up after the commit, when the change has already ended their registrations. So the caller takes them down
first (`devices_of`) and hands them over with the notice (`notify.Signal.parting`). They travel in the notice's outbox row only: it is
committed with the change, deleted once it was handled, and left out of every backup. The registrations themselves stay ended: such a
device gets this one notice, without an action and without a text it would have to fetch, and nothing after it.

A device or a browser that somebody registered since (the next person on a shared computer, or the user signing in again) is not one
of these any more: the live registration counts, and another person's is never told."""
from __future__ import annotations

import logging
import sqlite3
from typing import Any

log = logging.getLogger(__name__)

_WEB = ("id", "user_id", "endpoint", "p256dh", "auth")
_APP = ("id", "user_id", "name", "push_relay_token", "push_up_endpoint", "push_up_p256dh", "push_up_auth", "push_muted_json")


def devices_of(conn: sqlite3.Connection, user_id: str, *, mail: bool = False) -> dict[str, Any]:
    """Call it BEFORE the devices are signed out, in the same transaction. Never raises: the change stands without its notice. `mail`: the user's own
    address is told too."""
    out: dict[str, Any] = {"user_id": user_id, "mail": mail, "webpush": [], "app": []}
    try:
        out["webpush"] = [dict(r) for r in conn.execute(f"SELECT {', '.join(_WEB)} FROM push_subscriptions WHERE user_id = ? AND kind = 'webpush' ORDER BY created_at", (user_id,))]
        out["app"] = [dict(r) for r in conn.execute(f"SELECT {', '.join(_APP)} FROM mobile_devices WHERE user_id = ? AND revoked_at IS NULL "
                                                    "AND (push_relay_token IS NOT NULL OR push_up_endpoint IS NOT NULL) ORDER BY created_at", (user_id,))]
    except sqlite3.Error:
        log.warning("could not take down the devices of a user who is signed out", exc_info=True)
    return out


def webpush(conn: Any, item: dict[str, Any], user_id: str) -> list[dict[str, Any]]:
    """The browsers of this notice that nobody registered since."""
    return [s for s in _of(item, user_id, "webpush") if conn.execute("SELECT 1 FROM push_subscriptions WHERE endpoint = ?", (s["endpoint"],)).fetchone() is None]


def app(conn: Any, item: dict[str, Any], user_id: str) -> list[dict[str, Any]]:
    """The phones of this notice that nobody registered since."""
    return [{**d, "parting": True} for d in _of(item, user_id, "app") if phone_is_free(conn, d["id"], d["push_relay_token"], d["push_up_endpoint"], user_id)]


def phone_is_free(conn: Any, device_id: str, relay_token: str | None, endpoint: str | None, user_id: str) -> bool:
    """No registration holds this phone's push address by now, and its row is still this user's."""
    if conn.execute("SELECT 1 FROM mobile_devices WHERE revoked_at IS NULL AND (push_relay_token = ? OR push_up_endpoint = ?)", (relay_token, endpoint)).fetchone() is not None:
        return False
    row = conn.execute("SELECT user_id, push_relay_token, push_up_endpoint FROM mobile_devices WHERE id = ?", (device_id,)).fetchone()
    return row is None or (row["user_id"] == user_id and not row["push_relay_token"] and not row["push_up_endpoint"])


def _of(item: dict[str, Any], user_id: str, kind: str) -> list[dict[str, Any]]:
    taken = item.get("parting") or {}
    return list(taken.get(kind) or []) if taken.get("user_id") == user_id else []
