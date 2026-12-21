# AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 - a platform sign-in that replaces a live Arx session ends what a sign-out ends

Branch `pilot/AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730` (worktree `C:\cloude\wt-replacelogout-2730`), cut from `origin/release/2720-all` (`bc0652bb2`,
which already carries REMOTE-SIGNIN-TESTS-2720 and `local_identity.end_replaced`), for 2.73. Source: the security review of the 2.72 train,
finding F3. No install, no site or device contact, no write to a recorder, camera, go2rtc, Home Assistant or WisKey. `management/*.json` is not
edited (registry lines at the end). **No migration** (no new value in the `auth_local_sessions` CHECK list).

## State and next step

**State: done and pushed; nothing is merged, the lead decides what joins a train.** Backend only (three service files, two test files, one row
in the session-exchange spec). No frontend change.

Next step: the lead merges the branch into the 2.73 train. The runner watch (`pilot-AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730__<sha8>.json`) runs the
mapped backend tests after the push.

## 1. What a sign-out ends, and what the replacement ended (before this row)

A sign-out is `DELETE auth/session` (`routers/remote.delete_session` -> `ha_user_auth.logout`). A replacement is `POST auth/session` with an HA
token while the browser still holds a live Arx cookie (`ha_user_auth.exchange`); the answer sets the platform cookie under the same name and path.

| What ends | Sign-out of an `l.` session (`local_identity.logout`) | Replacement of an `l.` session (2.72) | Sign-out of an `a.` session (`app_session.logout`) | Replacement of an `a.` session (2.72) |
|---|---|---|---|---|
| The session itself (a copy of the old value opens nothing) | yes (chain, `logout`) | yes (chain, `logout`) | yes (`web_sign_out`) | **no** |
| Its WebSockets, in the same request | yes (`_close_sockets` in the route) | **no** (the background pass, tick 5 s) | yes | **no** |
| Families minted from it (the phone's saved sign-in) | yes (`revoke_chain` -> `revoke_anchor`) | yes | yes (its family, `web_sign_out`) | **no** |
| Browser push of that sign-in | yes (`revoke_chain`) | yes | yes (`sign_ins`) | **no** |
| Device token and push registration of the phone | inside the app (user agent mark) | **no** | that device | **no** |
| The pending second step of that user | yes | yes | - | - |
| Audit row | `auth.local.session.revoked` `logout` | same action, `replaced` | `auth.app_session.signed_out` `web_sign_out` | none |
| Device pinned key | - | - | released (the user's own end, Q296) | - |

## 2. Root cause

`exchange` handled only the `l.` prefix, called `local_identity.end_replaced` (which ends the chain but not the device credentials) and did not
call `_close_sockets()` afterwards, which the sign-out route does. An `a.` cookie (the phone app's WebView session, SESSIONEXCH2) was not looked
at: it is not in the platform session store, so it stayed valid on the server until its own idle or absolute expiry.

## 3. Fix

- `ha_user_auth.exchange`: for a replaced `l.` or `a.` cookie, after the platform session exists, the matching `end_replaced` runs and then
  `await _close_sockets()` (the same call the sign-out route makes), so the queued sockets close with code 4401 in the same request.
- `local_identity.end_replaced`: now also calls `presence.end_on_sign_out(conn, user, "replaced", user_agents=(request UA, session UA))` - the rule
  `logout` uses: a replacement made inside the phone app ends the replaced user's device token and push registration; in a desktop browser the
  phones are left alone. Audited `presence.device.credentials_ended`, reason `replaced`.
- `app_session.end_replaced` (new), the twin of `app_session.logout`, never raises:
  - the web session ends (`revoked_reason = 'sign_in_replaced'`; `replaced` already means "a redeem or a new family replaced it" on these
    rows), its cache entry is dropped and its sockets queued;
  - **another user** signed in over it: the family ends too (`sign_in_replaced`), so the app cannot silently sign the phone back in as the
    replaced user, and this device's token, push registration and the session's browser push end (`presence.end_on_sign_out`, `device_ids`,
    `sign_ins`) - as on the web sign-out (decision 394). The device's pinned key is **kept**: only the user's own end releases it (Q296), and
    the person who signed in over the session is not shown to be that user;
  - **the same user** signed in again: only the web session ends; the saved sign-in and the device token stay, so the app's next exchange
    works (question 1 below);
  - one audit row `auth.app_session.signed_out`, reason `replaced`, details `{session, family, ip (masked), by, saved_sign_in_ended}`.
- `docs/changes/APPREFRESH-SESSION-EXCHANGE-SPEC.md` section 12: one row for this event.

Not changed: a refused platform sign-in ends nothing (both prefixes; tested for `a.`). The local CHECK list (`replaced` as an
`auth_local_sessions.revoked_reason`) is left for a later migration, by instruction. The `a.` rows have no CHECK, so they carry the exact reason.

## 4. Tests

New, written first and red before the fix:

- `tests/test_remote_signin_replaces_arx_2720.py` (3 new):
  - `test_the_replaced_sessions_sockets_close_at_once_as_on_a_sign_out` - red: the socket was still queued for the background pass;
  - `test_a_replacement_inside_the_phone_app_ends_the_replaced_users_device_token` - red: the device token still answered 200;
  - `test_a_replacement_in_a_desktop_browser_leaves_the_phone_alone` - a guard, green before and after (the session still ends; the phone does not).
- `tests/test_app_session_295.py` (4 new, `-k 2730`):
  - `test_2730_another_users_platform_sign_in_ends_the_web_session_as_the_web_sign_out_does` - red: the old `a.` value still answered 200;
  - `test_2730_the_same_users_platform_sign_in_ends_only_the_web_session` - red: the old value still answered 200;
  - `test_2730_the_replaced_web_sessions_sockets_close_at_once` - red: the socket was never closed;
  - `test_2730_a_refused_platform_sign_in_ends_nothing` - a guard, green before and after.

Red runs (PC, single files, before the fix): `test_remote_signin_replaces_arx_2720.py -k "sockets or replacement"`: 2 failed, 1 passed;
`test_app_session_295.py -k 2730`: 3 failed, 1 passed.

Green run after the fix (PC, one run through `run_heavy.sh`, from `smplwise_vms/backend`):
`python -m pytest tests/test_remote_signin_replaces_arx_2720.py tests/test_local_identity.py tests/test_support_window_2670.py
tests/test_app_session_295.py tests/test_app_session_cache_race_2443.py tests/test_app_session_fixtures_sx25.py tests/test_xsecfix_297.py
tests/test_xsecfollow_297.py tests/test_remote_access.py -q -p no:cacheprovider -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1`
-> exit code 0, **361 passed**, 0 failed, 0 errors, 0 skipped (counted from the progress line: the pyproject's `-q` plus this `-q` hide the
final count line). The app neighbours were found by `a.` / device token: `test_app_session_*` (web sessions), `test_xsecfix_297` /
`test_xsecfollow_297` (device token on sign-out), `test_remote_access` (the exchange and the sign-out route).

`ruff check` (the `F` rules of the gate's backend lint) on the three product files: all checks passed.

NOT_RUN:
- the whole backend suite and the release gate (by instruction: only the row's files on the PC; the test server was busy with a full run);
- the runner watch result after the push (it runs by itself once the server is free; the lead reads
  `~/smplwise-results/watch/pilot-AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730__<sha8>.json`);
- a real phone app (Android WebView) and a real Home Assistant sign-in: everything above uses the fakes (`fake_ha_core`, test clients).
- No frontend file changed, so no eslint, tsc or Playwright lane applies.

## 5. Open questions (built with the recommendation)

1. **The same user signs in again through the platform login inside the app's WebView, over that user's own web session.** Recommended and
   built: only the web session ends; the saved sign-in and the device token stay (the identity on the phone did not change; the app's cold-start
   exchange must not lose its saved sign-in). Alternative: end the family as for another user.
2. **Release the device's pinned key when another user replaces the web session?** Recommended and built: no (Q296 - only the user's own end
   releases it). Alternative: treat it like the web sign-out and release it.
3. **`replaced` as a reason in the `auth_local_sessions` CHECK list** (review F2): still for the next migration that touches that table.

## Registry lines for the lead

- `AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730` (2.73): a platform sign-in over a live Arx session (`l.` or the app's `a.`) ends what a sign-out ends -
  sockets at once, the device token inside the app, and the `a.` web session (with its family for another user; the pin kept). Files:
  `smplwise_vms/backend/smplwise/services/ha_user_auth.py`, `services/local_identity.py`, `services/app_session.py`,
  `smplwise_vms/backend/tests/test_remote_signin_replaces_arx_2720.py`, `smplwise_vms/backend/tests/test_app_session_295.py`,
  `docs/changes/APPREFRESH-SESSION-EXCHANGE-SPEC.md`, this note. No migration. Source: security review of 2.72, F3.
- test_catalog: the 7 new backend tests above (fakes only; real phone and real HA: NOT_RUN).
