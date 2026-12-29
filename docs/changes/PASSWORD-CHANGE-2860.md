# PASSWORD-CHANGE-2860 - changing a password on request

Status: DRAFT. Target: the first release after 2.85. Requested by the owner on 29.12: a user's password can be changed on request, for an Arx user and,
where possible, for a user of the home system.

## Built on this branch (Arx users)
1. **The user, for themselves.** My account > Security starts with a password block (`components/sw-password-change.ts`), shown to Arx users only. Its button opens the
   system's window (`sw-dialog`; from the bottom on a phone), which asks for the current password and the new one twice, and for the authentication code only when the server asks for it. The server route is the existing
   `PUT /auth/local/password`; its rules did not change. After the change the block says how many other devices were signed out. What was typed is dropped on
   success, on cancel and when the block leaves the page.
2. **An administrator, for another user.** The button in Settings > Arx users reads "change password" for a user who has one, and "set password" for a user who
   has not signed in yet. The user gets a notice that the administrator changed the password: no password, no name of the administrator. A first password sends no
   notice.
3. **An administrator's own password** is changed in My account. The password and the link routes for users answer `409 self_target` for one's own user, with an
   audit row, and the list shows a note instead of the buttons.

4. **Another administrator, from outside** (owner decision 29.12, for this action only). The existing password of an Arx user with administration rights is
   changed from outside the building as well, with no further confirmation of its own; an installation that turned on `security.step_up` keeps it. The user is
   told, as in 2, and the audit row says who, when, the channel and, from outside, the masked address. First passwords, links, giving such a role, switching
   off and deleting stay as they were.

5. **The notice reaches the user.** A change signs every device of the user out. The devices are taken down first, and the notice of item 2 still goes to each of
   them once: no action on it, and the phone shows its general text. It also goes by mail to the user's own address, when there is one and outgoing mail is set
   up. A device somebody registered since is left out. When the changed password is an
   administrator's, the managers get `security.password_changed_by_admin` as well: that it happened and from where, no names.
6. **Completing a sign-in.** The stored password and the state of the account are read in the transaction that completes a sign-in, and an open second step
   belongs to the password it followed. Every way of changing a password closes an open second step.
7. **Limits.** An administrator changes up to 5 passwords a minute and 30 an hour, the same numbers as one's own change; then `429 rate_limited`, with an audit row.

8. **Quiet hours do not hold it** (decision of 29.12). That another person changed a password, or reset or removed a user's sign-in methods, is told in quiet hours
   too, to the user and to the managers. What people do on their own account keeps to the quiet hours, and so does every other notice. A reset or a removal also
   reaches the devices it signs out, once, as in 5 (without the mail).
9. **Two notices are locked** (decision of 29.12): `security.password_changed_by_admin` and `security.second_factor_changed`. `PUT /notify/policies/{source}` answers
   `409 policy_locked`, the policy says `locked: true`, and a stored "off", severity or list of recipients does not count. A channel a site added stays.
   Settings > Notifications shows them as rows with one sentence and no control. The list is `notify_policy.LOCKED_SOURCES`.
   The push allowance of a user (10, and 10 more a minute) neither stops them nor counts them.

What still decides for a device: the user's own mute of a category in the phone app (decided 29.12: it stays). `security.second_factor_reset` and its notice to the managers go to browsers
and not to the phone app, as before; sending them to the app is a separate row for a later release.

## Not in this change
Users of the home system: approved by the owner on 29.12, released after a lab check, with their own change request that amends
`CR-USR1-HA-USERS-FROM-ARX.md` section 3.1 item 5.

## Release notes
- עברית: שתי הודעות אבטחה תמיד פעילות: "הוחלפה סיסמה של מנהל" ו"שינוי בדרכי האימות של החשבון". אתר שכיבה בעבר את "שינוי בדרכי האימות של החשבון" יקבל אותה שוב, ואי אפשר לכבות אותה.
- English: Two security notices are always on: "An administrator's password was changed" and "A change to the account's sign-in methods". A site that turned "A change to
  the account's sign-in methods" off gets it again, and it cannot be turned off.

## Tests
Workstation, 29.12 and 30.12, made-up data only.

- **On the last code** (30.12): `test_security_notice_lock_2860` 24, `test_password_change_notice_2860` 7, `test_password_change_order_2860` 10, `test_push` 12,
  `test_mobile_push` 53, `test_notify_email` 56, `test_notify_channels` 19, `test_notify_payload_golden` 2, `test_singletons_registered` 4: passed. Of the 24, 19 failed on the
  code before the change, among them the two about the push allowance; the other 5 say what must not change.
- **On items 8 and 9, before the line about the push allowance** (30.12): `test_notify_core` 27, `test_notify_sources` 37, `test_notify_whatsapp` 117,
  `test_notify_mail_people_2800` 31, `test_notify_fanout_2436` 5, `test_notify_factor_changed_en_2520` 6, `test_notify_recipient_lang_2520` 13, `test_i18n_sysnotes_2630` 27,
  `test_mfa_reset_hardening_2510` 22, `test_mfa_passkey_admin_remove_2520` 15, `test_mfa_factor_harden_2520` 17, `test_local_passkeys` 73, `test_local_reset` 45,
  `test_passkey_only` 10, `test_local_identity_guards_2520` 5, `test_password_change_2860` 9: passed. While that line was being written: `test_i18n_errors_en_2520` 9,
  `test_wire_consumption_2450` 13, `test_support_window_2670` 70, `test_xsecfollow_297` 24, `test_fe_safety_fix_2520` 15, `test_error_envelope_step0_2500` 17,
  `test_shift_alerts_2820` 163: passed.
- **On items 1 to 7** (29.12): `test_local_identity` 41, `test_local_user_create_2438` 11: passed.
- `test_bill_ledger_lifecycle_b`: NOT_RUN. It compares with a stored list of the notices, which gets the new one in ARX-SYSTEM-ADMIN-2860.
- **Screens:** `unit-notify-locked-2860.spec.ts` 3 passed (30.12); `unit-password-change-2860.spec.ts` 8 and `unit-local-user-create-2438.spec.ts` 17 passed (29.12). The password
  window needs no scrolling at 1280x720, 390x844 and 375x667.
- Pictures of the real components, desktop and phone, Hebrew: reviewed by eye. Dark and English: no pictures.
- Type check (application and tests) and lint of the changed files: clean, 30.12. A linter for Python is not installed on the workstation: NOT_RUN.
- The rest of the suites, real mail, a real phone or browser push, a real system: NOT_RUN.
