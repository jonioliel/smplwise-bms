# SEND-ONCE-2820 - a send pressed again after a lost answer leaves once

Found by the review of 25.12 (installed since 2.80 and earlier). The server had done the work, the answer was lost on the way, the
screen said "failed" and the person pressed again:

- a new notice published with a ring: every resident got the notice, and the ring, twice;
- "send again" of a ticket's message: a third message, because the old row stays `unknown`;
- a message to the vendor, a forwarded note, "send update", "send the link again" and a message in a price request: twice.

## The id of a press

No new mechanism. Three existing parts are joined:

- **Where it is kept:** `ticket_requests` (migration 0079), the store the ticket and price-request creation already use. It is written
  in the send's own transaction and pruned after 24 hours, with the tickets module on or off. `services/sent_once.py` is the one door to
  it for a send: `earlier(...)` before, `keep(...)` after. No migration.
  `services/recent_requests.py` was not used: it lives in memory and forgets on a restart.
- **What it stands for:** person + `client_request_id` + action + a digest of everything that was asked. Only ids and the digest are
  stored, never the words. The answer to a repeated press is built again from the stored ids, with what the person may see now.
- **In the screens:** `RequestMemo` (`api/request-memo.ts`). `sendOnce(route, content, send)` gives a press the id of the lost one when the
  content is the same (12 hours, per route), and a new id otherwise. It sits in the API layer, so every dialog that writes to a handler
  is covered.

| Route | What is new |
|---|---|
| `POST /notices` | `client_request_id`; one id per opened dialog (`notices/model.ts` `newDraft`) |
| `POST /notices/{id}/resend` | `client_request_id` beside the revision of LOST-EDITS-2820. The stored answer comes before "wait a minute": the notice did leave |
| `POST /tickets/{id}/outbox/{oid}/resend` | no id: one new row per old row; a second press answers it. That row has its own "send again" |
| `POST /tickets/{id}/vendor-message`, `/notes/{eid}/forward` | `client_request_id` |
| `POST /tickets/{id}/send-update`, `/link/resend` | optional body `{client_request_id}`; the screen's id also stands for the ticket's revision |
| `POST /tickets/rfqs/{id}/vendors/{vid}/messages` | `client_request_id` |

The field is optional everywhere: a caller without it works as before.

Refusals: 409 `request_id_reused` (the id of another action), 409 `request_body_changed` (the same action, other content). For a notice the
second one says that the notice is already stored without the last change and is edited from the list; `details.notice_id` names it.

Creating and sending a price request already had this (`client_request_id`, and the revision for the send), so did the answer to a
question, the reminder (one per hour), the award notice and the work order.

## Not covered

- Pressing "send again" of a notice on two devices: two presses, held apart by the server's minute between two sends.

## Tests

`smplwise_vms/backend/tests/test_send_once_2820.py`, `frontend/tests/unit-send-once-2820.spec.ts`.

Before the code (`6f3d524412`): 10 of the 12 server tests failed (the other two say that a caller without an id works as before), and all 8
browser unit tests failed.

At `e52bd29044` (after it only this note changed), on the PC, 25 and 26.12.2026:

- the server tests of this row: 12 of 12; `test_i18n_errors_en_2520`: passed;
- the browser unit tests (this row and the ones near it): 29 of 29; the type check of the code and of the tests, and the lint of the changed files: clean;
- the screens of a ticket's conversation and costs: 29 passed, 16 skipped by the specs themselves (15 on the tablet, 1 on the phone).

On the test server: the suites near the change (messages outbox, channel, ticket detail, price requests, notices push, delete): 199 passed.

NOT_RUN: a real message to a real channel; the full gate; the screens of the price-request messages and of the link panel against the new code.

"Send again" of a notice (`SEND-ONCE-AGAIN-2820`, over LOST-EDITS-2820). Before the code (`65da6f701e`): its 2 server tests and its browser unit test failed.
After it, on the PC, 26.12.2026:

- `test_send_once_2820`, `test_lost_edits_2820`, `test_board_mgmt_2381`, `test_i18n_errors_en_2520`: passed; 20 of 20 browser unit tests; types and lint clean;
- the screens of the notices and of the shared edits: 38 passed, 1 failed (`evidence-board-mgmt-2381`, the page of a board, on the desktop: the page was still
  empty after 5 seconds). In the run before it another test of the same file failed the same way and this one passed. A run with one worker is NOT_RUN yet,
  so it is not proven that the load of the machine is the reason.

A press without words of its own ("send update", "send the link again") is the same request for 5 minutes only, not for 12 hours: later the person means to
send once more. Its unit test failed before the change; after it all the tests of `unit-send-once-2820.spec.ts` passed on the PC, 26.12.2026, run by a small
script and not by the test runner. NOT_RUN on this change: the type checks, the lint, the screens.

From the list of the notices "send again" now carries the revision of the notice in the row: after an edit it is a new send, and a refusal loads the list as it
is now. It has the same short window. The unit tests of the window passed as above. The screen test for it ("a notice sent again from the list" in
`lost-edits-2820.spec.ts`) was written and is NOT_RUN, and so are the type checks and the lint on this change.
