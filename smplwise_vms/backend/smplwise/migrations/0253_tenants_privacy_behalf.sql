-- TENANTS-PRIVACY-ON-BEHALF (docs/changes/TENANTS-PRIVACY-ON-BEHALF.md; docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11, 14):
-- the owner's decision on review M1 (17.12) for a privacy request the management records on a resident's behalf.
--
-- NUMBER: 0253, the next free number after 0252 on release/2700-all. The train re-checks the numbering when it merges this branch
-- (a migration of another row that lands first takes 0253 and this file is renumbered; nothing reads the number).
--
-- tenant_privacy_requests gains three columns, written only by the code of this row:
--   hold_until     an erasure recorded on the resident's behalf is not carried out before it (now + `privacy.behalf_erase_wait_days`,
--                  fixed when it is recorded); NULL = no wait (a copy, a request from the app, a wait of 0 days)
--   notice         how the resident was told of a request recorded on their behalf: app | whatsapp | app_whatsapp | none (no way to
--                  reach them) | off (the setting) | failed (the WhatsApp notice did not leave); '' = a request from the app
--   withdrawn_why  why a request was withdrawn: number_changed | card_purged | not_requested (the resident said they did not ask)
-- No personal data: dates and closed words. Additive only: older code never reads these columns and inserts by column name (rollback:
-- leave them).

ALTER TABLE tenant_privacy_requests ADD COLUMN hold_until TEXT;
ALTER TABLE tenant_privacy_requests ADD COLUMN notice TEXT NOT NULL DEFAULT ''
  CHECK (notice IN ('', 'app', 'whatsapp', 'app_whatsapp', 'none', 'off', 'failed'));
ALTER TABLE tenant_privacy_requests ADD COLUMN withdrawn_why TEXT
  CHECK (withdrawn_why IS NULL OR withdrawn_why IN ('number_changed', 'card_purged', 'not_requested'));
