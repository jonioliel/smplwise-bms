-- TENANTS-UNIT-KIND-PARKING-2740 (docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md; builds on TENANTS-CORE-2690's 0243 and
-- TENANTS-PAY-BY-SIZE-2730's 0254): parking ('parking', "חניה") is a unit kind beside apartment, shop, office, storage and vacant.
--
-- NUMBER: 0257, the 2.74 train's number (RELEASE-2740-TRAIN). The row's branch numbered it 0259 (provisional, after the base's last
-- 0255 and the numbers other 2.74 rows held); the train gave 0256 to the committee and 0257 to this file, and the committee items keep
-- 0258. The file name and the MIGRATION constant of tests/test_tenants_unit_kind_parking_2740.py name it.
-- NOT guarded (db.GUARDED_MIGRATIONS): the start-up guard repairs CREATE TABLE and ADD COLUMN statements, and a rebuild is neither.
-- Running it a second time (a renumbered copy) is harmless: it rebuilds the same table.
--
-- SQLite cannot alter a CHECK, so tenant_units is rebuilt with the wider kind list (as 0167 and 0186 did for their tables). Every row is
-- copied as it is, with every column in the same order: no unit changes its kind (a storage unit stays storage), its area, its
-- revision or anything else. The children (tenant_cards, tenant_card_units, tenant_charge_units) point at tenant_units with no delete
-- action - tests/test_tenants_unit_kind_parking_2740.py checks that on the schema this file runs on - and are not touched. foreign_keys
-- is ON and cannot be switched off inside the migration's transaction, so the check is DEFERRED to the commit for this transaction only
-- (the way services/backup.py restores): the DROP's implicit delete of the parents counts their children, the INSERT of the same ids
-- counts them back, and the commit finds every key whole.
-- The copy is taken through a NATURAL LEFT JOIN with a one-column row (area_centi NULL): a table that has area_centi joins on it and
-- keeps its own value (a NULL never equals: every row is kept once, with the right side's column dropped); a table that has none yet
-- (RELEASE-2730-TRAIN: a database that ran the number watch's pilot as 0254 gets 0254's columns from the start-up guard AFTER the
-- migrations) gets the column NULL. Either way the copy has the twelve columns below and the rebuild never names a missing one.
-- The index of 0243 goes with the old table and is made again with the same definition. No trigger or view names tenant_units.
-- Rollback: the wider check is harmless to an older version, but a unit of kind 'parking' is not: the older version does not know the
-- kind and fails to answer the building's structure, the editor and the apartment file that hold one. Before rolling back, give every
-- parking unit another kind (for example storage, as before this version: UPDATE tenant_units SET kind = 'storage' WHERE kind = 'parking'),
-- and look at the monthly demands by kind that name an amount for parking: the older version does not read that amount, so their next
-- periods leave those units out or price them by their new kind (the periods already open keep each row's own amount).

PRAGMA defer_foreign_keys = ON;

CREATE TABLE _tenant_units_before_parking AS
  SELECT * FROM tenant_units NATURAL LEFT JOIN (SELECT NULL AS area_centi);
DROP TABLE tenant_units;

CREATE TABLE tenant_units (
  id          TEXT PRIMARY KEY,
  floor_id    TEXT NOT NULL REFERENCES floors(id),
  label       TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'apartment' CHECK (kind IN ('apartment', 'shop', 'office', 'storage', 'parking', 'vacant')),
  entrance    TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT,
  merged_into TEXT,
  revision    INTEGER NOT NULL DEFAULT 1,
  area_centi  INTEGER CHECK (area_centi IS NULL OR (typeof(area_centi) = 'integer' AND area_centi BETWEEN 1 AND 10000000))
);
INSERT INTO tenant_units(id, floor_id, label, kind, entrance, sort_order, created_at, updated_at, deleted_at, merged_into, revision, area_centi)
  SELECT id, floor_id, label, kind, entrance, sort_order, created_at, updated_at, deleted_at, merged_into, revision, area_centi
  FROM _tenant_units_before_parking;
DROP TABLE _tenant_units_before_parking;
CREATE INDEX IF NOT EXISTS idx_tenant_units_floor ON tenant_units(floor_id, deleted_at);
