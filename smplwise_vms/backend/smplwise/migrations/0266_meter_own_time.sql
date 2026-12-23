-- METER-SETTINGS-2790 (docs/changes/METER-SETTINGS-2790.md): the time of one electricity meter.
--   stale_after_minutes  the minutes a meter may be quiet until it counts as not reporting, for a meter that reports at its own pace (once a
--                        day, once a week). NULL = as all the meters (the setting energy.stale_after_minutes), as every meter is until now.
-- Guarded: db.GUARDED_MIGRATIONS (the number was set by the order of release).
-- Backup: a column of energy_meters, which travels with the electricity tables (services/energy_backup.MAIN_TABLES).
-- Rollback: an older version ignores the column, and the meter is judged by the time of all the meters again.

ALTER TABLE energy_meters ADD COLUMN stale_after_minutes INTEGER CHECK (stale_after_minutes IS NULL OR stale_after_minutes BETWEEN 15 AND 20160);
