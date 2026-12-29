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

## Not in this change
Users of the home system: approved by the owner on 29.12, released after a lab check, with their own change request that amends
`CR-USR1-HA-USERS-FROM-ARX.md` section 3.1 item 5.

## Tests
- `tests/test_password_change_2860.py` (backend): 8 passed, 29.12, workstation; the new ones failed before the change. Also passed: `test_local_identity` 41,
  `test_mfa_factor_harden_2520` 17, `test_local_user_create_2438` 11, `test_notify_factor_changed_en_2520` 6, `test_local_identity_guards_2520` 5.
- `frontend/tests/unit-password-change-2860.spec.ts`: 8 passed; `unit-local-user-create-2438.spec.ts`: 17 passed, 29.12, workstation. The window needs no scrolling at 1280x720, 390x844 and 375x667.
- Pictures of the real components, desktop and phone, Hebrew, on mocked answers: reviewed by eye. Dark and English: no pictures.
- Type check (application and tests) and lint of the changed files: clean, 29.12, workstation.
- The rest of the suites, a real system: NOT_RUN.
