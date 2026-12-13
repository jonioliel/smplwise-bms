-- ALARM-PROCEDURE-2660 (idea 4 "alarm procedure for the operator", stage 1; docs/changes/ALARM-PROCEDURE-2660.md).
-- Number 0239 by the lead's plan for the 2.65 / 2.66 rows (13.12): 0237 RECORDING-CERT-2650, 0238 SELF-HEAL-2660, 0239 this row (after
-- the 2.64 train's 0234 recording proof, 0235 equipment register, 0236 shift handovers). GUARDED (db.GUARDED_MIGRATIONS, tested): a
-- database that recorded 0239 for another row gets these tables and columns from the start-up guard whatever schema_migrations says,
-- and an ADD COLUMN that is already there is skipped. A database that ran this row's unmerged pilot (numbered 0238 then) is NOT
-- supported: that pilot was never installed anywhere (re-review RM1). On this pilot branch the sequence has a gap
-- (0234..0238 belong to other rows): the contiguity checks (test_migrations_263_upgrade, release_check) pass only on the integrated train.
--
-- Additive only. Nothing here is written while `incident.enabled` is off, and the checklist / assignment / classification rules apply
-- only while `incident.procedures.enabled` is on (both "false" by default, services/incidents.py SETTINGS).
--   * incident_procedures: the procedure templates an administrator edited - an override of a built-in procedure (builtin_key = the
--     incident type it serves) or a custom procedure (builtin_key NULL, chosen by hand). An unedited built-in has no row: its text is in
--     code (services/incident_procedures.py) and follows the reader's language.
--   * incident_checklist: the steps of ONE incident, copied from its procedure when the incident opened (or when an operator changed the
--     procedure), and who ticked each step when (UTC). A later template edit never changes an incident that is already open.
--   * incident_log: the handling the chain shows beside incident_steps (assigned / unassigned / a step ticked or unticked / the
--     procedure set). incident_steps keeps its CHECK list unchanged (no table rebuild).
--   * incidents: the incident type, the procedure it runs, the assignee, and the classification of the closing.
-- Times are UTC ISO-8601 `...Z` text like every other incident column.

CREATE TABLE IF NOT EXISTS incident_procedures (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  builtin_key  TEXT CHECK (builtin_key IS NULL OR builtin_key IN ('intrusion', 'fire', 'door_forced', 'door_held', 'panic', 'device_offline', 'general')),
  note         TEXT NOT NULL DEFAULT '',
  steps_json   TEXT NOT NULL,                 -- [{id, kind: check|call, required, text, hint, contact: {name, phone, ref} | null}]
  active       INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  is_default   INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),  -- a built-in put back to its default: the row stays, so the
                                                                         -- revision only ever grows (review L3: no ABA after a reset)
  revision     INTEGER NOT NULL DEFAULT 1,
  created_by   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_by   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_incident_procedures_builtin ON incident_procedures (builtin_key) WHERE builtin_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS incident_checklist (
  incident_id      TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  step_id          TEXT NOT NULL,
  pos              INTEGER NOT NULL,
  kind             TEXT NOT NULL CHECK (kind IN ('check', 'call')),
  required         INTEGER NOT NULL CHECK (required IN (0, 1)),
  text             TEXT NOT NULL,             -- as written; a built-in step keeps its Hebrew here and its catalogue key in text_key
  text_key         TEXT,
  hint             TEXT NOT NULL DEFAULT '',
  contact_name     TEXT,
  contact_key      TEXT,                      -- a built-in contact's catalogue key (the name follows the reader's language)
  contact_phone    TEXT,
  contact_ref      TEXT,                      -- where an administrator copied the contact from (e.g. emergency:<id>); never read back
  done_at          TEXT,
  done_by          TEXT,
  done_by_user_id  TEXT,
  PRIMARY KEY (incident_id, step_id)
);

CREATE TABLE IF NOT EXISTS incident_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  incident_id   TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  at            TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('assigned', 'unassigned', 'step_done', 'step_undone', 'procedure_set', 'type_raised')),
  actor         TEXT,
  actor_user_id TEXT,
  ref_id        TEXT,                         -- the step id / the assignee's user id / the procedure id / the raised type
  text          TEXT,                         -- the step text / the assignee's name / the procedure name at that moment
  text_key      TEXT,
  reason        TEXT,                         -- procedure_set: why the procedure was changed while required steps were open
  meta_json     TEXT,                         -- procedure_set / type_raised: {from, open_required | added}
  after_step    INTEGER NOT NULL DEFAULT 0    -- the newest incident_steps.id when written: the chain's order inside one second
);
CREATE INDEX IF NOT EXISTS idx_incident_log_incident ON incident_log (incident_id, at);

ALTER TABLE incidents ADD COLUMN incident_type TEXT;
ALTER TABLE incidents ADD COLUMN procedure_id TEXT;
ALTER TABLE incidents ADD COLUMN procedure_name TEXT;
ALTER TABLE incidents ADD COLUMN procedure_note TEXT;
ALTER TABLE incidents ADD COLUMN assignee_user_id TEXT;
ALTER TABLE incidents ADD COLUMN assignee_name TEXT;
ALTER TABLE incidents ADD COLUMN assigned_at TEXT;
ALTER TABLE incidents ADD COLUMN classification TEXT CHECK (classification IS NULL OR classification IN ('real', 'false_alarm', 'test', 'technical_fault'));
ALTER TABLE incidents ADD COLUMN override_reason TEXT;
CREATE INDEX IF NOT EXISTS idx_incidents_assignee ON incidents (assignee_user_id, status) WHERE assignee_user_id IS NOT NULL;
-- Rollback: older code never reads the new tables or columns (leave them); the settings key incident.procedures.enabled is ignored.
