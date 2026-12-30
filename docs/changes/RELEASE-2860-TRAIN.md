# RELEASE-2860-TRAIN - the train of 2.86.0 (draft)

Branch `local/TRAIN-2860-DRAFT`, on the head of 2.85.0 that went to its full gate (`038a04c18e`, merged in da0851924b; the first one was `89d8a426c7`). After the publish the base is the tag `v2.85.0`. Plain merges only. Nothing of this branch is on GitHub.
The built interface under `smplwise_vms/www/` is still the one of 2.85.0. The one of 2.86.0 is built on the server at the cut.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | PASSWORD-CHANGE-2860 | `47172a93ca` | merge ec7cb4b761 |
| 2 | ARX-SYSTEM-ADMIN-2860 | `241e65d046` | merges 00631f4893, a4dc9c9ac6 and c762bb5461, and c346754edd (the number of the migration) |
| 3 | ENTRY-SLIM-2860 | `93299dd89f` | merge 6ba171e753 |
| 4 | RENAME-PLACES-2860 | `e448ced45d` | merge 39d455444c; its server, the numbers of the floor of a meter and the rule of the sub-areas. The window that changes a name is not in it. After it: 1b85ffcd42, a type in the helper of `unit-rooms-by-id-2860.spec.ts` |
<!-- end of the rows in the train -->

The first three had no conflict. RENAME-PLACES-2860 had two: `frontend/src/screens/devices-layout.ts`, the import lines only (`getEntityPool` from `../api/devices-entry`, the type
`PoolEntity` from `../api/devices`, `roomLabels` from `../api/room-labels`, all stay), and `smplwise/db.py`, the guarded numbers (both stay). Changed on both sides and merged by git: `error_text_en.json`, `routers/devices.py`, `services/backup.py`.

## 1. What each one is

- PASSWORD-CHANGE-2860: an Arx user changes their own password in the account page, an administrator changes the password of another Arx user, and the user is told
- ARX-SYSTEM-ADMIN-2860: an Arx user can be appointed as a system administrator, signs in with two-step verification every time, and another system administrator is changed from inside the building's network only; a file above 64 KB goes up from outside also after a pause
- ENTRY-SLIM-2860: the file that is loaded before the first screen is about 10 percent smaller; the rest of the code comes with the screen that uses it
- RENAME-PLACES-2860: the server of a name of our own for a floor and a room of the home system, without a screen yet; a meter with a place of its own goes under the floor by the link of the two floors, and by the name only without a link; the screens find a room by its id and not by its name; editing sub-areas goes by every floor of the map that the rooms stand on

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
| the window that changes a name (RENAME-PLACES-2860, the same branch) | `70c2fd9382` none; its head is not final yet |

## 4. The scope of the gate

Full. New in the short checks: the page specs that meet a changed shared component also run on the tablet project, and the ones that need the dev server run there.

## 5. Before the cut

- [ ] 2.85.0 is published, and this branch holds `v2.85.0`
- [ ] the rows are registered
- [x] the section of 2.86.0 in the changelog, a draft until the version commit
- [ ] the window that changes a name, approved by the owner on 30.12: in when it is ready by 31.12.2026 18:00 (then `docs_2860.py with-window`), or a later version. Without it `unit-fix-fe2-2570.spec.ts` (FE2-14) is red: nothing imports the generated types `wire-place-names`. The window imports them
