# STICKER-RING-CAP-2830 - the ring limit of the report stickers

For 2.83, over FIX-STICKER-LIMIT-TEXT-2830 (634eb00f86). The server, and one sentence of the public report page; no setting is new.

A report of danger from a sticker raises a critical alert, which rings in the quiet hours too. This change says how often. **The limit holds back a
ring and nothing else:** every report goes to the approval queue as before, a danger is marked urgent there, and its alert is an ordinary one.

## The numbers

Counted over a rolling window of 12 hours (`report_stickers.NIGHT`): longer than usual quiet hours, and midnight does not start it again.

| Limit | Number | Why |
|---|---|---|
| Between two rings of one sticker | 15 minutes, whatever the problem | Whoever was rung a moment ago goes to look at this sticker anyway. Counted for the sticker, not for the draft, so a decision about a draft does not start it again |
| One sticker | 4; up to 6 for a network that did not ring there | The first ring and three reminders, 45 minutes at least. Whoever did not wake up by then is reached by the reminders of the alert itself, not by a fifth one |
| One phone, all stickers | 6; up to 8 | One person seldom meets more than one or two dangers in a night |
| One network, all stickers | 8; up to 12 | Two phones side by side. Half of the places of the installation always stay for other networks |
| All stickers together | 12; up to 24 | 12 is three stickers at their full number. The other 12 are kept for whoever did not ring yet |

The second number is for the first ring of a sticker in the window, and for a report from a network that did not ring at that sticker.

- **A danger that comes within the quarter of an hour** and is not in the draft that rang waits for the end of the quarter and rings then, one ring for all that wait at the
  sticker, within the same limits. The worker looks once a minute. A draft that was decided meanwhile does not ring.

- **The first danger of a sticker rings at once**, in every setting and whatever ordinary reports came before it. A sticker at its limit takes nothing from another one.
- The phone is told apart by its network and browser string, so two alike phones on one Wi-Fi are one phone. That is why the first ring of a sticker has more room.

## When a limit is met

- **A sticker over its 4:** one critical alert, "ריבוי דיווחים מהמדבקה ...", once in the window: most of the next ones wait in the queue and do not ring. It leads to the
  page where the sticker is turned off. The managers of the department get it too, with a link to the queue.
- **The phone, the network, or all the stickers together:** one critical alert for all of them, "ריבוי דיווחי סכנה ממדבקות". While dangers go on coming from stickers, or networks, that
  did not ring in the window, it rings again at most once an hour. So also over the limit of the installation the staff hears within the hour that a danger waits.
- **What is seen then:** the staff gets that critical alert, and beside it the ordinary alert of the request ("פנייה דחופה ממתינה לאישור"), which the quiet hours hold back.
  In the queue the request is urgent and marked as a danger. The reporter reads the same as after every report: it was received, and the staff will look at it.
  Nothing on the page says that somebody was alerted: "already reported" gives only the time of the first report (until now it went on "and the team knows"),
  and it shows the line for a person in danger (the bell of the elevator, the emergency number) as the first screen does.
- Turning the sticker off, or removing it, closes its alert without a word, and so does the end of the window. A new code also starts the count of its sticker again.
- Past the joined reports of a day a danger keeps its words once in a quarter of an hour, also when it may not ring.

## The answer to "is a person in danger now?"

It counts only while the setting is `ask` and the problem is one that is asked about now. Any other answer is kept, the handler sees it, and it decides nothing:
no ring, no priority and no way past the limits of a phone. Over STICKER-DANGER-ASK-2830, where a yes counted always. So a page that was opened before
the setting moved to `never` sends a yes that does not ring.

**Words of danger in the details ring in every setting, `never` too**, within the limits above. The settings page says so to the manager ("מילות סכנה שנכתבו
בפרטים מצלצלות בכל אחת מהאפשרויות"). Whether `never` should hold them back too is a question for the owner; until then nothing changes there.

## WhatsApp

Critical alerts of stickers have an allowance of their own (over WA-DANGER-LIMIT-2820), so they use none of that of the other critical alerts:

- 10 an hour to one person, two stickers at their full pace. The others keep theirs (20 by default).
- 20 % of the hourly and the daily budget of the number, or less where the share of the other critical alerts leaves less (`notify_whatsapp.STICKER_PCT`).
- What is beyond it waits and joins one message. It never joins a message of another critical alert, and that one never waits for it.
- The share of the other critical alerts (80 % by default) stays whole. Until now 20 % were left for the messages about requests and the codes when both were at their full
  number; now the stickers may use them. The ring limit keeps that short: 24 rings in 12 hours at the most, each to the people who are alerted.
- The limits of the number itself (messages an hour and a day, the seconds between two messages) still hold for everything together.

## Data

Migration **0282**, `report_sticker_rings`: sticker, kind (`ring`, `wait`, `many`, `full`), draft, time, and two keyed hashes of 16 characters as in
`ticket_link_access`: of the network with the browser string, and of the network alone. Neither the network nor the string is stored. Kind `wait` is a danger that rings later. A row is deleted by the hourly step after 12 hours. Not in the project backup, and listed among the
product's own work there. Rollback: an older version ignores the table.

## Verification

On the PC, on 55b30ab5c3: `test_sticker_ring_limit_2830.py` 32 passed. After it came the ring that waits, the limit of a network and the page's sentence: the test file as it is now, the
related files and the page's specs are NOT_RUN on this head and go to the runner: `test_sticker_rings_2820`, `test_sticker_danger_ask_2830`, `test_sticker_danger_managers_2830`,
`test_sticker_flood_2820` and `test_migration_numbers_2830` (changed here), `test_report_sticker_2820`, `test_report_sticker_erase_2820`, `test_sticker_near_2830`, `test_sticker_unread_2830`,
`test_intake_urgent_managers_2820`, `test_intake_urgent_rings_2811`, `test_wa_danger_limit_2820`, `test_notify_whatsapp`, `test_send_ledger_contract_2820`, `test_backup_left_out_2820`,
the tests of the worker (`test_ticket_queue_alone_2830`, `test_tickets_outbox*`), `unit-report-sticker-2820`, `unit-sticker-danger-2830`, `unit-stickers-2820` and `report-sticker-2820`.
