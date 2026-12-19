-- TENANTS-COMMITTEE-SCREEN-2740 (docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md; design docs/changes/CR-TENANTS-1B-2740.md sections 2, 6):
-- explicit committee membership per resident card and the approval of a paired phone for committee mode.
--
-- NUMBER: 0256, the 2.74 train's number (RELEASE-2740-TRAIN). The row's branch numbered it 0254 (provisional, the next free number
-- after 0253 on release/2710-all); 2.73 took 0254 (the amount by size) and 0255 (the number watch). Nothing reads the number. Every
-- statement is IF NOT EXISTS. GUARDED (db.GUARDED_MIGRATIONS): a database that ran the row's pilot records 254 for this file (the 0254
-- guard then adds the amount-by-size columns, and this file runs again over its own tables); one that recorded 256 for another file gets
-- these tables, indexes and triggers from the start-up guard (tests/test_migration_numbers_2740.py).
--
-- A role label on a card (`committee`, `committee_chair`, `committee_treasurer`) grants nothing. Authority in committee mode comes only
-- from a row of tenant_committee_members that a manager enabled on the "committee and permissions" screen, for one card and one
-- building. Nothing is backfilled: after the upgrade no card is a member and no phone is approved.
--
-- tenant_committee_members: one membership. `capacity` member / chair / treasurer; `state` active / suspended / ended (an ended row is
--   the card's history and never comes back - a new membership is a new row). One live (not ended) membership per card (partial unique
--   index). `started_by` / `ended_by`: the user id who enabled / ended it ('system' for a card hook). `ended_reason`: management,
--   card_removed, moved. No name, no number: the card holds them.
-- tenant_committee_devices: a paired phone approved (or waiting) for committee mode, per membership. `device_id` names a row of
--   tenant_devices (a phone is bound to the number, never to a card). `state` pending / approved / revoked; `decided_by`: the user id
--   ('system' for a hook or a trigger); `ended_reason`: management, member_ended, number_changed, device_ended. One live (not revoked)
--   row per membership and phone.
--
-- Triggers (the same transaction as the change that causes them, whatever path wrote it):
--   * a phone that ends (revoked, signed out, expired - the management, the resident, the device limit, a restore, the module switched
--     off) loses its committee approval;
--   * the purge of a card (privacy erasure or the retention pass: `purged_at` set) deletes its memberships and their phone rows
--     ("a membership is deleted with the card").
-- Additive only: two new tables, their indexes and two triggers; no row of an existing table is touched.
-- Rollback: older code never reads these tables; committee mode does not exist there, so nothing they hold grants anything.

CREATE TABLE IF NOT EXISTS tenant_committee_members (
  id            TEXT PRIMARY KEY,
  card_id       TEXT NOT NULL,
  building_id   TEXT NOT NULL,
  capacity      TEXT NOT NULL CHECK (capacity IN ('member', 'chair', 'treasurer')),
  state         TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'suspended', 'ended')),
  started_by    TEXT NOT NULL,
  started_at    TEXT NOT NULL,
  ended_by      TEXT,
  ended_at      TEXT,
  ended_reason  TEXT CHECK (ended_reason IS NULL OR ended_reason IN ('management', 'card_removed', 'moved')),
  updated_at    TEXT NOT NULL,
  revision      INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_committee_members_live ON tenant_committee_members (card_id) WHERE state != 'ended';
CREATE INDEX IF NOT EXISTS idx_tenant_committee_members_building ON tenant_committee_members (building_id, state);

CREATE TABLE IF NOT EXISTS tenant_committee_devices (
  id            TEXT PRIMARY KEY,
  member_id     TEXT NOT NULL REFERENCES tenant_committee_members(id) ON DELETE CASCADE,
  device_id     TEXT NOT NULL,
  state         TEXT NOT NULL CHECK (state IN ('pending', 'approved', 'revoked')),
  asked_at      TEXT,
  decided_by    TEXT,
  decided_at    TEXT,
  ended_reason  TEXT CHECK (ended_reason IS NULL OR ended_reason IN ('management', 'member_ended', 'number_changed', 'device_ended')),
  revision      INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_committee_devices_live ON tenant_committee_devices (member_id, device_id) WHERE state != 'revoked';
CREATE INDEX IF NOT EXISTS idx_tenant_committee_devices_device ON tenant_committee_devices (device_id, state);

CREATE TRIGGER IF NOT EXISTS tenant_committee_device_ends AFTER UPDATE OF state ON tenant_devices
WHEN NEW.state NOT IN ('active', 'pending_approval') AND OLD.state IN ('active', 'pending_approval')
BEGIN
  UPDATE tenant_committee_devices SET state = 'revoked', ended_reason = 'device_ended', decided_by = 'system',
         decided_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), revision = revision + 1
   WHERE device_id = NEW.id AND state != 'revoked';
END;

CREATE TRIGGER IF NOT EXISTS tenant_committee_card_purged AFTER UPDATE OF purged_at ON tenant_cards
WHEN NEW.purged_at IS NOT NULL AND OLD.purged_at IS NULL
BEGIN
  DELETE FROM tenant_committee_devices WHERE member_id IN (SELECT id FROM tenant_committee_members WHERE card_id = NEW.id);
  DELETE FROM tenant_committee_members WHERE card_id = NEW.id;
END;
