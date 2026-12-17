-- TENANTS-GATE-2690 (docs/changes/TENANTS-GATE-2690.md; design docs/security/TENANTS_RESIDENT_GATE.md section 5): the residents' gate -
-- building links, pairing attempts, paired devices with their rotating credential, the replay store of resident writes.
--
-- NUMBER: 0244, given by the train RELEASE-2690-TRAIN (docs/changes/RELEASE-2690-TRAIN.md): the row branch numbered it 0251 in the
-- block 0250-0259 the change request reserved; the train renumbered the module's migrations to follow 2.67's last (0242), in the
-- block's order. If 2.67 gains a migration before this module ships, they move again. Every statement is IF NOT EXISTS.
--
-- None of these tables holds a phone number, a code, a link, a credential or a session in clear: values are stored as hashes (SHA-256 of
-- a 192/256-bit random or derived value) or keyed hashes under the gate's own module key (<data>/secrets/tenants_gate_key, never in the
-- database or a backup). Every table is on the never-exported list of services/tenants/backup_lists.py (CORE).
--
-- tenant_building_links: one row per building that has a residents' link. The link value is derived from the module key, the building id
--   and `generation`; the row keeps its SHA-256 (`link_hash`) and the key id it was derived under. Replacing the link bumps the generation
--   (the old value is dead at once); replacing the module key changes every link.
-- tenant_pair_attempts: one row per `pair/start`, real or decoy (`card_found` = 0: no live card, capped, paused or no delivery). No number:
--   `phone_key` is the keyed hash under the messaging key (the card's lookup column). `code_hash` is a keyed hash over the attempt id and
--   the code (a decoy holds a random value no code matches). `tries` and `state` are written in the transaction of the compare.
--   `lifted_at`: the management lifted the pause / the caps of this number; the attempt no longer counts. Kept 24 hours.
-- tenant_devices: a paired phone or browser, bound to the number's keyed hash (never to a card: the cards are resolved at every
--   exchange). `public_key`: the Android device key (SPKI, base64url); null for a browser. `known_at`: the last time this device was told
--   about the number's other devices. `last_seen_at` is rounded to the hour (the pairing, then every exchange); the device limit releases
--   the one seen longest ago. Ended devices are kept 30 days.
-- tenant_device_tokens: the SHA-256 of the current device credential and of its parent (`previous_hash`, accepted once more until
--   `grace_until` while the current one was never presented - a lost answer), and the generation.
-- tenant_gate_requests: the replay store of resident writes, keyed by device and the client's request id; only successful answers.
--
-- A trigger on `settings` ends every live pairing when the module or the gate is switched off (reason `switched_off`), whichever path
-- wrote the switch. Additive only: five new tables, their indexes and three triggers; no row of an existing table is touched.
-- Rollback: older code never reads them.

CREATE TABLE IF NOT EXISTS tenant_building_links (
  building_id  TEXT PRIMARY KEY,
  generation   INTEGER NOT NULL DEFAULT 1,
  link_hash    TEXT NOT NULL,
  key_id       TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  replaced_at  TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_building_links_hash ON tenant_building_links (link_hash);

CREATE TABLE IF NOT EXISTS tenant_pair_attempts (
  id            TEXT PRIMARY KEY,
  attempt_hash  TEXT NOT NULL,
  building_id   TEXT NOT NULL,
  phone_key     TEXT NOT NULL,
  card_found    INTEGER NOT NULL DEFAULT 0,
  code_hash     TEXT NOT NULL,
  tries         INTEGER NOT NULL DEFAULT 0,
  state         TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'used', 'dead', 'expired', 'undelivered')),
  client_kind   TEXT NOT NULL DEFAULT '',
  key_id        TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL,
  sent_at       TEXT,
  ended_at      TEXT,
  lifted_at     TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_pair_attempts_hash ON tenant_pair_attempts (attempt_hash);
CREATE INDEX IF NOT EXISTS idx_tenant_pair_attempts_phone ON tenant_pair_attempts (phone_key, created_at);
CREATE INDEX IF NOT EXISTS idx_tenant_pair_attempts_created ON tenant_pair_attempts (created_at);

CREATE TABLE IF NOT EXISTS tenant_devices (
  id            TEXT PRIMARY KEY,
  phone_key     TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('android', 'browser')),
  label         TEXT NOT NULL DEFAULT '',
  public_key    TEXT,
  attested      INTEGER NOT NULL DEFAULT 0 CHECK (attested IN (0, 1)),
  state         TEXT NOT NULL CHECK (state IN ('active', 'pending_approval', 'revoked', 'signed_out', 'expired')),
  ended_reason  TEXT,
  ended_by      TEXT,
  key_id        TEXT NOT NULL,
  paired_at     TEXT NOT NULL,
  known_at      TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL,
  ended_at      TEXT,
  app_version   TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_tenant_devices_phone ON tenant_devices (phone_key, state);
CREATE INDEX IF NOT EXISTS idx_tenant_devices_state ON tenant_devices (state, ended_at);

CREATE TABLE IF NOT EXISTS tenant_device_tokens (
  device_id      TEXT PRIMARY KEY REFERENCES tenant_devices(id) ON DELETE CASCADE,
  generation     INTEGER NOT NULL,
  current_hash   TEXT NOT NULL,
  previous_hash  TEXT,
  sibling_hash   TEXT,
  rotated_at     TEXT NOT NULL,
  grace_until    TEXT
);

CREATE TABLE IF NOT EXISTS tenant_gate_requests (
  device_id   TEXT NOT NULL,
  request_id  TEXT NOT NULL,
  route       TEXT NOT NULL,
  body_hash   TEXT NOT NULL,
  status      INTEGER NOT NULL,
  answer      TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  PRIMARY KEY (device_id, request_id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_gate_requests_created ON tenant_gate_requests (created_at);

CREATE TRIGGER IF NOT EXISTS tenant_gate_switch_off_update AFTER UPDATE OF value ON settings
WHEN NEW.key IN ('tenants.enabled', 'tenants.gate.enabled') AND NEW.value != 'true'
BEGIN
  UPDATE tenant_devices SET state = 'revoked', ended_reason = 'switched_off', ended_by = 'system',
         ended_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
   WHERE state IN ('active', 'pending_approval');
END;

CREATE TRIGGER IF NOT EXISTS tenant_gate_switch_off_insert AFTER INSERT ON settings
WHEN NEW.key IN ('tenants.enabled', 'tenants.gate.enabled') AND NEW.value != 'true'
BEGIN
  UPDATE tenant_devices SET state = 'revoked', ended_reason = 'switched_off', ended_by = 'system',
         ended_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
   WHERE state IN ('active', 'pending_approval');
END;

CREATE TRIGGER IF NOT EXISTS tenant_gate_switch_off_delete AFTER DELETE ON settings
WHEN OLD.key IN ('tenants.enabled', 'tenants.gate.enabled')
BEGIN
  UPDATE tenant_devices SET state = 'revoked', ended_reason = 'switched_off', ended_by = 'system',
         ended_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
   WHERE state IN ('active', 'pending_approval');
END;
