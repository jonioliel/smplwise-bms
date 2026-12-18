-- TENANTS-PRIVACY-ON-BEHALF (docs/changes/TENANTS-PRIVACY-ON-BEHALF.md; docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11, 14):
-- the owner's decision on review M1 (17.12) for a privacy request the management records on a resident's behalf.
--
-- NUMBER: 0253, the next free number after 0252 on release/2700-all. The train re-checks the numbering when it merges this branch
-- (a migration of another row that lands first takes 0253 and this file is renumbered; nothing reads the number).
--
-- tenant_privacy_requests gains four columns, written only by the code of this row:
--   hold_until     an erasure recorded on the resident's behalf is not carried out before it (now + `privacy.behalf_erase_wait_days`,
--                  fixed when it is recorded); NULL = no wait (a copy, a request from the app, a wait of 0 days)
--   notice         how the resident was told of a request recorded on their behalf: `page` (posted on the residents' page - not that
--                  they read it) and / or the WhatsApp notice - `whatsapp_queued` (until its sending is confirmed), `whatsapp_sent`,
--                  `whatsapp_failed`, `whatsapp_limited` (held: one WhatsApp notice per card in 24 hours); `page_...` when both;
--                  `none` (no way to reach them), `off` (the setting); '' = a request from the app
--   withdrawn_why  why a request was withdrawn: number_changed | card_purged | not_requested (the resident said they did not ask)
--   whatsapp_at    when a WhatsApp notice on the resident's behalf was queued (the one-a-day limit reads it)
-- No personal data: dates and closed words. Older code never reads these columns and inserts by column name.
-- Rollback: leave the four columns, the older version ignores them. It neither enforces the wait nor offers "I did not ask", so an open
-- erasure recorded on a resident's behalf can be carried out by another manager at once; the backfill below only set a date and a word
-- that version never reads.

ALTER TABLE tenant_privacy_requests ADD COLUMN hold_until TEXT;
ALTER TABLE tenant_privacy_requests ADD COLUMN notice TEXT NOT NULL DEFAULT ''
  CHECK (notice IN ('', 'page', 'whatsapp_queued', 'whatsapp_sent', 'whatsapp_failed', 'whatsapp_limited', 'page_whatsapp_queued',
                    'page_whatsapp_sent', 'page_whatsapp_failed', 'page_whatsapp_limited', 'none', 'off'));
ALTER TABLE tenant_privacy_requests ADD COLUMN withdrawn_why TEXT
  CHECK (withdrawn_why IS NULL OR withdrawn_why IN ('number_changed', 'card_purged', 'not_requested'));
ALTER TABLE tenant_privacy_requests ADD COLUMN whatsapp_at TEXT;

-- Re-review M1 (lead's decision 18.12): 2.69 and 2.70 already let the management record an erasure on a resident's behalf. Such a
-- request still open now gets the default wait (7 days) from the upgrade, and `none` - nobody told the resident. A copy, the
-- resident's own request and a handled one are left as they were. (A restored archive made before 0253: services/tenants/privacy
-- .hold_legacy does the same at the restore.)
UPDATE tenant_privacy_requests SET hold_until = strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+7 days'), notice = 'none'
 WHERE via = 'management' AND kind = 'erase' AND state = 'open' AND hold_until IS NULL AND notice = '';
