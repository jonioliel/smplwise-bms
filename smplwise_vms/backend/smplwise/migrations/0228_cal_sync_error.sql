-- CAL-BILL-2580 (fourth deep review, CU4-02): one entry the provider refuses for good (a permanent 4xx on its push or delete) no
-- longer stops every later push of the connection. The engine records the refusal on the entry itself and goes on with the rest:
-- `sync_flag = 'push_failed'` (shown in the "flagged for a decision" list with its reason) and `sync_error` = a small JSON object
-- {"code", "binding_id", "revision", "op", "at"}. The entry is not sent again until it changes (a new revision) or an administrator
-- keeps it ("keep" clears the mark: the next sync tries once more). A successful push clears both.
-- Number 0228: the last number on release/2570-train (v2.56.0 + the 2.57 rows) is 0227; renumber at the train if another branch takes it.
-- Additive only; older code never reads the column. Rollback: leave it (NULL everywhere = nothing refused).
ALTER TABLE cal_events ADD COLUMN sync_error TEXT;
