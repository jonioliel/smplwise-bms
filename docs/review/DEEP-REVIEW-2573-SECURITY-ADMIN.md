# DEEP-REVIEW-2573-SECURITY-ADMIN - fifth deep review pass, area 1 (the routers, listeners and screens the fourth pass left unread)

29.11. Area `SECURITY-ADMIN` (id prefix `SA5`). Reviewed source: `c8b659df9` (`origin/release/2570-train`), read-only detached
worktree. Scope = the "still not covered" list of `DEEP-REVIEW-2572-SECURITY-ADMIN.md`:

- routers: `access_control_schedule_writes`, `door_windows`, `access_groups`, `tickets_admin_*` (base, catalogue, departments,
  locations, people, settings), `plan_geometry`, `plan_bakes`, `plan_package`, `plan_ifc`, `temperature`, `elevators` - per route:
  the permission, the scope of every id in the path and the body, the audited refusal, fail-open paths;
- listeners: `services/partner/webhooks.py`, `services/tickets/public_server.py`, `public_app.py`, `public_portal.py`,
  `public_store.py`, `services/cast_sessions.py` (with `routers/cast.py`);
- admin screens: `system-access-parity`, `-health`, `-audit`, `-control`, `system-multimedia`, `system-fleet-report`,
  `system-plan-view`, `system-presence` (the load / save logic; not every render template).

Also read, because the train moved since the fourth pass: the merged diff of `FIX-SA4-2572` (`eaeb753a0`) for the files of this
area (section 6). Findings of SA-01/02, SA2-*, SA3-*, SA4-* are not repeated. No lab, no device, no product host, no secrets read.
**No test was run in this pass** (section 5): every finding is from reading the code at the head above.

One fact of the platform decides several findings and is worth stating once: `Database.connection` COMMITS the request's
transaction when the handler raises an `ApiError` (`db.py:1096-1098`, so that the audit row of a refusal is kept). A route that
writes and then refuses therefore keeps its writes, unless it rolls back itself (`rollback_and_restart`, a savepoint).

## 1. Summary

| Id | Severity | Status | Title | Where (at `c8b659df9`) |
|---|---|---|---|---|
| SA5-01 | medium | CONFIRMED (read) | Cast: the rules of `start` are not asked again for a running cast. `switch` lets a holder of `media.cast` without `media.public` change what a PUBLIC screen shows, works after the administrator turned the screen's cast switch off, and plays in Home Assistant in the STARTER's name; turning casting off (installation, screen, the "permanent" mark) does not end a running cast and the janitor never looks at those switches | `services/cast_sessions.py:827-869` (contrast `:689-718`), `:976-1005`, `:178-219`, `:318-349`; `routers/cast.py:105`, `:131`, `:184` |
| SA5-02 | medium | CONFIRMED (read) | Emergency release: the path's incident id is compared with the confirmation's incident AFTER the release was written. A mismatch answers 409 and commits the release without dispatching it; for a LOCK the release is never sent at all (it is not a retryable phase) and the incident ends `released_partial` on its own after 30 s while the doors were never told | `routers/door_windows.py:648-660`; `services/door_emergency.py:504-524`, `:812-834`, `:743-747`, `:806-809`; `db.py:1096-1098` |
| SA5-03 | low | CONFIRMED (read) | Public listener: the per-network connection budget does not protect the global one (connections over the per-network cap still count and are kept up to 10 s), and the budget's trusted-proxy list is the one of the start - a change of `public.trusted_proxy_cidrs` reaches the edge but not the budget | `services/tickets/public_server.py:98-112`, `:150-164`, `:359-360`; `public_app.py:415-419`; `public_runtime.py:228-236` |
| SA5-04 | low (latent: webhooks cannot be switched on in this build) | CONFIRMED (read) | Partner webhooks: the "never wider than its creator" rule and the suspension that FIX-SA4-2572 gave the tokens do not exist for endpoints (the push of the same data); a `410` answer disables an endpoint for good with no audit row, no notice and its sealed secrets kept; a ping re-activates a manually paused endpoint; queued and redelivered events keep the personal fields and the restriction of the moment they were queued | `services/partner/webhooks.py:193-223`, `:226-258`, `:347-361`, `:496-498`, `:808-819`, `:839-854`; contrast `services/partner/core.py:283-325` |
| SA5-05 | low | CONFIRMED (read) | Doors: `GET /doors/windows/state` has no permission gate (any signed-in user reads the door-window settings); the emergency state and incident reads give a building-scoped emergency holder - and, for the paused-program list, anyone with `access.read` somewhere - the door names of every building | `routers/door_windows.py:97-134`, `:554-587`, `:718-727`; `services/door_emergency.py:285-302` |
| SA5-06 | low | CONFIRMED (read) | Temperature: the unit list hands the door statistics of the last 24 hours (openings, minutes, longest) to a viewer who may not see the door sensor (the history route zeroes them); the power sensor (watts, name, duty cycle) has no visibility rule at all | `routers/temperature.py:323` (contrast `:1191-1192`), `:258-267` |
| SA5-07 | low | CONFIRMED (read) | Small items: screens (approve every detected screen in one press; a refusal recognised by the text of the message; errors that stay after a later success; a verification checklist kept in the browser only), schedule device reads and the library export leave no audit row, a schedule preview is consumed before the rate limit refuses, residual of FIX-SA4-2572 | section 2 |

Counts: 0 critical, 0 high, 2 medium, 5 low.

## 2. Findings

### SA5-01 (medium) - a running cast keeps rights nobody re-checks

`start` (`cast_sessions.py:664-789`) asks, in order: multimedia on, casting ready, the screen approved and readable, `media.cast`
at its anchor, `video.live` on the camera, the screen's own switch (`cast_json.allow`, `:707`), `media.public` on a public screen
(`:709`), the "permanent" mark, the service-identity rule (`:720-725`), the caps and a 5 s gap per screen (`:741-746`).

`switch` (`:827-869`) asks: the session is visible, the caller started it OR holds `media.cast` at the anchor
(`_can_manage`, `:504-511`), `video.live` on the new camera, casting ready. Nothing else. So:

1. **`media.public` is bypassed.** A public screen (lobby, cafeteria) needs the extra permission to be cast to. A user who holds
   `media.cast` on that floor but NOT `media.public` cannot start a cast there - but he can `POST .../sessions/<id>/switch` on the
   cast somebody else started and put any camera he may watch on the public screen. The session id is in the sessions list of
   everyone with `media.read` at the anchor.
2. **The screen's switch and the module are not asked.** After the administrator turned `allow` off for the screen (or switched
   the multimedia module off: `routers/cast.py:184` has no `_caster` / `store.enabled` check, unlike `start_session`), `switch` and
   `extend` (`:805-824`) still work on the running cast.
3. **The play goes out in the starter's name.** `_bridge(conn, settings, row["started_by"], "play", ...)` (`:857`): the camera user B
   chose is played on the TV as Home Assistant user A. Arx's audit row names B; Home Assistant's own log names A. B does not need
   to pass the service-identity rule either.
4. **No rate on `switch`.** `start` has the 5 s gap per screen; each `switch` is a new `play_media` to the TV with no gap.

Turning casting off does not stop what runs:

5. `update_config` (`:178-219`, `PUT /multimedia/cast/config`) and `update_screen` (`:318-349`, `PUT .../screens/{key}`) only store
   the value. A running cast - a PERMANENT one has no expiry - goes on after `enabled: false`, after `allow: false`, after
   `permanent: false`, and after the screen's approval was withdrawn. The relay keeps serving its token (`cast_relay` knows only
   the token index). The janitor's `access_lost` (`:976-1005`, CAST-RELAY-HARDEN-2540) re-asks the camera, the users and
   `media.cast` / `media.public` of the STARTER - never the switches, the approval or readiness.

Scenario for 5: a meeting-room TV was marked permanent and shows the gate camera. The administrator decides it should not and
turns the screen's cast switch off (the screen list still shows "casting", nothing says the cast survives). The camera stays on
the TV until somebody finds the session and stops it.

Fix: one function `rules_for(conn, item, principal, camera, kind)` used by `start` AND `switch` (public, allow, approved,
module on, identity of the ACTING user, the gap); `switch` sends the play as the acting user (or refuses a switch by anyone but
the starter - an owner decision); `access_lost` also returns `cast_off` / `screen_not_allowed` / `not_approved` /
`permanent_revoked`; `update_config` / `update_screen` end the sessions they outlaw in the same request (ONE stop, the restore
rule) and say how many in the answer. Tests: a `media.cast`-only user switching a public screen (expect 403); `allow: false`
with a running permanent cast (expect it ended within one janitor round).

### SA5-02 (medium) - an emergency release that is recorded but never sent

`emergency_release` (`routers/door_windows.py:648-660`):

```
released = de.release(conn, settings, principal, token=..., confirmed=..., client_request_id=rid, ...)
if released != incident_id:
    raise ApiError(409, "confirmation_invalid", ...)
commit_now(conn)
de.submit(db, settings, incident_id, "release")
```

`de.release` (`door_emergency.py:504-524`) has by then consumed the confirmation, set the incident of the CONFIRMATION to
`releasing`, inserted its `release` door rows as `pending` and written the `released` audit row. The `ApiError` commits all of it
(`db.py:1096-1098`); `submit` is never called. What follows is the janitor's: after `PENDING_MAX_S` = 30 s `age_pending`
(`:812-834`) turns the pending rows into `unknown / deadline`. A retry is planned only when `_retryable` allows it - and the
release of a LOCK is never retried (`:743-747`, "it re-activates schedules"). `_recount` (`:806-809`) then ends the incident as
`released_partial` and sends the "released" notification.

Result for a lockdown: Arx shows the incident as over (the strip is gone, a new incident may start), the audit says "release
requested", every door reads "unknown" - and no release command ever left. The doors stay in the emergency lock, and the
incident can no longer be released (its state is not releasable). For an OPEN the release IS retried by the janitor, so it goes
out about 40 s late while the caller was told 409 "the confirmation is not valid".

Who can cause it: a holder of the emergency permission whose request names another incident id in the path than the one his
confirmation was prepared for - a client bug, a stale page (a drill of his own and a real incident are both "active" for him), or
on purpose. The page sends the right id today; the server must not depend on it.

Fix: compare before writing - `de.release(..., expect_incident_id=incident_id)` refuses (audited, nothing consumed or at least
nothing set to `releasing`) when the confirmation's incident is another one; or `rollback_and_restart(conn)` before the 409, as
`emergency_start` does for its duplicate. Independently: a `releasing` incident whose release rows all aged to `deadline` with
zero attempts sent should not be called released - keep it active and raise the "release failed" notification. Test: release
with a valid confirmation and a wrong path id - expect 409 AND the incident still `in_effect`.

### SA5-03 (low) - the public listener's connection budget

`ConnectionBudget.admit` (`public_server.py:98-112`) counts every new connection in `open` first; a connection over the
per-network cap (8) gets the verdict `busy`, which keeps it: its request is answered 503 and then it closes
(`connection_made`, `:150-164`) - and a client that sends no request holds it until the head timeout (10 s).

1. One address (not a trusted proxy) that opens about seven connections a second and sends nothing keeps `open` above the soft
   cap (64). From then on EVERY new connection, of every network, is `busy`. The per-network budget was meant to stop exactly one
   network from using the listener up; it only decides which answer that network's own connections get. Fix: a connection over
   the per-network cap is dropped (`transport.abort()`, as over the hard cap), or does not count towards the soft cap.
2. The budget takes its trusted networks once, in `PublicListener.start` (`:359-360`, from `PublicApp.trusted` =
   `deps.trusted_proxies`, `public_app.py:415-419`). A later change of `public.trusted_proxy_cidrs` calls
   `RUNTIME.set_trusted`, which updates `app.edge.trusted` only (`public_runtime.py:228-236`; the settings route says "the
   running listener follows at once"). Until the add-on restarts: a tunnel that was just made trusted is still one "network"
   with 8 connections for all visitors (503 busy under any load), and a proxy that was removed stays exempt from the cap. Fix:
   `set_trusted` also sets `SERVER.config.connection_budget.trusted`.

Read end to end and fine in this file: the request-head deadline, the lifetime retire / backstop, the write-stall abort, the
400 with the security headers, no access line, no signal handler, the bind and the stop.

### SA5-04 (low, latent) - partner webhooks

`core.GO_LIVE_PERMITTED` is `False` and `_active` (`webhooks.py:422-423`) checks it, so nothing here can run on an installation
today. To fix before that constant changes.

1. **Endpoints are outside the creator rule.** FIX-SA4-2572 made a token never wider than its creator in the place AND the
   department, re-checked on every request and by the janitor, suspended when the creator is disabled (`core.py:283-325`).
   `create_endpoint` / `update_endpoint` (`webhooks.py:193-258`) validate the restriction and the departments and ask nothing
   about the creator. An endpoint with an empty department list receives the events of every department (`:496-498`), with the
   ticket's title and description (`personal.ticket_text` is on by default) - the same data a token could not read - and keeps
   receiving after its creator was disabled. `partner.manage` is system-administrator only, so today the creator holds
   everything; the rule was still written for tokens and should hold for the push side: `creator_gap` at create / update, and
   the janitor's suspension for endpoints.
2. **`410` disables an endpoint silently.** `attempt_one` (`:817-819`): one answer `410 Gone` sets the endpoint `disabled`. No
   audit row, no notification (the circuit breaker's pause has both, `:831-835`), and unlike `delete_endpoint` (`:266`) the sealed
   URL and secret stay in the row. `disabled` is the "deleted" state: the endpoint leaves the list (`:321`) and every route
   answers 404 for it, so the administrator cannot see what happened or undo it. Fix: pause with `state_reason = 'gone'`, audit,
   notify - or, if it must be final, wipe the secrets and write the audit row.
3. **A ping resumes a paused endpoint.** `set_paused(False)` sends a paused endpoint to `pending` with an audited `resumed`
   row. The ping route on a PAUSED endpoint (manual or circuit) makes it `active` directly on success (`:810-812`), audited only
   as a ping. Fix: the ping activates `pending` only.
4. **Queued events outlive a narrowing.** The payload is built and filtered at enqueue time (`:501-503`). After the
   administrator turns `ticket_text` / `ticket_people` off, narrows the restriction or removes a department, the rows already
   queued (up to 5,000, retried for about 47 hours) and every later `redeliver` of a dead row (`:347-361`) still carry the old
   content. Fix: on such an update mark the endpoint's queued rows dead (`narrowed`) and refuse a redeliver of a row older than
   the endpoint's last narrowing.

Read end to end and fine: signing, the closed payload schemas (`build`), the savepoint around every hook, the place / entity
coverage per endpoint, no connection held during the network call, the target checked again before every attempt and the
request sent to the checked address with the host's name for TLS, no redirect, no proxy variables, the answer read bounded,
the delivery log without URL / body / secret, the router (`partner.manage` on every route).

### SA5-05 (low) - door reads that are not scoped

1. `windows_state` (`door_windows.py:97-134`) has no permission check. A signed-in user with no door permission gets empty door
   and rule lists - and `enabled`, the tier, `go_live_permitted`, `automation_actor` and the whole settings block (maximum hours,
   windows per day, quiet hours, relock grace and retries, whether exterior doors are allowed). No refusal, so nothing is
   audited (SA2-04 added the audited refusal to the calendar and the emergency reads only). Fix: the audited 403 when the caller
   sees no door and holds neither `access.windows.manage` nor `system.configure`; the settings block only for the latter.
2. `emergency_state` (`:554-587`): with `access.emergency.lock` or `.open` ANYWHERE (one building, one station) the answer
   carries the active incident with every door of it (`with_doors`), the last ten incidents of the installation (`recent`) and the
   paused-program list with the door labels of every building. `incident_view` (`door_emergency.py:298-301`) adds the
   paused-program labels even with `with_doors=False`, so the red strip of a plain `access.read` holder names doors he may not
   see. `emergency_incident` (`:718-727`) returns any incident with all its doors to any holder. The door-windows screen filters
   the same lists by the reader's doors (`:117-129`); these reads do not. Fix: filter doors and paused programs by
   `dw.visible_doors` (count the rest as "N more"), `recent` and the single read by the incident's scope
   (`authorize(permission, scope_target(...))`).

Checked and fine in this router: every rule write requires `access.windows.manage` on EVERY door of the stored rule and of the
body; override / confirm-closed derive the station from the occurrence row; open-for, program preview / apply check the door
of the path; settings, flags and attestation are `system.configure`; every write needs `confirmed: true` and an identified
person; refusal rows are kept (the commit-on-`ApiError` rule).

### SA5-06 (low) - temperature: the door and power parts

The module's rule (router docstring; `services/temperature_access.py`): a unit is visible through its temperature sensor, "its
door part only through the door sensor".

1. `_unit_out` (`temperature.py:323`) copies `door_opens`, `door_total_min`, `door_longest_min` of the last 24 hours into
   `stats_24h` for every caller. `history` (`:1191-1192`) zeroes exactly these three when `door_vis` is false, and the list hides
   the door state, the door alarm and the door intervals. A floor-scoped viewer who may not see the door sensor of a unit reads
   how often and how long its door was open from the list (`GET /infra/temperature`, `GET /infra/temperature/{id}`).
2. The power sensor has no rule: `_phase3` (`:258-267`) returns the watts, on / off, the sensor's friendly name and the duty-cycle
   insight to everyone who sees the temperature sensor, wherever the plug is placed.

Fix: zero the three door numbers in `_unit_out` when `not door_visible`; a `power_visible` flag in `Scope.filter` like the door's.

Checked and fine: every operator route goes through `_one_visible` (404 for an invisible unit); ack / mute / maintenance need
`infra.temperature.ack` AND the unit visible; the report, its PDF, the link and the send check every unit id against the
caller's visible set; schedules re-check what the SENDER may see when they run; manage routes validate every linked sensor
against the setter's `devices.read` scope; the ticket route passes through the tickets module's own creation rules.

### SA5-07 (low) - small items

Screens (logic read; the lists are view-only except where said):

1. `system-multimedia.ts:244-254`, `:457`: "approve all detected screens" approves every unapproved screen in one press, with no
   confirmation and no list of what will be approved. Approval is the gate for control and for casting; a newly discovered
   device is approved with the rest. `:451`: the module's master switch is one press too.
2. `system-multimedia.ts`: `approveAll`, `link`, `saveRemote` do not clear `this.error`; an old error stays next to "saved".
3. `system-presence.ts:184-187`: "forbidden" is recognised by the message text (`/403|אין הרשאה/`), the SA4-07 item 7 pattern in
   another screen: in English the refusal shows as an error and the defaults look like the stored settings.
4. `system-access-parity.ts`: the side-by-side verification checklist ("a screen moves to Arx after its check") is kept in the
   browser's storage only - not shared between administrators, gone with the browser data; nothing on the server records that a
   screen was verified.
5. `system-fleet-report.ts:587`: turning the fleet report ON (data starts leaving the installation) is one press of a toggle.
   `system-access-control`, `-audit`, `-health`, `system-plan-view`: no finding (view-only or explicit save; stale answers are
   handled by `Resource`).

Backend:

6. `access_control_schedule_writes.py:400-469`, `:709-715`: the schedule READ actions (`readiness`, `dependencies`, `assess`,
   `plan_preview`, `claim_preview` - each starts a read of a physical station that can take two minutes and holds the station's
   cooldown) and the library export leave no audit row, also when refused (429, station offline). Only writes are audited. Fix:
   one `intercom.schedule_read` row per device read and per export (ids only).
7. Same file `:544-566`: `_preview_or_refuse` consumes the one-use preview before `_limits` may refuse with 429 - the person must
   run the check again although nothing was sent. Fix: `_limits` first.
8. Residual of FIX-SA4-2572 (SA3-06): the 10-minute limit is for a pulse WITHOUT a check run. With `parent_run_id` the router
   (`routers/wiskey_validation.py:193-198`) requires only a visible run of kind `checks` and "no pulse for this station in it" -
   not that the run covered the station, nor that it is recent or still open. Every old check run is one more door pulse per
   station. (System administrator, local session, typed station name, witness, step-up all still apply.) Fix: the parent must be
   the newest run, include the station and be younger than N minutes.

## 3. Object-scope check (IDOR) - what was read and the verdict

Rule checked per route: the object named by a path or body id is looked up, and the permission is evaluated on THAT object's
place (or the nested id is proven to belong to the parent that was checked).

| Family | Verdict |
|---|---|
| `access_control_schedule_writes` | fine: one gate (unrestricted `access.schedules.manage` or `system.configure`) before the body; previews are bound to the user, the kind and the subject (draft digest, station); the deploy re-reads the plans and compares revisions; items 6-7 of SA5-07 |
| `door_windows` | writes fine (see SA5-05 "checked and fine"); reads: **SA5-05**; release: **SA5-02** |
| `access_groups` | fine: lifecycle is `rbac.roles.manage`; membership needs `rbac.assign` on every bound scope, a delegated administrator only a group in reach and never himself; `unbind` proves the binding belongs to the group; the preview runs the same checks and rolls back in a savepoint; bulk is all-or-nothing |
| `tickets_admin_*` | fine: `tickets.configure` (or `system.configure` for the settings document) at the installation on every route; category / priority / template / SLA rows are proven to belong to the department of the path; member changes need the department's manager or `tickets.all_departments`, self-promotion refused; the public-address keys are local-session only |
| `plan_geometry`, `plan_ifc`, `plan_package`, `plan_bakes` | fine: the floor comes from the version row; drafts `map.edit`, published `map.read` / the camera-scoped read; rollback and copy prove the source belongs to the version / the floor; link / twin-delete need `map.edit` on both floors; bake rows and jobs are looked up by (floor, id); exports carry only the anchors the caller may see (the SVG / PNG exports take all anchor positions but only apply them to references that survived the redaction); the package import rolls back on an `ApiError` |
| `temperature` | fine except **SA5-06** |
| `elevators` | fine: an elevator is visible only through sensors the caller sees, the derivation uses only those, the history only when he sees all of them; manage is installation-wide and validates every sensor against the setter's scope |
| `cast` (`routers/cast.py`, `cast_sessions.py`) | **SA5-01**; start, stop, extend, the session reads and the administrator routes are fine |

## 4. Listeners

- `public_server.py`: read in full - SA5-03.
- `public_app.py`: read in full - no finding. `link_context` is one lookup, the uniform 404 for every dead state, staff links
  never reach the claim step, writes need the code session; uploads take the memory budget and the storage cap before the body;
  idempotency is per link generation with the body digest; the redeem answers the token only for a live link of the same
  generation (the claim-mode exception goes through `costs.claim_mode_ok`, which refuses a link revoked for any other reason).
- `public_portal.py`: read in full - no finding at the route layer (same answer for every number, session before body, cookie
  `Secure; HttpOnly; SameSite=Strict` on the portal path only). The rules behind it (`vendor_portal.py`, `portal_more.py`) were
  not read.
- `public_store.py`: read in full - no finding (`fold` fails closed: a missing expiry is 0, a closed ticket without a recorded
  grace is revoked; a photo is served only for the link's own ticket and contact).
- `partner/webhooks.py`: read in full - SA5-04.
- `cast_sessions.py`: read in full - SA5-01.

## 5. Tests run and real results

None. NOT_RUN: a backend test for SA5-01 (switch on a public screen by a `media.cast`-only user: expected 403, today 202;
`allow: false` with a running permanent cast: expected ended, today running), for SA5-02 (release with a valid confirmation and
another incident id in the path: expected 409 with the incident still `in_effect`, today 409 with the incident `releasing`),
for SA5-03 (64 idle connections of one network, then a connection of another: expected `ok`, today `busy`), for SA5-06 (the unit
list for a viewer without the door sensor: expected zero door numbers). No runner job was started (the brief's memory limits; the
runner was not used).

## 6. FIX rows of the area at this head

| Row | Verdict |
|---|---|
| `FIX-SA4-2572` (merged, `eaeb753a0`): SA4-01, SA4-02, SA4-05, SA4-06, SA4-07 item 1 (server) | read for `routers/anchors.py`, `routers/cases.py`, `services/access.py`, `services/cast_relay.py`, `services/partner/core.py`, `routers/wiskey_validation.py`, `services/wiskey_live_validation.py`: does what it says. `create_anchor` is the only insert of an anchor, so SA4-01 is closed at its one door. Residuals: SA5-07 item 8 (pulse with a parent run); SA5-04 item 1 (the token rule was not carried to webhook endpoints) |
| `pilot/FIX-SA4-2572-screen` (`20c254a68`) and `pilot/FIX-SA3-2571-screens` (`0cf40af84`) | pushed, NOT merged into the train at this head; not re-read |
| SA4-03, SA4-04 (Android app lock) | no change under `mobile/` since the fourth pass: still open |

## 7. Still not covered

- The rules behind the public routes: `vendor_portal.py`, `portal_more.py`, `handler_actions.py`, the extra public routers
  (`public_claims`, `public_quotes`, `public_rfq`, `public_consent`, `public_documents`), `codes.py`.
- Services behind the routers read here: `door_emergency.py` and `door_windows*.py` in full (only the parts SA5-02 / SA5-05
  needed), `wiskey_schedule_writes.py`, `plan_package.py` (`read` / `plan`), `plan_bakes.py`, `shared_spaces.py`,
  `temperature_report_link*.py`, `temperature_whatsapp.py`, `tickets/staff_links.py` (the staff mobile set by a configurer).
- Screens: the render templates and child components of the eight screens (logic only was read); `system-access-health` and
  `system-access-parity` beyond their load paths.
- Android: nothing built or run on a phone; the Kotlin unit tests.
- The two unmerged screen fix branches once they reach the train.
- The lab carry-overs of the 2.56 pass stay open.
