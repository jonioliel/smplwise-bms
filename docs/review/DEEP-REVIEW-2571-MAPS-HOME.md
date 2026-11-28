# DEEP-REVIEW-2571-MAPS-HOME - third deep review pass, area MH (plans, maps, home interface, wall)

Reviewed source: `39135709a` (the 2.57 train with all rows; read-only detached worktree). Brief: `review3_brief_2571.md` (private handoff
package). Two jobs: (a) the 2.57 changes of the area - `git diff 6ea807b2e..39135709a` over the area's paths, rows FIX-HOME-MAPS-2570
and FIX-MAPS2-2570 (plus the train's own home scene change `home/home-scene-run.ts`), every changed hunk with its callers; (b) the
"still not covered" list of `DEEP-REVIEW-2570-MAPS-HOME.md`. Findings of the two earlier passes (MH-01..04, MH2-01..09) are not repeated.

## 1. Summary

| Id | Severity | Title | file:line (at `39135709a`) |
|---|---|---|---|
| MH3-01 | high | REGRESSION of the MH-02 fix: "+" on an A/C that is off, then a mode key (or "off") while the turn-on is still in flight - every later +/- and preset on that unit sends NOTHING, shows the new number and says nothing, until the page is reloaded | `frontend/src/home/home-target.ts:13-31`; `home/home-actions.ts:57-66`, `:124-125`; `api/device-commands.ts:197-203` |
| MH3-02 | medium | Site "turn off" (MH2-02 fix): a building whose request got NO answer (dropped connection, time-out, 502-504) is reported as "the request failed, nothing was sent from it on" - the server may be running it | `frontend/src/screens/home-site-off.ts:224-244`; `screens/site-off-run.ts:25-37` |
| MH3-03 | low | Site "turn off": the dialog has no "latest run" guard (the single dialog got one in 2.54, SCR-19): a run closed while it runs re-opens the dialog when it ends, turns a second request's confirmation page into a result page ("none of 0 devices confirmed") and writes its records over a second run's | `frontend/src/screens/home-site-off.ts:172-190`, `:245-253` |
| MH3-04 | low | Home interface "turn all off" / "room off": the toast says "N lights were turned off" at the tap, before anything is sent; on the bulk route a batch in which ONE device confirmed counts as success (the rest silent); "cancel" on the toast does not cancel the batch | `frontend/src/home/sw-home.ts:711-733`; `home/home-actions.ts:86-98` |
| MH3-05 | low | Plan wizard (MH2-01 fix): "save again replaces them, without duplicates" relies on deletes whose every failure is swallowed - a failed delete leaves the first set on the floor and the wizard forgets it | `frontend/src/plan-wizard/wizard-backend.ts:160`; `plan-wizard/wizard-rooms.ts:33-35` |
| MH3-06 | low | Plan editor: unsaved pin moves are thrown away without a word by "remove from map", a floor-image upload / remove / alignment save, the render-mode switch and "realign" (each reloads the floor; only "place" and the share actions save first) | `frontend/src/screens/explore-plan-editor.ts:1204-1217`, `:438`, `:1395`, `:4531`, `:4547`, `:4565`, `:482` |
| MH3-07 | low | Two leftovers: the "lock the doors?" suggestion after a leaving / night scene still lists a jammed / locking / unlocking door as an unlocked door (MH-03); a pin moved during a save is still lost when the save was started by "go to the home floor" or publish (MH2-03) | `frontend/src/home/home-favgrid.ts:172`; `screens/explore-plan-editor.ts:739-741`, `:1245` |
| MH3-08 | low | English home at 360 px: a screen's sub-line that starts with a Hebrew room name is laid out right-to-left and cut at its start ("…Cooling"); the greeting is cut after "Good morning," | `frontend/src/home/sw-home.ts:1202`; capture `home-climate-360-en-light` |

Counts: critical 0, high 1, medium 1, low 6.

## 2. Findings

### MH3-01 (high, CONFIRMED by two runs) The A/C target sender never recovers from a superseded turn-on

`home-target.ts:13-31` keeps the turn-on in flight per unit: `turningOn.set(z.id, p)`, cleared only in `p.finally(...)`. `p` is
`home-actions.ts run()` (`:57-66`), which resolves only inside `runCommand`'s `onUpdate` with a non-pending phase. `runCommand`
(`api/device-commands.ts:197-203`) drops the outcome of a command whose key was used again (`if (!isCurrent()) return;` before
`onUpdate`), so the promise of a superseded command never settles (both earlier reviews noted this as a pre-existing trait of `run()`).
The turn-on's key is `home:<id>:mode` - the same key `setMode` uses (`home-actions.ts:124-125`: the mode keys and "off" of the climate
screen).

Failure scenario: the unit is off. The person taps "+" (the unit is turned on in "cool" and the screen shows it at once) and, inside
the turn-on's window (until the platform confirms; up to 15 s, the whole 15 s on a slow cloud A/C), taps "Heating" - the natural next
tap in winter - or "Off". The first turn-on is superseded: its promise never settles and `turningOn` keeps it for good. From then on
every `setTarget` of that unit finds `wait`, awaits it forever and sends nothing: +/- and the presets change the number on the screen,
no command leaves, no toast, no refresh (`outcome()` never runs). The sender is module state, so it survives every navigation inside
the home interface; only a full page reload clears it - and a wall panel runs for weeks. Before 2.57 only the one tap that waited was
lost.

Confirmed twice: (1) a node probe on the PC (one file, not committed): `makeTargetSender` with a `send` that behaves like `run()` (a
re-used key never settles) - after the tap, the mode key and both answers, later `set(Z, 25)` / `set(Z, 26)` never resolve; sent =
`[set_hvac_mode cool, set_hvac_mode heat]`, no `set_temperature`. (2) end to end on the runner against the built app (job
`p2571r_mh_shots.sh`, home mocks, actions answered `pending`): "+" on `climate.office` (off), "Heating", both commands then confirmed,
"+", "+", 20 s wait: requests = `climate.set_hvac_mode {cool}`, `climate.set_hvac_mode {heat}` only; the dial shows 26°; no toast.

Fix: never keep a promise that can stay pending. Either make `run()` resolve a superseded command (`{ ok: false, superseded: true }`)
and let `home-target` drop the entry and send the newest target (the newer command gave the unit its mode), or race the turn-on with a
timer of the climate window and treat the timer as "no setpoint, say so"; `setMode` should also clear the unit's `turningOn`.
Regression test: the probe above.

### MH3-02 (medium, CONFIRMED by reading) Site "turn off": a lost answer is reported as "nothing was sent"

`startSiteRuns` (`site-off-run.ts:25-37`) turns ANY throw of a building's `POST /devices/actions` into a `SiteRunError`, and the dialog
(`home-site-off.ts:238-243`) then writes "הבקשה של {failed} נכשלה, וממנה והלאה לא נשלח דבר" (for the first building only the error,
`:231-235`). A `TypeError` (the connection dropped after the request left), a client time-out or a proxy 502 / 503 / 504 does not say
the server refused: the bulk run may be executing in that building (lights, A/C, covers, screens). The follow code beside it knows
this (`pollMissed`, `api/device-bulk.ts:199-202`), and the product has the rule and the helper (`api/physical-outcome.ts`: no answer =
unknown, amber, "check on site"), applied to scenes and scripts in this very train.
Scenario: three buildings, the Wi-Fi blips during building B's request. Dialog: "sent to A. B's request failed, nothing was sent from
it on". B is going off; only C really got nothing. The person runs B and C again, or walks to B to switch things off by hand.
Fix: when `physicalOutcome(err.reason) === 'unknown'` say "לא ידוע אם הבקשה של {b} התקבלה - בדקו לפני שליחה נוספת" (amber) and call
only the buildings AFTER it "not sent"; a 4xx keeps today's sentence. Test: the second `start` rejects with a `TypeError`.

### MH3-03 (low, CONFIRMED by reading) Site "turn off": an old run rewrites and re-opens the dialog

The dialog may be closed while it runs ("אפשר לסגור את החלון; הפעולה ממשיכה בשרת"; `close`, `:187-190`, sets `closed`), and `show()`
(`:172-185`) refuses only while `running`. The closed run's `confirm()` is still alive: its `followBulk` callbacks write
`this.records` by index (`:247`) and its end sets `this.phase = 'result'` (`:249`) or `'error'` (`:251-252`) whatever the dialog shows
by then. So: (a) a run that was closed re-opens the dialog by itself when it ends (up to two minutes later); (b) if the dialog was
opened meanwhile for another building / kind and waits on its confirmation page, it jumps to a result page over an empty record list
- "לא בוצע: אף אחד מ־0 ההתקנים לא אישר" - for a request that was never sent; (c) with a second run in flight, the first run's
records overwrite the second's at the same index, and its end shows the second run as finished ("בוצע חלקית…") while it still runs.
`devices-bulk.ts:538-543`, `:685-699` solved exactly this for the single dialog (STALE-ANSWERS-2540, SCR-19: `Latest`, "never rewrites
or reopens the dialog"). Fix: the same `Latest` guard in `confirm()`; a stale run only dispatches `bulk-done`.

### MH3-04 (low, CONFIRMED by reading) Home "turn off": said done before it is sent; partial failure silent; "cancel" does not cancel

`offLights` (`sw-home.ts:711-733`) shows "{n} אורות כובו" / "האורות והמיזוג ב… כובו" in the same tick in which it starts the commands.
On the bulk route (`home-actions.ts:86-98`) the outcome is `ok` when `confirmed + sent > 0` (`:93`): 1 of 30 lights confirmed = success,
no message; the later refresh quietly shows 29 lights on again. A request whose answer was lost is a plain failure toast. The toast's
"ביטול" (`undoLights`, `:687-698`) sends `turn_on` per light while the server's off batch may still be running (each light ends in
whichever command lands last) and never restores the A/C that "room / house off" turned off (that part: 2.52 improvement 4, still
open). The 2.57 train fixed the same wording for scenes ("הבקשה נשלחה", FE2-04) - not here.
Fix: "נשלחה בקשת כיבוי" at the tap; the end from the counts ("3 מתוך 30 לא כובו", `bulkHeadline`); hide "ביטול" while the batch runs,
or call it "הדלק שוב" and include the zones.

### MH3-05 (low, CONFIRMED by reading) Plan wizard: the replace-on-save promise swallows delete failures

`acceptRooms` (`wizard-backend.ts:160`): `for (const id of dropFirst) await deleteZone(id).catch(() => undefined)`. The MH2-01 fix
tells the person "שמירה נוספת תחליף אותם, בלי כפילות" (`wizard-rooms.ts:46-48`). The path that most often leads there is a dropped
connection during tagging; when a delete of the retry also fails (connection, 403, 409) it is ignored, the new set is created and
`keep` replaces the wizard's list - the first set stays on the floor and nothing knows it (the MH2-01 result again). `discard`
(`:227-232`) already does it right (only a 404 is ignored).
Fix: the same rule in `acceptRooms` (ignore a 404 only; any other failure stops before the accept).

### MH3-06 (low, CONFIRMED by reading) Plan editor: several actions reload the floor over unsaved pin moves

`load()` ends with `this.dirty = new Set(); this.undo = []; this.redo = []` and fresh pins (`:473-484`). `place()` saves first
(`:1182`), so does `setShareMember` (`:748`). These do not: `removeSelected` (`:1204-1217`), `realign` (`:438`), `useRender` (`:1395`),
`uploadImage` (`:4531`), `removeImage` (`:4547`), the alignment save (`:4565`).
Scenario: the editor drags six cameras ("שמירה (6)"), notices a stray pin, removes it and confirms: the six moves are gone, the button
says "הכל שמור", undo is empty. Fix: `if (this.dirty.size && !(await this.save())) return;` before each, as `place()` does.

### MH3-07 (low, CONFIRMED by reading) Two leftovers of the 2.57 fixes

- `sceneSuggestions` (`home-favgrid.ts:172`) still filters `d.known !== false && !d.locked`: a jammed / locking / unlocking lock is
  offered as an unlocked door to lock after a leaving / night scene (`DoorLike` has no `phase`). Add `&& !d.phase`.
- `saveOnce()` returns `true` with pins still unsaved (moved during the save); `gotoHomeFloor` (`:739-741`) and `publish` (`:1245`)
  then leave / publish - the moved pin is lost on the way out. Give those callers `this.dirty.size === 0`, or save once more first.

### MH3-08 (low, CONFIRMED by capture) English home, 360 px

`head()` (`sw-home.ts:1202`) puts the sub-line in one `clamp1` paragraph; "סלון · Cooling now" starts with a Hebrew word, so the
paragraph resolves right-to-left: right-aligned under an English title and cut at its start ("…Cooling", capture
`home-climate-360-en-light`). The main screen's greeting is cut to "Good morning,…" at 360 px (the name is lost). Fix: the sub-line
follows the interface's direction with the room name in its own `bdi`; give the greeting two lines or drop the greeting word first.

## 3. The 2.57 rows of the area

| Row / finding | Verdict |
|---|---|
| FIX-HOME-MAPS MH-02 (A/C order, `home-target.ts`) | **regression** - the order is right, but a superseded turn-on blocks the unit's setpoints for good (MH3-01) |
| FIX-HOME-MAPS MH-03 (`DoorPhase`, server `locks_unknown`) | fix verified (home texts and tones, the wall rest pill, area rows and the building strip agree); **incomplete** in the after-scene lock suggestion (MH3-07) |
| FIX-HOME-MAPS MH-04 (room bulk busy line) | fix verified (nothing sent, the line is shown, cleared on a room change and when the batch ends) |
| FIX-MAPS2 MH2-01 (wizard rooms kept) | fix verified; **incomplete** on a failed delete of the earlier set (MH3-05) |
| FIX-MAPS2 MH2-04 (area by building) | fix verified (additive parameter; an older server = as before; areas of no building stay linkable) |
| FIX-MAPS2 MH2-02 (site turn-off shows what was sent) | fix verified for a refusal; **incomplete / a new false claim** for a lost answer (MH3-02); the dialog still lacks the stale-run guard (MH3-03) |
| FIX-MAPS2 MH2-03 (pin save, shared save) | fix verified; **incomplete** for two callers that act on `true` (MH3-07) |
| FIX-MAPS2 MH2-05 (wall save version 409) | fix verified (the denied audit row is committed with the 409; the list's enable switch sends no version, by design) |
| FIX-MAPS2 MH2-06 (`/skins/status` permission) | fix verified; note: the diagnostics screen calls it for everyone who opens it (`system-diagnostics.ts:864`), so a non-administrator now writes one denied audit row per visit |
| FIX-MAPS2 MH2-08 (English pager / chevrons) | fix verified by capture: "1 out of 2", "previous" points left; in English only `.hi.flip` icons and the dimmer's edge are mirrored - no picture, map or dial |
| FIX-MAPS2 MH2-09 ("Used today") | fix verified by capture at 360 px |
| RELEASE-2570-TRAIN home scene (`home-scene-run.ts`) | verified: asked once; one more send only after a 409, with the same request id; a lost answer = amber "unknown"; nothing re-sent |
| FIX-CORE-DATA health counters card | outside the area's paths (`services/health_report.py`) - not reviewed here |

## 4. Tests run (real results)

| What | Where | Result |
|---|---|---|
| Probe MH3-01, pure (`makeTargetSender` + a `send` with `runCommand`'s supersede rule); one file, deleted | PC, `playwright.unit.config.ts` | 1 failed as predicted: no `set_temperature`, the later taps never resolve |
| `npx vite build` at `39135709a` | runner, job `p2571r_mh_shots.sh` (slot B) | exit 0 |
| Probe MH3-01 end to end (built app, home mocks) | same job | failed as predicted: requests `set_hvac_mode cool`, `set_hvac_mode heat`; dial 26°; 0 toasts; 0 `set_temperature` |
| Phone captures: home main, a room, climate, lights, doors and the wall panel (kiosk) room; 360x780, 390x844, 430x932; Hebrew / English; light / dark; plus worst-case data (long names, 14 lights) at 360 | same job, throw-away spec `p2571r-mh.spec.ts` | 26 capture tests passed, 78 captures. Every capture: page scroll 0, no inner scroll container, nothing mirrored but directional icons and the dimmer edge (English only). The only elements past the screen edge are the dimmer's decorative `.dim-edge` inside its clipped track (not visible, no scroll). Visual: MH3-08 |
| Wall display (`sw-wall`) on tablets 1280x800 / 800x1280 | same job | Hebrew: 2 passed (the `.wall` box is 2 px wider than the screen, clipped, no scroll). English: 2 timed out waiting for `sw-wall` - a fault of the capture itself (section 6); not verified |

NOT_RUN: the area's unit lane and backend files were not re-run (the rows' own notes report them; the gate runs them); no pixel /
evidence suites; no regression test was written (review only, no product code).

## 5. Checked and fine

- `home-target.ts` in the paths its row tested: two quick taps (one turn-on, the newest setpoint once, last), a failed turn-on (no
  setpoint, both taps told), a unit that is on (the setpoint at once, clamped).
- `savePinsOnce` / `PinSaveFlight`: the set is read once; a pin moved during the save keeps its mark and gets the new revision; a removed
  pin leaves the set; a stale revision reloads; a second Ctrl+S waits and saves only what is still unsaved.
- `saveWizardRooms`: the accept answers ids in request order (`routers/zones.py:595-599` inserts every candidate), so tags / area links
  cannot land on another room; `confirmReplace` reaches the kept set.
- `GET /ha/entities?area_buildings=true`: only the areas the caller already sees; read-only.
- Wall `PATCH` version: compared before any merge, 409 with both versions, the audit row survives (an `ApiError` commits).
- Map room "all off" (`explore-floor-map.ts:2526-2552`): one batch at a time, sensitive items never ride in it, nothing queued.
- RTL / LTR: the plan canvas, the 3D view and the camera tile force `direction: ltr`; no `scrollLeft` / `offsetLeft` pointer math in
  `map/`, `xsection/`, `plan-wizard/`, the editors or `wall/`; the keypads' delete keys are deliberately not mirrored.
- No-scroll: the only scroll containers of the home interface are the account sheet's body and a notice's text (reading, not control).
- Cross-section model (`xsection/xs-model.ts signalOf`, `totalsOf`): a floor with no source is `null` / "unknown", never zero; totals
  skip unknown floors. The home widgets use the installation's `time_zone` from the server (`api/home-config.ts:415`, `:667-754`).
- The new texts of both rows have English entries.

## 6. Still not covered (honest)

- The wall display in English on a tablet was not captured. My capture set the language only in the browser's copy while the mock's
  server preference said Hebrew; `syncUiLang()` (`main.ts:21`, `i18n/ui-lang.ts:48`) then reloads the page to follow the server, and the
  test's init script put English back on every load - a reload loop of the test, read in the code, not a product fault. A corrected probe
  (the preference served as English) was queued on the runner behind about 20 waiting jobs and had not run when this report was
  written; the English wall display on tablets therefore stays unverified.
- `explore-plan-editor.ts` drawing tools (walls, curves, stairs, circuits, the detect review, the package / IFC / DXF import dialogs):
  only the reload / save entry points above were read.
- `sw-plan-3d.ts` / `scene-three.ts` scene building, realism and walk; `xsection/sw-xsection.ts` and the mini widgets (rendering);
  `home-widgets*.ts` beyond the time-zone and launcher paths; `home-edit-panel.ts`; `home-site-view.ts`.
- The home interface's settings, notices, energy and recordings screens and the full interface's home were not captured in this pass;
  the captures use the specs' invented household.
- The server side of the bulk route (`routers/devices.py`: whether a repeated `client_request_id` is deduplicated) belongs to
  VIDEO-DEVICES and was not read.
- Open question carried from pass 2 (the full interface's home scrolls on a phone by design vs. the no-scroll rule): unchanged.
