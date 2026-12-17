-- TENANTS-PRIVACY-2690 (docs/changes/TENANTS-PRIVACY-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9,
-- docs/security/TENANTS_RESIDENT_GATE.md section 11): a resident's requests for a copy of their data or for its erasure.
--
-- NUMBER: 0249, the next free number after the 2.69 train's renumbered block (CORE 0243 ... LINK 0248). The change request named it
-- 0256 in the reserved block 0250-0259; the train's sequence must stay contiguous, so it follows 0248. If an earlier migration lands
-- first, the train renumbers it. Every statement is IF NOT EXISTS.
--
-- tenant_privacy_requests: one request per card and kind while it is open (a second ask returns the open one).
--   card_id      the card the request is about; after an erasure it is the "former resident" tombstone
--   building_id  the card's building when it was asked - the scope of the management's list (a card moved later keeps its request
--                with the building that holds the data)
--   kind         copy | erase
--   state        open -> ready (a copy the resident may download until ready_until) -> done; open -> done (an erasure); open ->
--                declined (reason) | withdrawn (the card left before it was handled)
--   via          app (the resident asked in the residents' app) | management (recorded by the management for a resident who asked
--                another way)
--   asked_by     the device id (app) or the user id (management) - never a phone number; handled_by the user id
--   reason       a declined request's reason, a closed word
--   client_request_id  the app's request id (one request per id and device)
--   No personal data is stored here: no name, number, text or copy. The copy is built again from the allow-list each time it is read.
-- Retention (services/tenants/retention.py): a handled request is kept as long as the normal activity log, then deleted.
-- Backup: travels with the residents' list (services/tenants/backup_lists.py PROJECT).
-- Additive only: one new table and its indexes. Rollback: older code never reads it (leave it, or drop it).

CREATE TABLE IF NOT EXISTS tenant_privacy_requests (
  id                 TEXT PRIMARY KEY,
  card_id            TEXT NOT NULL,
  building_id        TEXT NOT NULL,
  kind               TEXT NOT NULL CHECK (kind IN ('copy', 'erase')),
  state              TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'ready', 'done', 'declined', 'withdrawn')),
  via                TEXT NOT NULL CHECK (via IN ('app', 'management')),
  asked_by           TEXT NOT NULL DEFAULT '',
  device_id          TEXT NOT NULL DEFAULT '',
  client_request_id  TEXT NOT NULL DEFAULT '',
  reason             TEXT CHECK (reason IS NULL OR reason IN ('not_verified', 'records_kept', 'duplicate', 'other')),
  created_at         TEXT NOT NULL,
  handled_at         TEXT,
  handled_by         TEXT,
  ready_until        TEXT,
  revision           INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tenant_privacy_requests_building ON tenant_privacy_requests (building_id, state, created_at);
CREATE INDEX IF NOT EXISTS idx_tenant_privacy_requests_card ON tenant_privacy_requests (card_id, kind, state);
-- one open (or ready) request per card and kind
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_privacy_requests_open ON tenant_privacy_requests (card_id, kind) WHERE state IN ('open', 'ready');
CREATE INDEX IF NOT EXISTS idx_tenant_privacy_requests_handled ON tenant_privacy_requests (state, handled_at);
