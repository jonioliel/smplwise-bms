-- TENANTS-PAY-2690 (docs/changes/TENANTS-PAY-2690.md; design docs/changes/CR-TENANTS-2690.md section 5.5): payment tracking of the Tenant
-- Relations module - the demands of a building, one row per unit of a demand's audience (per period for a monthly demand), and the
-- residents' "I paid" reports. No money moves through the product: these tables only track who paid.
--
-- PROVISIONAL NUMBER: the block 0250-0259 is reserved for this module (CR section 16); the released schema ends at 0239, so the
-- contiguity checks are red on the row branch until the train renumbers the block. Do not install a row build on a database meant to be
-- kept. Every statement is IF NOT EXISTS, so a renumbered copy runs harmlessly on a database that already has the objects.
--
-- NO card number, bank account or standing order is ever stored: there is no column for one (a repository test lists the columns).
--
-- tenant_charges: a demand of one building.
--   amount_minor  the amount of each unit's row as an INTEGER of minor units (agorot / cents), 1 .. 100,000,000; never a float
--   currency      ILS | USD | EUR
--   due_date      the site's local calendar date YYYY-MM-DD; a monthly demand repeats it every month (the day kept inside a short month)
--   recurrence    once | monthly
--   audience_json the audience rule as given ({"floors": [...], "units": [...], "kinds": [...]}); the rows of a period are resolved
--                 when the period opens and never rewritten (a unit added later joins from the next period)
--   payee         the text the committee wrote (whom to pay); pay_link: an optional payment-link TEXT, shown as text (phase 3: a link)
--   state         open | closed; a closed demand opens no new period and leaves the residents' page
--   opened_periods how many periods are open (a monthly demand opens the next one two weeks before its due date)
-- tenant_charge_units: the state of one unit for one period of a demand.
--   period        YYYY-MM of its due date (a one-off demand has one period)
--   state         unpaid | reported | paid | exempt - "late" is not stored: it is an unpaid row past its due date (derived)
--   paid_via      approval (the treasurer, with a means and a reference) | report (the resident's report, when the setting says a
--                 report is enough)
--   means         cash | cheque | transfer | app | other - a closed word, never an account; reference: the treasurer's short text
--                 (a receipt or confirmation number; a value that looks like a card number is refused by the server)
--   reported_at   the last "I paid" of the unit (the reporter is in tenant_payment_reports and is never served to the gate)
--   opened_late   1 = the period was opened after its due date (a back-filled month: shown as late, no delivery reminder)
-- tenant_payment_reports: a resident's "I paid" - the row, the reporting card, an optional means word, the time.
-- Additive only: three new tables and their indexes; no row of an existing table is touched. Rollback: older code never reads them
-- (leave them, or drop the three tables to forget the payments).

CREATE TABLE IF NOT EXISTS tenant_charges (
  id            TEXT PRIMARY KEY,
  building_id   TEXT NOT NULL REFERENCES buildings(id),
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  amount_minor  INTEGER NOT NULL CHECK (typeof(amount_minor) = 'integer' AND amount_minor BETWEEN 1 AND 100000000),
  currency      TEXT NOT NULL DEFAULT 'ILS' CHECK (currency IN ('ILS', 'USD', 'EUR')),
  due_date      TEXT NOT NULL CHECK (due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  recurrence    TEXT NOT NULL CHECK (recurrence IN ('once', 'monthly')),
  audience_json TEXT NOT NULL DEFAULT '{}',
  payee         TEXT NOT NULL DEFAULT '',
  pay_link      TEXT NOT NULL DEFAULT '',
  state         TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'closed')),
  opened_periods INTEGER NOT NULL DEFAULT 1 CHECK (opened_periods >= 1),
  created_by    TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  closed_at     TEXT,
  closed_by     TEXT,
  revision      INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS ix_tenant_charges_building ON tenant_charges(building_id, state, due_date);

CREATE TABLE IF NOT EXISTS tenant_charge_units (
  id            TEXT PRIMARY KEY,
  charge_id     TEXT NOT NULL REFERENCES tenant_charges(id) ON DELETE CASCADE,
  unit_id       TEXT NOT NULL REFERENCES tenant_units(id),
  period        TEXT NOT NULL CHECK (period GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  due_date      TEXT NOT NULL CHECK (due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  state         TEXT NOT NULL DEFAULT 'unpaid' CHECK (state IN ('unpaid', 'reported', 'paid', 'exempt')),
  paid_via      TEXT CHECK (paid_via IS NULL OR paid_via IN ('approval', 'report')),
  means         TEXT CHECK (means IS NULL OR means IN ('cash', 'cheque', 'transfer', 'app', 'other')),
  reference     TEXT NOT NULL DEFAULT '' CHECK (length(reference) <= 40),
  reported_at   TEXT,
  decided_by    TEXT,
  decided_at    TEXT,
  opened_late   INTEGER NOT NULL DEFAULT 0 CHECK (opened_late IN (0, 1)),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  revision      INTEGER NOT NULL DEFAULT 1,
  UNIQUE (charge_id, unit_id, period)
);
CREATE INDEX IF NOT EXISTS ix_tenant_charge_units_unit ON tenant_charge_units(unit_id, state);
CREATE INDEX IF NOT EXISTS ix_tenant_charge_units_charge ON tenant_charge_units(charge_id, period);

CREATE TABLE IF NOT EXISTS tenant_payment_reports (
  id             TEXT PRIMARY KEY,
  charge_unit_id TEXT NOT NULL REFERENCES tenant_charge_units(id) ON DELETE CASCADE,
  card_id        TEXT NOT NULL REFERENCES tenant_cards(id),
  means          TEXT CHECK (means IS NULL OR means IN ('cash', 'cheque', 'transfer', 'app', 'other')),
  reported_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_tenant_payment_reports_row ON tenant_payment_reports(charge_unit_id);
CREATE INDEX IF NOT EXISTS ix_tenant_payment_reports_card ON tenant_payment_reports(card_id);
