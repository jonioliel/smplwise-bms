-- FLOOR-SUBAREAS-2850 (docs/changes/FLOOR-SUBAREAS-2850.md): a level of our own between a floor of the home platform and its rooms.
--   floor_sub_areas   a named part of one floor. `position` NULL: in the order of the number in its name
--   area_sub_areas    a room is in one of them at most (the key). `area_name`: the last name we saw, to say which room it was once it is gone;
--                     `position` NULL: in the order of the number in the room's name; `detached_seen_at`: somebody read that the room left its
--                     floor, so it is not told again until the room was back and left once more
-- The platform's floors and rooms are deleted and written again on every sync, so they are kept here by id with no reference to those tables.
-- Nothing here is removed by itself: a room that moved to another floor keeps its row, which counts again when the room is back.
-- Rollback: an older version ignores both tables.

CREATE TABLE IF NOT EXISTS floor_sub_areas (
  id          TEXT PRIMARY KEY,
  ha_floor_id TEXT NOT NULL,
  name        TEXT NOT NULL,
  position    INTEGER,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_floor_sub_areas_name ON floor_sub_areas (ha_floor_id, name);

CREATE TABLE IF NOT EXISTS area_sub_areas (
  area_id     TEXT PRIMARY KEY,
  sub_area_id TEXT NOT NULL REFERENCES floor_sub_areas(id) ON DELETE CASCADE,
  area_name   TEXT NOT NULL,
  position    INTEGER,
  detached_seen_at TEXT,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT
);
CREATE INDEX IF NOT EXISTS idx_area_sub_areas_sub ON area_sub_areas (sub_area_id);
