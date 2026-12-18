# REMOTE-SIGNIN-TESTS-2720 - tests for the platform sign-in over a live Arx cookie, and the replaced Arx session ends on the server

Branch `pilot/REMOTE-SIGNIN-TESTS-2720` (worktree `C:\cloude\wt-remsign-2720`), cut from `v2.71.0` (`57d805184`), for 2.72. Source: the review
`REVIEW_REMOTE_SIGNIN_2700_2026-12-18` (test gaps 1 and 2, note 3). No install, no site or device contact, no write to a recorder, camera, go2rtc,
Home Assistant or WisKey. `management/*.json` is not edited (registry lines at the end). No migration.

## State and next step

**State: done and pushed; nothing is merged, the lead decides what joins a train.** Two new test files and one small product change.

Next step: the lead merges the branch into the 2.72 train. The frontend spec has never been executed (section 4, NOT_RUN): run it first, fix it if a selector or route is off.

## 1. Frontend: who sends the `platform` mark (gap 1)

`frontend/tests/unit-arx-signed-in-flag-2720.spec.ts`. The existing `unit-arx-platform-signin-2700.spec.ts` sends the `arx-signed-in` event by hand,
so it tests `boot.ts` only. The new spec drives the real sign-in page (`arx-login.ts`, bundled as it is, mocked same-origin server) and reads the
`detail` of the event it dispatches:

- Arx user, password: `detail` is `null` (no mark).
- Arx user, second-step code: no mark.
- Home-system user, password only: `{ platform: true }`.
- Home-system user, second-step code: `{ platform: true }`.

Not covered (need a WebAuthn ceremony or the forced-change screen, more than a mocked page): the two passkey routes (`onHaPasskeyFactor`,
`onEnrolPasskey`, both marked) and the Arx-user forced password change (unmarked). They stay as the review left them.

## 2. Backend: the platform sign-in replaces a live Arx cookie (gap 2)

`smplwise_vms/backend/tests/test_remote_signin_replaces_arx_2720.py` (4 tests, fakes only). `POST auth/session` with an HA token, arriving with a
live `l.` cookie, for a regular Arx user and for a support-window installer:

- the answer sets the same cookie name and path (`arx_session`, `/arx/`), and the next `GET me` answers as the home-system user (not as the Arx
  user, not as the installer, and the installer's support-window flag is gone);
- the old cookie value, sent alone by a fresh client, is refused (401) - this is note 3 (section 3).

The first two pass on `v2.71.0` unchanged (they pin the assumption the 2.70 change rests on: the two cookies share name and path). The last two were red.

## 3. Note 3: the replaced Arx session stayed valid on the server

**Red first** (before the fix): `test_the_replaced_arx_session_is_not_valid_on_the_server_any_more` and the installer twin failed - the old value
still answered 200 after the platform sign-in had replaced the cookie in the browser (2 failed, 2 passed).

**Root cause.** `ha_user_auth.exchange` passes the old cookie as `replaces` to the home-system session store only; an `l.` value is not in that store,
so the Arx chain was never ended.

**Fix (minimal).** After the platform session is created, an `l.` cookie it replaces is ended like a sign-out of that browser:
`local_identity.end_replaced(db, cookie)` revokes its chain (reason `logout`, an existing value of the CHECK list - a new reason would need a
migration), drops a pending second step of that user, and writes the audit row `auth.local.session.revoked` with reason `replaced`. A failure is
logged and never breaks the platform sign-in (which has already succeeded). Only after a successful exchange: a refused platform sign-in leaves the
Arx session alone.

## 3b. Follow-up after the 2.72 server run and the security review

- **Spec failure (2 of 23 on the server).** Cause: the mocked page was `http://arx.test`, not a secure context, so `crypto.subtle` is missing and the
  home-system sign-in's PKCE step (`pkcePair`) threw before any request - no event, no code field. The spec now uses `http://localhost:4399` (secure
  context, every request routed, nothing listens). The assertions are unchanged (`{platform: true}` on both home-system routes). NOT re-run here: the PC queue did not reach
  the job in 20 minutes (cancelled); the lead runs it on the server.
- **Review F1.** `end_replaced` returned when the row it found was already revoked, but a row revoked by a rotation within `ROTATE_GRACE_S` (60 s)
  still resolves to its live successor. It now ends the chain in that case too; a rotation older than the grace ends nothing. Red first (the live
  row stayed), then green. Tests: `test_a_cookie_rotated_a_moment_ago_is_replaced_too`, `test_a_value_rotated_long_ago_ends_nothing`.
- **Review F2.** The audit row `auth.local.session.revoked` (reason `replaced`) now carries the masked address and the user id who replaced it
  (`ip`, `by`), like the sign-out row. Red first (`KeyError: 'by'`). Test: `test_the_audit_row_names_the_address_and_the_user_who_replaced_it`.
  Not done (review recommendation for a later migration): `replaced` as a `revoked_reason` value. F3 (sockets close on the background pass) unchanged.

## 4. Results

- `tests/test_remote_signin_replaces_arx_2720.py`: red 2 failed / 2 passed before the fix, then 4 passed; after the follow-up 7 passed (the F1 and F2 tests were red first).
- `tests/test_local_identity.py` (the neighbour that signs in and out around this code): 41 passed.
- `tests/test_support_window_2670.py`: 70 passed (after the fix).
- NOT_RUN: `unit-arx-signed-in-flag-2720.spec.ts` and `unit-arx-platform-signin-2700.spec.ts` (Playwright). The PC heavy-job queue did not move
  for over an hour (two long jobs held both slots, 12 waiting), so the specs were never executed: the new spec is written but UNVERIFIED (its
  mocked HA flow routes and selectors follow `unit-mfa-ha-passkey-2520` and `unit-arx-local-login`, nothing more). Also NOT_RUN: eslint and tsc for
  it, and the end-to-end scenario of review gap 3 (installer signed in, then the platform sign-in in the same browser, real browser).
  Command for the runner: `npx playwright test -c playwright.unit.config.ts tests/unit-arx-signed-in-flag-2720.spec.ts tests/unit-arx-platform-signin-2700.spec.ts --workers=2`.
- Server (`r.sh`) lanes and the push check: not touched, by the lead's instruction.

## Registry lines for the lead

- `REMOTE-SIGNIN-TESTS-2720` (2.72): unit spec for the `arx-signed-in` mark, backend test for the cookie replacement, session end on replacement.
  Files: `frontend/tests/unit-arx-signed-in-flag-2720.spec.ts`, `smplwise_vms/backend/tests/test_remote_signin_replaces_arx_2720.py`,
  `smplwise_vms/backend/smplwise/services/local_identity.py` (`end_replaced`), `.../ha_user_auth.py` (one call in `exchange`).
- Follow-up, not done: review gap 3 end to end; review note 4 (two tabs, two users) stays out of scope.
