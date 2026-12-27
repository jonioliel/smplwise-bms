-- SHIFT-MAINTENANCE-2820: a round that one shift began may be finished by the next one, so the record keeps who finished it as well.
-- Additive: NULL for every record that exists and for a round that is still open; then the person who started it is the one shown, as before.
-- Rollback: older code never reads the columns.

ALTER TABLE maint_records ADD COLUMN finished_by TEXT;
ALTER TABLE maint_records ADD COLUMN finished_by_name TEXT;
