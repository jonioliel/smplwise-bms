-- REPORT-STICKER-2820 (docs/changes/REPORT-STICKER-2820.md): the stickers anybody may scan to report a fault. Separate from maint_tags (the
-- team's tags): another table, another code, another address. Inert while `intake.stickers` is off (the default).
--   code / code_hash   24 random bytes, base64url; the public lookup is by SHA-256. The code stays so a sticker can be printed again;
--                      both are erased when the sticker is removed.
--   name / place       what the manager typed for the public - the only words of the equipment the page ever shows.
--   refused            refusals by a limit on refused_day (local date), for the manager.
-- Backup: travels with the maintenance tables (services/backup.py), like maint_tags - the stickers are on the walls.
-- Rollback: an older version ignores the table.

CREATE TABLE report_stickers (
  id            TEXT PRIMARY KEY,
  code          TEXT UNIQUE,
  code_hash     TEXT UNIQUE,
  name          TEXT NOT NULL,
  place         TEXT NOT NULL DEFAULT '',
  kind          TEXT NOT NULL,
  entity_id     TEXT,
  location_id   TEXT,
  department_id TEXT NOT NULL,
  category_id   TEXT,
  created_by    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  replaced_at   TEXT,
  disabled_at   TEXT,
  removed_at    TEXT,
  last_scan_at  TEXT,
  refused_day   TEXT,
  refused       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_report_stickers_live ON report_stickers (created_at) WHERE removed_at IS NULL;
