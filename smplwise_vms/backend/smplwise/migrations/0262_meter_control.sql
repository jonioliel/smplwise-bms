-- METER-CONTROL-SERVER-2780 (docs/changes/METER-CONTROL-SERVER-2780.md): which meter feeds which, and the alerts of the meters.
--   energy_meter_feeds   one row for every meter somebody placed in the tree. parent_id: the meter that feeds it; NULL = it is fed from
--                        outside the building. No row = nobody said. No foreign key on the parent: a retired meter stays in the table, and
--                        the meters under it are read as fed by the meter above it (services/meter_tree.py). revision: of the whole tree,
--                        MAX() is the current one.
--   energy_meter_alerts  one row for every time a value was out of its limits (services/meter_alerts.py). At most one stands for each meter
--                        and kind. value_num and limit_num: what was measured when it began and what it was held against. missing: for the
--                        difference between a meter and the meters it feeds, how many of those had no value.
-- The measurements themselves are not here: they are in a file of their own, measure.db (migrations_measure/M001_core.sql).
-- Number 0262: the order of release (0261 is METERS-EASY-CONNECT-2780); it was 0264 on its branch until that was set. Guarded in db.py.
-- Backup: both tables travel with the electricity tables (services/energy_backup.MAIN_TABLES).
-- Rollback: an older version ignores both tables.

CREATE TABLE IF NOT EXISTS energy_meter_feeds (
  meter_id    TEXT PRIMARY KEY REFERENCES energy_meters(id) ON DELETE CASCADE,
  parent_id   TEXT CHECK (parent_id IS NULL OR parent_id <> meter_id),
  revision    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS energy_meter_alerts (
  id              TEXT PRIMARY KEY,
  meter_id        TEXT NOT NULL REFERENCES energy_meters(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL CHECK (kind IN ('silent', 'voltage', 'spread', 'pf', 'gap', 'never')),
  slot            TEXT,
  value_num       REAL,
  limit_num       REAL,
  missing         INTEGER NOT NULL DEFAULT 0,
  started_at      TEXT NOT NULL,
  ended_at        TEXT,
  end_reason      TEXT CHECK (end_reason IN ('back_to_normal', 'silent', 'paused', 'removed', 'not_measured')),
  notification_id TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_energy_meter_alerts_open ON energy_meter_alerts (meter_id, kind) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_energy_meter_alerts_time ON energy_meter_alerts (started_at DESC, id DESC);
