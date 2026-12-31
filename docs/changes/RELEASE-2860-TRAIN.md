# RELEASE-2860-TRAIN - the train of 2.86.0

Branch `pilot/TRAIN-2860`, on the tag `v2.85.0` (merged in 04383a069d; until then a draft on the gated head `038a04c18e`). Plain merges only. Nothing of this branch is on GitHub before the publish.
The built interface under `smplwise_vms/www/` is still the one of 2.85.0. The one of 2.86.0 is built on the server at the cut.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | PASSWORD-CHANGE-2860 | `47172a93ca` | merge ec7cb4b761 |
| 2 | ARX-SYSTEM-ADMIN-2860 | `241e65d046` | merges 00631f4893, a4dc9c9ac6 and c762bb5461, and c346754edd (the number of the migration) |
| 3 | ENTRY-SLIM-2860 | `93299dd89f` | merge 6ba171e753 |
| 4 | RENAME-PLACES-2860 | `f28835369d` | merges 39d455444c (e448ced45d: the server, the floor of a meter and the rule of the sub-areas) and 96adf6fbb8 (the window that changes a name), and 1b85ffcd42, a type in the helper of `unit-rooms-by-id-2860.spec.ts` |
| 5 | SUBAREA-STATE-2860 | `b4d250efb5` | made on the train |
<!-- end of the rows in the train -->

The first three had no conflict. RENAME-PLACES-2860 had two: `frontend/src/screens/devices-layout.ts`, the import lines only (`getEntityPool` from `../api/devices-entry`, the type
`PoolEntity` from `../api/devices`, `roomLabels` from `../api/room-labels`, all stay), and `smplwise/db.py`, the guarded numbers (both stay). The second merge of it had none. Changed on both sides and merged by git: `error_text_en.json`, `routers/devices.py`, `services/backup.py`.

## 1. What each one is

- PASSWORD-CHANGE-2860: an Arx user changes their own password in the account page, an administrator changes the password of another Arx user, and the user is told
- ARX-SYSTEM-ADMIN-2860: an Arx user can be appointed as a system administrator, signs in with two-step verification every time, and another system administrator is changed from inside the building's network only; a file above 64 KB goes up from outside also after a pause
- ENTRY-SLIM-2860: the file that is loaded before the first screen is about 10 percent smaller; the rest of the code comes with the screen that uses it
- RENAME-PLACES-2860: a floor, a sub-area and a room get a name of our own from the menus of the devices screen, and the linked place of the map takes it when it is marked; a meter with a place of its own goes under the floor by the link of the two floors, and by the name only without a link; the screens find a room by its id and not by its name; editing sub-areas goes by every floor of the map that the rooms stand on
- SUBAREA-STATE-2860: the row of a sub-area on the home screen says whether something in it is on, and how many of each kind, not of the lights alone

## 2. Migrations

| Number | Row | State |
|---|---|---|
| 0283 | FLOOR-SUBAREAS-2850 | the last one of 2.85.0 |
| 0284 | ARX-SYSTEM-ADMIN-2860 | 0285 on its branch. One new table, `IF NOT EXISTS`, and guarded in `db.py`: a database that gave the number to another file gets the table when the server starts |
| 0285 | RENAME-PLACES-2860 | 0287 on its branch. One new table and a column in each of `ha_floors` and `ha_areas`; guarded like 0284 (`tests/test_migration_numbers_2860.py`: a database that ran either branch, both, or another file with the number) |
| the next free one | the schedule on a place itself | 0284 on its branch: it has to change there or here before it boards |

## 3. Trial merges, not in the train

| Row | Head | Conflicts |
|---|---|---|
| the schedule on a place itself | `8477296a5e` | two: the same lines of `smplwise/db.py`, and `frontend/src/screens/schedules-logic.ts`; and the number of its migration is taken |

## 4. The scope of the gate

Full. New in the short checks: the page specs that meet a changed shared component also run on the tablet project, and the ones that need the dev server run there.

## 5. Before the cut

- [x] 2.85.0 is published, and this branch holds `v2.85.0`
- [x] the rows are registered
- [x] the section of 2.86.0 in the changelog, a draft until the version commit
- [x] the window that changes a name, approved by the owner on 30.12, with its lines in the changelog (`docs_2860.py with-window`)

## 6. The round before the gate (30.12, on e45d68172b)

The server tests, the unit specs, the page specs on three sizes and the pictures. What fell, and what was done (4ddffe94cc):

- the picker of an Arx user offered the role of a system administrator for a site, a building and a floor, which the server refuses: it is offered for the whole system only
- the account page moved down by 12 pixels for everybody: a block with nothing to show still took the gap. It takes no space now, and no picture was changed
- `test_mfa_stepup_gates_2490`: the four checks of the sub-areas that run after the route's own require() are listed with their reason
- `unit-load-failed-2820:90` on the tablet: a write that keeps what is stored may come once more under load; the test asks that no write drops a stored value
- `evidence-pwa-push:141` needs `frontend/dist`, which the round does not keep; it runs in the gate
- `evidence-studio-room-occlude:185` on the tablet: nothing of the 3D plan changed in this version; the gate runs it again

## 8. The release gate and the publish (2026-12-31)

* **Run 1, full (`tr2860r1`):** at `7806222ec3`, 30.12 17:52 to 22:44 UTC, 292 min: **FAIL**, 4 server tests in 2 places.
  Server 64,052 passed, 4 failed, 41 skipped. Screens on the build 41,860 passed, on the development server 2,209, on the fixture server 324; pictures 542 compared by pixels and 72 more; the types, the static checks, the build of the application and of the residents' page and the release check passed.
  * `test_backup_left_out_2820` (1), the product: the list of what a backup leaves out did not name the new table of migration 0284. One line, corrected in `7b25666590`.
  * `test_restore_keeps_removed_2810` (3), the test: it still built its user in the way of before 2.86.0. Corrected in the same commit, all its cases kept.
  * Two browser tests failed once and passed when they ran again: `lost-edits-2820:24` on a phone and `bill-catch-up-setting-2820:94` on a desktop. Both acted before the state they need was there. Made steady in `dbb3995bd8` and `c64fae8048`, together with `unit-load-failed-rest-a2-2830:280`.
* **Between the runs** one line of the product changed (above), one server test and three browser specs. No screen, no migration and no built file changed.
* **Run 2, targeted (`tr2860r2`, `--after` run 1):** at `c64fae8048`, 30.12 23:02 to 23:35 UTC, 32 min: **PASS**.
  Server 12,070 passed, none failed, 13 skipped. Screens on the build 1,235 passed, on the development server 50, on the fixture server 1. The types, the static checks, both builds, the release check and the build of the add-on passed. No failure, and no test had to run twice. Everything that failed in run 1 ran and passed. The rest of the pages and the pictures were not run again: they stand on run 1.
* **NOT_RUN:** what needs a live system or a backend of its own: the tests that skip themselves without one, in the skipped counts above.
* **Not measured:** no real site; what a real system would answer was simulated.
* Nothing was installed at a site.
