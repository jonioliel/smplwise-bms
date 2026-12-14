-- SHIFT-AUTO-2670 (docs/changes/SHIFT-AUTO-2670.md): the shift summary that sends itself - which shift was dealt with, and what happened to
-- each person's message.
--
-- Number 0242 is reserved for this row (0240 and 0241 belong to other rows of the same version). Every statement is IF NOT EXISTS.
--
-- shift_deliveries: one row per shift the automatic sending dealt with; the unique key is what makes it one message per shift, whatever
-- restarts, however the clock moves and however late the shift is closed.
--   shift_key    'h:<handover id>'   a shift somebody handed over
--                'd:<YYYY-MM-DD>'    the morning summary of that local day
--                'e:<UTC instant>'   a shift nobody closed, by its usual end (only when the manager asked for those too)
--   window_from  / window_to         UTC ISO instants: the period the message covers
--   outcome      planned (a message for every chosen person) | nobody (nobody worked: nothing sent) | already_sent (a shift closed after its
--                message had gone out) | missed (the server was not running for too long: nothing stale is sent)
-- shift_delivery_sends: one row per (shift, channel, person), the columns of insights_report_sends, so the same delivery rules run over it
-- (services/insights_delivery.Ledger). No address, number or message text is stored.
-- Additive only: two new tables. Rollback: older code never reads them (leave them, or drop both to forget what was sent).

CREATE TABLE IF NOT EXISTS shift_deliveries (
  id           TEXT PRIMARY KEY,
  shift_key    TEXT NOT NULL UNIQUE,
  kind         TEXT NOT NULL CHECK (kind IN ('handover', 'morning', 'unattended')),
  window_from  TEXT NOT NULL,
  window_to    TEXT NOT NULL,
  outcome      TEXT NOT NULL CHECK (outcome IN ('planned', 'nobody', 'already_sent', 'missed')),
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shift_deliveries_to ON shift_deliveries (window_to);

CREATE TABLE IF NOT EXISTS shift_delivery_sends (
  id           TEXT PRIMARY KEY,
  shift_id     TEXT NOT NULL,
  channel      TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  user_id      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'held', 'retry', 'sent', 'failed', 'skipped')),
  reason       TEXT,
  attempts     INTEGER NOT NULL DEFAULT 0,
  not_before   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  finished_at  TEXT,
  UNIQUE (shift_id, channel, user_id)
);
CREATE INDEX IF NOT EXISTS idx_shift_delivery_sends_due ON shift_delivery_sends (status, not_before);
