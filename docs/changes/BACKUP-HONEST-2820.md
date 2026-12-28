# BACKUP-HONEST-2820 - nobody is told that there is a good backup when there is none (server)

On top of BACKUP-SIZE-2820. No migration.

## Rules

1. **An uploaded file is not this installation's backup.** `backup.own` = complete backups made here and not dated ahead of the clock. The
   notifications ("the backup failed", "the backup is old"), the health page and summary, the emergency board and the readiness score go by it. The
   monthly drill and the off-box copy take the newest own backup, and an uploaded one only when there is no other (`backup.latest`).
2. **Copies of the tables alone are counted by themselves** when old copies are removed: N of them and N with their files. They never push out one
   that has its files. Of every kind the newest copy with everything in it (`missing_parts` empty) stays even beyond N, until there is a newer one:
   days of copies without the measurements never remove the last one that has them. The same holds for the off-box copies: one that was made
   without the measurements has `-without-energy`, `-without-water` or `-without-energy-water` in its name, and the newest one without that mark
   stays beyond every count of the target. Copies sent before this version have no mark, so among them the newest counts as whole.
3. **A copy without the measurements is marked.** When the electricity or the water part cannot be read, the backup is still made. Every entry has
   `missing_parts: ("energy" | "water")[]` (empty for a whole one, and for archives of earlier versions that recorded no fault). A daily copy with
   missing parts opens the notification `backup.failed` with the sentence below, and only a newer backup with everything in it closes it. The health
   page and summary say the same about the newest own backup. The copy counts for the age and is not made again before its time.
4. **Measurements that are gone are missing too.** A measurement file that disappeared, or that was replaced by an empty one, raises no error. So the
   days of the newest own archive with measurements are looked for in the one being made (`services/backup_measured.py`): the daily totals of the
   year before the newest of them, of the meters that are still registered. When more than half are gone the part is marked like one that could not
   be read (`error`, and `lost_days` in the manifest), with everything that follows from rule 3. An installation that never had measurements has
   nothing to compare. An archive that cannot be compared is passed over for the one before it. It ends when the days are back, or when the older archives with more days are deleted by hand. Beside the newest whole copy,
   the newest copy with measurements of each kind stays beyond every count.
   Limit of 2.82, said in the user guide: somebody who restored a much older archive on purpose has no other way to end the notification; an action
   for that is planned (BACKUP-HONEST-REST-2830).
   Not covered: up to half of the days, `measure.db` (the optional history of the other measurements), and a file that was already replaced by an
   empty one before this version, once the copies with the days are gone.
5. The files that `prune` is told to hold (PRE-UPGRADE-COPY-KEEP-2810) count first, each among its own: the tables alone, or with files.
6. The number of backups on the health page leaves the copies of the tables alone out.

## New texts (approved by the owner on 2026-12-26)

- "בגיבוי האחרון חסרות מדידות חשמל" / "... מים" / "... חשמל ומים", as the place of the notification "הגיבוי נכשל" and on the health page.

## Tests

`tests/test_backup_honest_2820.py`. The suite did not run yet; the eight cases of rules 4 and 5 were driven by hand, without the application, and held. `tests/test_notify_sources.py`: its two stand-in files are now archives that read, because a file
that does not read is no backup since BACKUP-SIZE-2820; that test fails on the head of BACKUP-SIZE-2820 itself.
