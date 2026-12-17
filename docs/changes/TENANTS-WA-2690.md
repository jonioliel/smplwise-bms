# TENANTS-WA-2690 - the residents' WhatsApp on the shared platform number

Row of the Tenant Relations module (design: `docs/changes/CR-TENANTS-2690.md` section 9; security: `docs/security/TENANTS_RESIDENT_GATE.md`
sections 6, 7 and T13). Branch `pilot/TENANTS-WA-2690`, based on `pilot/TENANTS-CORE-2690` (71c9fabc4). No migration.

## State and next step

State (16.12): built. Two changes after the code review of 15.12, now on one branch:
- the logging change (finding M4; on `pilot/TENANTS-WA-2690` at ab91c7c75): a failed send job logs only its use, ref and error type
  (see Logs);
- the review fixes (`pilot/TENANTS-WAFIX-2690`, merged with the logging change): the residents' total claim on the number, the sender
  thread under a waiting broadcast, the other medium findings and the low findings L1, L2, L3, L5 are fixed (section "Review fixes");
  L4 and L6 are documented, L7 is a recommendation for CORE.
Tests: see Tests (red 13 of 13 for the review fixes; the results after the merge and the lead's one-line test change are there).
Next: the neighbour files and the whole backend suite on the runner; then the lead merges `pilot/TENANTS-WAFIX-2690` into
`pilot/TENANTS-WA-2690`, then after TENANTS-CORE-2690. Row GATE builds against `send_code`, row MSG against `send_message` and
`estimate`.

## What it does

Two new WhatsApp uses of the shared platform number (Settings > messaging channel):

- `tenants.messages` - messages to residents (cards, never users);
- `tenants.codes` - one-time pairing codes of the residents' app.

Both are shown while the module is on. Unmapped, `tenants.messages` follows the notifications number, then the tickets number;
`tenants.codes` follows `tenants.messages` first, then the same fallback. The settings screen shows "same as ..." for them through the
existing `inherits_label` field (no screen change for that).

### The interface other rows build on - `services/tenants/wa.py`

- `send_code(db, *, phone_key, code, minutes, lang=None, ref="", on_outcome=None) -> Handle` - the gate (row GATE). The number is
  looked up from a live card at send time by its keyed hash; the caller never handles digits. Answers the same queued handle for every
  key, known or not, capped or not, with no database work on the caller's thread (uniform answers).
- `send_message(db, *, card_id, text, ref="", urgent=False, publishing=False, on_outcome=None) -> Handle` - messages (row MSG).
- `Handle` (`id`, `use`, `ref`, `done()`, `outcome()`, `wait(t)`, `cancel()`), `Outcome` (`handle_id`, `use`, `ref`, `state`,
  `reason`, `account_key`, `at`), `complete(handle, state, reason)`, `alive(handle_id)` (orphan sweep after a restart).
- States: `sent`, `refused`, `not_sent`, `unknown` (may have left: never retried), `undelivered` (a code that could not leave in two
  minutes or over its allowance / per-number caps), `cancelled`. Reasons: a closed vocabulary (`wa.REASONS`) plus the transport's own
  `not_sent` codes.
- Consent and opt-out hooks: `may_receive(conn, card, *, publishing)`, `withdraw_consent(conn, *, card_id, via, actor, marketing)`
  (only ever to `no`), `is_opt_out_word(text)`, `inbound_opt_out(conn, *, phone_key, text)` (an inbound answer can only withdraw),
  `OPT_OUT_LINE`, `code_text(code, minutes, lang)`.
- `estimate(conn, count, *, urgent)` - the preview's "how long" from the share and the ledger.
- Test fake: `tests/tenants_wa_fake.py` (`FakeTenantsWa.install(monkeypatch)`; `hold=True` + `settle()` for pending outcomes).
- Every final outcome writes one audit row `tenants.whatsapp.send` and, for a message, the card's activity row `message.whatsapp`
  (content-free: use, state, reason, urgent, the caller's ref). Row MSG must not write a second `message.whatsapp` row.

### Budget, order and allowance

- The residents' ceiling (setting `messages.whatsapp_ceiling_pct`, default 70 %, 20-75; review fix H1): ALL residents' traffic -
  messages, urgent messages and pairing codes together (ledger rows of both uses) - takes at most that part of the number's hourly
  and daily budget. It is checked inside the shared ledger's atomic reservation, so tickets and alerts always keep the rest of the
  number, also with several senders in parallel. The upper bound 75 keeps a ticket message (it starts below 80 % of the number in
  the shared class budget) out of reach of residents' traffic alone; alerts keep at least 25 %.
- The share (setting `messages.whatsapp_share_pct`, default 50 %) is enforced inside the same reservation
  (`messaging_accounts.PacingGate.reserve(..., limits=...)`, see `wa.budget_limits`): at most that part of the number's hourly and
  daily budget is non-urgent `tenants.messages`. A share set above the ceiling acts as the ceiling. Urgent messages ignore the share,
  never the ceiling (owner decision, by the recommendation); by their use key they also count in the share's rows of the window, so
  an urgent broadcast uses up the non-urgent share of that hour and day (review L6, intended).
- Every percentage is rounded down. A share or ceiling of 0 slots (a very small per-hour or per-day setting of the number) ends a
  message at once `not_sent / share` and a code `undelivered / allowance` - it never opens (review L5).
- The shared class budget (`wa_pacing`): messages ask as `reminder` (urgent as `ticket`), codes as `code`, so alerts and tickets
  keep their headroom; a platform slow-down backs the number off for every sender.
- A pairing code runs before queued messages (inside the ceiling); a message never takes a slot while a code waits. A code that could
  not leave within two minutes ends `undelivered` and is never sent late (checked again after the reservation, just before the send).
- Codes have their own allowance: per number 1 a minute, 3 an hour, 6 a day (immediately `undelivered`, not held), and per
  installation `pairing.code_allowance_hour` (default 20, 5-100) and `pairing.code_allowance_day` (default 120, 10-1000; review fix
  H1) across all numbers. Both defaults are 20 % of the number's default budget (100 an hour, 600 a day).
- A platform answer that slows the number or one recipient down starts the shared backoff; the module honours it: the pair's and the
  number's backoff are read before the reservation, and the next try of that message or code is never before the backoff ends
  (review fix M2).

### The sender thread

- `send_code` / `send_message` put the job straight into the worker's heaps under its lock (no database work, no bounded hand-over
  queue to fill; review fix M1). Messages are bounded at `HEAP_MAX` (5000) queued in the process - one more is final at once,
  `not_sent / queue_full`, meaning "nothing was queued, hand it over again later" (row MSG). Pairing codes have a bound of their own
  (`CODE_HEAP_MAX`, 1000), so a broadcast never takes the room of a code.
- Three heaps by priority (codes, urgent messages, other messages), each by (due, sequence): the highest priority among the due jobs
  is taken without a scan.
- A wait of the NUMBER (its gap, an hourly or daily cap, the share, the ceiling, the class budget, a backoff, the account down, a
  waiting code) parks that kind of message (urgent or not) until then: one job looks again at that time with the database, every other
  job of that kind waits without any database work (review fix H2). A wait of one recipient (its per-hour cap, its pair backoff) is
  that job's own. After a send the kind is parked for the number's gap.
- A passing database error before the send (a lock timeout) is looked at again a minute later (a code: within its deadline), at most
  three times, then `not_sent / interrupted` (review fix L3). A job whose send has started is never tried again.
- `cancel()` answers True only when the send has not started (it then never leaves); after that it answers False and the outcome tells
  (review fix L1).
- A new database replaces the worker: the old thread is told to stop at once, starts no further job, and is joined and cleared on a
  thread of its own (its queued jobs end `not_sent / stopped`), never on the caller's thread (review fix L2).
- The class budget fails open when it cannot be read (review L4, unchanged): the ledger reservation still holds the number's caps,
  the share and the ceiling.

### Consent

A message goes only to a live card with `wa_consent = yes` (a changed number clears it - CORE), read again just before the send, so an
opt-out takes effect before the next send. A publishing message on a commercial or mixed site also needs the marketing consent and
gets the opt-out line in the card's language. A pairing code needs no stored consent (the person asked for it on their own phone), but
it never goes to a number that opted out: `wa_consent = no` on any live card of that number ends it `not_sent / no_consent` (owner
decision, by the recommendation; review fix M3). The asker's answer at the gate is the same as for any number; the gate's own outcome
marks the attempt undelivered.

### The handlers' allow-list

The allow-list (`wa_policy`) is not consulted for these two uses only: the module sends through
`WhatsAppChannel(..., recipient_policy=False)`; every other sender keeps the global guard exactly as before. The policy card lists
the uses the list does not apply to (`exempt_uses`, shown only while the module is on).

### Logs

No log line carries a number, a code or a message text. A send job that fails with an error logs one line at error level with the
use, the caller's ref and the error's type name only - never the error's text (a provider's text can repeat the request) and no
traceback (`_Worker._try_job` keeps only the type; `_job_failed` runs after the except block, so a later failure cannot chain the
first error into another traceback). The outcome is unchanged: `unknown / unknown_outcome` while sending, else
`not_sent / interrupted`.

## Files

- new: `smplwise/services/tenants/wa.py`, `tests/test_tenants_wa_2690.py`, `tests/tenants_wa_fake.py`
- `smplwise/services/messaging_accounts.py`: `UseSpec.fallbacks` and `UseSpec.allow_list`; `resolve_key` follows the fallbacks;
  `UseLimit`, `share_limits`, `PacingGate.reserve(limits=...)`; ledgers' `times(use_keys=...)`.
- `smplwise/services/messaging_runtime.py`: `DbSendLedger.times(use_keys=...)`; the view resolves and labels fallbacks;
  `exempt_uses(conn)`.
- `smplwise/services/tickets/channel_whatsapp.py`: `WhatsAppChannel(recipient_policy=True)` flag.
- `smplwise/routers/messaging_accounts.py`: the policy view carries `exempt_uses`.
- `smplwise/startup_steps.py`: one import line in `messaging_uses` (the uses register at startup).
- `smplwise/services/tenants/settings_doc.py` (CORE file): three SCHEMA lines, `pairing.code_allowance_hour`,
  `pairing.code_allowance_day` and `messages.whatsapp_ceiling_pct` (review fixes).
- review fixes: `tests/test_tenants_wa_budget_2690.py` (new); `smplwise/services/messaging_accounts.py`: `share_limits(..., prefix=)`
  (defaulted; existing callers unchanged).
- `tests/messaging_registry_isolation.py` (shared test helper): the residents' module listed with the lazily joined ones.
- frontend: `api/messaging-policy.ts` (optional `exempt_uses`), `screens/messaging-policy-card.ts` (one muted line),
  `i18n/messaging-policy.ts` + `i18n/lang/{en,ar,ru}/i18n/messaging-policy.ts` (`exemptUses`).

## Review fixes (15.12)

The review of this row (verdict: not ready before H1 and H2) found the residents' total claim on the shared number unbounded (codes
and urgent messages outside the share, no daily code limit) and the sender thread re-running every waiting job on every gap. Fixed on
`pilot/TENANTS-WAFIX-2690`, each with a failing test first (`tests/test_tenants_wa_budget_2690.py`, commit d1438ef66, then the fix):

| Finding | Fix | Red at d1438ef66 (runner) |
|---|---|---|
| H1 total claim | residents' ceiling `messages.whatsapp_ceiling_pct` (70 %, 20-75) over both uses inside the atomic reservation; daily code allowance `pairing.code_allowance_day` (120, 10-1000); urgent inside the ceiling; the estimate follows it | six busy hours on a budget of 20 an hour / 120 a day: residents took 120 of 120 a day and 20 of 20 an hour (codes and messages; and again with urgent messages), the ticket reservation was refused; 16 of 16 codes left with a daily allowance of 10; the estimate of 71 urgent messages said 7 minutes; the new settings did not exist |
| H2 herd | the number's waits park that kind of message; one job looks again, the others wait without database work; three heaps by priority | 40 queued messages, a 1-second gap, 3.4 s: 4 sent, 154 ledger write transactions and 154 card reads |
| M1 intake | jobs go straight into the heaps; codes bounded on their own | 1500 messages with the thread busy: 1001 ended `queue_full`, the code among them |
| M2 pair backoff | the pair's and the number's backoff read before the reservation and used as the earliest retry | the retry was due after 60 s inside a 300 s pair backoff |
| M3 opt-out | no code to a number with `wa_consent = no` on any live card (`not_sent / no_consent`) | the code was sent |
| L1 cancel | `cancel()` answers False once the send started | a cancel during the send answered True, the message was sent |
| L2 replace | the old thread stops at once, is joined and cleared on its own thread | the caller's thread waited 3.0 s; the queued job got no outcome |
| L3 database error | looked at again (3 times) before the send | the message ended at once (`interrupted`) |
| L5 zero slots | ends at once `not_sent / share` | the message waited (26 hours by design) |

13 tests, 13 failed at d1438ef66 (runner, 23.6 s). L4 (the class budget fails open) is kept and documented: the ceiling now sits in
the atomic reservation, so a failed read no longer widens the residents' claim. L6 (urgent counts in the share's rows) is documented
as intended. L7 is a recommendation for CORE (merge notes).

The existing test `test_a_pairing_code_needs_no_stored_consent_and_its_text_has_no_link_or_name` of `tests/test_tenants_wa_2690.py`
sent a code to a card with `wa_consent = "no"` and expected `sent`; after M3 it gets `not_sent / no_consent`. With the owner's
approval (15.12) its second card is now created with `consent="unknown"` (one line; the rest of the test is unchanged). The owner
also accepted the consequence: a number that said no gets no pairing code, so it cannot pair a new phone until the management resets
the card's WhatsApp consent - written in the admin guide page `docs/user-guide/he/87-whatsapp-pacing_HE.md` (new section on the
residents' WhatsApp: ceiling, share, code allowances, the opt-out rule).

## Tests

Review fixes (15.12):

- Red: `tests/test_tenants_wa_budget_2690.py` at d1438ef66 (the tests alone, on the row's code), runner: 13 tests, 13 failed (23.6 s);
  the numbers per finding are in the table of "Review fixes".
- Green, PC through run_heavy.sh, at 6dee9d528: the new file and `tests/test_tenants_wa_2690.py` together, 43 tests, 41 passed,
  2 failed. The new file: 13 of 13 passed. The two failures are both in the existing file:
  - `test_a_pairing_code_needs_no_stored_consent_and_its_text_has_no_link_or_name`: by design after M3 (a code to a card with
    `wa_consent = no`); the owner-approved one-line change of the test followed (see "Review fixes").
  - `test_every_send_has_a_ledger_row_and_a_content_free_audit_and_activity_row`: the ledger order was code, then message (see
    below). 398b41abb tried to keep the old order (a message already being checked goes before a code queued meanwhile); it did not
    cover this case and was reverted in c53d842d2.
- PC through run_heavy.sh, at 814fd2b5c (with the owner-approved line): the same two files, 43 tests, 42 passed, 1 failed - the new
  file 13 of 13, `tests/test_tenants_wa_2690.py` 29 of 30. The failure is
  `test_every_send_has_a_ledger_row_and_a_content_free_audit_and_activity_row` (ledger rows code, then message; the test expects
  message, then code). Cause: the test hands a message and then a code to a sender thread that is only starting. Before the fix the
  thread took one hand-over item at a time, so the message always ran first and the code waited in the hand-over queue; now both jobs
  wait side by side and the code goes first, as CR section 9 asks ("a pairing code runs before queued messages") and as the new
  intake test needs (a code queued behind 750 messages is sent first). The two orders cannot both hold; the test pins the old
  queue's order, not a rule. Lead's decision (16.12, option a): `w.settle()` right after the message is handed over, with a one-line
  comment citing CR section 9 - the message then leaves before the code is handed over, so the test still proves that every send
  has its ledger row, audit row and activity row with no content in them, and the CR rule stays as it is (the test is not weakened:
  it checks the same rows in the same order).
- After merging the logging change (dacb9efe8; 398b41abb reverted in c53d842d2), PC through run_heavy.sh: the same two files, 45 tests,
  44 passed, 1 failed - the new file 13 of 13, `tests/test_tenants_wa_2690.py` 31 of 32 (the logging change's two tests pass). The
  one failure is the same ledger-order test as above.
- After the lead's one-line change of that test (on top of fbe4ca0e9), PC through run_heavy.sh: the same two files, 45 tests,
  45 passed, 0 failed (exit 0) - the new file 13 of 13, `tests/test_tenants_wa_2690.py` 32 of 32.
- ruff (rule set F) on the four changed files of 6dee9d528, runner: all checks passed.
- Queued on the runner at dacb9efe8 (targeted queue, waiting behind a release gate when this note was written): the two WhatsApp files; and the neighbour files `test_messaging_accounts`,
  `test_messaging_accounts_api`, `test_messaging_accounts_runtime`, `test_wa_policy_295`, `test_notify_whatsapp`,
  `test_tickets_msg_whatsapp`, `test_wa_pacing`, `test_wa_pacing_coverage_295`, `test_wka_295_pacing`, `test_tenants_core_2690`,
  `test_singletons_registered`, `test_cal_bill_2580_billing`, `test_routers_table_2440`, `test_delayed_worker_2440`,
  `test_local_reset`. Results: NOT_RUN at the time of writing.

Row build:

Red first: the 25 behaviour tests of `tests/test_tenants_wa_2690.py` were run against the interface-stage commit (cede2ccaf, where the
queue sent nothing): 25 failed, the 5 interface tests passed. Then the build.

All on the PC, through run_heavy.sh, one file group at a time:

- `tests/test_tenants_wa_2690.py` + `test_messaging_accounts.py` + `test_messaging_accounts_api.py` +
  `test_messaging_accounts_runtime.py` + `test_wa_policy_295.py` + `test_singletons_registered.py`: 106 tests, 104 passed, 2 failed -
  the two pinned module lists of the accounts screen saw the new "tenants" module. Fixed in the shared test helper
  `tests/messaging_registry_isolation.py` (the residents' uses join at startup and are active only while that module is on, as the
  insights delivery: listed with the lazily joined modules); both tests then passed (2 passed). The new file: 30 of 30 passed.
- Final run at the pushed head d3952757e, on the PC (the runner went offline before its queued copy of this run started), one file
  per process through run_heavy.sh, 14 files, 454 passed, 0 failed:
  `test_tenants_wa_2690` 30, `test_messaging_accounts` 30, `test_messaging_accounts_api` 21, `test_messaging_accounts_runtime` 10,
  `test_wa_policy_295` 11, `test_notify_whatsapp` 111, `test_tickets_msg_whatsapp` 48, `test_wa_pacing` 53,
  `test_wa_pacing_coverage_295` 39, `test_wka_295_pacing` 42, `test_tenants_core_2690` 29, `test_singletons_registered` 4,
  `test_cal_bill_2580_billing` 16, `test_routers_table_2440` 10 (all passed). The one warning per file is the test client's library
  deprecation notice.
- frontend `tests/unit-messaging-policy.spec.ts`: 8 passed (the four-language key parity covers the new text).
- frontend `tsc --noEmit -p tsconfig.json`: clean (exit 0, no output).
- frontend eslint on the six changed source files: 0 errors, 0 warnings (the spec file is outside the lint scope by the project's
  ignore pattern).
- Logging change (16.12), red first: the two new tests (`test_a_failed_job_logs_only_the_error_type_and_the_ref`,
  `test_a_failed_job_whose_outcome_cannot_be_written_logs_no_provider_text`) run against the previous code: 2 failed - the
  provider's text (the number and the code) and the traceback were in the log. After the change, on the PC through run_heavy.sh, at
  ab91c7c75: `tests/test_tenants_wa_2690.py` 32 passed (30 before + the 2 new). `tests/test_delayed_worker_2440.py` (the base worker,
  not changed on this branch): 12 passed, 1 failed - `test_heap_wait_and_wait_idle` asserts `heap_wait(...) <= 0.3` and got
  0.3000000000029 (floating-point rounding when the monotonic clock has not moved between two reads; the test and
  `delayed_worker.py` are as on the base). ruff on `wa.py` and the test file: all checks passed.

## NOT_RUN

- The whole backend suite: NOT_RUN (not on the PC by rule; the runner was offline on the evening of 15.12, then busy with the
  2.66 release check and WisKey acceptance runs).
- Review fixes: every neighbour file after the merge (queued on the runner, not finished when this note was written).
- The logging change alone: the WhatsApp neighbour files were not run at ab91c7c75 (the 14-file run above is at d3952757e, before it);
  they are part of the queued run after the merge.
- No pixel baselines: the only screen change is one muted line on the messaging-channel policy card, shown only while the residents'
  module is on (off in every baseline scene). Desktop / tablet / phone views of that line: NOT_RUN.
- No live WhatsApp send (fakes only: the fake transport and the interface fake).

## Merge notes

- One-line touches of shared registrations: `startup_steps.py` (`messaging_uses` import), `services/tenants/settings_doc.py` (SCHEMA
  line `pairing.code_allowance_hour`). The settings-defaults test of CORE uses a superset check, so it stays green.
- `tests/messaging_registry_isolation.py`: `LAZY_MODULES` / `LAZY_MODULE_KEYS` gained the residents' module (one entry each), so the
  pinned module lists of the accounts-screen tests stay as they are.
- `UseSpec` gained two defaulted fields (`fallbacks=()`, `allow_list=True`); every existing provider is unchanged.
- `PacingGate.reserve` / `SendLedger.times` gained defaulted keyword arguments; existing callers are unchanged.
- Registry draft lines for the lead (management files not edited): row TENANTS-WA-2690, risk R-TENANTS-WA-2690-1 (residents' traffic
  starving tickets on the shared number - mitigated by the share inside the atomic reservation and the code allowance), acceptance
  AT-TENANTS-WA-2690-1 (`tests/test_tenants_wa_2690.py`).
- Review fixes:
  - `services/tenants/settings_doc.py` (CORE file): two more SCHEMA lines, `pairing.code_allowance_day` and
    `messages.whatsapp_ceiling_pct`. CORE's settings page shows a key by its text `k.<key>` (else the raw key): the texts of
    `pairing.code_allowance_hour`, `pairing.code_allowance_day` and `messages.whatsapp_ceiling_pct` (he + en) belong to CORE's
    catalogue at the merge - suggested: "קודי חיבור בשעה (בכל המערכת)" / "Pairing codes an hour (whole system)", "קודי חיבור ביום
    (בכל המערכת)" / "Pairing codes a day (whole system)", "תקרת כל הוואטסאפ של הדיירים" / "Ceiling of all residents' WhatsApp". A
    share above the ceiling acts as the ceiling; the page may say so beside the two.
  - `tests/test_tenants_wa_2690.py`: after M3 (no code to an opt-out) the test
    `test_a_pairing_code_needs_no_stored_consent_and_its_text_has_no_link_or_name` creates its second card with
    `consent="unknown"` instead of `consent="no"` (one line, owner-approved 15.12); and
    `test_every_send_has_a_ledger_row_and_a_content_free_audit_and_activity_row` waits for the message to leave before it hands
    over the code (one line and its comment; the lead's decision 16.12: the test pinned the old hand-over queue's order, which
    contradicts CR section 9 "a pairing code runs before queued messages"; its purpose - every send is recorded, with no content -
    is unchanged).
  - `docs/user-guide/he/87-whatsapp-pacing_HE.md`: one new section (the residents' WhatsApp). `GUIDE_ALL_HE.html` was not rebuilt:
    `scripts/build_guide.py --check` already reported it stale on this branch before the change (other pages); rebuild it once at
    the release.
  - Row GATE: no change is needed for correctness - a real attempt for an opted-out number gets the WhatsApp outcome
    `not_sent / no_consent`, and the gate's outcome handler already marks it undelivered (the asker's answer stays uniform). Suggested
    for GATE: one attack-suite test with the real interface (not `tests/tenants_wa_fake.py`, which does not model the rule): a number
    whose card has `wa_consent = no` gets the uniform answer, no WhatsApp call, the attempt ends undelivered.
  - Row MSG: `queue_full` is final and means nothing was queued (at most 5000 messages queued in the process); hand it over again
    later. Urgent messages are inside the residents' ceiling.
  - L7 (settings warnings, CORE / release note): with the module on and its uses unmapped, the messaging-channel settings show an
    amber "shared" note naming the residents' module on the notifications / tickets number. It is expected by the "same number"
    decision; the release note should say so, so it is not read as a fault.
  - Acceptance line draft: AT-TENANTS-WA-2690-2 (`tests/test_tenants_wa_budget_2690.py`: residents' ceiling, daily code allowance,
    parked waits, intake bounds, pair backoff, no code to an opt-out).
