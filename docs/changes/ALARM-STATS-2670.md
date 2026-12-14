# ALARM-STATS-2670 - the operator's alarm procedure, stage 2: which detector needs a look, response times, and the queue of open alarms

Branch `pilot/ALARM-STATS-2670` from `origin/release/2641-all` (`b7f874d92`), worktree `C:\cloude\wt-alarmproc-2660`. Target: a January
version (the 2.68 section of `versions_plan_2026-12-14_HE.md`), not 2.64.1. No migration (0240 stays free). Source: idea 4 of the ideas
page of 12.12, stage 2; the owner saw the recommendation and did not object, which by his rule means yes. Stage 1 is
`docs/changes/ALARM-PROCEDURE-2660.md`.

## State and next step

Stopped on 14.12 at about 23:35 because the account's quota ran out, not because the work is finished. **Not ready to merge**: the screen
part has not had a green run.

| Stage | State |
|---|---|
| 1. Server: the statistics and the queue, with tests | DONE, tests green |
| 2. The queue on the incidents page | written; works in the first browser run, the fitting fixes after it have NOT run |
| 3. The statistics screen | written; works in the first browser run, the fitting fixes after it have NOT run |

**Next command** (on the Linux runner; worktree `~/work/ALARM-STATS-2670`, output `~/work/ALARM-STATS-2670-out/`, job script `~/work/als_job.sh`):

    cd ~/work/ALARM-STATS-2670 && git fetch -q origin pilot/ALARM-STATS-2670 && git checkout -qf --detach FETCH_HEAD
    bash ~/work/slotb.sh bash ~/work/als_job.sh tsc build static budget unit:tests/unit-alarm-stats-2670.spec.ts \
      pw:q:layout-alarm-queue-2670,layout-alarm-stats-2670:desktop,tablet,mobile

The same job without `budget` and on desktop alone was queued at 23:32 for the code of `6f6aedb29`; if it ran, its result is in `log.txt` there.

Then, in this order:
1. Fix what that run finds. Look at 375x667 and at the longest names first: those failed in the first run.
2. Run the older specs of the page: `layout-incidents`, `layout-alarm-procedure-worst-2660`, `evidence-alarm-procedure-2660`,
   `evidence-incidents`, `evidence-incidents-entry`, `evidence-audit30g-video`, `unit-alarm-procedure-2660`, `unit-incidents-nav`.
3. Refresh the pixel baselines `incidents-*` of `pixel-audit30g-video` on the runner: the demo's list page opens on the queue now.
4. Commit the pictures the two layout specs write to `docs/evidence/alarm-stats-2670/`.
5. Merge `origin/main` (2.64.1), regenerate `contracts/API_INVENTORY.md`, run the server suites of section 5 again.
6. Remove the runner worktree: first `rm ~/work/ALARM-STATS-2670/frontend/node_modules` (a link), then `git worktree remove`.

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

### People

The answer names no operator. `handlers` (who responded first, how many are assigned to them, who closed, typical times) is sent only to a
reader who holds `rbac.assign` - the permission that gives and takes roles, i.e. who manages people - and only from the incidents of the
floors where they hold it. Everybody else gets `null`. That is how the viewing report (system administrators only) and the shift handover
(names only for installation-wide holders) solved it, narrowed to "may manage them". An answer with people is audited
(`reports.incidents.read`: the period, the place, counts - never a name).

### The queue (`services/incident_queue.py`, in the existing `GET /incidents`)

While the procedure is on, the open incidents come first as a queue: by the urgency of their type (stage 1's own order: fire, panic,
intrusion, door forced, door held, device offline, general), then the ones nobody handles before the ones somebody does, then the longest
wait first. Each open row carries `queue` (`waiting` / `seen` / `handled`, high / medium / low, since when, first response) and its handler
with `available`; the counts come beside the list. A handler who was deactivated or lost the permission at that floor handles nothing: the
incident is back to waiting. `limit` cuts only the closed ones, so the longest-waiting incident is never cut off.

No new permission, no new setting, no migration, no write route.

## 3. Files

Server: `services/incident_stats.py`, `services/incident_queue.py`, `routers/incident_stats.py`, `wire/incident_stats.py` (new);
`services/incidents.py`, `routers/incidents.py`, `routers/__init__.py`; `scripts/gen_wire_types.py`, `contracts/API_INVENTORY.md`,
`frontend/src/api/generated/wire-incident-stats.ts` (generated). Tests: `tests/test_alarm_stats_2670.py`.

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

## 5. Checks

| Check | Result |
|---|---|
| `tests/test_alarm_stats_2670.py` (new), PC | 40 passed |
| `test_alarm_procedure_2660`, `test_liveevent_100`, `test_default_names_i18n_2490`, `test_mb_safety_2500`, `test_routers_table_2440`, `test_wire_route_coverage_2460`, `test_wire_routers_e_2480`, `test_wire_ratchet_2480`, `test_error_envelope_step0_2500`, PC | 211 passed, 1 failed: `test_review_l2_a_deactivated_handler`. Its last assertion is replaced (below) and that test passes; the whole set was not run again |
| `test_shift_handover_2640`, PC | passed |
| `test_monthly_report_email_2650` | NOT_RUN |
| wire types, wire ratchet, error contract, backend texts in English, API inventory | pass |
| request strictness ratchet | it printed its table; the pass line was not seen - run it again |
| design ratchet, PC, final code | no count above the baseline |
| `tsc`, `vite build`, runner, first version of the screens (`512bd7f35`) | pass |
| unit specs, runner, `512bd7f35` | 31 passed, 1 failed: the English words of the statistics were missing from the language pack index (fixed in `6f6aedb29`, not run again) |
| `layout-alarm-queue-2670` + `layout-alarm-stats-2670`, runner, desktop project, `512bd7f35` | 21 passed, 17 failed: 1 a wrong assertion (a zero inside a date), 16 the fitting of long names and of 375x667 (changed in `6f6aedb29`, not run again) |
| the same two specs on the tablet and phone projects | NOT_RUN |
| eslint, lazy tags, unused exports, entry budget | NOT_RUN |
| the page's older specs, the pixel baselines | NOT_RUN |
| the full unit run, a device, Home Assistant | NOT_RUN |

**A stage 1 assertion was changed on purpose.** `test_review_l2_a_deactivated_handler` held that the list does not check whether a handler
can still handle the incident (one query less per row). The queue has to: otherwise an alarm whose handler was deactivated looks handled.
It is now checked once per person and floor, not once per row.

## 6. Registry lines for the lead (`management/*.json` is not edited here)

- tasks: ALARM-STATS-2670, the operator's alarm procedure stage 2, in progress (server done, screens written, browser rerun open).
- test catalogue: `tests/test_alarm_stats_2670.py`; `unit-alarm-stats-2670`, `layout-alarm-queue-2670`, `layout-alarm-stats-2670`.
