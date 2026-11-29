# DEEP-REVIEW-2572-MAPS-HOME - fourth review pass, area MH (plans, maps, home interface, wall)

Reviewed source: `57e454601` (`origin/release/2570-train`, read-only detached worktree) for the "still not covered" list of
`DEEP-REVIEW-2571-MAPS-HOME.md`; `9df2019ce` (`origin/pilot/FIX-MH3-2571`, 8 commits, diff against the train from its base `831da0898`)
for the third-review fix row. Brief: `review4_brief_2571.md` (private handoff package). Findings of the three earlier passes (MH-01..04,
MH2-01..09, MH3-01..08) are not repeated. Read-only review: no product code was written and nothing was run (section 4).

## 1. Summary

| Id | Severity | Title | file:line |
|---|---|---|---|
| MH4-01 | medium | Site "turn off" after FIX-MH3 (MH3-03): once the dialog is closed, a later building whose request fails is dropped without a word - and "you may close this window; the action continues on the server" is shown while the page itself still has buildings to send | `frontend/src/screens/home-site-off.ts:244`, `:203`, `:335` (at `9df2019ce`); `screens/site-off-run.ts startSiteRuns` |
| MH4-02 | medium | Plan editor "restore structure": the server replaces the DRAFT with the archived structure; the confirmation says only "the current structure is kept in the history" - every unpublished change of the draft (saved or not) is lost and is in no history | `frontend/src/screens/explore-plan-editor.ts:4483-4499`, `:1527`; `smplwise_vms/backend/smplwise/services/geometry_store.py:197-207`, `:87-93` |
| MH4-03 | medium | Home interface, water and house systems: a failed or unknown reading is shown as good news - "no leak detected" (green) when the leak read failed; "everything is fine" (green) with an offline sensor, an unknown supply, a stale lift or a failed generator read | `frontend/src/home/home-p3.ts:205`, `:214-222`, `:394-401`, `:384`, `:388`; `home/home-p3-water.ts:28-29`; `home/home-p3-systems.ts:47` |
| MH4-04 | low | A/C after FIX-MH3 (MH3-01): "room off" / "house off" while a "+" turn-on is in flight is not one of the exits - the waiting setpoint is sent AFTER the turn-off, and it supersedes the turn-off's command so the turn-off's end toast never comes | `frontend/src/home/home-actions.ts:133-134` vs `:152-155`; `home/home-target.ts:72-83`; `home/sw-home.ts:727-739` (at `9df2019ce`) |
| MH4-05 | low | Home guest invitation: a window that is already over is silently turned into "now + 1 hour"; the default hours come from the browser's clock but are read as Israel time; the whole home interface hard-codes `Asia/Jerusalem` (guest window, wall night mode, clock) while the full interface uses the installation's time zone | `frontend/src/home/home-intercom.ts:91-112`, `:151`; `home/wall-rest-logic.ts:71`; `home/home-wall-rest.ts:24`; `home/sw-home.ts:128-129` |
| MH4-06 | low | Home recordings: the day is "now minus N x 24 h", computed again at every use - after midnight the timeline of one day plays another day's video; wrong / unreachable day around the two clock-change nights | `frontend/src/home/home-recordings.ts:48-50`, `:111`, `:131`, `:177` |
| MH4-07 | low | Home secondary commands: an announcement has no request id and says "was played" on the answer (a lost answer + a second tap = announced twice); "stop all" says "N devices stopped" at the tap; a schedule's "run now" with a lost answer reads as a plain failure | `frontend/src/home/home-p3-announce.ts:29-32`; `home/home-p3-media.ts:24-31`; `home/home-schedules.ts:57-67` |
| MH4-08 | low | Home reads that fail look like "nothing there": the bill screen says "no bill yet, after the first month..." on a load error; the house diary drops a failed alarm-log / call-log read silently | `frontend/src/home/home-p3-bills.ts:48`; `home/home-p3.ts:190-193`, `:380`; `home/home-diary.ts:33-35`, `:47` |
| MH4-09 | low | Plan editor, "import rooms" of a DXF / IFC candidate set: no request id and no replace - a lost answer and a second press create the rooms twice on the floor; the answer is applied without checking that the editor still shows that floor | `frontend/src/screens/explore-plan-editor.ts:4025-4040`; `smplwise_vms/backend/smplwise/routers/zones.py:581-599` |
| MH4-10 | low | Home administration, installation options (radio lists): a refused / failed save leaves the new option selected on the screen (the switches were made "controlled" in FIX-FE-2570, the radios were not) | `frontend/src/home/sw-home-admin.ts:287`, `:321`, `:245-254` |

Counts: critical 0, high 0, medium 3, low 7.

## 2. Findings

### MH4-01 (medium, CONFIRMED by reading) Site "turn off": a failure after the dialog was closed is silent

`startSiteRuns` sends the buildings one after another FROM THE PAGE (each `POST /devices/actions` with its own digest). The dialog is in
phase `running` from the first request on, and that phase shows "אפשר לסגור את החלון; הפעולה ממשיכה בשרת" (`:335`). FIX-MH3 made a
closed run stale (`close`, `:203`) and a stale run returns at once from the failure branch: `if (!current()) return done();` (`:244`).
Scenario: four buildings, the person confirms and closes the window as the text invites. Building C's request is refused
(`target_changed` after a device changed, a 403, a 5xx) or gets no answer. Before the fix the dialog re-opened with the error (the
MH3-03 defect); now nothing is shown at all: C and D were never switched off (or C is unknown) and the screen only reloads. The same for
a follow that ends with an error. And a page reload / tab close during the starts really does stop the remaining buildings, so the
sentence is untrue until the last building's request was answered.
Fix: keep the stale-run rule for the dialog's pages, but report a stale run's failure outside the dialog (the `bulk-done` detail ->
a toast of the building screen with `siteFailNote`'s text, amber when unknown); show "you may close" only after every building's
request was answered (before that: "שולח לבניינים… {i} מתוך {n}", close disabled or worded "הבקשות שעוד לא נשלחו לא יישלחו").
Test: `startSiteRuns` whose second start rejects after `close()` - expect a note outside the dialog.

### MH4-02 (medium, CONFIRMED by reading, both sides) "Restore structure" throws the draft away without saying so

`rollbackStructure` asks "לשחזר את המבנה שפורסם ב-…? המבנה הנוכחי נשמר בהיסטוריה." and calls `rollbackGeometry`. The server
(`geometry_store.rollback`) archives the published row, inserts the restored one as published AND calls `_replace_draft` - the draft
row's document is overwritten (`UPDATE plan_geometry SET doc_json = …, revision = revision + 1`). The history list holds published and
archived rows only. So an editor who drew for an hour in the draft (walls, openings, objects - autosaved, not yet published) and then
restores an older published structure loses all of it; no version keeps it, the editor's undo list is emptied by the reload, and the
flash says only "המבנה שוחזר ופורסם". Unlike every other action that rewrites the draft (calibration, copy, package import, accept),
this one does not `studio.flush()` first either: an edit still waiting in the autosave is refused as stale by the next save, and
`loadStudio(b, true)` then drops it on purpose (`force && hasConflict`, `:1527`) - also silently.
`copy_from` refuses a non-empty draft (`not_empty`); the package import has a preview page. The rollback has neither.
Fix: when the draft differs from the published structure (the editor already knows: the publish preview / `pending_doc`), say so in
the confirmation ("בטיוטה יש שינויים שלא פורסמו - הם יימחקו ולא יישמרו בהיסטוריה") with the danger style, or have the server keep
the replaced draft as an archived row; flush before the request. Test: draft != published, rollback, expect the warning text.

### MH4-03 (medium, CONFIRMED by reading) Home water / house systems: unknown is shown as "fine"

- Water: `loadWater` reads the leak summary with `.catch(() => ({ open_leaks: 0 }))` (`home-p3.ts:205`). A failed read is therefore
  "0 leaks": the screen shows the green pane "לא זוהתה נזילה - אנחנו בודקים כל הזמן אם מים זורמים כשלא אמורים" (`home-p3-water.ts:28-29`)
  and the hub tile shows today's litres with no warning (`:384`). A meter that is offline does not change the sentence either
  (`waterView` only drops retired meters).
- Systems: `sysBad()` (`:394-401`) counts only definite faults: a generator supply of `unknown`, a temperature unit whose status is
  `unknown` / `offline`, and a stale lift are not counted; each of the three reads falls back to "none" on failure (`:216-218`). The
  screen's sub-line and the hub tile then say "הכל תקין" with the green tone (`home-p3-systems.ts:47`, `home-p3.ts:388`) - with a
  freezer sensor offline, or with the generator read failing (its pane simply disappears). When all three reads of a 12-second poll
  fail the screen flips to "אין מערכות להצגה - יופיעו כאן כשיחוברו".
The product's rule (and the cross-section model of this same area: no source = unknown, never zero) is that no answer is never shown
as a good state; this is the family's view of a leak and of a fridge.
Fix: keep "unknown" as a third state - leak read failed / every meter offline: neutral "לא ידוע כרגע אם יש נזילה"; `sysBad` returns
also an `unknown` count and the line reads "הכל תקין" only when nothing is unknown ("N לא מדווחים"); a failed read keeps the last
data with a "לא עודכן" mark instead of removing the pane. Tests: the pure `waterView` / `sysBad` cases.

### MH4-04 (low, CONFIRMED by reading) A/C: "room off" / "house off" during a pending turn-on

FIX-MH3 releases the taps that wait for a turn-on through `setMode` -> `modeChanged` (the climate screen's mode keys and "off"). The
other "off" of the same unit does not pass there: `climateOff` (`home-actions.ts:133-134`, used by "room off", "house off") sends
`climate.turn_off` with the key `home:<id>` - not the turn-on's key, and without `modeChanged(id, 'off')`.
Scenario: the unit is off; "+" (turn-on in flight, up to 15 s on a cloud unit), then "כיבוי החדר". The turn-off goes out. If the
turn-on is then confirmed (the unit did report "cool" on its way), the waiting tap sends `climate.set_temperature` after the turn-off
(`home-target.ts:83`) - on integrations that power the unit with a setpoint the room the person just turned off comes back on; and
because the setpoint uses the key `home:<id>` it supersedes the turn-off's command, whose promise never settles, so `offLights`'
`Promise.all` (`sw-home.ts:730`) never ends: the toast stays at "נשלחה בקשה לכבות…", no result, no refresh. If the turn-on is not
confirmed, 15 s after turning the room off the person gets "לא אושר בזמן" for the "+".
The same never-settling promise makes the new end-of-turn-off toast disappear on the per-light route when one of the lights is tapped
again while the batch runs (key `home:<light>` re-used) - before FIX-MH3 the tap toast was the last word, now the result is.
Fix: `climateOff` calls `sendTarget.modeChanged(z.id, 'off')` for each zone; `several()`'s commands run with `settleSuperseded`
(a superseded one = "replaced by a newer command", not counted as missing). Test: the row's own probe with "room off" in the window.

### MH4-05 (low, CONFIRMED by reading) Guest invitation window and the home interface's fixed time zone

`window_()` (`home-intercom.ts:91-112`): `if (until <= now) until = now + 1 h` and `from` in the past = now. At 18:00 a person who
leaves "today 10:00-12:00" (or steps the hours without noticing) gets, with no message, a door code valid from now for one hour -
an access window nobody chose. The sheet opens with `new Date().getHours()` (`:151`, the browser's clock) while every hour is read as
`Asia/Jerusalem`: from a phone abroad the default window is already over in Israel time, i.e. exactly the silent case above. Around
the spring clock change "tomorrow" is `now + 24 h` (23:00-24:00 on the eve of the short day gives the day after).
More generally the home interface hard-codes the zone (`wall-rest-logic.ts:71` night mode start / end, `home-wall-rest.ts:24`,
`sw-home.ts:128-129` clock, the diary's "today"), while the full interface's widgets take `time_zone` from the server - latent for
Israel-only sites, wrong (door-code window, wall night mode) for any other installation.
Fix: refuse a window that ended ("השעות שנבחרו כבר עברו") instead of rewriting it; default hours from the installation's clock; one
`homeZone()` fed by the server's `time_zone` for the home interface.

### MH4-06 (low, CONFIRMED by reading) Home recordings: the day is recomputed from "now"

`dateOf(back)` = the date of `Date.now() - back * 24 h` (`:48-50`) and is called again by the play request (`:111`) and by the clock
tick (`:131`). The screen keeps `back`, not the date: when midnight passes while the screen is open (a wall panel, a tablet left on
the screen) the timeline and "מה קרה כאן" still show day D's recordings while play / seek ask for day D+1 at the same minute - another
day's video under the old timeline (or "no recording" for today's future hours). On the 23-hour day the hour after midnight makes
"yesterday" the day before it (that day cannot be reached), on the 25-hour day 23:00-24:00 makes "yesterday" today again; the deep
link's `back` (`:177`, whole dates) and `dateOf` then disagree. (A row `pilot/PLAYBACK-DST-2580` exists; whether it covers this file
was not checked.)
Fix: keep the loaded day's date string in the state (set by `loadDay`, stepped as a calendar date in the zone) and use it everywhere.

### MH4-07 (low, CONFIRMED by reading) Home secondary commands: leftovers of the "said before known" class

- Announcement (`home-p3-announce.ts:29-32`): `POST announcements` carries no `client_request_id`; a lost answer shows a plain error and
  a second tap announces again to the whole house. The success toast says "ההודעה הושמעה" for an accepted request.
- Media "stop all" (`home-p3-media.ts:24-31`): "N מכשירים נעצרו" is shown in the tick that starts the N commands (each failure then
  adds its own toast over it) - the wording MH3-04 fixed for lights.
- Schedule "run now" (`home-schedules.ts:57-67`): a lost answer of a scene run is `errText` in the failure tone; the train's rule for
  scenes (`physicalOutcome`: no answer = amber "unknown") is not applied here.
- (Same family, in the FIX-MH3 row itself:) a turn-on whose POST is lost is a red failure from `runCommand`'s catch, not the amber
  "unknown" the row's note promises for "no answer" - only the 30 s cap is amber.
Fix: a request id for the announcement and "נשלחה" wording; "נשלחה בקשת עצירה" then the count; `physicalOutcome` in the schedule's
run and in `home-actions.ts run()` (note + `unknown: true`).

### MH4-08 (low, CONFIRMED by reading) Failed reads drawn as empty states

`sBills` (`home-p3-bills.ts:48`): `if (B.error || (soFar == null && !prev.length))` -> "עוד אין חשבון - אחרי החודש הראשון…"; the error
text kept in `B.error` (`home-p3.ts:190-193`) is never shown, and the hub tile says "עוד אין חשבון" (`:380`). `home-diary.ts:33-35`:
the call log and the alarm log fall back to `[]`; the error line needs the events read to fail AND no calls (`:47`), so a failed
alarm-log read is a diary without alarm changes and nothing says so.
Fix: the error state for the bill ("לא הצלחנו לטעון את החשבון" + retry); a per-source "חלק מהיומן לא נטען" line in the diary.

### MH4-09 (low, CONFIRMED by reading) "Import rooms" of a DXF / IFC set can double the rooms

`importDxfRooms` (`:4025-4040`) posts `zones/accept` with `replace_auto = false` and clears the candidate rooms only on success. The
route inserts every candidate on each call (`zones.py:594-597`) and has no idempotency key. A dropped answer shows an error with the
"import rooms" button still offered: the second press creates the whole set again on the live floor (the MH2-01 result, here in the
editor). The answer's `r.zones` is assigned to `this.zones` without checking `this.bundle?.floorId` (a floor change during the wait
shows the other floor's rooms until the next load).
Fix: after a failure with no answer reload the floor's zones before offering the button again (or send a `client_request_id` the route
de-duplicates); guard the assignment with the floor id.

### MH4-10 (low, CONFIRMED by reading) Home administration: radios stay on an unsaved choice

`installPane` / `wallPane` draw `<input type="radio" .checked=${i[k] === v}>` and save on `change`. When `PUT home/settings` fails,
`inst` is unchanged, Lit sees the same `false` for the pressed radio and does not write it back: the screen shows the new option
selected (e.g. wall panels "locked, no exit" instead of "exit by code", or the default interface of new people) beside the error
line, and it stays so until a reload. FIX-FE-2570 (FE-02) made the page's switches controlled for exactly this; the radio lists were
left. Fix: `live(i[k] === v)` on the radios (or `requestUpdate` + reset in `saveInstall`'s catch).

## 3. The third-review fix row `pilot/FIX-MH3-2571` (read end to end at `9df2019ce`)

The row was still open when read (its change note has a results placeholder, uncommitted in its worktree) - verdicts are for the code.

| Finding | Verdict |
|---|---|
| MH3-01 A/C turn-on state (`home-target.ts`, `home-actions.ts run / setMode`) | **fixed for the reported paths**, checked by reading under slow / lost / superseded answers: one `end()` per turn-on, idempotent, removes the map entry only if it is still its own; a late answer of an ended turn-on is ignored; a second turn-on after "off" is a new object, so the first one's late "superseded" cannot end it; the 30 s cap is cancelled on every end; mode key -> the NEWEST waiting tap sends its target once, older taps send nothing; "off" -> nothing is sent. **Incomplete**: "room off" / "house off" (MH4-04); a lost POST is red, not amber (MH4-07 last item). Note, not a defect: after a mode key the setpoint leaves in the same tick as the new mode command (not after its confirmation). |
| MH3-02 site turn-off, no answer = unknown | fixed (`SiteRunError.unknown`, amber, only the buildings after it "not sent") |
| MH3-03 site turn-off stale run | fixed as asked, **with a new silent path** (MH4-01) |
| MH3-04 home "turn off" honesty | fixed (request / result wording from the counts, amber unknown, undo only with a full lights-only result); the result toast depends on promises that may never settle (MH4-04) |
| MH3-05 wizard delete failure | fixed (404 only is passed over; the wizard keeps the earlier set) |
| MH3-06 / MH3-07 pin moves | fixed (`savedBefore`: one more save for a pin moved meanwhile, the action does not run with anything unsaved); demo floors are not blocked (`saveOnce` empties the set) |
| MH3-07 post-scene lock offer | fixed (`!d.phase`) - assumes the home door objects carry `phase`; the type is optional, so a caller that does not pass it silently keeps the old behaviour |
| MH3-08 English 360 px | read only (CSS `unicode-bidi: isolate`, `<bdi>` for the names, `:dir(ltr)` for the greeting); not rendered by me |
| FE3-09 map room "all off" unknown | fixed (thrown command with no answer = its own amber line, not counted as "not turned off") |

No new fail-open path was found in the row besides MH4-01.

## 4. Tests run (real results)

NOT_RUN - everything. The PC may not run node / tsc / Playwright in this pass and the runner was serving the release gate and the fix
rows; no job was queued. Every finding above is "confirmed by reading" of both sides named in it (frontend, and the server route /
store where one is cited). No probe, no capture, no regression test was written (review only).

## 5. Checked and fine

- `xsection/sw-xsection.ts` rendering (rows, aligned boxes, shafts, compact card): a floor without data draws no facade, no value and
  the words "no data"; the totals / chips come from `xs-model` (unknown never zero); the fire chip is only ever `alarm` from the store.
- `map/room-state.ts`, `map/circuit-action.ts`: an entity with an unknown state contributes nothing (documented choice); the circuit
  click is blocked on no permission / unavailable / busy / stale and goes through the screen's own confirmed action route.
- `screens/home-widgets.ts`, `home-widgets-bv1.ts`, `home-edit-panel.ts`, `home-site-view.ts`: they only emit (`home-widget-*`,
  `site-go`, `site-off`); the alarm card shows unavailable / unknown in the neutral tone; the launcher uses `physicalOutcome`.
- Plan editor: detect accept (`sendAccept`: flush, base revision, `moved()` guards, refusal codes mapped to candidates), calibration
  (flush first, measured calibration never replaced by an estimate), package import (flush, dry-run preview, foreign package needs
  the trust box, `preview` sent back with the import), IFC import (stores nothing until accept), copy structure (server refuses a
  non-empty draft), multi-zone move / delete (per-zone result, the failed ones re-selected).
- `home/home-notices.ts` (read mark rolled back on failure, never from a shared wall panel), `home-recordings.ts` play / seek
  coalescing and the session close on leave, `home-p3.ts loadBill` (newest read wins), the guest sheet (the door code is never shown).

## 6. Still not covered (honest)

- `explore-plan-editor.ts`: the drawing tools themselves (wall / curve / stairs / circuit editing, door marking, connectors and
  links, the custom-library dialog beyond its save, the 3D-preview hooks) - only the import / accept / restore / save entry points
  were read. `map/studio-ops.ts`, `scene-builder.ts`, `scene-real-builder.ts`, `scene-three.ts`, `sw-plan-3d.ts`, the walk code and
  the bake workers were not read (rendering only; no command path was found by search).
- `xsection/xs-mini-widget.ts`, `xs-mini-model.ts`, `sw-floor-home-link.ts`: not read in this pass.
- `home/home-calendar.ts`, `home-tickets.ts`, `home-scene-2500.ts`, `home-presence.ts`, `home-p3-media.ts` (group / remote sheets):
  only their request / toast lines were read.
- Nothing was rendered: the home settings, notices, electricity and recordings screens at 360-430 px, the English wall display on a
  tablet (open since pass 3) and FIX-MH3's MH3-08 look are unverified by capture.
- The server side of `POST announcements`, of the visitor invitation and of the bulk route belongs to other areas and was not read.
