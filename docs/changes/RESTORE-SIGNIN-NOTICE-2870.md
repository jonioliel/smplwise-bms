# RESTORE-SIGNIN-NOTICE-2870 - after a restore on a new installation, say that sign-in settings are to be chosen again

Status: DRAFT. Target: 2.87. Owner decision of 30.12 (question 8, option A), with the wording of the question page.

## What it does
- A backup does not carry some of the sign-in settings; they belong to the installation. After a restore with the users and permissions on **another**
  installation, the page of the backups says so and has a button to the security settings. The off-box restore says the same.
- The message is shown only when something is to be chosen: the settings of the backed-up installation differed from the defaults. A backup of an older version does not
  say what they were; then the message is conditional ("if you changed them").
- A restore on the same installation keeps its settings, so there is no message.
- **No setting is changed by it.** The person chooses.

## Server
- `services/backup_access_rules.py`: the names of the settings that do not come back, and which of them differed. `manifest.json` has the names
  (`sign_in_not_included`), never the values.
- The answer of a restore has `sign_in_to_choose`: a list of names, or `null` when the backup does not say. The names are in the audit row of the restore too.
- No migration.

## Screen
- `components/sw-restore-sign-in.ts`, used by the page of the backups and by the off-box card. The button is there only for a person who may open the settings it leads to.
- Texts in Hebrew, English, Arabic and Russian: `i18n/backup-password.ts`.

## Checks
`tests/test_restore_signin_notice_2870.py`, `frontend/tests/restore-signin-notice-2870.spec.ts`.
