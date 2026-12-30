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
