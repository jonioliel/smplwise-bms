-- SHIFT-HANDOVER-2640 (docs/changes/SHIFT-HANDOVER-2640.md): the shift handover - what the outgoing operator hands to the next shift, and
-- who of the next shift read it.
--
-- Number 0236 is PROVISIONAL: the 2.64 train (release/2640-all) already holds 0234_recording_proof.sql and 0235_equipment_register.sql; a
-- later row that takes 0236 first makes the train renumber this file. Every statement is IF NOT EXISTS, so the content runs harmlessly
-- under any number (add the final number to db.GUARDED_MIGRATIONS if another branch's database may have recorded it for something else).
--
-- shift_handovers: one row per handover, never edited after it is written (a record of what was handed over).
--   created_at       UTC ISO instant ('...Z') the handover was written = the end of the shift it covers (window_to)
--   window_from      UTC ISO instant the shift began (the author's choice: by default the previous handover, else N hours back);
--                    the summary of [window_from, window_to) is computed per READER from the live data (services/shift_summary.py),
--                    never stored here, so a count never shows more than the reader may see
--   author_user_id   the Arx user id of the author; author_name their display name when they wrote it
--   notes            free text for the next shift (at most 2000 characters)
--   items_json       the open items handed on: a JSON list of short texts (at most 10 of 200 characters)
--   closed_json      the open items of the previous handover this shift closed (a subset of that handover's items)
--   previous_id      the handover that was the latest when this one was written (its open items were carried); NULL for the first
-- shift_handover_reads: one row per reader who acknowledged a handover (the author never does); read_at UTC ISO.
-- Rows older than the history setting (default 365 days) are deleted when a new handover is written.
-- Additive only: two new tables, no row of an existing table is touched. Rollback: older code never reads them (leave them; drop both
-- to forget the history).

CREATE TABLE IF NOT EXISTS shift_handovers (
  id             TEXT PRIMARY KEY,
  created_at     TEXT NOT NULL,
  window_from    TEXT NOT NULL,
  window_to      TEXT NOT NULL,
  author_user_id TEXT NOT NULL,
  author_name    TEXT NOT NULL,
  notes          TEXT NOT NULL DEFAULT '',
  items_json     TEXT NOT NULL DEFAULT '[]',
  closed_json    TEXT NOT NULL DEFAULT '[]',
  previous_id    TEXT
);
CREATE INDEX IF NOT EXISTS idx_shift_handovers_created ON shift_handovers(created_at);

CREATE TABLE IF NOT EXISTS shift_handover_reads (
  handover_id TEXT NOT NULL,
  user_id     TEXT NOT NULL,
  user_name   TEXT NOT NULL,
  read_at     TEXT NOT NULL,
  PRIMARY KEY (handover_id, user_id)
);
