# HEALTH-SUPPORT-DOC-RULE-2760

Base `50b538b90` (`origin/pilot/TRAIN-2750-VERSION-BUMP`). Branch `pilot/HEALTH-SUPPORT-DOC-RULE-2760`. Answers
`RELEASE-2750-TRAIN.md` section 9, question 2 (recommended option a: one rule for every check outside the allow-list).

## The problem

The support window's document shows only the health checks of an allow-list (`support_technical.CHECKS`, `CHECK_PREFIXES`). Its overall
`status` / `level` still counted every check of the report. A check the list drops (`tenants_pair_holds`, `public_origin`,
`tenants_privacy`, `tenants_gate*`, ...) could turn the document orange with no cause on the page. NO-MFA's `LOCAL_ONLY_CHECKS` handled
one check (`step_up_methods`) by name: a second list to keep.

## The rule

A check the support document does not show is not counted in the document's overall status. The rule is derived from the allow-list and
from nothing else:

* `support_technical.is_shown(check_id)`: in `CHECKS` or starts with a `CHECK_PREFIXES` prefix. `_checks()` (what is listed) and `build()`
  (what is counted) both use it.
* `health_report.status_among(report, shown)`: the worst status of the checks `shown(id)` accepts; the report's own status when nothing is
  left out. `support_technical.build()` calls it with `is_shown`.
* The health screen, the module page and the log export are untouched: `health_report.build()` still returns every check and counts all of
  them. A new check added to the product later is neither shown nor counted in the support document until it is added to the allow-list.
* `level` follows the recomputed status.

## Not changed: the fleet report

`LOCAL_ONLY_CHECKS` (`{"step_up_methods"}`) and `status_outside()` stay for `services/fleet_report.collect` only, so the fleet report's
overall status is exactly as in 2.75. The support document no longer uses them. See question 1.

## Tests

`smplwise_vms/backend/tests/test_health_support_doc_rule_2760.py`:

* the sweep reads every check id the report can produce (the first argument of each `_check(...)` call in `services/health_report.py`,
  f-string ids by their prefix) and, for each, builds a document with that one check at `warn` and at `error`: it is listed exactly when it
  is shown, and the status is the check's own only when shown, otherwise `ok`; a document that is not `ok` always lists a check that is not
  `ok`. A check added later outside the list is caught by this alone, with no list to maintain;
* an unregistered id follows the same rule; shown and hidden checks together; `level` follows the status;
* the system's own report still carries and counts a hidden check;
* the document has no "N checks left out" field (question 2).

Runs (PC, `run_heavy`, `.venv` pytest): red commit `9a2685c3f` - the new file failed on the base (`support_technical.is_shown` missing;
only the sweep-sees-the-checks test passed; the exact failed count was not captured). Green at code commit `544184096`: the new file and 14
neighbour files together - `test_stepup_no_mfa_warning_2750`, `test_support_window_2670`, `test_health_report`, `test_health_report_char_2450`,
`test_health_public_lines_2730`, `test_health_warn_2620`, `test_health_summary`, `test_fleet_report_215`, `test_backup`, `test_backup_drill`,
`test_backup_offbox`, `test_backup_sensitive`, `test_secfix_daily_backup_2520`, `test_core_reliability_2540_backup` - 304 tests, no failure
(pytest printed the dots and no summary line). Not run: the full suite, the test server, Playwright (no screen changed).

## Open questions (the recommendation first)

1. **The fleet report's own rule.** Its allow-list is 13 components; its overall status counts every other check too (recorders, for one),
   which was the case before and is kept. `LOCAL_ONLY_CHECKS` stays for it, so there are still two lists.
   a) leave the fleet report as it is; a follow-up row decides whether its overall status should follow its 13 components or not (recommended:
      this would stop a recorder fault from turning a fleet site orange, which is a product decision, not a clean-up);
   b) apply the same derived rule to the fleet report now and remove `LOCAL_ONLY_CHECKS`;
   c) keep both lists.
2. **A line "N local checks were not included" in the document.** Not added. A count of the checks left out is a count of optional modules
   that are on at the site (Tenant Relations, step-up, a public address), which the document otherwise never says.
   a) do not add it (recommended; built so);
   b) add the count of left-out checks that are not `ok`, with no names;
   c) add a fixed sentence that the document shows a subset of the system's checks, with no number (carries no site information).

## Migration / rollback

No migration (0271 stays unused; 0272 is not used by this row). Rollback: revert the code commit; the red test commit stays harmless.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `HEALTH-SUPPORT-DOC-RULE-2760`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-21: branch pilot/HEALTH-SUPPORT-DOC-RULE-2760 on 50b538b90. Red test commit then code commit; one rule from
  the support allow-list (support_technical.is_shown, health_report.status_among); the health screen and the fleet report unchanged; no
  migration. Change note docs/changes/HEALTH-SUPPORT-DOC-RULE-2760.md.`

`management/test_catalog.json`, row `AT-HEALTH-SUPPORT-DOC-RULE-2760-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in the report; the release gate is the proof)
* `evidence`: `["docs/changes/HEALTH-SUPPORT-DOC-RULE-2760.md"]`
* test files: `smplwise_vms/backend/tests/test_health_support_doc_rule_2760.py`
