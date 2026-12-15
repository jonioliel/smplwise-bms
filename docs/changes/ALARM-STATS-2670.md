# ALARM-STATS-2670 - the operator's alarm procedure, stage 2: which detector needs a look, response times, and the queue of open alarms

Branch `pilot/ALARM-STATS-2670` from `origin/release/2641-all` (`b7f874d92`), `origin/main` (v2.64.1) merged in on 15.12; worktree
`C:\cloude\wt-alarmproc-2660`. Target: 2.67 (with SUPPORT-WINDOW and SHIFT-AUTO). No migration: 0240 is reserved for this row and stays
unused (0241 SUPPORT-WINDOW, 0242 SHIFT-AUTO, 0243 EVIDENCE-LINK; next free 0244). Source: idea 4 of the ideas page of 12.12, stage 2;
the owner saw the recommendation and did not object, which by his rule means yes. Stage 1 is `docs/changes/ALARM-PROCEDURE-2660.md`.

## State and next step

**15.12 evening, the review's fixes (section 2c): code done, checks in progress.** The code review of `6f63e85d3`
(`REVIEW_ALARM_STATS_2026-12-15`, "merge after fixes") is answered item by item in section 2c; last code commit `e09e6cf63`. Every
behaviour change has a test that failed first. Run so far (section 5): the row's backend file, 53 passed (PC); tsc 0 and the row's two
unit specs, 14 passed (PC). The neighbouring backend files, the static checks, the full unit lane and the layout specs on the three
projects run on the runner (results in section 5 when they land); the PC's drive is nearly full, so the PC runs no more backend files.

Next: the lead merges the row into the 2.67 train once section 5 is green (no migration; 0240 stays unused) and adds the registry lines of
section 6. Reported, not changed here (another row's file): `incidents.visible` (`services/incidents.py`) still takes the 500 newest open
incidents before the floor filter for the summary and the closed list (section 2c, M1). Not run here: a device, Home Assistant, the full
backend suite, the full browser suite, a release gate.

## 1. What it is for

The statistics answer one question first: **which detector should somebody look at**. Then: how long until somebody responded, how long
until it was closed, by place and over time. The queue answers: **what needs somebody now, and who is handling each**.

Everything stays off until the alarm procedure is switched on (`incident.enabled` and `incident.procedures.enabled`, both off by default).
With the procedure off the list of incidents answers exactly as before and the statistics answer 404 `feature_disabled`.

## 2. The server

### The detector is now kept (root cause of a gap)

Stage 1 named the triggering zone in the incident's title only. A zone that is not placed on a floor plan was therefore lost: the incident
pointed at the alarm panel, and no statistic could say which detector it was. Now every incident keeps its detector in its snapshot when it
opens (`facts_json.detector`: the alarm's zone, the event's camera or sensor; `services/incidents.py` `alarm_source`, `open_incident`).
Nothing else about opening an incident changes, and the title stays as it was. It is kept also while the procedure is off, so the numbers
do not start empty on the day it is switched on.

Older incidents are worked out from what they do have, in this order: the event's camera or sensor, the map marker, the camera snapshot,
and last the alarm panel itself. Such a row says it is the panel ("the zone was not kept"); it is not guessed.

### `GET /incident-stats?from=&to=&area=` (`services/incident_stats.py`, `routers/incident_stats.py`)

- **Period**: local days of the installation's zone, 30 days when not asked, at most 366 - the viewing report's own rule and texts.
- **Place**: `site:`, `building:` or `floor:`. A place that does not exist and a place that is not the reader's get the same answer.
- **Only what the reader may read**: incidents of the floors where they hold `events.read`, the list's rule.
- **Counts** (the same set for everything: totals, each detector, each floor, each day / week / month): incidents, still open, real, false
  alarm, test, technical fault, closed without a class, the share of false alarms. The share is out of the *rated* ones (real + false +
  technical): a test is not an alarm, and an incident closed without a class is counted as such, never guessed.
- **Until seen**: from the opening to the first recorded action of a person - the acknowledge (on the page or on the notification), taking
  or handing it over, a step, a note, the closing. Only incidents the system opened: whoever opened one by hand had seen it already. The
  ones nobody responded to yet are counted beside it, because a typical time cannot show them.
- **Until closed**: from the opening to the closing.
- Both are typical (median) times, each with the number of incidents it was measured on.
- **A detector needs a look** when at least 3 of its alarms in the period were false or a technical fault, and they are at least half of
  its rated alarms. With fewer than 3 rated alarms in the whole period the answer is "not enough to say", not "all is well".
- **Since when there is data**: `data.incidents_from` (the first switch-on the audit holds or the oldest incident, never before the
  retention edge), `data.classified_from`, the windows the module was off. A day before the data, or inside such a window, has **no**
  counts (`null`), a quiet day has 0, a partly covered one says `part`.
- A period with more than 20,000 incidents is refused (422 `period_too_large`) before it is read.
- **How often** (15.12, review L2): a budget per person and minute, weighted by the period's length - a month or less costs 1, a year 12,
  36 a minute. Past it the answer is 429 `incident_stats_rate` with `retry_after_s` (a server text in Hebrew and English); the screen keeps
  the last answer and shows the text. The budget is held in the process (`app.state`), as the other report limits.
- **The read** (15.12, review L1): every statement names the incident's status, so the existing index `idx_incidents_status (status,
  opened_at)` serves each one (a test checks the query plans); the two edges - the oldest incident and the earliest classified closing - walk
  that index from the oldest. No migration; 0240 stays unused. The detectors of older incidents (no detector kept) are read in chunks of
  200 incidents, two statements a chunk, not two statements an incident.
- **A wrong place** (15.12, review L3): the place's format has its own exception (`BadArea`, `UnknownArea`); any other fault inside the
  answer surfaces as one, instead of being answered as a wrong place.

### People

The answer names no operator. `handlers` (who responded first, how many are assigned to them, who closed, typical times; `active` uses the
one active-account rule since 15.12, section 2c) is sent only to a
reader who holds `rbac.assign` - the permission that gives and takes roles, i.e. who manages people - and only from the incidents of the
floors where they hold it. Everybody else gets `null`. That is how the viewing report (system administrators only) and the shift handover
(names only for installation-wide holders) solved it, narrowed to "may manage them". An answer with people is audited
(`reports.incidents.read`: the period, the place, counts - never a name).

### The queue (`services/incident_queue.py`, in the existing `GET /incidents`)

While the procedure is on, the open incidents come first as a queue: by the urgency of their type (stage 1's own order: fire, panic,
intrusion, door forced, door held, device offline, general), then the ones nobody handles before the ones somebody does, then the longest
wait first. Each open row carries `queue` (`waiting` / `seen` / `handled`, high / medium / low, since when, first response) and its handler
with `available`; the counts come beside the list. A handler who was deactivated (on either side, see section 2c) or lost the permission at
that floor handles nothing: the incident is back to waiting. `limit` cuts only the closed ones.

**Corrected 15.12 (review M1).** This note said "the longest-waiting incident is never cut off". That held only below 500 open incidents:
the queue was built from `incidents.visible`, which takes the 500 newest open rows first and filters them by floor after that. Above 500
the oldest ones - the ones waiting longest - were missing, the counts beside the list were too small, and a reader of one floor whose
incidents were older than 500 others got none. Now the queue reads every open incident the reader may read (`incident_queue.read`: the
permission at each incident's floor first), orders all of them, lists the first 500 (`QUEUE_MAX`) and counts all of them. Tested with 522
open incidents and with a reader of one floor behind 520 others.

No new permission, no new setting, no migration, no write route.

## 2c. The review of 15.12 (`REVIEW_ALARM_STATS_2026-12-15`, verdict "merge after fixes")

Every item that changes behaviour has a test that failed first, then passed.

| Item | Done |
|---|---|
| M1 (must) | the queue filters by permission, orders, then cuts at 500; the counts are of all (section 2, the queue). The closed list and the summary still come from `incidents.visible`, which cuts the 500 newest before the floor filter: that is stage 1's file (`services/incidents.py`), reported, not changed here |
| M2 | the operators table's `active` uses `active_users.active_account_ids` (both sides: our account and the home platform's). The queue and the incident page were already right: `authorize()` refuses a person disabled on either side (`user_inactive`), so such a handler was never "available"; a test now pins both |
| L1 | the period read is served by `idx_incidents_status`; no migration (section 2) |
| L2 | detectors read in chunks; the budget per person (section 2) |
| L3 | `BadArea` / `UnknownArea`; other errors surface |
| L4 | the other writer of `incident.enabled` is a backup restore (the project's settings travel with it; the settings PATCH has no incident keys; the restore drill writes a scratch copy). A restore that switches the module now audits `incident.module.enable` / `disable` with `via: restore`, as the settings page does, so the windows the module was off stay right. `services/backup.py` is not this row's file; changed under the lead's item 6 |
| L5 | a detector with both false alarms and faults: "3 false alarms or faults of 5" - the number the rule counts |
| L6 | the list asks for its closed incidents by number (50); when it holds 50, the view and the line under the title say "the latest 50" |
| L7 | after a refused place or period both choices go back to the question in force; "today" from the answer's zone, no assumed zone; the closed list's resize handler renders. The optional cosmetic title (`services/incidents.py:787`) is skipped: stage 1's file, no behaviour |
| T1 | local midnight in winter (22:30Z lands on the next local day); both 2026 clock-change days (25 and 23 hours); RowFit's node test on a fake box |
| Question 7 | built: `ui.long_lists` is honoured (section 2b) |

## 2b. The screens (`#/investigate/incidents`)

While the alarm procedure is on, the list page has three views in its panel head (`?view=queue|closed|stats`; none = the queue while
something is open, else the closed ones). With the procedure off the page is the list it was.

- **The queue** (`incidents/incident-queue.ts`): the type in the colour of its urgency, the incident and its place, its state (waiting for
  a response / seen, nobody handles it / handled), for how long, and the handler ("(me)", "not available", or nobody). A press opens the
  incident; taking it, handing it over and closing it stay on its page. The line under the title counts the open ones, those without a
  handler and those nobody responded to. A phone shows cards.
- **The closed ones**: the list's own table (cards on a phone), by pages.
- **The statistics** (`incidents/incident-stats.ts`): the period (7 / 30 / 90 days or a range of local days) and a place; one line that
  says which detector to look at and why (or that there is not enough to say); five figures; one table at a time - by detector, by place,
  over time, by operator (only when the server sent the operators); the foot says since when there is data and what makes the numbers
  partial. What was not measured says so; it is never a 0.
- **Pages, never a scroll, measured** (`incidents/row-fit.ts`, 15.12): the rows of a page are first bounded by the window's height (what a
  screen that high can hold at most), then
  the panel is measured after every layout and rows are taken away while it overflows (never below one, never a cut row, the first row of
  the page stays on it). The queue, the closed list and the statistics' table use it. Root cause it fixes: the guess cannot know a touch
  screen's taller rows and buttons, nor how many lines the advice, the figures and the foot wrap to. A measure taken before the layout
  settled (a font, a table's second pass) can take too much, and a layout that settles later changes nothing the host renders from: so the
  box and the rows on screen are watched (ResizeObserver) and measured again when one changes its size, and a full page whose free height
  holds more rows gets back what the measure took - once (a page that overflows after that keeps its rows until the next reset), never
  more than the first guess. The box carries what was taken as `data-fit-cut` (the layout specs read it).
- **Long lists that scroll** (15.12, `ui.long_lists`, PAGING-SETTING-2439): when the installation chose "scroll", the queue, the closed
  list and the statistics' table draw every row and scroll inside their panel (`LongListsController`, `perPageFor`); the page itself still
  does not scroll, and RowFit measures nothing then. The default stays pages.
- **What the lists hold** (15.12): the line under the title counts every open incident (the server's count); when the queue lists fewer
  (more than 500 open), its note says how many it shows. When the closed view holds 50, its note says they are the latest 50.
- **The demo** (no backend): with the procedure on, the demo list opens on a queue of five incidents; its invented rows are a demo store,
  `api/incidents-demo.ts`, loaded on demand as the other api demo stores (so the shipped bundle's Hebrew lints count none of them).
- **The phone's statistics** (15.12): the queue's line under the title and the header's buttons step out (the queue tab still shows the
  count), the advice cuts the detector's name at 44vw, the two typical times take the table's short words ("To response" / "To closing"),
  the foot says since when there is data and the partial-period warnings in short words (the whole sentence in the title), without the
  classes line; the table over time shows its days without the year (the cell's title has them whole). Desktop and tablet are unchanged.

## 3. Files

Server: `services/incident_stats.py`, `services/incident_queue.py`, `routers/incident_stats.py`, `wire/incident_stats.py` (new);
`services/incidents.py`, `routers/incidents.py`, `routers/__init__.py`; `services/backup.py` (15.12, the restore's audit, review L4); `scripts/gen_wire_types.py`, `contracts/API_INVENTORY.md`,
`frontend/src/api/generated/wire-incident-stats.ts` (generated). Tests: `tests/test_alarm_stats_2670.py`; one assertion of
`tests/test_alarm_procedure_2660.py` (section 5).

Screens: `incidents/incident-queue.ts`, `incidents/incident-stats.ts`, `incidents/row-fit.ts`, `api/incident-stats.ts`,
`api/incident-stats-demo.ts`, `api/incidents-demo.ts`, `i18n/incident-stats.ts` (new, with `i18n/lang/en/i18n/incident-stats.ts`); `screens/investigate-incidents.ts`,
`api/incidents.ts`, `i18n/incidents.ts`, `i18n/lang/en/i18n/incidents.ts`, `i18n/lang/en.ts`, `shell/sw-app.ts`. Specs:
`unit-alarm-stats-2670`, `unit-row-fit-2670`, `layout-alarm-queue-2670`, `layout-alarm-stats-2670`, `alarm-stats-mocks.ts` (new); `evidence-audit30g-video`
(the badges are looked for in the queue's element too); the 8 `incidents-*` baselines of `pixel-audit30g-video`; the pictures of the two
layout specs in `docs/evidence/alarm-stats-2670/` (48: 7 sizes, Hebrew and English, the worst case, every table).

## 4. Open questions (the recommendation is built)

1. **When does a detector "need a look"?** Recommended and built: at least 3 false alarms or faults in the period, and at least half of its
   rated alarms. Fixed numbers, shown on the screen, not a setting.
2. **Who sees the operators' names?** Recommended and built: whoever may give and take roles (`rbac.assign`: system and site
   administrators), for the floors where they may. Alternative: a permission of its own.
3. **The order of the queue.** Recommended and built: the fixed order of stage 1. Alternative: an order the installation edits.
4. **Incidents opened by hand** are left out of "until seen" (the person who opened them had seen them) and have no detector.
   Recommended and built.
5. **An alarm that joined an open incident** (within the merge window) counts once, for the detector that came first. Recommended and
   built; counting every trigger would need a new table.
6. **The statistics on a phone** (15.12): to keep at least one table row on a 375x667 screen without scrolling, the phone drops the line
   under the title, the header's buttons and the foot's classes line, and says the partial-period warnings in short words (the whole
   sentence in their title). Recommended and built. Alternative: keep them all and let the table start on the next page (a page with no
   row).
7. **The setting "long lists: scroll"** (`ui.long_lists`, PAGING-SETTING-2439). Built 15.12 at the lead's word: the queue, the closed
   list and the statistics' table read it (section 2b). The incident page's checklist does not (stage 1's screen); a follow-up if wanted.
8. **The budget of statistics requests** (15.12): 36 units a minute per person, a month 1, a year 12 - three whole years in a row, then
   a wait of up to a minute. Recommended and built; a fixed number, not a setting.

## 5. Checks

Real results only. "Runner" = the row's own worktree `~/work/ALARM-STATS-2670`, each job inside `~/work/slotb.sh`, `--workers=2` for
the browser and the projects desktop 1440x900, tablet 1024x768, mobile Pixel 7 (390x844, touch).

| Check | Where, commit | Result |
|---|---|---|
| `tests/test_alarm_stats_2670.py` (new) | PC, first agent | 40 passed |
| 15 backend files: `test_alarm_stats_2670`, `test_alarm_procedure_2660`, `test_liveevent_100`, `test_default_names_i18n_2490`, `test_mb_safety_2500`, `test_routers_table_2440`, `test_wire_route_coverage_2460`, `test_wire_routers_e_2480`, `test_wire_ratchet_2480`, `test_error_envelope_step0_2500`, `test_shift_handover_2640`, `test_monthly_report_email_2650`, `test_janitor`, `test_mfa_stepup_gates_2490`, `test_audited_refusals_sa2_04` | PC, `8e0d770c5` (after the merge, with the pinned off-path) | rc 0; 378 tests by the progress dots: 377 passed, 1 skipped (the summary line was not printed) |
| `test_review_l2_a_deactivated_handler` alone, after the change | PC | passed |
| wire types `--check`, wire ratchet (892 = baseline), error contract (0 legacy 422), backend texts in English (0 without English), API inventory (2047 routes, no diff), request strictness ratchet `--check` (holds, 144) | PC, after the merge | all pass |
| rerun of `6f6aedb29` (first agent's last commit): tsc, build, lazy tags, eslint, unused exports, design ratchet, spec lint, unit (3 files) | runner, desktop only | all rc 0; unit 5 passed |
| the same rerun: `layout-alarm-queue-2670` + `layout-alarm-stats-2670` | runner, desktop | 33 passed, **5 failed** (section "What was red", 1-4) |
| tsc, build, static, budget, unit (3 files) | runner, `8e0d770c5` | all rc 0; unit 22 passed; entry 2227.6 KB raw / 649.3 KB gzip |
| the two layout specs, three projects | runner, `8e0d770c5` | 101 passed, **13 failed** (5-7) |
| the page's older specs: `layout-incidents`, `layout-alarm-procedure-worst-2660`, `evidence-alarm-procedure-2660`, `evidence-incidents`, `evidence-incidents-entry`, `evidence-audit30g-video`, three projects | runner, `8e0d770c5` | 288 passed, **6 failed** (8) |
| `evidence-audit30g-video` with its fix | runner, three projects | 66 passed |
| `pixel-audit30g-video` `--grep=live.event.list`, desktop + mobile | runner, `8e0d770c5` | 8 failed, as expected: the demo list opens on the queue (baselines refreshed below) |
| tsc | PC, `1ddd237d8` | **2 errors** (9); fixed in `7d240238c`, tsc 0 |
| the two layout specs, desktop + mobile | PC, `7d240238c` | 76 passed |
| tsc, build, lazy tags, eslint (all of `src`), unused exports, design ratchet, spec lint, entry budget | runner, `7d240238c` | all rc 0; entry 2227.6 KB raw / 649.3 KB gzip |
| the full unit lane | runner, `7d240238c` | 6654 passed, 34 skipped, **3 failed** (10) |
| the two layout specs, three projects | runner, `7d240238c` | 114 passed |
| the page's older specs (the six above), three projects | runner, `7d240238c` | 294 passed |
| tsc, build, lazy tags, eslint, unused exports, design ratchet, spec lint, entry budget | runner, `33cfb06ad` | all rc 0; entry 2227.6 KB raw / 649.3 KB gzip |
| the full unit lane | runner, `33cfb06ad` | 6657 passed, 34 skipped, 0 failed |
| tsc; the five unit specs of (10) and the row's (`unit-empty-state-icons`, `unit-i18n-api-2442`, `unit-i18n-en-ratchet-2490`, `unit-mocks-lazy`, `unit-alarm-stats-2670`); eslint of the touched files | PC, `33cfb06ad` | tsc 0; 50 passed; eslint 0 |
| English ratchet report (`scripts/i18n_missing_keys.mjs --json`) | PC, `33cfb06ad` | kept on purpose 876 = the ratchet's 876; hard-coded 0 |
| eslint of the touched source files | PC, `3f8daaadf` | 0 problems |
| the two layout specs, three projects | runner, `33cfb06ad` | 114 passed |
| the page's older specs (the six above), three projects | runner, `33cfb06ad` | 292 passed, **2 failed** (12) |
| `pixel-audit30g-video` `--grep=live.event.list --update-snapshots`, desktop + mobile | runner, `33cfb06ad` | 8 baselines written (`incidents-*`, the only ones changed) |
| `pixel-audit30g-video`, the whole spec, compare | runner, `33cfb06ad` | 16 passed |
| tsc, build, lazy tags, eslint, unused exports, design ratchet, spec lint, entry budget | runner, `d7711c86f` | all rc 0; entry 2227.6 KB raw / 649.3 KB gzip |
| unit: the row's spec and the four of (10) (beside a WisKey acceptance run on the runner, so not the full lane) | runner, `d7711c86f` | 50 passed |
| the two layout specs with the room check, three projects | runner, `d7711c86f` | 114 passed |
| the page's older specs (the six above), three projects | runner, `d7711c86f` | 293 passed, **1 failed**: the same flake (12), [tablet] only |
| `layout-alarm-procedure-worst-2660` default en 390x844, `--repeat-each=5`, three projects | runner, `d7711c86f` | 15 passed |
| `pixel-audit30g-video`, the whole spec, compare with the committed baselines | runner, `d7711c86f` | 16 passed |
| tsc, build, lazy tags, eslint, unused exports, design ratchet, spec lint, entry budget; unit `unit-alarm-stats-2670` | runner, `ddcbb0935` | all rc 0; 5 passed |
| the two layout specs, three projects | runner, `ddcbb0935` | 111 passed, **3 failed** (14) |
| the same, runner, `3010b874d` (the operator's name cut at 30vw) | runner, `3010b874d` | static all rc 0; unit 5 passed; layout 111 passed, **3 failed**: the same case, 2 px (14) |
| tsc, build, lazy tags, eslint, unused exports, design ratchet, spec lint, entry budget; unit `unit-alarm-stats-2670` | runner, `9a5d2c5e5` (the last code commit) | all rc 0; entry 2227.6 KB raw / 649.3 KB gzip; 5 passed |
| the two layout specs with the room check, three projects | runner, `9a5d2c5e5` | **114 passed** |
| a device, Home Assistant, the lab | - | NOT_RUN (nothing here touches them) |
| the full backend suite, the full browser suite, a release gate | - | NOT_RUN (not this row's to start; the touched files and the page's specs were run) |

### What was red, and why (root cause first)

1. **The closed list on a phone in English overflowed sideways (47 / 62 px).** The cards' grid had an `auto` column, which grows to the
   longest unbreakable line of a card; then the card's own grid grew from its title and badge the same way. Both grids now say
   `minmax(0, 1fr)`, so the text is cut with an ellipsis instead.
2. **The statistics at 768x1024 in English, the longest names: the detectors table 8 px too wide.** The tablet's name cut (30vw) left no
   room for the English column titles; it is 26vw now.
3. **The statistics at 375x667 in English, the table over time: 7 px too wide.** A full date with the year did not fit a phone's column;
   the phone shows the day and month (the cell's title keeps the whole date).
4. **The statistics at 375x667 in Hebrew, the longest names: the panel scrolled by 2 px.** The rows of a page were only guessed from the
   window's height.
5. **The statistics at 375x667 overflowed (English 26 px, phone project 52 px; Hebrew with a range 4 / 40 px) - not even one row fitted.**
   Measured: the line under the title wrapped to two lines in English, the advice to three, the five figures to three and the foot to six.
6. **The queue on the phone project (touch) overflowed by 12-13 px at 375x667.** A touch screen's rows and buttons are 44 px tall; the
   height-based guess cannot know that.
7. **The closed list's sideways overflow (35 / 50 px) was still there** after the first grid fix: the inner card grid (1).
   Fix of 4-7: the measured pages (`incidents/row-fit.ts`, section 2b) for the queue, the closed list and the statistics' table, and the
   phone's statistics give their room to the table (section 2b).
8. **`evidence-audit30g-video` "finding 12 / 6" on the list (6 failures): it found no badges.** The demo's list opens on the queue now, and
   the queue draws its badges inside its own element; the spec now looks there too (an older row's spec, changed only for that).
9. **tsc: a duplicate member and a wrong key type.** A new helper `table()` in `incident-stats.ts` had the name of the existing table
   builder (the build would have kept only one of them); the phone check read `changed.has('phone' as keyof this)`. Renamed to `tableEl()`;
   `PropertyValues`.
10. **The full unit lane (3 failures).** The api Hebrew lint and the English ratchet counted the demo queue's invented names inside
    `api/incidents.ts` (29 -> 38 literals outside `tr()`, 876 -> 885 kept on purpose): they moved to `api/incidents-demo.ts`, a demo store
    loaded on demand like the other api demo stores, and the counts are back at their baselines. The statistics' error / forbidden panel
    binds its state, so the empty-state icon rule reads it as able to be empty and wants an icon: it names `list`, as the statistics'
    empty state.
11. **Found by looking at the pictures, not by a check: the statistics at 375x667 in English held 2 detector rows a page with room for 2
    more.** First taken for a measure that ran before the layout settled (`3f8daaadf`): RowFit now watches the box and the rows and
    measures again when one changes its size (a layout that settles later changes no property of the host, so it was never measured
    again), and a full page gets back what a too-early measure took. That gap was real and stays closed, but it was not the cause of
    this picture: see 13. The two layout specs now check the room (a page the measure made shorter leaves less than one row of room) and
    wait for the page to settle.
12. **`layout-alarm-procedure-worst-2660:134` default en 390x844, desktop and tablet projects at `33cfb06ad`, tablet at `d7711c86f`: "the checklist settles: no
    measure triggers another" (2 attribute changes in 1.5 s).** Not this row's: the known flake E of `RELEASE-2641-ALL.md` (the cause is
    being examined in TEXTS-FLAKES-2660). The spec runs against a mocked server, so the demo store change of that commit cannot reach it;
    the incident page's checklist is not touched by this row; the same file passed on the three projects at `8e0d770c5` and `7d240238c`.
    Alone, 5 repeats on each of the three projects passed (15 of 15). Both failing runs overlapped a WisKey acceptance run on the runner;
    the runs that passed did not (the flake was "seen under load" before as well).
13. **The pictures of `3f8daaadf` still showed the 375x667 phone with 2 detector rows and room for 4.** The cause of 11 is the
    first guess (`statsPerPage` gave a phone below 720 px 2 rows), and a measured page never grows past its guess. Now that the view
    measures, the guess is the upper bound a screen of that height can hold (phone 5 / 6 / 8, desktop 6 / 8 / 10) and the measure takes
    away what does not fit; the unit spec pins the 667 px phone at 4 rows or more, and the layout specs' room check applies wherever rows
    were taken (`ddcbb0935`).
14. **Then: fits 375x667 en, the operators tab, the table 6 px wider than its box (three projects, `ddcbb0935`).** With the larger page
    the third operator, "Michal Bar (inactive)", came onto the first page: at its full 34vw cut the name and the three English headers
    need 6 px more than a 375 px phone has. It was there before, hidden on page 2 (the spec checks the first page). A first fix cut the
    name at 30vw (`3010b874d`): 2 px were left, because the name is only ~116 px whole - the width is taken by the four headers, which
    `sw-table` never wraps. On a phone the statistics' headers may now take two lines (`sw-table::part(head)`), and stay on one line
    wherever they fit (Hebrew and wider screens unchanged); the name keeps its 34vw cut (`9a5d2c5e5`).

**A stage 1 assertion was changed on purpose - reviewed 15.12: the new expectation is right, it hid no regression.**
`test_review_l2_a_deactivated_handler` held that a list row's handler has `available: null` - "the list does not check (one query less
per row)". That was stage 1's cost choice, recorded as such in `ALARM-PROCEDURE-2660.md` ("null on list rows, not checked there"), not a
rule of the procedure: review L2's rule is that a handler deactivated, or without `events.ack` at the floor, after the assignment shows as
not available, and the test's own docstring says exactly that. The queue cannot keep the shortcut: an incident whose handler is gone must
not look handled. `services/incident_queue.py` checks with the same rule as the detail (`incident_procedures.assignee_view`: the active
user's principal and `events.ack` at `target_of(row)`), once per person and floor, so the list now agrees with the detail and the
handling answers instead of answering null. The new assertion (`available is False`, the queue state not `handled`) is stronger than the
old one. What is left of stage 1's list contract is now pinned in the same test: with the procedure off the list has no `queue` and its
handler stays unchecked (`available: null`). Closed rows are not checked either (not pinned by a test).

## 6. Registry lines for the lead (`management/*.json` is not edited here)

- tasks: `ALARM-STATS-2670` - the operator's alarm procedure, stage 2: statistics (which detector needs a look, response and closing times,
  by place, over time, by operator) and the queue of open alarms; status: review (mergeable; target 2.67; no migration, 0240 unused).
- test catalogue, new: `smplwise_vms/backend/tests/test_alarm_stats_2670.py` (backend, 40); `frontend/tests/unit-alarm-stats-2670.spec.ts`
  (unit); `frontend/tests/layout-alarm-queue-2670.spec.ts` and `frontend/tests/layout-alarm-stats-2670.spec.ts` (layout, desktop / tablet
  / phone, evidence `docs/evidence/alarm-stats-2670/`).
- test catalogue, changed: `test_alarm_procedure_2660.py::test_review_l2_a_deactivated_handler` (the list row's handler is checked while
  the procedure is on; the off path pinned); `frontend/tests/evidence-audit30g-video.spec.ts` (badges looked for inside the queue too);
  `frontend/tests/pixel-audit30g-video.spec.ts` (8 `incidents-*` baselines refreshed).
- known flake seen again (not this row's): `layout-alarm-procedure-worst-2660:134` default en 390x844 [desktop] and [tablet] at `33cfb06ad`
  (RELEASE-2641-ALL item E; TEXTS-FLAKES-2660).
