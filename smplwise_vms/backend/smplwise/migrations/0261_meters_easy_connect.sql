-- METERS-EASY-CONNECT-2780 (docs/changes/METERS-EASY-CONNECT-2780.md): what connecting several meters at once stores.
--   ratio               the current-transformer ratio of a meter that counts on the secondary side (400/5 = 80). Every reading is
--                       multiplied by it when it is taken (services/energy_sampler.py), so all stored energy is the real energy.
--                       1 = no ratio, exactly as before for every meter that exists.
--                       energy_meter_epochs.ratio: the ratio of a counter life that ended (its readings were taken with it), written when the
--                       meter is replaced; NULL = the ratio of the meter.
--   is_main             1 = a main or feeder meter: the meters behind it are counted by it too, so a sum never takes both.
--   floor_id, unit_id   the place in the building: floors.id and tenant_units.id, the keys of the tenants module. NULL unit = a shared
--                       meter (a lift, the stairs), a normal state. No foreign key: a removed or merged unit is followed when read
--                       (services/meter_places.py), and a project restored without its units still restores its meters.
--   energy_meter_sensors  the other measurements of the same meter: power, voltage, current ... of the whole meter or of a phase, the
--                       time-of-use registers and the sensor that tells when the meter was last read. slot: '' = the whole meter;
--                       1 2 3 n = a phase; 12 23 31 = between phases; for a tariff register, its name.
-- Guarded: db.GUARDED_MIGRATIONS (the number was set by the order of release).
-- Backup: energy_meter_sensors travels with the electricity tables (services/energy_backup.MAIN_TABLES).
-- Rollback: an older version ignores the columns and the table. NOTE: it then reads a meter with a ratio on its secondary scale again.

ALTER TABLE energy_meters ADD COLUMN ratio REAL NOT NULL DEFAULT 1 CHECK (ratio > 0 AND ratio <= 10000);
ALTER TABLE energy_meter_epochs ADD COLUMN ratio REAL;
ALTER TABLE energy_meters ADD COLUMN is_main INTEGER NOT NULL DEFAULT 0 CHECK (is_main IN (0, 1));
ALTER TABLE energy_meters ADD COLUMN floor_id TEXT;
ALTER TABLE energy_meters ADD COLUMN unit_id TEXT;
ALTER TABLE water_meters ADD COLUMN floor_id TEXT;
ALTER TABLE water_meters ADD COLUMN unit_id TEXT;

CREATE TABLE IF NOT EXISTS energy_meter_sensors (
  meter_id    TEXT NOT NULL REFERENCES energy_meters(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('power', 'reactive_power', 'apparent_power', 'power_factor', 'voltage', 'current', 'frequency',
                                            'energy_import', 'energy_export', 'tariff', 'diagnostics')),
  slot        TEXT NOT NULL DEFAULT '',
  source_ref  TEXT NOT NULL,
  PRIMARY KEY (meter_id, role, slot)
);
