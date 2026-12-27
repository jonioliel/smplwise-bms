# BACKUP-START-HERE-2830 - "it is meant, start from here" on the backup page

Target 2.83. Branch `pilot/BACKUP-START-HERE-2830`, on `pilot/BACKUP-SIZE-SMALL-2820`. The server side is `pilot/BACKUP-HONEST-REST-2830`
(`start_here`, `backup.measurements_hold_days`); without it the button makes a plain backup and the warning stays. **The owner sees a picture before the merge.**

## 1. Why

A backup with fewer measurements than the one before is marked "missing measurements", and so is every later one. When the measurements were removed on
purpose (a meter was replaced, an old file was deleted) there was no way to say so.

## 2. What changes

- Beside the mark of the last whole backup that was made here (not an uploaded one, not a copy without files): "it is meant, start from here"
  (`components/sw-backup-start-here.ts`). The question says that a new backup is made, that the next ones are compared with it, and how long the previous one is kept.
  When the settings did not load it names no number of days. While the backup is made it says that a large one can take long.
- The answer has no missing parts: the page says that from now on backups are compared with the new one, and the button is gone.
- The answer still misses parts: at least one file could not be read, so the server did not start from here (`056f3d0a3a`). This is told as a fault and not as success.
- A refusal (no space, no permission) stays in the dialog.
- A setting on the same page: how many days the previous backup is kept, 7 to 365, 30 at first.

## 3. The merge over the 2.83 train

- The server side (`start_here`, `backup.measurements_hold_days`) and ONCE-REST-2830 are in the train already.
- `createBackup` keeps `askOnce(...)` with `start_here` in its body. When the answer was lost the dialog stays open, and a second press is the same request:
  the server returns the backup that was made. `backup-start-here-2830.spec.ts` presses twice and looks at the two ids.
- `listBackups` keeps the side of the train, which has `not_included` too.

## 4. What ran

NOT_RUN at the time of the merge: the types, the lint, `backup-start-here-2830.spec.ts` and the other specs of the page.
