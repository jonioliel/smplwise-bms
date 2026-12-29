# AUTOMATIONS-WRITE-UNKNOWN-2850 - a change of an automation whose answer was lost is not recorded as failed

The analysis and the first test are from AUTOMATIONS-WRITE-UNKNOWN-2830, which is not merged. The same principle already holds for a run (VD2-03) and for a schedule
(SCHEDULE-CREATE-UNKNOWN).

## What was
A save, a delete, an enable or a disable of an automation, a script or a scene leaves the add-on and the link drops before the answer. Only a time-out was "not known"; a dropped
link or a 5xx of a proxy was recorded as failed, though Home Assistant may have carried it out. So:
- a second press on "create" made a second automation;
- an automation that was asked for disabled could stay enabled with nothing said;
- a delete that was done took its only copy out of the trash, and one that timed out could show a copy of an item that is still there;
- an edit that was saved looked like a change by somebody else.

## The change
- `bridge_call`: a write that may have left and has no readable answer is 504 `config_timeout` with `outcome: unknown`, the op is `unknown`, and the audit says allowed / unknown.
  A request that surely did not leave (no connection was made) stays a plain failure with `outcome: not_sent`.
- The item is then read once (`services/automation_settle.py`). What the read proves is finished and answered as usual: the content is there exactly as sent, the item is gone, the
  automation is on or off as asked. Anything else stays "not known". No write is ever sent again by itself.
- Create: a second press of the same person with the same content, within an hour of a create that was not answered, finds the item that was made instead of making another. When
  that cannot be read, it is refused before anything is sent.
- Delete: the copy is in the trash only when the item is gone. While that is not known the copy waits outside the trash: a later read that finds the item gone puts
  it there, and a read that finds the item still here after an hour drops it. The time alone never does: the copy may be the only one left.
- Restore: an unanswered restore is not offered again for an hour, and is closed as restored when its item appeared.
- No new route, field, table or words. The screens already read `config_timeout` as "the change may have been saved; refresh before another attempt".

## Known limits
- An automation that was asked for disabled (or restored), whose create was not answered and cannot be read either, may be enabled in Home Assistant until somebody looks: the
  answer says that it is not known. The second press on the same create disables it.
- Stopping a script keeps its earlier answer.

## Release notes
- עברית: שמירה, מחיקה, הפעלה או השבתה של אוטומציה שהתשובה עליה אבדה כבר לא נרשמת ככישלון. המערכת בודקת מה קרה בפועל, ולחיצה שנייה לא יוצרת אוטומציה כפולה.
- English: Saving, deleting, enabling or disabling an automation whose answer was lost is no longer recorded as a failure. The system checks what really happened, and a second press does not create a duplicate.

## Tests
On the workstation:
- `test_automation_write_unknown_2850.py` (new): 42 passed. The same file on the code before the change (442c16bc07): 37 failed, 5 passed.
- It keeps the cases of the first test with two corrections: an item says `state`, it has no `enabled` field; and a second press is "the same create" only when the first one was
  answered as not known. After a create that was answered as made, the same content again is a new automation.
- Neighbours: the automations writes, mirror, api, extra, access and notify, fix-automation 2570 / 2 / 3, fix-fe4, door automation, audited refusals, bridge runnable, error envelope
  family678, permission checks, xscenario109: 424 passed, 1 skipped.
- The error texts and the SQL boundaries (i18n errors, runtime errors and backend, router SQL ratchet, SQL boundary report): 69 passed.

NOT RUN: ruff (not installed on the workstation), the whole server suite.
Cut by the time limit of the workstation, with no failure until then, and left for the runner: the three akuvox read-only scans, `test_count_forms_2660`, `test_count_nouns_2670`,
`test_singletons_registered`, `test_async_routes_no_inline_db`, `test_confirm_words_2442`, `test_correlation_helper_2440`, `test_tickets_naming`.

## For the register
To REVIEW once merged.
