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

- `smplwise_vms/backend/tests/test_send_once_2820.py`
- `frontend/tests/unit-send-once-2820.spec.ts`
