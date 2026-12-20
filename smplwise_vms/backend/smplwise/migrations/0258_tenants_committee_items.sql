-- TENANTS-COMMITTEE-SCHEDULES-2740 (docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md; design docs/changes/CR-TENANTS-1B-2740.md
-- sections 5.3, 5.5, 5.6, 6 and 7): schedule values exposed to a building's committee, and the committee's change requests.
--
-- NUMBER: 0258, final (RELEASE-2740-TRAIN kept the row's number: 0256 the committee, 0257 the parking kind, 0258 this file; the change
-- request had named 0256). Nothing reads the number. Every statement is IF NOT EXISTS - so a lab or developer database that ran an
-- earlier build of this branch keeps its old tables (no `sent_at`, three triggers fewer): drop them before this build runs (re-check R3).
--
-- tenant_committee_items: ONE value of ONE slot of ONE schedule that a system administrator exposed to the committee of ONE building.
--   `field` start | stop (a clock time) or duration (stop minus start); `value_min` / `value_max` / `step` the bound, in minutes (a time:
--   minutes after midnight; a duration: minutes); `value` the value as last read or applied. `fingerprint` covers the whole schedule
--   with the exposed value blanked: anything else that changes outside Arx breaks the item (`needs_exposure`). `sensitive` / `lowering`
--   as classified at exposure (a sensitive item's every change waits for a manager). `exposed_by` the administrator whose standing
--   authority an immediate change runs on (re-checked on every change). State active / paused / needs_exposure / withdrawn; one live
--   item per schedule (the fingerprint of one would break with every change of another). No name of a person, no number.
-- tenant_committee_changes: one request of the committee (a change or an undo) or of a manager (an undo). An UPDATE moves the state
--   FORWARD only (the trigger below): queued -> waiting_approval / applying / failed / expired / withdrawn; waiting_approval ->
--   applying / declined / expired / withdrawn; applying -> applied / failed / unknown; unknown -> applied / failed; applied -> undone.
--   `member_id` / `device_id`: the seat that asked (opaque ids; the membership row names the card). `authority`: the user whose rights
--   carried it out (the exposer for an immediate change, the approver otherwise). `op_id`: the schedule operation that wrote it.
--   `sent_at`: when the change was handed to the schedule update path (an unknown outcome is held a short while after it before an old
--   value read counts as "not applied"). `reason`: a closed word.
-- What the triggers hold, exactly (review F5):
--   * UPDATE: the state moves forward only; what was asked (item, building, kind, undo_of, who, from, to, requested_at) never changes;
--     `authority`, `decided_by`, `decided_at`, `op_id`, `sent_at` are written once (NULL -> a value, never another value).
--   * INSERT: a row whose id exists is skipped, in both tables - `INSERT OR REPLACE` never rewrites a row (SQLite runs no delete trigger
--     for a REPLACE unless `recursive_triggers` is on, which the application does not set); a change row whose item is not there is
--     skipped too. A row may be BORN in any state: a restore merges the archive's rows as they were (services/tenants/backup_lists:
--     APPEND_ONLY), and committee_items.after_restore then stops every item and expires every queued / waiting request.
--   * DELETE: a live request (queued, waiting, applying, unknown) is never deleted, nor any row of the last 28 days (the retention
--     floor is a month); a restore never empties the table.
--   * The items table has no update trigger: the bound, the names, the pause and the state are edited by the application, whose rules
--     (a fresh read of the schedule, the exposer's rights) are not expressible here.
-- Additive only: two new tables, their indexes and six triggers; no row of an existing table is touched.
-- Rollback: older code never reads these tables; nothing they hold changes a schedule by itself (only the executor of this row does).

CREATE TABLE IF NOT EXISTS tenant_committee_items (
  id              TEXT PRIMARY KEY,
  building_id     TEXT NOT NULL,
  schedule_id     TEXT NOT NULL,
  slot_index      INTEGER NOT NULL CHECK (slot_index >= 0),
  field           TEXT NOT NULL CHECK (field IN ('start', 'stop', 'duration')),
  value_min       INTEGER NOT NULL CHECK (value_min >= 0 AND value_min <= 1440),
  value_max       INTEGER NOT NULL CHECK (value_max >= 0 AND value_max <= 1440),
  step            INTEGER NOT NULL CHECK (step IN (1, 5, 10, 15, 30, 60)),
  value           INTEGER NOT NULL CHECK (value >= 0 AND value <= 1440),
  name_he         TEXT NOT NULL,
  name_en         TEXT NOT NULL DEFAULT '',
  sensitive       INTEGER NOT NULL DEFAULT 0 CHECK (sensitive IN (0, 1)),
  lowering        INTEGER NOT NULL DEFAULT 0 CHECK (lowering IN (0, 1)),
  fingerprint     TEXT NOT NULL,
  schedule_revision TEXT NOT NULL,
  state           TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'paused', 'needs_exposure', 'withdrawn')),
  broken_reason   TEXT,
  exposed_by      TEXT NOT NULL,
  exposed_at      TEXT NOT NULL,
  updated_by      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  withdrawn_at    TEXT,
  revision        INTEGER NOT NULL DEFAULT 1,
  CHECK (value_min <= value_max)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tenant_committee_items_live ON tenant_committee_items (schedule_id) WHERE state != 'withdrawn';
CREATE INDEX IF NOT EXISTS idx_tenant_committee_items_building ON tenant_committee_items (building_id, state);

CREATE TABLE IF NOT EXISTS tenant_committee_changes (
  id              TEXT PRIMARY KEY,
  item_id         TEXT NOT NULL REFERENCES tenant_committee_items(id),
  building_id     TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('change', 'undo')),
  undo_of         TEXT,
  by_kind         TEXT NOT NULL CHECK (by_kind IN ('member', 'user')),
  member_id       TEXT,
  device_id       TEXT,
  by_user         TEXT,
  value_from      INTEGER NOT NULL CHECK (value_from >= 0 AND value_from <= 1440),
  value_to        INTEGER NOT NULL CHECK (value_to >= 0 AND value_to <= 1440),
  state           TEXT NOT NULL CHECK (state IN ('queued', 'waiting_approval', 'applying', 'applied', 'declined', 'failed', 'undone', 'expired',
                                                 'withdrawn', 'unknown')),
  wait_reason     TEXT,
  reason          TEXT,
  requested_at    TEXT NOT NULL,
  decided_by      TEXT,
  decided_at      TEXT,
  applied_at      TEXT,
  authority       TEXT,
  op_id           TEXT,
  revision_after  TEXT,
  sent_at         TEXT,
  updated_at      TEXT NOT NULL,
  CHECK ((by_kind = 'member' AND member_id IS NOT NULL AND device_id IS NOT NULL) OR (by_kind = 'user' AND by_user IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_tenant_committee_changes_item ON tenant_committee_changes (item_id, state, requested_at);
CREATE INDEX IF NOT EXISTS idx_tenant_committee_changes_building ON tenant_committee_changes (building_id, state, requested_at);
CREATE INDEX IF NOT EXISTS idx_tenant_committee_changes_state ON tenant_committee_changes (state, requested_at);

-- an UPDATE moves the state forward only
CREATE TRIGGER IF NOT EXISTS tenant_committee_change_forward BEFORE UPDATE OF state ON tenant_committee_changes
WHEN NEW.state != OLD.state AND NOT (
     (OLD.state = 'queued' AND NEW.state IN ('waiting_approval', 'applying', 'failed', 'expired', 'withdrawn'))
  OR (OLD.state = 'waiting_approval' AND NEW.state IN ('applying', 'declined', 'expired', 'withdrawn'))
  OR (OLD.state = 'applying' AND NEW.state IN ('applied', 'failed', 'unknown'))
  OR (OLD.state = 'unknown' AND NEW.state IN ('applied', 'failed'))
  OR (OLD.state = 'applied' AND NEW.state = 'undone'))
BEGIN
  SELECT RAISE(ABORT, 'tenant_committee_change_forward_only');
END;

-- an UPDATE never changes what was asked
CREATE TRIGGER IF NOT EXISTS tenant_committee_change_fixed BEFORE UPDATE OF item_id, building_id, kind, undo_of, by_kind, member_id, device_id,
  by_user, value_from, value_to, requested_at ON tenant_committee_changes
BEGIN
  SELECT RAISE(ABORT, 'tenant_committee_change_fixed');
END;

-- a live request is never deleted, nor any row of the last 28 days (the retention pass deletes older settled rows)
CREATE TRIGGER IF NOT EXISTS tenant_committee_change_keep BEFORE DELETE ON tenant_committee_changes
WHEN OLD.state IN ('queued', 'waiting_approval', 'applying', 'unknown')
  OR OLD.requested_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-28 days')
BEGIN
  SELECT RAISE(ABORT, 'tenant_committee_change_kept');
END;

-- who carried a change out, who decided it, the operation and the hand-over time are written once (review F5)
CREATE TRIGGER IF NOT EXISTS tenant_committee_change_once BEFORE UPDATE OF authority, decided_by, decided_at, op_id, sent_at
ON tenant_committee_changes
WHEN (OLD.authority IS NOT NULL AND NEW.authority IS NOT OLD.authority)
  OR (OLD.decided_by IS NOT NULL AND NEW.decided_by IS NOT OLD.decided_by)
  OR (OLD.decided_at IS NOT NULL AND NEW.decided_at IS NOT OLD.decided_at)
  OR (OLD.op_id IS NOT NULL AND NEW.op_id IS NOT OLD.op_id)
  OR (OLD.sent_at IS NOT NULL AND NEW.sent_at IS NOT OLD.sent_at)
BEGIN
  SELECT RAISE(ABORT, 'tenant_committee_change_once');
END;

-- a row is written once: an INSERT of an id that exists is skipped, so a restore merges and INSERT OR REPLACE rewrites nothing (review F1,
-- F5); a change whose item is not there is skipped too (a restore's row of an item the restore did not bring)
CREATE TRIGGER IF NOT EXISTS tenant_committee_item_no_replace BEFORE INSERT ON tenant_committee_items
WHEN EXISTS (SELECT 1 FROM tenant_committee_items WHERE id = NEW.id)
BEGIN
  SELECT RAISE(IGNORE);
END;

CREATE TRIGGER IF NOT EXISTS tenant_committee_change_no_replace BEFORE INSERT ON tenant_committee_changes
WHEN EXISTS (SELECT 1 FROM tenant_committee_changes WHERE id = NEW.id)
  OR NOT EXISTS (SELECT 1 FROM tenant_committee_items WHERE id = NEW.item_id)
BEGIN
  SELECT RAISE(IGNORE);
END;
