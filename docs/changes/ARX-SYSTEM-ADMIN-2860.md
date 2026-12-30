# ARX-SYSTEM-ADMIN-2860 - an Arx user as a system administrator

Status: built, waits for an independent review. Target: the first release after 2.85. Requested by the owner on 29.12; his answers of the same day are the
decisions below. Amends `CR-USR2-ARX-ONLY-IDENTITY.md` section 1a (items 1 and 3) and `docs/security/HA_IDENTITY_RBAC_HE.md` (1b).

## Rules
1. **The role.** A local identity may hold `system_admin`, at the whole installation only. It is an ordinary binding together with a row of
   `arx_system_admins` (migration 0284) that names the same binding; a binding without such a row grants nothing.
2. **Who appoints.** Only an administrator of the home system, from inside the building's network. The same holds for adding a person to a group that has the
   role: an Arx administrator makes nobody a system administrator. Every refusal is audited. The managers are told of every appointment, without names.
3. **Signing in.** The second factor is required once at every sign-in: an authenticator app such as Google Authenticator, or a passkey. There are no repeated
   questions. A new administrator connects the app at the next sign-in, before any access, and gets recovery codes. The appointment ends the sign-ins the
   person had. The factor is asked in the phone app as in the browser, also when a saved sign-in is renewed.
4. **The last administrator.** An Arx administrator is never counted as the last active one, so there is always at least one of the home system. He does not
   change or remove his own role, and does not turn the Arx users off.
5. **A restore.** Who is a system administrator is decided here, never by an archive. Everybody who was one before the restore stays one, of both kinds.
   An Arx user whom the archive makes one waits for an answer; when an Arx user restores, so does a person of the home system and a group. An administrator
   who may appoint says yes or no on the Arx users tab (`POST` / `DELETE /identity/held-admins/{id}`), and the managers are told how many wait. A restore that
   would leave no active administrator of the home system is not done, and everything stays as it was. When an Arx user restores, everything the
   installation keeps about a person who is an administrator now stays exactly as it was (`services/admin_rows.py`; a test fails when a new table about
   people is in neither of its lists).
6. **Not in this version:** opening doors, running automations, managing the users of the home system. Doors also depend on the extended mode of the service
   user, which this product does not permit yet; whoever permits it decides about this role first (`tests/test_inside_only_rest_2860.py`).
7. **Another system administrator** is changed from inside only, by anybody and of either kind: the role, blocks, disabling, deletion, details, links,
   sign-in methods and their rules, outside access, the interface, a wall screen, the alarm code and rule, and the right to arm doors in automations.
   Two things stay open from outside: a password (`PASSWORD-CHANGE-2860.md`), only while the person has an authenticator app connected (a passkey alone is
   not enough), and signing the person out everywhere, which protects the account.
   What a person changes about himself is not limited by this rule.
8. **A first password for an administrator** is told to the user and to the managers, like a change of one that exists.
9. **Blocks.** An administrator of the home system who works from inside always sees the blocks on himself and ends them: My account, Security. A block
   that came through a group ends for the whole group, and the screen says so. A block of the system administrator role itself, on the whole
   installation, is ended by another administrator of the home system; by himself only when no other active one is left.

## For the release notes
A change of behaviour for administrators of the home system: whoever works from outside the building no longer changes another system administrator (role,
blocks, disabling, deletion, details, links, sign-in methods, outside access). It is done from inside the building's network. Everybody else is managed from
outside as before.

## From outside
An Arx user always works from outside. `smplwise/inside_only.py` is the one list of the actions that were done from inside only, and says for each whether an
Arx system administrator may do it. Moving an action is changing one word there. `/me` tells the screens (`local_identity.outside_actions`).

- **Open to him:** the recorder's connection, encoding changes of many cameras, privacy masks, restart, the video service, the music server, the screens that
  show cameras, the handlers' page address and its test, ending the tickets' links, a WhatsApp test message, the Arx sign-in settings, the automatic deletion
  of old Arx users, where the backup copies go, the saved sign-in of the phone app, the interface for partners, the outside switch of a calendar's address,
  and Arx users with a managing role that is not system administrator.
- **Closed:** the machine calls of the home system, the stored passwords and keys, the service user and its extended mode, the key of the home system's
  bridge, the pairing with WisKey (its answer carries a key), export and import of the backup key, the calendar document (it has a switch of its own), the
  door test, letting sign-in methods be reset from anywhere, a recorder's own key for the alarms it sends, and system administrators themselves. Giving a
  device an area is closed as well, for every Arx user: the home system's connector takes it from its own users only, and the answer says so.

Nobody else is given anything: people of the home system who work from outside, and every other Arx user, are refused as before. Two rules are the same for
everybody now: a system administrator is changed from inside only, and the interface for partners is turned on from inside only, as its own page says.
A music server's address is changed together with its access token, as a recorder's address is with its password.

A file is sent from outside also after a pause. How much a request may carry is decided before the sign-in is checked, by the sessions this process knows
(`body_limit.py`), and a session was forgotten there after 15 seconds: a plan or a backup above 64 KB was then refused, for every Arx user and in the phone
app. A session is known now until it runs out or is ended (`services/session_cache.py`, `known`); after a restart, from its first small request.

## Tests
See the last section of the hand-over. `tests/test_arx_system_admin_2860.py`, `tests/test_inside_only_2860.py` (every action, open and closed),
`tests/test_inside_only_targets_2860.py`, `tests/test_arx_admin_password_2860.py`, `tests/test_arx_admin_rows_2860.py`,
`tests/test_arx_admin_blocks_2860.py`, `tests/test_arx_admin_every_way_2860.py`, `tests/test_inside_only_rest_2860.py`, `tests/test_arx_admin_app_2860.py`, `tests/test_arx_admin_restore_2860.py`,
`tests/test_upload_after_a_pause_2860.py`, `frontend/tests/unit-arx-system-admin-2860.spec.ts`, `frontend/tests/unit-own-blocks-2860.spec.ts`. A real system: NOT_RUN.
