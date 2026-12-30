# RELEASE-2860-TRAIN - the train of 2.86.0 (draft)

Branch `local/TRAIN-2860-DRAFT`, on the head of 2.85.0 that went to its full gate (`89d8a426c7`). After the publish the base is the tag `v2.85.0`. Plain merges only. Nothing of this branch is on GitHub.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | PASSWORD-CHANGE-2860 | `47172a93ca` | merge ec7cb4b761 |
| 2 | ARX-SYSTEM-ADMIN-2860 | `241e65d046` | merges 00631f4893, a4dc9c9ac6 and c762bb5461, and c346754edd (the number of the migration) |
| 3 | ENTRY-SLIM-2860 | `93299dd89f` | merge 6ba171e753 |
<!-- end of the rows in the train -->

No merge had a conflict. Changed on both sides and merged by git: `error_text_en.json`, `routers/devices.py`, `services/backup.py`.

## 1. What each one is

- PASSWORD-CHANGE-2860: an Arx user changes their own password in the account page, an administrator changes the password of another Arx user, and the user is told
- ARX-SYSTEM-ADMIN-2860: an Arx user can be appointed as a system administrator, signs in with two-step verification every time, and another system administrator is changed from inside the building's network only; a file above 64 KB goes up from outside also after a pause
- ENTRY-SLIM-2860: the file that is loaded before the first screen is about 10 percent smaller; the rest of the code comes with the screen that uses it

## 2. Migrations

| Number | Row | State |
|---|---|---|
| 0283 | FLOOR-SUBAREAS-2850 | the last one of 2.85.0 |
| 0284 | ARX-SYSTEM-ADMIN-2860 | 0285 on its branch. One new table, `IF NOT EXISTS`, and guarded in `db.py`: a database that gave the number to another file gets the table when the server starts |
| 0285 | RENAME-PLACES-2860 | only when it boards; 0287 on its branch |
| the next free one | the schedule on a place itself | 0284 on its branch: it has to change there or here before it boards |

## 3. Trial merges, not in the train

| Row | Head | Conflicts |
|---|---|---|
| RENAME-PLACES-2860 | `0635db0a09` | two. `smplwise/db.py`: the guarded numbers and the note above them; both numbers stay, 0287 becomes 0285. `frontend/src/screens/devices-layout.ts`, the import lines only: `getEntityPool` from `../api/devices-entry`, the type `PoolEntity` from `../api/devices`, and `roomLabels` from `../api/room-labels` all stay |
| the schedule on a place itself | `b4dd0844bb` | one, the same lines of `smplwise/db.py`; and the number of its migration is taken |

## 4. The scope of the gate

Full. New in the short checks: the page specs that meet a changed shared component also run on the tablet project, and the ones that need the dev server run there.

## 5. Before the cut

- [ ] 2.85.0 is published, and this branch holds `v2.85.0`
- [ ] the rows are registered
- [x] the section of 2.86.0 in the changelog, a draft until the version commit
- [ ] the choice about RENAME-PLACES-2860
