-- SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md, section 11): the shift area - teams, who works when, absences, swaps, events.
--
-- Number 0270 in the trial tree of 2.82 (0271 on its branch), guarded in db.py. Additive only: new tables, every statement is IF NOT EXISTS, no row of an existing table is
-- touched. Rollback: older code never reads them (leave them; drop them to forget the plan).
--
-- shift_teams: scope_type 'installation' ('*') or 'building'; kinds_json the alert kinds the team takes; take_minutes NULL = the setting.
-- shift_members: a person of a team; user_name as it was, for the history of a person who is gone; left_at NULL while in the team.
-- shift_patterns: one version of the hours, numbers, days and order, in force from from_day (a local date) until the next version. body_json is
--   {parts, order, rotate_days, days, anchor_day}. The people of a day are computed from it (services/shifts/rotation.py) and never stored.
-- shift_slots: a number changed for one slot. shift_slot_people: a person added to one slot or dropped from it. day = the local date it starts on.
-- shift_absences: from_day..to_day, local dates. A slot that ended before created_at, or started after cancelled_at, is not covered.
-- shift_swaps: at most one waiting request for a person in a slot. "expired" is computed: waiting, and the slot has started.
-- shift_events: day and part = the slot in which it happened, NULL between two slots.
--   request_id = the key the screen gave a new event, so a second press does not record it twice;
--   updated_at / updated_by: the last change of what it says (closing and opening it again are not that).
-- shift_handover_events: the events that were still open when a handover was written (of the site, or of a team).
-- shift_team_handovers: the end of a team's shift - who, when, the words for the next shift; handover_id = the site's handover written with it, or NULL.
-- Instants are UTC ISO ('...Z').

CREATE TABLE IF NOT EXISTS shift_teams (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  scope_type      TEXT NOT NULL CHECK (scope_type IN ('installation', 'building')),
  scope_id        TEXT NOT NULL,
  kinds_json      TEXT NOT NULL DEFAULT '[]',
  manager_user_id TEXT NOT NULL,
  backup_user_id  TEXT,
  take_minutes    INTEGER,
  revision        INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL,
  created_by      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  closed_at       TEXT
);

CREATE TABLE IF NOT EXISTS shift_members (
  team_id   TEXT NOT NULL,
  user_id   TEXT NOT NULL,
  user_name TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  left_at   TEXT,
  PRIMARY KEY (team_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_shift_members_user ON shift_members(user_id);

CREATE TABLE IF NOT EXISTS shift_patterns (
  team_id    TEXT NOT NULL,
  from_day   TEXT NOT NULL,
  body_json  TEXT NOT NULL,
  created_at TEXT NOT NULL,
  created_by TEXT NOT NULL,
  PRIMARY KEY (team_id, from_day)
);

CREATE TABLE IF NOT EXISTS shift_slots (
  team_id TEXT NOT NULL,
  day     TEXT NOT NULL,
  part    TEXT NOT NULL,
  need    INTEGER NOT NULL,
  PRIMARY KEY (team_id, day, part)
);

CREATE TABLE IF NOT EXISTS shift_slot_people (
  team_id    TEXT NOT NULL,
  day        TEXT NOT NULL,
  part       TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  action     TEXT NOT NULL CHECK (action IN ('add', 'drop')),
  via        TEXT NOT NULL CHECK (via IN ('change', 'swap', 'absence')),
  ref_id     TEXT,
  by_user_id TEXT NOT NULL,
  at         TEXT NOT NULL,
  PRIMARY KEY (team_id, day, part, user_id)
);
CREATE INDEX IF NOT EXISTS idx_shift_slot_people_day ON shift_slot_people(day);

CREATE TABLE IF NOT EXISTS shift_absences (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  from_day     TEXT NOT NULL,
  to_day       TEXT NOT NULL,
  reason       TEXT NOT NULL CHECK (reason IN ('vacation', 'sick', 'reserve', 'other')),
  created_at   TEXT NOT NULL,
  created_by   TEXT NOT NULL,
  cancelled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_shift_absences_user ON shift_absences(user_id, to_day);

CREATE TABLE IF NOT EXISTS shift_swaps (
  id           TEXT PRIMARY KEY,
  team_id      TEXT NOT NULL,
  day          TEXT NOT NULL,
  part         TEXT NOT NULL,
  from_user_id TEXT NOT NULL,
  to_user_id   TEXT NOT NULL,
  note         TEXT,
  state        TEXT NOT NULL CHECK (state IN ('waiting', 'agreed', 'declined', 'cancelled')),
  created_at   TEXT NOT NULL,
  created_by   TEXT NOT NULL,
  answered_at  TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shift_swaps_waiting ON shift_swaps(team_id, day, part, from_user_id) WHERE state = 'waiting';
CREATE INDEX IF NOT EXISTS idx_shift_swaps_day ON shift_swaps(day);

CREATE TABLE IF NOT EXISTS shift_events (
  id              TEXT PRIMARY KEY,
  team_id         TEXT NOT NULL,
  day             TEXT,
  part            TEXT,
  slot_to         TEXT,
  title           TEXT NOT NULL,
  place_type      TEXT,
  place_id        TEXT,
  at              TEXT NOT NULL,
  handler_user_id TEXT,
  state           TEXT NOT NULL CHECK (state IN ('open', 'done')),
  photo           INTEGER NOT NULL DEFAULT 0,
  ticket_id       TEXT,
  revision        INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL,
  created_by      TEXT NOT NULL,
  closed_at       TEXT,
  closed_by       TEXT,
  updated_at      TEXT,
  updated_by      TEXT,
  request_id      TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shift_events_request ON shift_events(created_by, request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_shift_events_at ON shift_events(at);
CREATE INDEX IF NOT EXISTS idx_shift_events_open ON shift_events(team_id) WHERE state = 'open';

CREATE TABLE IF NOT EXISTS shift_handover_events (
  handover_id TEXT NOT NULL,
  event_id    TEXT NOT NULL,
  PRIMARY KEY (handover_id, event_id)
);

CREATE TABLE IF NOT EXISTS shift_team_handovers (
  id          TEXT PRIMARY KEY,
  team_id     TEXT NOT NULL,
  day         TEXT NOT NULL,
  part        TEXT NOT NULL,
  part_name   TEXT NOT NULL,
  by_user_id  TEXT NOT NULL,
  at          TEXT NOT NULL,
  notes       TEXT NOT NULL DEFAULT '',
  handover_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_shift_team_handovers_team ON shift_team_handovers(team_id, at);
