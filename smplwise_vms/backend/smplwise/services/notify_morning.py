"""ALERTS-MORNING-2820 (owner 25.12): one message after the quiet hours, with what they held back and is still open.

Quiet hours (services/notify_settings) hold everything that is not critical, and what they held is never sent later (CR-018 section 8.1). A minute after they
end every person whose phone or mail stayed silent gets ONE notification, `notify.morning`: how many of those are still open, and of which kinds. It goes only on
the channels that were silent for that person. Not in it: what ended, what somebody acknowledged, what the person snoozed or may not see any more, and what
reached the person later in another way.

Stateless: the night is computed from the settings and the held rows are in the delivery log, so a restart in the morning changes nothing. A morning that
the system missed by more than LATE_H hours is not made up."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections import Counter
from typing import Any

from . import notify
from . import notify_settings as nsettings
from .notify_policy import BY_KEY, I18N_PARAM, base_key, get_policy
from .notify_policy_text import LABELS
from .notify_visibility import Reach, principal_of
from .timeutil import iso_utc

SOURCE = "notify.morning"
WAIT_S = 60  # a dispatch of the last second is in the log by then
LATE_H = 6
KINDS = 3    # so many kinds are named
_done: dict[str, str] = {}  # the end of the last night this process went over


def reset() -> None:
    _done.clear()


def channels(n: dict[str, Any]) -> dict[str, bool]:
    """The channels of a morning message: those the night kept silent for this person, whatever the source's own switches are."""
    return {c: True for c in (n.get("origin") or {}).get("channels") or []}


def last_night(quiet: dict[str, Any], now: dt.datetime, tz: str) -> tuple[dt.datetime, dt.datetime] | None:
    """(from, to) of the quiet hours that ended last; None while they run or when none ended in the last LATE_H hours."""
    if not quiet.get("enabled") or nsettings.in_quiet_hours(quiet, now, tz):
        return None
    end = nsettings.morning_after(quiet, now - dt.timedelta(hours=LATE_H), tz)
    if end + dt.timedelta(seconds=WAIT_S) > now or not nsettings.in_quiet_hours(quiet, end - dt.timedelta(minutes=1), tz):
        return None
    return end - dt.timedelta(hours=24), end


def _kinds(sources: list[str], lang: str) -> str:
    n: Counter[str] = Counter()
    for s in sources:
        src = BY_KEY.get(s) or BY_KEY.get(base_key(s))
        he = src.label if src else s
        n[he if lang == "he" else LABELS.get(base_key(s), (he, he))[1]] += 1
    out = ", ".join(f"{k} ({v})" if v > 1 else k for k, v in n.most_common(KINDS))
    return out + (" ועוד" if lang == "he" else " and more") if len(n) > KINDS else out


def tick(conn: sqlite3.Connection, now: dt.datetime) -> int:
    """Beside the monitor pass. Returns how many people were told."""
    from .settings_store import setting_value

    night = last_night(nsettings.load(conn)["quiet"], now, setting_value(conn, "time.zone"))
    if night is None or _done.get("end") == iso_utc(night[1]) or not (get_policy(conn, SOURCE) or {}).get("enabled"):
        return 0
    a, b = iso_utc(night[0]), iso_utc(night[1])
    rows = conn.execute("""SELECT d.user_id AS uid, d.channel AS channel, n.* FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id
                           WHERE d.created_at >= ? AND d.created_at <= ? AND d.status = 'skipped' AND d.reason = 'quiet_hours' AND d.user_id IS NOT NULL AND n.state = 'open' AND n.source != ?
                             AND NOT EXISTS (SELECT 1 FROM notification_deliveries s WHERE s.notification_id = n.id AND s.user_id = d.user_id AND s.status = 'sent' AND s.created_at > d.created_at)
                             AND NOT EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id = n.id AND r.user_id = d.user_id AND r.snoozed_until > ?)
                           ORDER BY n.created_at""", (a, iso_utc(night[1] + dt.timedelta(seconds=WAIT_S)), SOURCE, iso_utc(now))).fetchall()
    people: dict[str, dict[str, Any]] = {}
    for r in rows:
        p = people.setdefault(r["uid"], {"notes": {}, "channels": set()})
        p["notes"][r["id"]] = r
        p["channels"].add(r["channel"])
    told = 0
    for uid, p in people.items():
        key = f"{SOURCE}:{uid}"
        if conn.execute("SELECT 1 FROM notifications WHERE dedupe_key = ? AND created_at >= ? LIMIT 1", (key, b)).fetchone() is not None:
            continue  # told by the process before a restart
        who = principal_of(conn, uid)
        reach = Reach(conn, who) if who is not None else None
        notes = [r for r in p["notes"].values() if reach is not None and reach.can_see(dict(r))]
        if not notes:
            continue
        sources = [r["source"] for r in notes]
        notify.emit_full(conn, notify.Signal(SOURCE, "scenario", None, dedupe_key=key, link="#/", severity=max((r["severity"] for r in notes), key=lambda s: notify.SEVERITY_RANK[s]),
                                             params={"number": len(notes), "kinds": _kinds(sources, "he"), I18N_PARAM: {"en": {"kinds": _kinds(sources, "en")}}},
                                             origin={"to": [uid], "channels": sorted(p["channels"])}))
        told += 1
    _done["end"] = b
    return told
