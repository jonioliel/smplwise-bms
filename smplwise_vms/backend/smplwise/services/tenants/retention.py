"""TENANTS-PRIVACY-2690: the retention pass of Tenant Relations (docs/changes/CR-TENANTS-2690.md section 5.8, docs/security/
TENANTS_RESIDENT_GATE.md section 11). Hourly from the installation's janitor (services/janitors.py, step "tenants retention"); one
write transaction per pass; it runs whether the module is on or off (switching the module off never stops data from expiring).

`RULES` names a rule for EVERY table of the module - a repository test fails on a table without one (a new table of a later row
decides here how long its rows live before it merges). The clocks, with the management's values from the module's settings
(`retention.*`, inside the floors the system administrator sets):

* messages: `retention.messages_months` after the message was sent (or written, for a draft) - the message with its recipients;
* inquiries: `retention.inquiries_months` after the inquiry was closed - with its conversation and its photos (files included); an
  open inquiry's clock has not started;
* payments: `retention.payments_months` after a demand was closed - with its apartments' rows and the residents' reports; an open
  demand's rows stay while it is open;
* the activity log: `retention.activity_months` (`retention.activity_sensitive_months` for reveals and exports) - inside the log's
  one delete window (activity.retention_pass; the only caller);
* app-link sends: `retention.link_sends_months`; privacy requests: `retention.activity_months` after they were handled; a ready copy
  closes when its download window ends;
* a resident who left (the card removed, or `lives_until` passed): purged after `retention.former_resident_days` - every personal
  column cleared, the phones of the number forgotten; the building's rows that point at the card stay and read "former resident"
  (services/tenants/privacy.purge_card);
* the gate's own tables: pairing attempts a day, ended phones 30 days, replayed answers a day (gate_devices.retention); rows that
  follow a deleted phone go with it; deleted message templates after 30 days; the daily counts of refused photos after 90 days.

Rows are compared by their stored UTC instants ("YYYY-MM-DDTHH:MM:SSZ"), so the pass deletes exactly what is due at `now`. Each pass
leaves one content-free audit row with the counts (only when something went)."""
from __future__ import annotations

import calendar
import datetime as dt
import logging
import sqlite3
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ...audit import audit
from ...test_reset import register_reset
from ..janitors import Every
from . import activity, gate_devices
from . import settings_doc as sd
from .gate_inquiry_store import delete_inquiry

log = logging.getLogger("smplwise.tenants.retention")
UTC = dt.timezone.utc

RULE_KINDS: tuple[str, ...] = ("clock", "with_parent", "purge", "gate", "kept", "window")


@dataclass(frozen=True)
class Rule:
    kind: str
    why: str


RULES: dict[str, Rule] = {
    "tenant_units": Rule("kept", "the building's apartments: no personal data, they live with the building"),
    "tenant_cards": Rule("purge", "a resident who left is purged after retention.former_resident_days (card removed or lives_until passed)"),
    "tenant_activity": Rule("clock", "retention.activity_months; reveals and exports retention.activity_sensitive_months"),
    "tenant_activity_retention": Rule("window", "the activity log's delete window: opened and closed inside one pass, never kept"),
    "tenant_building_links": Rule("kept", "the building link's keyed hash and generation: no personal data"),
    "tenant_pair_attempts": Rule("gate", "pairing attempts are kept 24 hours (gate_devices.retention)"),
    "tenant_devices": Rule("gate", "ended phones 30 days (gate_devices.retention); a purged resident's phones at the purge"),
    "tenant_device_tokens": Rule("with_parent", "go with their phone (rows of a phone that no longer exists are deleted)"),
    "tenant_gate_requests": Rule("gate", "replayed answers are kept 24 hours (gate_devices.retention)"),
    "tenant_app_seen": Rule("with_parent", "go with their phone (rows of a phone that no longer exists are deleted)"),
    "tenant_messages": Rule("clock", "retention.messages_months after it was sent (written, for a draft)"),
    "tenant_message_recipients": Rule("with_parent", "go with their message"),
    "tenant_message_templates": Rule("clock", "a deleted template is kept 30 days"),
    "tenant_inquiries": Rule("clock", "retention.inquiries_months after it was closed (an open inquiry is kept)"),
    "tenant_inquiry_messages": Rule("with_parent", "go with their inquiry"),
    "tenant_inquiry_files": Rule("with_parent", "go with their inquiry, the stored file first (unused photos: the inquiries janitor)"),
    "tenant_inquiry_photo_refusals": Rule("clock", "daily counts without a person, kept 90 days"),
    "tenant_inquiry_canned": Rule("kept", "the installation's canned replies: no personal data"),
    "tenant_charges": Rule("clock", "retention.payments_months after the demand was closed (an open demand is kept)"),
    "tenant_charge_units": Rule("with_parent", "go with their demand"),
    "tenant_payment_reports": Rule("with_parent", "go with their demand's row; a purged resident's reports at the purge"),
    "tenant_link_sends": Rule("clock", "retention.link_sends_months after the send"),
    "tenant_privacy_requests": Rule("clock", "retention.activity_months after it was handled; a ready copy closes after its window"),
}

TEMPLATE_KEEP_DAYS = 30
REFUSALS_KEEP_DAYS = 90
EVERY = Every(3600)
register_reset(__name__, ("EVERY",), EVERY.reset)


def iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def months_ago(now: dt.datetime, months: int) -> dt.datetime:
    """The same instant `months` calendar months earlier (the day clamped to the month's last day)."""
    y, m = divmod(now.month - 1 - int(months), 12)
    year, month = now.year + y, m + 1
    return now.replace(year=year, month=month, day=min(now.day, calendar.monthrange(year, month)[1]))


def cutoffs(conn: sqlite3.Connection, now: dt.datetime) -> dict[str, str]:
    """The instant before which each clock's rows are due, from the module's settings."""
    doc = sd.read(conn)

    def v(key: str) -> int:
        return int(sd.effective(conn, key, doc=doc))

    return {
        "messages": iso(months_ago(now, v("retention.messages_months"))),
        "inquiries": iso(months_ago(now, v("retention.inquiries_months"))),
        "payments": iso(months_ago(now, v("retention.payments_months"))),
        "activity": iso(months_ago(now, v("retention.activity_months"))),
        "activity_sensitive": iso(months_ago(now, v("retention.activity_sensitive_months"))),
        "link_sends": iso(months_ago(now, v("retention.link_sends_months"))),
        "former_resident": iso(now - dt.timedelta(days=v("retention.former_resident_days"))),
        "former_resident_date": (now - dt.timedelta(days=v("retention.former_resident_days"))).date().isoformat(),
        "templates": iso(now - dt.timedelta(days=TEMPLATE_KEEP_DAYS)),
        "refusals": (now - dt.timedelta(days=REFUSALS_KEEP_DAYS)).date().isoformat(),
        "now": iso(now),
    }


# ---------------------------------------------------------------- what is due (the management's retention view, and the pass)

_DUE_SQL: dict[str, str] = {
    "messages": "SELECT COUNT(*) FROM tenant_messages WHERE COALESCE(sent_at, created_at) < :messages",
    "inquiries": "SELECT COUNT(*) FROM tenant_inquiries WHERE state = 'closed' AND closed_at < :inquiries",
    "payments": "SELECT COUNT(*) FROM tenant_charges WHERE state = 'closed' AND closed_at < :payments",
    "activity": ("SELECT COUNT(*) FROM tenant_activity WHERE (class = 'sensitive' AND at < :activity_sensitive) "
                 "OR (class != 'sensitive' AND at < :activity)"),
    "link_sends": "SELECT COUNT(*) FROM tenant_link_sends WHERE created_at < :link_sends AND state != 'queued'",
    "former_residents": ("SELECT COUNT(*) FROM tenant_cards WHERE purged_at IS NULL AND ((removed_at IS NOT NULL AND removed_at < :former_resident) "
                         "OR (removed_at IS NULL AND lives_until IS NOT NULL AND lives_until < :former_resident_date))"),
}


def due(conn: sqlite3.Connection, now: dt.datetime | None = None) -> dict[str, int]:
    c = cutoffs(conn, now or dt.datetime.now(UTC))
    return {k: int(conn.execute(sql, c).fetchone()[0]) for k, sql in _DUE_SQL.items()}


# ---------------------------------------------------------------- the pass

def _delete_messages(conn: sqlite3.Connection, c: dict[str, str]) -> int:
    ids = [r[0] for r in conn.execute("SELECT id FROM tenant_messages WHERE COALESCE(sent_at, created_at) < ?", (c["messages"],))]
    for mid in ids:
        conn.execute("DELETE FROM tenant_message_recipients WHERE message_id = ?", (mid,))
        conn.execute("DELETE FROM tenant_messages WHERE id = ?", (mid,))
    return len(ids)


def _delete_inquiries(conn: sqlite3.Connection, data_dir: Path, c: dict[str, str]) -> tuple[int, int]:
    """Closed inquiries past the clock, with their files. An inquiry whose file could not be removed stays for the next pass."""
    done = failed = 0
    for (qid,) in conn.execute("SELECT id FROM tenant_inquiries WHERE state = 'closed' AND closed_at < ?", (c["inquiries"],)).fetchall():
        r = delete_inquiry(conn, data_dir, qid)
        if r.ok and r.found:
            done += 1
        elif not r.ok:
            failed += 1
    return done, failed


def _delete_charges(conn: sqlite3.Connection, c: dict[str, str]) -> int:
    ids = [r[0] for r in conn.execute("SELECT id FROM tenant_charges WHERE state = 'closed' AND closed_at < ?", (c["payments"],))]
    for cid in ids:
        conn.execute("DELETE FROM tenant_payment_reports WHERE charge_unit_id IN (SELECT id FROM tenant_charge_units WHERE charge_id = ?)", (cid,))
        conn.execute("DELETE FROM tenant_charge_units WHERE charge_id = ?", (cid,))
        conn.execute("DELETE FROM tenant_charges WHERE id = ?", (cid,))
    return len(ids)


def _delete_activity(conn: sqlite3.Connection, c: dict[str, str]) -> int:
    with activity.retention_pass(conn):
        n = conn.execute("DELETE FROM tenant_activity WHERE class = 'sensitive' AND at < ?", (c["activity_sensitive"],)).rowcount
        n += conn.execute("DELETE FROM tenant_activity WHERE class != 'sensitive' AND at < ?", (c["activity"],)).rowcount
    return int(n or 0)


def _purge_former_residents(conn: sqlite3.Connection, c: dict[str, str]) -> int:
    from . import privacy, store

    n = 0
    # `lives_until` passed by the period: the card is removed first (its phones end with it), then purged
    for r in conn.execute("SELECT id, revision FROM tenant_cards WHERE removed_at IS NULL AND lives_until IS NOT NULL AND lives_until < ?",
                          (c["former_resident_date"],)).fetchall():
        store.remove_card(conn, r["id"], int(r["revision"]), actor=activity.Actor("system", "retention"))
        n += privacy.purge_card(conn, r["id"], why="left")
    for (cid,) in conn.execute("SELECT id FROM tenant_cards WHERE purged_at IS NULL AND removed_at IS NOT NULL AND removed_at < ?",
                               (c["former_resident"],)).fetchall():
        n += privacy.purge_card(conn, cid, why="left")
    return n


def run(conn: sqlite3.Connection, data_dir: Path | str, now: dt.datetime | None = None) -> dict[str, int]:
    """One pass at `now` on the caller's write transaction; returns the counts (table -> rows, `purged` = residents purged)."""
    now = now or dt.datetime.now(UTC)
    c = cutoffs(conn, now)
    out: dict[str, int] = {}
    out["purged"] = _purge_former_residents(conn, c)
    out["tenant_messages"] = _delete_messages(conn, c)
    out["tenant_inquiries"], out["inquiries_kept_files"] = _delete_inquiries(conn, Path(data_dir), c)
    out["tenant_charges"] = _delete_charges(conn, c)
    out["tenant_activity"] = _delete_activity(conn, c)
    from . import link_send

    link_send.settle_stale(conn)
    out["tenant_link_sends"] = int(conn.execute("DELETE FROM tenant_link_sends WHERE created_at < ? AND state != 'queued'",
                                                (c["link_sends"],)).rowcount or 0)
    out["tenant_privacy_requests"] = int(conn.execute(
        "DELETE FROM tenant_privacy_requests WHERE state IN ('done', 'declined', 'withdrawn') AND handled_at < ?", (c["activity"],)).rowcount or 0)
    out["privacy_closed"] = int(conn.execute(
        "UPDATE tenant_privacy_requests SET state = 'done', revision = revision + 1 WHERE state = 'ready' AND ready_until <= ?", (c["now"],)).rowcount or 0)
    gate = gate_devices.retention(conn, now.timestamp())
    out["tenant_pair_attempts"], out["tenant_devices"], out["tenant_gate_requests"] = gate["attempts"], gate["devices"], gate["requests"]
    out["tenant_device_tokens"] = int(conn.execute(
        "DELETE FROM tenant_device_tokens WHERE device_id NOT IN (SELECT id FROM tenant_devices)").rowcount or 0)
    out["tenant_app_seen"] = int(conn.execute("DELETE FROM tenant_app_seen WHERE device_id NOT IN (SELECT id FROM tenant_devices)").rowcount or 0)
    out["tenant_message_templates"] = int(conn.execute(
        "DELETE FROM tenant_message_templates WHERE deleted_at IS NOT NULL AND deleted_at < ?", (c["templates"],)).rowcount or 0)
    out["tenant_inquiry_photo_refusals"] = int(conn.execute("DELETE FROM tenant_inquiry_photo_refusals WHERE day < ?", (c["refusals"],)).rowcount or 0)
    gone = {k: v for k, v in out.items() if v}
    if gone:
        audit(conn, actor=None, action="tenants.retention.pass", decision="allowed", resource_type="tenant_building", resource_id="*",
              details={"counts": gone})
    return out


def janitor(db: Any, data_dir: Path) -> dict[str, int] | None:
    """main.janitor_tick (services/janitors.py): one pass an hour. The module's tables may be missing on a database before its
    migrations - then there is nothing to keep or delete. Also keeps the WhatsApp reply subscription in step with the module (the opt-out
    word, services/tenants/privacy.py)."""
    from . import privacy

    privacy.follow_subscription(db)
    if not EVERY.due():
        return None
    with db.connection(label="tenants.retention") as conn:
        out = run(conn, data_dir, dt.datetime.now(UTC))
    if out.get("inquiries_kept_files"):
        log.warning("tenants retention: %d inquiry(ies) kept, a photo file could not be removed", out["inquiries_kept_files"])
    return out
