-- TENANTS-PRIVACY-PHONE-SWAP-2730 (docs/changes/TENANTS-PRIVACY-PHONE-SWAP-2730.md; docs/security/TENANTS_RESIDENT_GATE.md sections 11
-- and 14): the watch week after the management writes a card's number.
--
-- NUMBER: 0254, the next free number after 0253 on release/2720-all. The train re-checks the numbering when it merges this branch
-- (a migration of another row that lands first takes 0254 and this file is renumbered; nothing reads the number).
--
-- tenant_cards gains four columns, written only by the code of this row:
--   phone_changed_at  when the management last wrote a NEW number on this existing card (a change, or a number added to a card that had
--                     none; a removed number, the same number again, the import and a new card do not set it). For
--                     services/tenants/gate_number_watch.WATCH_DAYS (7) after it, a copy or erasure request recorded for the card waits
--                     until the week ends and is not carried out by the person who wrote the number; the phone paired to the new
--                     number does not see the inquiries opened before it
--   phone_changed_by  who wrote it (a user id; 'user' when the session had none) - never shown to the resident, never in a copy
--   same_person_at    another manager confirmed the new number is the same person: the inquiries opened before the change are shown
--                     to the new number's phone again (the requests keep their wait). Cleared by the next change of the number
--   same_person_by    who confirmed it (a user id) - never shown to the resident, never in a copy
-- No personal data: dates and user ids. A purge (services/tenants/privacy._CLEARED) clears all four.
-- Backup: the columns travel with the card (an archive made before this migration restores them empty: no watch).
-- Rollback: leave the four columns, the older version ignores them. It holds no watch, so a request from the app on a card whose number
-- the management changed is carried out by one manager at once again, and the new number's phone sees the earlier inquiries.

ALTER TABLE tenant_cards ADD COLUMN phone_changed_at TEXT;
ALTER TABLE tenant_cards ADD COLUMN phone_changed_by TEXT NOT NULL DEFAULT '';
ALTER TABLE tenant_cards ADD COLUMN same_person_at TEXT;
ALTER TABLE tenant_cards ADD COLUMN same_person_by TEXT NOT NULL DEFAULT '';
