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
  the archive's; the table's triggers refuse DELETE and ignore a REPLACE of an existing row - migration 0243).
* `rekey_cards`: `tenant_cards.phone_key` is the number hashed under THIS installation's messaging key, which never travels. A restore
  recomputes it from `phone` for every archive row before writing (both modes), and fails before anything is deleted when the key cannot
  be read; otherwise the once-per-apartment rule, the search by number and the gate's lookup would silently miss every restored card."""
from __future__ import annotations

from pathlib import Path
from typing import Any

PROJECT: tuple[str, ...] = (
    "tenant_units", "tenant_cards", "tenant_activity",  # migration 0243 (CORE)
    "tenant_link_sends",  # row LINK (0248): who was sent the app link, with the outcome (the card's history)
    "tenant_message_templates", "tenant_messages", "tenant_message_recipients",  # row MSG (0245)
    "tenant_inquiries", "tenant_inquiry_messages", "tenant_inquiry_files", "tenant_inquiry_canned",  # row INBOX (0246)
    "tenant_charges", "tenant_charge_units", "tenant_payment_reports",  # row PAY (0247)
    "tenant_privacy_requests",  # row PRIVACY (0256 on its branch; renumbered when it joins a train)
)
KEEP_WHEN_ABSENT: frozenset[str] = frozenset(PROJECT)
NEVER: frozenset[str] = frozenset({
    "tenant_building_links", "tenant_pair_attempts", "tenant_devices", "tenant_device_tokens", "tenant_gate_requests",  # row GATE (0244)
    "tenant_app_seen",  # row LINK (0248): per device, follows the devices
    "tenant_join_codes",  # TENANTS-ANSWERS-A-2690 (0250): the administrator's one-time join codes, hashed under this installation's key
})
SETTINGS_KEEP_PREFIXES: tuple[str, ...] = ("tenants.gate.",)
APPEND_ONLY: frozenset[str] = frozenset({"tenant_activity"})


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
