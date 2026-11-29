-- CAL-BILL-2580 (fourth deep review, CU4-02): one entry the provider refuses for good (a permanent 4xx on its push or delete) no
-- longer stops every later push of the connection. The engine records the refusal on the entry itself and goes on with the rest:
-- `sync_flag = 'push_failed'` (shown in the "flagged for a decision" list with its reason) and `sync_error` = a small JSON object
-- {"code", "binding_id", "revision", "op", "at"}. The entry is not sent again until it changes (a new revision) or an administrator
-- keeps it ("keep" clears the mark: the next sync tries once more). A successful push clears both.
-- Number 0229 (CAL-BILL-FIX6-2580): 0228 is taken by FIX-WA3-2572 (0228_door_emergency_attempt_by.sql, 2.57 train); first written as 0228.
-- CAL-BILL-FIX6-2580 also writes `sync_flag = 'delete_failed'` with this column (a refused delete of an entry gone in Arx).
-- Additive only; older code never reads the column. Rollback: leave it (NULL everywhere = nothing refused).
ALTER TABLE cal_events ADD COLUMN sync_error TEXT;
