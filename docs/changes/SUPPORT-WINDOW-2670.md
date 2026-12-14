# SUPPORT-WINDOW-2670 - a support window for the installer

A site's manager gives an installer access for two hours, a day or a week, and it closes by itself.

## State and next step (kept current)

| Stage | State |
| --- | --- |
| 1 Design (this page) | written 14.12.2026 |
| 2 Server with tests | not started |
| 3 Screen | not started |

Branch `pilot/SUPPORT-WINDOW-2670`, base `release/2641-all` (b7f874d92). Row for a January version, not for 2.64.1. Migration number
0241 is reserved for this row. Next step: failing server tests (`tests/test_support_window_2670.py`), then migration 0241, the service,
the gate, the routes.

An independent security review has to pass before this row boards a version.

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

NOT_RUN - nothing is built yet.
