# DEEP-REVIEW-2572 - FRONTEND-CORE, fourth pass (id prefix `FE4`)

Reviewed head: `57e454601` (origin/release/2570-train; read-only worktree, branch `review/DEEP4-2572-FRONTEND-CORE` carries only this
file). Two jobs: (A) the third-review fix row of this area, `pilot/FIX-FE3-2571` (merge `0e0837193`, read end to end:
`git diff 0e0837193^1 0e0837193`), and the train fix on the home scene buttons (`1b02dded3`, `home/home-actions.ts`,
`home/home-scene-run.ts`, `api/run-confirm.ts`); (B) the "still not covered" list of `DEEP-REVIEW-2571-FRONTEND-CORE.md`. Findings of
the first three passes (FE-01..06, FE2-01..17, FE3-01..16) are not re-reported.

No sub-agents were used; everything below was read by the reviewer. Nothing was run on the PC except git, grep and two small text
scripts (Python, regular expressions over the sources - section 4).

## 1. Summary

| Id | Severity | Status | Title | File:line (57e454601) |
|---|---|---|---|---|
| FE4-01 | medium | CONFIRMED (test) | A run the server certainly did not send (503 `ha_unavailable`, `bridge_not_paired`, `bridge_too_old`) reads as amber "not known whether it ran - check on site", and the server's sentence is dropped. FIX-FE3-2571 (FE3-02) brought this to the automation drawer and the editor, which showed the right red sentence before; FE3-08 made the launcher's copy of it stay on screen | `frontend/src/api/physical-outcome.ts:21-29`; `screens/run-note.ts:23-25`; `screens/automation-drawer.ts:501-507`; `screens/automation-editor-base.ts:1127-1134`; `screens/home-widgets-bv1.ts:576-586`; server `services/automation_ops.py:51-56,295-305,322-336` |
| FE4-02 | low | CONFIRMED by reading | A water alert snoozed for a day or more shows only a clock time ("snoozed until 14:10") in the state chip and in the meter card; the meter card also shows "since 03:12" for an alert opened days ago | `frontend/src/water/ui.ts:74`; `water/meter-card.ts:213`; `electricity/format.ts:27-31`; `api/water.ts:51` |
| FE4-03 | low | CONFIRMED by reading | FE3-12 was fixed for three places only: the water meter card (manual reading time, chart hours, night shading), the night-flow figure and every `fmtTime` / `fmtDateTime` of the water screens still use the browser's zone | `water/meter-card.ts:25,26-33,107-123,195`; `api/water.ts:125-138`; `electricity/format.ts:27-35`; `screens/water/page-usage.ts` (declared NOT done by the row) |
| FE4-04 | low | CONFIRMED by reading | Water meter card: the alerts and manual-readings loads and `refresh()` carry no generation check (the card's own `load()` does); undoing a manual reading does not re-read the meter, so "current reading" stays stale; the replace dialog refuses a decimal comma that the reading dialog accepts | `water/meter-card.ts:87-101,225,185-186,193`; `electricity/meter-card-base.ts:131-137` |
| FE4-05 | low | CONFIRMED by reading (shipped roles checked in `roles.json`) | Tab offered at a scope or by a permission the screen's routes do not accept: "הכרזות" (any scope on the client, installation scope on every route); the RFQ tab (offered by `tickets.external` / `tickets.costs`, every read needs `tickets.view` and the refusal is audited); the generator tab and the transit settings (any scope vs installation) | `frontend/src/shell/nav.ts:1498,1500,1518,1538,1607`; server `routers/announcements.py:99-190`, `routers/tickets_rfq.py:76-85,93,102`, `routers/generator.py:48-63`, `routers/transit.py:37-40` |
| FE4-06 | low (tests) | CONFIRMED by reading | The FE3-02 fix of the drawer and the editor is guarded by source-text matches only (no test presses "run" and answers a 504 / 503); 217 of the 5401 unit tests (138 files) assert nothing but the text of a source file | `frontend/tests/unit-fix-fe3-2571.spec.ts` ("FE3-02: the drawer and the editor read every ...") |
| FE4-07 | low | PLAUSIBLE (group) | Small items: the optimistic-save state of `tabs-mode` is not reset when the session user changes while a save is in flight; `deepFocusables` does not know `summary` / `[contenteditable]`; the confirmed re-send of the drawer and the editor uses a new request id (the shared helper keeps the id); a lost answer of an alarm arm / disarm / bypass shows the generic connection sentence | `shell/tabs-mode.ts:220-254`; `components/sw-drawer.ts:8`; `screens/automation-drawer.ts:493-494`, `api/automations.ts:604-607`; `screens/security-alarm.ts:1168-1200` |
| FE4-08 | low | CONFIRMED by reading | A viewer without `water.manage` is shown the built-in night window (01:00-05:00) as the installation's: the meter card's "leak rules" line, the night shading and the "night flow" figure - the same "invented default shown as stored" that FE3-03 / FE3-04 removed for the snooze settings | `frontend/src/api/water.ts:49-50,101-114`; `screens/water/page-meters.ts:110-121`; `screens/water/page-usage.ts:176`; `water/meter-card.ts:232,244,249` |

Counts: critical 0, high 0, medium 1, low 7 (1 PLAUSIBLE).

## 2. Findings

### FE4-01 (medium) - "not known whether it ran" for a run the server knows it never sent

The server is exact since FIX-AUTOMATION-2570 (VD2-03), `services/automation_ops.py:295-305`: every answer after which a scene,
a script or an automation MAY have run is converted to 504 `config_timeout` with `details.outcome = "unknown"`
(`run_outcome_unknown`, line 334); what stays a plain 503 is by construction "nothing left the add-on":

- 503 `bridge_not_paired` (lines 54-55; the bridge is missing or not paired),
- 503 `bridge_too_old` (line 56),
- 503 `ha_unavailable` (line 52; and line 301: only when the transport error is one of `NOT_SENT_TRANSPORT_ERRORS` or carries no
  error name).

None of them carries `details.outcome`. The client reads them through `api/physical-outcome.ts:21-29`: not a 4xx, code not in
`REFUSED_5XX` (`source_forbidden` only) -> `unknown`. `screens/run-note.ts:23-25` then returns the amber "לא ידוע אם האוטומציה
הופעלה · בדקו במקום" and never reaches `mapAutomationError(err).message`.

Before FIX-FE3-2571 the automation drawer (`this.failed(err)`) and the editor (`this.note = f.message`) showed these three as a red
failure with the right sentence ("תשתית המערכת אינה זמינה כרגע." / the server's "פעולות אלו דורשות את גשר SMPLWISE מותקן
ומצומד."). After it (`automation-drawer.ts:501-507`, `automation-editor-base.ts:1127-1134`) they show the amber unknown note. The
same reading was already in the scenes panel, the scripts panel, the launcher, the area quick sheet and the home scene buttons since
FIX-FE2-2570 (the third pass accepted "a 5xx is unknown" as conservative; the server side had not been compared). FE3-08 now keeps the
launcher's unknown note on screen until the next press (`home-widgets-bv1.ts:576-586`).

Scenario 1: the lab restarts Home Assistant (a minute or two, weekly). An operator presses a scene on the wall tablet: "לא ידוע אם
הופעל · בדקו במקום" stays on the tablet until somebody presses again; somebody walks to check a lock that was never commanded.
Scenario 2: a new installation whose bridge is not paired yet: every "run now", every scene and every script button of the product
says "not known whether it ran" and nothing tells the installer that the bridge is not paired (the one sentence that says it is
discarded). The physical-safety direction is not at risk (nothing claims "did not run" falsely); the honesty rule ("unknown" only
when it is unknown) and the diagnosis are.

Fix (either): the server adds `details.outcome = "not_sent"` to the three 503 answers of `bridge_call` (one place, every client
reading becomes right, the same shape the door path uses - `routers/access_control_door.py:171`); or `runNote` /
`physicalOutcome` treat 503 `ha_unavailable` / `bridge_not_paired` / `bridge_too_old` as a refusal for the run routes. Add a
behavioural test per entry point.

### FE4-02 (low) - a multi-day snooze shows a clock time only

`water/ui.ts:74` (`eventChip`, the state column and the phone list of the alerts page) and `water/meter-card.ts:213` print
`fmtTime(e.snoozed_until)` - `HH:MM` (`electricity/format.ts:27-31`). The configured durations go up to a day by default and seven
days at most (`api/water.ts:51`; the limits allow 30 days). A leak alert snoozed for three days reads "מנודנדת עד 14:10", i.e. as
if it came back this afternoon. The meter card prints the alert's start the same way ("מאז 03:12" for an alert opened last week).
The alerts table has an "until" column with the date (`page-alerts.ts:148`, `dm`), the toast is right since FE3-03
(`snoozeEnd`: "מחר HH:MM" / "N ימים, HH:MM").
Fix: use the toast's `snoozeEnd(now, end, waterZone())` wording (or `dm`) in the chip and in the card; `dm` for `opened_at`.

### FE4-03 (low) - FE3-12 is done for "today" and the date-only values, not for the times

FIX-FE3-2571 gave the water screens the installation zone (`water/access.ts` `waterZone` / `waterToday`) and used it for the
account form, the tariff form, the bills page and the snooze end times. Left in the browser's zone:

- `water/meter-card.ts:25` `localInput(new Date())` and `:195` `new Date(this.f1).toISOString()`: a manual meter reading typed on a
  browser in another zone is recorded at a different instant than the one the form shows to a local colleague (it feeds billing
  allocation, `effect: allocation`);
- `water/meter-card.ts:26-33,107-112`: the 24-hour chart labels and the night shading compare the browser's hours with the
  installation's night window;
- `api/water.ts:125-138` `lastNightWindow`: the "night flow" figure of the meters and usage pages is the lowest hour of the BROWSER's
  night, while the server's leak rule uses the installation's;
- `electricity/format.ts:27-35` `fmtTime` / `fmtDateTime` (every clock time of the water and electricity screens);
- `screens/water/page-usage.ts` range bounds (declared NOT done in the change note).

No effect while every browser is in Israel. Fix: one formatter that takes `waterZone()` (the access module already validates it).

### FE4-04 (low) - the water meter card (first read of this file)

`water/meter-card.ts` was on the not-covered list of two passes. Read end to end with `electricity/meter-card-base.ts`:

- `loadAlerts` (87-93), `loadReadings` (95-101) and the base `refresh()` (`meter-card-base.ts:131-137`) write their answer without
  the generation check `load()` has. The card is reused when `meterId` changes (`willUpdate`): a late alerts answer of meter A is
  drawn under meter B with live "אישור" / "נדנוד" keys that then act on A's event. Narrow (the drawer is modal; it needs a route
  change while a read is on its way). Same pattern as FE3-11, which the fix row left open apart from the account form.
- `:225` undo of a manual reading re-reads the readings list only; `save()` of a new reading (`:195-199`) also re-reads the meter.
  After an undo "קריאה נוכחית" keeps the undone value until the card is reopened.
- `:185-186` the replace dialog parses with `Number()`: "123,4" is refused ("replaceBad") while the reading dialog (`:193`) accepts
  the comma.
- Checked and fine: rename / pause / replace / retire send the revision of the detail on screen and a `revision_conflict` re-reads
  it; every write is behind `busy`; the invalid date of the reading form throws inside `act` and is shown, not lost; retire closes
  the card; the snooze key and toast follow FE3-03; `fin * 1000` litres as a float is accepted by the server
  (`routers/water.py:336-337,351`, rounded to mL).

### FE4-05 (low) - tabs offered where every route refuses

`TAB_PERMISSIONS` against the routers, outside the WisKey rows (sampled, not exhaustive):

- `nav.ts:1500` `ANNOUNCE_HREF: ['media.announce']` is not in `INSTALLATION_ONLY_HREFS` (`:1607`), so a holder at floor or building
  scope gets the tab; every route of `routers/announcements.py` (99-190) asks installation scope. The comment on the line says
  "installation scope on the server".
- `nav.ts:1538` the RFQ tab is offered by `tickets.external` or `tickets.costs`; `routers/tickets_rfq.py:76-85` refuses every read
  without `tickets.view` and writes a `denied` audit row per read (only the badge poll is un-audited since FIX-TK3-2571). A custom
  role with `tickets.costs` and without `tickets.view` gets a tab that answers 403 and fills the security log. The badge gate of
  FIX-FE3-2571 uses the right permission (`tickets.view`).
- `nav.ts:1518` generator (`generator.view`, any scope; `routers/generator.py:48-63` installation) - softened by the visibility
  read; `nav.ts:1498` transit settings (`system.configure` / `notices.boards`, any scope; `routers/transit.py:37-40` installation).

Navigation only (the server decides). Shipped roles that meet it (`smplwise_vms/backend/smplwise/roles.json`): `tickets_costs` holds
`tickets.costs` and `tickets_external` holds `tickets.external`, neither holds `tickets.view`; `site_admin` and `announcer` hold
`media.announce` and `operator` holds `generator.view`, and each can be bound to a site, a building or a floor.
Fix: add the four hrefs to `INSTALLATION_ONLY_HREFS`; offer the RFQ tab only with `tickets.view`.

### FE4-06 (low, tests) - what the unit suites really assert

A text scan of `frontend/tests/unit-*.spec.ts` (660 files, 5401 `test(` blocks; section 4):

- 217 tests in 138 files assert only `toMatch` / `toContain` on the text of a source file. Most sit next to a behavioural test of the
  same rule; some are the only guard of a behaviour: the FE3-02 drawer / editor wiring (this row), `unit-physical-confirm-2540`
  ("source: the banner reads the outcome through doorFailure ..."), `unit-honest-states-2540` (3), `unit-medium-rest-2540` (4).
  A refactor that keeps the words and breaks the flow passes them; FE4-01 is exactly a case the FE3-02 text test cannot see.
- 37 tests have no `expect` of their own: 14 `unit-cx-*` record comparisons and the golden-value specs (the assertion is in a
  helper - fine), 5 screenshot-only "shots" tests, and a handful that only drive a page.
- 40 tests carry a `test.skip` / `test.fixme` (most are "skip unless SW_SHOTS_DIR / a page lane").
- No tautologies (`expect(true)`), 6 tests whose every assertion is `toBeTruthy` / `toBeDefined` (string-table presence checks).
- The new `unit-fix-fe3-2571.spec.ts` is behavioural for FE3-01, 03, 06, 07, 10, 12, 13, 16 (real modules, a stubbed fetch, both
  orderings of FE3-06) - good; `unit-fix-fe3-2571-ui.spec.ts` was not run by this review.

Fix: one component test that presses "run now" in the drawer and in the editor with a 504 `config_timeout`, a 503 and a 429.

### FE4-07 (low, PLAUSIBLE group)

- `shell/tabs-mode.ts:220-254`: the `optimistic` map is module state keyed by setting, not by user. A user change without a reload
  while a save is still in flight leaves `pending > 0`, so the next user's first save of that key does not take its own `base`; if
  that save is refused the screen goes back to the previous user's value (the server is untouched; heals on the next load).
- `components/sw-drawer.ts:8` `FOCUSABLE` has no `summary`, `[contenteditable]`, `audio[controls]` / `video[controls]`: such a control
  inside a modal layer is skipped by the Tab wrap of `modal-stack.ts` `trapTab`.
- `screens/automation-drawer.ts:493-494` / `automation-editor-base.ts:1120-1124`: the confirmed re-send after a 409
  `confirmation_required` goes out with a new `client_request_id` (`api/automations.ts:604-607` `rid(undefined)`), while
  `api/run-confirm.ts` keeps one id for both sends. Harmless today (the 409 is raised before an op row exists); the two "run now"
  entry points should use `runConfirmed` like the other five.
- `screens/security-alarm.ts:1168-1200` and `home/home-alarm.ts:35-39`: an arm / disarm / zone-bypass request whose answer is lost (a
  dropped connection, a proxy 5xx) shows the generic connection sentence of `describeError` and the dialog closes; the
  "unknown - check the panel" wording of `physicalOutcome` is not used here. The panel's own state (push and the 15 s poll)
  shows what happened, so the gap is the sentence only. Outside this area (alarm screens); noted because the zone-bypass answers
  were on the not-covered list.

### FE4-08 (low) - the leak window a non-manager sees is the built-in one

`api/water.ts:101-114` `readableAlerts()` answers null without `water.manage` (and on any failed read);
`screens/water/page-meters.ts:110-121` and `page-usage.ts:176` then keep `DEFAULT_RULES` (`api/water.ts:49-50`, 01:00-05:00) and
hand it to the card and to `nightFlows`. For an operator with `water.view` / `water.ack` only:
- the card says "ברירת המחדל של המערכת · לילה 01:00-05:00" (`meter-card.ts:232,244`) and "חלון הלילה 01:00-05:00 מודגש" (`:249`),
- the 24-hour chart shades 01:00-05:00 and paints those bars red while a leak alert is open,
- "ספיקת לילה" is the lowest hour of 01:00-05:00,
whatever window the administrator stored (the server's rule runs on the stored one, `services/water_runtime.py:131`).
Scenario: the window was set to 22:00-02:00 for a building that irrigates at 03:00. The operator's card shows a night flow of
400 l/h in red under "night 01:00-05:00" with no alert, or an alert with a night flow of 0. Nothing can be written from here; the
wrong fact is on screen only.
Fix: send `night_from` / `night_to` with `GET infra/water/status` (as `time_zone` now is - they are not sensitive), or do not name
or shade a window the viewer could not read.

## 3. The fix rows

| Row / item | Verdict |
|---|---|
| FIX-FE3-2571 FE3-01 door release stopped by step-up | fix verified (`step_up_required` is raised by `step_up.guard_action` before the relay is reserved - `routers/access_control_door.py:88`; no other step-up code reaches the door path) |
| FE3-02 "run now" in the drawer and the editor | the 202 wording and the 504 reading are fixed; a new wrong reading for the 503 "not sent" answers (FE4-01); text-only test (FE4-06) |
| FE3-03 snooze key and toast | fix verified (the plain key sends no `minutes`; the toast uses the returned `snoozed_until`; the server returns the event) ; the chip / card still print a bare time (FE4-02) |
| FE3-04 unreadable water settings | fix verified (no editor, `saveSnooze` refuses without a read). Note: `readableAlerts` answers null for ANY failed read, so a manager also sees "cannot be read" for a minute after a network error - honest, acceptable |
| FE3-05 account form | fix verified (blank start, `formOf` id + revision, `formSeq`, Save off while loading, no create with an id) |
| FE3-06 preference save ordering | fix verified - all five orderings of two and three saves traced by hand end on what the server holds; cross-user residue FE4-07 |
| FE3-07 `scene_members_unknown` sentence | fix verified |
| FE3-08 launcher note | fix verified for the note's life (the live getter is right); other parts declared not done (sign-in unreachable read as unknown; the home 409 question over an open overlay - row FIX-MH3-2571, not merged at this head) |
| FE3-10 history change | fix verified |
| FE3-12 installation zone | incomplete (declared for `page-usage.ts`; not declared for the meter card, the night-flow window and the time formatters - FE4-03) |
| FE3-13 un-hiding WisKey | fix verified (no other writer puts a `#/wiskey/` href into `HIDDEN_HREFS`) |
| FE3-14 dropdown typeahead | fix verified |
| FE3-15 test guards | fix verified (real imports only; `controlled` anywhere; named save methods found); the NVR writes switch among the 9 new ones re-read: it puts itself back |
| FE3-16 presence card | fix verified; the rest of the FE3-16 group and FE3-11 (water loads without a generation check) are declared not done and still open |
| RFQ badge gate (lead item) | fix verified (`tickets.view` at any scope is what `_need_view` checks; both shell call sites run after the session is known; a 403 still stops the poll) |
| RELEASE-2570-TRAIN `1b02dded3` home scene buttons | re-read, unchanged since the third pass: no auto-retry, one re-send with `confirm: true` and the same id; shares FE4-01's reading of a 503 |

Incomplete rows: FIX-FE3-2571 on FE3-02 (FE4-01), FE3-12 (FE4-03), and its declared leftovers FE3-08 (two parts), FE3-11, FE3-16 (rest).

## 4. Tests and scans (real results)

| What | How | Result |
|---|---|---|
| Confirming test for FE4-01 (`physicalOutcome` / `runNote` on 503 `ha_unavailable` and `bridge_not_paired`, written to assert the CORRECT behaviour; not committed) | runner, slot B, job `p2571q_fe_confirm.sh` (`npx playwright test -c playwright.unit.config.ts tests/unit-p2571q-fe-confirm.spec.ts --workers=1`) | 1 failed of 1, all four assertions with the predicted values: `physicalOutcome(503 ha_unavailable)` is `unknown` (expected `refused`); `runNote` tone `warn` for both (expected `error`); the text is "לא ידוע אם הסקריפט הופעל · בדקו במקום" instead of the server's "פעולות אלו דורשות את גשר SMPLWISE מותקן ומצומד." - FE4-01 is confirmed. The job waited 33 minutes in slot B; the runner worktree and files were removed |
| Hand types against the 45 not-imported generated families | PC, Python text script: every interface of `frontend/src` (2582) paired by field names with the interfaces of the 45 families (766); 404 pairs at >= 0.6 similarity; fields the client declares and the model lacks, and fields the model marks `null` / optional and the client does not | no drift found: every "client-only" field of a same-module pair is sent by the server (`lock_count`, `expiring_soon`, `confirmed_by`, `request_only`, `default_configured`, `catalogue_name`, `link_id` checked in the services); the nullable ones (`IntercomEvent.timestamp`, `MaintenanceView.sync_gate`, `SyncRequestView.gate / match`, `ActiveCalls.sound_reason`, `ManagedJob.*`, `ItemDetail.draft`) are read null-safely at their use sites. Limits: top-level fields only, pairing by name similarity, enum value sets and nested shapes not compared |
| Unit suites' assertion strength | PC, Python text script over 660 `unit-*.spec.ts` | FE4-06 |
| `tsc`, lint, the node unit lane, the page-unit lane, evidence / pixel suites, a build, backend tests, any browser run | - | NOT_RUN (PC memory rule; the runner's slot B had about twenty jobs waiting) |

FE4-02 to FE4-08 are confirmed by reading only.

## 5. Checked and fine

- `api/intercom.ts` `actionOutcome` after FE3-01 against `services/step_up.py` `guard` / `_refuse` / `required_error`: the gate's
  only answers on the door path are 403 `step_up_required` (before anything is reserved) and, with an inline wrong code, 4xx
  `second_factor_*` (read as `unknown` - conservative, the door path never sends an inline code).
- `shell/tabs-mode.ts` `saveOptimistic`: A ok / B refused; B refused / A ok; A refused / B refused; B ok / A refused late; B refused,
  C started before A answers - each ends on the newest accepted value.
- `screens/water/page-accounts.ts` `openForm` / `save` / `renderForm` with `willUpdate`: A -> B/edit, direct B/edit, a failed
  account read, a slow list read, save then reopen.
- `shell/nav.ts` `applyWiskeyHidden` and every writer of `HIDDEN_HREFS`; `tickets/rfq-questions-store.ts` start / stop / tick.
- `components/modal-stack.ts` (stack, `takesEscape`, `holdsTab`, `trapTab`, `restoreFocus`), `components/fit-text.ts`,
  `sw-drawer.deepFocusables`: no defect beyond FE4-07's selector note.
- `routers/access_control_door.py` outcome marking (`not_sent` / `refused` / `unknown`, `retry_after_s`) against `actionOutcome`:
  consistent; no automatic re-send of a POST on a 503 anywhere in `api/client.ts`.

## 6. Still not covered

- Nested shapes and enum value sets of the 45 not-imported families (only top-level field names and nullability were compared).
- `TAB_SECTIONS` / `TAB_PERMISSIONS` beyond the rows named in FE4-05 (tickets handlers / accounts / board, multimedia, calendars,
  door windows, incidents).
- `routers/alarm.py` zone bypass: only the client's reading of a lost answer was looked at (FE4-07); the route's own answers and the
  interim intercom transport's failure codes (`_perform`) were not compared.
- `dd-style.ts`, the dropdown's CSS, `bubble-demo.ts`, `styleguide-screen.ts`, the `kiosk-wall.ts` styles,
  `scripts/i18n_missing_keys.mjs`, the he / en-only `msg/*` tables under an ar / ru interface.
- `unit-fix-fe3-2571-ui.spec.ts` (not run, read only in part); the behaviour of the 217 text-only tests' subjects.
- `screens/water/page-usage.ts`, `page-meters.ts`, `page-customers.ts` beyond what FE3-11 / FE3-12 already name.
- No browser run; the page-unit lane and the evidence / pixel suites.
