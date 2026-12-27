# STICKER-DANGER-ASK-2830 - a serious sticker report without words rings at night only after "is a person in danger now?" was answered yes

Owner decision of 2026-12-26, for 2.83. Server half; the page, the settings and the queue are on `pilot/STICKER-DANGER-SCREENS-2830`.
Base: `pilot/REPORT-STICKER-2820` (81f8324fa8). Stickers stay off by default, as in [REPORT-STICKER-2820.md](REPORT-STICKER-2820.md).

## What changed

A serious problem ("stopped between floors", "sparks", "dangerous") that was picked without a word of danger used to ring in the quiet hours by itself.
Now the page asks "is a person in danger now?", and the answer decides.

| The report | Alert | In the queue |
|---|---|---|
| Yes | critical, rings in the quiet hours where an urgent request is critical | urgent, marked as a danger |
| Not answered | ordinary, held in the quiet hours | urgent, "the question was not answered" |
| No | ordinary, held in the quiet hours | high |
| Words of danger in the details, whatever was answered | critical, as before | urgent, marked as a danger |

- A yes that joins an open draft marks it as a danger and rings by an alert of its own, also when the draft was told of quietly. The next yes about
  the same problem of the same draft rings after a quarter of an hour, as before.
- A danger that joins a draft also raises the priority of the request that an approval opens, unless a handler chose one. Before, a draft that was opened
  as less than urgent kept its first suggestion although the queue showed it as urgent.
- Over 2.82: a danger that joins a draft is critical wherever an urgent request is not, and the managers of the department are told of it by
  `ticket.intake_urgent`, as of a new urgent request (INTAKE-URGENT-MANAGERS-2820).
- A problem whose kinds are all off in the list of urgent requests is not asked about and does not ring. An answer that comes anyway is kept and shown.
  "Sparks or a burnt smell" belongs to two kinds, electricity and fire: it is asked about, and a yes rings, while one of the two is on.
- On the sticker of an elevator "ליד" is read as a hand ("ל" + "יד"), a sign of a trapped person, and rings. It is "near" only when a known place stands right after it and
  every word of the message is on a closed list of plain words ("יש לכלוך ליד הדלת", "הכפתור ליד הדלת לא עובד"). "עובד" is on it only right after "לא", and a picture is no plain word. One word that is not on the list, and it
  rings as in 2.82: a needless ring is better than a hand in the door that nobody hears of. Written requests are read as before.
- A yes that comes after the setting was changed, or about a problem that was not asked about, is kept and shown, and decides nothing (STICKER-RING-CAP-2830).
- The limits treat a serious report as before, whatever was answered. How often dangers ring: [STICKER-RING-CAP-2830.md](STICKER-RING-CAP-2830.md).

## The setting

`intake.sticker_night_ring`, in the settings of the requests module, by `system.configure`. A change is in the audit log with its value.

| Value | Question | A serious problem without words |
|---|---|---|
| `ask` (default) | asked | rings after a yes |
| `always` | not asked | always rings |
| `never` | not asked | never rings |

## Contract

- `GET /t/api/sticker`: `ask_danger`, the problems of this sticker to ask about; empty when nothing is asked.
- `POST /t/api/sticker/report`: `in_danger`, `yes` or `no`, left out when it was not answered. Any other value is 422.
- The queue: `sticker.in_danger` in the list and in the open request, and `reports[].in_danger`: `yes`, `no`, `unanswered`, or null when nobody asked. Of
  several reports yes is the strongest, then `unanswered`, then `no`. The open request also has `danger_answers` (`{yes, no, unanswered}`), because a report without words, a
  number or a photo is not listed. A yes is not counted in `danger_more`. A report past the daily cap that keeps no row is in neither.
- Migration 0279 (0286 on its branch): the column `in_danger` of `report_sticker_reports`.

## Limits

- "ילד ליד הדלת" and "שריטה ליד הדלת" ring on the sticker of an elevator, as in 2.82: they may be a person or a wound.
- Two WhatsApp messages of one number are 5 to 6 seconds apart, a danger too. The second of two dangers in a row waits for that; the phone and the e-mail do not.
- On the sticker of an elevator every sign of doubt about people rings without a word that it is stuck: also "הכפתור לא מגיב", "הכפתור תקוע" and "קולות
  מוזרים מהמנוע". Left as it is.
- The answer stays with the draft. The request that an approval opens does not name it; its priority does.
- Approving a draft that is urgent opens an urgent request, which rings as every urgent request does.

## Verification

Head: `local/STICKER-NEAR-2830` (local only), over TRAIN-2820, REPORT-STICKER-2820 97d43c2d8c and QUOTE-SAFE-2820 16d4454edd. `pilot/STICKER-DANGER-MANAGERS-2830` moves up to it.
Passed on `b66d84b5de`, on the PC: `test_sticker_near_2830` (144), `test_sticker_unread_2830` (8), `test_sticker_danger_ask_2830` (68), `test_sticker_danger_managers_2830` (6), `test_sticker_rings_2820` (6).
The failure of `test_sticker_rings_2820` on 3e0d4268c9 was the test: two WhatsApp messages of one number are 5 to 6 seconds apart (WA-DANGER-LIMIT-2820), and it did not wait for the second one.
NOT_RUN on this head: `test_report_sticker_2820`, `test_report_sticker_erase_2820`, `test_sticker_flood_2820`, `test_danger_quote_2820`, `test_intake_unread_2820`, `test_danger_words_2820`, `test_danger_settings_2820`, `test_danger_negation_2812`, `test_intake_service_098`, `test_intake_urgent_managers_2820`, `test_intake_urgent_rings_2811`, `test_intake_cap_urgent_2812`, `test_wa_danger_limit_2820`, `unit-i18n-pack-imports-2830.spec.ts` under Playwright, types, eslint, unit, screens.
