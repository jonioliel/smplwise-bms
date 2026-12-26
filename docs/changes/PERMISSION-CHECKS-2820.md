# PERMISSION-CHECKS-2820

Follow-up of the 2.82 round: the permission checks of the new routes are aligned with the rules the rest of the product follows.

## Product

- `routers/anchors.py`: placing, moving and removing a mark write their row in the action log in every outcome. The answers are unchanged.
- `routers/shift_roster.py`: changing the number of a person asks what the ticket settings ask for the same change.
- `services/tickets/intake.py`: the page of the urgent kinds writes its row in the action log.
- `routers/evidence_links.py`: whoever made a link can end it, also when the case is no longer in their list.
- `services/automation_ops.py`, `services/schedule_ops.py`: one function for one repeated answer; no change of behaviour.

No new text, no migration, no new route.

## Tests

- `test_permission_checks_2820.py` is new. `test_shift_roster_2820.py`, `test_danger_settings_2820.py`, `test_evidence_link_attacks_2680.py` and
  `test_mfa_stepup_gates_2490.py` each got one case or line.
- `test_fix_sa4_2572.py`, `test_evidence_link_attacks_2680.py`: the expected answers follow SCOPE-LISTS-2820.
- `test_page_routes_2770.py`: three helpers that leave rows of another area out of an answer stand in `INCIDENTAL`; no page got a permission.
- `test_page_access_sweep_2770.py`: the mark of the reader's own row, and the action log's own export, differ between two readers by design.

## Results

On this commit: NOT_RUN (compiled only). The new and the changed cases, on the code before: 6 failed as intended, 2 passed as intended (an answer that did
not change), and one failed on its own data, which this commit corrects.
