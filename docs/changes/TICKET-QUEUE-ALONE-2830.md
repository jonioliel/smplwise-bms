# TICKET-QUEUE-ALONE-2830 - one message of a request never holds the messages after it

Branch `pilot/TICKET-QUEUE-ALONE-2830`, over the tree of 2.82 (`7689dbf6c6`) with WA-LEDGER-KEYS-2820 (`74b9097764`). No migration, no setting and no route.

Until now an unexpected error in one row of the queue of messages (WhatsApp and e-mail of the requests module) ended the whole pass. The messages after it
stayed queued, and only the server's log said so.

## What changes

- **Each row is on its own.** What a row that failed had written is taken back (a savepoint), and the pass goes on with the next row.
- **Before the send** nothing has left. The try ends as `not_sent` / `internal_error` and follows the rule every other failed send has: 4 tries in all, 2, 8 and 20
  minutes apart, then the row ends and falls back (e-mail when it is allowed, otherwise the manager). The tries are counted in the row, so a restart does not begin them again.
- **After the call to the provider** the answer stands. It is kept in memory until a later pass sees that it was written, and the row stays `sending` until then, so it is not
  taken again. The timeline, the state of the link, the managers and the e-mail fallback each fail on their own. The log of actions has the message even when its line in the
  request could not be written.
- **An error around the call:** when the call did not begin, the message is tried again. When it began and gave no answer, the message is `unknown`, as before, and is not sent again.
- **A message that was deleted or ended during the call** is told to nobody and takes no other channel.
- **A message the module held** stays held when a try fails, so it is asked again whether it is still relevant before it leaves. After a
  fault the e-mail fallback asks the same question: without a yes nothing leaves, and the managers are told.
- **An error of the whole queue** (the database is held or full, or took the transaction back) still ends the pass, and uses up no try.
- **The same in the two other loops:** when the module is off, and after a restart.
- **The health page** has a warning "Messages of requests" (never the top banner): how many messages of the last week were not sent, how many are being tried again, and how many
  outcomes were not written in full. A message that went out later is not counted. "Send again" is
  offered only when one of them can be sent again. A row the database refuses to write at all is counted too, and is tried every 20 minutes. When the queue does not run at all for three failures, at least a minute apart, the
  existing check "Work in the background" says it.
- **The log** has the id of the row, the step, the kind of the error and the line in the code. Not the error's own words, because they may carry a name, a number or the text.

## Limits

- The number of outcomes that were not written in full is kept in memory: it starts again after a restart.
- After a restart, an answer that was not written yet becomes `unknown`, as before.
- A fault that is in every message ends each of them after the 4 tries. The managers and the health page are told.

## Verification

| Check | Result |
|---|---|
| The changed modules load | yes |
| `tests/test_ticket_queue_alone_2830.py` (new), on the PC | 43 passed on `6d4d354232`; on the code before the change (`74b9097764`) 39 failed and 4 passed |
| the new file again, with `test_tickets_msg_outbox`, `test_tickets_s5b_channel`, `test_tickets_outbox_filter`, `test_tickets_outbox_queue_index`, `test_tickets_msg_logscan`, `test_send_ledger_contract_2820`, `test_wa_danger_limit_2820`, on the PC | 168 passed on `ffd53c1c9b` |
| `test_tenants_gate_attacks_2690`, on the PC | 76 passed on `ffd53c1c9b` |
| `test_vendorq_294_reports`, `test_tickets_staff_links`, `test_tickets_phone_verify`, `test_health_report`, `test_health_report_char_2450`, `test_health_summary`, `test_jobs_fail_silent_2820`, `test_health_support_doc_rule_2760`, and the other files that send or show messages | NOT_RUN on this branch |
