# UPDATE-SWITCH-RESTORE-2850 - "install updates from Arx" that was off is off on a new computer

Release 2.85, above `BACKUP-SIGNIN-CHOICES-2850.md`. The switch (`update.apply_enabled`) joins `access_rules` of the manifest, and only off is written and
taken. The rules are the same: with the users, in a restore that replaces, and only where this installation never chose. On is never taken from an archive,
as before (`docs/security/CR021_SELF_UPDATE_SECURITY_NOTES.md`, section 6).

The answer of the restore (`update_apply_enabled`) and its record (`system.update.apply_enabled`) say what is in force after the restore.

Line for the release notes: "A new computer that is restored from a backup with the users keeps "install updates from Arx" off when it was off."

## Tests
`tests/test_update_switch_restore_2850.py`, 7 tests. Before the change one failed.
28.12, workstation: 7 passed; `test_self_update_switch` 5, `test_security_review_246_poc` 22, `test_backup_signin_choices_2850` 13,
`test_backup_keeps_rules_2850` 17 and `test_backup_drill` 13 passed. The backend lint and the rest of the suite: NOT_RUN.
