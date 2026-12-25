# BACKUP-START-HERE-2830 - "it is meant, start from here" on the backup page

Target 2.83. Branch `pilot/BACKUP-START-HERE-2830`, on `pilot/BACKUP-SIZE-SMALL-2820`. The server side is `pilot/BACKUP-HONEST-REST-2830`
(`start_here`, `backup.measurements_hold_days`); without it the button makes a plain backup and the warning stays. **The owner sees a picture before the merge.**

## 1. Why

A backup with fewer measurements than the one before is marked "missing measurements", and so is every later one. When the measurements were removed on
purpose (a meter was replaced, an old file was deleted) there was no way to say so.

## 2. What changes

- Beside the mark of the last whole backup that was made here (not an uploaded one, not a copy without files): "it is meant, start from here"
  (`components/sw-backup-start-here.ts`). The question says that a new backup is made, that the next ones are compared with it, and how long the previous one is kept.
- The answer has no missing parts: the page says that from now on backups are compared with the new one, and the button is gone.
- The answer still misses parts: their file could not be read. This is told as a fault and not as success.
- A refusal (no space, no permission) stays in the dialog.
- A setting on the same page: how many days the previous backup is kept, 7 to 365, 30 at first.

## 3. For the merge

- `ONCE-REST-2830` changes the same line of `createBackup` (`api/backup.ts`): keep `askOnce(...)` and add `start_here?: boolean` to its body.
- `media.ts` has the same line as the server branch.
- The mocked backups of the page (`tests/helpers/backup-world.ts`) have `missing_files`, which the server sends from 2.83 on.

## 4. What ran

NOT_RUN: everything; only the syntax was checked (esbuild). Waits for the runner: `backup-start-here-2830.spec.ts` (desktop and phone, with the pictures for the owner), `backup-size-2820.spec.ts`, the types and the lint.
