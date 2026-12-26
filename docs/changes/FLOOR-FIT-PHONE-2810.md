# FLOOR-FIT-PHONE-2810 - two tests that could turn the gate red without a fault in the product

Found on 24.12, while COUNT-BY-TYPE-2810 and STATION-SAME-NAME-2810 were checked. Base: `pilot/TRIAL-2810` at `3eb50b4b86`. Target
release: 2.81. Tests only: no file of the product changes.

## 1. The states of the floor step on a phone ran out of time

`evidence-tenants-floor-fit-by-height-2750.spec.ts`, "loading, an error, no buildings and an empty floor never scroll, at every size",
Hebrew and English, the phone project. It failed on the unchanged `release/2800-all` too.

**The reason is the test.** One test opened the screen anew for every state at every size: 6 sizes x 4 states = 24 loads on the phone
project (12 on the tablet, 8 on the computer) against the one limit of 60 seconds. In the full gate of 2.80 it took 33.7 and 37.6
seconds, the longest two of the file; on a busy machine 24 loads pass the limit, at whatever load happens to be the last.
After the change the slowest test took 32.1 of its 60 seconds on a server held to two cores, with four loads in it in place of 24.

**The change.** One test for each size, as the first group of the file already is: 4 loads each, and the sizes run side by side. The
same states are measured at the same sizes and with the same assertions. No limit was made longer. A failure now names its size.

## 2. The generation fence of WisKey

`test_wiskey_m12_s3_maintenance.py`, `test_the_fence_is_held_across_the_callers_start_up_commit[commit]`, failed in one wide run.

**The reason is the test.** `generation_fence()` gives up after `FENCE_WAIT_S` (2 seconds) with `generation_fence_busy`, as it should.
The thread that plays Native asked once. When the machine needed longer than that to end the transaction (5.1 seconds in the run that
failed), the thread was gone before the fence was free, and the test waited for nobody.

**The change.** The thread asks again after a refusal, and the limit is 0.05 seconds in this test, so that Native is refused at least once
in every run: the test now sees the refusal while the transaction is open, in place of a wait of half a second in which nothing happened.
`test_an_arx_decision_writer_waits_for_natives_commit_fence` had the same weakness (its writer gave up after 2 seconds) and is corrected
with it. The limit itself stays pinned by `test_wiskey_rc7_adopt_2331.py`. The waits of 30 seconds end with the thread; they only end a
hang.

## Verification

All of it on the test server, which was busy (a load of 13 to 30). The base is `3eb50b4b86`.

| What | On | Result |
|---|---|---|
| "loading", 20 times in a row, two cores, the built site | `7b00f2290f` | 440 passed, 880 skipped (a size runs in its own project only), none failed |
| the fence tests in a scratch copy where the transaction is made 2.5 seconds long | the base | 3 failed, as they should |
| the same scratch copy with the change | `7b00f2290f` | 4 passed |
| the fence tests 20 times, four processes at once on one core | the base and `7b00f2290f` | passed on both: load alone did not bring the fault back, only the longer transaction did |
| `test_wiskey_m12_s3_maintenance.py`, the whole file | `7b00f2290f` | passed, one skipped |
| the old test on a server that does nothing else, its steps measured | the base | passed, and its two tests took 58 seconds side by side, with 60 allowed for each |
| the old test on two cores, 4 times in both languages | the base | 8 failed, all out of time: a part had not been drawn yet |
| "loading" against the development server, 10 times, where it was first seen | `7b00f2290f` | 240 passed, 200 skipped, none failed |
| `evidence-tenants-floor-fit-by-height-2750.spec.ts`, the whole file, three sizes | `7b00f2290f` | 58 passed, 104 skipped, none failed |
| types, ESLint of the changed file, ruff, the design and the translation ratchets, the build | `7b00f2290f` | clean |


## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "FLOOR-FIT-PHONE-2810", "title": "Two tests that failed on a busy machine without a fault in the product: the states of the floor step on a phone, and the generation fence", "epic": "QA",
 "phase": "V2", "dependencies": ["TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750", "FLAKY-TENANTS-2790"], "chapters": [], "screens": [], "owner_role": "qa",
 "requires_hardware": false,
 "acceptance": ["The states of the floor step pass 20 times in a row on a machine that is short of processor time, with the limit unchanged", "The same states are measured at the same sizes", "The fence tests pass when the transaction takes longer than the limit of the fence"],
 "requirement_ids": ["R-FLOOR-FIT-PHONE-2810-1"], "test_ids": ["AT-FLOOR-FIT-PHONE-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/tests/evidence-tenants-floor-fit-by-height-2750.spec.ts", "smplwise_vms/backend/tests/test_wiskey_m12_s3_maintenance.py", "docs/changes/FLOOR-FIT-PHONE-2810.md"],
 "evidence": ["docs/changes/FLOOR-FIT-PHONE-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-FLOOR-FIT-PHONE-2810-1", "requirement_ids": ["R-FLOOR-FIT-PHONE-2810-1"], "task_ids": ["FLOOR-FIT-PHONE-2810"],
 "title": "The states of the floor step at every size, and the generation fence, on a busy machine", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-tenants-floor-fit-by-height-2750.spec.ts -g loading --repeat-each=20", "cd smplwise_vms/backend && python -m pytest tests/test_wiskey_m12_s3_maintenance.py -q (Linux)"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
