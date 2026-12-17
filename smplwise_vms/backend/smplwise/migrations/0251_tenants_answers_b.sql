-- TENANTS-ANSWERS-B-2690 (docs/changes/TENANTS-ANSWERS-B-2690.md; owner answers of 16.12.2026, question 14 answer b): a resident who
-- marks "I paid" may add a short note for the treasurer and the management.
--
-- tenant_payment_reports.note: plain text, at most 140 characters, cleaned by the server (controls and direction marks removed, a value
--   that looks like a card or an account number refused); '' = no note. Shown only to a holder of `tenants.payments.manage` (the
--   treasurer and the management), never served to the residents' gate, never in the audit or activity rows. It is the resident's own
--   text: the privacy row's "my data" export and the erasure cover it (merge note in the change note).
--
-- NUMBER: 0251, given by the train RELEASE-2690-TRAIN: the row branch numbered it 0250 after TENANTS-PRIVACY-2690's 0249; row
-- TENANTS-ANSWERS-A-2690 joined the train first with 0250_tenants_join_codes.sql, so this one follows it. Additive only: one column with a default; no row is rewritten. Rollback: older code never reads it.

ALTER TABLE tenant_payment_reports ADD COLUMN note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 140);
