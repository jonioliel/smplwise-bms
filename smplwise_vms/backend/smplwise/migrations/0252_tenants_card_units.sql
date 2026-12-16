-- TENANTS-MULTI-UNIT (docs/changes/TENANTS-MULTI-UNIT.md): one person, several units. A resident card keeps its home unit
-- (tenant_cards.unit_id) and gains extra units of the same building, one row each.
--
-- NUMBER: 0252, the next free number after the 2.69 train (0249 privacy, 0250 join codes, 0251 the owner's answers part B). If the
-- train takes 0252 first, this file moves to the next free number. Every statement is IF NOT EXISTS.
--
-- tenant_card_units: an extra unit of a card.
--   card_id     the card (its home unit stays tenant_cards.unit_id)
--   unit_id     a live unit of the card's home building, never the home unit itself (services/tenants/card_units.py holds the rules)
--   lives_from  optional local date YYYY-MM-DD: the payments of this unit start at its month (the home unit keeps the card's own date)
--   created_at  UTC
-- A removed link is deleted (its history is the activity log: card.unit_added / card.unit_removed). A link counts only while its card is
-- live; the purge and the erasure of a card delete its links.
-- Additive only: one new table and its indexes; no row of an existing table is touched. Rollback: older code never reads it (leave it,
-- or drop the table to forget the extra units - every card keeps its home unit).

CREATE TABLE IF NOT EXISTS tenant_card_units (
  id          TEXT PRIMARY KEY,
  card_id     TEXT NOT NULL REFERENCES tenant_cards(id),
  unit_id     TEXT NOT NULL REFERENCES tenant_units(id),
  lives_from  TEXT,
  created_at  TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_card_units ON tenant_card_units(card_id, unit_id);
CREATE INDEX IF NOT EXISTS idx_tenant_card_units_unit ON tenant_card_units(unit_id);
