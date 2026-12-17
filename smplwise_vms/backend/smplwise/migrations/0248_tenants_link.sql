-- TENANTS-LINK-2690 (docs/changes/TENANTS-LINK-2690.md; design docs/changes/CR-TENANTS-2690.md section 5.6): the app link of Tenant
-- Relations - who was sent the residents' app link and what became of the send, and the app version each paired device last showed.
--
-- NUMBER: 0248, given by the train RELEASE-2690-TRAIN (docs/changes/RELEASE-2690-TRAIN.md): the row branch numbered it 0255 in the
-- block 0250-0259 the change request reserved; the train renumbered the module's migrations to follow 2.67's last (0242), in the
-- block's order. If 2.67 gains a migration before this module ships, they move again. Every statement is IF NOT EXISTS.
--
-- tenant_link_sends: one row per card per send of the link (from the card, or one of a send to many: `batch_id`). The channel is
--   WhatsApp through services/tenants/wa.py; `state` follows the interface's final outcome (`queued` until it arrives); `reason` is the
--   interface's closed vocabulary. No number, no link, no message text - the card id is the only reference to a person. A send that ended
--   `sent` or `unknown` also stamps the card (`tenant_cards.link_sent_at`, `link_sent_count`: "link sent"). Kept 12 months (the janitor).
--   `link_ref` says WHICH link of the building the message carried: a short hash of the stored link hash and key id (never the link) -
--   a send of a replaced link never counts as "sent recently" for the new one; replacing the link cancels the building's `queued` rows.
--   Exported with the project backup like the cards it belongs to (services/tenants/backup_lists.py).
-- tenant_app_seen: per paired device, the residents' app version it last reported (POST /<gate>/api/app/seen) - "update available" on
--   the card. Follows the device (deleted with it) and is never exported.
--
-- Additive only: two new tables and their indexes; no row of an existing table is touched. Rollback: older code never reads them.

CREATE TABLE IF NOT EXISTS tenant_link_sends (
  id           TEXT PRIMARY KEY,
  batch_id     TEXT NOT NULL,
  card_id      TEXT NOT NULL,
  building_id  TEXT NOT NULL,
  channel      TEXT NOT NULL CHECK (channel IN ('whatsapp')),
  state        TEXT NOT NULL DEFAULT 'queued'
               CHECK (state IN ('queued', 'sent', 'refused', 'not_sent', 'unknown', 'undelivered', 'cancelled')),
  reason       TEXT,
  actor_ref    TEXT NOT NULL,
  link_ref     TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL,
  settled_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_tenant_link_sends_card ON tenant_link_sends (card_id, created_at);
CREATE INDEX IF NOT EXISTS idx_tenant_link_sends_batch ON tenant_link_sends (batch_id);
CREATE INDEX IF NOT EXISTS idx_tenant_link_sends_created ON tenant_link_sends (created_at);
CREATE INDEX IF NOT EXISTS idx_tenant_link_sends_waiting ON tenant_link_sends (building_id, state);

CREATE TABLE IF NOT EXISTS tenant_app_seen (
  device_id     TEXT PRIMARY KEY REFERENCES tenant_devices(id) ON DELETE CASCADE,
  version_code  INTEGER NOT NULL CHECK (version_code > 0),
  version_name  TEXT NOT NULL,
  seen_at       TEXT NOT NULL
);
