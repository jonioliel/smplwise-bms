"""Ending a product user's access, in one place: the users routes (disable, delete) and the end of a support window
(SUPPORT-WINDOW-2670) end the same things. Moved here unchanged from routers/local_identity.py."""
from __future__ import annotations

import sqlite3

from . import local_identity as li
from . import local_reset as lr
from . import presence, revocation


def end_access(conn: sqlite3.Connection, user_id: str, reason: str) -> dict[str, int]:
    ended = li.revoke_user_sessions(conn, user_id, reason)
    links = li.invalidate_links(conn, user_id)
    li.drop_pending_of(user_id)
    lr.kill_codes(conn, user_id)  # a live self-service code ends too (the confirm would refuse it anyway; a trigger deletes it as well)
    tokens = presence.revoke_tokens(conn, user_id)
    presence.end_on_sign_out(conn, user_id, reason, everywhere=True)  # XSECFIX-297 (review M2): the push registrations end too
    revocation.mark([user_id])
    from .tickets import out_documents  # TEMPLINK-2320 (owner 4A): the report links minted for him die at once

    out_documents.revoke_for_inactive_users_safe(conn)
    return {"sessions_ended": ended, "links_invalidated": links, "device_tokens_revoked": tokens}
