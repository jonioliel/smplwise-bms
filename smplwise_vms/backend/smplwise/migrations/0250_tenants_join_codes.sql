-- TENANTS-ANSWERS-A-2690 (docs/changes/TENANTS-ANSWERS-A-2690.md, owner answer Q58 of 16.12): the system administrator's one-time join
-- code for a resident whose number refused WhatsApp. The pairing code never goes to such a number (services/tenants/wa.py, review M3);
-- the administrator produces a code in the resident's card and hands it over in person. The code is shown once and never stored.
--
-- NUMBER: 0250 follows row PRIVACY's 0249 (its branch; not in the train yet). If another row of the train takes 0250 first, this file is
-- renumbered at the merge; every statement is IF NOT EXISTS.
--
-- tenant_join_codes: one row per code. No number and no code: `phone_key` is the number's keyed hash (the cards' lookup column),
--   `code_hash` a keyed hash under the gate's module key over the row id and the code (`key_id` names that key), `card_id` the card it
--   was made from, `created_by` the administrator's user id. `expires_at`: 30 minutes after it was made; `used_at`: the pairing that used
--   it (once); `replaced_at`: a newer code of the same number was made. The gate's pairing compares a code against the number's one live
--   row in the transaction of the try, so the attempt's five tries and the number's daily pause hold for it too. Kept a day after it
--   ended (the gate janitor). Never exported or restored (services/tenants/backup_lists.py NEVER) - like the pairing attempts.
--
-- Additive only: one new table and its index; no row of an existing table is touched. Rollback: older code never reads it.

CREATE TABLE IF NOT EXISTS tenant_join_codes (
  id           TEXT PRIMARY KEY,
  phone_key    TEXT NOT NULL,
  card_id      TEXT NOT NULL,
  code_hash    TEXT NOT NULL,
  key_id       TEXT NOT NULL,
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  used_at      TEXT,
  replaced_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_tenant_join_codes_phone ON tenant_join_codes (phone_key, expires_at);
