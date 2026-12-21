# TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 - widening the bound of a relay item needs the relay confirmation

## State and next step

| | |
|---|---|
| Row | `TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750` (P2, fullstack), train 2.75 (`pilot/TRAIN-2750`) |
| Title | Committee schedules: widening the bound of an item whose schedule has a relay needs the relay acknowledgement |
| Source | the chain review of 2026-12-20 (`private/review/REVIEW_COMMITTEE_SCHEDULES_CHAIN_2750_2026-12-20.md`), finding **C4**, question 1 = **a** |
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750`, on `pilot/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750` at `6304b0de3` (both rows change `services/committee_schedules.py`, so this one is built on the first; see "Base") |
| Commits | red tests `a0876a7f1`, code `576842fe0`, evidence screenshots `b88e084e1`, this note (the branch head) |
| Physical effect | **None.** A refusal writes nothing; a confirmation is one boolean in a log row. No device call, no new write path. Backend tests run against the fake scheduler component and bridge; the board's evidence runs on the real build against mocked routes |
| Migration | **None** |
| API shape | `PATCH /tenants/committee/items/{item_id}`: the body (`ItemPatch`, `extra="forbid"`) gains `relay_ack` (strict boolean, default `false`); a new refusal of that route, 422 `tenants_committee_relay_ack` (the exposure's own code). The answer is unchanged |
| Next step | 1. the 2.75 train takes this row right after FRESH-READ - recommended: at the end of the list (after step 16), by cherry-pick -x of this branch's own commits (`a0876a7f1`, `576842fe0`, `b88e084e1`, this note); simulated with `git merge-tree` on the rehearsal head `63f90f9d8` after FRESH-READ's two commits: no conflict (a merge of the branch head conflicts in `committee-items-api.ts`, see FRESH-READ's question 2); the simulated tree was not built or tested; 2. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## Base

Built on `pilot/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750` at its fix `6304b0de3` (FRESH-READ's change note, `9c11450f5`, came later and
is not in this branch; its own base is the local base described in
`docs/changes/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750.md`: `d91ffac59` + SCHEDULES-UI + RESET + RELAY-ACK + `6ba1e7517` +
`d15627089`). Both rows change `services/committee_schedules.py` (FRESH-READ: `_settle_read` and `carry_out`; this row: `patch` and the
module text), so this row comes after FRESH-READ, as the brief asks. The hunks do not overlap; the order is only so that one merges on the
other without a conflict. This branch's own commits are `a0876a7f1` onwards.

## The gap (chain review C4)

Review F6 moves an item to the administrator who widens its bound: from then on it runs on his name and rights. The widening did not ask
him what is wired to the relay, and the `committee.item_changed` row recorded only the changed columns - after an incident the record
showed the first exposer's confirmation for a bound that exposer never agreed to. The same audit gap row RELAY-ACK closed for the exposure.

## What changed

### The server

`smplwise_vms/backend/smplwise/services/committee_schedules.py`, `patch(...)` gains `relay_ack=False`:

* the classification `check_exposure` returns on its **fresh read** is kept (it was thrown away);
* `wider = offers_more(it, lo, hi, step)` - a lower start, a higher end, or a grid that is not a sub-grid of the old one (unchanged rule);
* a **wider** bound of a schedule with a relay (`has_relay`: any action of any slot classed `switch`, the rule of row RELAY-ACK and its
  review C5 tests) without `relay_ack: true` is refused **422 `tenants_committee_relay_ack`** - after the bound's own rules, before
  anything is written (no column, no log row, no audit row);
* with it, the `committee.item_changed` row's detail carries **`relay_ack: true`**. **Who** is the row's user (`actor_kind` `user`,
  `actor_ref`), **when** is the row's time; the audit row `tenants.committee.item_changed` (an audited word) has it too, with
  `actor_user_id`. This is how row RELAY-ACK records the exposure's confirmation;
* a narrower bound, a coarser step on the same grid, a name and a pause ask for nothing and record nothing (a `relay_ack` sent anyway
  is not recorded: nothing was confirmed); a schedule without a relay asks for nothing;
* every widening of a relay item asks - by the first exposer too: the bound he confirmed was a different one.

`smplwise_vms/backend/smplwise/routers/tenants_committee_items.py`:

* `ItemPatch.relay_ack: StrictBool = False`, passed to the service; the module text lists the PATCH body;
* the Hebrew refusal text drops "to expose it" so that it fits both routes ("the schedule drives a relay: confirm that you checked what
  is wired to it, and that it has no lock, siren or gate"). The English text is unchanged.

### The board (`frontend/src/tenants/`)

The board does not know which items drive a relay (the item list carries no classification), and the server judges it on its own fresh
read anyway. So the bound dialog asks **when the server asks**:

* `committee-items-logic.ts`: `offersMore(old, lo, hi, step)` - the server's `offers_more`, pinned against its source by a unit test;
* `committee-items-api.ts`: `ItemChange.relay_ack?`;
* `committee-items-panel.ts`: a save refused with `tenants_committee_relay_ack` shows, in the "setting" tab, a hint line and **the
  exposure's own check box** (one label, `relayLabel()`, used by both); the server's text is not repeated under it. "Save" waits for the
  box. The next save sends `relay_ack: true`. The box (and the field) is there only while the bound being saved is still wider than the
  item's (`offersMore`): narrowed back, nothing is sent; after a successful save the box is gone (the bound is the item's own), and a new widening in the same dialog
  shows it again, unticked (the server already said the schedule drives a relay). Opening another item resets it. `run()` gains two options (`refused`: a refusal the dialog answers itself; `saved`).
* `i18n/lang/en/i18n/msg/tenants-committee.ts`: the English of the hint. The label had its English already.

New Hebrew text: `הגבול החדש רחב יותר, והתזמון מפעיל ממסר. סמנו את האישור כדי לשמור.` - English: `The new bound is wider and the schedule
drives a relay. Tick the confirmation to save.`

## Security and physical impact

* Closes C4: no wider bound of a relay item is saved without the widening administrator's confirmation, on any path (the server's rule),
  and the record says who confirmed which bound and when.
* No new device call or write path; a refusal writes nothing. The confirmation stands in for no other rule (the revision, the bound's
  rules, the rights, the step-up guard of the route are all before it or unchanged).
* No new log word (`committee.item_changed` exists); the detail stays content-free (a boolean).
* The gate's import boundary is untouched (no file of `services/tenants` changed).
* `docs/security/`: no file there covers the committee schedule values (their design is `docs/changes/CR-TENANTS-1B-2740.md` section
  5.5 and the change notes of the chain), so none is edited; question 2.

## Tests

### Backend - new file `smplwise_vms/backend/tests/test_tenants_committee_schedules_widen_relay_ack_2750.py` (17 tests)

Fake scheduler and bridge, `tests/committee_items_world.py`; the relay item is a schedule switching a plain relay at 08:00-10:00, its
start exposed 07:00-09:00 on 15 minutes with the exposure's confirmation.

| Test | What it pins |
|---|---|
| `test_widening_a_relay_item_without_the_confirmation_is_refused_and_nothing_is_written[lower_start / higher_end / finer_step x left_out / false]` | C4: 422 `tenants_committee_relay_ack` with its English text; bound, exposer and revision unchanged; no log row, no audit row |
| `test_widening_a_relay_item_with_the_confirmation_is_saved_and_the_log_says_who_and_when[the_exposer / another_administrator]` | saved; the `committee.item_changed` row has `relay_ack: true`, `actor_kind` `user`, `actor_ref` = the one who widened, `at` within seconds of the item's `updated_at`; the audit row has it with `actor_user_id`; another administrator takes the item over (review F6) on his own confirmation |
| `test_narrowing_renaming_or_pausing_a_relay_item_needs_no_confirmation_and_records_none[narrower / narrower_sent_anyway / coarser_step / a_name / a_pause]` | saved without it; one sent anyway is not recorded |
| `test_widening_an_item_without_a_relay_needs_no_confirmation_and_records_none[left_out / sent]` | a light schedule: saved, nothing recorded |
| `test_a_relay_added_after_the_exposure_asks_for_the_confirmation_at_the_widening` | the relay is judged on the widening's fresh read: a light schedule exposed without a confirmation, a relay added later as a second action - the widening asks, and records it |
| `test_the_confirmation_stands_in_for_no_other_rule` | with `relay_ack: true` a bound off its step is still 422 `tenants_committee_bound`, a stale revision 409 `tenants_committee_item_moved`; `"yes"`, `1` and `null` are 422 `validation`; nothing written |

### Board

* unit, new file `frontend/tests/unit-tenants-committee-widen-relay-ack-2750.spec.ts` (4 tests): `offersMore` - a lower start, a
  higher end, a finer step and a shifted grid are wider; a narrower bound, a coarser step on the same grid and the same bound are not;
  the server's `offers_more` formula is the one the board mirrors (read from its source); the bound dialog uses the exposure's own label
  (one `tr()` of it in the panel), the hint line exists and has its English without Hebrew.
* evidence, new file `frontend/tests/evidence-tenants-committee-widen-relay-ack-2750.spec.ts` (4 tests, the English one on the desktop
  only): the server's refusal brings the box (`label` = the exposure's label) and the hint, no second note under it, "Save" waits; the
  PATCH bodies are exactly `{revision, min, max, step, name_he, name_en}` then the same with `relay_ack: true`; after the save the box is
  gone; a narrower bound after the ask hides the box and sends no confirmation; a schedule without a relay is saved at once; English. Each
  state checked for no scrolling (page, screen, dialog). Screenshots: `docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750/`
  (`operator-1-asked`, `-2-confirmed`, `-3-saved` in desktop 1440 x 900, tablet 1024 x 768 and phone 390 x 844; `-4-english` desktop).
* The panel's own specs are unchanged and pass: the exposure still sends `relay_ack` only with the preview's `relay`, the pause PATCH body
  stays `{revision, paused}`.

### Runs (on the PC through `run_heavy.sh`; the test server is not connected this round)

| Run | Head | Result |
|---|---|---|
| red, backend: the new file on the base code | `a0876a7f1` | **12 failed, 5 passed** - the 5 that pass are the controls that pin what the base already did (narrower, coarser step, a name, a pause, a light schedule without the field) |
| red, board unit: the new file | `a0876a7f1` | **did not load** (`SyntaxError`: no export `offersMore`) - 0 of 4 ran, exit 1 |
| red, board evidence | - | **NOT_RUN** (it needs a build of the red head; the unit red and the backend red cover the rule) |
| green, backend: the new file and the chain's files (`..._widen_relay_ack_2750`, `..._relay_ack_2750`, `..._schedules_2740`, `..._fresh_read_2750`, `..._ui_2750`, `..._ui_guards_2750`) | `576842fe0` | **118 passed** |
| green, backend neighbours (`test_tenants_committee_2740.py`, `test_tenants_committee_stepup_2740.py`, `test_tenants_gate_attacks_2690.py`) | `576842fe0` | **116 passed** |
| ruff (`py -3.12 -m ruff check`, 0.17.5) on the service, the router and the new test file | `576842fe0` | clean |
| `tsc --noEmit -p tsconfig.json` (app) and `npm run typecheck` (tests, scripts) | `576842fe0` | clean, clean |
| eslint on the four touched source files and the two new spec files | `576842fe0` | clean, clean |
| board unit: the new file, `unit-tenants-committee-items-2750`, `unit-tenants-committee-2740`, `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443` | `576842fe0` | **39 passed** |
| `npm run gate:unused-exports` | `576842fe0` | pass |
| `npm run build:addon`, then `node scripts/bundle-budget.mjs --enforce` (add-on build) | `576842fe0` | built; entry gzip 680 957 B of 699 000 (raw 2 324 198 of 2 396 000) - within budget; the add-on folders restored afterwards (not committed) |
| `npm run build`, then `bundle-budget.mjs --dir dist --enforce` | `576842fe0` | built; gzip 680 995 B - within budget |
| evidence, this row's spec, one worker (desktop, tablet, phone) | `576842fe0` | **10 passed** (the English test runs on the desktop only) |
| evidence, the panel's own spec `evidence-tenants-committee-items-2750` (neighbour), one worker | `576842fe0` | **13 passed**; its screenshots were restored, not committed |

No pixel baseline changes: the box appears only after the server's refusal, and no pixel spec covers that state.

### Mutants

Each mutant alone, restored with `git checkout --` (the worktree clean after each run); a control first proves the harness.

Backend, at `576842fe0`, against the new file (17 tests):

| Mutant | Result | Caught by |
|---|---|---|
| M0 control: the code as committed | 17 passed (as it must) | - |
| WM1 no refusal: a wider bound of a relay is saved without the confirmation | **KILLED**, 7 failed | the six refusal cases, "a relay added after the exposure" |
| WM2 the relay is not looked at: every wider bound asks | **KILLED**, 2 failed | the pair "without a relay" |
| WM3 the width is not looked at: every bound change of a relay asks | **KILLED**, 3 failed | the narrower / coarser step cases |
| WM4 the confirmation is not written into the log row | **KILLED**, 3 failed | the "who and when" pair, "a relay added after the exposure" |
| WM5 recorded whenever the body says so (not only for a relay that was asked) | **KILLED**, 2 failed | "narrower, sent anyway", "without a relay, sent" |
| WM6 the router does not pass `relay_ack` on | **KILLED**, 3 failed | the "who and when" pair, "a relay added after the exposure" |
| WM7 `relay_ack` a plain `bool` (`"yes"` and `1` accepted) | **KILLED**, 1 failed | "stands in for no other rule" |
| WM8 the relay judged only from the first action of the first slot (a narrower `has_relay`) | **KILLED**, 1 failed | "a relay added after the exposure" (the relay is the slot's second action) |

Board unit, at `576842fe0`, against the new unit file and `unit-tenants-committee-items-2750` (14 tests):

| Mutant | Result | Caught by |
|---|---|---|
| UM0 control: the code as committed | 14 passed (as it must) | - |
| UM1 `offersMore` ignores a finer step | **KILLED**, 1 failed | "a wider bound offers a value ..." |
| UM2 `offersMore` ignores a shifted grid | **KILLED**, 1 failed | the same |
| UM3 `offersMore` counts an equal end as wider | **KILLED**, 1 failed | "a narrower bound ... offer nothing new" |
| UM4 the hint has no English | **KILLED**, 2 failed | the panel's "every text has its English", this row's catalogue test |
| UM5 the bound dialog has its own copy of the label | **KILLED**, 1 failed | "the exposure's own check box" |

Board evidence, at `576842fe0`, each mutant rebuilt (`npm run build`) and this row's evidence spec run on the desktop project (4 tests):

| Mutant | Result | Caught by |
|---|---|---|
| EM1b the box (and `relay_ack`) once asked stays for a bound narrowed back | **KILLED**, 2 failed | the main test (the box stays after the save), "a narrower bound sends no confirmation" |
| EM2 the refusal is not recognised (the box never shows; the server's text shows instead) | **KILLED**, 3 failed | every relay test; the schedule without a relay passes |
| EM3 "Save" does not wait for the box | **KILLED**, 1 failed | the main test |
| EM0 control after the mutants: the code as committed, rebuilt | 4 passed (as it must) | - |

A first form of EM1 (`return this.boundRelayAsk;`) did not compile (the panel's `offersMore` import left unused) and is not counted;
EM1b keeps the call. The mutated runs rewrote two desktop screenshots; they were restored (`git checkout --`), the committed screenshots
are the green run's.

In all: backend 8 of 8, board unit 5 of 5, board evidence 3 of 3 mutants killed; no survivor.

## Not run

* On the test server (not connected this round; to run there when the lead allows):
  * backend: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_schedules_widen_relay_ack_2750.py tests/test_tenants_committee_schedules_relay_ack_2750.py tests/test_tenants_committee_schedules_2740.py tests/test_tenants_committee_schedules_fresh_read_2750.py tests/test_tenants_committee_schedules_ui_2750.py tests/test_tenants_committee_schedules_ui_guards_2750.py tests/test_tenants_committee_2740.py tests/test_tenants_committee_stepup_2740.py tests/test_tenants_gate_attacks_2690.py tests/test_tenants_core_2690.py`
  * static: `~/smplwisebms/.venv/bin/ruff check smplwise/services/committee_schedules.py smplwise/routers/tenants_committee_items.py tests/test_tenants_committee_schedules_widen_relay_ack_2750.py`
  * board: `npx playwright test -c playwright.unit.config.ts tests/unit-tenants-committee-widen-relay-ack-2750.spec.ts tests/unit-tenants-committee-items-2750.spec.ts` and `npm run build && SW_BASE_URL=http://127.0.0.1:<free port>/ npx playwright test tests/evidence-tenants-committee-widen-relay-ack-2750.spec.ts tests/evidence-tenants-committee-items-2750.spec.ts --workers=2`
* The red run of the evidence spec (see the table).
* The full release gate (the 2.75 train's), the full lint of `src` and `tests` (only the touched files were linted), pixel specs.
* Any lab, device or real schedule step - not needed and not allowed for this row.

## Migration and rollback

No migration. Rollback: revert this branch's commits from `a0876a7f1`. Rows written by this code stay readable by the older code (one more
key in a log row's detail).

## Questions

1. How the board learns that an item drives a relay. (a, recommended - built) from the server's refusal: the server judges it on its own
   fresh read, so the board needs no new field and cannot be wrong about it; one extra press for the administrator. (b) the item view
   gains a `relay` flag (computed on the last read) and the box shows before the first save - an API change, and the flag can be stale.
2. `docs/security/`: no file there covers the committee schedule values. (a, recommended) one later documentation row writes a section
   on the whole chain (exposure, widening, relay confirmation, the answered and the lost-answer paths); (b) leave it in the change notes.
3. Who is asked: (a, recommended - built) every widening of a relay item, the first exposer's too (he confirmed a different bound);
   (b) only an administrator who is not the item's exposer (only when F6 moves the item).

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750`:

* `status`: `REVIEW` (built and tested on the branch; the merge is the 2.75 train's)
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 on pilot/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750 6304b0de3; chain review C4 (question 1 = a): PATCH /tenants/committee/items/{id} gains relay_ack (strict boolean); a wider bound (offers_more) of a schedule with a relay (has_relay on the widening's fresh read) without it is refused 422 tenants_committee_relay_ack before anything is written; with it the committee.item_changed row and its audit row carry relay_ack (who and when are the row's); narrowing, a name, a pause and a schedule without a relay ask for nothing. Board: the bound dialog answers the refusal with the exposure's own check box and a hint (Hebrew and English through the catalog), sends relay_ack only while the bound is still wider (offersMore). No migration. PC through run_heavy: backend red 12 failed / 5 passed at a0876a7f1, green 118 + 116 passed at 576842fe0, ruff clean; board unit red did not load, green 39 passed; tsc, eslint (touched files), unused-exports, build:addon and the bundle budget (gzip 680957 of 699000) pass; evidence 10 passed (three sizes, screenshots b88e084e1), the panel's own evidence 13 passed; mutants: backend 8 of 8, board unit 5 of 5, board evidence 3 of 3 killed, each with a passing control. Not run: the test server (not connected), the evidence red, the full gate, any lab step. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750-1`:

* `title`: committee schedules - widening the bound of a relay item needs `relay_ack` (422 `tenants_committee_relay_ack` without it, nothing
  written), recorded in the `committee.item_changed` row with who and when; the board's bound dialog shows the exposure's check box
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.75 release gate is the proof)
* `commit`: the branch head (code `576842fe0`, red tests `a0876a7f1`, screenshots `b88e084e1`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md", "docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_schedules_widen_relay_ack_2750.py`,
  `frontend/tests/unit-tenants-committee-widen-relay-ack-2750.spec.ts`, `frontend/tests/evidence-tenants-committee-widen-relay-ack-2750.spec.ts`
* lab: `NOT_RUN` - not needed for this row
