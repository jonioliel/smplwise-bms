-- WALL-ROOMS-2630 (docs/changes/WALL-ROOMS-2630.md; owner approval of CAMWALL-REDESIGN-2630 open question 1, "rooms in the area
-- tree"): the room of a camera chosen BY HAND. The automatic room is never stored: services/camera_rooms.py works it out on every read
-- (the area of the camera's home-platform camera entity, or the area chosen when a camera without a recorder was added).
--   area_id  a home-platform area id (ha_areas.area_id, plain text like spatial_zones.ha_area_id and home_area_links.area_id);
--            NULL = "no room", chosen by hand. No row = the automatic room. A row whose area left the home platform is ignored on read
--            (the automatic room answers again), as 0187 ignores a dangling row.
-- Number 0232: the next free number on release/2620-all and on every open 2.62 / 2.63 branch (0231_access_grant_hold_reason.sql);
-- renumber at the train if another branch took it (the content does not depend on the number).
-- Additive only: a new table, no row of an existing table is touched. Rollback: older code never reads the table (leave it; drop it to
-- forget the choices).

CREATE TABLE IF NOT EXISTS camera_rooms (
  camera_id  TEXT PRIMARY KEY,   -- cameras.id (no FK, like every other table that names a camera)
  area_id    TEXT,               -- the room chosen by hand; NULL = "no room" chosen by hand
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
