# ALARM-STATS-2670 - the operator's alarm procedure, stage 2: which detector needs a look, response times, and the queue of open alarms

Branch `pilot/ALARM-STATS-2670` from `origin/release/2641-all` (`b7f874d92`), worktree `C:\cloude\wt-alarmproc-2660`. Target: a January
version (the 2.68 section of `versions_plan_2026-12-14_HE.md`), not 2.64.1. No migration (0240 stays free). Source: idea 4 of the ideas
page of 12.12, stage 2; the owner saw the recommendation and did not object, which by his rule means yes. Stage 1 is
`docs/changes/ALARM-PROCEDURE-2660.md`.

## State and next step

| Stage | State |
|---|---|
| 1. Server: the statistics and the queue, with tests | DONE, pushed |
| 2. The queue on the incidents page | WRITTEN and pushed; its specs had NOT run yet at this push |
| 3. The statistics screen | WRITTEN and pushed; its specs had NOT run yet at this push |

Next step: run `unit-alarm-stats-2670`, `layout-alarm-queue-2670`, `layout-alarm-stats-2670` on the Linux runner, fix what they find, take
the pictures, refresh the pixel baseline of the incidents list (`pixel-audit30g-video`, the demo list now opens on the queue).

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

(results below are of real runs; NOT_RUN where a check did not run)
