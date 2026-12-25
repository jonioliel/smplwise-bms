-- BILL-CREDIT-NEXT-2830 (docs/changes/BILL-CREDIT-NEXT-2830.md): what was paid above a bill comes off the next one.
-- A use of a credit is two rows of bill_payments with the same credit_use: `out` on the bill that was paid too much, and `in` on the bill it came off.
-- credit_bill_id   the other bill
-- credit_number    its number, as it was then
-- Rows from before are payments and stay so (null). Additive only. Rollback: older code reads the two rows as a refund and a payment, and the sums stay right.

ALTER TABLE bill_payments ADD COLUMN credit_use TEXT;
ALTER TABLE bill_payments ADD COLUMN credit_bill_id TEXT;
ALTER TABLE bill_payments ADD COLUMN credit_number TEXT;
CREATE INDEX IF NOT EXISTS ix_bill_payments_credit ON bill_payments(credit_use) WHERE credit_use IS NOT NULL;
