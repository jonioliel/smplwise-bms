-- RECORDING-PROOF-2640 (docs/changes/RECORDING-PROOF-2640.md): the nightly recording proof. PROVISIONAL number 0234 - renumber at
-- integration if another branch merged a 0234 first; the content does not depend on the number.
--
-- One row per camera and checked local day (the installation's zone): how much of that day the recorder holds, the gaps longer than the
-- threshold of that night, and how many days back the recorder keeps recordings against the required target. Read-only results of read-only
-- device queries (record search, day list, oldest recording); never a recording, an address or a credential. The rows are the evidence of the
-- monthly certificate, so they are kept 400 days (services/recording_proof.py prunes older rows).
--
--   gap_state        ok | gap | unknown            (unknown: the answer was partial or the recorder could not be read - never "no gaps")
--   retention_state  ok | below | unknown
--   expect           continuous | events          (events: gaps are not judged, only a day with no recording at all)
--   gaps_json        [[start UTC ISO, end UTC ISO], ...] the gaps longer than gap_min (at most 48 kept)
-- Rollback: additive only (one new table); older code ignores it.

CREATE TABLE recording_proof_days (
  camera_id        TEXT NOT NULL,
  day              TEXT NOT NULL,
  recorder_id      TEXT NOT NULL DEFAULT '',
  expect           TEXT NOT NULL DEFAULT 'events' CHECK (expect IN ('continuous', 'events')),
  gap_state        TEXT NOT NULL CHECK (gap_state IN ('ok', 'gap', 'unknown')),
  retention_state  TEXT NOT NULL CHECK (retention_state IN ('ok', 'below', 'unknown')),
  coverage         TEXT NOT NULL DEFAULT 'unknown',
  day_s            INTEGER NOT NULL DEFAULT 0,
  recorded_s       INTEGER,
  gap_s            INTEGER,
  longest_gap_s    INTEGER,
  gaps_json        TEXT NOT NULL DEFAULT '[]',
  days_kept        REAL,
  days_source      TEXT NOT NULL DEFAULT '',
  oldest_at        TEXT,
  target_days      INTEGER NOT NULL,
  gap_min          INTEGER NOT NULL,
  error            TEXT,
  attempts         INTEGER NOT NULL DEFAULT 1,
  checked_at       TEXT NOT NULL,
  PRIMARY KEY (camera_id, day)
);
CREATE INDEX idx_recording_proof_days_day ON recording_proof_days (day);
