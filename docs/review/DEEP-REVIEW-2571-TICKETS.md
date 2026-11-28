# Deep review 2.57.1 (third pass) - area TICKETS (id prefix `TK3`)

Reviewed head: `39135709a` (the 2.57 train with all rows; read-only detached worktree, then this branch for this one file).
Brief: `private/handoff-package/scripts-2026-11-27/review3_brief_2571.md`. Two jobs: (1) the 2.57 changes of the area
(`git diff 6ea807b2e..39135709a`: FIX-TICKETS2-2570 and the RELEASE-2570-TRAIN `audited_refusal` fix in `tickets_budgets` /
`tickets_contacts` / `tickets_rfq`), every hunk read with its callers; (2) the "still not covered" list of
`DEEP-REVIEW-2570-TICKETS.md`. Findings of the two earlier passes (TK-01..03, TK2-01..04) are not repeated.

Method: reading end to end; four findings were then executed as small confirmation tests (section 4). Money paths were read first
(every place a VAT rate, a VAT mode, a total, an instalment or a budget sum is computed or recomputed).

## 1. Summary

| id | severity | status | title | file:line |
|---|---|---|---|---|
| TK3-01 | medium (money) | CONFIRMED (code + test) | A vendor COMPANY marked VAT-exempt: its technician's payment demand is taxed by the server although the vendor's page and the manager's on-behalf dialog show "exempt, no VAT" | `services/tickets/costs.py:454, 471-473`; contrast `:1052, 1069-1070, 1098-1099` and `quotes.py:266-274`; pages `frontend/src/public-ticket/claim/claim-model.ts:455, 823`, `frontend/src/tickets/ticket-cost-card.ts:262-267, 580, 594` |
| TK3-02 | medium (money) | CONFIRMED (code + test) | An instalment whose payment demand was approved and marked paid (with a payment reference) stays "unpaid": it is still listed on the payments board, turns "overdue" and raises the overdue alert again and again | `services/tickets/rfq_terms.py:842-856, 1158-1185`; `services/tickets/dashboard_pay.py:42-67`; `services/tickets/costs.py:764-780` |
| TK3-03 | medium | CONFIRMED (code + test) | Budgets: the commitment of an awarded request disappears completely with the FIRST approved instalment demand - the budget shows only the advance as used | `services/tickets/store_budgets.py:111-128` |
| TK3-04 | low | CONFIRMED (code + test) - 2.57 train fix | The new audited refusal of `_need_view` writes a `denied tickets.view` audit row for an automatic background read: the navigation badge poll of EVERY signed-in user without ticket rights, again on every session event | `routers/tickets_rfq.py:76-80, 155-160`; `frontend/src/tickets/rfq-questions-store.ts:22-32, 40-52`; `frontend/src/shell/sw-app.ts:1954, 2018`; same class `routers/tickets_contacts.py:84-86` + `frontend/src/screens/tickets-handlers.ts:208` |
| TK3-05 | low | CONFIRMED (code) | Assign dialog: the handler message that WAS stored is reported "the message failed" when only the follow-up re-read failed; the manager writes it again and the vendor sees it twice | `frontend/src/tickets/ticket-detail.ts:819-833`; `frontend/src/api/tickets-conversation.ts:43-44` |

Counts: critical 0, high 0, medium 3, low 2.

## 2. Findings

### TK3-01 (medium, money; CONFIRMED in code and by a test) The company is VAT-exempt, the technician's demand is taxed

Two places decide whether a payment demand carries VAT, and they disagree.

- What both pages are told: `costs.public_claim` (the vendor's page) and `costs.present_claim` (the manager's card) compute
  `exempt = contact.vat_exempt OR vendor.vat_exempt` (`costs.py:1052, 1069-1070`) and the default mode from
  `contact.vat_default or vendor.vat_default` (`costs.py:1098-1099`). `vendor` is the company the contact works for
  (`_contact_pair`, `costs.py:124-127`). A quote does the same (`quotes._vat_mode`, `quotes.py:266-274`).
- What the server computes for a demand: `costs.draft` reads the CONTACT only - `include = contact.get("vat_default") == "included"`
  and `vat_exempt=bool(contact.get("vat_exempt"))` (`costs.py:471-473`); the `_vendor` half of the pair is thrown away (`costs.py:454`).

For an exempt vendor the pages hide the VAT switch, preview `vat_mode = none` and do NOT send `amounts_include_vat`
(`claim-model.ts:455, 823`; `ticket-cost-card.ts:262-267, 594`). The server then falls to the contact's own default.

Scenario: the directory holds the company "X air conditioning" (kind `vendor`) marked "עוסק פטור" and its technician (a contact
with `vendor_id` = the company; the VAT switch of the technician's own row was never touched - the natural way to enter it). The
technician finishes a job and opens the demand: the page says "No VAT (exempt)" and shows a total of 100.00. He submits. The server
stores `vat_mode = excluded`, VAT 18.00, total 118.00. The manager's card shows `vat_exempt: true` next to a revision with 18 % VAT;
an approval puts 118.00 into `approved_total_minor`, the budget, the payments board and the CSV. An exempt dealer may not charge VAT,
so the approved amount is 18 % too high. The same happens to a demand a manager enters on the vendor's behalf (the dialog previews no
VAT, `ticket-cost-card.ts:580-594`). The mirrored case (company default "prices include VAT", technician row untouched) stores the
demand as "excluded" although the page defaulted to "included" - there the page does send the flag, so only a client that omits it is
affected. The quote of the same assignment is computed correctly (`none`), so `quote_check` then flags `above_quote` for a demand the
vendor typed exactly as quoted.

Executed: `test_tk3_01_company_marked_vat_exempt_but_the_technician_claim_is_taxed` (section 4).

Fix: in `costs.draft` use the pair as the views do: `exempt = contact.vat_exempt or (vendor or {}).vat_exempt`,
`include = (contact.vat_default or (vendor or {}).vat_default) == "included"` (one shared helper for `draft`, `public_claim`,
`present_claim`, `quotes._vat_mode` and `rfq_vendor`, so the four cannot drift again). Regression test: the company exempt, the
contact row untouched, a submission without `amounts_include_vat` -> `vat_mode == "none"`.

### TK3-02 (medium, money; CONFIRMED in code and by a test) A paid instalment demand does not settle the instalment

An approved payment schedule has two unrelated "paid" records per instalment:

1. the manager's instalment demand (`ticket_rfq_instalment_demands`, RFQPAY2: `rfq_terms.instalment_demand` `create | paid | cancel`,
   `rfq_terms.py:1103-1155`);
2. the vendor's payment demand for that instalment (`ticket_cost_claims.instalment_index`, CR-CLAIM-PREFILL 0117), approved and then
   "marked paid" with a payment reference and date (`costs.mark_paid`, `costs.py:764-780`) - from the cost card or the bulk action of
   the payments screen.

Everything that asks "is this instalment paid?" reads record 1 only: `_overdue` (`rfq_terms.py:842-856`), the schedule shown on the
request (`rfq_terms.present`, `:407-419`), the ticket's Costs tab (`ticket_demands`, `:488-502`), the payments board
(`dashboard_pay.instalments`, `dashboard_pay.py:42-67`), the overdue signal (`overdue_sync`, `rfq_terms.py:1158-1185`) and the budget
commitment (`store_budgets.py:121-122`). `mark_paid` never touches record 1, and the FIRST instalment needs no manager demand at all
(the vendor's first demand "adopts" the index, `costs.py:400-405`), so there is often no record 1 to mark.

Scenario: award of 10,000 with an advance of 3,000 due on 1 December. The vendor submits the advance on his page, the manager approves,
accounts mark it paid on 28 November with the bank reference. On 2 December the nightly janitor finds the advance "past its due day and
not marked paid": the request shows the instalment as overdue, the manager overview's payments card lists it under "overdue", and
`rfq.instalment_overdue` is raised - again every `instalment_reminder_hours` - for money that was paid four days earlier. Until then
the same 3,000 appeared twice on the payments board: once as an approved-unpaid claim, once as an upcoming instalment. The only way out
is to open the request and press "paid" on the instalment as well (if a demand exists; else "create demand" first) - nothing tells the
manager that.

Executed: `test_tk3_02_an_instalment_whose_claim_was_paid_is_still_unpaid_and_overdue` (section 4).

Fix: one settled rule. Either (a) treat an instalment as paid when its claim (`claim_for_instalment`) is `paid` - in `_overdue`,
`dashboard_pay.instalments`, `timing` and the budget sum - and as "in payment" when it is `approved` (not overdue-alerted, listed once);
or (b) make `mark_paid` / `unmark_paid` of a claim with `instalment_index` set the instalment demand to `paid` / back to `open`
(creating it when missing) in the same transaction and run `overdue_sync`. (a) needs no new writes and also removes the double listing.

### TK3-03 (medium, money; CONFIRMED in code and by a test) The budget forgets an award after the first instalment

`store_budgets.sum_committed` counts an approved award as committed money "while the award's work order has no approved / paid claim"
(`NOT EXISTS (... ticket_cost_claims c ... c.status IN ('approved','paid'))`, `store_budgets.py:124-126`). That rule was written for
ONE demand per work order. Since CR-CLAIM-PREFILL (0117) a work order has one demand per instalment, so the first approved instalment
makes the whole award leave `committed`, and `sum_approved` (`:105-108`) adds only that instalment.

Scenario: department budget 12,000 for the quarter. An award of 10,000 (advance 3,000, final 7,000) is approved: used = 10,000
(committed), state `warning`. The advance demand is approved: used = 3,000, state `ok`, "remaining 9,000". The manager approves another
job of 8,000 against a budget that looks free - no `budget_confirm_required`, no alert; when the final 7,000 arrives the quarter ends at
18,000 against 12,000. The budget preview of every approval in between (`budgets.preview`) is understated by the same amount.
The second half of the same expression has the mirrored flaw: `approved_total - SUM(paid instalment demands)` (`:121-122`) removes an
instalment a manager marked paid from `committed`, but nothing adds it to `approved` (that sum reads claims only) - marking an
instalment paid makes the budget's used amount go DOWN.

Executed: `test_tk3_04_the_budget_commitment_of_an_award_vanishes_with_the_first_instalment_claim` (section 4).
`docs/changes/CR-SVC215.md:439` calls the committed sum "an approximation"; it does not say that the award is dropped at the first
instalment, and the test suite has no case with two instalments.

Fix: commitment of an award = `approved_total_minor` minus the approved totals of the work order's settled claims (never below 0),
without the `NOT EXISTS`; drop the "less paid instalment demands" term (or add those paid demands to `approved` when no claim of that
instalment is settled - together with TK3-02's rule this is one definition of "settled").

### TK3-04 (low; CONFIRMED in code and by a test) 2.57 train fix: a `denied` audit row for every badge poll

RELEASE-2570-TRAIN moved the hand-written 403 of `tickets_rfq._need_view` to `rbac.audited_refusal` (`routers/tickets_rfq.py:76-80`).
`_need_view` also guards `GET /tickets/rfqs/questions/summary` (`:155-160`), which is not a user action: the shell starts the
navigation-badge store for EVERY signed-in user as soon as the tickets module is on (`sw-app.ts:1954, 2018` -> `startRfqQuestions`),
with no permission check on the client; the store reads the route, takes the 403 as "no badge" and stops
(`rfq-questions-store.ts:22-32`) - and `startRfqQuestions` starts it again on the next session event because `started` is false
again (`:40-52`).

Result since 2.57: every resident, guard or other user without `tickets.view` writes a `denied` / `tickets.view` audit row (through
`write_aside`, i.e. one short write transaction) each time the app starts and on every later session event. In a building with a few
hundred app users the security log fills with refusals nobody caused, and a real probe of the ticket routes is no longer visible in
it. Same class, smaller: `GET /tickets/readiness` (`routers/tickets_contacts.py:84-86`) is read on every opening of the "handlers and
vendors" page (`screens/tickets-handlers.ts:208`, the failure is swallowed) - PLAUSIBLE for a department manager who reaches the page
through the department capability without `tickets.manage` / `tickets.directory`.
`budget_check` (`routers/tickets_budgets.py:177-179`) is a pressed action: fine.

Executed: `test_tk3_03_the_nav_badge_poll_of_a_user_without_tickets_view_writes_a_denied_audit_row_each_time` (section 4).

Fix: start the badge store only for `canAnywhere('tickets.view')` (and do not restart it after a 403 in the same session); on the
server answer the badge route with the empty summary for a caller without the right (a navigation read, like
`test_a_plain_viewer_has_no_badge` for a plain viewer) or keep its refusal un-audited - the ratchet file can list it as a named
exception. Gate the readiness read on the same rule the page uses to show the strip.

### TK3-05 (low; CONFIRMED in code) "The message failed" for a message that was stored

`sendHandlerMessage` (`ticket-detail.ts:819-833`) posts the handler message and then re-reads the ticket inside one `try`; the
`catch` says `asgMsgFailed` for either failure. When the POST succeeded and only the GET failed (or its answer was lost), the manager
is told the message was not sent, the dialog closes, and he writes it again in the conversation: the vendor's page shows the text
twice. The POST carries no request id (`tickets-conversation.ts:43-44`), so a repeat is a second message. Fix: separate the two
awaits (a failed re-read after a successful POST is at most a quiet reload), or give the route a `client_request_id`.

## 3. The 2.57 rows of the area

| row | finding | verdict |
|---|---|---|
| FIX-TICKETS2-2570 | TK2-01 VAT rate frozen on "approve with correction" | **fix verified.** `costs.draft(..., vat_rate_bp=)` (`costs.py:450, 475`), `adjust` passes the base revision's rate (`:712-713`); the preview (`ticket-cost-card.ts:623`) and the stored revision now agree; the new test changes the setting between submission and correction and fails on the old code. Every other recomputation reads the stored rate (`costs.py:690`, `quotes.py:406`, `rfq.py:1123`); new submissions use today's setting by design. Residuals, not regressions: (a) `draft` still refuses the correction with 422 `currency unknown` when the revision's currency was removed from the settings list after the submission (plain approve works); (b) a correction of a "no charge" demand that adds lines keeps `vat_mode = none` (the dialog previews the same, so no mismatch). |
| FIX-TICKETS2-2570 | TK2-02 RFQ list: reload of loaded pages, newest-read guard, "loaded only" note | **fix verified, as scoped** (counts / filters / search still cover the loaded rows only; the note says so; server-side counts were left to a later row - `pilot/RFQ-SERVER-LIST-2580` is running). Residual (low): a "load more" still in flight when a quiet refresh starts is dropped without a word (`tickets-rfqs.ts:199-201`: the stale token returns; the refresh re-reads `pagesLoaded` pages, without the new one) - the button has no busy state, the user presses again. Hebrew and English text present; ar / ru fall back. |
| FIX-TICKETS2-2570 | TK2-03 ticket detail: late answers bound to the ticket id | **fix verified** for `run`, `uploadFiles`, `sendHandlerMessage`; `load` and `submitOwner` were already bound. Residuals (low): a late answer of ticket A returns `true`, so the caller's `closeDialog()` closes a dialog the user opened meanwhile on ticket B, and no `ticket-changed` is sent for A (its list row stays stale until the next poll); a late REFUSAL of A is still shown as a toast over B and, for `cost_claim_pending`, can open the cost gate of B's move dialog (`ticket-detail.ts:520-524`) - one request wide, not exploitable (the server re-checks B). |
| FIX-TICKETS2-2570 | TK2-04 overview: slow answers bound to the department | **fix verified** - every assignment of `loadSlow` is behind `live()`; `loadPayments` and `load` already had their own guards. |
| RELEASE-2570-TRAIN | `audited_refusal` in `tickets_budgets.budget_check`, `tickets_contacts.get_readiness`, `tickets_rfq._need_view` | status / code / text / details unchanged, the audit row is written through the side transaction on the two read routes (`audit.audit` `read_mode`), no fail-open. **Side effect: TK3-04** (audit rows for automatic reads). |

Test strength of the row: the backend test of TK2-01 is a real regression test. `unit-tickets-late-answer-2570.spec.ts` tests the three
helpers for real, but its "wiring" test only greps the screens' source for the guard expressions - it fails when the text is removed,
not when the behaviour breaks; no page-driven test covers TK2-02 / 03 / 04 (the change note says so).

## 4. Tests run and real results

Where: the runner jobs were queued through `~/work/slotb.sh` (`p2571r_tk_confirm.sh`, `p2571r_tk_confirm2.sh`) but slot B had about
twenty jobs waiting and they did not start in an hour and a half; they were withdrawn (**NOT_RUN on the runner**) and the runner
worktree and files removed. The four confirmation files were then run on the PC, ONE small file per process, one after the other
(the common rules' "at most one small unit test file at a time"), with the project's virtual environment, in the read-only worktree
at `39135709a`. The files were deleted after each run and are not committed.

| what | command (in `smplwise_vms/backend`) | result |
|---|---|---|
| TK3-01 | `pytest -q -o addopts="" -p no:cacheprovider -s tests/test_p2571r_tk_confirm.py` | **35 passed, 1 skipped** (the file star-imports the helpers of `test_tickets_costs.py`, so that suite's 34 tests ran with it; the skip is that suite's own). Printed: the vendor's page `form.vat = {exempt: true, rate_bp: 1800, default: none}`; stored revision `excluded, 1800 bp, subtotal 10000, VAT 1800, total 11800`; manager's view `vat_exempt = true`, total 11800 - the bug reproduced |
| TK3-02 | `... tests/test_p2571r_tk_confirm2.py` | **1 passed.** Claim of instalment 0: `paid`, 38940, reference set. `dashboard_pay.instalments` still lists instalment 0 (`demand: none`, 38940) as unpaid; no demand row exists; `_overdue` returns `[0, 1]` once the days pass - the bug reproduced |
| TK3-04 | `... tests/test_p2571r_tk_confirm3.py` | **1 passed.** Three reads of `GET /tickets/rfqs/questions/summary` by a user without `tickets.view`: `denied` / `tickets.view` audit rows 0 -> 3 |
| TK3-03 | `... tests/test_p2571r_tk_confirm4.py` | **1 passed.** Award total 129800 (instalments 38940 / 10000 / 80860). Installation scope: before the advance demand `approved, committed = (0, 129800)`; after its approval `(38940, 0)` - 90860 of the award left the budget |

What each confirmation test does (for whoever writes the regression tests):
- TK3-01: the s4 world's contact gets `vendor_id` = the vendor row; the vendor row gets `vat_exempt: true`; ticket done; `GET /t/api/claim`
  (`form.vat.exempt`); `POST /t/api/claim` with one `other` line of 100 and NO `amounts_include_vat`; reads the stored revision and the
  manager's `GET /tickets/{id}/costs`.
- TK3-02: `test_tickets_claim_prefill._ordered` (an award with an approved schedule, ordered, done); the vendor demands instalment 0;
  approve; `mark-paid` with a reference; then `dashboard_pay.instalments(...)`, `store_rfq.demands_of_quote(...)`, `rfq_terms._overdue(...)`.
- TK3-03: the same world; `store_budgets.sum_approved` / `sum_committed` for the installation scope before and after the approval of
  the advance demand.
- TK3-04: `test_tickets_rfq_questions`' world; user `vic` (no ticket rights); counts `audit_log` rows `decision = 'denied' AND action =
  'tickets.view'` around three reads.

NOT_RUN: the area's whole backend and frontend suites (they ran green at v2.56.0 in the second pass; the 2.57 train's own gate covers
this head), every Playwright / page-driven spec, TK3-05 (read only).

## 5. Checked and fine

- `money.py` again, line by line (integers, half-up per line, VAT once, `included` split, caps): correct; the pages' mirrors
  (`claim-model.ts vatOf / vatModeFor / computeForm`, BigInt half-up) agree with it. The instalment form of the vendor's page (one line of
  the instalment amount, "includes VAT") reproduces the instalment exactly in both VAT modes.
- `claim_prefill.py` (all): baseline = the link's own assignment's approved quote of the same contact; the basis is stored on the
  revision; "above" needs the vendor's reason only in the same currency; instalment index validated against the approved schedule;
  `check` compares on the stored basis. A VAT rate change between quote and demand makes an identical demand "above quote" under
  `excluded` - the vendor is asked for a reason, nothing is refused silently (by design: flag, never refuse).
- `costs.py` instalment claims (`next_instalment`, `focus_claim`, `claim_for_submission`, `_materialise`): nothing is written before
  every refusal; never two claims for one instalment (unique index + lookup); an earlier unsettled instalment blocks the next.
- `outbox.py` (all 928 lines): the state machine, compare-and-set on every transition, claim before the provider call, `unknown` is
  final (never retried, never a fallback), a rate-limit answer does not use a retry, retries end inside the 30-minute span, the e-mail
  cap, the D6 code-channel rule in the fallback, one in flight per account, a row cancelled or superseded while the lock is released is
  skipped (`stale_row`). `messaging.DbOutbox` commits the claim before the provider call (`unlocked`), so a crash leaves `sending`
  -> `unknown` at the next start, never a second send. `messaging` hooks, reminders (`reminder:<assignment>:<n>`,
  `visitmiss:<visit>`), notices (`<purpose>:<link>:<generation>`) and `drain_inbound` (one failing event does not drop the batch, no
  content or number logged) read end to end: fine.
- `rfq.py` `submit_quote` / `withdraw_quote` / `decline` (on behalf), `cancel`, `close`, `set_threshold`, `purge`, `retention`,
  the outbox hooks, `comparison`, `_lowest_earliest` (ranks inside one currency only): manager + costs checks before any write,
  revision checks, no message without the manager's flag, an ordered quote survives the purge with its schedule and demands.
- `rfq_terms.py` `tick` / `_remind` / `_escalate` (at most two reminders, spaced, idempotency key per reminder number, escalated
  once), `reschedule` and `reschedule_arrival` (terms revision compare-and-set, every refusal before the first write, order of dated
  instalments, the installation zone for "today", the notice only with the manager's tick), `instalment_demand` (idempotent),
  `convert` (floor per percent instalment, remainder on the final, always sums to the total).
- `hours.py` (all): the window in the installation zone, exclusive end, a DST gap resolves to the first instant after it, a window
  swallowed by a gap is skipped, codes and tests are never held, every other purpose waits unless a person released it.
- The three `audited_refusal` call sites: the exception object is returned unchanged; the read-mode side transaction is used on the
  read routes.

## 6. Still not covered (honest)

- `inbound.py`: the decision rules (`InboundProcessor`, lines 337-490) were read and are fine (account filter, freshness, dedupe,
  the nonce bound to recipient / account / message, several candidates -> a manager decides, never beyond `in_progress`); its
  normalisation half and `messaging.apply_decision` / `_apply_status` / `_apply_note`, `DbMatchDirectory`, `DbDedupe` were not read.
- `rfq.py` 288-728 (create, edit, add / remove vendor, vendor options), `detail`, `summary`, `meta`, `write_message`,
  `store_out_message`, `award_draft`; `rfq_vendor.py` (the vendor's own quote submission) beyond its VAT lines; `rfq_postpone.py`,
  `rfq_award_notice.py`.
- Public pages: `claim/` was read for the money model, the prefill and the VAT handling only; `portal/` and `rfq/` page internals
  (quote form, payment-plan proposal, uploads, sign-in) were not read. The big internal screens (`tickets-overview.ts`,
  `ticket-detail.ts`, `tickets-board.ts`, `rfq-board.ts`, `rfq-terms.ts`, `vendor-accounts.ts`): only the 2.57 hunks, their callers
  and the cost card's on-behalf / correction dialogs were read; rendering and the other dialogs were not.
- TK3-02 / TK3-03 were confirmed at the service level (the sums and the lists); the manager overview's cards and the alert texts
  that show them were not driven in a browser.
- The helper agents planned for this pass could not be started (the session's agent limit was reached), so the list above is what one
  reviewer could read; it is the natural scope of a next pass.
