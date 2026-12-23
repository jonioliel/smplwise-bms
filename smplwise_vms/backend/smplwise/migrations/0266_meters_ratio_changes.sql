-- METERS-RATIO-2790 (docs/changes/METERS-RATIO-2790.md): the transformer ratio of a meter that goes on counting is corrected from a date on.
-- Stored readings are never rewritten and no bill is touched: a counter life goes on being counted with the ratio it began with, and what is
-- read is brought to the right ratio when it is read (services/meter_ratio.py), as a calibration is.
--   energy_meter_ratio_changes   "from local midnight of effective_date on the ratio is `ratio`", for one counter life. A later correction from
--                                an earlier date takes the place of the ones after it: they are voided, never edited or deleted.
--   energy_meter_epochs.ratio    (0261) also of the life that is still open, from its first correction on: the ratio it began with.
--   energy_meter_epochs.counted  what the readings of the life are multiplied by before they are stored, where it is not `ratio`: a meter that
--                                replaces a corrected one is counted on the scale of the one before it (NULL = `ratio`).
--   energy_meter_epochs.before_quarter_wh, before_day_wh   what the quarter hour and the local day of started_at held when the life began: the part
--                                of the meters before it, on the scale it is stored with. NULL = not known (a replacement from before this column),
--                                which is not 0. before_estimated = 1: worked out later, without the readings of that quarter hour.
--   energy_meter_calibrations.ratio   the ratio at effective_from when the calibration was saved, for a meter whose ratio had been corrected: its
--                                offset is energy at that ratio. NULL = the ratio the life began with.
-- Rollback: once a ratio was corrected, only by restoring the backup taken before the upgrade. The older version would go on multiplying the counter by
-- the ratio of now, on a counter life that is counted with the ratio it began with, and would take the difference for consumption. As long as no
-- ratio was corrected, leave the table and the columns: the older version ignores them and counts as before.
CREATE TABLE IF NOT EXISTS energy_meter_ratio_changes (
  id              TEXT PRIMARY KEY,
  meter_id        TEXT NOT NULL REFERENCES energy_meters(id) ON DELETE CASCADE,
  epoch_id        TEXT NOT NULL,                 -- the counter life it belongs to
  effective_date  TEXT NOT NULL,                 -- YYYY-MM-DD, local
  effective_from  TEXT NOT NULL,                 -- UTC ISO of that local midnight
  ratio           REAL NOT NULL CHECK (ratio > 0 AND ratio <= 10000),
  ratio_before    REAL NOT NULL,                 -- what was in force on that date until now (shown with the correction)
  note            TEXT,
  created_by      TEXT,
  created_at      TEXT NOT NULL,
  voided_at       TEXT,
  voided_by       TEXT,
  void_reason     TEXT
);
CREATE INDEX IF NOT EXISTS idx_energy_ratio_changes_meter ON energy_meter_ratio_changes (meter_id, effective_from);

ALTER TABLE energy_meter_calibrations ADD COLUMN ratio REAL;

-- The column is of 0261. In a database where another file had that number it is not there yet, and the statement below needs it; where it is, the
-- guard leaves this line out (db.GUARDED_MIGRATIONS).
ALTER TABLE energy_meter_epochs ADD COLUMN ratio REAL;
ALTER TABLE energy_meter_epochs ADD COLUMN counted REAL;
ALTER TABLE energy_meter_epochs ADD COLUMN before_quarter_wh INTEGER;
ALTER TABLE energy_meter_epochs ADD COLUMN before_day_wh INTEGER;
ALTER TABLE energy_meter_epochs ADD COLUMN before_estimated INTEGER NOT NULL DEFAULT 0;

-- A counter life that was replaced before there were ratios (2.77 and older) had none. A replacement writes the ratio of the life it closes since
-- 2.78, so an empty one with a life after it is from before; read as "the ratio of the meter" it would take the ratio of a later meter.
UPDATE energy_meter_epochs SET ratio = 1
 WHERE ratio IS NULL AND ended_at IS NOT NULL
   AND EXISTS (SELECT 1 FROM energy_meter_epochs later WHERE later.meter_id = energy_meter_epochs.meter_id AND later.started_at > energy_meter_epochs.started_at);
