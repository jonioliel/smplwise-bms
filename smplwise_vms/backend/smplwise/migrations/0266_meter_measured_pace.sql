-- METER-LEVEL-MEMORY-2800 (docs/changes/METER-LEVEL-MEMORY-2800.md): a meter that measured more than its limit allows.
--   measured_kw / measured_lph  the highest pace the readings proved since the limit was set, above it. NULL = none.
--   measured_at                 since when.
-- Written by the samplers (services/meter_limits.py), cleared when a person sets the limit.
-- Guarded: db.GUARDED_MIGRATIONS. The number is temporary until the order of release is set.
-- Backup: columns of tables that travel with electricity and with water already.
-- Rollback: an older version ignores the columns.

ALTER TABLE energy_meters ADD COLUMN measured_kw REAL;
ALTER TABLE energy_meters ADD COLUMN measured_at TEXT;
ALTER TABLE water_meters ADD COLUMN measured_lph REAL;
ALTER TABLE water_meters ADD COLUMN measured_at TEXT;
