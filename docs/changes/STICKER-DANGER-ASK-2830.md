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
- On the sticker of an elevator "ליד הדלת" ("near the door") was read as a hand ("ל" + "יד"), a sign of a trapped person, and rang. "ליד" with a word after
  it in its sentence is no hand now; at the end of a sentence it still is. Written requests are read as before.
- A yes that comes after the setting was changed, or about a problem that was not asked about, is kept and rings.
- The limits treat a serious report as before, whatever was answered. A yes about any other problem passes them too.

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
- Migration 0286: the column `in_danger` of `report_sticker_reports`. The number is provisional until the train of 2.83.

## Limits

- "קיבלתי מכה ליד מהדלת" and "ילד ליד הדלת בפנים" were a danger only by that misreading, and are ordinary words now.
- On the sticker of an elevator every sign of doubt about people rings without a word that it is stuck: also "הכפתור לא מגיב", "הכפתור תקוע" and "קולות
  מוזרים מהמנוע". Left as it is.
- The answer stays with the draft. The request that an approval opens does not name it; its priority does.
- Approving a draft that is urgent opens an urgent request, which rings as every urgent request does.

## Verification

NOT_RUN on this head.
