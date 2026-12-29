# ARX-SYSTEM-ADMIN-2860 - an Arx user as a system administrator

Status: built, waits for an independent review. Target: the first release after 2.85. Requested by the owner on 29.12; his answers of the same day are the
decisions below. Amends `CR-USR2-ARX-ONLY-IDENTITY.md` section 1a (items 1 and 3) and `docs/security/HA_IDENTITY_RBAC_HE.md` (1b).

## Rules
1. **The role.** A local identity may hold `system_admin`, at the whole installation only. It is an ordinary binding together with a row of
   `arx_system_admins` (migration 0285) that names the same binding; a binding without such a row grants nothing.
2. **Who appoints.** Only an administrator of the home system, from inside the building's network. The same holds for adding a person to a group that has the
   role: an Arx administrator makes nobody a system administrator. Every refusal is audited. The managers are told of every appointment, without names.
3. **Signing in.** The second factor is required once at every sign-in: an authenticator app such as Google Authenticator, or a passkey. There are no repeated
   questions. A new administrator connects the app at the next sign-in, before any access, and gets recovery codes. The appointment ends the sign-ins the
   person had.
4. **The last administrator.** An Arx administrator is never counted as the last active one, so there is always at least one of the home system. He does not
   change or remove his own role, and does not turn the Arx users off.
5. **A restore.** Whoever was an Arx administrator before it stays one. Everybody else whom the backup brings back with the role has no role until an
   administrator who may appoint says yes or no, on the Arx users tab. The managers are told how many wait.
6. **Not in this version:** opening doors, running automations, managing the users of the home system.

## From outside
An Arx user always works from outside. `smplwise/inside_only.py` is the one list of the actions that were done from inside only, and says for each whether an
Arx system administrator may do it. Moving an action is changing one word there. `/me` tells the screens (`local_identity.outside_actions`).

- **Open to him:** the recorder's connection, encoding changes of many cameras, privacy masks, restart, the video service, the music server, the screens that
  show cameras, the handlers' page address and its test, ending the tickets' links, a WhatsApp test message, the Arx sign-in settings, the automatic deletion
  of old Arx users, where the backup copies go, the saved sign-in of the phone app, the interface for partners, the outside switch of a calendar's address,
  and Arx users with a managing role that is not system administrator.
- **Closed:** the machine calls of the home system, the stored passwords and keys, the service user and its extended mode, the key of the home system's
  bridge, the pairing with WisKey (its answer carries a key), export and import of the backup key, the calendar document (it has a switch of its own), the
  door test, letting sign-in methods be reset from anywhere, and who is a system administrator.

Nobody else changes: people of the home system who work from outside, and every other Arx user, are refused as before.

## Tests
See the last section of the hand-over. `tests/test_arx_system_admin_2860.py`, `tests/test_inside_only_2860.py` (every action, open and closed),
`frontend/tests/unit-arx-system-admin-2860.spec.ts`. A real system: NOT_RUN.
