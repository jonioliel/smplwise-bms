# DOCUMENTS-OFFICE-2820 - documents for residents: the office's screen (version 2.82)

| | |
|---|---|
| Branch | `pilot/DOCUMENTS-OFFICE-2820`, cut from the contract `pilot/TENANT-DOCUMENTS-2820` at `5bd3dabd98` |
| Server | `docs/changes/TENANT-DOCUMENTS-2820.md`; built here against answers written from that contract, not against the server |
| Status | the owner approved the mockup |
| Data | every document, name and building in the tests and pictures is invented |

## What the office sees

A tab "Documents" beside "Messages" in Tenant Relations, for whoever may send messages or see who read them (no new permission).

* **The list** of a building, by kind, with how many read each document. "Opened" is said in place of "read" when a document asks for no
  confirmation. Hidden documents are marked; "Deleted" is a list of its own.
* **The chosen document**, beside the list (on a phone in place of it): who sees it, how many read it, who did not yet, and its versions. What is
  told about readers follows the setting "who read" of the messages: names, counts, or nothing, with a line that says why.
* **A reminder** goes only to those who did not read. Before it is sent the screen says how many get it in the app, by WhatsApp, and who will
  not, and how many reminders are left.
* **A new document**: the file goes up when it is chosen, and the row of the file says that its pages are being converted. Every refusal has its
  own words and what to do about it; the same file is offered again only when it may pass. The kind, who sees it, whether to ask for a
  confirmation and whether to send a message. "Publish" waits for the server's count, and a count that changed asks for another press.
  A dialog closed by mistake keeps what was filled in, of a new version as well. The server converts one file at a time: a file that finds it
  busy waits its turn by itself, and its row says so.
* **A new version** needs "what changed", may ask everybody to read again, and keeps the versions before it.
* **Deleting one earlier version** (the management alone, never the current one): asked twice, stays in the list with the day it goes for good,
  and can be brought back until then. The setting "Deleting a published document" (`documents.delete_scope`) may leave only the deletion of the
  whole document: the action on a version is then not shown.
* **Hiding, correcting the details, deleting.** The undo right after a deletion puts the document back as it was; from "Deleted" it comes back
  hidden, as the server decides, and the screen says so. A deleted document says until when it can be brought back.
* **Opening** shows the pages as the residents see them; the original file can only be downloaded. An earlier version opens the same way from its
  row (not one that was deleted), so what is deleted can be seen first. A committee member opens earlier versions of the committee's documents only.
* **A hidden document**: a new version says that nobody is told and that residents see it after "Show"; the message switch is not offered.
* **The message about a document** is a thing of its own: hiding or deleting the document says that a message that was sent stays until it is
  withdrawn in "Messages to residents".
* **Moving to another building** that does not answer is said, with "Try again"; nothing of the building before is offered meanwhile.
* Not here (2.83): a link between a user account and a resident's card. It needs the server first.

## Rules

* Every change carries the document's revision. One that somebody else changed meanwhile is read again and the screen says so; one that is gone
  leaves the list, and one that was deleted meanwhile closes its form and says where it is.
* **Two managers, one document** (`components/shared-edit.ts`, of LOST-EDITS-2820). A correction sends only the fields this person changed. After a conflict the
  form shows what the other manager changed and takes it over; a field that both changed keeps the saved value until this person chooses
  between the two, and nothing is saved before that. The audience is one field, so a wider one never comes back by pressing again.
* **A change of the audience** is counted before it can be saved: the screen shows who sees the document now and who will, and marks a wider one.
* **A floor or apartment that the building no longer has** is kept as it is, and said. It never reads as "everybody". When taking it away would
  open the document to the whole building the server refuses, and the screen asks before it sends the agreement.
* **Counts belong to a version.** "Opened" is of the version of today; "read" goes on from the last version that asked to read again. The
  screen writes which. A new version of a document that asks for no confirmation starts its count again and is marked new for residents;
  no message is sent that nobody asked for, and whoever confirmed is not asked again.
* Nothing scrolls: lists show the rows their box holds and turn by pages, the list is asked in parts of 50.
* An audience with single units (it can be made only through the API) is kept when a document is corrected, and can be cleared.

## Shared files

`tenants/shell.ts` (the tab), `i18n/tenants.ts` (its word), `i18n/tenants-screens.ts` and `tenants/logic.ts` (the labels of the `documents.*` settings, in the
group of messages and inquiries), `page_catalogue.json` (one line; the server row adds the identical one).

## Words of a refusal

A refused change and a refused file say the texts of the server, word for word (`tenants/documents-logic.ts`). Three are the screen's own, because it knows
more: a document that moved and an audience that changed (the screen has already loaded what is new), and a file that is too large (it names the limit).

## Tests

On the PC (Windows), 26.12.2026. The browser runs are against invented data, not against the server.

* The screens (three sizes; Hebrew and English, dark, long names, no connection, two managers): at `70fcc9b7f5` 65 passed and 1 failed, at `3ad041a5ca` 63
  passed and 3 failed. All four are one test, "a floor that is gone from the building", which waited for a wrong button; the test is corrected.
  NOT_RUN after the correction and after the words of the refusals changed.
* The words: compared with the table in `unit-documents-office-2820.spec.ts` by a small script: 21 of 21 differed before the change, none after.
  The unit file itself is NOT_RUN at this head; its other tests passed at `0b2d722c69`.
* Type checks of the code and of the tests: no error at `0b2d722c69`, NOT_RUN at this head.
* The lint of the files of this row and the design ratchet: no finding at `3ad041a5ca`. The scan of unused exports names two types of the shared form,
  `EditField` and `TheirChange`: other branches of 2.82 use them, so it is clean only in the merged tree.
* NOT_RUN: against the real server; on a real phone; the full gate.
