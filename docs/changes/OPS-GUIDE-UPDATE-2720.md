# OPS-GUIDE-UPDATE-2720 - field install guide updated for 2.72

## State and next step

- Branch `pilot/OPS-GUIDE-UPDATE-2720`, cut from `origin/release/2720-all` (`8449ef1a9`). Documentation only; no product file changed.
- The site-specific guide (Hebrew) is private and stays outside the repository. This note records only the general content.
- Next: the lead reads the guide, and refreshes it against the final 2.72.0 release notes before the install (2.72.0 was not yet published when this was written).

## What the guide now covers (general wording)

Every statement was checked against the code and the 2.72.0 CHANGELOG section on the train branch.

- Versions: add-on 2.72.0 (`config.yaml`, `Dockerfile`); bridge component stays 0.10.12 (no file under `custom_components/` changed since v2.71.0); WisKey stays on its current pinned release; Home Assistant must not move to 2027.1.
- Migrations: none in 2.72 (highest remains 0253). One new start-up step (`ensure_tenants_privacy_schema`) rebuilds the privacy-request columns only on a database that ran an interim 2.71 build; its failure does not stop start-up.
- User-visible fixes: automations, schedules and armed door automations are bound to the database at start-up; a focused room in the 3D view stays in sight; a home-system sign-in ends the Arx session it replaces on the server; privacy-on-behalf limits count by phone number and survive a restore (module off by default).
- New checks in the post-install list: automations and schedules populated right after a restart (read only); remote sign-in test done in a separate browser because it now ends the Arx session in the same browser.
- Rollback: restore the "auto-pre-upgrade" backup noted "before upgrade 2.71.0 -> 2.72.0"; on 2.71.0 the restart-time automations fault returns (open the automations screen once after each restart).

## Marked "verify at install" (cannot be checked without a device)

- Update size; the list of migrations that ran, from the add-on log; whether the new start-up step logs anything.
- Whether the site has an armed door automation, and a 3D plan.
- Rollback from 2.72 to 2.71.0 (same schema by the code, never exercised); a partial add-on restore of a 2.72 backup onto an older version.
- Final API route count from `scripts/api_inventory.py` (the guide says 2144, as at 2.71.0).
- Home Assistant 2027.1 behaviour: the prep tests (HA-2701-PREP-2720) use fake data only.

## Tests

None run: no code changed. NOT_RUN: nothing server-side is needed.
