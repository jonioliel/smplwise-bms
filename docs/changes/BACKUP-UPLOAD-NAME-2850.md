# BACKUP-UPLOAD-NAME-2850: two backup files uploaded in the same second are both kept

Follows `ONCE-REST-2830.md`, which did the same for the backups that Arx makes itself. No migration, no new field, no new text.

## 1. Before

An uploaded backup is named by the second it came in, `upload-YYYYMMDD-HHMMSS.zip`. The name was only looked for in the folder, and an upload takes its name there when it is written
whole. Two calls of `backup.save_upload` that ran together in one second therefore chose the same name, and the second file replaced the first.

Nobody could meet this in the product: `POST /backups/upload` holds the write lock of the database from its start to its answer, so a second upload waits for the first. It would have become
real the day the file is written without that lock, as a backup by hand already is.

What could be met: while a backup by hand was being written, an upload did not count the space that backup had still to take.

## 2. Now

`backup.save_upload` holds its name from the moment it is chosen until the file is written (`backup._named`). The second upload gets `upload-YYYYMMDD-HHMMSS-2.zip`, as two uploads one
after the other in the same second always did. A failed upload lets its name go.

The space on the disk is counted together too: an upload leaves room for what the archives that started before it have still to write, and is refused (507 `backup_no_space`) when there is
none. A backup that Arx makes leaves room for an upload in the same way.

## 3. What ran

| What | Where | Result |
|---|---|---|
| `test_backup_upload_name_2850.py` before the change | a workstation, on `03b41cc242` | 2 failed, 2 passed: two files of one second had one name, and an upload beside a backup by hand was let in without room |
| The same after it | a workstation | 4 passed |
| `test_once_rest_2830.py` | a workstation | 17 passed |
| `test_backup.py`, `test_backup_size_2820.py`, `test_bkpfix_295.py`, `test_body_limit.py` | a workstation | 8, 39, 4 and 12 passed |
| `test_backup_honest_2820.py` | a workstation | 23 passed |
| `test_singletons_registered.py` | a workstation | did not finish: cut after 10 minutes, 3 cases passed until then |

NOT_RUN: the full gate, a real installation.
