# INTAKE-SAVE-LIMIT-2850 - a save in the approval queue ends, and says what is known

## What was
In the queue of requests that wait for approval, an edit of a field and the three decisions (open a request, attach, reject) waited for their answer without a limit. When none came,
the buttons stayed off until the page was loaded again. When the link dropped, the screen said that there is no connection to the server, though the change may have been saved.

## The change
- An edit and a decision wait 20 seconds for the answer. A read keeps its own limit.
- When no answer came, the request is read once, for up to 10 seconds. Nothing is sent again.
  - A field that has the new value is saved, and nothing is said.
  - A decision that was taken is told as usual, and the request leaves the queue. (The number of the new request is not in that read, so it is not said.)
  - The request was closed in another way: "the request changed", as today.
  - Anything else: "it is not known whether it was saved". The field shows what the server has, the request stays, and it can be edited or decided again. A second press is safe: the
    server takes a decision only on an open request, and only with its current revision.
- The save that follows "the request changed" has the same rule.
- `post` takes `timeoutMs`, as `get` and `put` do. The same line is in OPERATE-ONCE-2850.
- The words are those of the external access card. No server change.

## Known limits
- A handler who moves a request to a department that is not theirs no longer sees it, so when that answer is lost it is said as not known.
- Somebody who went back to the list while a save waited sees its error above the list, as before.

## Release notes
- עברית: בתור הפניות לאישור, שמירה שלא קיבלה תשובה נעצרת אחרי 20 שניות. המסך בודק מה נשמר, ואם אי אפשר לדעת הוא אומר "לא ידוע אם נשמר".
- English: In the queue of requests waiting for approval, a save that got no answer stops after 20 seconds. The screen checks what was saved, and says so when it cannot be known.

## Tests
On the workstation:
- `unit-intake-save-limit-2850.spec.ts` (new), the real queue on a mocked page, at phone, tablet and desktop size: 36 passed.
- Before the change, on the phone: all twelve failed, eleven of them because the wait had no limit; one had a mistake of its own, corrected afterwards.
- Types and eslint on this branch merged with MAP-STATION-DOOR-2850 and FIRE-BAR-ON-TOP-2850: 0 errors.
- Neighbours: unit-intake, unit-client, unit-client-resilience-2540, unit-api-shared-get-2720, unit-stale-answers-2540, unit-physical-confirm-2540, unit-textkey-2435,
  unit-i18n-api-2442: 103 passed.

NOT RUN: the whole unit run, a build, `report-sticker-2820` on the development server, the pixel baselines.

## For the register
To REVIEW once merged.
