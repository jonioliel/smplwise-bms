# BACKUP-HONEST-REST-2830 - what is left of "nobody is told that there is a good backup when there is none" (server, 2.83)

On top of BACKUP-HONEST-2820. No migration. After OFFBOX-OWN-COPIES-2820 and BACKUP-NOT-INCLUDED-2820 in the order of merges.

## Rules

1. **"It is meant, start from here".** `POST /backups` with `start_here: true` (permission `backup.manage`, like every backup) makes a backup that
   misses nothing of the older ones. Its manifest has `measured_from` (a list: its own time, and the earlier ones of the last year), and every later backup
   carries it on, so once there is a later one that backup itself may be deleted. All the backups made here are asked for it, not only the newest. Backups from before that date are not compared any more: the notification closes, and what is lost after it is missed as before. When
   the file of a part is there and cannot be read, nothing starts: no date is written, for no part, and the older backups go on being compared and held. The
   action is not for a damaged file; the answer still names what is missing. Audit: `backup.create`, and `backup.measurements.start_here` with
   what the last backup missed (`missing_before`), what the new one misses, whether a new count started (`started`), the names of the backups that are held and for how many days.
   The newest archive with the measurements from before that date, and from before every earlier one, stays 30 days more, here and at every off-box
   target (`RetentionPolicy.plan(names, hold_before)`). The setting `backup.measurements_hold_days` (7-365) changes that; it goes by the
   permission of the settings, not by `backup.manage`, and a shorter time counts from the next clean-up. After that it goes by the counts, unless no newer one has any measurements.
2. **The hourly history** (`measure.db`, only when the setting puts it into the backup). The manifest says how many hours of the last 28 days are in it
   (`energy.hours`, `energy.last_hour`). When the next backup has less than half of the same hours, electricity is a missing part (`lost_hours`).
   When the retention of the hours may have removed some of them by now, nothing is compared.
   Limit: with the shortest retention (a month) that is so after two or three days, and the notification of lost hours then closes by itself. With the
   default (26 months) it does not happen, and a file that is gone altogether stays missed.
   A backup from before 2.83 has no such number, so the first one to compare with is made by 2.83.
3. **Files on record that are gone from the disk.** `missing_files` of an entry is their number (the manifest names the first 50, and has the count in
   `missing_files_count`). The health page adds the number to the line of the backups. No warning and no notification.
4. **The readiness page** says "yes, and electricity measurements are missing" and does not count the fact as met.

## For the screen (not built)

The button beside the notification of the missing measurements. Proposed: "זה בכוונה, להתחיל מכאן", and in the confirmation: "ייווצר גיבוי חדש, ומעכשיו
משווים אליו. הגיבוי הקודם עם המדידות יישמר עוד 30 יום." The entries have the new field `missing_files`.

## New texts (approved by the owner on 2026-12-26)

- "קבצים שרשומים במערכת ולא נמצאו בדיסק: {n}" (health page)
- "כן, וחסרות בו מדידות חשמל" / "... מים" / "... חשמל ומים" (readiness page)

## Tests

`tests/test_backup_honest_rest_2830.py`: 17 passed at `93669b85d7` (workstation, 2026-12-27). Merged onto 2.82, on the test server at `f1437818a3`: 17 passed, and `test_backup_size_2820.py` 38 passed and 1 failed: it compared the
answer of the water part word for word, before `unread` was in it. Its expectation has `unread` now; the manifest never had it. In the merged branch the page of one backup also says `measured_from` as the list it is.

On the merged tree of 2.83, on the test server at `d582da3a81` (28.12.2026): 17 passed.

Before that run: The eleven cases that need no application, and the eight of BACKUP-HONEST-2820, were
driven by hand and held; `test_a_file_that_cannot_be_read_is_no_new_start` failed the same way before its fix. The cases with the application (the route, the audit, the setting, the health and readiness pages) did not run.
