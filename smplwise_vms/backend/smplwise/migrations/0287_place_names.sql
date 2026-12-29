-- RENAME-PLACES-2860 (docs/changes/RENAME-PLACES-2860.md): a name of our own for a floor or a room of the home platform.
--   place_names    by the id of the place. `source_name`: the platform's name when ours was given, to tell that it changed there since
--   source_name    of a floor / a room: the platform's name where `name` is ours; NULL where `name` is the platform's
-- The platform's floors and rooms are deleted and written again on every sync, which then puts the names back (services/place_names.settle), so
-- there is no reference to those tables. A place that is gone keeps its name for when it is back.
-- Rollback: an older version writes the platform's names into the two tables and ignores the rest.

CREATE TABLE IF NOT EXISTS place_names (
  kind        TEXT NOT NULL CHECK (kind IN ('floor', 'area')),
  place_id    TEXT NOT NULL,
  name        TEXT NOT NULL,
  source_name TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT,
  PRIMARY KEY (kind, place_id)
);
ALTER TABLE ha_floors ADD COLUMN source_name TEXT;
ALTER TABLE ha_areas ADD COLUMN source_name TEXT;
