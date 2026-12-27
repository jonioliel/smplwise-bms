"""TENANTS-CORE-2690: what a project backup carries of Tenant Relations (CR-TENANTS-2690 section 5.9; security document T19).
services/backup.py reads these lists once (one line there); a later row edits only this file.

* PROJECT: exported and restored, in this order (parents before children). They are personal data: an archive is as sensitive as the
  residents' list. Tables of later rows are listed now from the change request (a table that does not exist yet is skipped by the
  export and by the restore); a row that renames its table edits this list.
* KEEP_WHEN_ABSENT: a `replace` restore of an archive written before the module keeps the current rows instead of emptying them
  (an older backup must never wipe the residents' list).
* NEVER: paired devices, device credentials, pairing attempts, gate idempotency rows, building link generations and the app version a
  device last showed - never written to an archive and never read from one. A restored site has no paired phone: every resident
  pairs again by number and code; a restore never revives a revoked pairing.
* SETTINGS_KEEP_PREFIXES: `tenants.gate.*` (the gate switch, its path segment, the browser switch) describes THIS installation's
  exposure - never exported, never restored. The document `tenants.settings` and the switch `tenants.enabled` travel.
* APPEND_ONLY: the activity log is merged by every restore, never emptied (a `replace` restore keeps the rows that were there and adds
  the archive's; the table's triggers refuse DELETE and ignore a REPLACE of an existing row - migration 0243). TENANTS-COMMITTEE-
  SCHEDULES-2740 (security review F1): the committee's exposed values and their requests are merged the same way - the requests' delete
  trigger keeps the live and the recent ones, so emptying them refused every `replace` restore once one request existed; a row that is
  there stays as it is (its state included), an archive row of an id that exists or of an item that is not there is skipped (migration
  0258), and committee_items.after_restore then stops every item and expires every open request.
* `rekey_cards`: `tenant_cards.phone_key` is the number hashed under THIS installation's messaging key, which never travels. A restore
  recomputes it from `phone` for every archive row before writing (both modes), and fails before anything is deleted when the key cannot
  be read; otherwise the once-per-apartment rule, the search by number and the gate's lookup would silently miss every restored card.
* `after_restore` (TENANTS-PRIVACY-2690): the pairings are not in the archive, but the phones paired on THIS installation before the
  restore are still in its tables - they belonged to the replaced data. Every restore ends them (with their credentials and replayed
  answers; the pairing attempts stay, so the caps and the pause of a number go on): after a restore every phone pairs again by number
  and code, so no pairing outlives the data it was made for (security document T19). TENANTS-COMMITTEE-SCREEN-2740 (security review F5
  F1): the committee approvals are deleted with the pairings, and no committee membership comes back live by itself - every live one is
  suspended (or ended when its card is gone or in another building; services/tenants/committee.after_restore), so a removal made after
  the archive cannot return through a restore, also with `committee.app_devices` = `any`.
* `leave_out_erased` (RESTORE-ERASED-2790): the rule of a merge, before its rows are written."""
from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

PROJECT: tuple[str, ...] = (
    "tenant_unit_types", "tenant_unit_type_defaults",  # UNIT-TYPES-2780 (0264): the unit types the administrator named, before the units that have them
    "tenant_units", "tenant_cards", "tenant_activity",  # migration 0243 (CORE)
    "tenant_card_units",  # TENANTS-MULTI-UNIT (0252): the extra units of a card, restored with the cards
    # CUSTOMER-CARD-2780 (0263): the customers with their places and people, the parents first; a purge replayed after a restore clears them
    "customers", "customer_holdings", "customer_contacts", "customer_not_same",
    "tenant_link_sends",  # row LINK (0248): who was sent the app link, with the outcome (the card's history)
    "tenant_message_templates", "tenant_messages", "tenant_message_recipients",  # row MSG (0245)
    "tenant_inquiries", "tenant_inquiry_messages", "tenant_inquiry_files", "tenant_inquiry_canned",  # row INBOX (0246)
    "tenant_document_files", "tenant_documents", "tenant_document_versions", "tenant_document_reads",  # TENANT-DOCUMENTS-2820 (0272)
    "tenant_charges", "tenant_charge_units", "tenant_payment_reports",  # row PAY (0247)
    "tenant_privacy_requests",  # row PRIVACY (0249): residents' requests for a copy or erasure (no personal data)
    "tenant_committee_members",  # TENANTS-COMMITTEE-SCREEN-2740 (0256): committee memberships, restored with the cards
    # TENANTS-COMMITTEE-SCHEDULES-2740 (0258): exposed values and their requests - after a restore every item needs re-exposure and every
    # open request expires (committee_items.after_restore): a schedule id from the archive proves nothing about today's schedule
    # RELEASE-2740-TRAIN (re-check R2): the ORDER is load-bearing - the restore inserts these tables in this order, and the requests' insert
    # trigger skips a request whose item is not there, so the items come first (tests/test_tenants_committee_schedules_2740.py restores
    # onto an empty database)
    "tenant_committee_items", "tenant_committee_changes",
)
KEEP_WHEN_ABSENT: frozenset[str] = frozenset(PROJECT)
NEVER: frozenset[str] = frozenset({
    "tenant_building_links", "tenant_pair_attempts", "tenant_devices", "tenant_device_tokens", "tenant_gate_requests",  # row GATE (0244)
    "tenant_app_seen",  # row LINK (0248): per device, follows the devices
    "tenant_inquiry_photo_refusals",  # row INBOX (0246): this box's daily counts of refused photos - no person; PRIVACY decided it stays here
    "tenant_join_codes",  # TENANTS-ANSWERS-A-2690 (0250): the administrator's one-time join codes, hashed under this installation's key
    # TENANTS-COMMITTEE-SCREEN-2740 (0256): a phone's approval for committee mode follows the phones - never carried; every restore
    # deletes them (after_restore), so a committee phone is approved again after it pairs again
    "tenant_committee_devices",
})
SETTINGS_KEEP_PREFIXES: tuple[str, ...] = ("tenants.gate.",)
APPEND_ONLY: frozenset[str] = frozenset({"tenant_activity", "tenant_committee_items", "tenant_committee_changes"})


def rekey_cards(data_dir: Path, data: dict[str, list[dict[str, Any]]]) -> int:
    """Recompute `phone_key` of every `tenant_cards` row of an archive under this installation's messaging key (in place, before the
    rows are written). A value that is not a stored number (digits only) gets no key. Raises when the key cannot be read. Returns the
    rows rekeyed."""
    rows = data.get("tenant_cards") or []
    if not rows:
        return 0
    from .. import messaging_runtime as mr

    key = mr.messaging_key(Path(data_dir))
    if not key:
        raise RuntimeError("messaging key unavailable: the residents' numbers cannot be restored")
    n = 0
    for r in rows:
        if isinstance(r, dict):
            phone = r.get("phone")
            r["phone_key"] = mr.recipient_key(key, phone) if isinstance(phone, str) and phone.isascii() and phone.isdigit() else ""
            n += 1
    return n


def leave_out_erased(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> int:
    """A merge adds the rows that are not here. The card of a resident who was erased, or purged after he left, is here already and stays empty;
    what the archive says about him stays out with it (in place). A customer who is here stays as he is; one that comes in with him:
    services/customer_restore.forget_again. Returns how many cards of the archive stayed out."""
    if not data.get("tenant_cards"):
        return 0
    gone = {r[0] for r in conn.execute("SELECT id FROM tenant_cards WHERE purged_at IS NOT NULL").fetchall()}
    left = sum(isinstance(c, dict) and c.get("id") in gone and c.get("purged_at") is None for c in data["tenant_cards"])
    asked = {q.get("id") for q in data.get("tenant_inquiries") or [] if isinstance(q, dict) and q.get("card_id") in gone}
    for table in PROJECT:
        if table in data and table.startswith("tenant_") and table not in APPEND_ONLY:
            data[table] = [r for r in data[table] if not (isinstance(r, dict) and (r.get("card_id") in gone or r.get("inquiry_id") in asked))]
    if data.get("customer_contacts"):
        customers = {r[0] for r in conn.execute("SELECT id FROM customers").fetchall()}
        data["customer_contacts"] = [r for r in data["customer_contacts"] if not (isinstance(r, dict) and r.get("card_id") in gone and r.get("customer_id") in customers)]
    return left


def after_restore(conn: sqlite3.Connection, data_dir: Any = None, people: Any = None,
                  numbers: dict[str, tuple[Any, ...]] | None = None) -> dict[str, int]:
    """End every live pairing on `conn` (inside the restore's transaction); with `data_dir`, also erase / purge again the residents the
    log says were erased or purged after the archive was made (services/tenants/privacy.after_restore - review P5; a card that fails is
    tried again by the next retention pass - re-review N1), and remove again the ones it says left (TENANTS-RESTORE-REPLAYS-REMOVAL-
    2730, review F6 M4). One content-free audit row says what the restore did here (review P13). Returns the counts {phones_ended,
    erased, purged, removed, failed} - the restore's answer carries them; the audit row adds `held` and `withdrawn`
    (TENANTS-PRIVACY-BEHALF-HARDEN-2720), `watched` (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: the cards whose watch week after a
    number change was filled from the log) and `committee_suspended` / `committee_ended` (TENANTS-COMMITTEE-SCREEN-2740). Never raises
    on a database before the module's migrations (nothing to end). `people` (RESIDENT-BILLS-2790), after a restore that replaced the rows: what
    the cards and the people of the customers were before it (services/customer_restore.today, end_marks; `bill_marks_ended`, also in the counts, when there are any). `numbers`
    (RESIDENT-BILLS-PHONE-OK-2800): what was said of the numbers on the cards before it (`new_numbers`: the cards that got it back)."""
    from ...audit import audit
    from ...db import now_iso

    tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'tenant\\_%' ESCAPE '\\'")}
    if "tenant_devices" not in tables:
        return {"phones_ended": 0, "erased": 0, "purged": 0, "removed": 0, "failed": 0}
    n = int(conn.execute("UPDATE tenant_devices SET state = 'revoked', ended_reason = 'restore', ended_by = 'system', ended_at = ? "
                         "WHERE state IN ('active', 'pending_approval')", (now_iso(),)).rowcount or 0)
    for t in ("tenant_device_tokens", "tenant_gate_requests", "tenant_committee_devices"):
        if t in tables:
            conn.execute(f"DELETE FROM {t}")
    if "tenant_document_files" in tables:
        from . import document_files

        document_files.after_restore(conn)  # TENANT-DOCUMENTS-2820: the originals are checked again and their pages made again before anybody sees them
    from . import gate_bills_store, gate_number_watch, privacy

    said, later = gate_bills_store.new_numbers_after_restore(conn, numbers) if numbers else (0, {})  # before the erased are erased again
    for card_id, (at, us) in later.items():  # as that writing of the number did when it was made
        privacy.withdraw_requests(conn, card_id, why="number_changed", before=gate_number_watch.card_cut(at, us))
    again: dict[str, int] = {}
    if data_dir is not None and {"tenant_cards", "tenant_activity"} <= tables:
        again = privacy.after_restore(conn, data_dir)
    counts = {"phones_ended": n, **{k: int(again.get(k, 0)) for k in ("erased", "purged", "removed", "failed")}}
    committee = {"suspended": 0, "ended": 0}
    if {"tenant_committee_members", "tenant_cards"} <= tables:
        from . import committee as committee_mod

        committee = committee_mod.after_restore(conn)  # after the re-erasure, whose card hook already ended an erased card's membership
    if "tenant_committee_items" in tables:
        from . import committee_items

        committee_items.after_restore(conn)  # TENANTS-COMMITTEE-SCHEDULES-2740: every item needs re-exposure, open requests expire
    # TENANTS-PRIVACY-BEHALF-HARDEN-2720 (R3 L2, M3): the audit row also counts the requests given the legacy wait and the ones a
    # resident's "I did not ask for this" withdrew again; TENANTS-COMMITTEE-SCREEN-2740 (review F5 F1): and the memberships the restore
    # suspended or ended. The answer keeps its counts (its wire model)
    from .. import customer_restore

    ended = customer_restore.end_marks(conn, people) if people is not None else 0
    audit(conn, actor=None, action="tenants.restore.after", decision="allowed", resource_type="tenant_building", resource_id="*",
          details={**counts, **{k: int(again.get(k, 0)) for k in ("held", "withdrawn", "watched")},
                   "committee_suspended": committee["suspended"], "committee_ended": committee["ended"],
                   **({"bill_marks_ended": ended} if ended else {}), **({"new_numbers": said} if said else {})})
    return {**counts, **({"bill_marks_ended": ended} if ended else {})}
