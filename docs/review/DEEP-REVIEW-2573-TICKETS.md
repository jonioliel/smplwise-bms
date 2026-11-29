# Deep review 2.57.3 (fifth pass) - area TICKETS (id prefix `TK5`)

Reviewed head: `4a0548a07` (`origin/release/2570-train`; it contains the merge `cc68433a4` of `pilot/FIX-TK4-2572` at `5185e531d`).
Read-only detached worktree, then this branch for this one file.
Brief: `private/handoff-package/scripts-2026-11-27/review4_brief_2571.md` with the fifth-pass overrides. Two jobs:
(1) the "still not covered" list of `DEEP-REVIEW-2572-TICKETS.md` section 6; (2) `pilot/FIX-TK4-2572` end to end (its diff against its
base `ddefc0543`), money paths first. Findings of the four earlier passes (TK-01..03, TK2-01..04, TK3-01..05, TK4-01..07) are not repeated.

Method: reading only. Two confirmation tests were queued on the runner and withdrawn unstarted (section 4).

## 1. Summary

| id | severity | status | title | file:line (head `4a0548a07`) |
|---|---|---|---|---|
| TK5-01 | medium (money) | CONFIRMED (code) - FIX-TK4-2572 regression | "The company's VAT default wins" silently switches OFF "prices include VAT" for every technician on whose own row it was set - the only place where it worked until now | `services/tickets/costs.py:140`; column `migrations/0083_ticket_costs.sql:24`; switch `frontend/src/tickets/contacts-directory.ts:687` |
| TK5-02 | medium (money control) | CONFIRMED (code) - FIX-TK4-2572 incomplete | An award whose work order was cancelled or handed to another vendor leaves the budget (the fix) but stays on the payments board: its instalments are listed as owed, turn overdue and raise the alert again and again, with no honest way to clear them; an ordinary approved quote of a replaced vendor still stays committed | `services/tickets/dashboard_pay.py:48-86, 137`; `rfq_terms.py:806-811, 879-897, 1199-1227`; `store_dash_extra.py:19-30`; `store_budgets.py:117-122` vs `:133-140` |
| TK5-03 | medium | CONFIRMED (code) | A vendor whose personal RFQ link was revoked - by the manager, or automatically when his phone / e-mail is corrected in the directory - can never be given a new one: he is cut off from the open request and no screen says so | `services/tickets/rfq.py:750, 819, 835-844, 403-404`; `rfq_links.py:110-116, 208-216`; `contacts.py:661`; `frontend/src/tickets/rfq-board.ts:638` |
| TK5-04 | low (money control) | CONFIRMED (code) - FIX-TK4-2572 incomplete | The overview never reads `claims.late`: a late approved instalment is one chip on a row of the third list - no red badge, no page alert, not in the "overdue" number, and it can sit behind "show all" or beyond the 50 rows | `frontend/src/screens/tickets-overview.ts:684-690, 1098-1113, 1203`; `dashboard_pay.py:154`; `store_dash_extra.py:70-74` |
| TK5-05 | low | CONFIRMED (code) | "Edit" of a request re-sends its unchanged dates: after an award every save is refused (409 `rfq_field_locked`) although the menu still offers Edit; before it, a work window that already began refuses a deadline extension | `frontend/src/tickets/rfq-board.ts:207-219, 290`; `services/tickets/rfq.py:528, 538-541, 1725`; `fields.py:41-51` |
| TK5-06 | low | CONFIRMED (code) | Overview: a department opened through the address (the comparison card's links, back / forward) keeps the previous view's payments - for ever when the new read fails | `frontend/src/screens/tickets-overview.ts:470-483` vs `:755-766`; `:672`; `:1148, 1161` |
| TK5-07 | low | CONFIRMED (code) | Vendor upload card: after a question whose files only partly went through, the text is cleared and ALL files stay - the next send stores a second question and uploads the stored files again; files over the limit are dropped without a word | `frontend/src/public-ticket/rfq/rfq-upload.ts:147-171` |
| TK5-08 | low | CONFIRMED (code) | The manager's per-vendor channel choice holds for the invitation only: the reminder (which carries the personal link), the message notice and the cancel notice go by the contact's own default | `services/tickets/rfq.py:759-765` vs `:822, 1245, 1337`; `rfq_award_notice.py:78`; `rfq_questions.py:223`; `rfq_terms.py:793` |
| TK5-09 | low | CONFIRMED (code) | Vendor RFQ page: the attached-files card is rebuilt on every paint - every thumbnail is downloaded again and its `blob:` address is never released | `frontend/src/public-ticket/rfq/rfq-page.ts:502`; `rfq-files.ts:101-116` |
| TK5-10 | low | CONFIRMED (code) | RFQ board: a write still in flight when another request is opened puts the OLD request back on screen (the TK2-03 class; the board's `run` has no guard) | `frontend/src/tickets/rfq-board.ts:99-105, 139-155, 181-194, 430-444, 509-517` |
| TK5-11 | low | CONFIRMED (code) | Vendor portal sign-in: "has an open invitation" looks at the first 5 invitations by deadline BEFORE the link / deadline filters - a vendor whose first five are not open gets no code | `services/tickets/portal_more.py:99-131` |

Counts: critical 0, high 0, medium 3, low 8.

## 2. Findings

### TK5-01 (medium, money; CONFIRMED by reading) FIX-TK4-2572: the fix of TK4-01 inverts the bug for existing data

`costs.vat_profile` now answers `(vendor or contact).get("vat_default") or "excluded"` (`costs.py:140`): for a contact that works for a
company the COMPANY's value is read and the contact's own is never read. But the company row has the same column
(`vat_default TEXT NOT NULL DEFAULT 'excluded'`, `0083_ticket_costs.sql:24`) - an untouched company is `'excluded'`, exactly as an
untouched person was. "Not set" is still indistinguishable from "prices before VAT"; the fix only moved the blind spot from the person to
the company.

Until this fix the person's own row was the ONLY place where "prices include VAT" had any effect for a technician (TK4-01: the company
half was dead code). So every installation that uses the setting today has it on the person rows. The directory still offers the
switch on a person who works for a company (`contacts-directory.ts:687`; the change note lists this as an open look question).

Scenario (upgrade to 2.57): technician D of "Y electricians" has "prices include VAT" on his own row since last year; the company row
was never touched. Before the upgrade his quote / demand form opens with "prices include VAT" and 1,000 is stored as 1,000. After it
the form opens with "prices before VAT" (`quotes.py:628-644`, `rfq_vendor.py:171-183`, `costs.py:1084-1113`); he types 1,000 as
always; the server stores subtotal 1,000, VAT 180, total 1,180 (`quotes._vat_mode`, `quotes.py:271-274`; `costs.draft`, `costs.py:484`).
Nothing told the manager that the setting he made stopped working; in the directory the person's switch still shows "include".
The same 18 % as TK4-01, on the installations that had configured it correctly. An attentive vendor can flip the switch on the page -
hence medium.

Also noted: the change note says "owner decision a", but what was built is the review's option (b) (company first, no migration);
option (a) of `DEEP-REVIEW-2572-TICKETS.md` was the nullable column with three states. Only (a) can tell "not set" from "before VAT".

Fix (no migration, keeps both the old data and TK4-01): `'included'` is the only value that can be an explicit choice, so
`included` when the person's row OR the company's row says so, else `excluded`. Or the real fix: option (a). In either case a test
"person `included`, company untouched -> `included`" beside the two tests of the row (the row's tests cover only the company side).

### TK5-02 (medium, money control; CONFIRMED by reading) FIX-TK4-2572: an award that "went away" leaves the budget only

The fix of TK4-06 teaches ONE reader that nothing more is owed on an award whose work order's ticket was cancelled, or whose own
assignment ended `reassigned` / `cancelled` / `returned` with a later assignment (`store_budgets.py:133-140`). Every other reader of the
same award still treats it as fully payable:

- `dashboard_pay.instalments` (`:48-86`) reads `store_dash_extra.payable_terms` (`:19-30`: award `approved`, request `awarded` /
  `ordered` / `closed`) and lists every unpaid instalment with a day - "upcoming", then "overdue" - on the board whose rule is "a row
  is listed only to a caller who may ACT on it" (pay it);
- `rfq_terms._overdue` / `overdue_sync` (`:879-897, 1199-1227`) raise `rfq.instalment_overdue`, again every
  `rfq.instalment_reminder_hours`; `dashboard_alerts.payments_tick` raises "payment due tomorrow";
- `_due_day` (`:806-811`) takes the completion day from the ORDER TICKET's `done_at` (`_completed`, `:870`): when the replacing
  vendor finishes the job, the replaced vendor's "on completion" / "N days after completion" instalments become due.

Scenario: award of 10,000 to vendor A, advance 3,000 on 1 December, 7,000 on completion. A returns the job on 25 November; the
manager hands the work order to vendor B. Budget (after the fix): A's award commits nothing - correct. Payments board: "upcoming:
A, advance 3,000, in 6 days"; on 2 December "overdue" and the alert; when B marks the job done, "A, 7,000, on completion" joins.
The same for a cancelled work order with a dated advance. There is no honest way to clear the rows: an approved award cannot be
withdrawn (`decline_award` is for a pending second approval only), a request with an award cannot be cancelled (`rfq.py:1232-1236`)
and closing it does not help (`closed` is in `PAYMENT_RFQ`). What remains is marking a demand "paid" for money that was not paid, or
moving the date. A payer who works from the board is shown 10,000 as owed to a vendor who was replaced.

Two smaller parts of the same gap:

- `store_budgets.sum_committed`, first half (`:117-122`): an ORDINARY approved ticket quote of a vendor whose assignment ended
  `reassigned` (nothing changes its state on a reassignment - `external.py:402`, `service.py:380`) stays committed for its whole budget
  period beside the new vendor's quote and demand. The fix added `gone` to the awards half only - TK4-06 itself, for the common
  (non-RFQ) case.
- `dashboard_pay.payments` (`:98-100, 137`): the due day of a demand row is looked up by the TICKET only (`first_due[ticket]` for a
  demand without an instalment). After a reassignment, B's ordinary approved demand on the same ticket gets the due day (and `late`) of
  A's instalment "in payment".

Fix: one helper "is this award still payable" (the fix's `gone` rule, in Python or as a shared SQL fragment) used by `payable_terms`,
`terms_payable` / `overdue_sync` (resolve the signal), `rfq_terms.present` (show "the order went to another vendor"), and by the quote
half of `sum_committed`; key `due_of` / `first_due` by the claim's assignment (`payable_terms` can return `oq.assignment_id`).
Decision for the owner: whether such an award should instead be explicitly "released" by a manager act (timeline row, audit).

### TK5-03 (medium; CONFIRMED by reading) A revoked RFQ link can never be replaced

`rfq_links.revoke` runs in four cases: the manager's "revoke link" (`rfq.revoke_link`, `rfq.py:835-844`), the removal of a vendor,
key rotation, and - automatically - every change of a contact's phone or e-mail in the directory
(`contacts.py:661` -> `rfq_links.revoke_contact_links`, `rfq_links.py:208-216`). After it:

- `send` invites only vendors in state `draft` (`rfq.py:750`); a vendor already `sent` / `opened` / `quoted` is skipped;
- `remind` counts a vendor without a live link under "manual" and sends nothing (`rfq.py:819`); the dialog answers "reminder sent";
- there is no route that mints a new link or a new generation for an invited vendor (`rfq_links.mint` has one caller, `send`;
  `ticket_rfq_links` holds one row per vendor - `store_rfq.link_of_vendor`);
- removing and adding the vendor again is refused: `add_vendor` answers 409 `vendor_duplicate` for the same contact whatever the old
  row's state (`rfq.py:403-404`, `store_rfq.vendor_by_contact` has no state filter) - although the board's picker offers a removed
  contact again (`rfq-board.ts:638` filters `state !== 'removed'`).

Scenario: a request is `collecting`, five vendors invited. The directory editor fixes one digit in vendor C's mobile number (the
reason C never got the WhatsApp). At that moment C's RFQ link dies; the only trace is a `link_revoked` row in the request's timeline.
The manager presses "remind": "1 by hand". Nothing on any screen offers "send C a new link". C can only be reached by phone and his
quote typed "on his behalf". For a service request the same event marks the ticket "waiting for the manager · contact changed" and
the drawer offers "send a new link" (`contacts.py:696-698`); the RFQ flow has neither. The wrong-number case - the very reason to
edit the number - is the case that locks the vendor out.

Fix: a manager act "new link" for an invited vendor of an open request: a new generation on the existing link row (the handler-link
mechanism: `generation + 1`, new token hash, `revoked_at` cleared, expiry by the mint rule) + `rfq_invite` through the outbox with
`rfqinv:<vendor>:<generation>`; let `remind` say "no live link" instead of "by hand"; let `add_vendor` revive a `removed` row (or stop
offering it). After a `contact_changed` revocation show it on the board (the vendor row already has the link block).

### TK5-04 (low, money control; CONFIRMED by reading) FIX-TK4-2572: the overview does not use the new "late" count

The server now sends `claims.late` and `due_date` / `late` per demand row (`dashboard_pay.py:137-154`); the screen's type got the
fields (`api/tickets-dashboard.ts`). The screen reads only the row's `due_date` for a chip (`tickets-overview.ts:1098-1105`):

- the card's badge and the page-dot alert are red only for `overdue.count` (`:1203`) - an instalment "in payment" past its day does
  not colour them;
- the "overdue" card and the KPI count `payments.overdue.items` only (`:684-690`);
- the demand rows are ordered by approval time, oldest first (`store_dash_extra.py:70-74`), five are shown before "show all" and 50 at
  most: the late one can be anywhere, or not in the answer at all.

The overdue signal (`rfq.instalment_overdue`, on by default) does fire again after the fix; "due tomorrow" is off by default
(`notify_sources.py:93-94`). The card is the screen the payer works from, and there the fix restored one small chip: TK4-02's scenario
(approved on 21 November, due 1 December, forgotten) now ends with a "late by n days" chip on a row of the third list, under a card
without a red mark and outside the "overdue" number.

Fix: `pyBad = overdue.count || claims.late`; late demand rows first (server: sort `late` first, then `due_date`); count them in the
overdue KPI / card (or show "of which late: n" in the group title).

### TK5-05 (low; CONFIRMED by reading) "Edit" re-sends unchanged dates and is refused

`saveEdit` (`rfq-board.ts:207-219`) always sends `due_at` (when the request has one), `work_from` and `work_to`, changed or not. The
route passes exactly the fields that were sent (`routers/tickets_rfq.py:206`, `exclude_unset`), and `rfq.edit` refuses any field that
is not editable in the state BEFORE comparing values (`rfq.py:538-541`).

- `awarded` / `ordered`: only `internal_owner_user_id` is editable (`EDITABLE_AFTER_AWARD`, `:528`), which the dialog does not even
  have. `can.edit` stays true (`:1725`, "manager and not ended"), the menu offers "Edit" (`rfq-board.ts:290`), the dialog shows the
  four date fields, and every save answers 409 `rfq_field_locked`. The demo store locks only the draft fields
  (`api/tickets-rfq-mock.ts:535`), so the demo and the node specs do not show it.
- `sent` / `collecting` / `due_passed`: the unchanged `work_from` is validated again as a new value; a window that began more than a
  day ago is 422 `range` (`fields.instant`, `fields.py:41-51`). The manager who only extends the deadline of a request whose wanted
  window has started gets "check the dates" on a field he did not touch.

Fix: send only the fields that differ from the request (`isoToLocal` round trip compared with the form), and hide "Edit" when nothing
in the dialog is editable (keep `can.edit` for the link / code actions that read it).

### TK5-06 (low; CONFIRMED by reading) Overview: the address-driven department change keeps the old payments

`setDept` (the header chips) clears `payments`, `paymentsFailed` and `expanded` (`tickets-overview.ts:755-766`). The other way to
change the department - the route - does not (`willUpdate`, `:470-483`): it clears only `reason`, `allOverdue` and the summary. The
route is the path of the comparison card's rows (`go(id)`, `:1148, 1161` - plain links to `#/tickets/overview?dept=...`) and of
back / forward. Until the new payments answer arrives the card shows all departments' instalments and demands (amounts, vendors)
under the department's heading, and the "overdue" card and number count them (`allOverdueRows`, `:684-690`). If that read fails with
anything but 403, `else if (!this.payments)` (`:672`) keeps the old answer silently - it stays until the next successful ten-minute
read. No right is crossed (the viewer came from the all-departments view); the numbers are simply not this department's.
Fix: clear the same fields in `willUpdate` (one `resetView()` used by both), or show the card only when
`payments.department_id === (dept || null)` (the answer carries it).

### TK5-07 (low; CONFIRMED by reading) Vendor upload: a half-sent question with files

`askWithFiles` (`rfq-upload.ts:153-171`): the question is stored first, then the files one by one; `send` stops at the first refusal.
On a failure the code does `qText = ''` and keeps `qFiles` whole - the comment says "only the files that failed are kept", the code
keeps all of them, including those already stored. The send button needs a text, so the vendor must write a second question; that
stores a new question and uploads the already-stored files again (they count against his file limit), then meets the same refused
file again. Scenario: a question with three photos, the second is over the size the server measures by content: the manager gets
question 1 with photo 1, then question 2 with photo 1 again, and the vendor never learns which file is the problem.
Also `toQuote` / `pick`: files beyond the room left (`slice(0, room)`, `:149, 165`) are dropped with no message; with no room left a
pick does nothing at all.
Fix: let `send` return the index it stopped at and keep `qFiles.slice(index)`; keep the message id so the remaining files go to the
SAME question without a new text; say `full` when the picker cut the selection.

### TK5-08 (low; CONFIRMED by reading) The channel the manager chose is used once

`send` honours the vendor's `channel_choice` (`rfq.py:759-765`: `whatsapp` / `email` override the contact's preference, under the
channel rules, and a code-protected link is checked for a code channel on THAT channel). Every later message plans with the contact's
own preference only: the reminder (`:822`), the message notice (`:1337`), the cancel notice (`:1245`), the award notice
(`rfq_award_notice.py:78`), the answer to a question (`rfq_questions.py:223`), the arrival reminder (`rfq_terms.py:793`). The reminder
carries the personal link.
Scenario: the directory's WhatsApp number of vendor E is the office line; the manager picks "e-mail" for E in this request. The
invitation goes by e-mail; the reminder two days later - with E's personal link - goes to the office WhatsApp. The contract text says
the choice is "for the invitation", so this is as written; it is reported because the manager's reason for the choice does not end
with the invitation, and `remind` also skips the code-channel check `send` makes.
Fix: one `_plan_for(conn, v, contact)` that applies `channel_choice` (and the stored `v["channel"]` as the fallback), used by all six.

### TK5-09 (low; CONFIRMED by reading) RFQ page: thumbnails downloaded on every paint

`RfqPage.render` rebuilds the whole body (`host.root.replaceChildren`), and `filesCard(...)` is called inside it (`rfq-page.ts:502`).
The card fetches every thumbnail when it is built (`rfq-files.ts:113-116`) and never releases the `blob:` address it creates. The page
paints on every add / remove / kind change of a line, on every upload step and - since FIX-TK4-2572 - on every currency change
(`rfq-page.ts:652`). A request with ten pictures costs ten requests and ten leaked blobs per paint, on the vendor's phone; twelve
paints in a minute reach the thumbnail window of the link (120 per minute, `ratelimit.py:434`) and the pictures stay icons.
Fix: build the card once per answer (keep the element while `v.rfq.attachments` is the same list) or cache the thumbnail blobs by
file id; revoke the addresses when the card is replaced. Small note on the fix row: the full paint on a currency change also drops
the keyboard focus from the currency selector (before the fix only the figures were repainted).

### TK5-10 (low; CONFIRMED by reading) RFQ board: a late answer of the previous request

`TicketsRfqBoard.run` (`rfq-board.ts:139-155`) writes the answer of any action into `this.d` and closes the open dialog; `load` has a
sequence guard, `run` has none, and `willUpdate` (`:99-105`) reuses the element for the next `rfqId`. The slow writes are real: adding
several vendors (one request each, `:181-194`), several file uploads (`:509-517`), the code switch (`:430-444`). When the manager opens
another request meanwhile, the answer of request A replaces request B on B's address, and B's dialog is closed. Later actions go to
what is shown (A), so nothing is written to the wrong request - the screen and the address disagree until a reload. The ticket drawer
got this guard in FIX-TK3-2571 (`stillOn`); the RFQ board did not.
Fix: capture `this.rfqId` before the await and drop the answer (and the dialog close) when it changed - `stillOn` from `late-answer.ts`.

### TK5-11 (low; CONFIRMED by reading) Portal sign-in: the first five invitations decide

`_open_invitations` (`portal_more.py:99-126`) takes `LIMIT ?` rows in SQL (request `sent` / `collecting`, vendor not `draft` /
`removed`, by deadline) and only then drops the ones whose link is not live, whose deadline passed or whose page is not open.
`has_rfqs` asks with `limit=5` (`:129-131`); the list itself with 100. A vendor with no service request in the window whose five
earliest invitations are not open for him - reached by hand (no link), a revoked link (TK5-03), a deadline that passed inside the
janitor's ten minutes - and whose sixth is open gets "nothing to show": no code is sent and he cannot sign in although the portal has
an invitation for him. Fix: filter in the loop until one passes (iterate without a limit, stop at the first hit), or join the live
link in the SQL.

## 3. FIX-TK4-2572 (`5185e531d`, merged as `cc68433a4`), finding by finding

| finding | verdict |
|---|---|
| TK4-01 company VAT default | **works for the reported case** (company `included`, person untouched), one helper for the four readers. **Regression TK5-01** for the mirrored data (person `included`, company untouched). Built as the review's option (b), not (a). The directory still offers the dead switch on a person of a company (the row's own open question). |
| TK4-02 approved, unpaid instalment | **fix verified** on the server: `_overdue` counts it again, the board lists it once with `due_date` / `late`, "due tomorrow" is raised for it, one batched read. **Incomplete on the overview** (TK5-04). Edge in TK5-02 (the due day by ticket only). |
| TK4-03 rate currency | **fix verified**: the form opens in the server's currency, the rate is offered only there, a typed rate is never touched, a restored draft keeps its own currency. Note: the full repaint on a currency change (TK5-09). |
| TK4-04 `settled` on the request screen | **fix verified**: `settled` on `present` and `ticket_demands`, the wire model, `instalmentOffers` hides create / paid for a settled instalment and "change date" for a paid one. Residual, as the note says: an instalment paid through the vendor's demand shows two chips ("paid · by the vendor demand" and "demand open") while a stale manager demand exists. |
| TK4-05 stored message reported "failed" | **fix verified** for the composer, "forward a note" and the rejected-date notice. Residual: after a failed re-read the composer says "sent" and the conversation does not show the message until the next read (the drawer has no poll). |
| TK4-06 replaced vendor's award | **fix verified** for the award half of the budget (cancelled order; `reassigned` / `cancelled`; `returned` with a later assignment; a returned job with nobody after it stays committed). **Incomplete** (TK5-02): the payments board, the overdue signal and the alerts; the ordinary-quote half of the same function. |
| TK4-07 draft moved to a floor | **fix verified**: the two checks of `create` at the new place, the audited 403 before any write, clearing the floor allowed. `location_id` (an organisation location) carries no place of its own, so nothing to check there. |

Tests of the row: `test_tickets_tk4_2572.py` holds real regression tests for the reported cases. None covers person-`included` /
company-untouched (TK5-01) or what the payments board says about a replaced award (TK5-02). The frontend specs are node-only.

## 4. Tests run and real results

NOT_RUN - everything. One runner job was queued in slot B (`~/work/p2573q_tk5_job.sh`, 29.11 06:26 UTC): an uncommitted test file
with two tests, to run at the fix row's head and at its base `ddefc0543` -
(1) TK5-01: the technician's row `vat_default = 'included'`, his company untouched -> `GET /t/api/claim` `form.vat.default` and the
stored revision of a 1,000 demand sent without the flag (expected by reading: base `included` / 100000, fix `excluded` / 118000);
(2) TK5-05: `PATCH /tickets/rfqs/{id}` of an awarded request with its own unchanged `due_at` (expected: 409 `rfq_field_locked`,
`can.edit` true).
The job did not start within 45 minutes (slot B busy, 14-27 jobs waiting), so it was withdrawn by the brief's rule at 07:11 UTC: the
waiting process killed, the three files removed, no worktree was created on the runner. Both findings are therefore "confirmed by
reading": TK5-01 is one expression (`costs.py:140`) over a NOT NULL column; TK5-05 is the allowed-fields check (`rfq.py:538-541`)
against the body `saveEdit` builds.

Everything else: NOT_RUN (the brief forbids pytest / node / tsc / Playwright on the PC). Suggested confirmation tests:
- TK5-02: the world of `test_tk4_06` (the order reassigned to a second contact) -> `dashboard_pay.instalments(...)` still returns the
  first vendor's instalments and `rfq_terms._overdue(...)` is not empty after the day.
- TK5-03: a sent request; `PUT` the vendor contact's phone; `POST .../remind` -> `{"queued": 0, "manual": 1}`; `POST .../vendors`
  with the same contact -> 409 `vendor_duplicate`; no route answers with a live link again.
- TK5-11: six invitations of one contact, the five earliest with revoked links -> `portal_more.has_rfqs(...)` is False.

## 5. Checked and fine (the "not covered" list of the fourth pass)

- `vendor_portal.py`, line by line: the same 202 and the same statements for every number, the code row for an unknown number, the
  network binding before the attempt count, single use by a guarded UPDATE, the caps before the key read, the session re-read of the
  number on every request, the per-session item ids, the allow-listed item, no bank or reference data, fail-closed readers. Notes, not
  findings: the item's quote `state` is the raw state (the handler page maps it through `PUBLIC_STATE`); only the newest demand of an
  assignment is shown (with instalment demands: the last one).
- `portal_more.py` + `portal-more.ts`: the invitation-keyed list, nothing but the reference / department / deadline for a
  code-protected link, per-session ids in their own domains, the technician request (name hygiene, the same answer whatever the number,
  the pending and daily caps, the repeated tap), the approver's scope (the intersection of departments, no deactivation outside it),
  the 201 for a repeat. Only TK5-11.
- `rfq-upload.ts`, `rfq-files.ts`: the token in the header only, the fixed multipart filename, the uniform 404 that ends the page,
  documents handed to the save dialog as `application/octet-stream`, text nodes only. TK5-07 and TK5-09.
- `rfq.send` / `remind` / `revoke_link`: every check before the first write, the revision compare, the manager's choice under the
  channel rules, the code-channel check, one invitation per vendor and generation, one reminder per vendor and hour, the audit rows
  without a token. TK5-03 and TK5-08.
- `rfq_orders.py`: the order rule (RFQ manager + department manager + create + view at the place), the idempotent create by request
  key, every refusal before the savepoint, the baseline without a copy, nothing sent by the create, the explicit send once per link
  generation, the re-send only for a sent order of an open ticket, the description lines matched by their label, the ticket id only for
  a viewer who may open it. Two presses with different request keys cannot both pass `order_exists`: a write request takes the one
  write lock at its start (`db.py`, BEGIN IMMEDIATE), so the check and the write are one serial step. Note, as in the fourth pass for the award notice: an order message that later FAILED in the outbox still
  reads "sent" and can be sent again only through a date change (or the ticket's own "send link again").
- `rfq_links.py`: the token never stored, the expiry and cap rules, the awarded vendor's lifetime (never past created + 400 days, back
  to the rule when nothing is scheduled), close / cancel grace, revocation cancels the queued messages. Note: a replaced vendor (TK5-02)
  keeps his awarded link until the work window + 14 days.
- `tickets-overview.ts`: the sequence guards of the three reads, the offline grey state, the stored KPI day roll, the pager. TK5-04 and
  TK5-06. `tickets-board.ts`: the query key, the quiet refresh, the drawer hand-off - nothing found (a quiet refresh that fails keeps
  the last cards, also after a 403).
- `vendor-accounts.ts` + its model: sums per currency only, the selection kept to payable rows after every read, the bulk items with
  their revisions (a moved demand answers `stale`), `already_paid` counted as done, the truncated notice. Nothing found.
- `ticket-detail.ts` (in full): the `stillOn` guards of FIX-TK3-2571 on every action, the cost gate, the owner change, the photo
  loop, the delete dialog (the number must be typed). Nothing new.
- `rfq-board.ts`: the server's `can` flags decide every action, the second approval tick sent as silence when inherited. TK5-05, TK5-10.

## 6. Still not covered (honest)

- `screens/tickets-rfqs.ts` (the list; TK2-02 was its finding) and `tickets/rfq-order.ts`, `rfq-compare.ts`, the three RFQ dialogs
  (`quote`, `question`, `message`) were not re-read in this pass.
- `public_portal.py` beyond the technician and RFQ routes; `public_rfq.py`'s upload route. `rfq_vendor_files.py` was read for TK5-07
  only (the quota and the target checks: no content dedupe, so a repeated file is a second stored file and a second count).
- `costs_report.py` (the server of the vendors account) and `bulk.py`'s mark-paid: the screen was read, the server was not.
- Nothing was driven in a browser.
