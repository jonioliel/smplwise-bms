-- TENANTS-CORE-2690 (docs/changes/TENANTS-CORE-2690.md; design docs/changes/CR-TENANTS-2690.md section 5.1): the foundation of the Tenant
-- Relations module - the apartments ("units") on the floors of the existing sites / buildings / floors tree, the resident cards and the
-- resident activity log.
--
-- PROVISIONAL NUMBER: the block 0250-0259 is reserved for this module (CR section 16); the released schema ends at 0239, so the
-- contiguity checks are red on the row branch until the train renumbers the block. Do not install a row build on a database meant to be
-- kept. Every statement is IF NOT EXISTS, so a renumbered copy runs harmlessly on a database that already has the objects.
--
-- tenant_units: an apartment, shop, office, storeroom or an empty unit on a floor; the building follows from the floor.
--   label        the number or name as shown ("23", "23א", "Penthouse 2"); unique per building among live rows - enforced by
--                services/tenants/store.py inside the write transaction (the building is not a column of this table)
--   kind         apartment | shop | office | storage | vacant
--   entrance     optional, for a building with more than one entrance ('' = none)
--   deleted_at   a removed unit; a unit with live cards is never removed (the server refuses; the screen offers to move the cards)
--   merged_into  set on a unit that was merged; its cards moved to the target in the same transaction
--   revision     optimistic concurrency of every write (CR section 8.1: a stale revision answers 409)
-- tenant_cards: one resident (or one business contact). Personal columns: name, phone, phone_key, note, lives_from, lives_until.
--   role         owner | tenant | committee | committee_chair | committee_treasurer | business | other
--   phone        digits in international form, '' = no phone (that resident gets the notice board only)
--   phone_key    keyed hash of the number under the messaging key (services/messaging_runtime.recipient_key) - the only column the
--                gate looks a number up by; '' with no phone
--   wa_consent   unknown | yes | no; wa_consent_via app | management | import | inbound; wa_consent_notice = the notice version seen
--   marketing_consent unknown | yes | no (commercial and mixed sites only)
--   lives_until  in the past starts the purge clock (row PRIVACY)
--   lang         he | en - the language of messages to this card
--   note         the management's internal note; never served to the gate
--   removed_at   a removed card is a tombstone until the purge; purged_at = the purge cleared every personal column and the card reads
--                "former resident"
--   No door code is stored in phase 1A (CR section 18 question 1, recommendation adopted): there is no column for one.
-- tenant_activity: the activity log behind the resident file, both directions. Append-only at the database level: a trigger refuses
--   every UPDATE; another refuses every DELETE unless the retention pass of row PRIVACY has opened its window (a row in
--   tenant_activity_retention, written and removed inside the pass's own transaction - services/tenants/activity.retention_pass); an
--   INSERT OR REPLACE of an existing id is ignored (a REPLACE would delete the old row without firing the delete trigger). A repository
--   test fails on any other DELETE / REPLACE of this table in the code. detail_json is content-free (field names with "from -> to", ids,
--   closed words; never a code, a token, a message text or a full phone number).
--   class        normal | sensitive (reveals, exports and searches by number: the longer retention)
-- tenant_activity_retention: the retention pass's window - empty except inside that pass's transaction. Never in a backup.
-- Additive only: four new tables, their indexes and three triggers; no row of an existing table is touched. Rollback: older code never
-- reads them (leave them, or drop the four tables to forget the residents).

CREATE TABLE IF NOT EXISTS tenant_units (
  id          TEXT PRIMARY KEY,
  floor_id    TEXT NOT NULL REFERENCES floors(id),
  label       TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'apartment' CHECK (kind IN ('apartment', 'shop', 'office', 'storage', 'vacant')),
  entrance    TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT,
  merged_into TEXT,
  revision    INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tenant_units_floor ON tenant_units(floor_id, deleted_at);

CREATE TABLE IF NOT EXISTS tenant_cards (
  id                   TEXT PRIMARY KEY,
  unit_id              TEXT NOT NULL REFERENCES tenant_units(id),
  name                 TEXT NOT NULL DEFAULT '',
  role                 TEXT NOT NULL DEFAULT 'tenant'
                       CHECK (role IN ('owner', 'tenant', 'committee', 'committee_chair', 'committee_treasurer', 'business', 'other')),
  phone                TEXT NOT NULL DEFAULT '',
  phone_key            TEXT NOT NULL DEFAULT '',
  phone_confirmed_at   TEXT,
  wa_consent           TEXT NOT NULL DEFAULT 'unknown' CHECK (wa_consent IN ('unknown', 'yes', 'no')),
  wa_consent_at        TEXT,
  wa_consent_via       TEXT CHECK (wa_consent_via IS NULL OR wa_consent_via IN ('app', 'management', 'import', 'inbound')),
  wa_consent_notice    TEXT,
  marketing_consent    TEXT NOT NULL DEFAULT 'unknown' CHECK (marketing_consent IN ('unknown', 'yes', 'no')),
  marketing_consent_at TEXT,
  lives_from           TEXT,
  lives_until          TEXT,
  lang                 TEXT NOT NULL DEFAULT 'he' CHECK (lang IN ('he', 'en')),
  link_sent_at         TEXT,
  link_sent_count      INTEGER NOT NULL DEFAULT 0,
  note                 TEXT NOT NULL DEFAULT '',
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  removed_at           TEXT,
  purged_at            TEXT,
  revision             INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_tenant_cards_unit ON tenant_cards(unit_id, removed_at);
-- one number once per apartment among live cards (the same number may hold cards in several apartments or buildings)
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_cards_unit_phone ON tenant_cards(unit_id, phone_key) WHERE removed_at IS NULL AND phone_key != '';
-- the gate's lookup by number, live cards only
CREATE INDEX IF NOT EXISTS idx_tenant_cards_phone_key ON tenant_cards(phone_key) WHERE removed_at IS NULL AND phone_key != '';

CREATE TABLE IF NOT EXISTS tenant_activity (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  at          TEXT NOT NULL,
  card_id     TEXT,
  unit_id     TEXT,
  building_id TEXT,
  actor_kind  TEXT NOT NULL CHECK (actor_kind IN ('resident', 'user', 'system')),
  actor_ref   TEXT NOT NULL DEFAULT '',
  action      TEXT NOT NULL,
  detail_json TEXT NOT NULL DEFAULT '{}',
  class       TEXT NOT NULL DEFAULT 'normal' CHECK (class IN ('normal', 'sensitive'))
);
CREATE INDEX IF NOT EXISTS idx_tenant_activity_card ON tenant_activity(card_id, id);
CREATE INDEX IF NOT EXISTS idx_tenant_activity_unit ON tenant_activity(unit_id, id);
CREATE INDEX IF NOT EXISTS idx_tenant_activity_building ON tenant_activity(building_id, id);
CREATE INDEX IF NOT EXISTS idx_tenant_activity_at ON tenant_activity(class, at);

CREATE TRIGGER IF NOT EXISTS tenant_activity_no_update BEFORE UPDATE ON tenant_activity
BEGIN
  SELECT RAISE(ABORT, 'tenant_activity is append-only');
END;

CREATE TABLE IF NOT EXISTS tenant_activity_retention (
  opened_at TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS tenant_activity_no_delete BEFORE DELETE ON tenant_activity
WHEN NOT EXISTS (SELECT 1 FROM tenant_activity_retention)
BEGIN
  SELECT RAISE(ABORT, 'tenant_activity is append-only: only the retention pass deletes');
END;

CREATE TRIGGER IF NOT EXISTS tenant_activity_no_replace BEFORE INSERT ON tenant_activity
WHEN EXISTS (SELECT 1 FROM tenant_activity WHERE id = NEW.id)
BEGIN
  SELECT RAISE(IGNORE);
END;
