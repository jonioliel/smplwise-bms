-- UNIT-TYPES-2780 (docs/changes/UNIT-TYPES-2780.md; builds on TENANTS-CORE-2690's 0243 and TENANTS-UNIT-KIND-PARKING-2740's 0257): what a
-- unit is CALLED is the administrator's choice - apartment, shop, whole floor, hotel room, storeroom, parking space or any name he adds.
--
-- NUMBER: 0264, reserved for this row by the lead (0261 METERS-EASY-CONNECT-2780, 0262 METER-CONTROL-SERVER-2780, 0263 the customers).
--
-- tenant_unit_types: the administrator's types, and his own names for the built-in ones. The built-in types themselves are not rows - they
--   live in the code (services/tenants/gate_unit_names.BUILTIN) - so an installation that changed nothing has an empty table.
--   key          a built-in type's key (apartment, unit, shop, office, floor, room, storage, parking) or `t_<id>` for an added one
--   base         the kind it behaves like: payments by kind, audiences, the import and every rule of the module read the unit's `kind`
--   name, plural the Hebrew names ('' on a built-in type = the product's own word)
--   names_json   the other languages, {"en": ["one", "many"], ...}; a language without a word shows the Hebrew one
--   icon         a name of the product's icon set ('' = the default of the type or its base)
--   removed_at   a removed type stays as a row, so a unit that was removed under it keeps its name in old records
-- tenant_unit_type_defaults: the type a new unit gets on a floor or in a building when nobody chose one (floor before building, then
--   the building's fallback). No foreign key: a row of a floor or a building that is gone is read by nothing.
-- tenant_units.type_key: the unit's type; NULL = the built-in type of its kind (every unit that exists today, but for the one case below). `kind` keeps its meaning and
--   its check, so no unit changes what it behaves like. `vacant` stays a value of `kind`, and is now a state: a unit marked vacant keeps
--   its type here. A unit that is vacant already keeps NULL ("not known") - the module never guesses what an empty unit is.
--
-- A commercial building (the setting `site.kind`, the building's own or the installation's) has always read "unit 12", never "apartment 12".
-- Its units of kind `apartment` take the built-in type `unit` here, so every screen goes on calling them what it called them yesterday.
--
-- Two new tables and one new column; no existing column of any row changes. Rollback: an older version reads `kind` alone and never
-- these; a hotel room reads there as an apartment and a whole floor as an office, with the same payments. If the older version then
-- changes a unit's kind, the newer one ignores the type that no longer fits it.

CREATE TABLE IF NOT EXISTS tenant_unit_types (
  key         TEXT PRIMARY KEY,
  base        TEXT NOT NULL CHECK (base IN ('apartment', 'shop', 'office', 'storage', 'parking')),
  name        TEXT NOT NULL DEFAULT '',
  plural      TEXT NOT NULL DEFAULT '',
  names_json  TEXT NOT NULL DEFAULT '{}',
  icon        TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  removed_at  TEXT,
  revision    INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS tenant_unit_type_defaults (
  scope       TEXT NOT NULL CHECK (scope IN ('building', 'floor')),
  scope_id    TEXT NOT NULL,
  type_key    TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (scope, scope_id)
);

ALTER TABLE tenant_units ADD COLUMN type_key TEXT;

UPDATE tenant_units SET type_key = 'unit' WHERE type_key IS NULL AND kind = 'apartment' AND floor_id IN (
  SELECT f.id FROM floors f JOIN (SELECT value AS doc FROM settings WHERE key = 'tenants.settings' AND json_valid(value)) s
  WHERE COALESCE(json_extract(s.doc, '$.buildings."' || f.building_id || '"."site.kind"'), json_extract(s.doc, '$.values."site.kind"')) = 'commercial');
