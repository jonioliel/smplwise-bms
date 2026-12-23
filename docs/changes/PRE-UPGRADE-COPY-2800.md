# PRE-UPGRADE-COPY-2800: an upgrade without its safety copy is said on the health page

Branch `pilot/PRE-UPGRADE-COPY-2800`, on `067c3220c` of the 2.79.0 train; it merges into the tag `v2.79.0` without a conflict. No migration, no route, no new screen. Found by UPGRADE-PROOF-2790.

The first start of a new version writes a copy of the data before it changes anything (`auto-pre-upgrade-<date>.zip`); it is the way back. Three things
about it are different now.

1. **A copy that could not be written is said.** The start still goes on. The health page has an orange line on the backups, "No copy was made before the
   upgrade to X", with the reason in words: no space on the disk, the backups folder cannot be written to, the data could not be read, or the write
   failed. The error itself, with its paths, is only in the log. It is said until a good backup is made on this installation after it, by hand or by the
   daily one; an uploaded file and a damaged one do not count. It is not a red error and opens no banner: nothing stopped working.
2. **No part of a file is left.** A write that failed removes what it wrote, for every kind of backup. What a power cut left is removed at the next start.
3. **The cleaning keeps the copy that was just made.** It keeps the five newest by their dates. A copy dated ahead of the clock was written before the
   clock went back, so it counts as the oldest and not as the newest. With ordinary dates nothing changes.

## How

* `services/backup.py`: `pre_upgrade_copy` returns the file or what went wrong; `record_version` keeps that in the setting `backup.pre_upgrade.failed`, in the
  same write as the version, so a start that did not get that far makes the copy again. The setting speaks of the files of this installation: never
  exported, never restored. The next upgrade that has its copy removes it.
* `_whole`: an archive takes its name only when it is whole, and otherwise nothing of it stays.
* `services/health_report.py`, `services/health_report_text.py`: the line of the backups in the report and in the summary, Hebrew and English.
* A failure of a kind that nobody thought of does not stop the start either: before, only errors of the database, of the disk and of a value were held.

## Checks

| Check | Where | Result |
|---|---|---|
| `test_pre_upgrade_copy_2800.py` before the code | PC | 17 failed, 2 passed, as expected |
| `test_pre_upgrade_copy_2800.py` | PC | 25 passed |
| Backup, drill, off-box, daily backup, core reliability, routers table, health page and its texts | PC | 92 passed |
| Restore safety, off-box API, off-box restore, S3 | PC | 42 passed |
| Backup cards, startup warm-up, sensitive backups, public health lines | PC | 58 passed |
| `test_report_uptime_2650.py`, in two halves | PC | 27 + 27 passed |
| `scripts/i18n_backend_errors.py` | PC | exit 0 |
| The branch on a database made by 2.78.0: a write that fails with "no space left", the next start, copies dated ahead of the clock | test server | all held: the start goes on, the orange line names the reason, the copy just made stays |
| `test_pre_upgrade_copy_2800.py` | test server | 25 passed |
| `test_offbox_sftp.py` | test server | 6 passed |
| ruff, the blocking lint of the gate | test server | 0 findings |
| `test_report_uptime_2650.py` | test server | 1 failed: `test_the_preview_says_it_in_the_same_words` reads `frontend/`, which the uploaded tree did not have; it passes on the PC with the whole tree |
| Wire ratchet | PC | NOT_RUN to its end: cut by the time limit; no route was changed |
| Full gate, browser, a disk that is really full | - | NOT_RUN; the full disk is played by a write that fails |

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `PRE-UPGRADE-COPY-2800`: `status` `REVIEW`, `branch` `pilot/PRE-UPGRADE-COPY-2800`, `evidence` `docs/changes/PRE-UPGRADE-COPY-2800.md`.

`management/test_catalog.json`, row `AT-PRE-UPGRADE-COPY-2800-1`: title `An upgrade whose safety copy could not be written goes on, is said on the health page until the next
good backup, and leaves no part of a file`; `status` `NOT_RUN` as a catalog record; test files `smplwise_vms/backend/tests/test_pre_upgrade_copy_2800.py`.
