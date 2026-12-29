# BACKUP-KEEPS-RULES-2850 - four choices of an installation are part of its backup

Release 2.83.1. The choices about the rule of the map (`AREA-RULE-2830.md`), about doors (`AREA-RULE-DOORS-2830.md`), about the alarm pages
(`ALARM-PAGES-2830.md`) and about how far a building reaches (`security.building_reach`) are part of a backup that has the users.

- `services/backup_access_rules.py`: the manifest of an archive with the users carries `access_rules`, only what was chosen. It stands beside the rows
  of the settings and not among them: an earlier release does not take it, and a row of an archive changes nothing.
- A restore that replaces the project and the users (`project+access`) takes them, and only where this installation never chose. A restore of the
  project alone, a restore that adds, and a drill leave them.
- An archive without the field (2.83.0 and earlier) is restored as before. A value that is none of the choices is left out. A field that is not an object
  is a damaged manifest: such a file is refused when it is uploaded.
- `wire/backup.py`: the manifest in `GET /api/v1/backups/{name}` has the field (`wire-backup.ts` generated).

Line for the release notes: "A backup now also keeps the choices about the rule of the map, about doors, about the alarm pages and about how far a building
reaches, for a new installation."

## Tests
`tests/test_backup_keeps_rules_2850.py`. 17 passed on this branch (28.12, workstation). `test_backup` 8, `test_backup_drill`
13, `test_backup_honest_rest_2830` 17, `test_pre_upgrade_copy_2800` 25 and `test_secfix_restore_settings_2520` 21 passed. The type check of the screens
and of their tests: no finding. The backend lint and the rest of the suite: NOT_RUN.
