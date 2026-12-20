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

## Update 2026-12-20 - the guide refreshed for 2.73 and the 2.74 train

Documentation only; no product file changed. The guide stays private (the 2.73 install guide in the private planning folder, outside the repository; this note carries only general wording).

### Sources read

- 2.73: the 2.73.0 section of `smplwise_vms/CHANGELOG.md` and `docs/changes/RELEASE-2730-TRAIN.md` on `origin/main` (`3d189c7b5`, tag `v2.73.0`).
- 2.74: the change notes on `origin/pilot/TRAIN-2740` at `99ede24cd` (SCREEN, SCHEDULES, STEPUP as first merged, AUTH-REPLACE-GAPS, COOKIE-HOST-PREFIX and its public part, IMPORT-TEMPLATE, LAUNCH-KIT, UNIT-KIND-PARKING, WISKEY-GRANTS-CONTRACT, REGISTRY-DELIVERED-AUDIT) and, for row MODE, the note on `origin/pilot/TENANTS-COMMITTEE-MODE-2740` (`d1489647a`; not yet in the train branch).

### What was added to the guide

- 2.73 re-checked against the final CHANGELOG: the guide already matched it. One fact was verified and recorded: the API inventory at `v2.73.0` lists 2146 routes (2144 plus the two new ones). The public-hostname recommendation (an orange health warning when the public pages share the operator's hostname) was added.
- A new chapter 7, "what is expected in 2.74", every statement marked "to be confirmed at release": migrations 0256, 0257 and 0258 (highest 0258); sign-in replacement now ends the replaced session on every sign-in route, and an open second step is dropped; the public pages' cookies move to the `__Host-` prefix without signing anyone out (legacy read until at least 2027-03-22); the committee screen, committee mode on the residents' page, the step-up on committee actions, and committee schedule values (server side only); parking as a unit kind; the import template download; documents-only rows (launch kit, WisKey grants contract, delivered-rows audit); the route count at the train head (2164, not final); rollback unknown.

### Marked "to be confirmed at release" (cannot be known now)

- Whether 2.74 is published, its final contents, its CHANGELOG section and release notes, its migration numbers and update size.
- `docs/changes/RELEASE-2740-TRAIN.md`: cited by several notes, absent from `origin/pilot/TRAIN-2740` at `99ede24cd`.
- Whether rows MODE and STEPUP (the later review fixes) join the 2.74 train; both sit on their own pilot branches.
- Migration 0257 copies the units table with the new kind: unlike 0254 to 0256 it is not described as "adds columns only"; check against the final release notes.
- Whether the bridge component changes in 2.74 (not compared yet).
- Rollback from 2.74 to 2.73.0.
- The server-side test lanes of the 2.74 rows (NOT_RUN in their notes).

### Tests

None run: no code changed. NOT_RUN: nothing.

### Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `OPS-GUIDE-UPDATE-2720`:

- `status`: `REVIEW`
- `evidence` (one line): `2026-12-20: the private field guide refreshed for 2.73.0 (checked against the final CHANGELOG, RELEASE-2730-TRAIN and the v2.73.0 route count) and a chapter on the 2.74 train added from pilot/TRAIN-2740 at 99ede24cd, every 2.74 statement marked to be confirmed at release. Documentation only; no tests. 2.74 not published; RELEASE-2740-TRAIN.md not yet on the train branch. Change note docs/changes/OPS-GUIDE-UPDATE-2720.md.`

`management/test_catalog.json`, entry `AT-OPS-GUIDE-UPDATE-2720-1`:

- `status`: `NOT_RUN` (a documentation check by reading; the lead's read of the private guide is the acceptance)
- `evidence`: `["docs/changes/OPS-GUIDE-UPDATE-2720.md"]`
