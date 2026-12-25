# DOCUMENTS-APP-2820 - the building's documents in the residents' app (version 2.82)

| | |
|---|---|
| Branch | `pilot/DOCUMENTS-APP-2820`, cut from the contract `pilot/TENANT-DOCUMENTS-2820` at `5bd3dabd98` |
| Server | `docs/changes/TENANT-DOCUMENTS-2820.md` (the residents' gate); built here against answers written from that contract, not against the server |
| Status | the owner approved the mockup |
| Data | every document, name and building in the tests and pictures is invented |

## What the resident sees

* **Home**: a card when a document waits to be read (its name, its version, a reminder mark, how many more wait), and at the end of home a row
  "Building documents" with their number. No tab of its own: the bar at the bottom is full for a committee member. A person without
  documents, or an installation without them, sees home as it was.
* **Building documents**: all of them, twelve at a time, each with its kind, day and version; "To read", "Read" or "New document" beside it. A
  person of several buildings sees the building's name too.
* **One document**: what changed in this version, the pages as the server's pictures, one page at a time, "Larger" for small print, and "I have
  read it" at the bottom of the screen.

## Rules

* Opening is not reading. "I have read it" is a press of its own, and it is said only after the gate has answered, with the gate's own time. An
  answer that was lost says why; the next press carries the same request id, so it is recorded once.
* The press names the version that is on the screen. When there is a newer one the gate refuses, the new version is shown from its first page,
  the screen says so, and it waits for its own press.
* A document that was removed while it is open closes its page and says that it is no longer available.
* A file that cannot be shown at all says so, offers nothing to try and nothing to confirm. Home asks for the list once a minute at most, in one
  request, and is drawn without waiting for it. A list that did not come is asked for again after a minute.
* When the office stopped asking for a confirmation meanwhile, a press on "I have read it" says so.
* Pages that are being prepared after a restore, a page that did not load and a document that did not load are told apart, with "Try again".
* When the connection is lost what is open stays, and a press on "I have read it" says that it did not go. It can be pressed only once a page was
  shown. Nothing of a document is saved on the phone.
* A picture is made only of bytes the page read through the gate client. One is held at a time, and none after home is left or the person signed out.

## Files

* `frontend/src/resident/section-documents.ts` - in the page's first load: asks for the list, and loads the rest only for whoever has documents.
* `frontend/src/resident/documents.ts` - the card, the row and the screens, with their own style sheet; a part of its own.
* `section-home.ts` (an open document stands in place of home), `lang-ar.ts` and `lang-ru.ts` (preliminary, like the rest of these packs).

## Tests

On the PC (Windows), 25.12.2026:

* Before the code (`79e5510023`, the page without the documents): the screens' spec failed at the card of home, 4 of 4 before it was stopped.
* The type check of the tests at `0cc707e2b4`: no error.
* `unit-resident-*`: passes, but two tests that read folders a partial checkout does not have (`smplwise_vms/www-resident`, `mobile/`).
* Size: the part is 4.8 KiB gzip (its ceiling: 5 KiB), the page's first load 41.6 KiB (its ceiling, 45 KiB, is unchanged).
* The screens (four sizes; Hebrew, English, Arabic, Russian; dark; accessibility rules; touch targets; no sideways scroll) at `9ae115edca`: 39 of 40 passed. The one
  that failed (Russian, 360 px: the page keys 42 px wide) is corrected after it; its next run is below or NOT_RUN.
* NOT_RUN: against the real server; on a real phone; the full gate.
