-- AKUVOX-READONLY-2610 (docs/changes/AKUVOX-READONLY-2610.md; review fixes, Fable 09.12, findings 8 and 14).
-- PROVISIONAL number 0231: the first free number on release/2600-all; a row merged earlier may take it - then renumber this file at
-- integration, the content does not depend on the number.
--
-- Why a grant's provisioning is held, and since when, on the grant row itself:
--   * hold_reason - `capabilities_not_read` (a station's capabilities were not read yet: the worker waits) or `station_read_only`
--                   (the grant was refused at a read-only station); NULL when nothing holds it
--   * held_since  - when the current hold began (UTC ISO); after services/access_grants.py HOLD_ALERT_S the existing
--                   `access.grant_attention` notice is raised once with the kind `held_<reason>`
-- Written WITHOUT a revision bump (an approver's open page is not made stale by a hold - review finding 14).
ALTER TABLE access_grants ADD COLUMN hold_reason TEXT CHECK (hold_reason IS NULL OR hold_reason IN ('capabilities_not_read', 'station_read_only'));
ALTER TABLE access_grants ADD COLUMN held_since TEXT;
-- Rollback: older code never reads the two columns (leave them).
