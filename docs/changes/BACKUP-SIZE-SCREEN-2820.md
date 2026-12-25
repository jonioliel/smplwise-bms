# BACKUP-SIZE-SCREEN-2820 - the backup page tells the size, uploads a large file, and says when there is no room

Base: `pilot/TRIAL-2820` (`a82638b889`). The screen half of BACKUP-SIZE-2820; the server half (the upload in parts, the free space, the
last copy that was not made) is its own branch, and this one needs it. No migration, no new permission, no new setting.

## 1. The finding

The files of the documents (2.82) take a backup over 200 MB. The page let the person choose such a file, sent all of it, and then said
"the file is not a valid Arx backup". A backup that was not made for want of disk space was said on the health page only, and only for the
copy before an upgrade.

## 2. What changes

- **The size** is the first thing in the line of every backup.
- **An upload goes up in parts** (`frontend/src/api/backup-upload.ts`). The row shows how much is up, the rest of the page stays usable,
  and "cancel" removes the file from the server. A part without an answer is asked about and sent again (after 1, 3, 10 and 30 seconds).
  When the connection stays away the row says so, and "continue" goes on from what the server kept. The running upload is kept outside
  the screen, so leaving the page and coming back shows it. A reload of the browser ends it.
- **A file over the limit** is refused before anything is sent, with its size and the limit. The two answers of a server for such a file
  (`backup_too_large`, `payload_too_large`) are told the same way.
- **A backup over the limit** is marked in the list. Its key explains the other way: a copy off the machine, which the new computer
  downloads by itself. With the limit of 64 GB this will be rare.
- **No free space** is told with how much is missing: for the last copy that was not made (until a good copy is made),
  for "create a backup", for an upload, and for a restore whose safety backup had no room.
- A server that does not name a limit or a size of a part: the page works as before.

## 3. Left as it is

- A computer with a version older than 2.82 still takes 200 MB at most. The guide says to install 2.82 first.
- The page names only the sizes that the server sent; it does not guess how large the next backup will be.

## 4. What ran

NOT_RUN yet: `unit-backup-upload-2820.spec.ts`, `backup-size-2820.spec.ts` (desktop, phone), the types and the lint, the existing specs of the
page (`offbox-backup-ui`, `unit-lows-frontend-2550-settings`, `evidence-diagnostics-defects`).
