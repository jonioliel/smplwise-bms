-- SELF-HEAL-2660 (docs/changes/SELF-HEAL-2660.md): self-healing cameras - the live state of every camera the policy is watching, and the
-- history "what the system tried by itself".
-- Number 0238, agreed in the lead's migration plan (2026-12-13): the 2.64 train holds 0234 (recording proof), 0235 (equipment register),
-- 0236 (shift handovers); RECORDING-CERT-2650 takes 0237, this file 0238, ALARM-PROCEDURE-2660 0239. If it is ever renumbered anyway,
-- change the literal "0238" in db.GUARDED_MIGRATIONS with it (tests/test_self_heal_2660.py checks that the guard list holds this file's
-- number). Every statement is IF NOT EXISTS, so the content runs harmlessly under any number.
-- Additive only: two new tables, no row of an existing table is touched.
--
-- self_heal_cameras: one row per camera the engine saw OFFLINE (a camera that is online has no row). Kept across restarts: an add-on
-- restart in the middle of an attempt finds the attempt and verifies it. All instants are UTC ISO-8601 (`...Z`).
--   state          offline (counting / waiting) | rebooting (a restart was sent, verify at verify_after) | escalated (gave up: ticket /
--                  notification; 24 hours later a camera still offline goes back to the normal path, so it can be handed over again)
--   episode_id     one continuous offline period (a new id when the camera went offline again)
--   dropped_at     the time of the FIRST health reading that showed the camera offline in this episode (the mass-outage correlation)
--   offline_since  the time of the first health reading of the current offline clock (a reading's own time, never a pass time; the
--                  clock restarts after a gap in readings and when a mass-outage / recorder-busy / recorder-offline / no-reading hold ends)
--   observed_at    the time of the last health reading that showed the camera offline (a reading is counted once)
--   readings       distinct health readings that showed the camera offline since offline_since (a restart needs at least 3)
--   attempts       restarts sent in this episode
--   hold_reason    why the engine is waiting (quiet_hours, site_cap, writes_off, mass_outage, ...), NULL = not held; on an escalated row
--                  `mass_outage` = handed over as part of a mass outage, `escalated_recently` = a repeat inside the 24 hours
--   seeded         1 = the row was created in the first pass after the feature was turned on or the process started: its first reading
--                  is the engine's time, not the camera's, so it is never part of the mass-outage correlation (judged one by one)
CREATE TABLE IF NOT EXISTS self_heal_cameras (
  camera_id       TEXT PRIMARY KEY,   -- cameras.id (no FK, like every other table that names a camera)
  recorder_id     TEXT,
  state           TEXT NOT NULL,
  episode_id      TEXT NOT NULL,
  dropped_at      TEXT NOT NULL,
  offline_since   TEXT NOT NULL,
  observed_at     TEXT NOT NULL,
  readings        INTEGER NOT NULL DEFAULT 1,
  attempts        INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TEXT,
  verify_after    TEXT,
  hold_reason     TEXT,
  escalated_at    TEXT,
  ticket_id       TEXT,
  seeded          INTEGER NOT NULL DEFAULT 0,
  updated_at      TEXT NOT NULL
);

-- self_heal_events: the history (append-only; pruned after 90 days by the engine). Codes only - the screen words them; no address,
-- user name, password, serial or MAC.
--   kind     reboot | not_recovered | recovered | escalated | held
--   result   reboot: sending | sent | refused | not_sent | timeout | unknown
--   reason   held: the hold reason; escalated: attempts | daily_cap | refused | mass_outage; reboot: the refusal / not-sent code
--   detail   escalated: the ticket outcome (created | absorbed | tickets_off | no_department | failed), `repeat` (an escalation in the
--            last 24 hours already notified: its notification is reopened quietly, nothing new is sent) or `mass` (handed over as part of a
--            mass outage: one notification for the recorder, no restart, no ticket)
--   mono / boot  the host's monotonic clock and boot id at the event: a restart counts against the limits while EITHER clock says it is
--            inside the window, so a wall-clock jump never shortens a wait or forgets a restart (the same boot only)
CREATE TABLE IF NOT EXISTS self_heal_events (
  id            TEXT PRIMARY KEY,
  at            TEXT NOT NULL,
  camera_id     TEXT NOT NULL,
  recorder_id   TEXT,
  episode_id    TEXT,
  kind          TEXT NOT NULL,
  result        TEXT,
  reason        TEXT,
  attempt       INTEGER,
  change_id     TEXT,               -- nvr_changes.id of a restart command
  ticket_id     TEXT,
  ticket_number INTEGER,
  detail        TEXT,
  mono          REAL,
  boot          TEXT
);
CREATE INDEX IF NOT EXISTS idx_self_heal_events_at ON self_heal_events(at);
CREATE INDEX IF NOT EXISTS idx_self_heal_events_camera ON self_heal_events(camera_id, kind, at);
CREATE INDEX IF NOT EXISTS idx_self_heal_events_recorder ON self_heal_events(recorder_id, kind);
-- Rollback: older code never reads the two tables (leave them; drop them to forget the history).
