# TENANTS-COMMITTEE-BUILDING-PICKER-2750 - committee mode: a member of two or more buildings picks the building (Tenant Relations 1B)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-BUILDING-PICKER-2750`, from `pilot/TENANTS-COMMITTEE-PHOTOS-PHONE-2750` (its code head `24bce9bb8`; its final head merged in before the push) |
| Card | `management/tasks/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md` (registered BACKLOG in `18d6f8662`, branch `pilot/TRAIN-2740-REGISTRY`) |
| Commits | tests first `da8e53369`; code `aaf73c195`, `1b8d3e81b` (the focus after an answer), `fedf8dedf` (the type through `api.ts`), `5841d706b` (a name's own direction); test fixes `ab11a28c9`, `c349a89c5`; the PHOTOS row's head merged in `27b9668ce`; this note and the evidence images in the commit after `5841d706b` |
| Status | REVIEW (branch runs below; the release gate is the proof) |
| Migration | None |
| Next step | independent security review (a gate change: the edge reads one more header), then the 2.75 train after the MODE and PHOTOS rows |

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

**Tests changed**: the MODE row's exact `me` expectation now includes the one-building list
(`test_me_carries_committee_only_for_a_members_phone_and_the_request_is_written_once`); the PHOTOS row's source guards pin the picked
building too: the picture door (`ctx.api.image(path, named())`), the `registry.ts` signature (`image(path: string, building?: string)`)
and the `app.ts` pass-through (`image: (p, b) => api.image(p, b)`). Its unit file is otherwise unchanged.

`docs/security/TENANTS_RESIDENT_GATE.md` section 15: a paragraph "The picked building".

## Security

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

| | base (the PHOTOS row, `24bce9bb8`; measured in the red run) | this row (`5841d706b`) | ceiling |
|---|---|---|---|
| entry (script and style, gzip) | 40,878 B | 40,961 B (+83) | 43,008 B (42 KiB); headroom 2,047 B |
| committee part (gzip) | 8,443 B | 8,884 B (+441) | 12,288 B a part, 16,384 B all parts |

The entry gains only the header of the picked building in the gate client; the picker, its state and its word are in the committee
part.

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

## Not run

* Nothing of this row ran on the PC (the coordinator moved heavy runs to the test server; my waiting PC jobs were stopped before
  they started).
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
2. Four or more buildings.
   a. (built) A list to choose from (`select`), so the names stay readable at 360 px.
   b. The segmented control on two rows.
3. `me` lists the buildings even for one building.
   a. (built) Yes, always (the page names the building on every request, even with one); the picker shows from two.
   b. Only for two or more.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-BUILDING-PICKER-2750`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-BUILDING-PICKER-2750 (from TENANTS-COMMITTEE-PHOTOS-PHONE-2750,
  its head merged in), tests first da8e53369, code aaf73c195/1b8d3e81b/fedf8dedf/5841d706b; test server through slotb: red at
  da8e53369 - unit file does not load (no pickedOf), evidence 9 failed of 9, server 10 failed; green - server at c349a89c5: lint 0,
  this row 9 passed, with MODE and 17 neighbours 1095 passed; page at 5841d706b: eslint and tsc clean, build passed, unit 61 passed,
  evidence 30 passed at 360x640, 412x915 and 1024x768 (--workers=4). Bundle: entry 40,961 B gzip of 43,008 (headroom 2,047),
  committee part 8,884 B gzip. Gate: one more request header (X-Gate-Committee), uniform 404 for a building without a membership. No
  migration. Change note docs/changes/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-BUILDING-PICKER-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `5841d706b`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md", "docs/design/evidence/TENANTS-COMMITTEE-BUILDING-PICKER-2750/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_building_picker_2750.py`,
  `frontend/tests/unit-resident-committee-picker-2750.spec.ts`, `frontend/tests/evidence-resident-committee-2740.spec.ts` (the describe
  `TENANTS-COMMITTEE-BUILDING-PICKER-2750`; config `frontend/playwright.resident-committee.config.ts`), and the bundle test in
  `frontend/tests/unit-resident-2690.spec.ts`
