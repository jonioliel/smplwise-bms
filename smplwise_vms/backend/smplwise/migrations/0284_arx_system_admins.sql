-- ARX-SYSTEM-ADMIN-2860 (docs/changes/ARX-SYSTEM-ADMIN-2860.md): which Arx-only users an administrator of the home system made system
-- administrators, here on this installation.
--   appointed  the role binding `binding_id` counts. A `system_admin` binding of an Arx-only user without this row grants nothing.
--   held       a restore brought the role for somebody who did not hold it here: the binding was ended and waits for a decision. Also a person of
--              the home system and a group (`kind`), when an Arx-only user restored.
-- Never exported and never read from an archive (services/backup.NEVER_EXPORTED_TABLES). Rollback: an older version ignores the table and
-- grants an Arx-only user nothing for that role.
--
-- 0285 on its branch; the train of 2.86 gave 0284. Guarded: db.GUARDED_MIGRATIONS.

CREATE TABLE IF NOT EXISTS arx_system_admins (
  user_id    TEXT PRIMARY KEY,                                                  -- the group's id with kind = 'group'
  kind       TEXT NOT NULL DEFAULT 'user' CHECK (kind IN ('user', 'group')),
  state      TEXT NOT NULL CHECK (state IN ('appointed', 'held')),
  binding_id TEXT,
  by_user    TEXT,
  at         TEXT NOT NULL,
  CHECK (state = 'held' OR binding_id IS NOT NULL)
);
