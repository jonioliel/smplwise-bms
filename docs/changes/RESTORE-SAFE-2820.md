# RESTORE-SAFE-2820 - a restore happens whole or not at all (server)

| | |
|---|---|
| Branch | `pilot/RESTORE-SAFE-2820`, on `pilot/BACKUP-SIZE-2820` (2e1827bbdd); target version 2.82 |
| Why now | found in the review of BACKUP-UPLOAD-PARTS-2820: it can lose data, and the residents' documents make a restore long and large |
| Migrations | none. Permissions: none new |

## What was wrong

The rows of a restore were in one transaction, but each stored file was written straight over the one that was there, before the commit. A full disk, a
file that cannot be written or a later fault rolled the rows back and left the files replaced, one of them cut. The safety archive of the attempt was then
deleted. A process that died halfway left the same mixture, and nothing said so. The folders of floors that are gone, and the measurement databases, were
changed before the commit too.

## What happens now (`services/restore_files.py`)

1. Every file that differs is unpacked into `restore_work/<id>/new/` and synced. Nothing of the installation has changed yet. A file that is
   already here (same size and checksum) is neither written nor counted.
2. The journal is written. Every old file gets a second name in `old/` (a hard link), then each new file takes its place in one step.
3. A copy of each measurement database is made before the archive is read into it. What the restore removes is moved to `old/`.
4. The last row of the transaction names the restore (`backup.restore.done`, never exported or restored). The commit decides.
5. When the transaction ends, at the next start (before anything reads the files), and before another restore: a journal whose id is in the database is
   finished, any other is undone.

| What happened | What is left |
|---|---|
| a fault or a full disk while unpacking | nothing changed; the safety archive stays |
| a fault after that | files, measurements and rows are put back; the safety archive stays |
| the process died before the commit | the next start puts everything back, writes `backup.restore.undone` to the audit and says so |
| the process died after the commit | the restore is complete; the next start removes the working folder |
| a file could not be put back | it is named, its old version stays in `restore_work/`, and every start tries again |
| a file that the restore added could not be removed | it stays and is not named: no row leads to it |
| the same, and since then a newer restore, an upload or a deletion changed that file | it stays as it is now; the old version is dropped |
| a measurement database could not be put back | it is named and its copy stays in `restore_work/`; nothing puts it back later by itself, because it goes on receiving readings |
| the disk had no room to write down what is left | what is kept is named, and nothing is tried again by itself |
| the archive was refused after its files were in place | everything is put back; 409 `restore_refused` with the reason, as before |

A refusal before the unpacking (a wrong password, a newer version, no room) is as it was: nothing changes and its safety archive is removed.

## The contract

- `POST /backups/{name}/restore` and the restore of an off-box copy: `restore_failed`, 507 for a full disk, else 500. `details`: `reason` (`no_space`, `denied`,
  `failed`), `undone`, `left` (up to 50 paths), `left_count`, `safety` (the name of the safety archive or null).
- `GET /backups`: `restore_interrupted`, null or `{at, archive, safety, reason, undone, left, left_count, retry}`. `retry`: at least one of the files is tried again at the next start (never a measurement database). `reason` may also be `interrupted`. It is there for
  a week when everything was put back, otherwise until the files are back or a restore in the mode `replace` succeeds. The health page says it in the line of the backups.

## Known limits

- A measurement database that could not be put back keeps its copy, and the warning, also after a restore in the mode `merge`. No button closes it.
- A restore in the mode `replace` that succeeds removes that copy, also when its archive carries the daily sums alone.
- The disk holds the old and the new version of what differs until the commit, and a copy of the measurement databases. The space is asked for before.
- Readings that arrive between that copy and a fault are lost with the undo. Counters are cumulative, so the next reading carries the amount.
- On a disk without hard links a file is away for a moment while it is replaced.
- The whole restore still holds the write lock of the database, as before.

## Tests

`tests/test_restore_safe_2820.py`. NOT RUN yet: `~/work/rsafe.sh` on the runner, after 2.81 is published.
