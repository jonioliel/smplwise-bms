# DEEP-REVIEW-2573-MAPS-HOME - fifth review pass, area MH (plans, maps, home interface, wall)

Reviewed source: `4a0548a07` (`origin/release/2570-train`, read-only detached worktree) for the "still not covered" list of
`DEEP-REVIEW-2572-MAPS-HOME.md`; `df7e949ee` (`origin/pilot/FIX-MH3-2571`, its two commits after the fourth pass) and `8b38a3b8d`
(`origin/pilot/FIX-MH4-2572`, the whole diff against its base `57e454601`) for the fix rows - neither is merged into the train yet.
Brief: `review4_brief_2571.md` (private handoff package) with the fifth-pass overrides. Findings of the four earlier passes (MH-01..04,
MH2-01..09, MH3-01..08, MH4-01..10) are not repeated. Read-only review: no product code was written and nothing was run (section 4).

## 1. Summary

| Id | Severity | Title | file:line |
|---|---|---|---|
| MH5-01 | high | A lighting circuit's switch is a free entity id: a floor editor who may publish names ANY `switch.*` / `light.*` of the installation, and the published circuit counts as a placement on his floor - the floor's device-control holders (he among them) then switch a device of another building. The guard FIX-SA4 put on pins (SA4-01) is not on this path | `smplwise_vms/backend/smplwise/services/plan_geometry.py:769-775`, `:69`; `services/geometry_store.py:932-941`; `services/ha_scope.py:154-162`, `:198-210`; `routers/plan_geometry.py:336-352`; contrast `routers/anchors.py:507`, `:537-549` |
| MH5-02 | medium | "Link to the home system" of a floor: when the mapping rows were not read (the read failed, or the dialog was opened before it ended) the dialog starts from "no rows", and ANY save sends `ha_floor_ids: []` - the floor's hand-made platform-floor links are deleted without a word | `frontend/src/xsection/sw-floor-home-link.ts:69-74`, `:117`, `:169`; `xsection/xs-data.ts:27`; `smplwise_vms/backend/smplwise/routers/catalog.py:596-613` |
| MH5-03 | low | FIX-MH4 announcement request id: a `speak_failed` answer (502, after some speakers may already have spoken) is "unknown" on the screen with the promise "the same announcement sent again will not be played twice" - but the server forgot that id, so the second press announces again | `routers/announcements.py:125-127` and `frontend/src/home/home-p3-announce.ts:43-46` (at `8b38a3b8d`); `services/announcements.py:763` |
| MH5-04 | low | Prepared pictures (bake): one failed lease renewal ends the whole job as "failed" although every file so far was saved, and the still renderer (a WebGL context) is not released on that path | `frontend/src/map/bake-runner.ts:89-92`, `:136-144`; `screens/floor-stills.ts:104`, `:119-122` |
| MH5-05 | low | Prepared still on a wall panel: one failed picture load shows "loading the picture failed" until the page is reloaded (never cleared by the next band / a new set); a failed mask load is cached, so the rooms' lights, presence and open doors are simply not drawn - "everything off" | `frontend/src/map/sw-plan-stills.ts:125`, `:135`, `:27-32` |
| MH5-06 | low | Home widget "building section": a building taller than the widget's cap keeps the TOP floors; an alarm on a cut floor (the ground floor, the parking) has no marker, and the small size has no totals line either | `frontend/src/xsection/xs-mini-model.ts:122-123`, `:136`; `xsection/xs-mini-widget.ts:127-129` |
| MH5-07 | low | Plan editor: no leave / unload guard (the automation and schedule editors have one). Closing the tab loses the edit of the last 2 s and everything held back by a conflict or a failed save; on a screen change the last save is fire-and-forget and its failure is never shown | `frontend/src/screens/explore-plan-editor.ts:416-429`; `map/studio-controller.ts` `change()` / `hostDisconnected()`; contrast `screens/automation-editor-base.ts:874` |
| MH5-08 | low | Cross-floor stairs: "delete on the other floor too" / "unlink" is offered as undoable (Ctrl+Z), but the undo brings back only this floor's copy - still saying it leads to the other floor, whose twin is gone and is not re-created | `frontend/src/screens/explore-plan-editor.ts:1743-1755`, `:1764-1778`, `:1794-1801`; `smplwise_vms/backend/smplwise/services/geometry_store.py:735-737`, `:777-790` |
| MH5-09 | low | Home guest invitation opened after 22:00: the default hours are "23:00 - 23:00", which is sent as a 24-hour door-code window (kept as is by FIX-MH4's `guestDefaultHours`) | `frontend/src/home/home-intercom.ts:150-152`, `:105-108`; `home/home-guest-window.ts:20-23` (at `8b38a3b8d`) |
| MH5-10 | low | Home "who is home": a phone that stopped reporting (off, no battery, sharing paused) is listed as "not home", and the tile says "nobody is home" - unknown shown as a fact | `smplwise_vms/backend/smplwise/services/home_family.py:115-126`; `services/presence_people.py:129-130`; `frontend/src/home/home-presence.ts:34`, `:50` |
| MH5-11 | low | Home calendar and media leftovers: a new family event has no request id (lost answer + second press = the event twice; a booking = a confusing "taken"); after 22:00 the new-event sheet opens on an hour that has passed; the reload after a save is skipped when a read is in flight; a group change whose "leave" fails after the "join" succeeded shows only the error and does not re-read the list | `frontend/src/home/home-calendar.ts:192`, `:161`, `:32`; `home/home-p2-api.ts:50`; `home/home-p3-media.ts:134-152` |

Counts: critical 0, high 1, medium 1, low 9.

## 2. Findings

### MH5-01 (high, CONFIRMED by reading the whole chain; not run) A circuit's switch widens device control across buildings

The chain, each link read at `4a0548a07`:

1. A circuit of the plan structure is `{name, switch_entity_id, member_ids, ...}`. The only server rule for `switch_entity_id` is its
   shape: `SWITCH_RE = ^(switch|light)\.[a-z0-9_]+$` (`plan_geometry.py:69`, `_check_circuits :774`). Neither `PUT .../geometry`
   (`map.edit` on the floor) nor `POST .../geometry/publish` (`map.publish` on the floor, `routers/plan_geometry.py:336-352`) checks
   that the entity exists, that it belongs to the floor's building, or that the editor has any right on it. The editor's own picker is
   filtered by building, but the document is whatever the client sends.
2. `geometry_store.circuit_switches` (`:932-941`): "the switch entity of every circuit in a published document ... for scope purposes
   such a switch counts as placed on the floor (a floor viewer reads its state, a floor operator toggles it through the entity action
   route)". `ha_scope.placements` adds those floors to the entity's placements (`:154-162`).
3. `ha_scope.entity_allowed` / `control_allowed` (`:198-210`): a floor-scoped holder of `ha.entity.control` (or `devices.control`)
   reaches every entity placed on one of his floors. `routers/anchors.py:298` shows the state of a published circuit's switch to every
   reader of the floor.

Scenario (the multi-building site this train is built for): the manager of building A holds map editing, publishing and device control
on A's floors only. He adds a circuit to floor A1 whose switch is `switch.<a boiler / pump / socket / light of building B>` (through
the API, or by editing the request), saves and publishes. From that moment he - and every device-control holder of floor A1 - can turn
that device on and off through the ordinary entity action route and through the map's circuit click, and every reader of A1 sees its
state live; the audit rows name floor A1 as the scope. Nobody in building B is told, and the circuit needs no lamp on the plan.
This is exactly the widening FIX-SA4-2572 closed for pins (`anchors.py:537-549`, "placing it otherwise hands the floor's device-control
and alarm holders a device of another building, or one nobody placed yet" - owner decision a); the circuit is the second way to place
an entity and it was left open. A restore of an archived structure and a package / IFC import carry circuits the same way.

Fix: one rule for both ways of placing. At publish (and, to fail early, at save and in the package import) every circuit switch that is
not already placed on this floor by a pin must pass `access.entity_placement_allowed(conn, principal, entity_id)` (the SA4 rule: the
editor holds placement on a floor the entity is on now, or installation-wide for an entity placed nowhere) and must exist in the
catalogue; otherwise 403 / an error issue naming the circuit, audited. Circuits already published stay (or get a one-time report for the
administrator). Tests: a floor-scoped editor + publisher names a switch anchored only in another building - publish refused; the same
switch pinned on his own floor - allowed; `control_allowed` false for the foreign switch after a refused publish.

### MH5-02 (medium, CONFIRMED by reading, both sides) The home-link dialog deletes rows it never saw

`loadXsData` reads the mapping rows with `getHomeLinks().catch(() => null)` (`xs-data.ts:27`): a failed read is `links: null`, and
nothing says so. The dialog seeds its draft once per floor (`willUpdate`, `:69-74`): `haFloors = savedHaFloors()` = `[]` when `links`
is null - and it is never seeded again when the rows arrive later (`seeded` already equals the floor id). Two ways in:
- the rows' read failed while the device tree loaded: the dialog opens, shows the floor as "automatic match only", every hand-made
  row missing;
- `explore-floors.ts` opens the dialog while its first `loadXsData()` (line 556) is still running: the dialog first shows "no data",
  then fills in with the tree - with the empty draft. `dirty` (`:169`) is then true by itself, so "save" is enabled with no change made.

`save()` always sends `ha_floor_ids: this.haFloors` (`:117`); the route treats a list as the whole truth and deletes every platform
floor of this floor that is not in it (`catalog.py:612-613`). The floor's manual links are gone; its lights / doors / temperature
counts in the cross-section, the synoptic map and the home widget change to the automatic match (or to "no data"), and the only trace
is the audit row. (`system-mapping.ts:619-622` awaits the read first, so only the failed-read case applies there.)
Fix: no draft before the rows are known - `links === null` on an API installation = "could not read the links" with a retry and no
save button; re-seed when `links` changes from null; send `ha_floor_ids` only when the person changed the list (the route already
takes `None` as "unchanged"). `loadXsData` should keep "failed" apart from "none". Test: open with `links: null`, add one area, save -
expect no `ha_floor_ids` key.

### MH5-03 (low, CONFIRMED by reading) FIX-MH4 announcement id: "will not be played twice" is not true after `speak_failed`

`svc.announce` raises 502 `speak_failed` after `_play` ran (`announcements.py:745-763`): with several speakers (scope "all") or
several languages part of the announcement was already heard when the engine failed on the rest. The route's
`except BaseException: memo.failed(key)` (`routers/announcements.py:125-127`) forgets the id ("refused or failed before speaking"). The
home sheet reads a 5xx as `physicalOutcome === 'unknown'`, keeps the id and says "לא ידוע אם ההודעה הושמעה ... אותה הודעה שתישלח שוב
בדקות הקרובות לא תושמע פעמיים" (`home-p3-announce.ts:43-46`). The second press (after the 5-second cooldown) is a new request for the
server: the speakers that did speak the first time speak again.
Fix: keep the two cases apart on both sides - the server stores the failed outcome as the id's answer when `_play` was reached (the
repeat gets the same 502 back), and forgets the id only for refusals raised before the row became `pending`; or the sheet reads
`speak_failed` as a known failure ("ההודעה לא הושמעה בכל הרמקולים") with no "not twice" promise. Test: a fake engine that raises
after the first speaker; two presses with one id - one `tts` call.

### MH5-04 (low, CONFIRMED by reading) Bake job: a failed lease renewal throws away a finished job

`runBake.step` awaits `d.heartbeat()` outside its own try (`bake-runner.ts:89-92`); the heartbeat is `claimBake` (`floor-stills.ts:104`).
One failed renewal (a network blip in a job that runs many minutes and renews every 4) rejects out of `step`, the per-preset `catch`
rethrows it (`:143`) without `d.renderer?.dispose()` (only the cancel path and the normal end dispose), and `runFloorBake` reports the
whole job `failed` with that error text although every slot so far was uploaded. The automatic bake then starts over on the next
trigger; the leaked WebGL context stays until the page goes (a browser keeps about 16).
Fix: a heartbeat failure is not the job's failure - catch it, try again at the next slot, and stop only when the server says the lease
is someone else's; `try { ... } finally { d.renderer?.dispose(); }` around the loops.

### MH5-05 (low, CONFIRMED by reading) Prepared still: a transient load failure is permanent, a failed mask reads as "all off"

`sw-plan-stills` sets `failed = true` on the base image's `error` (`:135`) and nothing ever clears it - not the next band (a wall panel
changes picture at sunset and at night, each a new URL), not a new set of pictures after a re-bake. A kiosk that idles on its still
for days shows "טעינת התמונה המוכנה נכשלה" from the first blip until someone reloads it. `loadMask` caches the promise of a failed
fetch as `null` (`:27-32`): the picture is drawn without any lit room, presence or open door - a calm, dark floor that looks like a
state - for as long as the page lives.
Fix: clear `failed` when the picture's URL changes and retry after a delay; do not cache a failed mask (delete the entry on null /
non-200), and while a mask that exists is not loaded mark the still "live state unavailable".

### MH5-06 (low, CONFIRMED by reading) Building-section widget hides the alarm of a cut floor

`signalsOf` sorts top floor first and `miniModel` keeps `all.slice(0, cap - 1)` (`xs-mini-model.ts:122-123`; caps 6 / 9 / 14): the
floors left out are always the lowest - the ground floor, the lobby, the parking levels. `totals.alarms` counts every floor (`:136`),
but it is drawn only in the totals line, which the small size does not have (`xs-mini-widget.ts:127-129`), and no size says WHICH floor.
A triggered alarm in the parking of a 12-floor building is invisible on the small widget ("+7 floors") and a bare "one floor in alarm"
on the others.
Fix: a floor in alarm (or fire) is always among the drawn slabs (it takes the place of a quiet one), or the "+N floors" line carries
the alarm marker and opens the full section; the small size gets the alarm count.

### MH5-07 (low, CONFIRMED by reading) Plan editor has no leave guard

`StudioController.change()` saves 2 s after the last edit; a conflict holds every save "until the editor reloads" and a failed save
waits for the next edit. `disconnectedCallback` calls `void this.studio.flush()` (`explore-plan-editor.ts:428`) and nothing reads its
result; there is no `beforeunload` handler (the automation and schedule editors have one). So: closing or reloading the tab right after
drawing loses that edit (the request is cut with the page); closing it while the editor shows a conflict or a save error loses
everything since the last good save with no browser prompt; leaving to another screen while the last save fails loses it silently (the
error has no screen to appear on). A wall being drawn (clicked points, not yet finished) is dropped on every leave as well.
Fix: `beforeunload` while `studio` is dirty / saving / in conflict or a wall draft is open; on an in-app leave await the flush and keep
the person on the editor with the error when it fails (the pattern FIX-MH3 used for pins).

### MH5-08 (low, CONFIRMED by reading, both sides) Undo after deleting / unlinking cross-floor stairs

`confirmTwinDelete(true)` removes the connector here as an undoable edit and then asks the server to remove the twin on the other
floor (`dropTwin`); `applyTarget` does the same for "back to a level of this floor". Ctrl+Z restores this floor's connector with its
`floor_ids`, `level_to` and `origin_floor_id`; the autosave stores it. `_sync_twins` acts only for a connector that was already in the
stored draft with another model (`geometry_store.py:735-737`), so the twin is not re-created. The server does warn afterwards
(`connector_twin_missing`, "re-link or delete"), so nothing is hidden - but the route's own description calls the removal "an undoable
edit", and the person who pressed Ctrl+Z believes the stairs are back on both floors. Same end state when Ctrl+Z is pressed before
`dropTwin`'s flush ran (the twin is deleted for a connector that is linked again), and when `dropTwin` fails after the local edit
(the other floor keeps a twin whose pair no longer points at it - only an error line here).
Fix: say it at the undo ("המדרגות חזרו בקומה הזו בלבד; קשר אותן מחדש לקומה השנייה") or make the undo of that step call the link
route again; run the server step before the local edit so a failure leaves both floors as they were.

### MH5-09 (low, CONFIRMED by reading) Guest invitation after 22:00: the default is a 24-hour window

`guestNew` opens with `from = min(23, hour + 1)`, `to = min(23, hour + 4)` (`home-intercom.ts:150-152`; FIX-MH4 keeps the rule in
`guestDefaultHours`). From 22:00 on both are 23, the sheet shows "23:00 - 23:00", and the window rule "an end at or before the start
ends the next day" makes it tonight 23:00 to tomorrow 23:00 (after 23:00: from now). A person who only types a name and a phone number
late in the evening sends a door code valid for a full day - or, where the installation's longest visit is shorter, a request that
silently goes to a second person's approval instead of being issued.
Fix: the default end wraps past midnight (`from 23:00` to `02:00` "tomorrow"), never equal to the start; an equal start and end is
refused with a sentence, and the sheet states the length ("3 שעות", "עד מחר 02:00").

### MH5-10 (low, CONFIRMED by reading, both sides) "Who is home": unknown is shown as "not home"

`presence_home` starts every person as `home: False` and sets true only when `place_device` places the phone; `place_device` returns
None for "outside, unknown, stale, or not shared" (`presence_people.py:129-130`). The home screen draws `home: false` as "לא בבית" and
the tile says "אף אחד לא בבית" (`home-presence.ts:34`, `:50`). A child whose phone died at home, or a phone whose location sharing
was switched off, is "not home" with no time beside it; "nobody is home" is said when the truth is "no phone reports". The same
product rule as MH4-03 (no answer is never a state), here about people.
Fix: a third value from the server (`home: null` + `seen_at`) when no fresh report exists and no exit was recorded; the row says
"לא ידוע (דיווח אחרון ...)" in the neutral tone, and "nobody is home" is said only when every person has a recorded exit.

### MH5-11 (low, CONFIRMED by reading) Home calendar and media group leftovers

- `createEvent` (`home-p2-api.ts:50`, used at `home-calendar.ts:192`) sends no request id and `POST /calendar/events` has none: a lost
  answer shows an error with the sheet still open, and the second press adds the family event twice; for a room booking the second
  press answers "taken" - by the person's own first booking.
- `p2CalNew` (`:161`): `Math.min(22 * 60, ...)` - at 22:50 the sheet opens on 22:00 - 23:00 today, a start that has passed.
- `load()` returns at once while a read is in flight (`:32`), also for the forced reload after a save: an event saved during the
  minute's refresh is missing from the list until the screen is entered again.
- `runGroup` (`home-p3-media.ts:134-152`): join and leave are two requests; when "leave" fails after "join" succeeded only the error is
  shown and the list is not re-read, so the screen keeps the old grouping while the speakers changed; the success toast ("N rooms play
  together") is said on the accepted requests, before any speaker reports.

Fix: a `client_request_id` for the event (the wall route too); the default start = the next half hour, moving to "tomorrow" when the
day is over; a forced load queues one more read; `runGroup` re-reads the list in `finally` and words the toast as a request.

## 3. The fix rows

### `pilot/FIX-MH3-2571` at `df7e949ee` (the two commits after the fourth pass)

| Finding | Verdict |
|---|---|
| MH4-01 site turn-off after close | **fixed for the sending phase**: while the page still sends the buildings' requests the dialog cannot be closed and says "sending ... i of n" instead of "continues on the server" (`home-site-off.ts` `sending`). **Left**: a follow (the status polling) that fails after the dialog was closed is still silent (`:278`, `if (current())`); the runs themselves go on at the server, so this is a missing note, not a lost command. |
| MH4-04 "room off" / "house off" during a pending turn-on | fixed: `climateOff` releases the waiting taps (`sendTarget.modeChanged(id, 'off')`) and every command of the batch settles when a newer tap replaces it (`settleSuperseded`; a replaced one is neither missing nor confirmed in `several`). `lightsOff` per light the same. |
| MH4-07 last item (a lost turn-on answer is red) | fixed: `CommandState.unknown` (additive) on a time-out and on a POST with no answer / 5xx; `home-actions.run` passes it on. |

No new fail-open path found in the two commits.

### `pilot/FIX-MH4-2572` at `8b38a3b8d` (read end to end, server and client)

| Finding | Verdict |
|---|---|
| MH4-02 restore structure | fixed, both sides: flush first, the draft is compared (`geometry/diff`), the danger wording, the server refuses a differing draft (409 `draft_pending`) unless `discard_draft`, the race asks again; audit carries `draft_discarded`. A check that cannot be read is treated as "differs". |
| MH4-03 water / house systems | fixed (`leakState`, `sysCounts`, "not updated" marks). Note: every 4xx of a systems read counts as "not offered" (`home-p3.ts:222`, `err.status < 500`) - a 408 / 429 therefore still ends in "all fine" / "no systems"; only 401 / 403 / 404 should. |
| MH4-05 guest window / time zone | fixed (`home-zone.ts`, `guestWindow` refuses a passed window, `time_zone` in the overview). The default hours rule itself was kept - MH5-09. |
| MH4-06 recordings day | fixed (`st.date`; calendar-day arithmetic). Edge, not a defect: the first load of a recorder in another zone computes the date in the installation's zone. |
| MH4-07 announcement / stop all / run now | fixed for the lost answer; **incomplete** for `speak_failed` - MH5-03. The in-memory memory of ids is honest about a restart; its key holds the user id. |
| MH4-08 failed reads | fixed (bill error state with retry, the diary names the parts that did not load). |
| MH4-09 import rooms twice | fixed (request id per candidate set, the repeat answers the first rooms while they exist, the floor guard). Minor: on the "rooms are gone" branch `memo.failed` does not clear a finished answer, so that repeat runs without the in-progress mark (`routers/zones.py:598-599`) - harmless on one worker. |
| MH4-10 radios | fixed (`live()` + redraw). |

No new fail-open path found in the row besides MH5-03.

## 4. Tests run (real results)

NOT_RUN - everything. The PC may not run node / tsc / pytest / Playwright in this pass and no runner job was queued (the runner was
serving the release gate and the fix rows). Every finding is "confirmed by reading" of the lines cited, on both sides where a server
file is named; MH5-01 in particular was traced through the four server modules but not exercised - its fix row should start with the
failing test described there. No probe, no capture, no regression test was written (review only).

## 5. Checked and fine

- `map/studio-ops.ts`: walls (add, patch, move, corner removal with the bulge bookkeeping, closed outlines), openings (range, nudge),
  objects, arrays and groups, levels, multi-selection (move / delete / duplicate / level / tags / circuit join), connectors, stairs
  and circuits - pure functions returning new documents; no case found where an edit leaves a dangling reference the server would
  reject silently. `explore-plan-editor.ts`: one `studio.commit` per tool action (one undo step), the nudge burst, undo / redo
  targets, the door proposal (stale answers dropped by token, the ghost dropped when its wall is undone), the level dialog, the
  connector link (flush, then both drafts on the server, then reload).
- Server: `link_connector` / `remove_twin` / `_sync_twins` (map.edit on every floor touched, same building, only a twin naming the
  source floor is removed), `POST /devices/actions` (confirmation, expiry on the server clock, duplicate id, digest, per-scope
  reservation, own-requester status), `POST /access/visitors` (per-station permission, replayed request id answers the stored
  invitation, one live grant per contact), `POST /announcements` (targets only from the allowed list, rate limit, quiet hours).
- `home/home-tickets.ts` (request ids for a new ticket and a note, failed photos counted), `home-scene-2500.ts` (the post-scene lock /
  arm offer goes through the alarm's own code rule), `home-p3-media.ts` remote and transport (each key only when offered; one command
  per tap), `xsection/xs-mini-model.ts` numbers (the cross-section's own signals; no-data floors draw no tint).
- `map/sw-plan-3d.ts` life cycle: listeners, observers, timers, the walk session and the view are released on disconnect and rebuilt
  on reconnect; a WebGL failure falls back to the stills. No command path exists in `map/` (search for every request helper).

## 6. Still not covered (honest)

- `map/scene-three.ts`, `scene-builder.ts`, `scene-real-builder.ts`, `scene-real.ts`, `walk-*.ts`, `lightmap-bake.ts`, `still-bake.ts`,
  `ao-*.ts`: only their life cycle / error paths were read (dispose, context loss, promise failures); the scene construction, the
  walk physics and the bake maths were not read line by line. `map/curve-ops.ts`, `curve-fit.ts`, `wall-path.ts`, `glass-wall.ts`,
  `door-tool.ts`: geometry maths not verified.
- `explore-plan-editor.ts`: the custom-library dialog, the measure / calibrate / walk-position tools and the renderers of the panels.
- `services/device_bulk.py` (the resolver and the runner behind `POST /devices/actions`) and `services/access_grants.py` behind the
  visitor invitation: only the routes and their guards were read.
- MH5-01 was not exercised; whether other document fields place entities the same way (an object's `anchor_ref`, shared-room circuits
  beyond the `can_control` rule already there) was not traced.
- Nothing was rendered in this pass either (the list of pass 4 stands: home screens at 360-430 px, the English wall display).
