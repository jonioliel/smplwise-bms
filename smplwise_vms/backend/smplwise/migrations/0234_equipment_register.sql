-- SITE-HANDOVER-2640 (docs/changes/SITE-HANDOVER-2640.md): the equipment register - what the installer records per device for the
-- handover report and the yearly service visit. One row per device that has something recorded; no row = nothing recorded.
--   device_kind     'camera' (cameras.id) | 'recorder' (recorders.id) | 'station' (an intercom station id of the served copy)
--   installed_on    the local install date, YYYY-MM-DD; NULL = not recorded
--   warranty_until  the last local day of the warranty, YYYY-MM-DD; NULL = not recorded (an orange health notice
--                   `handover.warranty_notice_days` before it, services/health_report.py)
--   supplier_note   supplier or invoice note, at most 200 characters (free text typed by the installer)
--   serial          the serial number TYPED by the installer, at most 64 characters. Private data: shown only to whoever may
--                   edit the register, printed in the handover PDF only when the copy's setting allows it, never written to the
--                   audit log (the audit row says only that it changed). Arx itself still never stores a serial it reads from a
--                   device (CR-024: those are hashed into device_fingerprint).
-- Number 0234: the next free number on release/2631-all and on every open 2.64 branch (0233_system_note_keys.sql); renumber at the train
-- if another branch took it - the file is guarded (db.GUARDED_MIGRATIONS): a database that recorded this number for another migration
-- still gets the table at start-up (Database.ensure_migration_objects), whatever order the branches were installed in.
-- Additive only: a new table, no row of an existing table is touched. Rollback: older code never reads the table (leave it; drop it to
-- forget the register).

CREATE TABLE IF NOT EXISTS equipment_register (
  device_kind    TEXT NOT NULL CHECK (device_kind IN ('camera', 'recorder', 'station')),
  device_id      TEXT NOT NULL,
  installed_on   TEXT,
  warranty_until TEXT,
  supplier_note  TEXT,
  serial         TEXT,
  updated_at     TEXT NOT NULL,
  updated_by     TEXT,
  PRIMARY KEY (device_kind, device_id)
);
CREATE INDEX IF NOT EXISTS idx_equipment_register_warranty ON equipment_register(warranty_until);
