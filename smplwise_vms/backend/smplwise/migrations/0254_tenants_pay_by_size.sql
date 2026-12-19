-- TENANTS-PAY-BY-SIZE-2730 (docs/changes/TENANTS-PAY-BY-SIZE-2730.md; builds on TENANTS-PAY-2690's 0247): a payment demand picks one of
-- three ways to set each unit's amount - the same amount for every unit (as before), an amount per unit kind, or a rate per square metre
-- with the unit's area, rounded to a whole currency unit - and every row keeps the amount it owes.
--
-- NUMBER: 0254, given by the train RELEASE-2730-TRAIN (docs/changes/RELEASE-2730-TRAIN.md): the row kept its number, the other 2.73 row
-- that had used 0254 moved to 0255 (0255_tenants_number_watch.sql). GUARDED (db.GUARDED_MIGRATIONS): a database that recorded 254 for
-- that other file (a pilot build) gets these six columns from the start-up guard.
--
-- tenant_units.area_centi           the unit's area in hundredths of a square metre (8550 = 85.50 m2), 1 .. 10,000,000; NULL = not set
-- tenant_charges.split              same | kind | area - how the demand sets each unit's amount ('same' for every demand made before)
-- tenant_charges.kind_amounts_json  {kind: amount in minor units} for `kind` ('{}' otherwise); the kinds with an amount are the audience
--                                   unless the audience names kinds or units
-- tenant_charges.area_rate_minor    the rate per square metre in minor units for `area` (NULL otherwise)
--   (tenant_charges.amount_minor keeps its meaning for `same`; for `kind` / `area` it holds the lowest row amount of the first period,
--    a "from" amount for a reader that knows no other way)
-- tenant_charge_units.amount_due_minor  what this unit owes for this period, set when the period opens and never rewritten; NULL on a
--                                   row made before this migration (read as its demand's amount_minor - the same amount for everyone)
-- tenant_charge_units.area_centi    the area the row was priced by (`area` only; NULL otherwise)
-- No card number, bank account or standing order: none of these columns holds one.
-- Additive only: six new columns with their defaults; no row is rewritten. Rollback: older code never reads them (a demand made by kind
-- or by area then reads as the same amount for everyone at its lowest amount - say so before rolling back).

ALTER TABLE tenant_units ADD COLUMN area_centi INTEGER CHECK (area_centi IS NULL OR (typeof(area_centi) = 'integer' AND area_centi BETWEEN 1 AND 10000000));
ALTER TABLE tenant_charges ADD COLUMN split TEXT NOT NULL DEFAULT 'same' CHECK (split IN ('same', 'kind', 'area'));
ALTER TABLE tenant_charges ADD COLUMN kind_amounts_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE tenant_charges ADD COLUMN area_rate_minor INTEGER CHECK (area_rate_minor IS NULL OR (typeof(area_rate_minor) = 'integer' AND area_rate_minor BETWEEN 1 AND 100000000));
ALTER TABLE tenant_charge_units ADD COLUMN amount_due_minor INTEGER CHECK (amount_due_minor IS NULL OR (typeof(amount_due_minor) = 'integer' AND amount_due_minor BETWEEN 1 AND 100000000));
ALTER TABLE tenant_charge_units ADD COLUMN area_centi INTEGER CHECK (area_centi IS NULL OR (typeof(area_centi) = 'integer' AND area_centi BETWEEN 1 AND 10000000));
