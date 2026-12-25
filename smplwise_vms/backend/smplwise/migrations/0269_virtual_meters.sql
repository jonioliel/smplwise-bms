-- VIRTUAL-METER-2810 (docs/changes/VIRTUAL-METER-2810.md): a sum of electricity meters with a name and a place.
--   energy_virtual_meters  one row for each. It has no readings of its own: every number is computed from its meters when it is asked for.
--                          building_id, floor_id: where it is shown; floor_id NULL = the whole building, both NULL = no place.
--                          formula_json: the tree of an account's formula (services/energy_formula.py), over meter ids.
--                          source_kind, source_ref: the offer it was made from; the meters that fit it later are asked about.
--                          known_json: meters that fit it and were left out on purpose; nobody is asked about them again.
--                          formula_changed_at: when its meters were last changed; NULL = never since it was made.
-- No foreign keys: a removed meter stays inside the sum as a missing one, and a removed floor leaves the sum without a place.
-- Number 0269 is provisional (0266 to 0268 are of 2.80). Guarded in db.py, so a renumbering never skips the table.
-- Backup: it travels with the electricity tables (services/energy_backup.MAIN_TABLES).
-- Rollback: an older version ignores the table.

CREATE TABLE IF NOT EXISTS energy_virtual_meters (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL,
  building_id        TEXT,
  floor_id           TEXT,
  formula_json       TEXT NOT NULL,
  source_kind        TEXT CHECK (source_kind IN ('unit_type', 'floor', 'main_minus_units')),
  source_ref         TEXT,
  known_json         TEXT NOT NULL DEFAULT '[]',
  revision           INTEGER NOT NULL DEFAULT 1,
  created_by         TEXT,
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  formula_changed_at TEXT,
  formula_changed_by TEXT
);
