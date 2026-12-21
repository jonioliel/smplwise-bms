# RELEASE-2760-TRAIN - the 2.76 train, opened: the committee schedules' fresh read and relay confirmation, and the residents' page drawn in place

Prepared on 2026-12-21. Worktree `C:\cloude\wt-train-2760` (`frontend\node_modules` is a junction to the main checkout, removed only
with `cmd /c rmdir`), branch `pilot/TRAIN-2760`, on `origin/pilot/TRAIN-2750-VERSION-BUMP` `50b538b90` (the 2.75 train at `f28528167`
with its version bump). No rebase, no force, no stash; pushed to `pilot/TRAIN-2760` only. No install, no site or device contact. No
version bump, no `www` build committed, not tagged, not published, no gate started: the lead does those when the other rows are in.

## State and next step

* **In the train:** the registry of five new rows, FRESH-READ-2750, WIDEN-RELAY-ACK-2750, RESIDENT-FRAME-REDRAW-2760, and two train
  fixes (section 4) - the residents' page when the person on it changes, and committee mode when the picked building's membership ends.
* **Waiting to board** (each on its own branch, registered in `5c4f1d912`): TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760,
  HEALTH-SUPPORT-DOC-RULE-2760, TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760, TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760,
  GATE-FLAKY-2760.
* **Next:** the entry check of this head (the watcher runs it after the push); the 2.75 release commit is merged into this train once
  2.75 is published (the 2.75 train went on after `50b538b90`); the waiting rows board on a green entry check of their exact heads.
* **Migration:** none in the train. The next one is 0272 (0271 stays unused, RELEASE-2750-TRAIN question 3a), one row only.

## 1. Contents (merge order)

| # | Row | Branch head | How | Commits in the train |
|---|---|---|---|---|
| 1 | the registry (five rows, their requirements and acceptance tests) | - | commit | `5c4f1d912` |
| 2 | TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750 | `9c11450f5` | cherry-pick -x of its own three commits `90b21f4ce`, `6304b0de3`, `9c11450f5` | `7c89fee6b`, `49d6a5262`, `ad4458e8d` |
| 3 | TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750 | `b2e6a4910` | cherry-pick -x of its own four commits `a0876a7f1`, `576842fe0`, `b88e084e1`, `b2e6a4910` | `dc4df734b`, `d0acf35d1`, `bc0f68d3a`, `d0a95082e` |
| 4 | RESIDENT-FRAME-REDRAW-2760 | `937477d24` | merge `--no-ff` (its base is the 2.75 train at `d91ffac59`) | `7f7337b37` |

Rows 2 and 3 were cherry-picked, not merged: their branches stand on a local scaffold of 2.75 rows, and a merge of their heads
conflicts in `frontend/src/tenants/committee-items-api.ts` (FRESH-READ's question 2a).

## 2. Conflicts and their resolution

**No text conflict in any of the eight steps.** Checked by reading:

* **FRESH-READ, WIDEN-RELAY-ACK.** The four code and test commits are the same patches as on the branches (`git patch-id`). What the train
  has beside them:
  * `services/committee_schedules.py`: the train's coupling fix (`preview_warnings` takes `relay` from `has_relay`). WIDEN asks by the
    same `has_relay`, on the widening's own fresh read: the board's box at the exposure, the exposure and the widening share one rule.
  * `routers/tenants_committee_items.py`: 2.75's `field_error` and `router_store` for the change list - another function than `ItemPatch`.
  * `committee-items-panel.ts`: the time bound's `lang=${dateInputLang()}` (gate run 1 of 2.75) stands in `boundFields`, above the
    confirmation box WIDEN adds.
  * FRESH-READ's `_settle_read` and `carry_out` have no change of the train in them. 2.75's RESET, UNKNOWN and LEFT-ENABLED are the base
    the row was built on.
* **RESIDENT-FRAME-REDRAW**, by the row's own "Merge points":
  * `app.ts`: the train's `leave()`, `newGeneration()`, `heading()` and the body drawn before the header stay; the last line of
    `render()` patches the frame on the page; `main` carries `data-key` (the tab).
  * `section-committee.ts`: `leave`, `heading` and the placeholder's `data-key: 'wait'`, all three.
  * `committee-patch.ts` re-exports `patch.ts`; the train had not changed it.
  * `dom.ts`: PHOTOS' comment and the new `twoStep`.
  * A building picked draws the frame through `rerender()` (`590386ea1`), so the header is patched in place and names it. Pinned now on
    the real frame, not on a stand-in (section 4).
* **One conflict of meaning, found by the evidence, not by git:** FRAME-REDRAW with TENANTS-COMMITTEE-BUILDING-PICKER-2750. When the picked
  building's membership ends, committee mode started with a new section; a frame drawn in place keeps the old one on the page, so no
  answer reached the screen (section 4, finding 2).

## 3. Migration numbering

No migration. The train ends at 0259, as 2.75.

## 4. Train commits

| Commit | What |
|---|---|
| `5c4f1d912` | chore(registry): the five rows of 2.76 with `scripts/project_status.py --write` (PASS). RESIDENT-FRAME-REDRAW-2760 was registered already |
| `a40de4f59` (red) | test(merge): `frontend/tests/unit-resident-person-change-2760.spec.ts`, the real frame and tabs on the mini DOM. Red on `7f7337b37`: **5 failed of 6** |
| `a5040d4b1` (green) | fix(merge): the person on the residents' page changes, and nothing of the previous one stays on the screen (`app.ts`; the rule in `docs/security/TENANTS_RESIDENT_GATE.md`) |
| `65ca55220` (red) | test(merge): the same spec, a seventh case - the membership in the picked building ends; and a late answer of the previous person's phones in the fourth |
| `1dfdee190` (green) | fix(merge): committee mode keeps its section when the picked building's membership ends (`committee-mode.ts` `another()`) |
| this commit | docs(changes): this document |

**Finding 1, the person changes** (the lead's point: nothing of the previous resident on the screen after a change of person, a sign-out
or a new sign-in, and the header always names the right building). With the frame drawn in place, a node outlives a drawing, so the paths
on which the person changes were read one by one:

| Path | Before the fix | Since |
|---|---|---|
| Sign-out, then the first screen | **the phone number the person typed when they signed in stood in the field** | before 2.76 (2.75 has it) |
| The gate says the device was ended (an answer of `me`, or a retry after "no connection") | **the person's page stayed on the screen until the gate answered which building this is** - as long as the page waits for an answer | before 2.76 |
| The same after a retry, then another person signs in on this page | the page's generation did not change, so settings kept the previous person's state (their open screen, their phones) | before 2.76 |
| Another tab of the browser signed another person in, and `me` names them | the frame was patched over the previous person's in place: an open confirm step stayed open, settings kept their phones, and **the messages card on the page stayed at "Loading..."** (its new feed drew into a card that was never on the page) | the first two before 2.76 in part, the card new with FRAME-REDRAW |
| The header with a building picked in committee mode, then another tab, then back | right on every step | - |

**The fix**, all in `app.ts`: `here(me)` - another device than the last one is another person: a new generation, and the frame is drawn
anew; `gone()` - the one way out when the person is gone without a sign-out on this page: a new generation, forgotten in the browser, off
the screen at once, then the building is asked; `newGeneration()` clears the typed number. The three copies of "forget and go to the first
screen" in `boot()`, `enter()` and `refreshMe()` became `gone()`.

**Finding 2, the picked building's membership ends** (new with the two rows together, never published). A member of two buildings is in committee
mode of the second one, and the management ends that membership. The next press gets the gate's not-found, `me` lists one building, and
the page goes back to the first building's committee home - which **stayed at "Loading..." until another tab was opened**. `build()` reset
committee mode with a new section, but the frame on the page is patched now: the old section stayed there and took the new one's looks,
while committee mode drew every later answer into the one that was never on the page. **The fix:** `another()` - another building of the
same person keeps the section and is drawn anew in it, the way `pick()` already did it; both use it now. Found by
`evidence-resident-committee-2740.spec.ts` (3 failed, one per project). The branch ran that spec green on its own base, the 2.75 train at `d91ffac59`, where PICKER was not in yet
(18 cases there, 39 here).

## 5. Checks (real runs)

"PC" = this Windows workstation through `run_heavy.sh` (`.venv` Python 3.12, Node 24); "PC, direct" = a small script in place.

| Check | Where, at | Result |
|---|---|---|
| `unit-resident-person-change-2760` and `unit-resident-frame-redraw-2760`, before the fix | PC, `7f7337b37` + the new spec | the row's 11 passed; the new spec **5 failed of 6** (red) |
| unit specs `unit-resident-*`, `unit-tenants-*`, `unit-i18n-*`, `unit-count-*`, the bundle test against the build below | PC, the fix's first form | **407 passed, 1 failed** of 408: `unit-resident-committee-photos-revoke-2750` pins the order of two lines in `newGeneration()`; the order was put back, no test changed; run again: the next row |
| unit specs `unit-resident-*`, with the bundle test against the build below | PC, `a5040d4b1`; then `1dfdee190` | **126 passed**; **127 passed**, 0 failed |
| the new spec's seventh case before its fix | PC, `65ca55220` | **1 failed**, 6 passed (red) |
| evidence of the residents' page on its build, 7 configs | PC, `a5040d4b1` | **171 passed, 3 failed** of 174: `resident` 60, `resident-frame-redraw` 12, `resident-committee` 36 and **3 failed** (finding 2), `resident-committee-redraw` 6, `resident-committee-schedules` 27, `resident-lang` 18, `resident-inbox` 12 |
| the same, the four configs committee mode is in | PC, `1dfdee190` | **84 passed, 0 failed**: `resident-committee` 39, `resident-committee-redraw` 6, `resident-committee-schedules` 27, `resident-frame-redraw` 12 |
| `tsc` of the app; `tsc` of the tests | PC, the fix's first form; again at `1dfdee190` | exit 0; exit 0, both times |
| eslint on the 22 changed `src` and `tests` files; again on the 3 files the train's own commits changed | PC, the fix's first form; `1dfdee190` | exit 0; exit 0 |
| `unused-exports --enforce` | PC, the fix's first form; `1dfdee190` | exit 0; exit 0 |
| `scripts/gate/lint_spec_waits.py --new-since 50b538b90` | PC, direct | 0 findings in 5 files |
| the committee's backend tests, 11 files (`test_tenants_committee_*`: fresh read, widen, relay ack, schedules, UI, UI guards, 2740, picker, changes list, mode, step-up) | PC, the train's backend (unchanged since `d0a95082e`) | **225 passed, 0 failed, 0 skipped** |
| the backend tests of the residents' gate, 6 files (`test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_gate_pair_hold_alert_2750`, `test_tenants_gate_pair_resume_2730`, `test_gate_build_resident`, `test_gate_always_run`) | PC, `483a6a2fe` | **180 passed, 0 failed, 2 skipped** (`test_gate_build_resident`: the gate engine's process groups need Linux) |
| ruff on the two services / routers and the two new test files | PC, direct | clean |
| `scripts/gen_wire_types.py --check`; `scripts/api_inventory.py` | PC, direct | exit 0; the inventory unchanged |
| `scripts/design_ratchet.py` | PC, direct | no count above the baseline |
| `scripts/project_status.py --write` | PC, direct | PASS, 1124 tasks, 1240 requirements |
| evidence of the operator's committee screens on a build and preview of the train: `evidence-tenants-committee-2740` 18, `-items-2750` 13, `-stepup-2740` 9, `-widen-relay-ack-2750` 10 | PC, `1dfdee190` | **50 passed, 0 failed, 4 skipped** (the English cases run on desktop only, by the specs) |
| vite build of the operator app, `build:resident` (neither committed) | PC, `1dfdee190` | exit 0; exit 0 |

**The residents' page** (gzip, as `unit-resident-2690.spec.ts` measures it; the build of `npm run build:resident`, not committed):

| | 2.75 (`50b538b90`'s `www-resident`) | This train | Ceiling | Left |
|---|---|---|---|---|
| Entry js | 39,757 | 40,442 | | |
| Entry css | 3,637 | 3,637 | | |
| **Entry** | 43,394 | **44,079** (+685) | 45,056 | **977** |
| `committee-mode` | 10,707 | 10,326 | 12,288 | 1,962 |
| `committee-schedules` | 6,473 | 6,474 | 12,288 | 5,814 |
| Committee parts together | 17,180 | 16,800 | 18,432 | 1,632 |
| `lang-ar` / `lang-ru` | 10,706 / 11,488 | 10,706 / 11,488 | 16,384 each | |

No ceiling was changed: the entry's 44 KiB is the owner's (21.12) and is in the spec since `8fe0cdfe4`. RESIDENT-FRAME-REDRAW measured
+631 on its own base; the train's fixes are the rest. The rows that still board have 977 B of the entry between them.

**Mutants of the first fix** (`unit-resident-person-change-2760`, each alone in `app.ts`, the file put back after each; the control passed):

| Mutant | Result |
|---|---|
| another person: no new generation | survived the first six cases; killed since `65ca55220` (the late answer of the previous person) |
| another person: the frame patched in place | killed (2 cases) |
| the person stays while the building is asked | killed (2 cases) |
| the typed number stays | killed (1 case) |
| neither `gone()` nor `here()` starts a new generation | killed (1 case) |

The second fix's mutant is the red commit itself.

## 6. NOT_RUN

* **The entry check** of the train's head on the test server: the watcher
  starts it by itself after the push, when the 2.75 gate is over (`~/smplwise-results/push_status.json`, `pilot/TRAIN-2760`).
* **The release gate of 2.76** (the lead starts it when the rows are in): the full backend, unit, evidence and pixel suites. Nothing in
  this document ran on the test server: the 2.75 gate held it while the train was built.
* **The backend tests beyond the files named above.** Command on the server: `cd smplwise_vms/backend && ~/smplwisebms/.venv/bin/python -m
  pytest -o addopts= -q tests/test_tenants_*.py`.
* **The rows' own evidence on the server** (the pictures are rendered on the PC only; no picture of this train is committed, no baseline
  changed).
* **A real phone and a real gate.** The two findings are pinned on a small document and in Chromium against an in-memory gate.

## 7. Registry lines (for the lead; only the new rows were written into `management/*.json`)

* `TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750`: `status` BACKLOG -> **REVIEW**; `commit` `9c11450f5` (branch head); `evidence` += its note's
  line, and `2026-12-21: cherry-picked into pilot/TRAIN-2760 as 7c89fee6b, 49d6a5262, ad4458e8d (RELEASE-2760-TRAIN); boards 2.76, not
  2.75`. Test catalog `AT-...-1`: NOT_RUN until the 2.76 gate.
* `TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750`: `status` -> **REVIEW**; `commit` `b2e6a4910`; `evidence` += its note's line, and
  `2026-12-21: cherry-picked into pilot/TRAIN-2760 as dc4df734b, d0acf35d1, bc0f68d3a, d0a95082e; boards 2.76, not 2.75`. Test catalog:
  NOT_RUN until the 2.76 gate.
* `RESIDENT-FRAME-REDRAW-2760`: `status` -> **REVIEW**; `commit` `937477d24`; `evidence` += its note's line, and `2026-12-21: merged into
  pilot/TRAIN-2760 at 7f7337b37 (no text conflict); the train's a40de4f59 and a5040d4b1 make the change of person draw the page anew,
  65ca55220 and 1dfdee190 keep committee mode's section when the picked building is gone; the entry 44,079 B gzip of 45,056 (the owner's ceiling of 21.12)`. Test catalog: NOT_RUN until the 2.76 gate.
* `RELEASE-2760-TRAIN` is not a registered row (as `RELEASE-2750-TRAIN` was not at this stage).
* After editing: `python scripts/project_status.py --write` and commit the regenerated views.

## 8. Questions (built as recommended)

1. **2.75 has two of the findings of section 4.** After a sign-out the first screen shows the phone number that was typed, and a device the
   gate ended keeps the person's page on the screen until the gate answers. 2.75's gate was running while this was found.
   Finding 2 is not in 2.75 (its frame is drawn anew on every `me`).
   a) They go out with 2.76 (recommended: they need the same phone in another person's hand, nothing is sent to anyone, and 2.74 has them
      too);
   b) a small 2.75.1 with `app.ts`'s fix only, right after 2.75.
2. **The typed number after a sign-out.** a) Cleared (built, recommended: the first screen is the next person's); b) kept, for the person
   who signs in again on their own phone.
3. **The room left in the entry for the rows that still board: 977 B.** a) A row that needs more moves code into a part of its own (the
   committee rows' code already is one) (recommended; the lead's word: the ceiling is not raised); b) the download page (`/d`, about 4 KB)
   becomes a part of its own, a row of its own (FRAME-REDRAW's question 1b).
