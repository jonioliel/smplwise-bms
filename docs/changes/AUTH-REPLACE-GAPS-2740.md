# AUTH-REPLACE-GAPS-2740 - every sign-in that replaces a live session ends it as a sign-out does

Branch `pilot/AUTH-REPLACE-GAPS-2740` (worktree `C:\cloude\wt-authgaps`), cut from `origin/pilot/AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730`
(`cf488ea49`), for 2.74. Source: the security review of the 2.73 public surface, findings L-1 and L-2. No install, no site or device
contact, no write to a recorder, camera, go2rtc, Home Assistant or WisKey; the test server was off and was not contacted.
`management/*.json` is not edited (registry lines at the end). **No migration.**

## State and next step

**State: done and pushed; nothing is merged, the lead decides what joins a train.** Backend only (four routers, three services, two test
files, two spec documents). No frontend change, no route added or renamed, no wire shape changed (the generated API list and wire types are
unchanged, so they were not regenerated).

Next step: the lead merges the branch after AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 (it is cut from that branch and keeps its commits), then runs
the NOT_RUN items of section 3 on the test server.

## 1. What was left after 2.73

AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 made one replacement end what a sign-out ends: the platform's own login (`POST auth/session`) over an Arx
user's `l.` cookie or the phone app's `a.` cookie. The other directions did nothing to the replaced session:

| Replacement | Before this row |
|---|---|
| The platform's login over another platform user's live session | the old session stayed in the store until its access token expired; its sockets stayed open; inside the phone app the replaced user's device token and push registration stayed (`STORE.create` drops the presented session only for the same user - a rotation) |
| An Arx user's sign-in (password, code step, passkey second step, passkey first) over any live session | nothing of the replaced session ended (`local_identity.sign_in` / `second_factor_step` / `local_passkeys.*_sign_in` never looked at the cookie the browser held); a replaced `l.` session of another Arx user lived until its own expiry |
| The phone app's redeem over a live session of another kind | the same (another user's live session already refuses the redeem, X4 F-1, so this is always the same user's platform or `l.` session) |
| An open second step (the pending record, 300 s) replaced by a platform sign-in that came without a live `l.` cookie (L-1) | the record and its cookie stayed for the rest of their five minutes, so the replaced step could still be finished |

Root cause: each sign-in route handled "what the browser held" on its own (only `exchange` did, for two prefixes), and the pending cookie
was scoped to `<remote path>/api/v1/auth/local/sign-in`, so the platform login, the passkey-first sign-in and the redeem never even
received the id of the step they replaced.

## 2. Fix

- **One helper** `ha_user_auth.end_replaced_session_sync(db, settings, request, by_user)` (and `end_replaced_session`, which runs it off the
  event loop and then closes the queued sockets with 4401 in the same request). It drops the open second step the request's pending cookie
  names, then ends the session the request's session cookie names, whatever its kind:
  - an Arx user's `l.` chain: `local_identity.end_replaced`;
  - the phone app's `a.` web session: `app_session.end_replaced`;
  - a platform session: `_end_replaced_platform` (new).
  `by_user` is the user of the new session. **Another user's** session ends with what that user's sign-out ends (for a platform session what
  `logout` ends: the whole sign-in, inside the phone app the device token and push registration, the browser push of that sign-in; for
  `l.` and `a.` what 2.73 already ended). **The same user's** session ends alone: a copy of the old value opens nothing and its sockets
  close, but the phone app's saved sign-in minted from it, the device token and the browser push stay - the identity in the browser did not
  change (the rule 2.73 chose for the same user's web session, its question 1). A same-user platform session whose token carries no `iss`
  is left as it is, because a family may be anchored on that very session (`app_refresh.session_anchor`; real HA tokens carry `iss`).
  Never raises: the new sign-in stands.
- **Every sign-in route calls it, only after its new session exists**: `exchange` (replacing the 2.73 block), the Arx routes through
  `routers/local_identity._signed_in` (password, code step, and `routers/local_passkeys` second step and passkey first), and the redeem
  (`routers/app_refresh.session_redeem`, after the redeem committed). A refused sign-in raises or answers before the call, so it ends
  nothing; a password step that still owes the second factor (202) does not call it either - the live session ends only when the code or
  passkey is shown.
- **The open second step (L-1)**: the pending cookie's path is now `<remote path>/api/v1/auth/`, the common prefix of every sign-in route
  (`local_identity.PENDING_PATH`, `pending_cookie`, `pending_id_of`), so whichever sign-in replaces the step receives its id and drops it.
  The platform login and the redeem clear the cookie when one arrived (the Arx routes always cleared it). A new 202 step drops the
  browser's earlier step of another user (`new_pending` drops only the same user's). A pending cookie set at the old path before an update
  names nothing after the restart (the records are memory only) and expires within five minutes.
- `local_identity.revoke_chain(..., keep_saved_sign_in=True)`: the chain only (no family revoke, no browser-push end), for the same-user case.
  `local_identity.end_replaced` audits `saved_sign_in_ended` like the app row.
- Audit: a replaced platform session is `auth.remote_session.revoked`, reason `replaced`, details `{id, ip (masked), by}`, resource = the
  replaced user. The other kinds keep their 2.73 rows (`auth.local.session.revoked` / `auth.app_session.signed_out`, reason `replaced`).
- Docs: `docs/changes/APPREFRESH-SESSION-EXCHANGE-SPEC.md` section 12 (two rows), `docs/changes/CR-USR2-ARX-ONLY-IDENTITY.md` (the pending
  cookie's path).

Not changed: the platform login's own rotation (the same user's cookie session continues its chain in `STORE.create`); the redeem's refusal
over another user's live session; the reason values of `auth_local_sessions` (the chain ends with the existing `logout`; no migration).

## 3. Tests

New file `smplwise_vms/backend/tests/test_auth_replace_gaps_2740.py` (19 tests), written first and committed alone (`c537da2bd`), plus one
changed assertion in `tests/test_local_identity.py::test_administrative_permissions_wait_for_the_second_factor` (the pending cookie's path):

| Route | Tests | Red before the fix |
|---|---|---|
| The platform's login over another platform user's session | the session, its audit row; its sockets close at once; inside the phone app the replaced user's device token ends | 3 red: the old value still opened the session, the session was still in the store, the device token still answered 200 |
| | a refused platform login ends nothing | guard, green before and after |
| An Arx user's password sign-in | over a platform session (and its sockets); over another Arx user's `l.` session; the same Arx user over their own session inside the app (old value ends, the phone's device token stays) | 3 red: the old value still answered 200 / the platform session was still live |
| The code step | over a platform session: the 202 password step and a wrong code end nothing, the right code ends it | red: still 200 after the right code |
| The passkey second step, passkey first | each over a platform session | 2 red |
| | a refused Arx sign-in (wrong password) ends nothing | guard |
| The phone app's redeem | over the same user's platform session in the WebView: the old value ends, the family and the device token stay | red: the old platform value still answered 200 |
| | a refused redeem (lapsed code) ends nothing | guard |
| The open second step (L-1) | a platform login drops it and clears its cookie (the browser and a copy of the cookie can no longer finish it); another Arx user's sign-in drops it; another Arx user's own 202 step drops the first; the cookie's path is the sign-in prefix | 4 red: the step could still be finished; no clearing header; the old path |
| | a refused platform login leaves the step | guard |

**One run on the PC through `run_heavy.sh`** (queue of 10-15 jobs; it waited about two hours), one script
(kept outside the repository), from `smplwise_vms/backend`, Python 3.12 of the main
checkout's `.venv`, options `-p no:cacheprovider -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1 -rfE`:

1. **Red** - the base product code (`cf488ea49`, checked out over the seven product files of this worktree for the run and restored after it)
   with the row's tests: `pytest tests/test_auth_replace_gaps_2740.py
   tests/test_local_identity.py::test_administrative_permissions_wait_for_the_second_factor` -> exit 1, **15 failed, 4 passed** (the 4 guards),
   189 s. Every failure is an assertion on the missing behaviour (none an import or set-up error).
2. **Green** - the head (`a0ccb5d9f`): `pytest tests/test_auth_replace_gaps_2740.py tests/test_remote_signin_replaces_arx_2720.py
   tests/test_local_identity.py tests/test_local_passkeys.py tests/test_support_window_2670.py tests/test_app_session_295.py
   tests/test_app_session_cache_race_2443.py tests/test_app_session_fixtures_sx25.py tests/test_app_refresh_295.py tests/test_xsecfix_297.py
   tests/test_xsecfollow_297.py tests/test_remote_access.py tests/test_remote_admins_default.py tests/test_remote_hardening.py
   tests/test_local_identity_guards_2520.py tests/test_local_session_cache_race_2438.py tests/test_mfa_recovery_codes_2490.py
   tests/test_mfa_ha_passkey_2520.py tests/test_second_factor.py tests/test_wire_local_identity_2450.py tests/test_wire_local_passkeys_2470.py`
   -> exit 0, **632 passed**, 0 failed, 0 errors, 0 skipped, 1825 s (the PC was loaded). The neighbours were chosen by name and by what the
   change touches: the sign-in, sign-out and session files of the platform, the Arx users and the phone app, the passkey and second-factor
   routes, the families (anchors), the device-token rules, and the two wire files of the sign-in answers.

`ruff check` (the gate's `F` rules) on the seven product files and the new test file: all checks passed.

NOT_RUN:
- the whole backend suite and the release gate (by instruction: only the row's files and the auth / session neighbours on the PC). Worth a
  look in the gate: any test that signs two different users in on ONE test client and then expects the first user's session to be alive -
  that is exactly the replacement this row ends (the five such tests found by a search, in `test_remote_access.py`,
  `test_remote_admins_default.py` and `test_remote_hardening.py`, are in the green run and pass);
- the test server's runner watch (the server was off and was not contacted; `push_watch` does not run). Command for the lead, on the runner,
  in a worktree of this branch:
  `cd smplwise_vms/backend && python -m pytest tests/test_auth_replace_gaps_2740.py tests/test_remote_signin_replaces_arx_2720.py
  tests/test_local_identity.py tests/test_local_passkeys.py tests/test_app_session_295.py tests/test_app_refresh_295.py
  tests/test_remote_access.py -q -p no:cacheprovider -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1`;
- a real phone app (Android / iOS WebView), a real browser's cookie handling of the new pending-cookie path, a real passkey and a real Home
  Assistant sign-in: everything above uses the fakes (`fake_ha_core`, `webauthn_fake`, test clients);
- no frontend file changed, so no eslint, tsc or Playwright lane applies.

## 4. Open questions (built with the recommendation)

1. **The same user signs in again over their own live session (an Arx user's new sign-in, the phone app's redeem over the same user's
   platform or `l.` session).** Recommended and built: only that session ends (a copy of the old value opens nothing, its sockets close); the
   phone app's saved sign-in minted from it, the device token and the browser push stay. Ending them as a sign-out does would end, at every
   cold start of the app, the very family the redeem just used. Alternative: end everything as a sign-out does (breaks the app's saved
   sign-in).
2. **The pending cookie's path.** Recommended and built: `<remote path>/api/v1/auth/` (every sign-in route receives it, so the step is
   dropped on the server). Alternative: keep `.../auth/local/sign-in` and only clear the cookie in the browser from the other routes - the
   record then stays live in memory for up to five minutes for whoever copied the value.
3. **A same-user platform session whose token carries no `iss`, replaced by the redeem.** Recommended and built: left as it is (a family may
   be anchored on that very session; real HA tokens always carry `iss`). Alternative: end it anyway.
4. **A replaced platform session of another user: also record its HA sign-in as revoked (`remote_revoked_chains`), so that browser cannot
   re-exchange a fresh token of it?** Recommended and built: no - the replacement ends what `logout` ends, and `logout` does not record it
   (the HA sign-in itself is still the other user's). Alternative: record it, as "sign out everywhere" does.

## Registry lines for the lead

- `AUTH-REPLACE-GAPS-2740` (2.74, P3): every sign-in that replaces a live session in the browser ends it as a sign-out of it does -
  whatever its kind (platform, Arx user, the phone app's web session) and whatever the route (the platform's login, an Arx user's password,
  code step and passkeys, the phone app's redeem), only after the new sign-in succeeded; the same user's session ends alone (the phone keeps
  its saved sign-in); an open second step is dropped and its cookie cleared (the pending cookie now on the sign-in routes' common prefix).
  Files: `smplwise_vms/backend/smplwise/services/ha_user_auth.py`, `services/local_identity.py`, `services/app_session.py`,
  `routers/local_identity.py`, `routers/local_passkeys.py`, `routers/remote.py`, `routers/app_refresh.py`,
  `smplwise_vms/backend/tests/test_auth_replace_gaps_2740.py`, `tests/test_local_identity.py`, `docs/changes/APPREFRESH-SESSION-EXCHANGE-SPEC.md`,
  `docs/changes/CR-USR2-ARX-ONLY-IDENTITY.md`, this note. No migration. Depends on AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 (cut from it). Source:
  security review of the 2.73 public surface, L-1 and L-2.
- test_catalog: the 19 tests of `test_auth_replace_gaps_2740.py` (fakes only; a real phone, browser, passkey and HA: NOT_RUN), and the changed
  assertion of `test_local_identity.py::test_administrative_permissions_wait_for_the_second_factor`.
