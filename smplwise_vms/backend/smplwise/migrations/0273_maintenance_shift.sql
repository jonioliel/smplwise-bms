-- SHIFT-MAINTENANCE-2820 (docs/changes/SHIFT-MAINTENANCE-2820.md): an hour and a team for a round or a preventive task.
--
-- Additive only: two columns that are NULL for every task that exists, so an old task is planned and judged by its day exactly as before.
-- due_time: the local hour ('HH:MM', the installation's zone) of every occurrence; NULL = by the day.
-- owner_team_id: shift_teams.id, "whoever of the team is on shift", in place of owner_user_id (never both). Who that is is computed from the board
--   when it is read and never stored, so nobody stays responsible after the shift. No foreign key: the archive of a project carries the tasks and not
--   the teams; a team that is closed or unknown reads as "nobody".
-- Rollback: older code never reads the columns.

ALTER TABLE maint_tasks ADD COLUMN due_time TEXT CHECK (due_time IS NULL OR (due_time GLOB '[0-2][0-9]:[0-5][0-9]' AND due_time < '24:00'));
ALTER TABLE maint_tasks ADD COLUMN owner_team_id TEXT;
CREATE INDEX idx_maint_tasks_owner_team ON maint_tasks (owner_team_id) WHERE owner_team_id IS NOT NULL;
