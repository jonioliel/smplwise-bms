-- CUSTOMER-CARD-2780 (docs/changes/CUSTOMER-CARD-2780.md): one customer behind the electricity and water bills, the units he holds and
-- the residents in them. Off by default (settings `customers.enabled`); nothing is filled in by the upgrade.
--
-- customers: the apartment or the company (never each person in it). `energy_customer_id`: the billing customer (energy_customers,
--   shared by electricity and water), set when the first account is opened - only then is there a customer number. From that moment the
--   name and the details live there and the columns here are empty: one copy, never two.
--   `before_bills`: what he had here when he was matched with a billing customer that was there already, as JSON ({"was": {field: value},
--   "filled": [the fields the bills did not have]}). No answer shows it; it gives each side its own again when the match was wrong.
--   `bills_lost_at`: a backup from before him was restored and his billing customer is not in it (services/customer_restore).
-- customer_holdings: what he holds and when - one unit, or a whole floor (a unit added to the floor later is his too). Dates are local
--   calendar days, both ends included. `starts_on` NULL: nobody said since when - then no bill may be shown to a resident of it.
--   `together`: somebody confirmed that two customers share the place in the same period.
-- customer_contacts: the resident cards that belong to the customer. `sees_bills`: may see his bills in the residents' app (off until said).
--   `bills_until`: the last day `sees_bills` is good for, a local calendar day (NULL: no end). A turnover writes it for whoever does not
--   go with the customer who leaves.
-- customer_not_same: the answer "no" to a suggested match of a billing customer and a unit, so it is not asked again.
--
-- No foreign key to the tables of the other modules (a restore writes them in its own order; a card or a unit that is gone is simply not
-- shown). A purged resident card leaves its customer in services/customers.forget_card.
-- Additive only. Rollback: older code never reads these tables.

CREATE TABLE IF NOT EXISTS customers (
  id                  TEXT PRIMARY KEY,
  kind                TEXT NOT NULL DEFAULT 'person' CHECK (kind IN ('person', 'company')),
  energy_customer_id  TEXT UNIQUE,
  name                TEXT NOT NULL DEFAULT '',
  phone               TEXT NOT NULL DEFAULT '',
  email               TEXT NOT NULL DEFAULT '',
  tax_id              TEXT NOT NULL DEFAULT '',
  address             TEXT NOT NULL DEFAULT '',
  bills_lost_at       TEXT,
  before_bills        TEXT,
  created_by          TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  revision            INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS customer_holdings (
  id           TEXT PRIMARY KEY,
  customer_id  TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  unit_id      TEXT,
  floor_id     TEXT,
  starts_on    TEXT,
  ends_on      TEXT,
  together     INTEGER NOT NULL DEFAULT 0 CHECK (together IN (0, 1)),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  CHECK ((unit_id IS NULL) != (floor_id IS NULL)),
  CHECK (starts_on IS NULL OR ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS idx_customer_holdings_customer ON customer_holdings (customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_holdings_unit ON customer_holdings (unit_id) WHERE unit_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customer_holdings_floor ON customer_holdings (floor_id) WHERE floor_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS customer_contacts (
  customer_id  TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  card_id      TEXT NOT NULL,
  sees_bills   INTEGER NOT NULL DEFAULT 0 CHECK (sees_bills IN (0, 1)),
  bills_until  TEXT,
  created_at   TEXT NOT NULL,
  PRIMARY KEY (customer_id, card_id)
);
CREATE INDEX IF NOT EXISTS idx_customer_contacts_card ON customer_contacts (card_id);

CREATE TABLE IF NOT EXISTS customer_not_same (
  energy_customer_id  TEXT NOT NULL,
  unit_id             TEXT NOT NULL,
  decided_by          TEXT,
  decided_at          TEXT NOT NULL,
  PRIMARY KEY (energy_customer_id, unit_id)
);
