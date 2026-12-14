# SUPPORT-WINDOW-2670 - a support window for the installer

A site's manager gives an installer access for two hours, a day or a week, and it closes by itself.

## State and next step (kept current)

**WIP, stopped on 14.12.2026 about 23:40 because the account's weekly quota ran out. Not ready for a version.**

| Stage | State |
| --- | --- |
| 1 Design (this page) | written |
| 2 Server with tests | written, pushed; its own test file is green (39 of 39); the neighbouring tests have not finished |
| 3 Screen | written, pushed; the type check of the application and eslint on the touched folders are clean; never built or opened in a browser |

Branch `pilot/SUPPORT-WINDOW-2670`, base `release/2641-all` (b7f874d92). Row for a January version, not for 2.64.1. Migration 0241.

What was run, with its result:

- `tests/test_support_window_2670.py` before the code: red at import (the module did not exist) - the expected red.
- The same file against the first server version: 33 of 39 passed, 6 failed. Causes found: (a) routes that use another credential (a notice
  screen's address, a phone's token) were counted as leaks by the test - the test now compares them with an anonymous caller; (b) the test
  listed no sockets - it now takes them from the routers; (c) a wrong address in the test; (d) two running-picture tests: the fake relay
  ended at once, because the helper class makes `asyncio.sleep` return immediately; (e) a window that a *request* had already seen as over
  was not picked up by the closer - a real fault, corrected (`worker_due`, the `written` mark). After the corrections the
  whole file ran again on the PC: **39 of 39 passed** (23:34).
- Front end on the PC (23:39): `tsc --noEmit -p tsconfig.json` no errors; eslint on the touched sources no findings. The specs' own type check
  did not run.
- Migration 0241 against an in-memory database: runs twice; a second open window, an extension, a widening and a reopening are refused.

Queued on the runner at 23:35 and left to run by themselves (read `~/work/SUPPORT-WINDOW-2670-out/log.txt` first; no line there = not run):
55 backend test files (job `be:n1`), and the type check, build, static checks, unit specs and the evidence spec on three sizes.

NOT_RUN when this was written: the neighbouring backend tests, the type check of the specs, the build, the bundle budget, both new front-end specs, pictures on any
size, pixel baselines.

Exact next commands, if the queued jobs left no result (the runner script is in place: `~/work/sw2670_job.sh`; it makes the worktree `~/work/SUPPORT-WINDOW-2670`, results in
`~/work/SUPPORT-WINDOW-2670-out/log.txt`):

1. `~/work/slotb.sh ~/work/sw2670_job.sh sync be:n2:test_support_window_2670,test_local_identity,test_local_auth_inventory,test_remote_access,test_backup,test_rbac,test_home_interface,test_migrations,test_singletons_registered,test_wire_route_coverage_2460,test_wire_ratchet_2480,test_error_contract_inventory_2490,test_i18n_backend_2490,test_plan_routes_unique,test_router_sql_ratchet_2620`
2. `~/work/slotb.sh ~/work/sw2670_job.sh tsc build static budget unit:tests/unit-support-window-2670.spec.ts,tests/unit-arx-local-login.spec.ts`
3. `~/work/slotb.sh ~/work/sw2670_job.sh pw:sw:evidence-support-window-2670:desktop,tablet,mobile:` and look at the pictures
4. The pixel baselines of Settings > users > Arx users (the card is new there), then remove the runner worktree.

What the independent security review must look at first:

- `services/support_windows.py`: `check` (the gate), `ALLOWED`, the clock (`_left`, `_counter`), `close`, `worker_loop`.
- `services/local_identity.py`: the two call sites (`remote_principal`, `remote_principal_ws`), `create_session`, `issue_link`, `use_link`,
  `sign_in`, `second_factor_step`. Any way to become a principal that does not pass there (`auth.shared_steps` calls `enforce` once more).
- `rbac.py`: `INTERNAL_ROLES` and `only_own_bindings` - no other user may gain from the role, the installer may gain from no other role.
- `routers/media.py` with `guard_lease`: a running picture after the end, also without the database.
- `services/support_technical.py`: what leaves the system (people, addresses, serial numbers); `services/backup.py`: nothing of a window in an
  archive, and none open after a restore.
- Known limit: a restore of the whole add-on from a platform backup taken while a window was open opens it again until its own end.

## 1. How it works today (what was read)

- Two kinds of users: the ones of the system infrastructure, and the product's own sign-in users (USR2, `services/local_identity.py`:
  remote channel only, off until an administrator turns it on, first sign-in by a one-time link, never a system administrator).
- Every authenticated HTTP request passes `auth.shared_steps`; every product socket passes `routers/media._principal_for_ws`. Both run
  the same central path gates (the required-sensors gate, the home-interface gate).
- Roles are granted by bindings; a binding has `expires_at`, and an expired one is dropped on every authorisation
  (`rbac._active_bindings`). The emergency-open role already uses this for time-limited grants.
- A live picture is held by a lease (`services/leases.py`): checked again within about a second of a revocation, and at least every 20 s.
- The audit log stores who, what, allowed or denied; 365 days. The step-up question is asked by `rbac.require` for the permissions on
  its list (off until the owner turns it on).

## 2. What is reused

| Need | Existing mechanism |
| --- | --- |
| Sign-in, session, one-time link, password, rate limits | the product's own sign-in users - no second sign-in system |
| The end time of the access | the binding's `expires_at` and the session's `expires_at` |
| Ending at once | `_end_access` (sessions, links, pending steps, tokens) + `revocation.mark` + closing the sockets |
| Ending a running picture | the camera lease |
| Refusing everything outside the scope | a central path gate, same place and same form as the home-interface gate |
| Who may open | the existing permission `identity.local.manage` (system administrators), step-up included |
| The record | the audit log, under the installer's own name |
| The technical data | the health report, recorder health, video reachability and log-export builders, with their own redaction |

## 3. What is new

1. Table `support_windows` (migration 0241, additive): one row per window - whose, who opened it, when, until when, what was ticked, how
   it ended, and the summary.
2. One temporary user per window, created with the window and closed with it. Its name is the installer's name as the manager typed it, so
   the audit rows and the summary belong to this window and to nobody else.
3. Two internal roles (`support_window`, `support_window_live`). They are not in `roles.json`, so no picker, no custom role and no general
   grant route can hand them out, and they count only for the user of an open window.
4. The gate: for the user of a support window everything is refused except a short fixed list (its own page, its own data, signing out).
   Anything added to the product later is refused by default, because the list says what is allowed and not what is forbidden.
5. The installer's page and its data: health checks, recorders, cameras (state only), video service, storage, versions; a "check again"
   button; optionally the live picture and the diagnostics file, when the manager ticked them. No people, no recordings, no audit data, no
   settings.
6. A worker that closes a window at its end and writes the summary.

## 4. The rules

- Off until a manager opens a window. If the product's own sign-in is off on this system, the card says so; it is never turned on by itself.
- Durations: 2 hours, 1 day, 1 week. One open window at a time. No extension: the manager opens a new one.
- The end is checked on the server: on every request, on every socket, in the lease of a running picture.
- The manager ends it at once with one button. The installer can end it too (signing out does not end the window).
- The installer cannot extend, widen, create a user, a token, a link, a passkey, a registered phone or a push subscription.
- Everything is audited under the installer's name; the manager sees a short summary afterwards.

## 5. What can go wrong, and the answer

| Risk | Answer |
| --- | --- |
| The clock of the machine is set back | the time left is the smaller of "end minus clock" and a counter that does not depend on the clock; the last seen time is stored, so a restart does not help either. A clock set forward closes the window early (fail closed) |
| A route forgets to check | the gate is central and refuses by default; a test sweeps every route of the product, and fails on a new one that answers |
| A route that skips the shared steps (device tokens, action tokens) | no such token can be made inside a window; the sweep covers these routes too |
| A token or a session made inside the window outlives it | the session is capped to the end of the window, all other tokens are refused, and the user is closed with the window |
| A socket or a picture stays open after the end | the worker moves the revocation generation and closes the sockets; the lease ends the picture |
| The general users screen changes the temporary user (role, password, link) | the general routes refuse a support user |
| A backup taken while a window was open is restored later | a restore closes every open window; without an open window the user has no permission at all |
| The worker does not run | nothing depends on it for the refusal: every request reads the window itself |
| The database cannot be read | refused |
| The diagnostics file carries something private | the existing redacted log bundle, unchanged; off until the manager ticks it |
| Two managers open at the same moment | one open window, enforced by a unique index |

## 6. Open questions (the recommendation is what gets built)

1. May the installer change settings in the window? Recommendation: no, only look and check again (first version).
2. Live picture? Recommendation: off until the manager ticks it when opening.
3. Who may open? Recommendation: system administrators only.
4. Extending an open window? Recommendation: no; open a new one.
5. More than one window at a time? Recommendation: one.
6. The diagnostics file? Recommendation: off until the manager ticks it.

## 7. Tests

See "State and next step": `tests/test_support_window_2670.py` 39 of 39 passed on the PC. Everything else is NOT_RUN.
