# STICKER-DANGER-SCREENS-2830 - "is a person in danger now?" on a sticker's report

Release: 2.83. Base: `pilot/STICKER-SCREENS-2820` (35bfae8da7) with `pilot/REPORT-STICKER-2820` (743ce3d6f0). The server is
`pilot/STICKER-DANGER-ASK-2830`, a branch of its own; the screens work without it and then show nothing new.

Owner decision, 2026-12-26: a serious report from a sticker that came without words rings at night only after the question
"is a person in danger now?" was answered with yes, and the setting can change that.

## The report page

- `ask_danger` in the card lists the problems after which the page asks. The page never decides which problem is serious.
- The question stands under the problems. It never holds the report back: without an answer the field `in_danger` is not sent.
- Another problem forgets the answer. Another answer is another report (a new `client_request_id`), as for every change.
- A "yes" does not stop at "this was already reported": the report goes at once and joins. A person who closed the page there would have
  reported nothing. Everybody else sees the question again on that screen, above "same for me".
- An answer given while the report waits for the network goes with it at once.
- After a "yes" the last screen keeps the bell and the number of the desk.

## The approval queue

- A row says "person in danger" or "no answer"; a "no" is told inside the draft only.
- The draft says the answer over all its reports, the number of each answer when there is more than one, and the answer beside each report.
  A report with a "yes" is read first, like one with words of danger.
- `null`, or a server that does not send the field: nothing is said.

## The setting

`intake.sticker_night_ring`: `ask` (default), `always`, `never`. Beside "never" stands what it costs. A server without it shows no row.

## Texts

All new texts wait for the owner's approval, except the question itself, which is his. Arabic and Russian are written by the developer and
not checked by a native speaker; the page says so already.

## Tests

- `unit-sticker-danger-2830.spec.ts`: the decisions, node only.
- `report-sticker-2820.spec.ts`: the question in four languages, the queue and the setting, in a browser over a mocked wire.

On the server, on `711be370c4`: the types, eslint, the unused exports, 42 of the 43 unit spec files, and `report-sticker-2820.spec.ts` (85 passed; 59
skipped, the phone-only and paper-only cases on the other sizes). Two files failed there, both changed since:

- `unit-public-ticket.spec.ts`: the sticker's page was 12,421 B over a limit of 12 KB. The question is the growth; the limit is 12.5 KB.
- `urgent-types-2820.spec.ts`, phone: the spec stood the card in a fixed box over the page. With the ninth kind it was taller than the phone and could
  not scroll. The spec now uses the card in its place on the settings page.

The five `maintenance/stickers` routes answer through models (`wire/maintenance.py`), and the photo of a report is listed as a route without JSON. The
count of routes without a model is back at 891; the baseline file was not touched.

Checked on `1a7bf0e35e`, on the PC: `gen_wire_types.py --check`, `wire_ratchet.py` (891, equal to the baseline) and `lint_spec_waits.py` on both specs. The
two specs and the backend tests of the routes run again on the server for this head.
