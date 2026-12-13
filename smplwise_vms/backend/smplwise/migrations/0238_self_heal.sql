-- SELF-HEAL-2660 (docs/changes/SELF-HEAL-2660.md): self-healing cameras - the live state of every camera the policy is watching, and the
-- history "what the system tried by itself".
-- Number 0238 is PROVISIONAL: the 2.64 train holds 0234 (recording proof), 0235 (equipment register), 0236 (shift handovers) and the 2.65
-- recording certificates take the next free number (0236 / 0237 on their branch). Renumber at integration if another row merged a 0238
-- first. The number is in db.GUARDED_MIGRATIONS and every statement is IF NOT EXISTS, so the content runs harmlessly under any number.
-- Additive only: two new tables, no row of an existing table is touched.
--
-- self_heal_cameras: one row per camera the engine saw OFFLINE (a camera that is online has no row). Kept across restarts: an add-on
-- restart in the middle of an attempt finds the attempt and verifies it. All instants are UTC ISO-8601 (`...Z`).
--   state          offline (counting / waiting) | rebooting (a restart was sent, verify at verify_after) | escalated (gave up: ticket /
--                  notification; nothing more is tried until the camera comes back)
--   episode_id     one continuous offline period (a new id when the camera went offline again)
--   offline_since  when the engine first SAW the camera offline in this episode (never earlier than an observation)
--   observed_at    the last pass that saw the camera offline (a longer gap restarts the clock: unobserved time never counts)
--   attempts       restarts sent in this episode
--   hold_reason    why the engine is waiting although the threshold passed (quiet_hours, site_cap, writes_off, ...), NULL = not held
CREATE TABLE IF NOT EXISTS self_heal_cameras (
  camera_id       TEXT PRIMARY KEY,   -- cameras.id (no FK, like every other table that names a camera)
  recorder_id     TEXT,
  state           TEXT NOT NULL,
  episode_id      TEXT NOT NULL,
  offline_since   TEXT NOT NULL,
  observed_at     TEXT NOT NULL,
  attempts        INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TEXT,
  verify_after    TEXT,
  hold_reason     TEXT,
  escalated_at    TEXT,
  ticket_id       TEXT,
  updated_at      TEXT NOT NULL
);

-- self_heal_events: the history (append-only; pruned after 90 days by the engine). Codes only - the screen words them; no address,
-- user name, password, serial or MAC.
--   kind     reboot | not_recovered | recovered | escalated | held
--   result   reboot: sending | sent | refused | not_sent | timeout | unknown
--   reason   held: the hold reason; escalated: attempts | daily_cap | refused; reboot: the refusal / not-sent code
--   detail   escalated: the ticket outcome (created | absorbed | tickets_off | no_department | failed)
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
  detail        TEXT
);
CREATE INDEX IF NOT EXISTS idx_self_heal_events_at ON self_heal_events(at);
CREATE INDEX IF NOT EXISTS idx_self_heal_events_camera ON self_heal_events(camera_id, kind, at);
-- Rollback: older code never reads the two tables (leave them; drop them to forget the history).
