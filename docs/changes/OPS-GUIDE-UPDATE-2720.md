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

## Update 2026-12-21 - the operations guide brought to 2.75.0

Documentation only; no product file changed. Base `origin/pilot/TRAIN-2750-VERSION-BUMP` (`50b538b90`), merged into this branch. The guide that changed is public and general: `docs/operations/OPERATOR_GUIDE_HE.md` (Hebrew stays Hebrew). The earlier site-specific guide stays private, outside the repository.

### What changed

- `docs/operations/OPERATOR_GUIDE_HE.md`: status header; paths fixed in chapter 1 and 4; three new chapters. Chapter 18 - what to do after each update from 2.53 to 2.75.0 (migrations, bridge, restarts, rollback notes), from the "Install" sections of `smplwise_vms/CHANGELOG.md`. Chapter 19 - opening the Tenant Relations module on a new site (what to turn on and in which order, what stays off, committee mode, the lobby poster, how to check it). Chapter 20 - going back to an earlier version (the automatic "before upgrade" backup by its note, a per-version warning table, and the warning that restoring a full Home Assistant backup breaks WisKey, whose rollback is done only through Arx).
- `docs/user-guide/he/72-operator-by-job_HE.md`: one pointer line (the page stops at 2.59; chapters 18 to 20 cover 2.60 to 2.75.0).

### Steps found wrong in the old guide (fixed)

- "System > Diagnostics > Bridge" is now Settings > General > the "Arx bridge" tab; "System > Settings > Backups" is Settings > General > "Backup and restore"; "System > Storage" is Settings > Storage; "intake from the NVR" reads "intake from the recorder" in the screen; the time check moved into the setup wizard.
- Not verified against the screen: the camera sync tab name (chapter 1, row 7) and every "System > ..." path in chapters 9 to 15.

### Not verified (needs a device or an owner)

- How to install an older add-on version in the home system (the backup card only says "through Home Assistant").
- Whether a restore asks for an add-on restart.
- The exact name of the WhatsApp channel use for resident codes (not in the interface texts).
- The route count 2167 (copied from the CHANGELOG, `scripts/api_inventory.py` not re-run).
- (Settled 2026-12-21, see the second update below: the full-restore warning was tested in the test lab on synthetic data.)

### Tests

None run for the product. Checks run on the guide: `scripts/docs_he_check.py` (no new drift; both guides are "original" Hebrew), a script that every repository path named in the new chapters exists, and a scan of the guide for addresses, MAC addresses, URLs and secrets (none). `scripts/release_check.py` was not run: it is the full release check, not a documentation check. NOT_RUN: the server-side lanes (nothing needed).

### Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `OPS-GUIDE-UPDATE-2720`:

- `status`: `REVIEW`
- `evidence` (one line): `2026-12-21: docs/operations/OPERATOR_GUIDE_HE.md brought to 2.75.0 - stale paths fixed, chapter 18 (2.53 to 2.75.0 after-update steps), chapter 19 (opening Tenant Relations on a new site, committee mode, lobby poster), chapter 20 (rollback by the auto-pre-upgrade backup note; a full Home Assistant restore breaks WisKey, WisKey rollback only through Arx); every path checked against the 2.75.0 interface catalogue. Documentation only; unverified items listed in docs/changes/OPS-GUIDE-UPDATE-2720.md.`

`management/test_catalog.json`, entry `AT-OPS-GUIDE-UPDATE-2720-1`:

- `status`: `NOT_RUN` (a documentation check by reading; the lead's read is the acceptance)
- `evidence`: `["docs/changes/OPS-GUIDE-UPDATE-2720.md", "docs/operations/OPERATOR_GUIDE_HE.md"]`

## Update 2026-12-21 (2) - R3 note

- `docs/operations/WISKEY_ACTIVATION_RUNBOOK.md`: a short note under the rollback table says a full Home Assistant restore is not a way back for WisKey, and points to chapter 20 of the operations guide.
- Evidence (private lab report, nothing quoted): on synthetic data in the test lab on 2026-12-20 an upgrade passed, a rollback by swapping the component tree through Arx passed, and both a full Home Assistant restore and copying the storage folder back failed with `storage_path_rebound`. This replaces the earlier "not tested" statement above. Chapter 20.4 of the guide was corrected to match.

## Update 2026-12-21 (3) - the management guide brought to 2.75.0

`docs/guides/tenants/MANAGEMENT_GUIDE_HE.md` updated against the code and the Hebrew catalogue: version header and markers, the "what is not there yet" list (committee mode, Arabic and Russian, parking, import area column now exist), the three committee permissions, the committee tab and its settings (new sections 12.1 to 12.3), schedule values, the lobby poster and its stale-poster warning (section 4.1), the page languages, parking and the area column in the structure and import chapters, the import template download, the pairing-hold warning and its two settings, the checklist and the common faults. Names were taken from the interface catalogue (for example the setting is "committee mode in the app", the health line is "Repeated pairing holds"). Not checked on a real phone or device. `MANAGEMENT_GUIDE_EN.md` was not touched and is now behind the Hebrew text (the README says the Hebrew text rules).

## Update 2026-12-21 (4) - chapters 9 to 15 of the operations guide checked against the code

Every path in chapters 9 to 15 was checked against the router, the Hebrew catalogue and the settings tabs of 2.75.0 (no live interface). Wrong and fixed: "System > Security > Cameras" (now Settings > Security > Cameras), "Settings > Video and media" (now Settings > General > Video and media), "Settings > Display" (now Settings > General > Appearance and display, where the "System look" card sits). Confirmed by source: Settings > Connections with the "Add NVR", "Check connection" and "Restart" keys, Settings > General > Health and jobs, Settings > Notifications, the Infrastructure area with the electricity meters tabs, Settings > Infrastructure > Prices and VAT, Settings > General > Tabs. Still marked "to check": the name of the camera sync key (chapter 1 row 7) and the card name "Look" in chapter 14. The registry lines above are unchanged.

## Update 2026-12-21 (5) - the English management guide

`docs/guides/tenants/MANAGEMENT_GUIDE_EN.md` brought in step with the Hebrew text of 2.75.0 (same sections: version and markers, "not yet" list, committee permissions, 12.1 to 12.3, lobby poster, page languages, parking, area column, import template, pairing holds, checklist, faults). Screen and setting names come from the English catalogue (for example "Committee and permissions", "Committee mode in the app", "Lobby poster", "Mark replaced", "Download the template (Excel)", "Repeated pairing holds", "Confirm before sensitive changes"). Not in the English catalogue, so described and not quoted: the committee member's schedule changes row on the residents' page. The Hebrew text rules where they differ.
