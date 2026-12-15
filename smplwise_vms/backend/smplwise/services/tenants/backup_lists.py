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
  exposure - never exported, never restored. The document `tenants.settings` and the switch `tenants.enabled` travel."""
from __future__ import annotations

PROJECT: tuple[str, ...] = (
    "tenant_units", "tenant_cards", "tenant_activity",  # migration 0250 (CORE)
    "tenant_link_sends",  # row LINK (0255): who was sent the app link, with the outcome (the card's history)
    "tenant_message_templates", "tenant_messages", "tenant_message_recipients",  # row MSG (0252)
    "tenant_inquiries", "tenant_inquiry_messages", "tenant_inquiry_files",  # row INBOX (0253)
    "tenant_charges", "tenant_charge_units", "tenant_payment_reports",  # row PAY (0254)
    "tenant_privacy_requests",  # row PRIVACY (0256)
)
KEEP_WHEN_ABSENT: frozenset[str] = frozenset(PROJECT)
NEVER: frozenset[str] = frozenset({
    "tenant_building_links", "tenant_pair_attempts", "tenant_devices", "tenant_device_tokens", "tenant_gate_requests",  # row GATE (0251)
    "tenant_app_seen",  # row LINK (0255): per device, follows the devices
})
SETTINGS_KEEP_PREFIXES: tuple[str, ...] = ("tenants.gate.",)
