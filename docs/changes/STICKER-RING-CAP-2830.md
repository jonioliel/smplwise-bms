# STICKER-RING-CAP-2830 - the ring limit of the report stickers

For 2.83, over FIX-STICKER-LIMIT-TEXT-2830 (634eb00f86). The server, one sentence of the public report page, and what the approval queue does when a request changed; no setting is new.

A report of danger from a sticker raises a critical alert, which rings in the quiet hours too. This change says how often. **The limit holds back a
ring and nothing else:** every report goes to the approval queue as before, a danger is marked urgent there, and its alert is an ordinary one.

## The numbers

Counted over a rolling window of 12 hours (`report_stickers.NIGHT`): longer than usual quiet hours, and midnight does not start it again.

| Limit | Number | Why |
|---|---|---|
| Between two rings of one sticker | 15 minutes, whatever the problem | Whoever was rung a moment ago goes to look at this sticker anyway. Counted for the sticker, not for the draft, so a decision about a draft does not start it again |
| One sticker | 4, and 2 more for somebody else | The first ring and three reminders, 45 minutes at least. Whoever did not wake up by then is reached by the reminders of the alert itself, not by a fifth one |
| One phone, all stickers | 6; up to 8 | One person seldom meets more than one or two dangers in a night |
| One network, all stickers | 8; up to 12 | Two phones side by side. Half of the places of the installation always stay for other networks |
| All stickers together | 12; up to 24 | 12 is three stickers at their full number. The other 12 are kept for whoever did not ring yet |

The rule behind them: somebody else is always heard, and nobody wakes the staff without an end. The second number of a line is for the first ring of a sticker in the window, and
for a report from a network that did not ring at that sticker.

- **Somebody else**, a report from a network that did not ring at the sticker, rings at once, also within the quarter of an hour and also after the 4. There are 2 such rings for a sticker.
- **Whoever rang already**, and somebody else when those 2 are used, waits for the end of the quarter of an hour, and one ring goes out then for all that wait at the sticker,
  within the same limits. The worker looks once a minute, with or without a WhatsApp account, and the waiting is in the database, so a restart does not lose it. A request that
  was decided meanwhile does not ring; nor does a sticker, or a module, that was turned off.
- A danger that joins a request and rings, or is the first to wait there, moves the revision of the request. Whoever decides from a page that does not show it yet is
  asked to look again: the queue reads the request again and keeps it open, says "הצטרף דיווח על סכנה. קראו אותו לפני ההחלטה." and shows the report that joined. The fields then show what the server has, and what was typed in a field is saved again unless somebody else changed that field, so an approval opens what is on the screen. The ring limit keeps this rare, so many reports do not hold a decision back.
- **The first danger of a sticker rings at once**, in every setting and whatever ordinary reports came before it. A sticker at its limit takes nothing from another one.
- The phone is told apart by its network and browser string, so two alike phones on one Wi-Fi are one phone, and two people on one Wi-Fi are one network. The report of the second enters the
  queue at once, urgent, and one ring goes out at the end of the quarter.

## When a limit is met

- **A sticker over its rings:** one critical alert, "ריבוי דיווחים מהמדבקה ...": most of the next ones wait in the queue and do not ring. A report from one more network
  brings it again after an hour, and reports of the same network after three: another person there looks the same to the server. It leads to the page where the sticker is
  turned off. The managers of the department get it too, with a link to the queue.
- **The phone, the network, or all the stickers together:** one critical alert for all of them, "ריבוי דיווחי סכנה ממדבקות". While dangers go on coming from stickers, or networks, that
  did not ring in the window, it rings again at most once an hour. So also over the limit of the installation the staff hears within the hour that a danger waits.
- Of all these alerts together two may come at any time, and the next ones once an hour: 14 at the most in 12 hours, beside the 24 rings.
- A danger that comes while neither a ring nor such an alert may go out waits, and is judged again every minute: it rings when there is room, or the next alert is for it, without
  another report. It stops waiting only then, or when its request is decided. So no danger ends in silence.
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

Migration **0282**, `report_sticker_rings`: sticker, kind (`ring`, `wait`, `many`, `full`), whether it was a ring for somebody else, draft, time, and two keyed hashes of 16 characters as in
`ticket_link_access`: of the network with the browser string, and of the network alone. Neither the network nor the string is stored. Kind `wait` is a danger that rings later. A row is deleted by the hourly step after 12 hours. Not in the project backup, and listed among the
product's own work there. Rollback: an older version ignores the table.

## Before it is turned on

The networks are told apart by the client address that the public listener gets. Behind a proxy that does not pass it on, all the phones are one network, and the places that
are kept for somebody else do not work: the sticker then has its 4 rings, and the next ones wait. Check the address before the stickers are turned on.

## Verification

The first head of this change, 55b30ab5c3: 32 of 32 of `test_sticker_ring_limit_2830.py` passed on the PC; on the runner 24 of 26 files passed. Four cases, in
`test_report_sticker_2820` and `test_sticker_flood_2820`, asked for a ring at once after every danger; they now ask for it at once from another network, and at the end of the
quarter from the same phone.

The ring that waits, the places for somebody else, the limit of a network and the page's sentence, d624113a5c, on the runner: 38 rows passed, 1 failed and 3 had not ended when
this was written. The one, `test_sticker_danger_ask_2830`, approved with the revision from before the danger joined; it now asks for the refusal, and for the approval after the
request is read again.

b89db3152e, on the runner: 18 of 19 rows passed, with the types, and the last had not ended when this was written.

4429b6dc77 (what waits after an alert, and the field that is saved again), on the runner: 12 files passed, 3 had not ended when this was written, and one case of 57 failed in
`test_sticker_ring_limit_2830.py`: it still asked for an answer that is now a waiting row. The case is corrected and follows that row to the next alert: 57 of 57 on the PC, 088402070c.
In `report-sticker-2820.spec.ts` one new case failed in the three sizes, 103 passed: it went to the second field without leaving the first, which a person cannot do. It leaves it
with the Tab key now. The cases of the queue, on the PC, in the three sizes: 33 passed. The whole file is NOT_RUN after it.
