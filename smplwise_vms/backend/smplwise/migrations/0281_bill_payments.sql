-- BILL-PAID-AMOUNT-2830 (docs/changes/BILL-PAID-AMOUNT-2830.md): how much was paid. One row per payment of an electricity or a water bill.
-- kind / bill_id   which bill (energy_bills / water_bills); a payment never moves to another one
-- direction        in = received from the customer, out = went back to the customer
-- amount_agorot    a whole number of agorot, above 0
-- client_request_id  the press that wrote it: the same press sent again writes nothing
-- cancelled_*      a payment is never deleted, only cancelled, by whom, when and why
-- The table starts empty: a bill that was marked as paid before it has no sum of its own, and none is made up.
-- Additive only. Rollback: older code never reads it; a bill that was paid in full stays marked as paid, and one that was paid in part reads as not paid.

CREATE TABLE IF NOT EXISTS bill_payments (
  id                TEXT PRIMARY KEY,
  kind              TEXT NOT NULL CHECK (kind IN ('energy', 'water')),
  bill_id           TEXT NOT NULL,
  direction         TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  amount_agorot     INTEGER NOT NULL CHECK (typeof(amount_agorot) = 'integer' AND amount_agorot > 0),
  paid_on           TEXT NOT NULL,
  reference         TEXT NOT NULL DEFAULT '',
  client_request_id TEXT,
  by_id             TEXT,
  by_name           TEXT NOT NULL DEFAULT '',
  created_at        TEXT NOT NULL,
  cancelled_at      TEXT,
  cancelled_by_id   TEXT,
  cancelled_by_name TEXT,
  cancel_reason     TEXT
);
CREATE INDEX IF NOT EXISTS ix_bill_payments_bill ON bill_payments(kind, bill_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_bill_payments_request ON bill_payments(client_request_id) WHERE client_request_id IS NOT NULL;
