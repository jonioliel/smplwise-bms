# ONCE-REST-2830 - a backup and a temperature report that are asked for again happen once

Target 2.83. Branch `pilot/ONCE-REST-2830`, on `pilot/BACKUP-HONEST-REST-2830` (the same function of the backup). No migration.

## 1. What was wrong

- "Back up now", then the answer is lost (a proxy that gives up on a long backup, a phone that changes network): the screen shows an error,
  the button is pressed again, and there are two backups.
- The temperature report and its temporary link by WhatsApp: the same press sent everything twice.
- The add-on restarted while a report message was being handed over: the row was still "queued", so the message was sent again after the start.
- A manual backup beside the daily one: both were whole, but each asked for free space as if it were alone. Two of the same kind that start in
  the same second chose one name.

## 2. What changes

- **One id for one press** (`frontend/src/api/ask-once.ts`). The same id goes out again only while no answer came (no connection, 5xx, "still
  running") and nothing in the request changed. After an answer, a press is a new request: a second backup on purpose is still made.
- **The manual backup** (`services/backup_once.py`): the second request waits for the first one, up to 20 seconds, and returns its backup;
  so it does for a minute after it ended. When it takes longer the answer is 409 `backup_running`, and the page
  keeps asking with the same id until the backup is there. A backup that failed or was deleted is made again.
  In memory only: a restart cuts the backup itself.
- **The daily backup at the same moment**: both are made. A name is held while its archive is written, and the space that the other one still
  has to take is counted, so the second one is refused (507) instead of filling the disk. Of two that start together the first one is made.
- **The report** (`services/temperature_whatsapp.py`): the id of the press is the batch of its rows, so the record outlives a restart. An id that
  comes with another request, or from another person, is refused.
- **A send that a restart cut**: the row is committed as `sending` before the message is handed over, like the tickets outbox. A row that is found in
  that state is closed as "unknown whether sent" and never sent again. The screen shows it as queued meanwhile. What surely did not leave is tried again as before.
- **The link** (`services/temperature_report_link_wa.py`): a row for every recipient in the same table. Asked again, only the ones who have no row are sent to.

## 3. Left as it is

- Reports to vendors go through the tickets outbox, which has its own key per row (`contact_reports.queue`).
- A schedule moves to its next time in the transaction that queues its rows, so it never queued twice.
- A restart within the minute after a backup ended: the next press makes another backup.
- A press more than a minute after the backup ended makes a new one, also when the first answer was lost: the project may have changed since.
- The page keeps the text of a request that got no answer, the backup password included, in memory until it is answered or changed.
- Clients that send no id behave as before.

## 4. What ran

On the workstation, 2026-12-27, at `93669b85d7`: `test_once_rest_2830.py` 17 passed.
Merged onto 2.82, on the test server at `f1437818a3`: `test_once_rest_2830.py` 17 passed, `unit-once-rest-2830.spec.ts` 3 passed, eslint clean. The types failed and the build with them: the
caller of `askOnce` was asked for the id that `askOnce` makes. The requests themselves carried it. Fixed in the type, and a test looks at what goes out from the three screens.
In `test_infra_temperature_report.py` 14 passed and 1 failed: it looked for the digits 972 in whole rows and found them in a random id. It looks at everything but the ids now.
After the fix: the types ran on the workstation (exit 0). The build, the new unit case and the browser specs: NOT_RUN.
