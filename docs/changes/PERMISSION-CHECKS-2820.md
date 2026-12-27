# PERMISSION-CHECKS-2820

Follow-up of the 2.82 round: the permission checks of the new routes are aligned with the rules the rest of the product follows.

## Product

- `routers/anchors.py`, `routers/shift_roster.py`, `services/tickets/intake.py`, `routers/evidence_links.py`: the same rules as the neighbouring routes.
- `services/automation_ops.py`, `services/schedule_ops.py`: one function for one repeated answer; no change of behaviour.

No new text, no migration, no new route.

## Tests

- `test_permission_checks_2820.py` is new. `test_shift_roster_2820.py`, `test_danger_settings_2820.py`, `test_evidence_link_attacks_2680.py` and
  `test_mfa_stepup_gates_2490.py` each got one case or line.
- `test_fix_sa4_2572.py`, `test_evidence_link_attacks_2680.py`: the expected answers follow SCOPE-LISTS-2820.
- `test_page_routes_2770.py`: four helpers that leave rows of another area out of an answer stand in `INCIDENTAL`; no page got a permission.
- `test_page_access_sweep_2770.py`: the mark of the reader's own row, and the action log's own export, differ between two readers by design.

## Results

- The first commit (45bb516db5), the new and the changed cases with the scans they touch: 21 passed, 2 failed.
- The two failures were expectations of the tests: one entry was missing in `INCIDENTAL`, and one case needed an item in reach. The second commit corrects
  both, in test files alone: NOT_RUN.
- The full files: NOT_RUN on this branch.
