-- REPORT-STICKER-2820: the approval queue also holds reports that came from a sticker. ticket_intake_drafts is rebuilt ONLY to widen the CHECK
-- of `channel` (the 0089 / 0128 / 0170 pattern: same columns, same rows, same indexes) and gains:
--   sticker_id, problem_key   what was scanned and which of its problems was chosen (the key that joins duplicates)
--   report_count              how many people reported it (joins never touch `revision`)
--   related_ticket_id         an open request already opened from the same sticker and problem - a hint for the handler
-- Rollback: an older version reads the table; it shows a sticker's draft as an ordinary one.

CREATE TABLE ticket_intake_drafts_new (
  id                TEXT PRIMARY KEY,
  channel           TEXT NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp', 'sticker')),
  state             TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'approved', 'merged', 'rejected', 'expired')),
  revision          INTEGER NOT NULL DEFAULT 1,
  received_at       TEXT NOT NULL,
  last_message_at   TEXT NOT NULL,
  message_count     INTEGER NOT NULL DEFAULT 1 CHECK (message_count BETWEEN 1 AND 10),
  text              TEXT,
  sender_key        TEXT,
  known_id          TEXT,
  account_key       TEXT,
  suggestion_json   TEXT NOT NULL DEFAULT '{}',
  edited_json       TEXT NOT NULL DEFAULT '{}',
  urgency_key       TEXT,
  flags             TEXT NOT NULL DEFAULT '[]',
  decided_by        TEXT,
  decided_at        TEXT,
  reject_reason     TEXT CHECK (reject_reason IS NULL OR reject_reason IN
                      ('not_a_request', 'duplicate', 'spam', 'abusive', 'out_of_scope', 'test')),
  ticket_id         TEXT,
  sticker_id        TEXT,
  problem_key       TEXT,
  report_count      INTEGER NOT NULL DEFAULT 1,
  related_ticket_id TEXT
);
INSERT INTO ticket_intake_drafts_new (id, channel, state, revision, received_at, last_message_at, message_count, text, sender_key, known_id,
  account_key, suggestion_json, edited_json, urgency_key, flags, decided_by, decided_at, reject_reason, ticket_id)
SELECT id, channel, state, revision, received_at, last_message_at, message_count, text, sender_key, known_id,
  account_key, suggestion_json, edited_json, urgency_key, flags, decided_by, decided_at, reject_reason, ticket_id
FROM ticket_intake_drafts;
DROP TABLE ticket_intake_drafts;
ALTER TABLE ticket_intake_drafts_new RENAME TO ticket_intake_drafts;
CREATE INDEX idx_intake_open ON ticket_intake_drafts (state, urgency_key, received_at) WHERE state = 'open';
CREATE INDEX idx_intake_sender ON ticket_intake_drafts (sender_key, received_at) WHERE sender_key IS NOT NULL;
CREATE INDEX idx_intake_sticker ON ticket_intake_drafts (sticker_id, problem_key, received_at) WHERE sticker_id IS NOT NULL;
