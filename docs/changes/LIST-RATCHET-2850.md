# LIST-RATCHET-2850 - no new list in the writing that can show another value

Release 2.85. A check only: no product file changes.

## Why
ROLE-LISTS-2850, FORM-LISTS-2850 and INTAKE-LIST-2850 corrected lists that showed another value than the one that is saved. The cause is the writing: an `<option>` that somebody
picked by hand no longer follows `?selected=${...}`, and an option without any mark says nothing when it is the right one. Hundreds of lists are still written that way,
most of them without harm; the check keeps their number from growing.

## What
Two metrics in `scripts/design_ratchet.py`, one ceiling each for the whole product:
- `option-old-mark`: an `<option>` with `?selected=`. 749 when this was written.
- `option-half-marked`: a `<select>` where some options are marked and some are not. 36 when this was written.

A count above the ceiling fails the release check, like the other metrics, and the failure says how to write it:
`<option value="" .selected=${live(!this.x)}>` and `<option value=${o.id} .selected=${live(o.id === this.x)}>`.

## The ceiling at the last merge of 2.85
The lists that other branches correct lower the counts. On the merged tree, once: `python scripts/design_ratchet.py --update`, and commit `scripts/design_ratchet_baseline.json`. It
only lowers (the other metrics too). If it says "NOT raised", a branch brought a new list in the old writing: that list is corrected; the ceiling is not raised.

## What it does not catch
- A list with no mark at all, or with `.value=` on the `<select>` without `live`.
- `.selected=${...}` without `live`: better than the old writing, but it can still differ after a pick by hand.
- Code that empties or changes a value silently, where the list is right and the value is not.
- One list corrected and another one added: the ceiling is for the whole product, not per file.
- It reads the writing; it does not prove what a list shows.

## Tests
`smplwise_vms/backend/tests/test_build_guards_2438.py`: a new list in the old writing is refused and the same list with `live` passes, also for an option built away from its list; a
list with only some options marked is refused. 14 passed on the workstation
(2026-12-28 13:01). `test_release_check.py`: NOT_RUN when this was written.

## For the register
LIST-RATCHET-2850, release 2.85. To REVIEW once merged.
