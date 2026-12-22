-- PAGE-ACCESS-2770 (owner approval 2026-12-22, docs/changes/PAGE-ACCESS-2770-CONTRACT.md): the page choice and the recorder choice of a
-- user or of a role. One row per subject; no row = as before (every page by permission, every recorder). The choice only narrows what
-- the bindings give (services/page_access.py): it is never a grant, and a system administrator is never limited by it.
--   mode                      perm (by permission) | only (the pages of open_json) | except (all but the pages of closed_json)
--   home, views_json          the page the person lands on; the saved views (ids) he is limited to, [] = no limit
--   rec_mode, rec_all_json    all: one line of rights {live, rec, exp} for every recorder, a new one included
--   rec_each_json             list: a line of rights for each recorder id, "other" = the cameras without a recorder; a missing one is closed
--   decided_*_json            the pages / recorders that existed when the row was saved: what is not in them is "new, not decided"
--   extra_role_id             the custom role the "add permission" button made for this user, NULL = none
-- Backup: travels with the access tables (services/backup.ACCESS_TABLES); an archive from before this migration restores no row.
-- Rollback: leave the table, the older version does not read it. NOTE: the older version then shows a limited person everything his
-- permissions give, exactly as before 2.77.

CREATE TABLE IF NOT EXISTS page_access (
  subject_kind           TEXT NOT NULL CHECK (subject_kind IN ('user', 'role')),
  subject_id             TEXT NOT NULL,
  mode                   TEXT NOT NULL CHECK (mode IN ('perm', 'only', 'except')),
  open_json              TEXT NOT NULL DEFAULT '[]',
  closed_json            TEXT NOT NULL DEFAULT '[]',
  home                   TEXT NOT NULL DEFAULT '',
  views_json             TEXT NOT NULL DEFAULT '[]',
  rec_mode               TEXT NOT NULL DEFAULT 'all' CHECK (rec_mode IN ('all', 'list')),
  rec_all_json           TEXT NOT NULL DEFAULT '{"live":true,"rec":true,"exp":true}',
  rec_each_json          TEXT NOT NULL DEFAULT '{}',
  decided_pages_json     TEXT NOT NULL DEFAULT '[]',
  decided_recorders_json TEXT NOT NULL DEFAULT '[]',
  extra_role_id          TEXT,
  revision               INTEGER NOT NULL DEFAULT 1,
  updated_at             TEXT NOT NULL,
  updated_by             TEXT NOT NULL,
  PRIMARY KEY (subject_kind, subject_id)
);
