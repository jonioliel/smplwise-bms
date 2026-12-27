-- REPORT-STICKER-2820: one row per report made from a sticker (several may share a draft). Personal data with a short life:
--   phone    the typed number, for ONE message after an approval; NULL once the draft is decided or expired.
--   last4    its last digits for the queue; details and the photo go with the draft's text (services/tickets/report_stickers.janitor).
--   opened   1 when the report opened its draft, 0 when it joined one (the daily limits count them apart).
--   danger   1 when the words spoke of danger as it came, or a serious problem joined a draft of another one; rang = 1 when it raised an alert.
-- No network address and no device identifier is stored. Never exported: outside the project backup, like the drafts.
-- Rollback: an older version ignores the table.

CREATE TABLE report_sticker_reports (
  id                TEXT PRIMARY KEY,
  sticker_id        TEXT NOT NULL,
  draft_id          TEXT NOT NULL,
  client_request_id TEXT NOT NULL,
  problem_key       TEXT NOT NULL,
  opened            INTEGER NOT NULL DEFAULT 0 CHECK (opened IN (0, 1)),
  danger            INTEGER NOT NULL DEFAULT 0 CHECK (danger IN (0, 1)),
  rang              INTEGER NOT NULL DEFAULT 0 CHECK (rang IN (0, 1)),
  details           TEXT,
  phone             TEXT,
  last4             TEXT,
  lang              TEXT NOT NULL DEFAULT 'he' CHECK (lang IN ('he', 'en', 'ar', 'ru')),
  photo_path        TEXT,
  photo_sha256      TEXT,
  photo_bytes       INTEGER,
  photo_width       INTEGER,
  photo_height      INTEGER,
  at                TEXT NOT NULL,
  UNIQUE (sticker_id, client_request_id)
);
CREATE INDEX idx_sticker_reports_draft ON report_sticker_reports (draft_id, at);
CREATE INDEX idx_sticker_reports_sticker ON report_sticker_reports (sticker_id, at);
