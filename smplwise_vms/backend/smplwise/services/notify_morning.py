"""ALERTS-MORNING-2820 (owner 25.12): one message after the quiet hours, with what they held back and is still open.

Quiet hours (services/notify_settings) hold everything that is not critical, and what they held is never sent later (CR-018 section 8.1). When they are over
every person whose phone stayed silent gets ONE notification, `notify.morning`: how many of those are still open, and of which kinds. It goes only on the
channels that were silent for that person. Not in it: what ended, what somebody acknowledged, what the person snoozed or may not see any more, what
reached the person later in another way, and what an earlier message told. A person who gets alerts by e-mail only is not told: a held e-mail belongs to
an address in the log, not to a person.

The night is not computed: the held rows are in the delivery log, and everything after the person's last message is new. So a restart, another end of the
quiet hours or quiet hours that were switched off in the middle of the night lose nothing and say nothing twice."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections import Counter
from typing import Any

from ..test_reset import register_reset
from . import notify
from . import notify_settings as nsettings
from .notify_policy import BY_KEY, I18N_PARAM, base_key, get_policy
from .notify_policy_text import LABELS
from .notify_visibility import Reach, principal_of
from .timeutil import iso_utc

SOURCE = "notify.morning"
BACK_H = 26  # more than a day: what was held in the last second of the night before
KINDS = 3  # so many kinds are named
_state = {"looked": False}  # since the quiet hours ended, or since this process began


def reset() -> None:
    _state["looked"] = False


def channels(n: dict[str, Any]) -> dict[str, bool]:
    """The channels of a morning message: those the night kept silent for this person, whatever the source's own switches are."""
    return {c: True for c in (n.get("origin") or {}).get("channels") or []}


def _kinds(sources: list[str], lang: str) -> str:
    n: Counter[str] = Counter()
    for s in sources:
        src = BY_KEY.get(s) or BY_KEY.get(base_key(s))
        he = src.label if src else s
        n[he if lang == "he" else LABELS.get(base_key(s), (he, he))[1]] += 1
    out = ", ".join(f"{k} ({v})" if v > 1 else k for k, v in n.most_common(KINDS))
    return out + (" ועוד" if lang == "he" else " and more") if len(n) > KINDS else out


def tick(conn: sqlite3.Connection, now: dt.datetime) -> int:
    """Beside the monitor pass: the first pass that is not in the quiet hours does the work. Returns how many people were told."""
    from .settings_store import setting_value

    if nsettings.in_quiet_hours(nsettings.load(conn)["quiet"], now, setting_value(conn, "time.zone")):
        _state["looked"] = False
        return 0
    if _state["looked"]:
        return 0
    told = _tell(conn, now) if (get_policy(conn, SOURCE) or {}).get("enabled") else 0
    _state["looked"] = True
    return told


def _tell(conn: sqlite3.Connection, now: dt.datetime) -> int:
    rows = conn.execute("""SELECT d.user_id AS uid, d.channel AS channel, d.created_at AS held_at, n.* FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id
                           WHERE d.created_at >= ? AND d.status = 'skipped' AND d.reason = 'quiet_hours' AND d.user_id IS NOT NULL AND n.state = 'open' AND n.source != ?
                             AND NOT EXISTS (SELECT 1 FROM notification_deliveries s WHERE s.notification_id = n.id AND s.user_id = d.user_id AND s.status = 'sent' AND s.created_at > d.created_at)
                             AND NOT EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id = n.id AND r.user_id = d.user_id AND r.snoozed_until > ?)
                           ORDER BY n.created_at""", (iso_utc(now - dt.timedelta(hours=BACK_H)), SOURCE, iso_utc(now))).fetchall()
    before = dict(conn.execute("SELECT dedupe_key, MAX(created_at) FROM notifications WHERE source = ? GROUP BY dedupe_key", (SOURCE,)).fetchall()) if rows else {}
    people: dict[str, dict[str, Any]] = {}
    for r in rows:
        if r["held_at"] <= before.get(f"{SOURCE}:{r['uid']}", ""):
            continue  # an earlier message told of it
        p = people.setdefault(r["uid"], {"notes": {}, "channels": set()})
        p["notes"][r["id"]] = r
        p["channels"].add(r["channel"])
    told = 0
    for uid, p in people.items():
        who = principal_of(conn, uid)
        reach = Reach(conn, who) if who is not None else None
        notes = [r for r in p["notes"].values() if reach is not None and reach.can_see(dict(r))]
        if not notes:
            continue
        sources = [r["source"] for r in notes]
        # never critical, also where quiet hours hold critical ones: it is one ordinary message, without an escalation
        # the source's window is a second: the message of the day before ends without a word, and this one is new
        notify.emit_full(conn, notify.Signal(SOURCE, "scenario", None, dedupe_key=f"{SOURCE}:{uid}", link="#/", severity="alert" if any(r["severity"] != "info" for r in notes) else "info",
                                             params={"number": len(notes), "kinds": _kinds(sources, "he"), I18N_PARAM: {"en": {"kinds": _kinds(sources, "en")}}},
                                             origin={"to": [uid], "channels": sorted(p["channels"])}))
        told += 1
    return told


register_reset(__name__, ("_state",), reset)
