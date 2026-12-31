-- SCHEDULE-AREA-TARGET-2850 (docs/changes/SCHEDULE-AREA-TARGET-2850.md): a schedule on a whole floor, sub-area or room. The scheduler component
-- keeps one action with the target's id; who it acts for is worked out here when it acts. Floor, room and sub-area ids are plain text without a
-- foreign key: the home platform deletes and rewrites its floors and rooms. 0283 is the sub-areas'. Rollback: an older version ignores the tables.
--
-- 0284 and then 0286 on its branches. Guarded: db.GUARDED_MIGRATIONS. IF NOT EXISTS: a database that ran a branch has the tables under another number.

-- one saved target. It is never changed: saving another place, kind or action writes a new row, so the rights it acts with (saved_by) are always
-- those of the person who chose the place
CREATE TABLE IF NOT EXISTS schedule_targets (
  id                 TEXT PRIMARY KEY,          -- random; the only thing the component holds
  schedule_id        TEXT,                      -- the component's id; NULL until its answer arrived
  slots_json         TEXT NOT NULL,             -- what each slot does, in order: "on" | "off" | {"do": "on", "climate": {...}}
  saved_by           TEXT NOT NULL,
  saved_by_username  TEXT,
  saved_at           TEXT NOT NULL,
  left_json          TEXT                       -- a schedule that runs once and was deleted or turned off: {"item", "at", "listed"}, to know whether its hour was missed
);
CREATE INDEX IF NOT EXISTS idx_schedule_targets_schedule ON schedule_targets (schedule_id);

CREATE TABLE IF NOT EXISTS schedule_target_places (
  target_id        TEXT NOT NULL REFERENCES schedule_targets(id) ON DELETE CASCADE,
  kind             TEXT NOT NULL CHECK (kind IN ('floor', 'sub_area', 'area')),
  place_id         TEXT NOT NULL,
  name_when_saved  TEXT,                        -- for the words "this place was deleted" only
  PRIMARY KEY (target_id, kind, place_id)
);

-- the kinds are checked in the code (services/schedule_targets.KINDS), so a new one needs no migration
CREATE TABLE IF NOT EXISTS schedule_target_kinds (
  target_id  TEXT NOT NULL REFERENCES schedule_targets(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  PRIMARY KEY (target_id, kind)
);

-- taken out by hand, by the registry id: it survives a rename and a move to another room of the same place
CREATE TABLE IF NOT EXISTS schedule_target_excluded (
  target_id           TEXT NOT NULL REFERENCES schedule_targets(id) ON DELETE CASCADE,
  registry_id         TEXT NOT NULL,
  name_when_excluded  TEXT,
  PRIMARY KEY (target_id, registry_id)
);

-- who was in the target when it was last looked at: what "joined on" is shown from. Never a source of what is sent.
CREATE TABLE IF NOT EXISTS schedule_target_members (
  target_id    TEXT NOT NULL REFERENCES schedule_targets(id) ON DELETE CASCADE,
  registry_id  TEXT NOT NULL,                   -- the entity id for an entity that has no registry row
  entity_id    TEXT NOT NULL,
  joined_at    TEXT NOT NULL,
  first        INTEGER NOT NULL DEFAULT 0 CHECK (first IN (0, 1)),   -- there when the target was saved
  left_at      TEXT,
  PRIMARY KEY (target_id, registry_id)
);

-- one row per run, written in the transaction that queues its calls, so the same start is never sent twice - also after a restart
CREATE TABLE IF NOT EXISTS schedule_target_runs (
  target_id    TEXT NOT NULL,
  slot         INTEGER NOT NULL,                -- -1: not a run, the managers were told that the place of the schedule is not known
  started_at   TEXT NOT NULL,                   -- the planned start of the slot, not the time of the message
  schedule_id  TEXT,
  bulk_id      TEXT,
  result       TEXT NOT NULL,                   -- sent | nothing | gone | refused | too_many | busy | late | later | before_save | unsure
  detail_json  TEXT,
  created_at   TEXT NOT NULL,
  PRIMARY KEY (target_id, slot, started_at)
);
CREATE INDEX IF NOT EXISTS idx_schedule_target_runs_schedule ON schedule_target_runs (schedule_id, started_at);
