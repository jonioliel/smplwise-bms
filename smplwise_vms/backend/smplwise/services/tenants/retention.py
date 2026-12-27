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
* a resident who left: a card whose `lives_until` passed is removed by the pass (its phones end); a removed card is purged
  `retention.former_resident_days` after the removal - every personal column cleared, the phones of the number forgotten, the values
  in its activity rows rewritten to "changed" (`forget_card_values`); the building's rows that point at the card stay and read "former
  resident" (services/tenants/privacy.purge_card). A card of a deleted apartment / floor / building / site counts as removed at the
  deletion (the catalogue deletes them without asking about the residents' cards); a card the log says was erased or purged that
  still holds data (its re-erasure failed during a restore) is erased again, and one it says was removed that is live again is removed
  again (privacy.reconcile - re-review N1; TENANTS-RESTORE-REPLAYS-REMOVAL-2730);
* TENANTS-ERASE-SURVIVES-DEPARTURE-2730: right after the purges, an erasure the resident asked for in the app and nobody handled is
  carried out on the purged card (privacy.erase_owed; one that needs a second person waits for another manager), and the open
  inquiries of purged cards are closed as "resident left" (privacy.close_left_inquiries), so the inquiries' clock applies to them;
* the gate's own tables: pairing attempts a day, ended phones 30 days, replayed answers a day (gate_devices.retention); rows that
  follow a deleted phone go with it; deleted message templates after 30 days; the daily counts of refused photos after 90 days.

Rows are compared by their stored UTC instants ("YYYY-MM-DDTHH:MM:SSZ"), so the pass deletes exactly what is due at `now`; a period
is never shorter than the system administrator's floor, read at the pass too. Each step - and each card of the purge - runs in a
savepoint of its own: one that fails is rolled back alone, counted (`failed`) and logged without a value, and the rest of the pass runs.
Each pass leaves one content-free audit row with the counts (only when something went)."""
from __future__ import annotations

import calendar
import datetime as dt
import json
import logging
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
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
    "tenant_units": Rule("kept", "the building's units: no personal data, they live with the building"),
    "tenant_unit_types": Rule("kept", "the installation's unit types and their names: no personal data"),
    "tenant_unit_type_defaults": Rule("kept", "the type a new unit gets in a building or on a floor: no personal data"),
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
    "tenant_documents": Rule("clock", "documents.deleted_days after it was deleted; a published or hidden document is kept"),
    "tenant_document_versions": Rule("with_parent", "go with their document"),
    "tenant_document_files": Rule("clock", "go with their document, the stored files first; a file nobody published is kept 24 hours"),
    "tenant_document_reads": Rule("purge", "go with the resident's card (privacy.purge_card), or with their document"),
    "tenant_message_templates": Rule("clock", "a deleted template is kept 30 days"),
    "tenant_inquiries": Rule("clock", "retention.inquiries_months after it was closed (an open inquiry is kept)"),
    "tenant_inquiry_messages": Rule("with_parent", "go with their inquiry"),
    "tenant_inquiry_files": Rule("with_parent", "go with their inquiry, the stored file first (unused photos: the inquiries janitor)"),
    "tenant_inquiry_photo_refusals": Rule("clock", "daily counts without a person, kept 90 days"),
    "tenant_inquiry_canned": Rule("kept", "the installation's canned replies: no personal data"),
    "tenant_charges": Rule("clock", "retention.payments_months after the demand was closed (an open demand is kept)"),
    "tenant_charge_units": Rule("with_parent", "go with their demand"),
    # RELEASE-2690-TRAIN (ANSWERS-B Q14, lead decision): the resident's note of "I paid" is a column of the report - kept and deleted with it
    "tenant_payment_reports": Rule("with_parent", "go with their demand's row, each with the resident's note of \"I paid\"; a purged "
                                                  "resident's reports and notes at the purge"),
    "tenant_link_sends": Rule("clock", "retention.link_sends_months after the send"),
    "tenant_join_codes": Rule("gate", "one-time join codes are kept a day after they expire (gate_devices.retention); a purged resident's "
                                      "codes at the purge"),  # RELEASE-2690-TRAIN: row ANSWERS-A's table (0250)
    "tenant_privacy_requests": Rule("clock", "retention.activity_months after it was handled; a ready copy closes after its window"),
    "tenant_card_units": Rule("purge", "a card's extra units go at its purge or erasure (a removed card's links are read by nothing until "
                                       "then)"),  # TENANTS-MULTI-UNIT (0252)
    # TENANTS-COMMITTEE-SCREEN-2740 (0256): a membership, ended or not, is the card's history - it goes at the card's purge or erasure
    # (a trigger of the migration); a phone's committee approval goes with its membership
    "tenant_committee_members": Rule("purge", "a card's committee memberships go at its purge or erasure (the card's history until then)"),
    "tenant_committee_devices": Rule("with_parent", "a phone's committee approval goes with its membership (and ends with the phone)"),
    # TENANTS-COMMITTEE-SCHEDULES-2740 (0258): a settled committee request after retention.activity_months (a live one never; the
    # migration's trigger keeps the last 28 days); a withdrawn exposure when its last request has gone (services/committee_schedules.prune)
    "tenant_committee_items": Rule("clock", "a withdrawn exposure goes when no request of it is left (retention.activity_months); a live one is kept"),
    "tenant_committee_changes": Rule("clock", "retention.activity_months after it was asked, once settled (a live request is kept)"),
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
    """The instant before which each clock's rows are due, from the module's settings - never below the system administrator's floor,
    also when a stored set that breaks a rule over several keys reads as the defaults while the stored floor stays (review P11)."""
    doc = sd.read(conn)

    def v(key: str) -> int:
        return int(sd.effective(conn, key, doc=doc))

    floor_months, floor_days = v("retention.floor_months"), v("retention.floor_days")

    def months(key: str) -> int:
        return max(v(key), floor_months)

    days = max(v("retention.former_resident_days"), floor_days)
    return {
        "messages": iso(months_ago(now, months("retention.messages_months"))),
        "inquiries": iso(months_ago(now, months("retention.inquiries_months"))),
        "payments": iso(months_ago(now, months("retention.payments_months"))),
        "activity": iso(months_ago(now, months("retention.activity_months"))),
        "activity_sensitive": iso(months_ago(now, months("retention.activity_sensitive_months"))),
        "link_sends": iso(months_ago(now, months("retention.link_sends_months"))),
        "former_resident": iso(now - dt.timedelta(days=days)),
        "today": now.astimezone(UTC).date().isoformat(),
        "templates": iso(now - dt.timedelta(days=TEMPLATE_KEEP_DAYS)),
        "refusals": (now - dt.timedelta(days=REFUSALS_KEEP_DAYS)).date().isoformat(),
        "now": iso(now),
    }


# ---------------------------------------------------------------- what is due (the management's retention view, and the pass)

# the card's apartment, floor, building or site was deleted (the general catalogue deletes floors and buildings without asking about
# the residents' cards): the card counts as removed at the earliest of those deletions (review P4)
_PARENTS = ("FROM tenant_cards c JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
            "JOIN buildings b ON b.id = f.building_id LEFT JOIN sites s ON s.id = b.site_id")
_GONE_AT = ("min(COALESCE(u.deleted_at, '9999'), COALESCE(f.deleted_at, '9999'), COALESCE(b.deleted_at, '9999'), "
            "COALESCE(s.deleted_at, '9999'))")

# {key: (the count's SQL, the building column it is limited by)}
_DUE_SQL: dict[str, tuple[str, str]] = {
    "messages": ("SELECT COUNT(*) FROM tenant_messages t WHERE COALESCE(t.sent_at, t.created_at) < :messages", "t.building_id"),
    "inquiries": ("SELECT COUNT(*) FROM tenant_inquiries t WHERE t.state = 'closed' AND t.closed_at < :inquiries", "t.building_id"),
    "payments": ("SELECT COUNT(*) FROM tenant_charges t WHERE t.state = 'closed' AND t.closed_at < :payments", "t.building_id"),
    "activity": ("SELECT COUNT(*) FROM tenant_activity t WHERE ((t.class = 'sensitive' AND t.at < :activity_sensitive) "
                 "OR (t.class != 'sensitive' AND t.at < :activity))", "t.building_id"),
    "link_sends": ("SELECT COUNT(*) FROM tenant_link_sends t WHERE t.created_at < :link_sends AND t.state != 'queued'", "t.building_id"),
    "former_residents": (f"SELECT COUNT(*) {_PARENTS} WHERE c.purged_at IS NULL AND ((c.removed_at IS NOT NULL AND c.removed_at < :former_resident) "
                         f"OR {_GONE_AT} < :former_resident)", "f.building_id"),
}


def due(conn: sqlite3.Connection, now: dt.datetime | None = None, *, buildings: set[str] | None = None) -> dict[str, int]:
    """Rows due now, per clock; `buildings` limits the counts to those buildings (a manager of some buildings - review P16)."""
    c: dict[str, Any] = dict(cutoffs(conn, now or dt.datetime.now(UTC)))
    marks = ""
    if buildings is not None:
        ids = sorted(buildings)
        if not ids:
            return {k: 0 for k in _DUE_SQL}
        marks = ", ".join(f":b{i}" for i in range(len(ids)))
        c.update({f"b{i}": b for i, b in enumerate(ids)})
    out = {}
    for k, (sql, column) in _DUE_SQL.items():
        if buildings is not None:
            sql = f"{sql} AND {column} IN ({marks})"
        out[k] = int(conn.execute(sql, c).fetchone()[0])
    return out


# ---------------------------------------------------------------- the activity log's values of a person (review P3)

VALUE_ACTIONS: tuple[str, ...] = ("card.updated",)


def _without_values(detail: Any) -> dict[str, Any]:
    """A card change's detail with every value ({"from", "to"}: a name, the number's last digits, a date, a word) replaced by
    {"changed": true} - the row keeps saying WHAT changed, never from what to what."""
    if not isinstance(detail, dict):
        return {}
    return {k: ({"changed": True} if isinstance(v, dict) and {"from", "to"} & set(v) else v) for k, v in detail.items()}


def forget_card_values(conn: sqlite3.Connection, card_id: str) -> int:
    """Rewrite the card's activity rows that still hold values (an earlier version wrote a renamed card's names) inside the log's one
    delete window: the row is deleted and written again with the same id, time and action, its detail without values. Called by the
    purge (services/tenants/privacy.purge_card) and by the pass for cards purged before this rule. Returns the rows rewritten."""
    todo: list[tuple[sqlite3.Row, str]] = []
    marks = ",".join("?" * len(VALUE_ACTIONS))
    for r in conn.execute(f"SELECT * FROM tenant_activity WHERE card_id = ? AND action IN ({marks}) ORDER BY id", (card_id, *VALUE_ACTIONS)).fetchall():
        try:
            detail = json.loads(r["detail_json"] or "{}")
        except ValueError:
            detail = {}
        clean = _without_values(detail)
        if clean != detail:
            todo.append((r, json.dumps(clean, ensure_ascii=False, separators=(",", ":"))))
    if not todo:
        return 0
    with activity.retention_pass(conn):
        for r, clean in todo:
            conn.execute("DELETE FROM tenant_activity WHERE id = ?", (r["id"],))
            conn.execute("INSERT INTO tenant_activity(id, at, card_id, unit_id, building_id, actor_kind, actor_ref, action, detail_json, class) "
                         "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                         (r["id"], r["at"], r["card_id"], r["unit_id"], r["building_id"], r["actor_kind"], r["actor_ref"], r["action"], clean,
                          r["class"]))
    return len(todo)


def _purged_with_values(conn: sqlite3.Connection) -> list[str]:
    marks = ",".join("?" * len(VALUE_ACTIONS))
    return [r[0] for r in conn.execute(
        f"SELECT DISTINCT a.card_id FROM tenant_activity a JOIN tenant_cards c ON c.id = a.card_id WHERE c.purged_at IS NOT NULL "
        f"AND a.action IN ({marks}) AND a.detail_json LIKE '%\"from\"%' ORDER BY a.card_id", VALUE_ACTIONS)]


# ---------------------------------------------------------------- the pass

_SAVEPOINT = "tenants_retention_step"


@contextmanager
def _savepoint(conn: sqlite3.Connection) -> Iterator[None]:
    """One step (or one card) of the pass: its changes are kept or rolled back on their own - a failure never stops the rest (P4). One
    fixed name: nested savepoints may repeat it (SQLite rolls back to and releases the innermost of that name), and no id ever becomes
    part of the SQL (re-review N3: an archive may carry ids with '-')."""
    conn.execute(f"SAVEPOINT {_SAVEPOINT}")
    try:
        yield
    except BaseException:
        conn.execute(f"ROLLBACK TO SAVEPOINT {_SAVEPOINT}")
        conn.execute(f"RELEASE SAVEPOINT {_SAVEPOINT}")
        raise
    conn.execute(f"RELEASE SAVEPOINT {_SAVEPOINT}")


class _Failures:
    """The failed steps and cards of one pass (counted; logged without any value)."""

    def __init__(self) -> None:
        self.n = 0

    def run(self, conn: sqlite3.Connection, name: str, fn: Any, default: Any = 0) -> Any:
        """`name`: the step's kind, for the log only (never an id)."""
        try:
            with _savepoint(conn):
                return fn()
        except Exception as exc:  # noqa: BLE001 - one step's failure is counted; the other steps still run
            self.n += 1
            log.warning("tenants retention: step %s failed (%s)", name, type(exc).__name__)
            return default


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


def _former_residents(conn: sqlite3.Connection, c: dict[str, str], failures: _Failures) -> tuple[int, int]:
    """(removed, purged): a card whose "lives until" passed is REMOVED now (its purge then waits the period from that removal, like a
    removal by hand - review P8); a removed card past the period is purged; a card of a deleted apartment / floor / building / site counts
    as removed at that deletion (P4). Each card in a savepoint of its own: one failure never stops the others or the pass."""
    from . import privacy

    actor = activity.Actor("system", "retention")
    removed = purged = 0
    leaving = conn.execute(f"SELECT c.id {_PARENTS} WHERE c.removed_at IS NULL AND c.lives_until IS NOT NULL AND c.lives_until < ? "
                           f"AND {_GONE_AT} = '9999' ORDER BY c.id", (c["today"],)).fetchall()
    for (cid,) in leaving:
        removed += failures.run(conn, "leave", lambda cid=cid: privacy.remove_card_anyway(conn, cid, actor, at=c["now"]))
    gone = conn.execute(f"SELECT c.id {_PARENTS} WHERE c.purged_at IS NULL AND ((c.removed_at IS NOT NULL AND c.removed_at < :former_resident) "
                        f"OR {_GONE_AT} < :former_resident) ORDER BY c.id", c).fetchall()
    for (cid,) in gone:
        def one(cid: str = cid) -> int:
            privacy.remove_card_anyway(conn, cid, actor, at=c["now"])
            return privacy.purge_card(conn, cid, why="left")
        purged += failures.run(conn, "purge", one)
    return removed, purged


def run(conn: sqlite3.Connection, data_dir: Path | str, now: dt.datetime | None = None) -> dict[str, int]:
    """One pass at `now` on the caller's write transaction; returns the counts (table -> rows, `purged` = residents purged, `failed` =
    steps or cards that failed and were rolled back on their own - the rest of the pass ran)."""
    now = now or dt.datetime.now(UTC)
    c = cutoffs(conn, now)
    f = _Failures()
    out: dict[str, int] = {}
    from . import privacy

    # whoever the log says was erased or purged and still holds data (a re-erasure that failed during a restore): erased again here, so
    # a failed card is tried again every hour by itself (re-review N1); each card in its own savepoint, a failure counted.
    # TENANTS-RESTORE-REPLAYS-REMOVAL-2730: and whoever it says was removed and is live again, removed again at that time
    actor = activity.Actor("system", "retention")
    again = f.run(conn, "erase_again", lambda: privacy.reconcile(conn, data_dir, actor), {"erased": 0, "purged": 0, "removed": 0, "failed": 0})
    out["erased_again"], out["purged_again"], out["removed_again"] = again["erased"], again["purged"], again["removed"]
    f.n += again["failed"]
    out["removed"], out["purged"] = _former_residents(conn, c, f)
    # TENANTS-ERASE-SURVIVES-DEPARTURE-2730 (review F6 M1, owner rules 1a and 5a): an erasure the resident asked for and nobody handled
    # before the purge is carried out now; the open inquiries of purged cards (also of cards purged by an earlier version) are closed
    owed = f.run(conn, "erase_owed", lambda: privacy.erase_owed(conn, data_dir, actor), {"erased": 0, "failed": 0})
    out["erased_owed"] = owed["erased"]
    f.n += owed["failed"]
    out["inquiries_left"] = f.run(conn, "inquiries_left", lambda: privacy.close_left_inquiries(conn))
    out["values_forgotten"] = sum(f.run(conn, "values", lambda cid=cid: forget_card_values(conn, cid)) for cid in _purged_with_values(conn))
    out["tenant_messages"] = f.run(conn, "messages", lambda: _delete_messages(conn, c))
    out["tenant_inquiries"], out["inquiries_kept_files"] = f.run(conn, "inquiries", lambda: _delete_inquiries(conn, Path(data_dir), c), (0, 0))
    from . import document_files

    out["tenant_documents"], out["tenant_document_files"] = f.run(conn, "documents", lambda: document_files.clean(conn, Path(data_dir), now), (0, 0))
    out["tenant_charges"] = f.run(conn, "charges", lambda: _delete_charges(conn, c))
    out["tenant_activity"] = f.run(conn, "activity", lambda: _delete_activity(conn, c))
    from . import link_send

    def link_sends() -> int:
        link_send.settle_stale(conn)
        return int(conn.execute("DELETE FROM tenant_link_sends WHERE created_at < ? AND state != 'queued'", (c["link_sends"],)).rowcount or 0)

    out["tenant_link_sends"] = f.run(conn, "link_sends", link_sends)

    def requests() -> tuple[int, int]:
        gone = int(conn.execute("DELETE FROM tenant_privacy_requests WHERE state IN ('done', 'declined', 'withdrawn') AND handled_at < ?",
                                (c["activity"],)).rowcount or 0)
        closed = int(conn.execute("UPDATE tenant_privacy_requests SET state = 'done', revision = revision + 1 WHERE state = 'ready' "
                                  "AND ready_until <= ?", (c["now"],)).rowcount or 0)
        return gone, closed

    out["tenant_privacy_requests"], out["privacy_closed"] = f.run(conn, "requests", requests, (0, 0))

    def gate() -> tuple[int, int, int, int, int]:
        g = gate_devices.retention(conn, now.timestamp())
        tokens = int(conn.execute("DELETE FROM tenant_device_tokens WHERE device_id NOT IN (SELECT id FROM tenant_devices)").rowcount or 0)
        seen = int(conn.execute("DELETE FROM tenant_app_seen WHERE device_id NOT IN (SELECT id FROM tenant_devices)").rowcount or 0)
        return g["attempts"], g["devices"], g["requests"], tokens, seen

    (out["tenant_pair_attempts"], out["tenant_devices"], out["tenant_gate_requests"], out["tenant_device_tokens"],
     out["tenant_app_seen"]) = f.run(conn, "gate", gate, (0, 0, 0, 0, 0))
    out["tenant_message_templates"] = f.run(conn, "templates", lambda: int(conn.execute(
        "DELETE FROM tenant_message_templates WHERE deleted_at IS NOT NULL AND deleted_at < ?", (c["templates"],)).rowcount or 0))
    out["tenant_inquiry_photo_refusals"] = f.run(conn, "refusals", lambda: int(conn.execute(
        "DELETE FROM tenant_inquiry_photo_refusals WHERE day < ?", (c["refusals"],)).rowcount or 0))
    out["failed"] = f.n
    gone = {k: v for k, v in out.items() if v}
    if gone:
        audit(conn, actor=None, action="tenants.retention.pass", decision="allowed", resource_type="tenant_building",
              resource_id="*", details={"counts": gone})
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
