# REVIEW-FIXES-2850 - four small corrections after the review of the draft of 2.85

Release 2.85, on `8aecae52e5` of the draft train. Server only. No new migration, setting, route or text; the answers of the routes are as they were.

1. **The record of a restore names the choices that came with the backup.** `backup.restore` and `backup.offbox.restore` carry `access_rules_taken`, the names
   of the settings that were taken from `access_rules` of the manifest (`BACKUP-KEEPS-RULES-2850.md`, `BACKUP-SIGNIN-CHOICES-2850.md`); names only, never
   values, and only when there are any. When "install updates from Arx" is one of them, the reason of `system.update.apply_enabled` is `taken_from_backup`
   and not `kept_on_restore`.
2. **The end of an upload in parts is recorded once per file.** The file takes its place in the list before the record is written. When that writing did not
   succeed, the next `finish` of the same upload writes the record.
3. **An upload in parts holds no read transaction while it waits.** The permission is asked as before, before the part is read; the transaction ends right
   after it, and not after the part arrived or the whole file was checked.
4. **A report whose words arrived leaves its place for words at once**, before the words are looked at (`REPORT-PAGE-PLACES-2850.md`). Before, a report with a
   photo could still be the one that makes room while its words were looked at, and was answered 408 when its photo followed.

## Tests
`tests/test_review_fixes_2850.py`, 7 cases, written before the change: 5 failed on `8aecae52e5`, and the two of a restore that brought no choice pass
on both.

28-29.12, workstation, one file at a time:

- `test_review_fixes_2850` 7 passed.
- Backup: `test_backup` 8, `test_backup_uploads_2820` 14, `test_backup_upload_name_2850` 4, `test_update_switch_restore_2850` 7, `test_backup_keeps_rules_2850` 17,
  `test_backup_signin_choices_2850` 13, `test_backup_drill` 13, `test_offbox_restore` 16, `test_offbox_api` 9, `test_restore_safety` 11,
  `test_secfix_restore_settings_2520` 21, `test_security_review_246_poc` 22, `test_self_update_switch` 5: passed.
- The report page: `test_report_page_places_2850` 19, `test_report_sticker_2820` 72, `test_sticker_flood_2820` 52 and `test_sticker_danger_ask_2830` 68 (these three
  in three parts each, for the time limit of a file), `test_sticker_near_2830` 144, `test_sticker_unread_2830` 8, `test_sticker_rings_2820` 6,
  `test_sticker_ring_limit_2830` 57, `test_sticker_danger_managers_2830` 6, `test_report_sticker_erase_2820` 3: passed.
- Checks of the whole server: `test_router_sql_ratchet_2620`, `test_singletons_registered`, `test_db_gate`, `test_async_routes_no_inline_db`,
  `test_audited_refusals_sa2_04`, `test_i18n_errors_en_2520`, `test_raw_body_order`, `test_local_auth_inventory`, `test_mfa_reset_hardening_2510`: passed.
- `test_page_routes_2770`: 27 passed, 1 failed (`test_a_page_keeps_every_read_its_own_routes_ask_for`, on `POST /backups/drill`). It is not of this change: the
  line it asks for is in 2.83.1 and comes with the new base of the train.
- `test_get_routes_read_conn`: only the 9 cases of the backups and of the allow-list, passed; the whole file does not end within the time limit of a file.

NOT_RUN: the backend lint (not installed on the workstation), the rest of the suite, the screens (nothing of them changed).
