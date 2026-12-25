-- PAYMENT-ASK-ONCE-2820 (docs/changes/PAYMENT-ASK-ONCE-2820.md): a demand for payment remembers the request that opened it, so the same request sent again
-- (the answer was lost, the system was started again) gets the demand that is there and opens no second one.
-- tenant_charges.client_request_id  the id the form was sent with; NULL = a demand from before, or of a client that sends none
-- tenant_charges.request_hash       SHA-256 of what was asked for: the same id with something else in it is refused
-- Additive only: two columns and an index; no row is rewritten. Rollback: older code never reads them.

ALTER TABLE tenant_charges ADD COLUMN client_request_id TEXT;
ALTER TABLE tenant_charges ADD COLUMN request_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS ux_tenant_charges_request ON tenant_charges(client_request_id) WHERE client_request_id IS NOT NULL;
