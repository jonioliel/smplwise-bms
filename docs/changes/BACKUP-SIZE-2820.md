# BACKUP-SIZE-2820 - a backup and the size of things (server)

| | |
|---|---|
| Branches | `pilot/BACKUP-SIZE-2820` (part 1), `pilot/BACKUP-UPLOAD-PARTS-2820` on top of it (part 2); target version 2.82. Part 1 stands alone |
| Why now | the residents' documents travel in every backup (up to 5 GiB), so an ordinary site passes the 200 MiB an upload may weigh |
| Screen | another branch, from this file |
| Migrations | none |

## What was wrong

1. An archive over 200 MiB was refused with "the file is not a valid Arx backup".
2. Nothing looked at the free space before a copy was written. A full disk ended the copy, and with it whatever else writes to that disk.
3. An upgrade on a disk without room went on with no copy at all (the health page said so).
4. **There was no way back from a large archive on a new computer.** The backups folder is inside the add-on's private storage: `config.yaml` maps the
   Home Assistant configuration folder only, so nobody can put a file there. A restore from an off-box copy has no size limit of its own, but it needs a
   destination and a key that were set up before the old computer was lost. This is part 2.

A site without documents could already pass 200 MiB: plan files (up to 40 MiB each), floor pictures (12 MiB each), the stills and light maps of the
realistic 3D (2 and 4 MiB each), every bill's PDF, and the measurement history when it is included in the backup.

## Part 1 - what is said, and the free space

1. **Free space is checked before every copy**: by hand, daily, before an upgrade, before a restore, before an import, and before an uploaded file is kept.
   The files that go into the archive are counted at their full size, and 100 MiB must stay free after it. The check is repeated after the tables were
   written.
2. **Without space nothing is written and nothing is deleted.** The older copies are pruned only after a new, complete one is there.
3. **An upgrade never goes on silently.** Without room for the whole copy, the tables alone are written (20 MiB must stay free): no migration touches a stored
   file, so on this installation that is still the way back. The copy is marked `without_files`, the older copies all stay, and the health page and the
   backups page say what is missing until the next complete backup. Without room even for that, the upgrade goes on as before (the site must not stay
   down), and the same two places say that there is no copy. Whatever asks "is there a
   backup, and how old is it" (the notifications, the health page and summary, the emergency board, the readiness score, the monthly drill and the
   off-box copy) does not count such a copy (`backup.complete`).
4. **A copy that was not made is told**: the administrators' notification `backup.failed` names the lack of space, and `GET /backups` carries it until a good
   copy of the same installation is made.
5. **What an uploaded file says about itself is checked** before it enters the list: the contents list (at most 100,000 files and 16 MiB, read from the end
   record before it is loaded), the packing (stored or deflated, as Arx writes), and the fields of the manifest. A date more than two days ahead of the
   computer's clock is refused, because such a file would stay "the newest backup" for good. A wrong file that is in the folder already is listed
   with what can be read of it, and no longer takes the whole list down.
6. **A restore checks the space for its files before it deletes a row.** A file that is replaced counts only for what it grows by.

`GET /api/v1/backups` gains:

```json
{"max_upload_bytes": 209715200, "free_bytes": 1200000000,
 "failed": {"at": "2026-12-25T01:10:00Z", "kind": "auto-daily", "reason": "no_space", "needed_bytes": 2400000000, "free_bytes": 1200000000, "without_files": false}}
```

`free_bytes` is null when the disk cannot be asked. `failed` is null when there is nothing to tell; `reason` is `no_space`, `denied`, `unread` or `failed`; the two
numbers are null when unknown; `without_files` true means that a copy was made before the upgrade, with the tables alone. Every backup of the list carries
`without_files` too: such a one is no use on another computer, where the files are not. `bytes`, which was there before, is what all the copies take together.

| Refusal | When | `details` |
|---|---|---|
| 413 `backup_too_large` | the uploaded file is over the limit (also from `body_limit.py`, before the file is read) | `bytes` (or null), `max_bytes` |
| 507 `backup_no_space` | a copy by hand, an uploaded file or a restore does not fit | `needed_bytes` (with what must stay free), `free_bytes`; null when the disk filled up on the way |
| 409 `safety_failed` | the safety copy before a restore was not written; for lack of space with the last three details | `error`, `reason`: `no_space`, `needed_bytes`, `free_bytes` |

## Part 2 - an archive of any size is uploaded in parts (BACKUP-UPLOAD-PARTS-2820)

The limit is 64 GiB; what really limits it is the free space. The one-request upload stays for old clients, with its 200 MiB. In `GET /backups`,
`max_upload_bytes` becomes the limit of this way (68719476736) and `upload_chunk_bytes` (8388608) is added: a screen that does not find it uploads in one
request. All of it is `backup.manage` on the installation, under `/api/v1`:

| Request | Answer |
|---|---|
| `POST /backups/uploads` `{"bytes": 314572800, "name": "auto-daily-20261224-020000.zip"}` | 201 `{"id", "name", "bytes", "received": 0, "chunk_bytes", "checking": false, "backup": null}`. The caller's earlier unfinished upload is removed |
| `GET /backups/uploads/{id}` | 200, the same object: where to go on after a cut |
| `PUT /backups/uploads/{id}?offset=N`, the raw bytes, at most `chunk_bytes` | 200, the same object with the new `received` |
| `POST /backups/uploads/{id}/finish` | 201, the backup as in the list. A repeated call after that answers the same for 24 hours, and `GET` then says `received` = `bytes` and the name in `backup` |
| `DELETE /backups/uploads/{id}` | 204 |

| Refusal | When | `details` |
|---|---|---|
| 413 `backup_too_large` | the announced size is over the limit, or a part goes past the announced size | `bytes`, `max_bytes` |
| 507 `backup_no_space` | the file, with what the other uploads under way still have to write, does not fit | `needed_bytes`, `free_bytes` |
| 409 `backup_upload_offset` | the part does not start where the last one ended | `received` |
| 409 `backup_upload_checking` | `finish`, a part or `DELETE` while the file is being read | none; ask `GET` every few seconds |
| 409 `backup_upload_incomplete` | `finish` before the last part | `received`, `bytes` |
| 422 `invalid_backup` | the whole file is not an Arx backup, or a member does not match its checksum; it is removed | `error` |
| 404 | an unknown id, another administrator's upload, or one that did not move for 24 hours | |

With the second factor on (`security.step_up`), it is asked at the start, at `finish` and at `DELETE`, and not for every part: a part goes into a file that
nothing reads before `finish`.

A part is written whole or not at all, so `received` is always a place to go on from. `finish` reads the whole file once, because a restore writes files before
it could notice a damaged one; that takes minutes for several GB, goes on when the connection is cut, and holds nobody else up. Meanwhile `GET` says
`checking: true`, and a second `finish` is answered at once with 409 `backup_upload_checking`. Then `GET` has the name in `backup`, or is 404: the file was
refused and removed. After a restart of the server nothing is being checked, and `finish` may be asked for again. All the members together may unpack to
64 GiB at most. Unfinished uploads are in
`backup_uploads/` in the data directory, never in the list of backups and never in an archive; the daily look removes those that did not move for 24 hours.

## Known limits

- A table over 256 MiB, or a stored file over 512 MiB, is refused by a restore (LOWS-BACKEND-2550). No upload of the product reaches the file limit.
- The number of automatic copies did not change: 7 daily, 5 before an upgrade, 3 before a restore, and each carries every file. BACKUP-SHARED-FILES-2830
  keeps the files once for all of them.

## Tests

Not run yet.
