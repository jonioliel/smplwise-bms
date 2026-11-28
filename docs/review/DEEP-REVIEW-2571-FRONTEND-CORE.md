# DEEP-REVIEW-2571 - FRONTEND-CORE, third pass (id prefix `FE3`)

Reviewed head: `39135709a` (release/2570-train with all 2.57 rows; read-only worktree, branch `review/DEEP3-2571-FRONTEND-CORE` carries only
this file). Two jobs: (A) the 2.57 changes of this area - `git diff 6ea807b2e..39135709a` on the FRONTEND-CORE paths, rows FIX-FE-2570,
FIX-FE2-2570 and the train fix `1b02dded3` (home scene buttons on run-confirm); (B) the "still not covered" list of
`DEEP-REVIEW-2570-FRONTEND-CORE.md`. Findings of the first two passes (FE-01..06, FE2-01..17) are not re-reported.

Method note: job B was read by two delegated read-only readers; every claim of theirs that is marked CONFIRMED below was re-read by the
reviewer at the cited lines. Claims not re-read are marked PLAUSIBLE.

## 1. Summary

| Id | Severity | Status | Title | File:line (39135709a) |
|---|---|---|---|---|
| FE3-01 | medium | CONFIRMED (test) | A WisKey door release that the step-up gate stopped (dialog cancelled, or "confirmed - press again") is read as "unknown outcome": amber "check the camera" and the door button dead for 70 s although nothing was sent | `frontend/src/api/intercom.ts:609-616`; `screens/wiskey-overview.ts:348-351`; `screens/wiskey-stations-actions.ts:166-169`; `components/sw-incoming-call.ts:566-568`; server `routers/access_control_door.py:88`, `services/step_up.py:681-685` |
| FE3-02 | medium | CONFIRMED | VD2-05 / FE2-04 incomplete: "run now" in the automation drawer and in the editor still shows an unknown outcome as a red failure ("the change may have been saved") and a 202 as "ran" | `screens/automation-drawer.ts:485-503`; `screens/automation-editor-base.ts:1106-1125`; `api/automations.ts:410` |
| FE3-03 | medium | CONFIRMED | Water alerts: an operator with `water.ack` only sees "snooze 1 hour" and a toast "until HH:MM", the server applies its own default (4 h / a day) | `screens/water/page-alerts.ts:117,187`; server `routers/water.py:719-723,852-859` |
| FE3-04 | medium | PLAUSIBLE | Water settings: a `system.configure` holder without `water.manage` is shown invented snooze / rule defaults as current and can save them over the stored ones (no `row_version`) | `screens/water/page-settings.ts:108-113,271,285-289`; server `routers/water.py:726-728` |
| FE3-05 | medium | CONFIRMED (stale form) | Water account edit: the form keeps the previously edited account's values until four reads return (for good when the read fails); Save writes them onto the other account | `screens/water/page-accounts.ts:196-218,255-273` |
| FE3-06 | low | CONFIRMED (test) | FE2-16 fix regressed one ordering: A then B, B refused first, A saved afterwards - the screen falls back to the value before A while the server holds A | `shell/tabs-mode.ts:220-240` |
| FE3-07 | low | CONFIRMED (test) | The clear sentence for 403 `forbidden` / `scene_members_unknown` (train fix `1b29221ef`) never reaches the scenes panel and the area quick sheet: `automationErrorText` replaces it with the generic "no permission" | `api/automations.ts:384,439-450`; `screens/scenes-panel.ts:294`; `screens/area-quick-sheet.ts:600` |
| FE3-08 | low | CONFIRMED | Run-confirm callers, smaller honesty gaps: the launcher's "unknown, check on site" note disappears after 4 s; a request that was never sent (sign-in service unreachable after a 401) reads as "unknown"; the home screen's 409 question replaces whatever overlay is open and its promise never settles on Escape / route change | `screens/home-widgets-bv1.ts:574-580`; `api/physical-outcome.ts:22`, `api/client.ts:228`; `home/sw-home.ts:473,499,921-923` |
| FE3-09 | low | CONFIRMED | Floor map "all off" of a room counts an unknown outcome (504, dropped connection) as "did not go off" | `screens/explore-floor-map.ts:3063-3067` (outside area: 7 MAPS-HOME) |
| FE3-10 | low | CONFIRMED | Water account history: change column shows "+Infinity%" / "NaN%" after a zero period (`"0.000"` is truthy) | `screens/water/page-accounts.ts:410-412` |
| FE3-11 | low | PLAUSIBLE (pattern) | Water pages and the camera discovery dialog: route loads without a generation check (a late answer for A under B's address; "create bill" / Save then act on the stale record) | `screens/water/page-accounts.ts:161-193`; `page-bills.ts:102-120`; `page-customers.ts:88,102-112`; `page-meters.ts:205-213`; `components/camera-discovery-dialog.ts:724-731,817-835,894-906` |
| FE3-12 | low | PLAUSIBLE | Water: date-only strings parsed as UTC, "today" from UTC / the browser, snooze "until" on a fixed Asia/Jerusalem - not the installation zone | `electricity/format.ts:18-22`; `screens/water/page-accounts.ts:76-77`; `page-settings.ts:123`; `page-bills.ts:24-27`; `page-usage.ts:32-51,224-230`; `water/billing-format.ts:79` |
| FE3-13 | low | CONFIRMED | Un-hiding the WisKey area in the settings does not bring its tabs back until a reload (`HIDDEN_HREFS` is only added to) | `shell/sw-app.ts:2011`; `shell/nav.ts:255-262,1686` |
| FE3-14 | low | CONFIRMED | `sw-dropdown` typeahead scans all items, not the filtered ones: Enter can choose an option that is not shown | `components/sw-dropdown.ts:1685-1702` |
| FE3-15 | low (tests) | CONFIRMED | Guards of the 2.57 rows that can miss the bug: the switch discovery sees only inline `save*(` handlers and `controlled` as the FIRST attribute; the wire-import guard is satisfied by a comment; the FE2-16 spec covers one ordering | `tests/unit-controlled-toggles-2540.spec.ts` (FE2-17 part); `tests/unit-fix-fe2-2570.spec.ts` (FE2-14, FE2-16) |
| FE3-16 | low | PLAUSIBLE (group) | Minor items from the delegated read (not re-read): discovery password Enter bypasses busy; untrimmed user in the retry check; home presence card never ages out; account tiles sum over 60 fetched rows only; negative CSV cells exported as text; sheet swipe-to-close armed on the whole sheet; native WisKey stations / overview tab asks installation scope; WisKey embed catalogue outlives its user | see section 2 |

Counts: critical 0, high 0, medium 5 (1 PLAUSIBLE), low 11.

Answer to the lead's direct questions:
- **Run-confirm contract** (`api/run-confirm.ts`, `screens/run-confirm-ask.ts`, `home/home-scene-run.ts`, `api/launcher.ts`): no path retries
  by itself and no path double-sends. A 409 `confirmation_required` is raised by the server before `begin_op` (no op row, no gap slot), so
  the ONE re-send with `confirm: true` and the same `client_request_id` is safe; the server always checks the confirmation before the
  step-up proof, so the step-up replay of `api/client.ts` and the confirm re-send never multiply. 403 `grant_required` /
  `step_up_required` (after a cancelled dialog) / `forbidden` and 409 / 422 / 429 read as "not run" with the server's sentence; 504
  `config_timeout` with `details.outcome = unknown`, a 5xx and a dropped connection read as amber "unknown" at the five converted entry
  points (scenes panel, scripts panel, launcher, area quick sheet, home scene buttons). 202 reads as "request sent". Not converted:
  FE3-02. Wording gap: FE3-07. Small gaps: FE3-08.
- **The 23 toggle exceptions** (`KNOWN_UNCONTROLLED`, 15 files): all read, all safe. 16 are draft editors with their own Save
  (`patch` / `patchTile` / `patchStair` / `setRule` write a local draft: door-windows event rules, gen-routing 287 / 299,
  automation-ext-forms, devices-layout, plan-studio-panel, system-call-banner, system-presence x3, system-schedules 500,
  wiskey-person-editor, temperature wizard x2, multimedia-remote-editor); the rest save at once and do put themselves back:
  notify-whatsapp-section and system-notifications (`live()` + `switchPress`), sw-offbox-backup 648 (optimistic + revert in the catch),
  system-calendars x3 (optimistic `this.s` / `this.policy`, restored to `prior` / `before` on failure, so the bound value changes twice
  and the switch follows). Beyond the list, 6 named-method switches the discovery cannot see were sampled (system-diagnostics meter
  backup, sw-passkeys first / only, system-security-cameras SVC, system-schedules mark / disarm): all revert.

## 2. Findings

### FE3-01 (medium) - a door release stopped by step-up reads as "unknown outcome"

- `api/intercom.ts:609-616` `actionOutcome`: only `details.outcome` `not_sent` / `refused` or a 403 with code `forbidden` mean "nothing
  happened"; everything else is `unknown`.
- Server `routers/access_control_door.py:88` raises the step-up refusal bare (403 `step_up_required`, details without `outcome`,
  `services/step_up.py:681-685`) before the relay is reserved or anything is sent. The client's own 409 `step_up_confirmed_press_again`
  (`api/client.ts:279-283`) has no `outcome` either. FIX-FE2-2570 (FE2-03) made the second one more frequent: every late confirmation now
  answers it.
- Callers: `screens/wiskey-overview.ts:348-351`, `screens/wiskey-stations-actions.ts:166-169`, `components/sw-incoming-call.ts:566-568`
  (with `incoming-call-logic.ts` `DOOR_HOLD_FALLBACK_MS`) show the amber "unknown if carried out - check the camera" and hold the door
  button for `holdMs(err)` = 70 s (no `retry_after_s`).

Scenario (step-up for physical actions switched on): a visitor rings, the operator presses "open door", the code dialog opens, the
operator closes it (or types the code late and gets "confirmed - press again"). The screen says the outcome is unknown and the door
button is dead for 70 s - during a live call - although nothing was sent; in the "press again" case the text tells the operator to press a
button that is disabled.

Confirming test (runner, not committed): `actionOutcome(ApiError 403 step_up_required)` and `(409 step_up_confirmed_press_again)` -
expected not `unknown`, received `unknown`.
Fix: treat both codes as `not_sent` in `actionOutcome` (and in `physicalOutcome` they are already 4xx = refused), or raise the gate's
refusal through `act.refuse(...)` so it carries `outcome: not_sent`. Owner: 3 WISKEY-ACCESS (module client); reported here because the
client rule and FE2-03 are this area's.

### FE3-02 (medium) - "run now" in the drawer and the editor was left out of VD2-05 / FE2-04

`screens/automation-drawer.ts:485-503` (`run`) and `screens/automation-editor-base.ts:1106-1125` (`runNow`) start a script or an automation
(`runScriptNow` / `runAutomation`, with the confirmation). Their catch goes to `this.failed(err)` / `this.note = f.message`:
- 504 `config_timeout` with `details.outcome = unknown` (FIX-AUTOMATION-2570 VD2-03: the run may have started) is shown in the red error
  tone with the canned text of `api/automations.ts:410` - "the infrastructure did not answer in time; the change may have been saved.
  Refresh before trying again" - a sentence about a saved change, for a run that may be opening a lock; the server's own
  `RUN_UNKNOWN_TEXT` is discarded because the label has no placeholder;
- a dropped connection is a red "no connection" (reads as "did not run");
- a 202 says "האוטומציה הורצה" (drawer), "הופעל" / "הופעלה" / "נבדקה והופעלה" (editor) - the request was only accepted.
The change note says the drawer got the "sent" wording; only its script branch did. Nothing is re-sent on these paths (checked).
Fix: the same three-way reading as `scripts-panel.ts:198-210` (`physicalOutcome(err) === 'unknown'` -> amber `warn` note; 202 -> "הבקשה
נשלחה"); give `config_timeout` a run-specific text when the failed call was a run.

### FE3-03 (medium) - snooze button and toast state a duration the server does not apply

`screens/water/page-alerts.ts:72` reads the snooze settings from `GET /infra/water/alerts`, which needs `water.manage`
(`routers/water.py:719-723`). For an operator with `water.ack` only, `this.snooze` stays null: line 187 draws the fallback
`{durations:[60], default:60, max:60}`, line 117 sends `minutes: undefined` and builds the toast from the local 60. The server applies
its configured default (`water.py:858`).
Scenario: the administrator set the default snooze to 4 hours. The operator presses "snooze 1 hour", the toast says "snoozed for an
hour, until 15:10", and the leak alert is held until 18:10.
Fix: build the toast from the returned event's `snoozed_until`; let `water.ack` read the durations, or label the button without a
duration when they are not known.

### FE3-04 (medium, PLAUSIBLE) - invented snooze settings can be saved over the real ones

`screens/water/page-settings.ts:108-113`: `readableAlerts()` returns null on the 403 (the read needs `water.manage`, the write only
`system.configure`, `routers/water.py:726-728`). The page then shows `DEFAULT_SNOOZE` / `DEFAULT_RULES` as if stored, editable
(`cfg?.can_edit ?? true`, line 271), and Save sends them with `row_version: undefined` (285-289). Not re-read by the reviewer; the
server's handling of a missing `row_version` (`wa.save`) was not read.
Fix: when the read is refused show "cannot read" and disable the editor (or let `system.configure` read).

### FE3-05 (medium) - the account edit form shows another account's values

`screens/water/page-accounts.ts:196-218` (`openForm`): the form is reset only for "new" (line 199). For an edit, `this.form` keeps the
last form until three list reads and the account read return; if the account read fails (`.catch(() => null)`, line 209) it stays for
good, with no error. Save (255-273) is not blocked meanwhile (not re-read: the enabled state of the button), and with an id but
`this.acc` null it falls into `createAccount` (265-271, PLAUSIBLE).
Scenario: edit account A and close; open B -> Edit on a slow link: the sheet shows A's name, customer, formula and tariff; Save sends
A's values with B's revision - B's billing account is overwritten.
Fix: blank the form (or a loading state) at the start of `openForm(id)`, disable Save until loaded, never create when an id is present.

### FE3-06 (low) - preference saves: one ordering regressed

`shell/tabs-mode.ts:220-240` `saveOptimistic`: A (seq 1) and B (seq 2) in flight, `base` = the value before A. B is refused first:
`n === s.seq` -> `apply(s.base)` = the value before A. A then succeeds: `s.base = next`, nothing is applied. Screen and local cache: the
value before A; server: A. The pre-fix code was right in this ordering (B's failure restored B's `before` = A). Realistic when B is
refused quickly (429 / 422 / a dropped request) while A is slow; heals on the next load.
Confirming test (runner, not committed): `saveOwnSettingsNav('dropdown')` held, `saveOwnSettingsNav('tabs')` answered 422, then A answered
200 -> expected `ownSettingsNav() === 'dropdown'`, received `null`.
Fix: on a failure of the latest save while earlier saves are pending, do not apply `base` yet; when the last pending save settles, apply
the last accepted value (or on an earlier save's success after a later failure, `apply(next)`). Add this ordering to the spec.

### FE3-07 (low) - the clear `scene_members_unknown` sentence is dropped in two of the four entry points

The server answers 403 `forbidden` with `details.reason = scene_members_unknown` and a clear sentence (train fix `1b29221ef`).
`api/automations.ts:439-450` `automationErrorText` maps code `forbidden` to the fixed label of line 384 ("אין הרשאה לפעולה זו בהיקף
המבוקש.") - a label without placeholders always wins over `user_message`. `screens/scenes-panel.ts:294` and
`screens/area-quick-sheet.ts:600` use `mapAutomationError(err).message`; the home screen (`describeError`) and the launcher
(`body.user_message`) show the server's sentence.
Confirming test (runner, not committed): `mapAutomationError(403 forbidden, reason scene_members_unknown).message` - expected the server
sentence, received the generic one.
Fix: in `automationErrorText`, for `forbidden` with a `details.reason`, return `user_message`.

### FE3-08 (low) - smaller gaps in the run-confirm callers

- `screens/home-widgets-bv1.ts:574-580`: the launcher's amber "לא ידוע אם הופעל · בדקו במקום" is removed after 4 s (and the button shows
  the "done" check for "sent"). A wall tablet nobody is looking at for 4 s loses the only trace of an unknown lock / alarm scene. Keep an
  unknown note until the next press.
- `api/physical-outcome.ts:22`: anything that is not an `ApiError` is `unknown`. `ApiUnreachable('signin_unreachable')`
  (`api/client.ts:228`) is thrown after a 401 with no second attempt - the command was certainly not run - and reads "unknown, check on
  site". Conservative, but wrong; map that reason to `refused`.
- `home/sw-home.ts:921-923`: the question after a 409 is put into `this.ovl` whenever the answer arrives - it replaces an overlay the
  person opened meanwhile (a door confirmation, the alarm code pad). Escape (`:473`) and a route change (`:499`) clear `ovl` without
  calling `no`, so the promise never settles (nothing is sent; harmless leak). The scene tile has no busy guard: a double tap sends two
  requests with two ids; the server's per-scene gap refuses the second (429 "not run" toast after "sent").

### FE3-09 (low, outside area: 7 MAPS-HOME) - room "all off" counts unknown as failed

`screens/explore-floor-map.ts:3063-3067`: the catch returns `false` for every thrown error, including the server's 504
`action_outcome_unknown` and a dropped connection; the room card then reports "N of M did not go off". `map-room-bulk.ts:2-6` states
that unknown is not counted, and does so only for a returned record. Fix: `physicalOutcome(err) === 'unknown'` -> not counted, amber.

### FE3-10 (low) - "+Infinity%" in the account history

`screens/water/page-accounts.ts:412`: `prev ? ... / Number(prev)`; `m3` is a decimal string, `"0.000"` is truthy. A vacant unit followed
by any use shows "+Infinity%", two zero periods "NaN%". Fix: `Number(prev) > 0`.

### FE3-11 (low, PLAUSIBLE pattern) - loads without a generation check

`page-accounts.ts:161-193` (`loadAccount`, `loadHistory`, `loadBills`), `page-bills.ts:102-120` (`loadBill`, `loadEvents`; events not
cleared), `page-customers.ts:102-112` (`loadCard`; line 88 writes a late "next number" into an existing customer's form),
`page-meters.ts:205-213` (`searchCands`), `components/camera-discovery-dialog.ts:894-906` (`preview`: the old stream's image under the
new stream), `:817-835` (a late identify error of a cancelled scan clears the new job), `:724-731` (closing during `startScan` arms the
poll on a closed dialog). `page-usage.ts:160-171` already has the sequence check to copy.

### FE3-12 (low, PLAUSIBLE) - water dates and "today" not in the installation zone

`electricity/format.ts:18-22` `fmtDate` parses `YYYY-MM-DD` as UTC midnight and prints local (one day early west of UTC; no effect in
Israel). `page-accounts.ts:76-77` and `page-settings.ts:123` take "today" from `toISOString()` (UTC): between 00:00 and 02:00 / 03:00
Israel time on the 1st, the default first period start is the previous month's 1st. `page-bills.ts:24-27,173` ("late") and
`page-usage.ts:32-51,224-230` (night window) use the browser clock; `water/billing-format.ts:79` a fixed `Asia/Jerusalem`. The backend
has `time.zone` (`routers/water_billing.py:140-147`). Fix: send the zone with the water status, as FE2-06 did for presence.

### FE3-13 (low) - un-hiding the WisKey area needs a reload

`shell/sw-app.ts:2011` adds every WisKey tab to `HIDDEN_HREFS` when `ui.hide_wiskey` is true, once per session start;
`shell/nav.ts:255-262` `applyWiskeyHidden` (called after a settings save) only flips `WISKEY_HIDDEN`. `permittedTabs` (`nav.ts:1686`)
still drops the tabs. Fix: delete the WisKey hrefs from `HIDDEN_HREFS` when the flag goes off (or never add them - the flag covers it).

### FE3-14 (low) - dropdown typeahead ignores the search filter

`components/sw-dropdown.ts:1685-1702` scans `this.items`, not the shown indices. With a query typed and the focus on the list (sheet or
`multiple` mode), a letter moves the cursor to a filtered-out option; Enter / Space chooses it, and `aria-activedescendant` points at an
element that is not rendered. Fix: restrict the loop to `shownIdx()`.

### FE3-15 (low, tests) - guards that can miss the bug

- `tests/unit-controlled-toggles-2540.spec.ts` FE2-17 discovery: `SAVES_AT_ONCE` matches only an inline `save*( / put*( / post*( /
  patch*( / apply*(` inside `@change`; a named method (`this.toggle(e)`, `this.onSvc(e, r)`, `set(...)`) is invisible (32 such switches
  today), while 16 of the 23 listed "exceptions" are draft editors matched by the word `patch`. `controlled` counts only as the first
  attribute. The ratchet never tightens when a count goes down.
- `tests/unit-fix-fe2-2570.spec.ts` FE2-14: a family counts as imported when the text `generated/wire-x` appears anywhere, a comment
  included. FE2-16: only "B saved, A refused later" is tested (FE3-06 is the other ordering).
- `wire-building-presence` was regenerated with `time_zone` in this row, yet stays on the not-imported list: the hand-written
  `BuildingSnapshot.time_zone` was typed by hand.

### FE3-16 (low, PLAUSIBLE group - delegated read, not re-read)

- `components/camera-discovery-dialog.ts:1071`: Enter in the password field starts a second identify while one is busy (the server does
  not double-send: per-device lock and refused-pair set; rows flip to busy, rate budget spent).
- `screens/camera-discovery-logic.ts:135`: `retryAllowed` compares the untrimmed user; with a trailing space "try" is offered for a pair
  the camera already refused (the server answers `wrong_password` without contacting the camera).
- `screens/devices-building.ts:1069-1077`: the home presence card keeps its last snapshot without limit (the chip got `keptSnapshot` in
  FE2-12; the card did not).
- `screens/water/page-accounts.ts:154,362-363`: statuses fetched for the first 60 accounts, tiles sum all rows.
- `screens/water/page-bills.ts:28`: the CSV formula guard turns a negative number into text.
- `components/sw-sheet.ts:444-484`: swipe-to-close is armed on the whole sheet, and `pointercancel` is routed to the close path.
- `shell/nav.ts:1595-1615`: a native WisKey stations / overview tab asks `access.read` at installation scope, the route accepts any scope
  (`routers/access_control_reads.py:113-114`) - a scoped operator never gets the tab.
- `shell/nav.ts:112`, `screens/wiskey-embed.ts:700-897`: the WisKey embed catalogue (tab labels) is module state that is not reset when
  the session user changes without a reload.
- Latent: `sw-tabs controlled` is not honoured in its dropdown form (`sw-dropdown.ts:1547`, `sw-tabs.ts:716-718`); no current caller.

## 3. The 2.57 rows of this area

| Row / item | Verdict |
|---|---|
| FIX-FE-2570 FE-02 home administration switches controlled | fix verified (7 `controlled`; handlers read `detail.checked`) |
| FIX-FE-2570 FE-05 safe decode in 5 screens + calendars `calSub` | fix verified |
| FIX-FE-2570 FE2-17 toggle guard discovery + 23 exceptions | fix verified; all 23 exceptions safe; guard weak (FE3-15) |
| FIX-FE2-2570 FE2-01 run-confirm (scenes panel, launcher, quick sheet) | fix verified - no auto-retry, no double send (section 1) |
| FIX-FE2-2570 VD2-05 honest outcomes at four entry points | incomplete: drawer and editor "run now" (FE3-02); wording gap (FE3-07); launcher note life (FE3-08) |
| FIX-FE2-2570 sensitive scene save confirmation | fix verified (409 before `begin_op`; one re-send with `confirm: true`) |
| FIX-FE2-2570 FE2-02 / FE2-05 wall photos folder binding, stale list, delete question | fix verified |
| FIX-FE2-2570 FE2-03 step-up queue: route change, late approval "press again" | fix verified in the client; the door screens read "press again" as unknown (FE3-01) |
| FIX-FE2-2570 FE2-04 "sent" wording | incomplete: automation branch of the drawer, the editor (FE3-02) |
| FIX-FE2-2570 FE2-06 presence time zone | fix verified |
| FIX-FE2-2570 FE2-07 / FE2-08 messaging pacing and policy | fix verified |
| FIX-FE2-2570 FE2-09 scenario editor stale answers, delete guard | fix verified |
| FIX-FE2-2570 FE2-10 cast countdown on `serverNow()` | fix verified |
| FIX-FE2-2570 FE2-11 floor bake finished as failed | fix verified |
| FIX-FE2-2570 FE2-12 presence chip ageing | fix verified for the chip; the home presence card not covered (FE3-16) |
| FIX-FE2-2570 FE2-13 / FE2-14 `bridge.integration_version`, unused wire families guard | fix verified; guard weak (FE3-15) |
| FIX-FE2-2570 FE2-16 preference save ordering | regression in one ordering (FE3-06) |
| RELEASE-2570-TRAIN `1b02dded3` home scene buttons on run-confirm | fix verified (asked scene -> one request with `confirm: true`; 409 -> the same question -> one more); small gaps FE3-08 |
| RELEASE-2570-TRAIN `1b29221ef` sentence for `scene_members_unknown` | incomplete on the client (FE3-07) |

## 4. Tests run (real results)

Runner, slot B, `~/work/p2571r_fe` = detached worktree of `39135709a`, frontend deps linked from the runner checkout (same lock file).

| What | Command | Result |
|---|---|---|
| Confirming tests for FE3-01, FE3-06, FE3-07 (written to assert the CORRECT behaviour; not committed, removed from the runner) | `npx playwright test -c playwright.unit.config.ts tests/unit-p2571r-fe-confirm.spec.ts --workers=1` | 3 failed of 3, each with the predicted value (`unknown`; `null` instead of `dropdown`; the generic sentence) - the three findings are confirmed |
| App typecheck | `npx tsc --noEmit -p tsconfig.json` | BLOCKED / NOT_RUN: queued in slot B for about 95 minutes behind 20-30 other slot-B jobs and never started; the queued job was withdrawn |
| Tests + scripts typecheck | `npm run -s typecheck` | BLOCKED / NOT_RUN (same job) |
| Node unit lane (all `unit-*` specs) | `npx playwright test -c playwright.unit.config.ts --workers=2 --reporter=line` | BLOCKED / NOT_RUN (same job). The row notes report this lane green at the row heads (FIX-FE2-2570 round C: 5566 passed, 22 skipped, 0 failed); it was not re-run at `39135709a` by this review |

NOT_RUN: `tsc`, `npm run typecheck` and the node unit lane (blocked, above); the page-unit lane (`SW_UNIT_PAGES=1`, including `unit-fix-fe2-2570-ui.spec.ts`), the evidence / layout / pixel suites, a
production build, lint, backend tests, any browser run of a finding. FE3-02, 03, 05, 08-10, 13, 14 are confirmed by reading only.

## 5. Checked and fine

- `api/run-confirm.ts` against `services/automation_ops.py` `apply_scene` / `run_script` / `_door_plan` / `begin_op` / `replay` /
  `bridge_call`: order is feature -> replay -> rate -> door plan (409 without confirm, then step-up) -> grants -> 409 -> step-up -> gap ->
  `begin_op` -> bridge. Every refusal the helper can meet happens before an op row exists. `config_timeout` and a link dropped after the
  request left settle the op `unknown`, keep the run gap, and are never re-sent by any caller.
- `api/client.ts` step-up replay with run-confirm: a scene body has no `expires_at`, so the confirmed request is re-sent as it is
  (`freshEnvelope` -> `undefined`); a late confirmation answers the client's own 409 "press again", which the five entry points read as
  a refusal with its sentence.
- `api/launcher.ts`: every failure before the run request is `outcome: not_sent`; the default `ask` answers "no" (nothing sensitive runs
  without a question); busy guard per item in `home-widgets-bv1.ts`.
- `shell/step-up.ts` queue: a queued refusal is dropped when the address changed; same-action sharing unchanged.
- `screens/wall-photo-sets.ts`, `screens/scenarios-panel.ts`, `screens/messaging-pacing-card.ts` (`live()` on a `select` whose options
  render after it: the `?selected` option covers the first render), `screens/messaging-policy-card.ts`, `screens/floor-stills.ts`,
  `components/cast-store.ts`, `api/building-presence-logic.ts`.
- Delegated read, clean: `sw-dropdown` change / inert / focus / `max`; `sw-sheet` close paths (exactly one `close`); `sw-tabs` bar form
  (`controlled`, roving tabindex, RTL); `rebuildWiskeyTabs`; door release / call / alarm / `runAction` answers against the routers (no
  field the client acts on is missing); camera discovery credentials (password only in component state and the identify body, cleared
  on close); `tree-unassigned`, `wall-arrangement / count / grid / phone-bar`, `media-cast-label`, `media-integration-names`,
  `media-admin-list-logic`, `building-presence-widget`, `bubble-sliders`, `infra-water`, water meters / usage; water money and units
  (decimal strings from the server, litres / 1000, no client VAT maths); no `unsafeHTML` / `innerHTML` in these files.

## 6. Still not covered

- `water/meter-card.ts` (manual readings, replace, retire); the backend internals behind FE3-04 (`wa.save`).
- `TAB_SECTIONS` / `TAB_PERMISSIONS` outside the WisKey rows were not compared with each area's routers; `modal-stack.ts`,
  `sw-drawer.deepFocusables`, `dd-style.ts`, `fit-text.ts`; the dropdown's CSS.
- The 46 unimported generated families field by field (only the physical-command answers were compared); `routers/alarm.py` zone bypass;
  the interim intercom transport's failure codes.
- `bubble-demo.ts`, `styleguide-screen.ts`, the `kiosk-wall.ts` styles; `scripts/i18n_missing_keys.mjs` on its own; the he / en-only
  `msg/*` tables.
- The 26 named-method switches not sampled in section 1 (FE3-15).
- No browser run; the page-unit lane and the evidence / pixel suites.
