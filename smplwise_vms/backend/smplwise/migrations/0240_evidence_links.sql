-- EVIDENCE-LINK-2680 (docs/changes/EVIDENCE-LINK-2680.md): an investigation file handed over by a temporary, protected link.
--
-- evidence_links            one link: the package behind it, what the sender wrote, its limits, the one live access code (a keyed hash) and the
--                           one device session (a hash). `case_id` and `created_by` are plain text, no foreign key: the log outlives the
--                           case and the account. Only sha256(token) is stored; the code and the session value are never stored.
-- evidence_link_files       the files of the package by position; 0 is the whole package. `offset_bytes` + `size_bytes` is the file's place inside
--                           the one ZIP on disk: no stored path and no file name is ever used to open a file.
-- evidence_link_transfers   one started download: which file, for which device session, how many bytes it may still send and until when.
-- evidence_link_events      the link's own log, for the sender. Append only, except that page opens and refusals (each kind
--                           with a budget per link) drop their oldest row to make room for the newest.
--
-- None of the four is ever written to a backup archive or read from one (services/backup.NEVER_EXPORTED_TABLES): a restore can never bring a
-- withdrawn link back. Times are UTC ISO-8601 `...Z` text.

CREATE TABLE evidence_links (
  id               TEXT PRIMARY KEY CHECK (length(id) = 32 AND id NOT GLOB '*[^0-9a-f]*'),
  case_id          TEXT NOT NULL,
  key_id           TEXT NOT NULL,
  token_hash       TEXT NOT NULL UNIQUE,
  recipient        TEXT NOT NULL CHECK (length(recipient) BETWEEN 1 AND 120),
  title            TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  message          TEXT NOT NULL DEFAULT '' CHECK (length(message) <= 1000),
  created_by       TEXT NOT NULL,
  created_by_name  TEXT NOT NULL DEFAULT '',
  created_at       TEXT NOT NULL,
  expires_at       TEXT NOT NULL,
  max_downloads    INTEGER NOT NULL CHECK (max_downloads BETWEEN 1 AND 20),
  file_count       INTEGER NOT NULL CHECK (file_count BETWEEN 1 AND 500),
  size_bytes       INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256           TEXT NOT NULL CHECK (length(sha256) = 64),
  sign_kid         TEXT NOT NULL DEFAULT '',
  camera_ids       TEXT NOT NULL DEFAULT '[]',  -- whose footage is inside (JSON ids; "*" = imported, no camera here). Never sent outside
  code_id          TEXT NOT NULL,
  code_hash        TEXT NOT NULL,
  code_issued_at   TEXT NOT NULL,
  code_state       TEXT NOT NULL DEFAULT 'active' CHECK (code_state IN ('active', 'used', 'blocked')),
  code_failures    INTEGER NOT NULL DEFAULT 0 CHECK (code_failures BETWEEN 0 AND 5),
  session_hash     TEXT,
  session_at       TEXT,
  session_name     TEXT,
  session_device   TEXT,
  ended_at         TEXT,
  ended_reason     TEXT CHECK (ended_reason IN ('manual', 'expired', 'case_deleted', 'user_inactive', 'rights_changed', 'module_key', 'switched_off')),
  ended_by_name    TEXT,
  purged_at        TEXT,
  CHECK ((ended_at IS NULL) = (ended_reason IS NULL))
);
CREATE INDEX idx_evidence_links_case ON evidence_links(case_id, created_at);
CREATE INDEX idx_evidence_links_open ON evidence_links(expires_at) WHERE purged_at IS NULL;

CREATE TABLE evidence_link_files (
  link_id       TEXT NOT NULL REFERENCES evidence_links(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL CHECK (position BETWEEN 0 AND 500),
  kind          TEXT NOT NULL CHECK (kind IN ('package', 'clip', 'snapshot', 'notes')),
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 3 AND 80 AND name NOT GLOB '*[^A-Za-z0-9._-]*'),
  media_type    TEXT NOT NULL,
  camera_name   TEXT,
  from_at       TEXT,
  to_at         TEXT,
  offset_bytes  INTEGER NOT NULL CHECK (offset_bytes >= 0),
  size_bytes    INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256        TEXT NOT NULL CHECK (length(sha256) = 64),
  downloads     INTEGER NOT NULL DEFAULT 0 CHECK (downloads >= 0),
  PRIMARY KEY (link_id, position)
) WITHOUT ROWID;

CREATE TABLE evidence_link_transfers (
  id            TEXT PRIMARY KEY CHECK (length(id) = 32 AND id NOT GLOB '*[^0-9a-f]*'),
  link_id       TEXT NOT NULL REFERENCES evidence_links(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL,
  session_hash  TEXT NOT NULL,
  started_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL,
  bytes_sent    INTEGER NOT NULL DEFAULT 0 CHECK (bytes_sent >= 0),
  bytes_max     INTEGER NOT NULL,
  parts_done    BLOB NOT NULL DEFAULT x'',  -- one bit per part handed out at least once; complete (sent_at) when every bit is set
  sent_at       TEXT,
  result        TEXT CHECK (result IN ('match', 'mismatch')),
  CHECK (bytes_sent <= bytes_max)
);
CREATE INDEX idx_evidence_link_transfers_link ON evidence_link_transfers(link_id);

CREATE TABLE evidence_link_events (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  link_id   TEXT NOT NULL REFERENCES evidence_links(id) ON DELETE CASCADE,
  at        TEXT NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('created', 'code_issued', 'opened', 'code_wrong', 'code_blocked', 'unlocked', 'refused', 'left',
                                          'download', 'sent', 'match_reported', 'mismatch_reported', 'ended')),
  position  INTEGER,
  device    TEXT,
  device_key TEXT,
  name      TEXT,
  detail    TEXT
);
CREATE INDEX idx_evidence_link_events_link ON evidence_link_events(link_id, id);
