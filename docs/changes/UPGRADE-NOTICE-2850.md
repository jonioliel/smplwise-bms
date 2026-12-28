# UPGRADE-NOTICE-2850 - the notices after an upgrade count from the right release

Release 2.83.1. The two one-time notices to the administrators (`PLACE-DENY-NOTICE-2830.md`, `AREA-RULE-NOTICE-2830.md`) count what is new since the
release that ran before. Their wording did not change.

- `services/upgrade_origin.py` keeps whether the installation comes from a release before 2.82 (`access.upgraded_from`, not part of a backup).
  `startup_steps.remember_release` runs it before `record_version`, so a start that was cut before the notices leaves the answer to the next one.
- A restore that brings the users too (`project+access`) of a backup from before 2.83 is an upgrade: each notice that this installation never gave
  is given then, or at the next start when the devices were not read yet. What was said here is not said again. The release is taken from the schema of
  the data, because the copy that is made before an upgrade carries the name of the new release.
- The notice of `ALARM-PAGES-2830.md` had the same mark, so it follows the same rule after a restore. It counts no devices and is given at once.
- A restore of the project alone, and a restore drill, say nothing.
- `place_deny_notice` counts the doors of the intercom stations as well.

Line for the release notes: "The one-time notices about blocked places also arrive after an interrupted update and after restoring an older backup."

## Tests
`tests/test_upgrade_notice_2850.py`. 18 passed after the corrections; 11 of them failed before. The step list and the four neighbouring files: 60 passed
(28.12, workstation: `test_routers_table_2440`, `test_place_deny_notice_2830`, `test_area_rule_notice_2830`, `test_alarm_pages_2830`,
`test_secfix_restore_settings_2520`). The rest of the suite: NOT_RUN.
