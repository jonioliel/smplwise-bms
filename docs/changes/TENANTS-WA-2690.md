# TENANTS-WA-2690 - the residents' WhatsApp on the shared platform number

Row of the Tenant Relations module (design: `docs/changes/CR-TENANTS-2690.md` section 9; security: `docs/security/TENANTS_RESIDENT_GATE.md`
sections 6, 7 and T13). Branch `pilot/TENANTS-WA-2690`, based on `pilot/TENANTS-CORE-2690` (71c9fabc4). No migration.

## State and next step

State: built; the new tests and the neighbour files are green on the PC (see Tests). Last change (16.12): a failed send job logs only
its use, ref and error type (see Logs); its tests pass. The code review of 15.12 asked for further changes to the residents' budget and
the sender queue; another branch carries them, not this one. Waiting for the runner: the whole backend suite on this branch, and a
targeted run of the logging change, queued behind the 2.66 release check. Next: those runs, then the lead merges after
TENANTS-CORE-2690. Row GATE builds against `send_code`, row MSG against `send_message` and `estimate`.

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

- The share (setting `messages.whatsapp_share_pct`, default 50 %) is enforced inside the shared ledger's atomic reservation
  (`messaging_accounts.PacingGate.reserve(..., limits=share_limits(...))`): at most that part of the number's hourly and daily budget
  is `tenants.messages`, also with several senders in parallel. Tickets and notifications are never queued behind it: the rest of
  the number's budget stays theirs. Urgent messages ignore the share, never the number's own caps.
- The shared class budget (`wa_pacing`): messages ask as `reminder` (urgent as `ticket`), codes as `code`, so alerts and tickets
  keep their headroom; a platform slow-down backs the number off for every sender.
- A pairing code runs before queued messages; a message never takes a slot while a code waits. A code that could not leave within
  two minutes ends `undelivered` and is never sent late (checked again after the reservation, just before the send).
- Codes have their own allowance: per number 1 a minute, 3 an hour, 6 a day (immediately `undelivered`, not held), and per
  installation `pairing.code_allowance_hour` (new setting, default 20, 5-100) across all numbers.

### Consent

A message goes only to a live card with `wa_consent = yes` (a changed number clears it - CORE), read again just before the send, so an
opt-out takes effect before the next send. A publishing message on a commercial or mixed site also needs the marketing consent and
gets the opt-out line in the card's language. A pairing code needs no stored consent (the person asked for it on their own phone).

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
- `smplwise/services/tenants/settings_doc.py` (CORE file): one line, `pairing.code_allowance_hour`.
- `tests/messaging_registry_isolation.py` (shared test helper): the residents' module listed with the lazily joined ones.
- frontend: `api/messaging-policy.ts` (optional `exempt_uses`), `screens/messaging-policy-card.ts` (one muted line),
  `i18n/messaging-policy.ts` + `i18n/lang/{en,ar,ru}/i18n/messaging-policy.ts` (`exemptUses`).

## Tests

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
  2.66 release check).
- The WhatsApp neighbour files after the logging change: NOT_RUN (queued on the runner; the 14-file run above is at d3952757e,
  before it).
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
