-- SITE-HANDOVER-2640 (docs/changes/SITE-HANDOVER-2640.md): the equipment register - what the installer records per device for the
-- handover report and the yearly service visit. One row per device that has something recorded; no row = nothing recorded.
--   device_kind     'camera' (cameras.id) | 'recorder' (recorders.id) | 'station' (an intercom station id of the served copy)
--   installed_on    the local install date, YYYY-MM-DD; NULL = not recorded
--   warranty_until  the last local day of the warranty, YYYY-MM-DD; NULL = not recorded (an orange health notice
--                   `handover.warranty_notice_days` before it, services/health_report.py)
--   supplier_note   supplier or invoice note, at most 200 characters (free text typed by the installer)
--   serial          the serial number TYPED by the installer, at most 64 characters; when set it wins over device_serial
--   device_serial   the serial Arx read from the device on its read-only discovery path (owner decision 2026-12-12, CR-024
--                   section 7.4: Hikvision recorder deviceInfo, the camera behind a Hikvision channel, Provision GetDeviceInfo
--                   <sn>), at most 128 characters; written by discovery only, never by a person
--   device_serial_at  when the device last reported that value (refreshed at most hourly while unchanged)
--   updated_at      when a person last changed the typed fields; NULL = nothing typed (a row may hold only device_serial)
-- Both serials are private data: answered only to whoever may edit the register, printed in the handover PDF only when the copy's
-- setting allows it, never logged and never written to the audit log (the audit row says only that the typed serial changed).
-- device_fingerprint (CR-024) stays the keyed hash used for identity.
-- Number 0235: 0234 on the pilot branch; RELEASE-2640-ALL renumbered it because RECORDING-PROOF-2640 took 0234 in the same train
-- (0234_recording_proof.sql). Both numbers are guarded (db.GUARDED_MIGRATIONS): a database that ran this file as 0234 (the pilot)
-- skips the recording proof's 0234, runs this one again harmlessly (IF NOT EXISTS) and gets recording_proof_days from the start-up
-- guard (Database.ensure_migration_objects); a database that recorded 235 for anything else still gets this table the same way.
-- Additive only: a new table, no row of an existing table is touched. Rollback: older code never reads the table (leave it; drop it to
-- forget the register).

CREATE TABLE IF NOT EXISTS equipment_register (
  device_kind      TEXT NOT NULL CHECK (device_kind IN ('camera', 'recorder', 'station')),
  device_id        TEXT NOT NULL,
  installed_on     TEXT,
  warranty_until   TEXT,
  supplier_note    TEXT,
  serial           TEXT,
  device_serial    TEXT,
  device_serial_at TEXT,
  updated_at       TEXT,
  updated_by       TEXT,
  PRIMARY KEY (device_kind, device_id)
);
CREATE INDEX IF NOT EXISTS idx_equipment_register_warranty ON equipment_register(warranty_until);
