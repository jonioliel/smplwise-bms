# TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 - the remaining findings of the review of the number swap and the resident who left

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730`, from `origin/pilot/TENANTS-NUMBER-CHANGE-HISTORY-2730` (`e0f1d433b`, which contains PHONE-SWAP and DEPARTED; all three change `services/tenants/privacy.py`) |
| Row | **TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730** (P2, target 2.73). The source is the security review of 19.12 of the number swap and the resident who left: findings 4, 7, 9 (its second half), 10, 11 and 12; and one addition raised while the 2.73 train was assembled (the demo guard of the privacy notices). |
| Status | **Built and pushed for the 2.73 train.** PC run: 551 tests, 550 passed, 1 failed - an existing test that depended on the second it ran in, now dated deterministically (`b28e2fdda`; 5 of 5 runs green - section Tests). Red first (`a7112dce3`), then the fix (`e300f9998`) and the guides and security model (`5bfd0a2c8`); the train's addition: red `779ed1e48`, fix `bc311a046`. Test numbers: section Tests. |
| Migration | **None.** The watch week's columns (0254) are filled from the activity log in code at the start and the restore; the wait of a card that left is computed from the times that already exist (`removed_at`, the places' `deleted_at`). |
| Next step | 1. The lead merges the branch into the 2.73 train after NUMBER-CHANGE-HISTORY (this branch contains it). 2. The train's gate runs the NOT_RUN items in section Tests. 3. Registry: the lines at the end (`management/*.json` was not edited here). 4. The owner's questions below (built as recommended). |

## What changed

### Finding 4 (medium) - a removal, then a record "for a former resident"

A manager could remove a live card (one manager may) and at once record an erasure for the resident as a former resident: no wait
and no notice, so both of the resident's own protections were gone (a second manager was still needed to carry it out).

* `privacy.former_card` also returns `left_at`: when the card left - its removal, or the deletion of its apartment, floor or
  building, the earliest.
* `privacy.record`: a former resident's card that left **less than the resident's wait ago** (the setting
  `privacy.behalf_erase_wait_days`, 7 days by default) and is **not purged** (`_left_wait_until`) keeps both protections:
  * an erasure waits until the wait counted from when it left ends (`hold_until` = `left_at` + the wait days; the watch week of a
    number change still applies on top, as for any request);
  * the resident is told as for a live card, where there is a way. The page went with the card (a removed card's requests are on no
    page), so the way is a WhatsApp notice to the number still on the card, when the card agreed to WhatsApp, a number is mapped to
    the residents' messages, and no live card of that number said no. The text has the date of the wait and says to contact the
    management (`erase_left`, `erase_now_left`, `copy_left` in `NOTICE_TEXTS`; no "cancel on your page"). The notice and its outcome
    are logged as for a live card (`privacy.notice`), and the request's notice is `whatsapp_queued` → `whatsapp_sent` / `_failed`.
  * a copy does not wait (as for a live card) but is told the same way.
* `wa.send_left` (new, beside `send_previous`): the notice to a card that is not live. Just before the send the queue reads the card
  in any state (`store.card_row`, new) and checks `wa.may_receive_left`: the module is on, the card exists and is not purged, it has
  its number and agreed to WhatsApp, and no live card of that number said no. Nothing else may reach a removed card - `send_message`
  still refuses it (`no_card`). The job is logged by its caller only (no `message.whatsapp` row, as for the previous-number notice).
* A card that left longer ago than the wait is as before (no wait, `notice: none`). With the wait set to 0 no removal counts as recent.

### Finding 7 - a number change before the upgrade opens no watch week

Migration 0254 added the watch week's columns empty, so a number changed shortly before the upgrade (or a card an archive from before
0254 brings back) had no `phone_changed_at` and no week.

* `privacy.fill_watch_from_log(conn)` (and its read-only half `watch_to_fill`): for every card that has a number, is not purged and has
  no watch yet, the newest `card.updated` row of the last 7 days (the database's clock) that wrote the number the card holds now - its
  last two digits, as the log keeps them (`detail.phone.to`) - sets `phone_changed_at` (the row's time) and `phone_changed_by` (its
  actor, as `store.update_card` writes it). A watch already set is never moved; `same_person_*` stay empty; no revision and no activity
  row (the columns say what the log already said). A removed number opens nothing (the row wrote no number), and an archive from
  before the change brings back a number the change did not write: no week.
* The start: new step `startup_steps.fill_tenants_number_watch` right after `ensure_tenants_privacy_schema` - a read when there is
  nothing to fill (the usual start), never blocks the start.
* The restore: `privacy.after_restore` fills them last; the restore's audit row `tenants.restore.after` counts them (`watched`). The
  restore's answer is unchanged (its wire model).

### Finding 9, second half - the notice to the previous number through the HTTP route and the real queue

A test now changes a number through `PATCH /tenants/cards/{id}` with the module's real queue (no fake sender) and checks, from another
connection at the moment the background task hands the notice to the queue, that the new number is already committed; the previous
number gets the notice and its outcome is logged. It passed against the base too (a guard): the application's `CommitBeforeSend`
middleware commits the request's connection when the response starts, before the route's background tasks run, so the sender's own
check never sees the old number and the notice is not withdrawn in silence. Nothing to fix.

### Finding 10 - closing a request that did not change its row

`privacy._settle` updated `WHERE id = ? AND revision = ?` and did not look at the row count, so an erasure whose request had moved
meanwhile was carried out, counted as done, and the request stayed open (the hourly pass would erase again, one `privacy.erase` row an
hour).

* `_settle` raises 409 `tenants_privacy_moved` when the row did not change.
* `fulfil` runs the erasure and the closing of its request in one savepoint (`retention._savepoint`): a refusal commits its audit
  rows (ApiError), so without the savepoint the erasure would have been committed beside the refusal. The same savepoint also keeps a
  photo file that could not be removed (503) from leaving a half erasure. `erase_owed` already had a savepoint per request; it now
  counts such a request as failed and the next pass tries again.

### Finding 11 - an erasure open for more than 30 days

`health_report.tenants_privacy_check` (in the optional checks): while Tenant Relations is on, residents' erasure requests open for more
than 30 days (`privacy.overdue_erasures`, the requests' own `created_at`) are an orange warning on the health screen, Hebrew and English
(`health.tenants_privacy.*`): the count and where they are handled. A count over the installation, never a name or a building; nothing
when there is none, a copy never counts. Typically an erasure that needs another manager on a site with one.

### Finding 12 - the operator guides

`DOCS.md`, `DOCS_HE.md` and `docs/user-guide/he/60-backup_HE.md` (item 9, "what does not come back"): a restore does not bring back a
removed resident card, also one removed by mistake (the restore removes again every card the log says was removed); create a new card.
`GUIDE_ALL_HE.html` was regenerated from its sources (`scripts/build_guide.py`; it was behind its sources before this change too, so
the regeneration also carries other rows' guide text that had not been built in).

### The train's addition (2.73) - the demo guard of the privacy notices

Raised while the 2.73 train was assembled: TENANTS-DEMO-2730 keeps every resident's message and pairing code inside while a demo runs
(`wa._demo(db)`, checked before any sender - the real one or a test's fake - is reached), but `wa.send_previous` (the notice to the
previous number after a number change) had no such check. No demo path calls it today; a future one would have sent a real message.

* `wa.send_previous` and the new `wa.send_left` end at once while a demo runs, like `send_message` and `send_code`: the outcome is
  `not_sent` with the closed reason `channel_unavailable` (`DEMO_REASON`), and the caller records it as usual - the `privacy.notice`
  outcome row, and for a request's notice `whatsapp_failed`.
* This branch does not contain TENANTS-DEMO-2730, so the guard itself (`DEMO_REASON`, `_demo`, and its two checks in `send_code` and
  `send_message`) is taken over **line for line** from that branch, at the same places; the train keeps one copy. A trial merge with
  `origin/pilot/TENANTS-DEMO-2730` (`git merge-tree`) leaves one conflict in `wa.py`, where both branches add after `send_message`: this
  side adds `send_previous`, `send_left`, `may_receive_left` and `_previous_target` after the shared `_demo`, the other side adds
  nothing more - take this branch's side; the result has one `_demo` and one `DEMO_REASON`.

## Wire and routes

No route, no wire model and no frontend file changed. The restore's answer keeps its five counts; only its audit row gains `watched`.
`POST /tenants/privacy/requests` answers a former resident's request with `hold_until` and `notice` as before - now with a wait and a
WhatsApp notice for a card that left within the wait.

## Security model

`docs/security/TENANTS_RESIDENT_GATE.md` section 11: "A former resident" (the card that left within the wait), "Storage" (the watch week
filled from the log) and "Requests close with the card" (the overdue warning and the closing that must change its row).

## Tests

New file `smplwise_vms/backend/tests/test_tenants_privacy_departed_followups_2730.py` (18 tests: 17 for the review's findings, 1 for
the train's addition). Three older tests pinned "no wait" for
a card removed or deleted just now and were updated in the red commit: two now remove the card (or delete its apartment) 8 days ago
and keep their intent, one expects the wait from the deletion. `tests/tenants_wa_fake.py` learns `send_left`. `test_routers_table_2440`
pins the start order with the new step.

All runs on the PC through the heavy-command queue (`run_heavy.sh`), Python 3.12 of the repository's `.venv`; the server was off.

**Red** (the tests of `a7112dce3` plus the demo test of `779ed1e48`, against the code of the base): 21 tests - **17 failed, 4 passed**.
The 4 that passed are guards that hold on the base too: a card removed longer ago than the wait (finding 4, not affected), the
notice to the previous number through the HTTP route and the real queue (finding 9 - see above), and the two updated DEPARTED tests
(they now remove the card 8 days ago and keep their intent). Every other new test failed for its finding (no wait or notice after a
fresh removal, `wa.send_left` / `privacy.fill_watch_from_log` / `health_report.tenants_privacy_check` missing, `_settle` did not
raise, the owed erasure was counted done, the management's erasure was kept, the guides lacked the sentence, the previous-number
notice reached the sending side in a demo); the updated ON-BEHALF test failed on `hold_until` (None against the deletion + 7 days).

**Green** (the worktree at `bc311a046`, one run): the row's file and its neighbours - `test_tenants_privacy_departed_followups_2730`,
`_departed_2730`, `_on_behalf_2710`, `_behalf_harden_2720`, `_phone_swap_2730`, `_phone_swap_review_2730`, `_privacy_2690`,
`test_tenants_number_change_history_2730`, `test_tenants_wa_2690`, `test_tenants_wa_budget_2690`, `test_tenants_gate_2690`,
`test_tenants_core_2690`, `test_tenants_answers_a_2690`, `test_health_report`, `test_health_warn_2620`, `test_health_summary`,
`test_backup`, `test_backup_sensitive`, `test_routers_table_2440`, `test_report_uptime_2650`, `test_onboarding_2530`,
`test_i18n_backend_2490`, `_2490b`, `_2490c`, `test_docs_config_consistency`: **551 tests - 550 passed, 1 failed**. All 18 tests of
the new file passed.

The one failure was an existing test this row did not touch:
`test_tenants_privacy_phone_swap_review_2730.py::test_the_new_phone_does_not_see_the_previous_holders_privacy_requests`. The new
phone saw the previous holder's declined copy request. The cause is timing, not this change: the rule that hides a card's rows from
before its number changed compares `created_at < phone_changed_at` (`gate_number_watch.hidden_sql`), both at whole seconds, and the
test asks, declines, records and changes the number within about a second - a request made in the same second as the change is not
hidden. None of the code on that path (the resident's list, `hidden_sql`, the number change) changed here.

**The test is now deterministic** (the lead's decision: fixed, not quarantined - it is a privacy test): it dates the previous
holder's requests 2 seconds before the change (and checks they are earlier than `phone_changed_at`), and the new phone's own request
2 seconds after it. The other tests of the hiding were checked: their earlier rows are already dated an hour or days before the change
(`_history`, `_past`, `_old_inquiries`, `_message`), and a row the new phone makes after the change is never earlier than the change
(the strict comparison shows a row of the same second), so they do not depend on the second either.

**Residual risk (the rule is unchanged):** a request - or an inquiry - the previous holder made in the very same second as the
management's number change is not hidden from the new phone. In real use the change is a manager's edit and the previous holder's
request comes from their own phone, so the two landing in one second is negligible; the lead may consider a finer clock as a
separate row (`<=` alone would hide the new holder's own row of that same second instead).

The fix was verified on the PC through the queue at `b28e2fdda` (pytest-repeat is not installed, so a loop): `test_tenants_privacy_phone_swap_review_2730.py` 5 times - **9 passed each time** (5 of 5 green) - and once together with `test_tenants_privacy_departed_followups_2730.py` - **27 passed**.

Also: `ruff check` on every changed Python file - passed. `scripts/build_guide.py --check` - up to date.

**NOT_RUN** (for the train's gate):

* The full backend suite (the train's gate on the server; the server was off): `python -m pytest -q` from `smplwise_vms/backend`.
* Frontend checks (`tsc --noEmit`, `npm run lint`, `npm run gate:unused-exports`) and Playwright: no frontend file, wire model or
  screen changed (the health line is a new check id in the existing list, rendered by the existing component).
* The runner watch, if it picks up the branch.

## Questions (built as recommended; the owner may change them)

1. **The notice to a resident whose card was just removed.** Built: a WhatsApp notice to the number still on the removed card, when the
   card agreed to WhatsApp and no live card of that number said no - the one way such a resident can learn of it in time. Option b: no
   message to a former resident at all; the wait alone protects them (a second manager is still needed after it).
2. **The wait set to 0.** Built: then no removal counts as recent - a former resident's request has no wait, as a live card's has none.
   Option b: a fixed minimum window after a removal (for example 7 days) even when the wait is 0.
3. **The health warning's scope.** Built: any erasure open for more than 30 days. Option b: only one that needs another manager
   (recorded on the resident's behalf, or asked inside the watch week).
4. **The opt-out word after leaving.** The word reaches live cards only, so a former resident who says it after the removal is still
   told through the removed card, unless a live card of the number said no. Built: recorded as a residual risk. Option b: the word
   also marks the removed cards of the number.

## Registry lines (management/*.json not edited)

- `tasks.json`: TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730, "Follow-ups of the security review of 19.12 of the number swap and the
  resident who left: the wait and notice of a card removed within the wait, the watch week filled from the log at the start and the
  restore, the notice through the HTTP route and the real queue, a closing that must change its row, an overdue erasure warning, the
  guides' sentence on a removed card, the demo guard of the two privacy notices", branch `pilot/TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730` (contains NUMBER-CHANGE-HISTORY,
  DEPARTED and PHONE-SWAP), target 2.73, evidence: this note's section Tests.
- `test_catalog.json`: new file `smplwise_vms/backend/tests/test_tenants_privacy_departed_followups_2730.py` (18 tests, backend,
  tier M, area tenants privacy); changed: `test_tenants_privacy_departed_2730.py` (2 tests), `test_tenants_privacy_on_behalf_2710.py`
  (1 test), `test_routers_table_2440.py` (the start order), `tenants_wa_fake.py` (helper).
