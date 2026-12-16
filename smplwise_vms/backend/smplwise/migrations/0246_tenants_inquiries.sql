-- TENANTS-INBOX-2690 (docs/changes/TENANTS-INBOX-2690.md; design docs/changes/CR-TENANTS-2690.md section 5.4): residents' inquiries -
-- the inquiry, its conversation, at most one photo per message, and the canned replies of the installation.
--
-- NUMBER: 0246, given by the train RELEASE-2690-TRAIN (docs/changes/RELEASE-2690-TRAIN.md): the row branch numbered it 0253 in the
-- block 0250-0259 the change request reserved; the train renumbered the module's migrations to follow 2.67's last (0242), in the
-- block's order. If 2.67 gains a migration before this module ships, they move again. Every statement is IF NOT EXISTS.
--
-- tenant_inquiries: one inquiry of a resident card, addressed to the committee or to the management of the card's building (the
--   building, the unit and the card are fixed when it is written: a later move of the card keeps the inquiry where it was asked). State:
--   `new` (nobody it was addressed to has opened it), `open` (opened; or the resident wrote again after an answer), `answered` (the last
--   word is the management's or the committee's), `closed`. `ticket_id` / `ticket_number`: the service ticket it became (at most one -
--   a unique index; the ticket itself lives in the tickets module and keeps its own state). `device_id` + `client_request_id`: the
--   resident's write is stored once, also when the phone retries after a long time offline. `replies` / `replies_seen`: how many
--   answers were written and how many the resident has read (the app's "new reply" mark; counters, not times, so two answers within one
--   second are both counted). `revision`: optimistic concurrency of the operator's writes.
-- tenant_inquiry_messages: the conversation. `author_kind` resident (author_ref = the device id) or user (author_ref = the user id,
--   author_name = the operator's display name - shown in the operator's screens only; the resident's app sees "the committee" / "the
--   management"). `canned_id`: the canned reply a user started from (the text sent is `body`).
-- tenant_inquiry_files: a photo, already re-encoded by the existing image intake (decoded, metadata stripped, size-capped, a fresh JPEG);
--   `path` is relative to the data directory (tenants/inquiries/<file id>/<16 hex>.jpg). A photo is uploaded first (`inquiry_id` and
--   `message_id` null, owned by the uploading device) and attached by the inquiry or the reply that names it; one photo per message
--   (a partial unique index). Deleted with its inquiry.
-- tenant_inquiry_canned: the canned replies of the installation (title, text, language, order).
--
-- No phone number, code or credential is stored here. Additive only: four new tables and their indexes; no row of an existing table
-- is touched. Rollback: older code never reads them.

CREATE TABLE IF NOT EXISTS tenant_inquiries (
  id                 TEXT PRIMARY KEY,
  card_id            TEXT NOT NULL,
  unit_id            TEXT NOT NULL,
  building_id        TEXT NOT NULL,
  addressed_to       TEXT NOT NULL CHECK (addressed_to IN ('committee', 'management')),
  subject            TEXT NOT NULL,
  state              TEXT NOT NULL DEFAULT 'new' CHECK (state IN ('new', 'open', 'answered', 'closed')),
  ticket_id          TEXT,
  ticket_number      INTEGER,
  device_id          TEXT NOT NULL DEFAULT '',
  client_request_id  TEXT NOT NULL DEFAULT '',
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  opened_at          TEXT,
  opened_by          TEXT,
  last_resident_at   TEXT NOT NULL,
  last_user_at       TEXT,
  replies            INTEGER NOT NULL DEFAULT 0,
  replies_seen       INTEGER NOT NULL DEFAULT 0,
  closed_at          TEXT,
  closed_by          TEXT,
  ticket_at          TEXT,
  ticket_by          TEXT,
  revision           INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tenant_inquiries_inbox ON tenant_inquiries (building_id, addressed_to, updated_at);
CREATE INDEX IF NOT EXISTS idx_tenant_inquiries_card ON tenant_inquiries (card_id, created_at);
CREATE INDEX IF NOT EXISTS idx_tenant_inquiries_state ON tenant_inquiries (state, closed_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_inquiries_ticket ON tenant_inquiries (ticket_id) WHERE ticket_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_inquiries_request ON tenant_inquiries (device_id, client_request_id) WHERE client_request_id != '';

CREATE TABLE IF NOT EXISTS tenant_inquiry_messages (
  id                 TEXT PRIMARY KEY,
  inquiry_id         TEXT NOT NULL REFERENCES tenant_inquiries(id) ON DELETE CASCADE,
  author_kind        TEXT NOT NULL CHECK (author_kind IN ('resident', 'user')),
  author_ref         TEXT NOT NULL DEFAULT '',
  author_name        TEXT NOT NULL DEFAULT '',
  body               TEXT NOT NULL DEFAULT '',
  canned_id          TEXT,
  client_request_id  TEXT NOT NULL DEFAULT '',
  created_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tenant_inquiry_messages_inquiry ON tenant_inquiry_messages (inquiry_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_inquiry_messages_request ON tenant_inquiry_messages (author_ref, client_request_id)
  WHERE client_request_id != '';

CREATE TABLE IF NOT EXISTS tenant_inquiry_files (
  id                 TEXT PRIMARY KEY,
  inquiry_id         TEXT REFERENCES tenant_inquiries(id) ON DELETE CASCADE,
  message_id         TEXT REFERENCES tenant_inquiry_messages(id) ON DELETE CASCADE,
  device_id          TEXT NOT NULL DEFAULT '',
  client_request_id  TEXT NOT NULL DEFAULT '',
  path               TEXT NOT NULL,
  sha256             TEXT NOT NULL,
  bytes              INTEGER NOT NULL,
  width              INTEGER NOT NULL,
  height             INTEGER NOT NULL,
  created_at         TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_inquiry_files_message ON tenant_inquiry_files (message_id) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tenant_inquiry_files_pending ON tenant_inquiry_files (device_id, created_at) WHERE inquiry_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_tenant_inquiry_files_inquiry ON tenant_inquiry_files (inquiry_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_inquiry_files_request ON tenant_inquiry_files (device_id, client_request_id)
  WHERE client_request_id != '';

-- tenant_inquiry_photo_refusals: photo quota refusals per day and reason (card / inquiry / storage) for the operator's storage view;
-- a count only - no device, card or content.
CREATE TABLE IF NOT EXISTS tenant_inquiry_photo_refusals (
  day     TEXT NOT NULL,
  reason  TEXT NOT NULL CHECK (reason IN ('card', 'inquiry', 'storage')),
  n       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, reason)
);

CREATE TABLE IF NOT EXISTS tenant_inquiry_canned (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  lang        TEXT NOT NULL DEFAULT 'he' CHECK (lang IN ('he', 'en')),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_by  TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  revision    INTEGER NOT NULL DEFAULT 1
);
