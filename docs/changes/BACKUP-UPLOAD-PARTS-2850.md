# BACKUP-UPLOAD-PARTS-2850 - a backup of any size is uploaded in parts

Built again on the draft train of 2.85 from two branches of 2.82 that boarded no train: `pilot/BACKUP-UPLOAD-PARTS-FIX-2820` (e2d1c2d366, the server) and
`pilot/BACKUP-SIZE-SCREEN-2820` (9418726162, the screen). One without the other gives a person nothing. No migration, no new permission, no new setting. The
row is not registered in `management/` yet; the train registers its rows together.

## 1. Before

A backup file over 200 MB cannot be uploaded. The page says so before anything is sent, but a backup that was downloaded, and has no copy off the machine,
cannot be brought to a new computer.

## 2. Now, on the screen

- The file goes up in parts (`frontend/src/api/backup-upload.ts`). The row shows how much is up, the rest of the page stays usable, and "cancel" removes the
  file from the server. A part without an answer is asked about and sent again (after 1, 3, 10 and 30 seconds).
- When the connection stays away the row says so, and "continue" goes on from what the server kept. Leaving the page and coming back shows the upload; a
  reload of the browser ends it.
- At the end the server reads the whole file once. Meanwhile the row says so and offers no cancel.
- A server that does not name the size of a part gets one request, as before.
- New texts, Hebrew and English: **not approved by the owner yet**.

## 3. Now, on the server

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

## 4. What differs from the branches of 2.82

- The name of the backup is taken as BACKUP-UPLOAD-NAME-2850 does (`backup._named`): held from the moment it is chosen until the file has it, so that another
  upload, or a backup in the making, never gets the same one. `backup.upload_name`, which the branch called, is not in the train.
- The mark "being read" is registered for the reset between tests (`test_singletons_registered.py`).
- `GET /backups` keeps the fields that came since (`restore_interrupted`, `not_included`).
- The guide names 2.85 as the version that takes a large file.
- The end of an upload asks for no room on the disk: the file is there already, and a backup in the making does not turn it down.
- An upload in parts leaves the "busy" of the page alone, also when it ends while something else is running there.
- Two new tests: the name is one that no archive in the making holds, and the end needs no room beside it (server); an upload that ends while a backup is
  being made does not free the page before that backup is there (screen).

## 5. Known limits

- A version older than 2.85 still takes 200 MB at most: on a new computer the new version is installed first.
- The start of an upload counts the other uploads, and not a backup that is being written at that moment. Every part looks at the disk again, so the upload
  stops with 507 and what is up is kept.

## 6. What ran

On a workstation, on this branch, all passed: `test_backup_uploads_2820` 14, `test_backup_upload_name_2850` 4, `test_backup_size_2820` 39, `test_body_limit` 12,
`test_backup` 8, `test_routers_table_2440` 10, `test_secfix_daily_backup_2520` 6. On the commit of the proof (`e36ccfdace`) the new server case fails with 507, as
expected. After those runs the start of an upload began to refuse a field that it does not know; `test_backup_uploads_2820` ran again after it, the others did not.

NOT_RUN: the screen specs (`backup-upload-parts-2820`, `backup-size-2820`, `offbox-backup-ui`) and with them the new screen case, the unit set, types, ESLint, and
`test_singletons_registered`, which takes over ten minutes there. They are on the list for the test server, the screen specs at every size.
