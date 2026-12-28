# BACKUP-CHECKED-2830 - an archive is read back, and an off-box copy that failed is sent again

Target: 2.83, on top of OFFBOX-OWN-COPIES-2820. Order agreed with the other backup rows: OFFBOX-OWN-COPIES-2820, BACKUP-HONEST-REST-2830, this one.

## 1. The archive itself

An archive that is made here (daily, manual, before an upgrade, before a restore) is read from its first file to its last and compared with
its checksums before it takes its name (`backup._whole(read_back=True)`). One that does not read back is a failed backup: no file stays, the
older backups are not pruned, and for the daily one the usual alert and the hourly attempts follow. A backup by hand answers 500
`backup_damaged` with a sentence, and the list keeps the failure. Before, only the list of contents was read, so a damaged
archive was listed as good and was sent off the computer.

What is read is the disk, not the memory, on Linux only: the file is flushed and dropped from the page cache first. A disk that keeps its own
cache may still answer from it.

The cost is one more read of the archive. NOT MEASURED yet with a large energy history. It holds no database lock, except for the archive before a restore, which is written under the
restore's own lock. An uploaded file is not read whole here; a restore from it is refused when a file in it is damaged.

Not covered: damage to the file on the disk after it was written.

## 2. The copy outside the computer

A daily copy that did not arrive is sent again 1, 3 and 8 hours after the first attempt (`OFFBOX_RETRY_S`), to the targets it failed at and
no others, with the same archive. Then it waits for the next daily copy, which has attempts of its own. The attempts are kept in
`backup.daily.state`, so a restart neither adds one nor loses one. A target that got the archive by hand meanwhile, or was switched off, is
left alone, and so is one that got a newer copy with everything in it. Only what arrived after the last failure at that target counts: a
failed transfer of the same archive replaces the copy that was there and removes it. A copy that arrived is not sent again when only the older ones could not be deleted; the
alert says that, as before. A transfer that was running at that moment, and targets that could not be read, are reasons to try again. The alert stays one and
resolves with the first copy that arrives. The retention at the target runs only after a copy that arrived, as before.

## 3. What ran

On the test server, 28.12.2026, where the code of the backup is that of 2.83: `tests/test_backup_checked_2830.py` 14 passed at `b60645e9aa`. At `749d0371ee`: `test_backup` 8, `test_backup_offbox` 25, `test_backup_drill` 13, `test_backup_sensitive` 32,
`test_backup_size_2820` 39, `test_backup_honest_2820` 23, `test_backup_together_2820` 1, `test_offbox_api` 9, `test_offbox_restore` 16, `test_offbox_own_copies_2820` 14, `test_offbox_gdrive` 15, `test_offbox_s3` 6 and `test_offbox_sftp` 6 passed.
NOT_RUN: `tests/test_backup_checked_2830.py` on the code from before the change.
