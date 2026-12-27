# BACKUP-SIZE-SMALL-2820 - the backup page tells the size, the limit, and when there is no room

Base: `pilot/TRIAL-2820` (`a82638b889`). The part of BACKUP-SIZE-2820 that stands alone: it is right without the upload in parts
(`pilot/BACKUP-SIZE-SCREEN-2820`, on top of this one). It needs the small part of the server branch. No migration, no new permission, no setting.

## 1. The finding

The files of the documents (2.82) take a backup over 200 MB. The page let the person choose such a file, sent all of it, and then said
"the file is not a valid Arx backup". A backup that was not made for want of disk space was said on the health page only, and only for the
copy before an upgrade.

## 2. What changes

- **The size** is the first thing in the line of every backup.
- **A backup over the limit** is marked in the list. Its key explains the way that works: a copy off the machine, which the new computer
  downloads by itself. The target and the key have to be prepared while the old computer still works.
- **A file over the limit** is refused before anything is sent, with its size and the limit. The two answers of a server for such a file
  (`backup_too_large`, `payload_too_large`) are told the same way.
- **No free space** is told with how much is missing: for the last copy that was not made (until a good copy is made), for "create a
  backup", for an upload, and for a restore or its safety backup.
- **A copy without the files** (the server half writes one before an upgrade when there is no room for a full copy): the row and the restore
  dialog say that it goes back on this computer only, and the note says that the copy was made, not that it was not.
- **A backup that misses measurements, all or some** (`missing_parts`, BACKUP-HONEST-2820 on the server): marked in the row, in the restore dialog and in the
  message of "create a backup".
- **The total**: above the list, how much all the backups take and what is free on the disk.
- **A restore that stopped in the middle** (RESTORE-SAFE-2820 on the server): the dialog gives the server's words and the name of the safety
  backup, for a copy off the machine too. The page then says that everything was put back, or how many files were not and which,
  and whether the system will try again by itself (`retry`). A server without the field: nothing is said.
- A server that does not name the limit: the page works as before.

## 3. Left as it is

- The limit itself, 200 MB in one request. A file that was downloaded, is larger, and has no copy off the machine cannot be brought to a
  new computer: that is what the upload in parts is for.

## 4. What ran

On the shared tree of 2.82 (`7689dbf6c6`), the full round on the runner, 26.12, no failure in any of these files:

| What | Result |
|---|---|
| `unit-backup-size-2820.spec.ts` | 6 passed |
| `backup-size-2820.spec.ts`, desktop, tablet, phone | 33 passed |
| `backup-restore-stopped-2820.spec.ts`, desktop, tablet, phone | 18 passed |
| `offbox-backup-ui` | 27 passed |
| `unit-lows-frontend-2550-settings` | 21 passed |
| `evidence-diagnostics-defects` | 9 passed, 18 skipped by their own rule |
| Types and ESLint of the whole tree | passed |
