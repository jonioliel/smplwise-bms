-- TENANT-DOCUMENTS-2820 (docs/changes/TENANT-DOCUMENTS-2820.md): documents of a building for its residents - house rules, minutes, guides.
--
-- NUMBER: 0272 in the trial tree of 2.82 (0275 on its branch), guarded in db.py. Every statement is IF NOT EXISTS.
--
-- tenant_documents: one document of one building.
--   audience_json   the rule of who sees it ({"rule", "floors", "units", "roles"}); judged again on every request, unlike a message
--   state           published | hidden | deleted (a deleted one can be brought back until the clock of documents.deleted_days)
--   version         the number of the version the residents see
--   read_from       the earliest version whose openings and confirmations still count: raised to the new version when it asks everybody again
--   audience_changed 1 after the audience was edited, until a version asks everybody again: whoever sees counts only gets none meanwhile
--                   (one apartment taken out and the count read again would tell whether it read)
--   reminders       reminders sent since read_from was raised
--   send_key        the token of the preview that published it: the same request again answers this document
--   author_kind     management | committee
-- tenant_document_versions: what was published, in order; an earlier version stays for the management only,
--   which may delete it (deleted_at): it can be brought back like a deleted document, then the row and the file go. A number is never reused.
-- tenant_document_files: an uploaded file. path is <data>/tenants/documents/<id>/source.<pdf|jpg>; its page pictures lie beside it.
--   name            shown only, never a path
--   pages_bytes     the page pictures together; tries: failed attempts to make them again after a restore
--   state           ready | waiting (after a restore: checked and turned into pictures again) | failed (nothing of it is served)
--   A file no version names is pending: its uploader's only, for 24 hours.
-- tenant_document_reads: one row for a version and a resident card. opened_at: the document was opened; read_at: "I have read it" was
--   pressed. NO name, number or text here. After a new number was written on the card the new holder gets rows of his own beside the earlier ones
--   (opened_at is in the key), and only those after the change count (gate_document_store.COUNTED).
-- Backup: the four tables and the source files travel, the page pictures are made again. Rollback: older code never reads them.

CREATE TABLE IF NOT EXISTS tenant_documents (
  id             TEXT PRIMARY KEY,
  building_id    TEXT NOT NULL,
  title          TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('rules', 'minutes', 'guide')),
  audience_json  TEXT NOT NULL DEFAULT '{}',
  ask_read       INTEGER NOT NULL DEFAULT 1,
  state          TEXT NOT NULL DEFAULT 'published' CHECK (state IN ('published', 'hidden', 'deleted')),
  version        INTEGER NOT NULL DEFAULT 1,
  read_from      INTEGER NOT NULL DEFAULT 1,
  audience_changed INTEGER NOT NULL DEFAULT 0,
  reminders      INTEGER NOT NULL DEFAULT 0,
  reminded_at    TEXT,
  send_key       TEXT,
  author_id      TEXT NOT NULL DEFAULT '',
  author_kind    TEXT NOT NULL DEFAULT 'management' CHECK (author_kind IN ('management', 'committee')),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  deleted_at     TEXT,
  deleted_by     TEXT,
  revision       INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tenant_documents_building ON tenant_documents(building_id, state);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_documents_send_key ON tenant_documents(send_key) WHERE send_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS tenant_document_files (
  id             TEXT PRIMARY KEY,
  building_id    TEXT NOT NULL,
  name           TEXT NOT NULL DEFAULT '',
  kind           TEXT NOT NULL CHECK (kind IN ('pdf', 'image')),
  path           TEXT NOT NULL,
  bytes          INTEGER NOT NULL,
  sha256         TEXT NOT NULL,
  pages          INTEGER NOT NULL,
  pages_bytes    INTEGER NOT NULL DEFAULT 0,
  tries          INTEGER NOT NULL DEFAULT 0,
  state          TEXT NOT NULL DEFAULT 'ready' CHECK (state IN ('ready', 'waiting', 'failed')),
  uploaded_by    TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tenant_document_versions (
  id             TEXT PRIMARY KEY,
  document_id    TEXT NOT NULL,
  n              INTEGER NOT NULL,
  file_id        TEXT NOT NULL,
  what_changed   TEXT NOT NULL DEFAULT '',
  ask_again      INTEGER NOT NULL DEFAULT 0,
  send_key       TEXT,
  published_by   TEXT NOT NULL DEFAULT '',
  published_at   TEXT NOT NULL,
  deleted_at     TEXT,
  deleted_by     TEXT,
  UNIQUE (document_id, n)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_document_versions_file ON tenant_document_versions(file_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_document_versions_send_key ON tenant_document_versions(send_key) WHERE send_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS tenant_document_reads (
  document_id    TEXT NOT NULL,
  version        INTEGER NOT NULL,
  card_id        TEXT NOT NULL,
  unit_id        TEXT NOT NULL,
  building_id    TEXT NOT NULL,
  opened_at      TEXT NOT NULL,
  read_at        TEXT,
  PRIMARY KEY (document_id, version, card_id, opened_at)
);
CREATE INDEX IF NOT EXISTS idx_tenant_document_reads_card ON tenant_document_reads(card_id);
