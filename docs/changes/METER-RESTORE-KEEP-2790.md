# METER-RESTORE-KEEP-2790 - a backup from before the meter page does not undo it

Branch `pilot/METER-RESTORE-KEEP-2790`, on `pilot/METER-CONTROL-SERVER-2780` (`c0d0e7453`) with `pilot/METERS-EASY-CONNECT-2780` (`e8ccaa589`). No migration, no
new route, no change of an answer's shape.

## What was wrong

A restore in the mode `replace` promises to keep the tables an older archive does not know (`backup.KEEP_WHEN_ABSENT`, `kept_current` in the answer), and does not
empty them. But it empties `energy_meters`, which is in the archive, and the rows of the kept tables that hang off a meter went with it (`ON DELETE CASCADE`). After
restoring a backup of 2.77 or older over 2.78, the meters were there and these were gone, while the answer said they were kept:

- which meter feeds which, the other measurements of the meters, and their alerts;
- the main mark, the floor, the unit and the transformer ratio: columns the archive does not have, so every meter got the default. A meter with a ratio then counted
  on its secondary scale.

## What a restore does now

- **Rows.** The rows of a kept table that would go with their parents are set aside before anything is deleted and put back when the archive's rows are in
  (`backup._set_aside`, from the foreign keys of the schema, so it holds for every module). A row whose parent did not come back is removed and counted in
  `dependents_dropped`, as a dependent's always was.
- **Columns** (`energy_backup.keep_what_is_not_said`). A meter that is in the archive and here keeps what the archive does not say of it: the main mark, the floor and the
  unit; for a water meter the floor and the unit.
- **The physical meter.** The ratio and the other measurements are of the device. They are kept only while the archive's meter reads the same source: a meter that was
  replaced since goes back to the source of the archive, with no ratio and no measurements of the new device. A counter life that ended before there were ratios is
  written with the ratio 1.
- **The tree has no hole.** What a meter the archive does not have was feeding hangs off the meter above it.
- An archive that has the tables (2.78 and later) replaces them as before. `merge` changes nothing that is there.
- The settings are not part of this: a setting the archive does not have goes back to its default, as in every restore, also the limits of the meter alerts.

Also here: a damaged `measure.db` can be renamed on Windows too, where an open file cannot be (development only; the product runs on Linux).

## Rollback

Nothing is stored in a new way. An older version restores as it did.

## Tests

`tests/test_meter_restore_keep_2790.py`, 23.12.2026, test runner: 8 passed, 0 failed. Before the correction 5 of them failed for the fault; two hold what
must not change (an archive that has the tree, and `merge`), and the one of the manual readings failed there for a mistake of its own, was corrected, and was not run
again on the old code. The archives in it are written by the product and stripped to what 2.77 wrote.

With it, every test file that restores a backup or is about one, the meter files of 2.78 and the wire models: 93 files, 2,133 tests on the runner: 2,130 passed, 3 are
expected failures, 0 failed. Ten files failed in the first round because the copy there lacked the screens, the documents and the bridge; they passed when those were added.

NOT_RUN: the full suite, the screens, a restore on an installed add-on, a real archive of a customer.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METER-RESTORE-KEEP-2790`:

* `title`: `A backup from before the meter page keeps the tree, the places, the measurements and the ratios of the meters`
* `status`: `REVIEW`
* `branch`: `pilot/METER-RESTORE-KEEP-2790`
* `evidence`: `docs/changes/METER-RESTORE-KEEP-2790.md`

`management/test_catalog.json`, row `AT-METER-RESTORE-KEEP-2790-1`:

* title: `Restore a backup of 2.77 over 2.78: the tree, the main mark, the places, the measurements, the alerts and the ratios stay; a replaced meter does not lend its ratio`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meter_restore_keep_2790.py`
