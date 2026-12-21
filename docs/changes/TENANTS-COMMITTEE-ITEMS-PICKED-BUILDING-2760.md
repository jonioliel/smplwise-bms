# TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 - committee mode: the schedule values act in the picked building (Tenant Relations 1B)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760`, from `origin/pilot/TRAIN-2750-VERSION-BUMP` (`50b538b90`) |
| Source | `docs/changes/RELEASE-2750-TRAIN.md` section 9, question 1, option a |
| Commits | tests first `8bd5e038d`, `5e05e738c`; code `6a9ab8a6c`; test harness and the evidence spec `8d1665558`; this note, the security document and the evidence pictures in the commits after them |
| Status | REVIEW (the branch runs below; the release gate is the proof) |
| Migration | None |
| Next step | the 2.76 train; the built pages (`www-resident`) are rebuilt by the train, not here |

## The problem

A number may hold committee memberships in several buildings. Since TENANTS-COMMITTEE-BUILDING-PICKER-2750 the phone picks one and names
it on every committee request (`X-Gate-Committee`), and every committee route reads the seat in that building only. The four routes of
the schedule values (`services/tenants/gate_committee_items.py`: the list, a request for a value, an undo, a withdrawal) were written
beside it and never read the header: `_seats` walked every card of the number. So the phone's "schedule changes" screen listed the values
of all its buildings under a header that named one of them. Not a permission gap - each item was checked against the member's seat in the
item's own building - but a member could change a value believing it belonged to the building on the screen.

## What changed

**The gate** (`smplwise_vms/backend/smplwise/services/tenants/`):

* `gate_committee_items.py`: `_open` takes the session and the seat from committee mode's own function, `gate_committee.open_seat` (the
  picked building, read again on every request; no header - the first seat in the gate's order; a header that names no seat - the uniform
  not-found), and then asks what these routes always asked: `can.schedules` of that seat, and the kind of phone the installation allows.
  `_seat_item` takes the item among the seat's building's own. `_seats`, the walk over all the cards, is gone.
* The seat is asked before the body is read, as every committee write does: without a seat every request is the uniform not-found,
  whatever it carries (before: a malformed body answered 422 to anybody with a session).
* The write-once key is committee mode's (`gate_committee.once_key`): it names the seat's building, so the same request id under another
  building is `request_reused`, never the other building's stored answer.
* `gate_committee.py`: the two names above (`open_seat`, `once_key`) for `_open` and `_once`. No behaviour of its own routes changes.

**The residents' page** (`frontend/src/resident/`):

* `committee-schedules.ts`: every request of the part (the list, the polling, a value, an undo, a withdrawal) names the picked building.
  The part belongs to one person in one building: drawn for another building it starts anew (no list, no draft, no polling timer, and a
  new epoch, so an answer of the previous building that lands late is dropped - a read or a write). A 404 is weighed by the picked
  building's own seat in `me` (`committee.buildings`), not by the top-level keys, which are the first building's.
* `committee-mode.ts`: hands the picked building to the part. A drawing's `me` is now the frame's latest: a part that asked for `me`
  again used to read the one its drawing began with, so a right taken back read "not available on this phone" instead of leading to the
  building's home, and an approval taken back left that sentence on the screen after the phone was approved again.

No new route, setting, word, style or wire type. The drawn screens did not change; what they list did.

## Behaviour, item by item

| Request | Before | Now |
|---|---|---|
| The list, two buildings, one picked | the values of both | the picked building's |
| An item of the other building | acted on, by the seat in the item's building | the uniform not-found, the same bytes as an unknown id; nothing recorded |
| May change schedules in building A only, building B picked | building A's values | the uniform not-found on all four routes |
| No header (an older page) | the values of all the seats that may | the first seat in the gate's order, as the other committee routes; when that seat may not, the uniform not-found |
| A made-up or malformed id, two values, a building without an open seat | not read | the uniform not-found |
| The same request id under another building | the stored answer again | 409 `request_reused` |

## Security

* One mechanism: the routes ask `gate_committee` for the seat (`test_every_item_route_reads_the_seat_through_committee_modes_own_function`).
* The powers are the picked building's seat's, never the union (`test_a_member_of_two_buildings_changes_schedules_only_where_the_seat_may`
  and its mirror `test_the_right_only_in_the_second_building`). The executor (`services/committee_schedules.seat_problem`) reads the
  recorded membership's own seat again before it touches a schedule, as before.
* Nothing is weakened: every condition of the seat, the phone's kind, the bound, the step, the daily cap and the current value are asked
  as before. `docs/security/TENANTS_RESIDENT_GATE.md` section 15, "The picked building", names these routes now.

## Known limits

* A write-once row stored before the upgrade has the old key: a retry of that same request within its 24 hours is `request_reused`,
  never a second write (as in PICKER's review P2). The page makes a new request id for every press.
* A page loaded before the upgrade keeps running until it is opened again: it names no building on these routes, so it lists the first
  building's values whatever building is picked. The page comes from the same gate, so it is one reload.
* Two cards of one number in the same building, each with a membership: the seat is the first open one in the gate's order, as on every
  committee route (question 2).

## Bundle measurements

Node's gzip per file, as `frontend/tests/unit-resident-2690.spec.ts` measures. The base is the committed build of the 2.75 train
(`smplwise_vms/www-resident` at `50b538b90`).

| | Base | This row | Ceiling |
|---|---|---|---|
| The page's entry (script and style) | 43,394 | 43,396 | 45,056 |
| `committee-mode` | 10,707 | 10,720 | 12,288 for one part |
| `committee-schedules` | 6,473 | 6,517 | 12,288 for one part |
| All committee parts | 17,180 | 17,237 | 18,432 |

RESIDENT-FRAME-REDRAW-2760 moves the patch function into the entry: the train measures the two rows together.

## Tests

"Server" is the test server, "PC" the workstation (through its heavy-job queue, except where it says "directly").

| Run | Where | Result |
|---|---|---|
| Red: the server file and the unit spec at `5e05e738c` (tests, no code) | Server | the server file: 12 of its 13 tests listed as failed (the run printed no count; `test_a_request_is_recorded_as_the_picked_buildings_membership` was not listed); the unit spec: 7 failed, 1 passed |
| The server file at `6a9ab8a6c` | Server | 9 failed: the sweeps of refusals passed the gate's own limit of writes per device and hour, so 429 stood where the seat's answer was expected. Fixed in the test only (`8d1665558`: every sweep starts an hour on) |
| Green: the server file (13) and `test_tenants_committee_schedules_ui_guards_2750.py` (8) at `8d1665558` | PC | 21 passed |
| Green: the new unit spec at `6a9ab8a6c` | PC, directly | 8 passed |
| All `unit-resident-committee*` specs and `unit-resident-2690.spec.ts` with the bundle built here (its ceilings included) | PC | 93 passed |
| The evidence spec on the built page: phone 360 x 640, phone 412 x 915, tablet 1024 x 768 | PC | 12 passed |
| `eslint` on the two sources and the two specs (the repository's settings ignore the config file); `vite build -c vite.resident.config.ts` | PC | clean; built |
| `tsc --noEmit -p tsconfig.tests.json` | PC | clean (a first run was cut at its 10-minute limit on the busy workstation; this is the second) |
| Neighbours: `test_tenants_gate_attacks_2690.py` 76, `test_tenants_committee_schedules_2740.py` 66, `..._building_picker_2750.py` 15, `..._schedules_ui_2750.py` 9, `..._schedules_relay_ack_2750.py` 10, `..._mode_2740.py` 49, `test_tenants_committee_2740.py` 28, `..._changes_list_2740.py` 2, `..._stepup_2740.py` 12, `test_tenants_gate_2690.py` 46, `test_tenants_core_2690.py` 45 | PC | 358 passed, 0 failed |
| At `e01323091`, after the release gate there ended: `lint_backend.py --strict`; the server file and the guards file | Server | 0 findings; 21 passed |
| At `e01323091`, on the page built there: the same unit specs; the row's evidence spec; the existing `evidence-resident-committee-schedules-2750.spec.ts` | Server | 93, 12 and 27 passed |
| The branch's entry check at `e01323091` | Server | ok (`tsc` ok; its backend part skipped by its own rule) |
| `e01323091` merged with `origin/pilot/TRAIN-2760` (`b2c592739`; a trial merge, not committed): all `unit-resident*` specs on the page built from it, and the row's evidence spec | Server | no conflict; 135 and 12 passed |

### What the evidence spec shows

`docs/design/evidence/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760/`, three sizes each: 1 - building A's values (two); 2 - building B's one
value after the pick, with no draft of building A; 3 - the review before sending in building B; 4 and 5 - the same two screens in English.
The page's header names the picked building in each. Checked beside the pictures: no scrolling either way, controls at least 44 px, no CSP
refusal, the building named on every request, building A's list landing late and not drawn, and a right held in one building only.

### Mutants

Each was applied to the working tree, the row's own file was run, and the file was restored (all on the PC).

| Mutant | Result |
|---|---|
| F1 a late list is not dropped | 1 failed - killed |
| F2 the part's owner does not name the building | 1 failed - killed |
| F3 a 404 is weighed by the top-level powers | 3 failed - killed |
| F4 the list names no building | 7 failed - killed |
| F5 a write names no building | 2 failed - killed |
| F6 a drawing's `me` is a snapshot | 2 failed - killed |
| F7 committee mode does not hand the building over | 6 failed - killed |
| F8 a late write's answer is not dropped | 1 failed - killed |
| B1 `can.schedules` of the seat not asked | 3 failed - killed |
| B2 the item's building not compared with the seat's | 3 failed - killed |
| B3 the write-once key without the building | 1 failed - killed |
| B4 the body read before the seat | 8 failed - killed |
| B5 the kind of phone not asked (with the browser test of `test_tenants_committee_schedules_2740.py`) | 1 failed - killed |

### NOT_RUN

* The server's tests of this row merged with the 2.76 train, and the train's full gate.
* A real phone; the lab.

## Merge notes

* `git merge-tree` of this branch with `pilot/RESIDENT-FRAME-REDRAW-2760`, `pilot/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750` and
  `pilot/TRAIN-2760` (at `483a6a2fe`; again at `b2c592739`): no conflict. FRESH-READ and WIDEN-RELAY-ACK change the executor and the operator's board, not the
  gate's routes and not the page's part. FRAME-REDRAW leaves `committee-mode.ts` and `committee-schedules.ts` alone.
* `pilot/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750` conflicts in `frontend/src/tenants/committee-items-api.ts` with the base
  itself, with or without this row (the train already resolved it).
* The train's own fix in `committee-mode.ts` (`1dfdee190`, `another()`: the section is kept when the picked building's membership ends)
  goes with this row: it calls the same `reset()`, which resets this part, and the part also starts anew by its own owner id.
* Likely near misses: `docs/security/TENANTS_RESIDENT_GATE.md` (a paragraph added after "The picked building"), and in
  `committee-mode.ts` the `me` of `paint()` and the call of `renderSchedules`.
* Sizes measured on that trial merge: the entry 44,076 of 45,056, the committee parts 16,853 of 18,432.

## Rollback

Revert `6a9ab8a6c`. No data changes; a write-once row written with the new key is ignored by the old code.

## Questions (built on the recommendation, first option)

1. The review screen before sending a schedule change.
   a. (built) The page's header names the picked building, as on every committee screen; the review screen itself is unchanged. A small
      row of its own may add the line "Building: <name>" that a message, an answer and a payment decision already carry for a member of
      two or more buildings (about 60 B gzip in the part; new pictures).
   b. Add the line in this row.
   c. Leave it without the line for good.
2. One number with two cards in the same building, where only the second card's membership may change schedules.
   a. (built) The first open seat in the gate's order decides, as for payments and messages; the phone never showed the row in this case.
   b. Ask every seat of that building and take the one that may - for these routes and the payment routes together, in a row of its own.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760`:

* `status`: `REVIEW`
* `commit`: `6a9ab8a6c`
* `evidence` (one line): `["docs/changes/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760.md", "docs/design/evidence/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760/", "docs/security/TENANTS_RESIDENT_GATE.md section 15"]`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `6a9ab8a6c`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760.md", "docs/design/evidence/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_items_picked_building_2760.py`,
  `frontend/tests/unit-resident-committee-items-picked-2760.spec.ts`, `frontend/tests/evidence-resident-committee-items-picked-2760.spec.ts`
  (config `frontend/playwright.resident-committee-items-picked.config.ts`), and the bundle test in `frontend/tests/unit-resident-2690.spec.ts`
