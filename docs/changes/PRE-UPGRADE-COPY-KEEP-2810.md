# PRE-UPGRADE-COPY-KEEP-2810: the copy from before the upgrade is not pushed out by failed starts

Branch `pilot/PRE-UPGRADE-COPY-KEEP-2810`, on `926fd5609` of the 2.80.0 train. No migration, no route, no setting, no new text on a screen. Found by the review of the upgrade from 2.79.0 to 2.80.

The first start of a new version writes a copy of the data before it changes anything (`auto-pre-upgrade-<date>.zip`), and the five newest are kept. A version that
does not start to its end writes one more copy at every start, because the version it came from is still the recorded one. From the second start on the data may be
migrated already. After six such starts the first copy, the only one the older version takes on clean data, was gone: on data made by 2.79.0 the sixth start removed the copy with schema 265,
and a clean 2.79.0 refuses a copy with the schema that was left (267).

## What is different

While an upgrade is not recorded as done, the cleaning after the copy holds:

1. of the copies of this upgrade ("before upgrade A -> B") with the lowest schema, the first and the last. The first is the data as the upgrade found it. The last is the one that counts when
   the upgrade stopped before it changed the tables, people worked with A again, and the upgrade is tried once more;
2. the same two of the upgrade that is being undone, when this start goes back from B to A: they are the ones to go back with;
3. the copy that was just made.

They count among the five, so never more than five are kept, and an older version that cleans by age alone removes none of them. The other places go to the newest, as before. After the start succeeded nothing is held any more, and the
copies go by their age.

## What it does not do

* The rule is in the version that starts. Going back from 2.81 to 2.80 or older, after four failed starts and one that succeeded, the older version still removes the oldest of six: the first copy. From 2.81 on both sides hold it.
* A failed start still writes its copy, with the time and the space that it takes.

## How

`services/backup.py`: `_way_back` reads the note and the schema of the copies that are there, `prune` takes the names to hold. A damaged file is not held, and does not stop the start.

## Checks

| What | Where | Result |
|---|---|---|
| `test_pre_upgrade_copy_keep_2810.py` | PC | 7 passed |
| the same with `test_pre_upgrade_copy_2800.py` and `test_backup.py`; ruff of the two changed files | test server, on `5058f6fd49` | 40 passed; clean |
| eight failed starts of this code on data made by the code of 2.79.0 | test server | the copy from before the upgrade (schema 265) is there after each of them, beside four of the later ones |
| then a start that succeeds; and 2.79.0 again on the data of the failed starts, with its daily cleaning | test server | the same copy is there |
| that copy restored on a clean 2.79.0 | test server | NOT_RUN: the script had no folder to put the copy in; it is corrected and waits in line |

## Lines for the release notes of 2.81

- העותק שנוצר לפני שדרוג נשמר גם כשהגרסה החדשה לא מצליחה לעלות ומופעלת שוב ושוב, וגם כשחוזרים לגרסה הקודמת. - The copy that is made before an upgrade is kept also when the new version does not start and is started again and again, and when the previous version is installed again.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `PRE-UPGRADE-COPY-KEEP-2810`: `status` `REVIEW`, `branch` `pilot/PRE-UPGRADE-COPY-KEEP-2810`, `evidence` `docs/changes/PRE-UPGRADE-COPY-KEEP-2810.md`.

`management/test_catalog.json`, row `AT-PRE-UPGRADE-COPY-KEEP-2810-1`: title `The copy from before an upgrade stays however many starts of the new version fail, and when the older version is installed again`;
`status` `NOT_RUN` as a catalog record; test files `smplwise_vms/backend/tests/test_pre_upgrade_copy_keep_2810.py`.
