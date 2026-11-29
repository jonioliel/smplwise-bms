# DEEP-REVIEW-2574-R258A - sixth review pass, group R258A (rows for 2.58)

Read-only review. No product code written, no test run anywhere (the brief: the PC is short on memory, the runner is full).
"CONFIRMED" below means confirmed by reading the path end to end at the named sha, never by a run.

These three rows are for the NEXT version (2.58): they join a later train cut after 2.57. Each was diffed against its merge-base with
`origin/release/2570-train` and checked for conflicts against the train head `17560e5f2` (and `9688a783b` before it; same result).

| Row | Head read | Merge-base | Verdict |
|---|---|---|---|
| `pilot/WIRE-ACCESS-2580` | `64a1b445d` | `9e6ba5902` | may join after the one test-file conflict is resolved and `tsc` is re-run on the merged tree |
| `pilot/RFQ-SERVER-LIST-2580` | `102f600a2` | `9e6ba5902` | must NOT join as it is (R6RA-01, 03, 04, 05) |
| `pilot/SCHED-NESTED-2580-v2` | `5fed5a982` | `831da0898` | may join after the one-hunk conflict; R6RA-02 / 06 need a follow-up row |

## Summary

| Id | Sev | Row | State | One line |
|---|---|---|---|---|
| R6RA-01 | high | RFQ-SERVER-LIST | CONFIRMED | The new `GET /tickets/rfqs/counts` has no response model: `tickets_rfq` goes 50 -> 51 unmodelled, above the ratchet baseline 50 - `wire_ratchet` / `test_wire_ratchet_2480` fail the gate |
| R6RA-02 | high | SCHED-NESTED | CONFIRMED | Incomplete fix: only "run now" is judged for what a script / scene reaches; saving or enabling the same schedule (a slot due in a minute) still runs the nested disarm / unlock without the grant, the confirmation or the step-up |
| R6RA-03 | medium | RFQ-SERVER-LIST | CONFIRMED | Regression: with an empty result the next keystroke swaps the screen to `loading`, which removes the search box and the chips (focus lost while typing); a route change during that state is never re-read (stale list under a new filter) |
| R6RA-04 | medium | all three | CONFIRMED | Each row conflicts textually with the train head; the RFQ one is a real port (the train's `PageCount`), the other two are mechanical but have a wrong "take theirs" answer |
| R6RA-05 | medium | RFQ-SERVER-LIST | CONFIRMED | Tests NOT_RUN and the change note records no result; two frontend tests cannot fail on what they name; nothing drives the screen; the mock, not the server, is what the screen is held to |
| R6RA-06 | medium | SCHED-NESTED | CONFIRMED | A scheduled script whose config cannot be read (runs on the administrator's mark) asks NO step-up on run-now, while a nested unreadable call asks both |
| R6RA-07 | medium | SCHED-NESTED (inherited) | CONFIRMED latch / PLAUSIBLE scenario | `step_up.guard` latches "ok" per request, not per action: in the new multi-action loop a proof bound to the first action (the alarm code for a disarm) also passes `door.open` |
| R6RA-08 | medium | SCHED-NESTED (inherited) | PLAUSIBLE | `lock.open` (unlatch) is a sensitive typed step but is in neither `GRANT_FOR` nor `SCENE_STEP_UP`: reached through a scheduled script it needs control only - no `door.unlock`, no step-up |
| R6RA-09 | low | RFQ-SERVER-LIST | CONFIRMED | "More requests" clicked while a filter change is in flight appends the new filter's page (old cursor) to the old filter's rows |
| R6RA-10 | low | RFQ-SERVER-LIST | CONFIRMED | `dept` / `q` come from the URL unvalidated and now go to the server (`pattern=ID`, `max_length=120`): a bad link is an error screen where it used to be a harmless no-match |
| R6RA-11 | low | RFQ-SERVER-LIST | PLAUSIBLE | Search semantics moved: SQLite `LIKE` is case-insensitive for ASCII only (Russian titles became case-sensitive); digits now also match titles; a partial reference no longer matches |
| R6RA-12 | low | RFQ-SERVER-LIST | CONFIRMED | `contracts/API_INVENTORY.md` was edited by hand: the header still says 1962 routes |
| R6RA-13 | low | WIRE-ACCESS | CONFIRMED | `wire-fit.ts` blind spots (client unions, literal-vs-literal, server `unknown`) and one backend test that validates a hand-built dict, not the signed route |
| R6RA-14 | low | SCHED-NESTED | CONFIRMED | Two branches carry the row (`pilot/SCHED-NESTED-2580` and `-v2`, same product code); the note names the wrong branch and base; the new step-up of a DIRECT slot action is untested |
| R6RA-15 | low | RFQ-SERVER-LIST | CONFIRMED | A department without requests now shows the "no requests at all" box (the counts are department-scoped) instead of "no match / clear filters" |

Counts: critical 0, high 2, medium 6, low 7.

---

## Findings

### R6RA-01 (high, CONFIRMED) - RFQ-SERVER-LIST: the new route breaks the response-model ratchet

`smplwise_vms/backend/smplwise/routers/tickets_rfq.py:104` at `102f600a2` declares `@router.get("/tickets/rfqs/counts")` without
`**wire(Model)`. `scripts/wire_ratchet.py` counts the unmodelled JSON routes per router module and fails on any count ABOVE the committed
baseline. At the merge-base and at the train head the router has exactly 50 route decorators, none modelled, there is no
`smplwise/wire/tickets_rfq.py` (so no `NO_JSON` entry either), and `scripts/wire_ratchet_baseline.json:105` says `"tickets_rfq": 50` -
no slack. The row makes it 51.

Failure: `python scripts/wire_ratchet.py` exits 1 and `tests/test_wire_ratchet_2480.py` fails in the backend suite - a red release gate
on the first run. The row's own tests would not show it (and were not run).

Fix: model the answer (`smplwise/wire/tickets_rfq.py`: `TicketsRfqCounts` with `filters`, `tiles`, `questions`; `ExactModel`, all `int`),
declare the route with `**wire(...)`, register the family in `scripts/gen_wire_types.py`, generate
`frontend/src/api/generated/wire-tickets-rfq.ts` and import it from `api/tickets-rfq.ts` (`RfqCounts` = the generated type; the FE2-14
guard requires every new generated family to be imported). Do not raise the baseline.

### R6RA-02 (high, CONFIRMED) - SCHED-NESTED: the timed path of the same schedule is not judged for what the script / scene reaches

The row adds `nested_run_gate` and `run_now_step_up` to `schedule_ops.run` only (`services/schedule_ops.py:794`, `:803`, `:835-899` at
`5fed5a982`). Creating, updating and enabling a schedule still go through `evaluate` -> `schedule_view.action_reasons` ->
`item_run_reasons` -> `automation_scope.run_reasons` (`schedule_ops.py:195-244`, `schedule_view.py:560-600`, `automation_scope.py:743-779`):
`grant_reasons(ctx, facts["steps"])` sees the scheduled script's OWN typed steps only; a `scene.turn_on` / `script.turn_on` /
`automation.trigger` step is a `ref`, never a step. The owner's mark (`schedule_view._approval`, `:375-381`) is asked only when
`lowering` (own steps, `_lowering_step`) or the effects are unknown - a readable script that calls a readable disarming scene is neither.

Scenario (the row's own fixture): `noa` holds `schedule.manage`, `schedule.sensitive`, `script.run`, control, and NOT `alarm.disarm`.
`script.lobby_night` runs `scene.lobby_night`, which sets the panel to `disarmed`. After this row "run now" answers 403 `grant_required`.
`noa` edits the slot to the next minute (or creates the schedule enabled): accepted; the component runs it a minute later and the panel
is disarmed - no `alarm.disarm`, no confirmation, no step-up, no alarm code. The same holds for a nested `lock.unlock`.
The change note says so in one clause ("Saving / enabling a schedule keeps its rules"), but the result is that the reported hole stays
open one step to the side, on the path that needs no person at the moment it fires.

Not a regression of this row (the run-now check is a real improvement and may ship). Fix, as a follow-up row before 2.58 is cut: in
`item_run_reasons` (the script branch with readable facts) add `closure_reasons(ctx.actx, run_closure(ctx.actx, facts, entity_id=...))`,
make `_approval` count the closure's `lowering` / `unknown` (so a changed called scene drops the mark), and decide with the owner what an
existing enabled schedule of such a script does (recommended: it surfaces in the schedules review as "needs approval", it is not silently
disabled).

### R6RA-03 (medium, CONFIRMED) - RFQ-SERVER-LIST: typing in the search with no result removes the search box; a filter change while loading is lost

`frontend/src/screens/tickets-rfqs.ts` at `102f600a2`:
- `load()` line 205: `if (!quiet && !this.items.length) this.screen = 'loading';`
- `header()` lines 276-289: the department chips, the state strip and the search `<input>` render only while `screen === 'ready'`.
- `willUpdate()` lines 161-166: a changed chip / department / search starts `load(false)` only while `screen === 'ready'`.

Before the row a filter change never read the server, so `load(false)` ran once. Now every chip, department and (250 ms debounced)
keystroke runs it.

Scenario A: the viewer types "zz" - no match, `items = []`, screen ready. He deletes a letter; 250 ms later the route changes,
`load(false)` sets `loading`, the header's controls leave the DOM, the input loses focus and the keys typed during the request are
dropped. After the answer the box is back, unfocused. Every pause while refining an empty search does this. The same flash happens on
a chip with zero rows.

Scenario B: while the screen is `loading` this way, the route changes again (browser Back, a notification deep link, the pending
debounce of an earlier key). `willUpdate` skips it (`screen !== 'ready'`); the in-flight read finishes with the OLD chip / search and is
accepted (`loads.current(token)` is still true): the list of the old filter stays under the new one until the next change.

Fix: keep `screen = 'ready'` once the first read succeeded (a separate `busy` flag for the skeleton of the first load only); in
`willUpdate` start the read for `ready` and `loading`; or, after a read lands, compare the filter it asked with `this.r` and read again.
Add a page-unit test: empty search, type again, the input is still the focused element; and "filter changed while loading".

### R6RA-04 (medium, CONFIRMED) - all three rows conflict with the train head

`git merge-tree --write-tree 17560e5f2 origin/pilot/<ROW>`:

- RFQ-SERVER-LIST: `frontend/src/screens/tickets-rfqs.ts` (two hunks) and `frontend/tests/unit-tickets-late-answer-2570.spec.ts`.
  FIX-TK3-2571 on the train replaced `pagesLoaded` by `PageCount` (`this.pages.refreshPages()`, the WANTED pages); the row still writes
  `this.pagesLoaded = 1` in `willUpdate` and reads `quiet ? this.pagesLoaded : 1`. This is a port, not a pick: the reset on a filter
  change must go through `PageCount`, and the late-answer spec's pinned string has to be the train's. Taking the row's side silently
  reverts FIX-TK3-2571 on this screen.
- WIRE-ACCESS: `frontend/tests/unit-fix-fe2-2570.spec.ts`, `NOT_IMPORTED_BASELINE`. The train already removed `wire-building-presence`
  (imported there now); the row's list still has it. Right answer: the row's list WITHOUT `wire-building-presence` (20 names). Taking the
  row's side as it is fails the guard's second assertion ("imported now: take it off the baseline").
- SCHED-NESTED-v2: `smplwise_vms/backend/smplwise/services/insights_delivery.py`, one hunk of constants (`CLAIM_STALE_S` of
  FIX-UTIL3-2571 against the `HOLD_*` block). Keep both. Checked semantically against the train's claim model (CU3-09): a held row is
  `failed / claimed` when `_hold_or_fail` runs (before `_begin_send`), `_finish(..., "held")` returns it to `held`; `_recover` touches
  `claimed` rows only. No double send and no lost row from the combination.

None of the three was type-checked or tested on the train head (WIRE-ACCESS ran on `57e454601`; 93 train commits since its base, 4
generated families changed, none of its 27 clients' families). Re-run `tsc -p tsconfig.json`, `npm run typecheck` and the three rows'
tests after the merge.

No conflict between the three rows themselves (disjoint files).

### R6RA-05 (medium, CONFIRMED) - RFQ-SERVER-LIST: the tests were not run, and part of them cannot fail

`docs/changes/RFQ-SERVER-LIST-2580.md` has no result table ("Results: see the final report"). Read as asked:

Backend `tests/test_tickets_rfq_server_list_2580.py` (5 tests) - real: they drive the routes over the real store with the helpers of
`test_tickets_rfq.py`, assert exact counts against the list for six filters, the 403, the department scope, the effective-state filters
and the `#7` / department-name search. They can fail, and by reading they should pass (users, department ids and the `ID` pattern
exist; `ticket_departments.name` exists). Gaps: no test of paging through an effective-state filter (the 5 x limit scan cap with rows
filtered out after the SQL), none of `counts` with more than one 500-row batch, none of a closed request's questions.

Frontend `tests/unit-rfq-server-list-2580.spec.ts`:
- "the mock server counts the whole list while one page holds one row" cannot fail on its claim: `mockRfq.list` ignores `limit` (it
  returns every row, `next_cursor: null`), so `one.items.length` is the whole list and the last assertion is `n >= n`.
- "countRfqs equals the strip the screen used to compute" compares two client functions built on the same `inFilter`; it says nothing
  about the server. The server's `counts()` and the mock's `countRfqs()` are two implementations with no test holding them together
  (tile rules, `waiting`, questions over closed requests).
- "the screen asks the server ... (wiring)" is `toContain` on source text: it passes with R6RA-03 and R6RA-09 present.
- Nothing mounts the screen. The page specs that do (`layout-tickets-rfq2`, `evidence-tickets-rfq2`, `evidence-audit30c-tickets`) are
  NOT_RUN; any spec that opens the list with its own `tickets/rfqs` route and no `counts` answer now lands on the error screen
  (`Promise.all` rejects) - PLAUSIBLE, to be checked on the runner.

Fix: run the backend file, the node file, `npm run typecheck`, and the three page specs on the runner and write the real results in
the note; make the mock honour `limit` / `cursor` (then the one-row test means something); add the page-unit tests of R6RA-03.

### R6RA-06 (medium, CONFIRMED) - SCHED-NESTED: an unreadable scheduled script asks no step-up on run-now

`schedule_ops.nested_run_gate`, `services/schedule_ops.py:868-870` at `5fed5a982`: `facts = ...get("_facts"); if facts is None: continue`.
Nothing is added to `steps`, and `run_now_step_up` (`:888-899`) maps the slot's own pair `("script.turn_on", ...)`, which is not in
`SCENE_STEP_UP`. So a script the mirror cannot read (a YAML script, a config that does not parse) - which runs from a schedule only
because an administrator MARKED it as "disarms / unlocks or cannot be read" (`schedule_view._approval`) - is run by a person with step-up
ON and no proof asked. The same row asks the disarm's and the door's step-up when the unreadable item is one call deeper
(`run_closure` -> `UNKNOWN_SCENE_STEPS`).

Scenario: step-up is on; `script.gate_yaml` (YAML, unlocks the gate lock) is marked; a manager with `script.run` installation-wide taps
"run now" from a stolen unlocked session: 202, the lock opens, no second factor.

The note lists the script's earlier RIGHTS rule as unchanged on purpose; the step-up is new in this row and has no reason to differ.
Fix: in the `facts is None` branch of a script add `UNKNOWN_SCENE_STEPS` to `steps` and set `sensitive = True` (the rights rule stays as
it is).

### R6RA-07 (medium; latch CONFIRMED, scenario PLAUSIBLE) - step-up "ok" is per request, the new loop asks several actions

`services/step_up.py:688-704`: `guard()` returns at once when `request.state.sw_step_up == "ok"` and sets it after the first pass,
whatever the action. `_take_action` (`:887-893`) accepts a proof bound to exactly one action (`ACTION_BOUND_METHODS`: a phone approval,
the alarm code) "for one request of exactly this action". `run_now_step_up` (`schedule_ops.py:897-898`) calls `guard_action` for every
distinct action of the run - `alarm.disarm`, `alarm.bypass`, `door.open` - in the order of the steps.

Scenario: a slot disarms the panel and its script unlocks a lock (or one unreadable call: both). The person proves `alarm.disarm` with
the alarm code. Guard 1 passes on that proof and latches "ok"; guard 2 (`door.open`) returns without looking. The door opens on a proof
that was accepted for the disarm only.

The latch is older than the row, and `automation_ops.scene_step_up` / `run_step_up` on the train loop the same way; this row adds a
third caller. Not a reason to hold the row. Fix in `step_up.guard_action`: keep the request latch per action (a set of passed actions),
or let only a window proof set the general "ok". Worth its own small row with a test "an action-bound disarm proof does not open a door".

### R6RA-08 (medium, PLAUSIBLE) - `lock.open` reached through a scheduled script needs neither the grant nor the step-up

`automation_policy.sensitive_class_of` (`:147`) and `SENSITIVE_ACTION_RE` treat `lock.open` (unlatch - the door physically opens) as a
sensitive lock step, and `schedule_view._lowering_step` counts it as lowering. But `automation_scope.GRANT_FOR` (`:645`) has only
`alarm_disarm` and `lock.unlock`, and `automation_ops.SCENE_STEP_UP` (`:1230`) the same plus the bypass arming. The row reuses both
unchanged: a nested `lock.open` on a non-WisKey lock passes `grant_reasons` (control of the lock is enough) and `run_now_step_up`
(no action mapped). The manual route asks both (`routers/ha.py` `STEP_UP_GRANTS` goes by the action's grant, `door.unlock`).
PLAUSIBLE: I did not confirm that the editor's typed steps offer `lock.open` for an ordinary lock today.
Fix (in the helpers, so the train's run paths get it too): add `lock.open` to `GRANT_FOR` (`door.unlock`) and to `SCENE_STEP_UP`
(`door.open`); the closed-rule pin in `test_fake_doorwin_closed_rule_sr1` will need the new literal listed with its reason.

### R6RA-09 (low, CONFIRMED) - RFQ: "More requests" during a filter change mixes two filters

`tickets-rfqs.ts:207-216`: `load(true, true)` reads `fetchPage(this.next)` with the CURRENT `this.r` and the cursor of the list on
screen. If the viewer changed the chip a moment earlier (read B in flight), the "more" read C supersedes B (`Latest`), B's rows are
dropped, and C's page - the new filter, the old filter's cursor - is appended to the old filter's rows. Fix: disable "more" while a
filter read is in flight, or carry the filter with the cursor and drop a "more" whose filter is not `this.r`.

### R6RA-10 (low, CONFIRMED) - RFQ: URL values reach the server unvalidated

`rfq-model.parseRfqRoute` takes `dept` and `q` from the URL as they are; the row sends them as `department_id` (server:
`pattern=ID`) and `q` (`max_length=120`; the input allows 80). `#/tickets/rfqs?dept=a%20b` or a 121-character `q` in a shared link is
a 422 and the red error box; before, the client filter just matched nothing. Fix: validate `dept` against `meta.departments` and cut
`q` in `parseRfqRoute`.

### R6RA-11 (low, PLAUSIBLE) - RFQ: what the search matches changed

Client `matchesQuery` lower-cased both sides and matched the title, the reference text and the department; a number query matched the
number ONLY. Server: `title LIKE` (SQLite folds case for ASCII only - a Russian or accented title is now case-sensitive), `number = ?`
OR the title containing the digits (query "7" now also lists every title with a 7), department name by `LIKE`; a partial reference
("rfq-0") matches nothing. None is wrong on its own; say it in the note, or lower both sides in SQL for the product's languages.

### R6RA-12 (low, CONFIRMED) - RFQ: the API inventory was edited by hand

`contracts/API_INVENTORY.md` got the new row but line 3 still says "1962 routes". The file is generated
(`scripts/api_inventory.py`); regenerate it at the train merge rather than keep the hand edit.

### R6RA-13 (low, CONFIRMED) - WIRE-ACCESS: what the compile-time comparison does not see

`frontend/src/api/wire-fit.ts` at `64a1b445d`, by reading the types:
- a client type that is a UNION of objects (`UnionDrift`, lines 248-255) is checked only for "every key all members require exists on
  the server" - no value kinds, no nullability, nothing nested. Any reply typed as a tagged union is close to unchecked.
- a server literal union against a different client literal union passes (`[S] extends [Widen<C>]`, line 233): a renamed state value is
  not drift.
- a server field typed `unknown` (every pass-through `Any` in the models) is never compared, and a route whose whole answer is `unknown`
  makes its contract entry vacuous.
These are stated design limits, and the five `@ts-expect-error` cases prove the main kinds are found. Worth one line in the note so
nobody reads a green `WireContract` as "the reply is fully typed".

`tests/test_wire_access_2580.py::test_the_signed_answer_fits_the_model_without_the_feed_keys` validates a dict written in the test, not
the signed route's answer; the real cover of the signed transport is `test_wiskey_door_signed` under `SW_WIRE_STRICT=1` (the note says
it ran: 271 passed). Fine, but the new test alone would not notice a changed signed answer.

History: 13 `wip:` commits and `46e141323`, whose message is another agent's review commit (content is this row's; `52fad694d` records
it). A squash at the merge would keep the train log readable.

### R6RA-14 (low, CONFIRMED) - SCHED-NESTED: two branches, a stale note header, one untested new behaviour

- `origin/pilot/SCHED-NESTED-2580` (`11bd100b5`, base `9e6ba5902`) and `origin/pilot/SCHED-NESTED-2580-v2` (`5fed5a982`, base
  `831da0898`) carry byte-identical product code; only tests and the note differ. Only `-v2` should join; retire the other so it is not
  picked up by name.
- `docs/changes/SCHED-NESTED-2580.md` says "Base ... (9e6ba5902). Branch pilot/SCHED-NESTED-2580" - neither is true of `-v2`.
- `run_now_step_up` also asks the step-up for a DIRECT slot action (`lock.unlock`, a disarm, a bypass arming in the slot itself) - new
  behaviour with no test; and every step-up test replaces `step_up.guard_action`, so the real guard with `W.request` is never reached.
  Add one test per direct action and one with the real guard (step-up switched on, no proof -> 403; with a proof -> 202, one bridge call).

### R6RA-15 (low, CONFIRMED) - RFQ: an empty department reads "no requests at all"

`tickets-rfqs.ts:370`: `!this.items.length && (this.counts?.filters.all ?? 0) === 0` - the counts are asked WITH the department, so a
department that has no request shows the first-use box ("no requests yet" + "new") instead of "no match" with "clear filters". The chips
stay, so the viewer is not stuck. Fix: ask the empty-installation question of unscoped counts, or show the no-match box whenever a
department or a search is set.

---

## Per row

### pilot/WIRE-ACCESS-2580 (`64a1b445d`)

- verified: the door release route's model is additive (ADR-015) and cannot disturb the physical action. `wire()` only sets
  `response_model` + `exclude_unset`; in production a value that does not fit is logged once and the route's own dict goes out
  (`wire/__init__.py` `WireModel._contract`), so no 500 after an accepted release and no "failed" shown for a door that opened. Both
  transports' real answers match the model key for key (`_perform` -> `project_release` = `{accepted: true}` + `command_id`; signed:
  `{release, command_id}`; then `door_request_id`, `note`). The step-up, the relay guard, the attempt row and the audit are untouched.
- verified: the 27 client files change types only (imports of generated types + `WireContract`); the one screen edit
  (`system-security-wiskey-managed.ts:332`, `s?.state ?? undefined`) keeps the same "pending" icon. No caller reads the release reply.
- incomplete: nothing (the two families left on the guard list have no client).
- regression: none found.
- conflict: R6RA-04 (`unit-fix-fe2-2570.spec.ts`; drop `wire-building-presence` from the row's list).

### pilot/RFQ-SERVER-LIST-2580 (`102f600a2`)

- verified: `counts()` uses the list's own visibility decision (`_decide`), module switch, `tickets.view` refusal and department scope;
  the department-name search only narrows candidates that are still decided row by row (no leak of another department's requests);
  the tile rules equal the old client `listTiles`; the effective-state filters read the right superset; the new route is declared before
  `/{id}` and runs on the read connection.
- incomplete: R6RA-01 (no response model), R6RA-05 (tests not run / weak), R6RA-12.
- regression: R6RA-03 (search box / stale filter), R6RA-09, R6RA-10, R6RA-11, R6RA-15.
- conflict: R6RA-04 (a real port onto the train's `PageCount`).

### pilot/SCHED-NESTED-2580-v2 (`5fed5a982`)

- verified: run-now refuses BEFORE anything is recorded or sent (the gate and the step-up sit before `verify_creator_codes`, the
  run-gap lock and `_begin`); a refusal is audited with what the calls reach; a replay by `client_request_id` still returns the first
  answer without a second bridge call; the bridge call itself and its failure handling are unchanged (never retried, never queued);
  the component's timed runs are not asked (no request). The tests ran before / after on the PC (6 of 8 and 5 of 5 failed on the base).
- verified (CU2-20): a hold is taken before the hand-over, counts no attempt, is bounded (5-60 minutes, settled `failed` with the
  hold's reason after 3 days, at once without a readable plan time) and can never become a second send; real attempts and
  `unknown_outcome` are unchanged.
- incomplete: R6RA-02 (the timed path), R6RA-06 (the unreadable script's step-up); inherited R6RA-07, R6RA-08.
- regression: none found. Intended tightening to tell the owner: a "run now" of a scheduled scene whose members cannot be read now
  needs control, `door.unlock` and `alarm.disarm` installation-wide (it needed control of the scene only).
- conflict: R6RA-04 (one hunk of constants in `insights_delivery.py`, keep both); R6RA-14 (two branches).

## Checked and fine

- WIRE-ACCESS: `ExactModel` strictness against the real values (`state` str, `configured` bool, `fetched_at` str or null, `release` a
  nested dict read into the nested model); the generated file equals the model; `gen_wire_types.py` already lists the family; the
  ratchet goes DOWN (1 -> 0) and the baseline is left to the lead, as the ratchet's rule says; the FE3-15 import regex counts the
  row's `import type * as X from './generated/...'` lines.
- WIRE-ACCESS: `WireFits<T extends true[]>` is checked by `tsc` at each alias even though nothing imports `WireContract`.
- RFQ: `state=waiting` is additive; `STATE_FILTER` and `_NUMBER_Q` (`#7`) changes are backward compatible; the cursor and `limit`
  are unchanged; `counts` survives a viewer with no department and no id (empty batch); cost is bounded by the OPEN requests (closed
  ones cost one row read each).
- RFQ: the screen's quiet refresh and the newest-read guard still drop stale answers when the list is not empty; the first read waits
  for the parsed route.
- SCHED: `nested_run_gate` and `closure_reasons` produce the same codes and details as running the script directly
  (`automation_ops.reason_error`); a cycle of scripts ends (`seen`); depth beyond `EFFECT_DEPTH` is unknown, fail closed; the WisKey
  door slot is still refused first (`door_run_guard`); no `lock.unlock` literal was added to `schedule_ops.py` (the closed-rule pin
  holds).
- SCHED: `routers/schedules._writer` passes the request; the bridge writer has none and `guard_action` then falls back to the request
  of the connection, or does nothing outside one.
- Insights: with the train's CU3-09 claim model merged, hold -> `held` -> next pass claims again; `_recover` cannot requeue a row that
  may have left.

## Not covered

No test, type-check or build was run. The page-driven RFQ specs, the merged trees and the lab were not exercised. The frontend of the
schedules screen was read only as far as the central `step_up_required` handling in `api/client.ts`.
