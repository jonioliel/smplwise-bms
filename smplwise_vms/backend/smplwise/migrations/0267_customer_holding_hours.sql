-- TURNOVER-HOUR-AND-CARD-2800 (docs/changes/TURNOVER-HOUR-AND-CARD-2800.md): a place that passes to the next customer inside a day.
--   starts_at, ends_at  the instant (UTC) his first day begins and his last day ends. NULL: the whole day, as every stay is until now.
--                       That day is then in the dates of both stays; only their hours say that they never met.
-- Guarded: db.GUARDED_MIGRATIONS (the number is set by the order of release).
-- Backup: columns of customer_holdings, which travels whole (services/tenants/backup_lists.py).
-- Rollback: an older version ignores the columns, and on that one day it sees two customers in the place.

ALTER TABLE customer_holdings ADD COLUMN starts_at TEXT;
ALTER TABLE customer_holdings ADD COLUMN ends_at TEXT;
