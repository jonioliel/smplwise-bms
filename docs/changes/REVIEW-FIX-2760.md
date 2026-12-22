# REVIEW-FIX-2760 - the review of what 2.76 adds on 2.75: findings 1, 2, 5, 6 and 7

Base `b2c592739` (`origin/pilot/TRAIN-2760`), then `5ed363fa3` merged in (ITEMS-PICKED-BUILDING-2760, the same phone part as finding 7).
Branch `pilot/REVIEW-FIX-2760`. No migration, no new setting, no new words. Findings 3, 4, 8 and 9 are registered for 2.77 by the lead.

## 1. A request that waits for a manager could not be closed by the system

A request moves forward only (`committee_items.FORWARD`, the trigger of migration 0258), and `waiting_approval` never moves to `failed`.
Three places tried exactly that and ended in an unexpected error, with everything rolled back:

* pausing an item with a waiting request: the item stayed active;
* a manager's approval that finds something changed (the bound, the seat, the schedule): the request stayed waiting;
* an item that stops (`break_item`) while its request waits: reached from such an approval (the value outside the bound, the schedule gone),
  and the item stayed active. The janitor's refresh skips an item with an open request, so it never met this.

One rule now (`committee_items.close`): a request nobody tried to carry out ends `expired`, any other `failed`, with the same reason. It is
the state a restore already uses. The log row is `committee.change_expired` or `committee.change_failed`.

The phone words an expired request with the words of a request that was not carried out. After an approval that carried nothing out the
management screen says the state and the reason; it always said "approved and sent to be carried out".

## 2. A bound was written over an item that had changed

A new bound is judged on a fresh read of the schedule, and the read releases the write lock. The item is read again after it: another
revision or state is 409 `tenants_committee_item_moved`. The relay confirmation (`offers_more`) is judged on the item as it is now. Before:
a narrower bound another administrator saved during the read was widened back with no confirmation and no log word, and an item withdrawn
during the read came back with `paused: false`.

## 5. The diagnostics file of a support window

It filtered the checks but kept the overall status of the whole system. It uses the support document's one rule now (`is_shown`,
`status_among`, HEALTH-SUPPORT-DOC-RULE-2760).

## 6. The new value alone is no proof

The read that settles a change took "the new value is there" as done, whatever else had changed in the schedule meanwhile, and then learned
that content as the exposed one: a light replaced by a relay stayed open to the committee. The new value counts only in the schedule that
was handed over; anything else changed beside it is `changed_outside`, and the item stops (`needs_exposure`).

The comparison is by content, not by the stored form. The product's own edit sends the slots in its write form, which rewrites an action
kept in an older one (the target inside the service data), so the stored-form fingerprint would stop such an item after its first change.
`content_fingerprint` is what the schedule does with the exposed value blanked. An undecided change leaves it on the item (`fingerprint`,
prefix `c:`), so the janitor's later read compares the same thing; a settled change writes the stored-form fingerprint as before.

Limits:

* The process dies between the hand-over and the settling read: nothing was left on the item, and the stored form decides. An item whose
  schedule is kept in an older form then stops once and is exposed again. It fails closed.
* A version before 2.76 does not know the `c:` prefix: after a downgrade such an item stops (`changed_outside`). It fails closed too.

## 7. The value on the phone's screen is known by its id

The list is read again while another value's request is carried out. The screen kept the place in the list, so a value opened or removed
meanwhile put a neighbour under the value the member had set, and "send" asked for it there (inside the neighbour's bound only). The value
is found by its id. When it is gone, nothing of it passes to the value shown instead: no new value, no check, no withdrawal to confirm.

## Files

`services/committee_schedules.py`, `services/tenants/committee_items.py`, `services/support_technical.py`;
`resident/committee-schedules.ts`, `tenants/committee-items-panel.ts`, `tenants/committee-items-words.ts`. The built copies (`www`,
`www-resident`) are not committed here: the train builds them.

## Runs

On 21.12.2026, at `714c55b99` unless said otherwise (after it only this note changes).

| What | Where | Result |
|---|---|---|
| Red: `test_review_fix_2760.py` on the code of the train (`2e4fa9091`) | PC and server | 14 failed, 4 passed (the four are the guards of the other side) |
| Red: `unit-resident-committee-items-picked-2760` on the code before the fix (`53411d25e`) | PC | 4 failed, 8 passed |
| Green: `test_review_fix_2760.py`, the six `test_tenants_committee_schedules*` files, `test_support_window_2670.py`, `test_health_support_doc_rule_2760.py` | PC and server | 245 passed |
| Unit specs: `unit-resident-committee*`, `unit-tenants-committee*`, `unit-i18n*` (at `018c4be70`) | PC | 183 passed |
| `tsc --noEmit` (at `018c4be70`) | PC | clean |
| `eslint` on the five changed frontend files | server | clean |
| `unit-resident-2690` on a fresh build of the residents' page (its size ceilings) | server | 36 passed |
| Page specs: `playwright.resident-committee-schedules`, `playwright.resident-committee-items-picked` | server | 27 and 12 passed |
| Page specs: `evidence-tenants-committee-items-2750`, `evidence-tenants-committee-widen-relay-ack-2750`, on a fresh build | server | 23 passed, 4 skipped (their own skips) |
| Committee parts of the residents' page, gzip (ceiling 18,432 B) | PC | 10,335 + 6,592 = 16,927 B |

`approvedText` is a new function, so its unit test on the old code only fails to load. No mutants were run.

NOT_RUN: the layout and pixel specs, the other page specs, the full backend suite, the release gate. No page spec shows an approval that
ended `expired`: the note's words are covered by the unit test.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `REVIEW-FIX-2760`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-21: branch pilot/REVIEW-FIX-2760 on the 2.76 train (5ed363fa3). Red test commits, then the fixes of review
  findings 1, 2, 5, 6 and 7; no migration. Change note docs/changes/REVIEW-FIX-2760.md.`

`management/test_catalog.json`, row `AT-REVIEW-FIX-2760-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* `evidence`: `["docs/changes/REVIEW-FIX-2760.md"]`
* test files: `smplwise_vms/backend/tests/test_review_fix_2760.py`, `frontend/tests/unit-resident-committee-items-picked-2760.spec.ts`,
  `frontend/tests/unit-tenants-committee-items-2750.spec.ts`
