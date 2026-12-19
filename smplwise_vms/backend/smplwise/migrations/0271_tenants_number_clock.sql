-- TENANTS-NUMBER-CHANGE-CLOCK-2750 (docs/changes/TENANTS-NUMBER-CHANGE-CLOCK-2750.md; docs/security/TENANTS_RESIDENT_GATE.md section 11):
-- the order of the rows in the second of a number change.
--
-- NUMBER: 0271 is PROVISIONAL - the lead's plan for this row; the train that takes it gives the final number (and decides whether it
-- is guarded, db.GUARDED_MIGRATIONS). On this pilot branch the sequence has a gap, so the contiguity checks (release_check,
-- test_migrations_263_upgrade and the other contiguity tests) pass only on the integrated train.
--
-- The rule that hides a card's history from the phone of its new number during the watch week (services/tenants/gate_number_watch)
-- compared whole seconds, so a row the previous holder made in the very second of the change was not "before" it. Four order stamps
-- (microseconds since the epoch, strictly increasing within the process - gate_number_watch.order_stamp), written by the code of this
-- row only, beside the whole-second times they order:
--   tenant_cards.phone_changed_us        with phone_changed_at (store.update_card); cleared with it (privacy._forget_watch); a change
--                                        filled from the activity log (privacy.fill_watch_from_log) has none
--   tenant_privacy_requests.created_us   with created_at (gate_privacy_data.ask_one: the app and the management's record alike)
--   tenant_inquiries.created_us          with created_at (gate_inquiry_store.insert_inquiry)
--   tenant_payment_reports.reported_us   with reported_at (gate_payments_store.insert_report, the resident's "I paid")
-- Inside the change's own second the stamps decide; a row or a change without one counts as before the change there (fails closed).
-- Every other second is decided by the whole seconds exactly as before.
-- No backfill: an existing row keeps no stamp (its order inside its second is not known, and a made-up one would change its meaning).
-- No personal data (numbers of microseconds); never in a resident's copy (gate_privacy_data.EXCLUDED_COLUMNS).
-- Backup: the columns travel with their rows; an archive from before this migration restores them empty.
-- Rollback: leave the four columns, the older version ignores them. It compares whole seconds again, so in the watch week a row the
-- previous holder made in the change's own second shows to the new number's phone and stays in that phone's copy.

ALTER TABLE tenant_cards ADD COLUMN phone_changed_us INTEGER;
ALTER TABLE tenant_privacy_requests ADD COLUMN created_us INTEGER;
ALTER TABLE tenant_inquiries ADD COLUMN created_us INTEGER;
ALTER TABLE tenant_payment_reports ADD COLUMN reported_us INTEGER;
