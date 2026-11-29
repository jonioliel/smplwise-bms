# Deep review 2.57.2 (fourth pass) - area TICKETS (id prefix `TK4`)

Reviewed head: `efd6909e6` (`origin/release/2570-train`, read-only detached worktree, then this branch for this one file).
Fix row read against it: `pilot/FIX-TK3-2571` at `c7fd9799e` (three commits, NOT merged into the train at the time of the review).
Brief: `private/handoff-package/scripts-2026-11-27/review4_brief_2571.md`. Two jobs: (1) the "still not covered" list of
`DEEP-REVIEW-2571-TICKETS.md` section 6; (2) the diff of FIX-TK3-2571 end to end, money paths first. Findings of the three earlier
passes (TK-01..03, TK2-01..04, TK3-01..05) are not repeated.

Method: reading only. No test was run (section 4).

## 1. Summary

| id | severity | status | title | file:line |
|---|---|---|---|---|
| TK4-01 | medium (money) | CONFIRMED (code) | A company's "prices include VAT" default never reaches its technicians: the fallback "the contact's default, else the company's" is dead code everywhere, including the new `costs.vat_profile` of FIX-TK3-2571 | `migrations/0083_ticket_costs.sql:24`; `services/tickets/quotes.py:272, 644`; `rfq_vendor.py:183`; `costs.py:1099` (head) / `costs.py:137` (fix row) |
| TK4-02 | medium (money control) | CONFIRMED (code) - FIX-TK3-2571 | After the fix an instalment whose vendor demand is APPROVED and not paid is never overdue and never "due tomorrow": the overdue signal and the board lose exactly the common case (approved, payment forgotten) | fix row `rfq_terms.py:883`, `dashboard_pay.py:69`; `dashboard_pay.py:107-119` (the `claims` row has no due day); `dashboard_alerts.py:51` |
| TK4-03 | low (money) | CONFIRMED (code) | Vendor quote page: the vendor's hourly rate is pre-filled into a form of the FIRST currency although the rate is in another one | `frontend/src/public-ticket/rfq/rfq-state.ts:181-187`; `frontend/src/public-ticket/api.ts:269`; `services/tickets/rfq_vendor.py:175-184` |
| TK4-04 | low | CONFIRMED (code) - FIX-TK3-2571 incomplete | The request screen does not know the new "paid" rule: an instalment settled by the vendor's demand shows no paid mark, still offers "create demand" / "paid", and its "change date" button ends in 409 `instalment_paid` | fix row `rfq_terms.py:396-433, 436-441`; `frontend/src/tickets/rfq-terms.ts:227-254` |
| TK4-05 | low | CONFIRMED (code) - FIX-TK3-2571 incomplete | TK3-05 was fixed in the assign dialog only: the conversation composer, "forward a note" and the rejected-date notice still report "failed" for a message that WAS stored when only the re-read failed | `frontend/src/tickets/conversation-tab.ts:135-146`; `frontend/src/tickets/rfq-terms.ts:107-110`; `frontend/src/tickets/ticket-detail.ts:499-531` |
| TK4-06 | low (money) | PLAUSIBLE (code) - FIX-TK3-2571 | Budgets: an award whose work order was handed to another vendor (or whose order was cancelled) now stays committed in full for ever; before the fix the first settled demand on the ticket released it | fix row `store_budgets.py:124-134` |
| TK4-07 | low | CONFIRMED (code) | Editing a draft request moves it to any floor without the permission checks its creation makes there | `services/tickets/rfq.py:549-550`; contrast `rfq.py:481-486` |

Counts: critical 0, high 0, medium 2, low 5.

## 2. Findings

### TK4-01 (medium, money; CONFIRMED by reading) The company's VAT default is never inherited

Every place that decides the default VAT mode of a vendor's amounts reads
`contact.vat_default or company.vat_default or "excluded"`:
`quotes._vat_mode` (`quotes.py:272`), the ticket quote form (`quotes.py:644`), the RFQ vendor form (`rfq_vendor.py:183`), the claim form
(`costs.py:1099`) and, in FIX-TK3-2571, the new single rule `costs.vat_profile` (`costs.py:137` of the fix row), whose docstring and
change note promise "the default is the contact's own choice, else the company's".

The column is `vat_default TEXT NOT NULL DEFAULT 'excluded'` (`migrations/0083_ticket_costs.sql:24`; no later migration rebuilds it), so
`contact.vat_default` is ALWAYS `'excluded'` or `'included'` - never empty. The `or company...` half can never run. (The exemption
half is an OR of two booleans and works.)

Scenario: the directory holds the company "Y electricians" with "prices include VAT" (the directory screen offers the switch on a
company row, `contacts-directory.ts:687`) and its technician, whose own row was never touched (stored `'excluded'` by the column
default). The technician opens the quote page: the form defaults to "prices before VAT"; he types 1,000 as he always quotes (VAT
inside). The server stores subtotal 1,000, VAT 180, total 1,180. The same happens to his payment demand, and to a quote or demand a
client sends without `amounts_include_vat` (the server default). The manager set the company's rule once and believes it applies; the
approved amount is 18 % above what the vendor meant. The page does show the switch and the VAT line, so an attentive vendor can
correct it - hence medium, not high.

FIX-TK3-2571 relation: TK3-01's exemption half is fixed and correct. The "mirrored case" the third review described for the default
is NOT fixed by `vat_profile` and cannot be by code alone.

Fix: decide what "not set" means. Either (a) make the contact's own default nullable (a migration: `vat_default` NULL = "as the
company", the directory screen offers three states for a contact that has a company) and keep the `or` chain; or (b) for a contact
with a `vendor_id`, read the COMPANY's default first (the person row then never overrides) - simpler, no migration, and one helper
(`vat_profile`) used by `quotes._vat_mode`, the `quotes` view and `rfq_vendor._form` too (today three more copies of the rule).
Regression test: company `included`, contact row untouched -> form default `included`, a submission without the flag -> `included`.

### TK4-02 (medium, money control; CONFIRMED by reading) FIX-TK3-2571: an approved, unpaid instalment is never overdue

The fix makes an instalment "in payment" while the vendor's demand on it is `approved`: `_overdue` skips it
(`rfq_terms.py:883` of the fix row) and `dashboard_pay.instalments` skips it (`dashboard_pay.py:69`). That removes the double listing
(good) - but the instalment then exists only as a row of the board's `claims` list (`dashboard_pay.py:107-119`), which carries the
approval time (`since`) and NO due day, and nothing else watches it:

- `rfq.instalment_overdue` (the janitor's `overdue_sync`) never raises for it;
- "payment due tomorrow" (`dashboard_alerts.payments_tick`, which reads `dashboard_pay.instalments`) never raises for it;
- the request's schedule shows it as not overdue; the ticket's Costs tab shows `late` only through `timing` (not paid, past due).

Scenario: award of 10,000, advance 3,000 due on 1 December. The vendor submits the advance on 20 November, the manager approves it on
21 November, the accounts department forgets it. Before the fix: on 2 December the request is "overdue", the payments card lists it
under "overdue" and the alert is raised (again every `instalment_reminder_hours`). After the fix: nothing, on any day - the only
trace is one more line among the approved, unpaid demands. Approving the demand - the normal, correct step - is what switches the
payment-date control off. The same holds for a whole-quote demand (`instalment_index` NULL), which covers every instalment
(`claim_state`), including the ones due months later.

This is the direct consequence of "not overdue-alerted" in option (a), which the third review itself proposed and the owner chose; it is
reported so that the consequence is decided knowingly, not as a coding error.

Fix (keeps one listing): treat `approved` as "in payment" for the LIST only. Keep the instalment out of `upcoming` / `overdue`, but
(1) give the `claims` row of an instalment demand its due day (and a `late` flag when it passed), and (2) let `_overdue` /
`payments_tick` still count an instalment whose demand is approved and unpaid once its due day arrives. `paid` alone settles.

### TK4-03 (low, money; CONFIRMED by reading) RFQ vendor page: the hourly rate in the wrong currency

The server prepares the form for the vendor's rate currency: `currency = rate_currency if it is offered, else the first`
(`rfq_vendor.py:175-176`) and sends `labor_rate_minor` only when the rate is in THAT currency (`:184`). The page ignores the form's
`currency` (the field is not even in the `RfqView` type, `api.ts:269`): `freshDraft` opens the form in `currencies[0]`
(`rfq-state.ts:183`) and pre-fills the first labour line with the rate (`newLine`, `claim-model.ts:342`). The ticket quote card and
the claim step pass the server's currency (`quote-card.ts:215`, `claim-step.ts:322`); only the RFQ page does not.

Scenario: currencies ILS and USD; a foreign contractor's directory row has 50.00 USD per hour. His first quote form opens with "ILS"
selected and "50.00" in the rate field. He fills the hours and sends: 50 ILS per hour. With more than one currency the page always
sends its own `currency` (`rfq-state.ts:250`), so the server's better default is never used either. Only installations with two or
more currencies and a rate in a non-first currency are affected.

Fix: `newForm(s, v.form.currency)` in `freshDraft` (add `currency` to the type); when the vendor changes the currency selector, clear
a rate that was pre-filled from the directory.

### TK4-04 (low; CONFIRMED by reading) FIX-TK3-2571: the request screen does not show the new paid rule

`is_paid` is used by the overdue rule, the ticket's Costs tab, the board and `reschedule` - but `rfq_terms.present` (the request's
schedule) still presents only the manager's demand (`_present_demand`), and "no response field was added". On the screen
(`rfq-terms.ts:227-254`), for an instalment settled by the vendor's demand:

- no paid mark at all (`dm` is null, or `open` when a manager demand was needed to open the vendor's claim - every instalment after
  the first, `costs.claim_for_submission`); that manager demand then stays `open` for ever with a live "paid" and "cancel" button;
- "create payment demand" is offered again for money that was paid;
- "change date" is offered (`canMove` reads `dm?.status !== 'paid'`), and saving answers 409 `instalment_paid` - "this instalment was
  already marked paid" on a row that shows nothing paid;
- the Costs tab of the order's ticket shows the same instalment as `status: open` with `timing: paid`.

Nothing is computed wrongly (the budget no longer reads the manager's mark); the manager is simply shown two different truths.
Fix: one field on the instalment of `present` and `ticket_demands` (for example `settled: paid | in_payment | null`, the result of
`claim_state` / `is_paid`), added to the response models; the screen shows the chip and hides create / paid / move for it.

### TK4-05 (low; CONFIRMED by reading) FIX-TK3-2571: TK3-05 remains on the main message paths

`postThenReread` was added and used in `sendHandlerMessage` only. The same "write, then re-read, one failure message" shape is still in:

- the conversation composer - the main way a manager writes to a vendor: `vendorMessage` / `forwardNote` and then `ticketsApi().get`
  inside one `run` (`conversation-tab.ts:135-140`). When only the GET fails, `run` returns false (`ticket-detail.ts:519-531`), the
  composer says "sending failed" and KEEPS the text (`afterSend` is not reached). The manager presses again: the vendor's page shows
  the text twice and, because `notify` defaults to true here (`api/tickets-conversation.ts:43-44`), a second WhatsApp notice goes out;
- the rejected-date notice of the request screen: `writeMessage(..., true, ...)` and then `get` in one `try` (`rfq-terms.ts:107-110`);
  after a failed re-read the stale screen still offers the draft, a second press stores and notifies again.

Neither POST carries a request id, so a repeat is a second message. Fix: use `postThenReread` (or a `client_request_id` on the two
routes, which also covers a double click and a lost answer).

### TK4-06 (low, money; PLAUSIBLE by reading) FIX-TK3-2571: a replaced vendor's award stays committed

The new commitment rule counts only the demands of the order's OWN assignment
(`c.assignment_id = q2.assignment_id`, `store_budgets.py:124` of the fix row). That is right for instalments, but an RFQ work order is
an ordinary ticket: when the awarded vendor returns it ("cannot handle") or the manager hands it to another vendor, the new vendor's
demands belong to another assignment. The award then keeps its whole approved total in `committed` for the rest of its budget period,
while the new vendor's approved demand also enters `approved`: the job is counted twice. Before the fix the first settled demand on the
ticket released the award (`NOT EXISTS ... c.ticket_id = q2.ticket_id`). The same "for ever" holds for an order whose ticket was
cancelled (unchanged by the fix; the quote sum of the same function does exclude cancelled tickets, `store_budgets.py:118` of the fix row).

Fix: no commitment for an award whose order ticket is cancelled, or whose order assignment has ended without a settled demand
(`ticket_assignments.ended_at` / `end_reason`). Not executed; a two-vendor test on the `test_tickets_tk3_2571` world would confirm it.

### TK4-07 (low; CONFIRMED by reading) A draft request can be moved to a floor without the creation checks

`create` requires `tickets.external` and `tickets.create` at the chosen floor (`rfq.py:481-486`). `edit` of a draft takes `floor_id`
and writes the new site / building / floor with no check at the new place (`rfq.py:549-550`); `need_manager` was checked against the
OLD place only. A manager can therefore park a draft on a building where he may not create or see requests: his next read answers
404 (`_decide` needs `tickets.view` there), the draft appears to that building's managers of the same department, and an award made
later lands in that building's / site's budget scope (`store_budgets._RFQ_SCOPE`). No right is gained (a request without a floor
already passes "at any scope"), so low - but the two paths should enforce one rule.
Fix: in `edit`, when `floor_id` changes to a floor, require the two permissions on the new probe exactly as `create` does.

## 3. FIX-TK3-2571 (`c7fd9799e`), finding by finding

| finding | verdict |
|---|---|
| TK3-01 exempt company | **fix verified** for the exemption: `vat_profile` is used by `draft`, `public_claim`, `present_claim`; an adjustment still keeps the corrected revision's own mode and rate. **Incomplete for the default** (TK4-01): the promised "else the company's default" cannot happen. `quotes._vat_mode`, the `quotes` view and `rfq_vendor._form` keep their own copies of the rule. |
| TK3-02 one "paid" rule | **fix verified** for the overdue signal, the board, the Costs tab timing and `reschedule`; one batched read on the board; the whole-quote demand covers every instalment; `paid` wins over `approved`. **Side effect TK4-02** (approved = never overdue). **Incomplete on the request screen** (TK4-04). The signal resolves at the janitor's next run after a mark-paid - at most 10 minutes (`costs_retention`), fine. |
| TK3-03 budget release per instalment | **fix verified**: the SQL releases the scheduled amount of each instalment whose own demand is approved / paid, never below 0, 0 after a whole-quote demand; a manager's "paid" mark no longer lowers the used amount; an award without an order (`ticket_id` NULL) or with an unreadable schedule stays committed in full. Notes: the release uses the SCHEDULED instalment amount, so a demand approved with a correction to a lower sum releases the full instalment (the difference leaves the budget - arguably right, the rest is not owed). **Edge TK4-06** (a replaced vendor / a cancelled order). |
| TK3-04 audit noise | **fix verified**: the 403, its code and `details.permission` are unchanged on both automatic reads; every other route of the two files keeps its audited refusal; the ratchet file names both exceptions. No fail-open: both routes still refuse. The shell still polls the badge for users without the right (one un-audited 403 per session event) - harmless. |
| TK3-05 assign message | **fix verified** in the assign dialog. **Incomplete** elsewhere (TK4-05). |
| TK2-03 / TK2-02 residuals | **verified**: `closeDialogOf(id)` on every action, the cost gate bound to the ticket, `PageCount` (a stale "load more" is read by the quiet refresh), the busy button. No regression found. |

Tests of the row: `test_tickets_tk3_2571.py` holds real regression tests (each fails at the base per the change note). None covers
an approved-unpaid instalment past its day (TK4-02), the company default (TK4-01) or a second assignment (TK4-06). The frontend
specs are node-only; no page-driven test.

## 4. Tests run and real results

NOT_RUN - everything. The brief forbids pytest / node / tsc / Playwright on the PC; no job was queued on the runner in this pass (the
runner was serving the release gate and the other reviewers' queue). Every finding above is "confirmed by reading" (the exact lines
are named) except TK4-06, which is PLAUSIBLE. Suggested confirmation tests, one line each:
- TK4-01: company `vat_default = included`, contact row untouched -> `GET /t/api/rfq` `form.vat.default` and a quote without
  `amounts_include_vat` -> expected `included`, today `excluded`.
- TK4-02: `test_tickets_claim_prefill._ordered`, the advance demand approved (not paid), the clock past its due day ->
  `rfq_terms._overdue(...)` and `dashboard_pay.instalments(...)` are empty on the fix row.
- TK4-03: `unit-public-rfq`: `freshDraft` with `form.currencies = ['ILS','USD']`, `form.currency = 'USD'`, a rate -> the draft's currency.
- TK4-06: the order's ticket reassigned to a second contact whose demand is approved -> `sum_approved + sum_committed`.

## 5. Checked and fine (the "not covered" list of the third pass)

- `rfq.py` create / edit / add vendor / remove vendor / vendor options: manager + `tickets.external` before every write, revision
  checks, the field lock per state, the deadline only later after a send, a later deadline reopens the collection and the expired
  vendors, the directory's code demand is never lowered, removal withdraws a submitted quote and revokes the link. Only TK4-07.
- `rfq.detail` / `summary` / `meta` / `comparison` / `present_award` / `present_events`: every amount behind `tickets.costs.view`
  (the comparison route refuses without it), manager-only fields (link block, delivery, decline and cancel reasons, channel choice)
  behind `is_manager`, the source ticket only when visible. A thread and a vendor's questions are readable by every viewer of the
  request - stated as the rule in the code (`rfq_questions.pending_items`).
- `write_message` / `store_out_message` / `award_draft`: the award source must be this vendor's award, the notice is the templated
  `rfq_update` only (the free text never leaves), the confirmation clock starts only when a notice was queued, the draft is built
  with `str.format` on code-owned templates (a brace in a title or name is data, not a field).
- `rfq_vendor.py` (all): everything works on the link's own vendor row; a fixed refusal vocabulary; `base_version` compare before
  the write; every refusal (the question included) before the first write; totals computed by `money`; WhatsApp replies never shown
  on the page; nothing about another vendor or an award of someone else.
- `rfq_award_notice.py`, `rfq_postpone.py`, the vendor's arrival acts in `rfq_terms.py`: one notice per award (idempotency key),
  an inherited tick never refuses the confirm, the savepoint around the enqueue, one open postponement per award, the uniform
  `postpone_closed`, the terms revision compare-and-set. Small notes, not findings: a queued award notice that later FAILED in the
  outbox cannot be sent again (`already: true`; the award draft in the thread is the way out); the vendor's postponement form enables
  "send" without a reason and the server's 422 shows the generic "check the form".
- `inbound.py` normalisation, `messaging.DbMatchDirectory` / `DbDedupe` / `apply_decision` / `_apply_status` / `_apply_note`,
  `rfq_inbound.py`: the raw event is never stored, `media_url` never read, timestamps of every odd shape end as None (= late),
  the dedupe row never fails the write, the status is re-checked forward-only inside the worker's transaction, an RFQ reply is
  re-checked and stored in that vendor's thread only (or recorded as ignored, envelope only), one link per assignment (unique index),
  so one ticket is never two candidates.
- Public pages: `rfq/rfq-state.ts`, `rfq-page.ts`, `rfq-page-terms.ts` (the form sends decimal strings and plain dates only, one
  request id per content kept across a reload, a 404 is always the uniform screen, DOM from text nodes, the map link pattern);
  `portal/portal-page.ts` with `public_portal.py` (the same answer for every number, the session before the body, the uniform 404).
  Only TK4-03.

## 6. Still not covered (honest)

- Public pages: `rfq/rfq-upload.ts`, `rfq/rfq-files.ts`, `portal/portal-more.ts` + `portal_more.py` (technician requests),
  `vendor_portal.py` (read for the routes' use only, not line by line).
- The big internal screens were again read only where a finding led: `tickets-overview.ts`, `tickets-board.ts`, `rfq-board.ts`,
  `vendor-accounts.ts`, most of `ticket-detail.ts`; `rfq-terms.ts` and `conversation-tab.ts` were read in full.
- `rfq.send` / `remind` / `revoke_link`, `rfq_orders.py`, `rfq_links.py` beyond the calls named above.
- No finding was executed; nothing was driven in a browser.
- FIX-TK3-2571 was read on its branch; its merge into the train (conflicts, order with the other 2.57.1 rows) was not reviewed.
