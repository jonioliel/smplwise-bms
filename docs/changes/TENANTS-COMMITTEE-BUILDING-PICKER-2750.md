# TENANTS-COMMITTEE-BUILDING-PICKER-2750 - committee mode: a member of two or more buildings picks the building (Tenant Relations 1B)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-BUILDING-PICKER-2750`, from `pilot/TENANTS-COMMITTEE-PHOTOS-PHONE-2750` (its code head `24bce9bb8`; its final head merged in before the push) |
| Card | `management/tasks/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md` (registered BACKLOG in `18d6f8662`, branch `pilot/TRAIN-2740-REGISTRY`) |
| Commits | tests first `da8e53369`; code `aaf73c195`, `1b8d3e81b` (the focus after an answer), `fedf8dedf` (the type through `api.ts`), `5841d706b` (a name's own direction); test fixes `ab11a28c9`, `c349a89c5`; the PHOTOS row's head merged in `27b9668ce`; this note and the evidence images `c3d183a6c` |
| Security review | `private/review/REVIEW_COMMITTEE_PHOTOS_PICKER_2750_2026-12-20.md`: APPROVED WITH FIXES (P1 Medium, P2 Low, P3 tests, P4/P5 information). The fixes: the PHOTOS row's fixed head merged in `3bdf5bd97`; tests first `144b50520` (guard fix `046c02287`); code `9175b531a`; this note, the new evidence images and the runs in the commits after it |
| Status | REVIEW (branch runs below; the release gate is the proof) |
| Migration | None (the write-once key's new shape needs none: see "Security") |
| Next step | the 2.75 train after the MODE and PHOTOS rows |

## What changed

**The gate** (`smplwise_vms/backend/smplwise/services/tenants/`):

* `gate_app.py`: the edge reads `X-Gate-Committee` (the building a member's phone picked) into the request's own `GateCtx.committee`,
  exactly as it reads the link header: `None` without it, the value when it is sent once, `""` when it is sent more than once (a value
  that names no building). It is never passed on as a header: the inner app's header list is unchanged. `request_ctx` gives the
  committee routes the context.
* `gate_committee_store.py`: `place(conn, device, cards, building=None)` walks only the cards of the given building (the picked one);
  without a building it is the first seat in the gate's order, as before. `places(...)` gives one place per building where the session
  has a committee place now (`on`, `ask` or `pending`), in the gate's order of the cards (building name, unit label).
* `gate_committee.py`: `_picked(request)` - the building named by the request; a value of another shape than a building id
  (`[A-Za-z0-9_-]{1,64}`) or more than one value is `""`, which matches no card. Every route's seat (`_seat`, `_open`), the phone's request
  (`POST /api/c/device`) and the day's-cap note read the place in the picked building on every request. `me_view` adds `buildings`
  (each with its id, name, state, capacity and powers); its top-level keys stay those a request that names no building gets, so an older
  page reads `me` as before.
* `wire/tenants_resident.py`: `ResidentCommitteeBuilding` and `ResidentCommittee.buildings` (default empty);
  `frontend/src/api/generated/wire-tenants-resident.ts` regenerated (`scripts/gen_wire_types.py`).

**The residents' page** (`frontend/src/resident/`):

* `api.ts`: `get`, `send` and `image` take an optional building and send it as `X-Gate-Committee` - only on a committee route (`c/...`)
  and only an id of the gate's shape (anything else throws and sends nothing). `registry.ts` and `app.ts` pass it through.
* `committee-mode.ts`: the part keeps the gate's list and the picked building in memory (`pickedOf`: the picked one while the gate lists
  it, else the first). Each of its three gate doors (`load`, `write`, the photo) names it. With two or three buildings the committee home
  and the approval screens show a segmented picker under the title (the page's own `seg` control, a building's name cut with an ellipsis
  when it is long); with four or more, a list to choose from (`select`). A name keeps its own direction (`dir="auto"`): a Hebrew name on
  the English page reads right to left and is cut at its end. Another building starts again from its home with nothing of the
  previous one (its answers, its drafts, its photos), like another person; the focus stays on the picked building. One building: no
  picker. A building the gate no longer lists (a membership that ended, suspended, committee mode off) is dropped at the next answer:
  the committee not-found asks for `me` again and the first building is used. An older gate that lists no buildings: no building is
  named and the gate serves its first seat.
* Words: "Building" (the picker's name), Hebrew and English.

**After the security review** (P1-P3; the fixes in `9175b531a`):

* P2 - `gate_committee.py` `_once(p, name, item)`: the write-once route key of every committee write names the seat's building
  (`c.device:<building>`, `c.reply:<building>:<inquiry>` and `c.close:...`, `c.charge:<building>:<row>`, `c.message:<building>`);
  `gate_app.write_once` says so. The same request id under another building is `request_reused`: never the other building's stored
  answer (also after that membership ended), never a second building's request skipped as a replay of the first.
* P1 - the page says which building every screen acts in:
  * the page's header names the picked building and its units (`registry.ts` `Section.heading`, asked by `app.ts` after the section
    drew its screen; `section-committee.ts` passes `committee-mode.ts` `committeeHeading`); with one building it is that building, and an
    older gate that lists none keeps the header as before;
  * the picker shows every name whole: the segmented buttons wrap a long name (no ellipsis, no `title` needed); four or more buildings
    are the picked building's full name as a button that opens the list of all the full names in place of the screen, four a page,
    instead of a `select` that cuts them (`aria-expanded`, the focus stays on the button);
  * the confirmation of a message to the whole building, an answer to an inquiry and a payment decision carry a line "Building: <full
    name>" (`data-where`, the name in its own direction) for a member of two or more buildings.
* P3 - tests for the surviving mutations (below).

**Tests changed**: the MODE row's exact `me` expectation now includes the one-building list
(`test_me_carries_committee_only_for_a_members_phone_and_the_request_is_written_once`); the PHOTOS row's source guards pin the picked
building too: the picture door (`ctx.api.image(path, named())`), the `registry.ts` signature (`image(path: string, building?: string)`)
and the `app.ts` pass-through (`image: (p, b) => api.image(p, b)`). Its unit file is otherwise unchanged.

`docs/security/TENANTS_RESIDENT_GATE.md` section 15: a paragraph "The picked building".

## Security

* After the review: the write-once key of a committee write names the building (P2). A write-once row stored before the upgrade has
  the old key: a retry of that same request within its 24 hours is `request_reused`, never a second write and never a replay; the phone
  shows the generic refusal and the member reads the screen again. No migration.
* After the review: every screen that acts names its building (P1): the header, and in full on the message confirmation, an answer and
  a payment decision. The inquiry's close is a step of the conversation screen, under the header that names the building.
* Information (P4): the building's internal id now reaches a member's phone, only for buildings where the phone has a place; it is
  not a capability (the gate compares it with the session's own cards only) and the page keeps it in memory only. (P5): `/api/me`
  reads the place once per building of the cards, bounded by the cards of one number; not a security matter. Both recorded, no change.
* The membership in the picked building is checked on every request, under every condition of the seat (module, gate, the building's
  committee mode, an active membership of a card of that building, this phone approved there). Only the session's own cards count: a
  building is never taken from the request alone.
* One answer for "no": a building of the same number without a membership, a made-up id, an id of another shape and two values are the
  gate's uniform not-found on all 14 committee routes, byte for byte (`test_a_building_without_a_membership_is_the_uniform_not_found`),
  as every other "no" of committee mode. There is no fallback to another building's seat when a building is named.
* No existing check is weakened: the seat function is the same, filtered by building; a request without the header is served exactly
  as before; the inner app receives the same headers as before.
* Each building needs its own approval of the phone, and asking for one is that building's request (its member, its activity row).
* What a member does in a building is recorded as that building's membership (opened_by, the reply's author reference, the activity
  row's building).
* Stated plainly: `me` tells a member's phone the names of the buildings where it has a place - names it already sees on its cards.

## Bundle measurements

Measured with zlib gzip per file, as `frontend/tests/unit-resident-2690.spec.ts` does (`npm run build:resident`):

| | base (the PHOTOS row, `24bce9bb8`; measured in the red run) | this row (`5841d706b`) | after the review (`9175b531a`, with the PHOTOS row's fixes) | ceiling |
|---|---|---|---|---|
| entry (script and style, gzip) | 40,878 B | 40,961 B (+83) | 41,150 B | 43,008 B (42 KiB); headroom 1,858 B |
| committee part (gzip) | 8,443 B | 8,884 B (+441) | 9,364 B | 12,288 B a part, 16,384 B all parts |

The entry gains only the header of the picked building in the gate client and, after the review, the frame's question for the drawn
section's building (`heading`); the picker, the list of four or more, the building line, the state and the words are in the committee
part. (The PHOTOS row's fixes alone: entry 41,009 B, part 8,487 B.)

## Tests

All runs on the test server, each heavy command through `slotb` (Playwright with `--workers=4`, Node 24, the server's virtual
environment for the server's tests), from detached checkouts of the pushed branch. Times are the server's clock (UTC).

**Red first** (19.12, the tests-only commit `da8e53369`, the code not yet written):
* `npm run build:resident` passed (the base sizes above).
* Unit `tests/unit-resident-committee-picker-2750.spec.ts`: red - the file cannot load: `committee-mode` does not export `pickedOf`
  (no test of it ran).
* Evidence `-g "BUILDING-PICKER"`: 9 failed of 9 (the three tests at 360x640, 412x915 and 1024x768): no picker.
* The server's tests (`test_tenants_committee_building_picker_2750.py` and `test_tenants_committee_mode_2740.py`, run again 23:54 with
  the summary line): 10 failed, 19 passed - all 9 of this row (no `buildings` in `me`; a building without a membership answered 200
  instead of the uniform not-found; the seat of the first building served for the second) and the MODE row's exact `me` expectation.

**Green**:
* The server's code at `c349a89c5` (23:30-00:11; the later `5841d706b` changes only `frontend/src/resident/committee-mode.ts`):
  `scripts/gate/lint_backend.py --strict`: 0 findings, exit 0. This row's file alone: 9 passed. This row's file with the MODE row's and
  17 neighbours (`test_tenants_committee_2740`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_link_2690`,
  `test_tenants_answers_a_2690`, `test_tenants_multi_unit_2700`, `test_tenants_inquiries_2690`, `test_tenants_payments_2690`,
  `test_tenants_messages_2690`, `test_tenants_privacy_2690`, `test_tenants_privacy_on_behalf_2710`, `test_tenants_file_2690`,
  `test_wire_consumption_2450`, `test_wire_routers_b_2450`, `test_wire_routers_c_2470`, `test_wire_routers_d_2470`,
  `test_wire_routers_e_2480`, which include the generated wire file's `--check`): 1095 passed.
* The page at `5841d706b` (20.12 00:01-00:03): eslint on the four changed sources: exit 0; `tsc --noEmit -p tsconfig.tests.json`:
  exit 0; `npm run build:resident`: passed. Unit: 61 passed - `unit-resident-committee-picker-2750.spec.ts` (4),
  `unit-resident-committee-photos-2750.spec.ts`, `unit-resident-committee-2740.spec.ts`, `unit-resident-2690.spec.ts` with
  `SW_RESIDENT_BUNDLE` (the residents' page budget and the bundle guards on the built bundle), `unit-resident-answers-a-2690.spec.ts`,
  `unit-resident-payments-2690.spec.ts`. Evidence, the whole committee config (`playwright.resident-committee.config.ts`): 30 passed -
  the MODE row's 5 tests, the PHOTOS row's 2 and this row's 3, each at 360x640, 412x915 and 1024x768. Every committee screen fits the
  window without scrolling, every control at least 44 px, no CSP refusal, no phone number.
* The same page checks passed at `c349a89c5` too (unit 61, evidence 30). Before it, at the merge `27b9668ce`: unit 60 passed and 1 failed
  (the PHOTOS row's guards of `registry.ts` and `app.ts`, fixed in `c349a89c5`), evidence 29 passed and 1 failed (this row's first test at
  412x915; its message was not kept - the cause is inferred, not seen: the next step ran before the home's answer after "back"; the test
  now waits for that answer, and it passed in both runs after).

Evidence images (new, 12): `docs/design/evidence/TENANTS-COMMITTEE-BUILDING-PICKER-2750/` - `p5-two-buildings`,
`p6-picked-building`, `p7-building-ask-en` (a building waiting for approval, English, a Hebrew name kept in its own direction),
`p8-four-buildings` (the list), each `-phone-360`, `-phone-412` and `-tablet`, from the `5841d706b` run. The MODE and PHOTOS rows'
images were not rewritten. The pictures are drawn by the browser for the test.

**After the security review** - on the PC through `run_heavy` (the test server was closed to new work while the 2.74 gate ran),
Node 24, Playwright `--workers=2`, 20.12 03:59-05:21 (local time):
* Red at the tests-only commit `046c02287` (the review's tests on the merge `3bdf5bd97`; an export of that commit):
  * this row's server file: 2 failed, 13 passed - both P2 scenarios: an answer of building B replayed under building A with B's stored
    conversation (200 instead of 409 `request_reused`), and building B's approval request answered with building A's stored
    `{"state":"pending"}` (200 instead of 409). The four P3 server tests (R9, R6, C4, E3) pass on the base: they pin code that was
    already right, and kill the review's surviving mutations (below).
  * the new unit file `tests/unit-resident-committee-picker-review-2750.spec.ts`: 5 failed of 5 - four cannot draw committee mode
    without a browser on the base (its `redraw` used `instanceof HTMLElement`; the fixed `redraw` reads the focus without browser
    globals), the fifth on the guards (`Section.heading` absent). The behaviour each of the four checks is shown by the mutations below.
  * evidence `-g "BUILDING-PICKER"`: 15 failed of 15 (this row's five tests at the three sizes): the choices' names cut, the header
    still the first card's building, a `select` for four buildings, no building line.
* Green at `9175b531a`: this row's server file 15 passed; with the MODE row's file and the 17 neighbours: 1100 passed, 1 skipped (34 min
  on the PC). eslint on the four changed page sources exit 0; `tsc --noEmit -p tsconfig.tests.json` exit 0; `npm run build:resident`
  passed (sizes above). Unit: 71 passed - the new file (5), `unit-resident-committee-picker-2750.spec.ts` (4), both PHOTOS files, the
  MODE file, `unit-resident-2690.spec.ts` with `SW_RESIDENT_BUNDLE` (the residents' page budget on the built bundle),
  `unit-resident-answers-a-2690.spec.ts`, `unit-resident-payments-2690.spec.ts`. Evidence, the whole committee config: 36 passed (the
  MODE row's 5 tests, the PHOTOS row's 2 and this row's 5, each at 360x640, 412x915 and 1024x768).
* `scripts/gate/lint_backend.py --strict` on the PC (ruff 0.17.5 of the PC's Python 3.12): 0 findings, exit 0, after the mutations
  were restored.
* Mutations, each applied to the green tree, its test run, then restored (`git checkout`) - all killed:
  * P2, the write-once key without the building - `c.device`: `test_the_same_request_id_under_another_building_is_not_a_replay`
    failed; `c.reply`/`c.close`, `c.charge`, `c.message` each: `test_a_replay_names_its_building_another_building_is_request_reused`
    failed.
  * R9 (`r_charge_rows` reads the first seat): `test_a_demands_rows_and_a_decision_are_the_picked_buildings` and the replay test
    failed. R6 (`r_photo` reads the first seat): `test_a_photo_is_read_in_the_picked_building_only` failed. C4 (`_note_limited` reads
    the first seat): `test_the_days_cap_row_is_the_picked_buildings_member` failed. E3 (the edge passes `x-gate-committee` on to the
    inner app): `test_the_inner_app_never_sees_the_header` failed. Each 1 or 2 failed of 15.
  * FM9 (a picked building that leaves the list keeps its screens - no `reset()`): the new unit file 1 failed of 5.
  * P1, mine: the header keeps the first card's building - unit 1 failed, evidence on a rebuilt bundle 15 failed of 15; the send
    confirmation names no building - unit 1 failed; the payment decision names none - unit 1 failed; the picker's style before the
    review (one line, an ellipsis) - unit 5 passed (style is not drawn in node), evidence on a rebuilt bundle 12 failed of 15.
  * R7 (`_fresh_periods` reads the first seat) is equivalent, as the review says: not run.

Evidence images after the review (checked by eye): `p5`-`p8` rewritten (their screens changed: whole names, the header of the picked
building, the list of four), new `p9-names-differ-at-end` (two buildings whose names differ only at the end; Hebrew),
`p10-message-confirm` (the confirmation names the building), `p11-payment-decision`, `p12-names-differ-at-end-en`,
`p13-message-confirm-en`, each at the three sizes, from the `9175b531a` run on the PC. The MODE and PHOTOS rows' images were not
rewritten (their screens did not change).

## Not run

* Before the review, nothing of this row ran on the PC. After the review, everything ran on the PC (the test server was closed to new
  work for the 2.74 gate); none of the review's fixes ran on the test server.
* The page's other tabs with two buildings' cards (the multi-unit header outside committee mode): unchanged code path (`heading` is
  null there), its evidence spec (`evidence-resident-multi-unit-2700.spec.ts`, the default config with its preview server) not run.
* The server's tests and lint were not run again at `5841d706b`: that commit changes only the page's committee part.
* The test server's entry check and the full release gate.
* A real phone: the evidence runs Chromium at phone sizes with the built bundle and an in-memory gate.
* An English page with four buildings (the list): built with the same `dir="auto"`, not photographed.

## Merge notes

* Stands on `pilot/TENANTS-COMMITTEE-PHOTOS-PHONE-2750`, which stands on `pilot/TENANTS-COMMITTEE-MODE-2740`; merges after both.
* The wire file is generated: after a merge that touches `wire/tenants_resident.py`, run `python scripts/gen_wire_types.py` again.

## Questions (built on the recommendation, first option)

1. Where the picker is.
   a. (built) On the committee home and on the approval screens only; the inner screens (a conversation, a decision) keep their
      building, and "back" leads to the home where the picker is.
   b. In the committee tab's bar on every screen.
2. Four or more buildings (changed after the review, P1).
   a. (built) The picked building's full name as a button that opens the list of all the full names in place of the screen, four a
      page - no name is cut.
   b. A `select` (cuts a long name on a phone; the first build).
   c. The segmented control on two rows.
4. A line that names the building on the screens that act (P1).
   a. (built) Only for a member of two or more buildings; with one building the header says it.
   b. Always.
3. `me` lists the buildings even for one building.
   a. (built) Yes, always (the page names the building on every request, even with one); the picker shows from two.
   b. Only for two or more.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-BUILDING-PICKER-2750`:

* `status`: `REVIEW`
* `evidence` (one line, after the review): `2026-12-20: security review APPROVED WITH FIXES; P1/P2/P3 fixed - PHOTOS fixes merged
  3bdf5bd97, tests first 144b50520/046c02287, code 9175b531a; PC through run_heavy (server closed for the 2.74 gate): red - server file
  2 failed (both P2 scenarios), new unit file 5 failed, evidence 15 failed; green - server file 15 passed, with MODE and 17 neighbours
  1100 passed 1 skipped, lint 0, eslint and tsc clean, unit 71 passed, evidence 36 passed at 360x640, 412x915 and 1024x768; the
  review's mutations R9, R6, C4, E3, FM9 and the P2 key on all four routes killed, and the P1 screens. Bundle: entry 41,150 B gzip of
  43,008 (headroom 1,858), committee part 9,364 B gzip. No migration.`
* `evidence` (one line, before the review, kept): `2026-12-20: branch pilot/TENANTS-COMMITTEE-BUILDING-PICKER-2750 (from TENANTS-COMMITTEE-PHOTOS-PHONE-2750,
  its head merged in), tests first da8e53369, code aaf73c195/1b8d3e81b/fedf8dedf/5841d706b; test server through slotb: red at
  da8e53369 - unit file does not load (no pickedOf), evidence 9 failed of 9, server 10 failed; green - server at c349a89c5: lint 0,
  this row 9 passed, with MODE and 17 neighbours 1095 passed; page at 5841d706b: eslint and tsc clean, build passed, unit 61 passed,
  evidence 30 passed at 360x640, 412x915 and 1024x768 (--workers=4). Bundle: entry 40,961 B gzip of 43,008 (headroom 2,047),
  committee part 8,884 B gzip. Gate: one more request header (X-Gate-Committee), uniform 404 for a building without a membership. No
  migration. Change note docs/changes/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-BUILDING-PICKER-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `9175b531a`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md", "docs/design/evidence/TENANTS-COMMITTEE-BUILDING-PICKER-2750/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_building_picker_2750.py`,
  `frontend/tests/unit-resident-committee-picker-2750.spec.ts`, `frontend/tests/unit-resident-committee-picker-review-2750.spec.ts`
  (with `frontend/tests/helpers/fake-document.ts`), `frontend/tests/evidence-resident-committee-2740.spec.ts` (the describes
  `TENANTS-COMMITTEE-BUILDING-PICKER-2750`; config `frontend/playwright.resident-committee.config.ts`), and the bundle test in
  `frontend/tests/unit-resident-2690.spec.ts`
