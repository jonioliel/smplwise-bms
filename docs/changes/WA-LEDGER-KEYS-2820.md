# WA-LEDGER-KEYS-2820 - every ledger of sent messages answers the same question

Branch `pilot/WA-LEDGER-KEYS-2820`, over the tree of 2.82 (`7689dbf6c6`). No migration, no setting and no route.

WA-DANGER-LIMIT-2820 made the pacing of WhatsApp ask the send ledger for the rows of some uses only (`use_keys`). The ledger of the requests module
(`services/tickets/outbox_store.py`, `BoundSendLedger`) did not take that argument, so a message of a request was not sent. Only the tree of 2.82 had this; no published
version did.

- `BoundSendLedger.times` takes `use_keys` and passes it on. The protocol of the shared budget (`services/wa_pacing.py`, `Ledger`) names it too.
- `record`, `last_at` and `prune` were the same everywhere already.
- `tests/test_send_ledger_contract_2820.py` finds every ledger of the package by itself and compares what it takes with `messaging_accounts.SendLedger`. It also checks, on the
  ledger of the requests, that a message may leave and that critical alerts take none of its allowance.

## Verification

On the PC, on this branch.

| Check | Result |
|---|---|
| `tests/test_vendorq_294_reports.py` | 26 passed |
| What each of the four ledgers takes, compared with the protocol (the first test of the new file, called directly) | the same, before the protocol of the shared budget was completed |
| `tests/test_send_ledger_contract_2820.py` as a file | NOT_RUN |
| Three tests of `test_tickets_s5b_channel.py` that failed before (an assignment by WhatsApp, a message that waits for the send hours, a slow provider and the write lock) and two of `test_tickets_staff_links.py` | 5 passed |
| `tests/test_tickets_s5b_channel.py` | whole: NOT_RUN, stopped at the ten minutes of the lane, without a result |
| `test_tickets_rfq_inbound`, `test_tempvendor_295`, `test_tickets_staff_links`, `test_tickets_258_review`, `test_tickets_assignees`, `test_tickets_handlers_page`, `test_tickets_phone_verify`, `test_wa_danger_limit_2820`, `test_tenants_wa_2690`, `test_tenants_wa_budget_2690` | NOT_RUN: whole on the server, on the merged tree |
