-- SUPPORT-WINDOW-2670 (idea "a support window for the installer"; docs/changes/SUPPORT-WINDOW-2670.md).
-- Number 0241 reserved by the lead (14.12): 0239 ALARM-PROCEDURE-2660 is the newest one in this base, 0240 belongs to another row. On
-- this pilot branch the sequence has a gap, so the contiguity checks (test_migrations_263_upgrade, release_check) pass only on the
-- integrated train. GUARDED (db.GUARDED_MIGRATIONS): a database that recorded 0241 for another row gets this table from the start-up guard.
--
-- Additive only; empty until a system administrator opens a window. One row per window, kept after its end (who opened it, for whom, when
-- and how it ended); what was done in it stays where everything else is - audit_log, under the window's own user (`user_id`).
--   * user_id: the temporary product user (users.source = 'local') made with the window and deleted with it. No foreign key: a restore
--     replaces `users`, and this table is never in an archive (services/backup.NEVER_EXPORTED_TABLES) - it must not stand in its way.
--   * ends_at is written once. The two triggers are the last line: whatever the code above does, a window is never extended and an
--     ended one is never open again.
--   * seen_at: the latest time the product saw while the window was open, so a clock set back and a restart do not give time back.
--   * ended_reason 'startup': at start-up the window had not been seen for a long time (services/support_windows.close_stale_at_start).
-- Times are UTC ISO-8601 `...Z` text like every other table.

CREATE TABLE IF NOT EXISTS support_windows (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL UNIQUE,
  username      TEXT NOT NULL,
  name          TEXT NOT NULL,                  -- the installer (a person or a company), as the manager typed it
  duration      TEXT NOT NULL CHECK (duration IN ('2h', '1d', '1w')),
  live          INTEGER NOT NULL DEFAULT 0 CHECK (live IN (0, 1)),
  diagnostics   INTEGER NOT NULL DEFAULT 0 CHECK (diagnostics IN (0, 1)),
  opened_by     TEXT NOT NULL,
  opened_by_name TEXT NOT NULL,
  opened_at     TEXT NOT NULL,
  ends_at       TEXT NOT NULL,
  seen_at       TEXT NOT NULL,
  ended_at      TEXT,
  ended_by      TEXT,
  ended_by_name TEXT,
  ended_reason  TEXT CHECK (ended_reason IS NULL OR ended_reason IN ('time', 'manager', 'installer', 'sign_in_off', 'restored', 'startup'))
);
-- one open window at a time, also when two managers press at the same moment
CREATE UNIQUE INDEX IF NOT EXISTS idx_support_windows_open ON support_windows ((1)) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_support_windows_opened ON support_windows (opened_at);

CREATE TRIGGER IF NOT EXISTS support_windows_no_extension BEFORE UPDATE ON support_windows
WHEN NEW.ends_at > OLD.ends_at OR NEW.opened_at <> OLD.opened_at OR NEW.user_id <> OLD.user_id OR NEW.live > OLD.live OR NEW.diagnostics > OLD.diagnostics
BEGIN
  SELECT RAISE(ABORT, 'a support window is never extended or widened');
END;
CREATE TRIGGER IF NOT EXISTS support_windows_no_reopen BEFORE UPDATE ON support_windows
WHEN OLD.ended_at IS NOT NULL AND (NEW.ended_at IS NULL OR NEW.ended_at <> OLD.ended_at)
BEGIN
  SELECT RAISE(ABORT, 'an ended support window is never open again');
END;
-- Rollback: older code never reads the table (leave it). Its user is an ordinary product user without any permission to that code, so end
-- the open window before going back to an older version.
