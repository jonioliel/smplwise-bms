# BACKUP-SIGNIN-CHOICES-2850 - the narrower choices about signing in come back on a new computer

Release 2.85. The same field of the manifest as `BACKUP-KEEPS-RULES-2850.md` (`access_rules`), the same moment of a restore and the same rules: only with the
users, only in a restore that replaces, only where the new installation never chose.

`services/backup_access_rules.NARROWER` lists the choices with the values that are taken. A value that is not narrower than what a new installation starts
with is not written and not taken:

| Setting | Taken |
|---|---|
| `security.step_up` | `on` |
| `security.step_up_minutes` | 0 to 4 |
| `security.factor_reset_channel` | `local` |
| `security.device_key_auth` | `biometric` |
| `remote.session` | `browser_session`, `rolling_90d_idle_lock` |
| `remote.idle_lock_minutes` | 5 to 719 |
| `remote.csp_enforce` | `true` |
| `security.local_session` | `browser_session` |
| `security.local_admin_session_days` | 1 to 6 |
| `security.local_password_min` | 13 to 64 |
| `security.local_lock_mode` | `lock` |
| `security.local_link_ttl_h` | 1 to 71 |
| `backup.password_min` | 13 to 64 |

After the restore an administrator signs in in the local network and from outside, with the first and with the last value of every setting.

Line for the release notes: "A new computer that is restored from a backup with the users also takes the stricter choices about signing in."

## Tests
`tests/test_backup_signin_choices_2850.py`: each choice alone, all at their first values and all at their last; the administrator of the local network, of
Home Assistant from outside and of Arx from outside; with and without a second factor; wrong passwords from elsewhere; an older backup with a shorter
password; the page policy.
28.12, workstation: 13 passed on this branch; `test_backup_keeps_rules_2850` 17, `test_secfix_restore_settings_2520` 21 and `test_backup_drill` 13 passed.
The backend lint, a browser on the built screens and the rest of the suite: NOT_RUN.
