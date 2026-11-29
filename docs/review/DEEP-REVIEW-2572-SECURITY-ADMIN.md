# DEEP-REVIEW-2572-SECURITY-ADMIN - fourth deep review pass, area 1 (object scope, listeners, phone shell, admin screens)

Night / morning 29.11. Area `SECURITY-ADMIN` (id prefix `SA4`). Reviewed source: `efd6909e6` (`origin/release/2570-train`), read-only
detached worktree. Two jobs:

1. the "still not covered" list of `DEEP-REVIEW-2571-SECURITY-ADMIN.md` (the listeners, three Android files, the unread admin screens)
   and the per-route check "every id in the path or body belongs to the scope that was checked" for the routers the second pass did
   not reach (IDOR is the target);
2. the third-review fix row of the area: `origin/pilot/FIX-SA3-2571-screens` at `0cf40af84`, its whole diff against the train head.
   `pilot/FIX-SA3-2571` itself is NOT pushed (the local branch has no commit of its own), so nothing of it was read.

Findings of SA-01/02, SA2-01..06 and SA3-01..12 are not repeated. No lab, no device, no product host, no secrets read.
**No test was run in this pass** (section 5): every finding is from reading the code at the head above.

## 1. Summary

| Id | Severity | Status | Title | Where (at `efd6909e6`) |
|---|---|---|---|---|
| SA4-01 | medium | CONFIRMED (read) | A floor's placement editor can put ANY Home Assistant entity on his floor - one that is placed on another floor or building, or one that is not placed at all. Reach of an entity is "the floors it is anchored on", so the floor's holders of device control (and of alarm arm / disarm for an alarm panel) get it. Cameras and WisKey doors have a source check for exactly this; a plain entity has none | `routers/anchors.py:481-516`; `services/anchors_store.py:37-38`; `services/ha_scope.py:143-151`, `:187-195`; `routers/alarm.py:59` |
| SA4-02 | medium | CONFIRMED (read) | Cases: `cases.manage` held on one floor or camera is enough to edit, close and DELETE any case, with its items of cameras the caller cannot see and its imported items (which only an installation-wide reader may read). Deleting one hidden item by id has the same gap | `routers/cases.py:87-94`, `:313-331`, `:335-364`, `:515-531`; contrast `:183-203`, `:573-590`, `:678-690` |
| SA4-03 | medium | PLAUSIBLE (read; not run on a phone) | Android app lock: the lock cover is a view laid over the content. The page and the server list stay in the accessibility tree and stay interactive, so a screen reader / switch access (which can be turned on without the phone's credential) reads what is under the cover and can press its controls | `mobile/android-shell/.../AppLock.kt:189-236`; `res/layout/lock_cover.xml:3-14`; `WebActivity.kt:1078-1090`; `BridgeScript.kt:211-218`; `ServersActivity.kt:91`, `:247` |
| SA4-04 | low | CONFIRMED (read) | Android app lock settings: the delay ("lock after N minutes") changes with no confirmation of the user (the on / off switch asks for one); the switch turns the lock OFF without confirmation whenever the phone answers "cannot authenticate now" for any reason; the delay and gesture dialogs can be opened while the cover is up | `ServersActivity.kt:314-325`, `:338-349`, `:354-366` |
| SA4-05 | low (latent: the partner API cannot be switched on in this build) | CONFIRMED (read) | Partner tokens: "a token is never wider than its creator" is checked for the place only. A read token with no department list reads the tickets of every department; the owner-gone check only notifies and looks at one of the two "disabled" flags; the create-per-hour window is checked before and recorded after the write | `services/partner/core.py:271-277`, `:399-423`, `:648-655`; `services/partner/reads.py:63-68`; `services/partner/api_app.py:244-251` |
| SA4-06 | low | CONFIRMED (read) | Cast relay: the per-token refusal counter never goes down, so a permanent cast is ended ("error") after 60 refused fetches in total, however far apart | `services/cast_relay.py:283-288`, `:59` |
| SA4-07 | low | CONFIRMED (read) | FIX-SA3-2571-screens residuals and small items of the screens read in this pass (section 2) | section 2 |

Counts: 0 critical, 0 high, 3 medium, 4 low.

## 2. Findings

### SA4-01 (medium) - an entity anchor widens reach with no check at the source

`create_anchor` (`routers/anchors.py:481-516`) asks for `placement.edit` on the TARGET floor only. For a camera it then calls
`require_camera_placement` (`:493`, security review B1: "placing a camera widens who reaches it"), for a WisKey door
`_require_door_placement` (`:504`, SEC-WXD M2). For every other `ha_entity` the only checks are "exists in the catalogue" and "not a
scheduler" (`:494-500`). The duplicate check is per floor (`anchors_store.placed_anchor`, `:37-38`), so an entity already anchored on
floor B of another building is accepted on floor A.

Reach of an entity is its anchors: `ha_scope.placements` (`services/ha_scope.py:143-151`) lists every live anchor floor and
`entity_visible` (`:187-195`) answers "placed on one of the caller's floors". `devices.read`, `ha.entity.control`, `devices.control`
and the alarm permissions (`routers/alarm.py:59`, `visible_floors` per permission) all go through it.

Scenario: `site_admin` bound to building A (the default role holds `placement.edit`, `ha.entity.control`, `devices.control`,
`alarm.disarm`). He posts `{"resource_type": "ha_entity", "resource_id": "<an entity of building B>", "x": .., "y": ..}` to
`POST /floors/<a floor of A>/anchors`. The entity (a light, a switch, a gate cover, a lock that is not a WisKey door, building B's
alarm panel) is now within his reach and within reach of every floor-A holder; entity ids are guessable Home Assistant names and the
placement picker lists them. The same works for an entity that is not placed anywhere (installation-only until then). The audit row
`anchor.create` is written, nothing refuses.

The product already states the rule three times: cameras (HA_IDENTITY_RBAC_HE section on placement, B1), WisKey doors (M2) and area
mapping (`building_scope.RemapGuard`: "a floor editor of building A could pull building B's areas - and with them B's devices - into
the reach of A's holders"; an unmapped area needs the permission installation-wide, owner Q6a). The entity anchor is the fourth door
to the same room and it is open.

Fix: one helper next to `require_camera_placement` - an entity already placed needs `placement.edit` on its CURRENT chain (every
floor it is anchored on, no explicit deny), an unplaced one needs it installation-wide; call it in `create_anchor` and, as for
cameras and doors, in `update_anchor` / `delete_anchor` when removing an anchor can lift a deny. Filter the editor's entity picker
with the same rule. A test per case (other building, unplaced, own floor).

### SA4-02 (medium) - a scoped case manager destroys evidence he may not see

`_can_manage` (`routers/cases.py:87-89`) is true when `cases.manage` is held on at least one camera. The reads then filter per
item: `_items` hides items of cameras outside the caller's scope and every imported item (`:196-203`), `item_file` and
`download_bundle` re-check per camera (`:573-590`, `:678-690`). The writes do not:

- `delete_case` (`:335-364`): deletes the case row and ALL its items (`cases_store.delete_case`), the hidden ones and the imported
  ones included, and detaches the imported files. The case list is readable by anyone with `events.read` somewhere, so the id is at
  hand. The audit row says how many items went, not that the caller could not see them.
- `patch_case` (`:313-331`): retitle, re-tag, close or reopen any case.
- `remove_item` (`:515-531`): deletes any non-imported item by id and unlinks its stored snapshot; only the id is needed (hidden
  ids are not listed to him, so this one needs a leaked id).

Scenario: a guard supervisor holds `cases.manage` on the lobby floor. An investigation case holds snapshots and clips of the
management floor's cameras, which he cannot see (the case view tells him "N hidden items"). `DELETE /cases/<id>` removes it all.

Fix: for delete / close / patch require the caller to see every item of the case (the rule `download_bundle` already applies:
per camera, and installation-wide when the case has imported items); for `remove_item` require `cases.manage` on the item's own
camera. Say "N items you cannot see" in the 403.

### SA4-03 (medium, PLAUSIBLE) - the app lock hides the screen from the eye only

`showLock` (`AppLock.kt:189-236`) inflates `lock_cover` into `android.R.id.content` and brings it to the front. Nothing marks the
views underneath as hidden from accessibility (no `importantForAccessibility="noHideDescendants"` on the content while locked; the
only attribute in the tree is on the lock icon). The web page is not made inert either: `onLockChanged` (`WebActivity.kt:1078-1090`)
pauses media and calls `webView.onPause()`, which does not stop the page's scripts or its click handling; the lock script only pauses
media elements (`BridgeScript.kt:211-218`). Android's accessibility tree does not drop a view because an opaque sibling covers it.

Threat = the one the lock exists for: the phone is unlocked and in another hand, the app is locked. Turning on TalkBack or Switch
Access needs no credential. Linear navigation then walks the nodes under the cover: the page's text is spoken (cameras, door
states, tickets), and "activate" performs the click on the page's own controls; in the server list, a row opens (`ServersActivity
.kt:247`) and the auto-open switch flips (`:91`). The native bridge refuses calls while locked, but an ordinary page button (open a
door on the local channel, run a scene) is the page's own request. Not run on a phone - confirmed by reading only; the exact reach
depends on the WebView's accessibility bridge.

Fix: while the cover is up set `importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS` on every sibling of
the cover (restore on unlock), or show the lock as its own full-screen dialog / activity; in the page, treat `__arxLock(true)` as
`inert` on the document root. An instrumented test: with the lock up, `AccessibilityNodeInfo` of the window lists only the cover.

### SA4-04 (low) - app lock settings that need no confirmation

`ServersActivity.kt`:
- `:338-349` the "lock after" choice is stored on a tap. The switch next to it asks for the fingerprint / screen lock for on AND off
  (`onLockToggled`), but raising the delay from "immediately" to 60 minutes weakens the lock just the same, silently.
- `:354-366` when `AppLock.canAuthenticate` is false the switch turns the lock off with no confirmation. That is right when nothing is
  enrolled any more (`LockPolicy.AuthState.SWITCH_OFF`), but `canAuthenticate` is also false for "hardware unavailable" or "security
  update required" - the cases where the lock screen itself deliberately stays locked (`STAY_LOCKED`).
- `:314-325`, `:338` the delay and gesture buttons open their dialog directly, not through `whenUnlocked`; a dialog opened while the
  cover is up sits above it (reachable through SA4-03).

Fix: the delay change through the same prompt when it becomes longer; turn the lock off without a prompt only for `SWITCH_OFF`;
`whenUnlocked` on both buttons.

### SA4-05 (low, latent) - partner tokens: wider than the creator in one dimension

`core.GO_LIVE_PERMITTED` is `False`, so nothing here is reachable on an installation today; to fix before that constant changes.

- `create_token` (`core.py:399-423`) checks `creator_holds(tickets.view, restriction)` - the place. Tickets have a second
  dimension, the department. `departments` is required only for `tickets.create` (`:410-411`); a `tickets.read` token with an empty
  list passes `_ticket_visible` for every department (`reads.py:63-68`), with the title, text and people when the personal switches
  are on. A creator who holds `tickets.view` but not `tickets.all_departments` cannot read those tickets himself. Fix: an empty list
  needs `tickets.all_departments` on the restriction; a listed department needs membership or that permission.
- Owner gone (`core.py:648-655`): the janitor writes a notification and `owner_gone_at`; the token keeps working, and the test is
  `users.active = 0` only - the system rule (`services/active_users.is_disabled`) also counts `ha_users.is_active = 0`, and a creator
  who merely lost the permission is never noticed. Fix: use `is_disabled`; re-run `creator_holds` in the janitor; decide (owner)
  whether the token is suspended or only reported.
- `api_app.py:244-251`: the create window is checked, the ticket is created in a worker thread, the window is recorded afterwards.
  Parallel requests all pass the check (bounded by the per-minute token rate). Fix: `hit()` (check and record in one step) before
  the write, give it back on a refused body.

Read end to end and fine: `api_app.py` (guard order, uniform 401 / 404 bytes, no lookup before the per-network window, the body
rules), `core.authenticate`, `reads.py` (every list and single read goes through the restriction; a restricted token must place its
ticket inside its restriction; the template must belong to the department).

### SA4-06 (low) - the cast relay's abuse counter is for life

`handle` (`cast_relay.py:283-288`): every refused fetch adds one to `entry.refused`; at exactly 60 the session is ended. The counter
is never reduced. A "permanent" cast (days) on a television that bursts a few requests after each network hiccup reaches 60 in
time and is stopped with `error`, with no flood ever. Fix: count refusals in a sliding window (for example 60 within 5 minutes), or
halve the counter every minute of clean fetches.

Read end to end and fine: path and query grammar, the per-token HLS id set (another stream's session of the shared go2rtc is
unreachable), playlist rewriting checks, token lookup by hash, connection caps, the probe token.

### SA4-07 (low) - fix-row residuals and small screen items

FIX-SA3-2571-screens (`0cf40af84`), read end to end. The client fixes do what they say; four things remain:

1. SA3-06: the screen now opens the pulse run and offers the witness verdict. The server is unchanged
   (`routers/wiskey_validation.py:193-217`): a pulse without a parent run still has no "one attempt per station" limit, so the same
   button opens the door again and again, each as a new run. `openRun(parent ?? run_id)` also REPLACES a checks run of another
   station that was open and polling. Fix: the limit on the server for parent-less pulses (per station, per N minutes); keep the
   open run and show the pulse beside it.
2. SA3-08: the screen sends the previewed drafts. The apply route binds the write to the recorder's etag only
   (`routers/nvr_privacy.py:133-160`), not to the previewed body - acceptable (the caller holds the permission), noted so nobody
   reads the fix as a server-side binding.
3. SA3-09: `reloadTrash` keeps the draft. `status` (limits, last sync) is no longer refreshed after a restore from the bin until
   the next full load - cosmetic.
4. Not in any pushed row: SA3-01, SA3-02, SA3-03, SA3-04, SA3-05 (phone key and Android) and SA3-12 items 1 and 5.

Screens read in this pass:

5. `system-devices.ts:392-404`: a failed manual camera registration writes `this.error` on the page while the modal dialog is open
   (the SA3-11 pattern); `:406` `saveAlias` with an empty field sends no `alias`, so an alias can never be cleared from the drawer.
6. `system-mapping.ts:563-577`, `:500`: "building permission by" (who reaches devices through the area mapping) is saved on one
   press of a segmented control, no confirmation; turning multi-building OFF is one press too (`:310-330`).
7. `system-building-presence.ts:317`: "forbidden" is recognised by the text of the message (`/403|אין הרשאה/`); in English the
   refusal shows as a load error instead of the empty view.

## 3. Object-scope check (IDOR) - what was read and the verdict

Rule checked per route: the object named by a path or body id is looked up, and the permission is evaluated on THAT object's place
(or the nested id is proven to belong to the parent that was checked).

| Family | Verdict |
|---|---|
| Tickets, the files the second pass did not read (`tickets_rfq`, `_costs`, `_messages`, `_visits`, `_dept_handlers`, `_links`, `_budgets` sampled at every two-id route) | fine: one pattern everywhere - `access.require_visible` / `rfq.require_visible`, then `vendor_of`, `quote_of`, `award_of`, `question_of`, `_file_of_ticket`, `_outbox_row`, `_visit` compare the child's parent id; vendor files need the costs permission before the row is read; department-manager routes re-derive "his departments" per request |
| Access-control people / card / photo writes | fine: `people_writer` (somewhere) then `iw.gate_person_write` on the person's own stations; station routes use `auth.station(permission, station_id)` |
| Electricity (meters, billing), water billing, generator | installation-wide permissions only: no scoped holder exists, nested ids are integrity only |
| Water meters and alerts | fine: `Reach.require` / `_AckReach.allows` on the meter of the event |
| Multimedia | fine: `store.find_visible` per key; groups and presets plan against `store.Access` |
| Plans (`plans.py`) | fine: floor from the asset / version row; an asset of another floor is refused |
| Areas (`zones.py`, `anchors.py`) | **SA4-01**; zone routes derive the floor from the zone (the `area_id` re-map gap is MH3's finding, not repeated) |
| Cases, incidents | **SA4-02**; incidents fine (`svc.target_of(row)`) |
| Export, recordings, playback, playback groups | fine: owner or administrator, camera re-checked at delivery and on every seek; the socket's lease checks the watcher as himself |
| NVR writes, privacy masks, mask copy | fine: installation permission plus `require_camera` on every camera of the body |
| Frigate (`frigate.py`, `frigate_control.py`, `frigate_f2b.py`) | fine: `camera_on_recorder` after `require_camera`; events and reviews resolve their camera first; exports and cases only when Arx created them |

Not read route by route (pattern scan only): `access_control_schedule_writes` (administrator-only gate), `door_windows`,
`access_groups`, `energy_billing` bodies, `tickets_admin_*` (all `tickets.configure` at the installation), `plan_geometry`,
`plan_bakes`, `plan_package`, `plan_ifc`, `temperature`, `elevators`.

## 4. Listeners, phone shell, admin screens

- Partner API listener: `api_app.py`, `core.py` (tokens, authentication, janitor), `reads.py` read in full - SA4-05. `webhooks.py`
  beyond the target check was NOT read.
- Public tickets server: the edge (`public_http.py:482-600`, the client-address rules of `ratelimit.py:315-400`) read - header
  believed only from a trusted peer, one value, last hop for `x-forwarded-for`; both framings refused; guard before body. No finding.
  `public_server.py`, `public_app.py`, `public_portal.py`, `public_store.py` were not read in this pass.
- Cast relay: `cast_relay.py` read in full - SA4-06; `cast_sessions.py` by its permission points only.
- Android: `DeepLinks.kt` (no finding), `AppLock.kt` and `ServersActivity.kt` read in full - SA4-03, SA4-04.
- Admin screens: `system-access-policy`, `system-access-groups` read in full (no finding; view / one-switch screens with a
  generation guard); the load and save paths of `system-access-messaging`, `system-devices`, `system-schedules`, `system-mapping`,
  `system-presence-places`, `system-building-presence`, `system-multimedia-players` - SA4-07 items 5-7.

## 5. Tests run and real results

None. NOT_RUN: a backend test for SA4-01 (a floor-A editor anchoring an entity of floor B: expected 403, today 201), for SA4-02
(a camera-scoped `cases.manage` holder deleting a case with a hidden item: expected 403, today 204); any Android run for SA4-03;
the evidence specs added by FIX-SA3-2571-screens. No runner job was started (the brief's memory limits; the runner was not used).

## 6. FIX-*-2571 rows of the area

| Row | Verdict |
|---|---|
| `pilot/FIX-SA3-2571-screens` (`0cf40af84`): SA3-06..SA3-11, SA3-12 items 2, 3, 4, 6, 7, 8, 9 | client side complete as read; **incomplete** for SA3-06 (no server limit, the open run is replaced) - SA4-07 item 1 |
| `pilot/FIX-SA3-2571` | not pushed; SA3-01..SA3-05 and SA3-12 items 1, 5 have no fix to review |

## 7. Still not covered

- Admin screens not read: `system-access-parity`, `-health`, `-audit`, `-control`, `system-multimedia`, `system-fleet-report`,
  `system-plan-view`, `system-presence`; the render templates and child components of every screen whose logic was read.
- Listeners: `services/partner/webhooks.py` beyond the target check; `public_server.py`, `public_app.py`, `public_portal.py`,
  `public_store.py`; `cast_sessions.py` in full.
- The routers listed at the end of section 3.
- Android: nothing built or run on a phone (SA4-03 is by reading); the Kotlin unit tests.
- The lab carry-overs of the 2.56 pass stay open.
