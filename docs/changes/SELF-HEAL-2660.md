# SELF-HEAL-2660 - self-healing cameras: a dropped camera is restarted by the system, a ticket only if that did not help

Branch `pilot/SELF-HEAL-2660` from `origin/release/2632-all` (`2d186436f`; BULK-REBOOT-2631 is already in it), worktree
`C:\cloude\wt-selfheal-2660`. Idea 3 of the ideas page of 12.12 ("מצלמה שנפלה חוזרת לבד"). It was first planned for 2.66 and is
now **targeted at 2.64.0**, one combined release (owner decision, 13.12): migration 0238 stays, no rebase, off by default. The owner
left the ideas page unanswered, so its recommendations apply (owner rule 14.11). Code and tests only: no recorder, camera or other device was contacted and
nothing was restarted. The tests use a fake Hikvision NVR (`httpx.MockTransport`), a hand-filled recorder health cache and a fake clock.
The runner was not used.

## State at 13.12 22:35 (round 2 complete)

- **Done:** every round-2 decision of the lead (M1-M3, L1-L6) in the engine, the notification tables, the wire, the UI texts and the
  tests; this note and the registry rows. All the checks the lead kept for this row ran and passed (see Tests, round 2). The 17:35 WIP
  commits are superseded by this one.
- **Left to the release gate** (lead decision 13.12 evening: the full gate runs overnight on the runner): the broad backend groups (the
  40 related files of round 1 plus the notify, quiet-hours, door-override and MFA files) and the bundle budget. On this branch alone two
  migration-contiguity checks are expected to fail (0234-0237 are on other branches); on the train they pass.
- **Open, not for the train:** the device question and the owner-approved lab test (NOT_RUN); the runner pixel suite.

## Safety (short)

- **Off by default.** Nothing reads a device or sends a command until an installer turns it on. Turning it on needs `system.configure`
  AND the sensitive `nvr.camera.reboot`, plus `confirm: true` (the screen asks first and names every limit). A refused attempt is
  audited. Turning it off is immediate and asks nothing (a safety action), and it forgets the live state.
- **Only the existing restart.** The engine sends only the CAMERA-REBOOT-2407 request through the recorder (Hikvision ISAPI GET, plus the
  one documented PUT step). Every send is a change-log row and an `nvr.write` audit row (`self_heal: true`, the system as the actor, plus
  who turned the feature on).
- **When it never restarts:**
  - a vendor without a per-camera restart (Provision-ISR: shown as "not supported");
  - the recorder's switch "אפשר שינויי הגדרות ב־NVR" is off (checked when the pass plans and again in the claim, the step that
    commits just before the request is sent; test `test_writes_switch_off_holds`). That switch is the recorder's, not this feature's: a Hikvision
    recorder whose switch was never set is on, as shipped since CR-020 (Provision-ISR is off unless set, and is not supported here).
    What keeps the system from restarting anything by default is this feature's own setting, which is off;
  - the camera was opted out;
  - the recorder is unreachable, or its reading is stale, does not mention the channel, or does not state `<online>` for it;
  - the recorder itself is restarting, or a bulk reboot of it runs;
  - the camera is inside its reboot window or the 5-minute cooldown (a person restarted it);
  - a mass outage (a switch, PoE or power fault): 3 or more cameras whose drops fall within 3 minutes of each other, on the site
    or on one recorder; or every camera of a recorder that has 2 or more down; or 3 or more and at least half of a recorder's cameras.
    Cameras already handed over and cameras opted out are left out of these counts. Cameras first seen in the first pass after the
    feature was turned on or the process started (`seeded`) are left out of the 3-minute rule: their first reading is the engine's
    time, not the time they dropped. A mass outage has an end: after **30 minutes** the cameras are handed over (no restart, no
    ticket) with ONE `camera.self_heal_mass` notification per recorder, "כמה מצלמות במקליט <שם> לא מחוברות — אין אתחול אוטומטי,
    נדרשת בדיקה". They then leave the counts, so a new single fault on that recorder is judged on its own. When the shared fault is
    over, a camera still down goes back to the normal path; the notification resolves when no camera of that recorder waits in it;
  - quiet hours;
  - a playback or an export of that camera is running.
- **Positive, fresh evidence only, counted by the reading's own time.** A camera counts as down only when the recorder answered and
  said the channel is not connected. A restart needs at least **3 distinct readings** (by `reading_at`, never by engine passes) that
  span at least `offline_min`, and the newest of them at most **120 s old** (a fixed bound, not scaled by the poller interval). Time
  that was not observed never counts: the offline clock restarts after a gap of more than `max(5 min, 2 × interval + 30 s)` between
  readings (for every camera, also one that was already restarted), when a reading the engine did not see between two passes said the
  camera is connected, and again whenever a hold that says "we cannot judge now" ends (mass outage, recorder restarting, recorder
  offline, no reading). The first pass after an add-on or host restart holds every stored camera as `no_reading`, so each needs 3
  fresh readings after the start. A reading that lies in the future of the wall clock (it went back) is no reading. When the poller's interval is so long that 3 readings do not fit inside `offline_min`, the camera waits for them and the
  health line says so.
- **Hard limits** (installer settings, server-checked ranges):
  - minutes offline before a restart: 10 (5-240);
  - wait before judging a restart: 10 (5-60);
  - restarts per camera in any 24 hours: 2 (1-5);
  - restarts on the whole site in any hour: 4 (1-20).
  Each restart is claimed again in its own write transaction: the camera is observed again, the mass outage is recomputed, every
  limit is re-checked (the clocks too), and the change-log row and the first `nvr.write` audit row (`phase: "sending"`) are written
  before the request.
  One pass runs at a time, under a process lock; two passes racing send one command. A refused command stops the attempts. A command
  that never left Arx counts nothing, and backs that recorder off: the next try needs 5 minutes and a newer good reading; after 3 in a
  row the recorder is paused for an hour (doubling up to a day) and named in the health line.
- **Two clocks.** Every history row keeps the wall time, the monotonic time and the boot id. Waits take the shorter of the two clocks;
  counts take a restart while either clock still places it inside the window. A pass whose wall clock moved more than 2 minutes away
  from the monotonic clock is held, logged and audited, and it prunes nothing; history in the future of the wall clock holds every pass
  until the clock passes it (fail closed, audited once per hold), and the health line warns.
- **Gives up once and loudly, at most once per camera in any 24 hours:**
  - one `camera.self_heal` notification;
  - one service ticket, only while the tickets module is on (owner rule 20.10) and a department is chosen. It is absorbed into an
    already open ticket of the same camera: its own earlier one, or one a `camera.offline` ticket rule opened.
  When the camera comes back, the notification resolves and the ticket gets a note. A camera that drops again inside those 24 hours is
  marked `escalated_recently`: a history line and an audit row, no ticket, and its own notification opens again quietly (no new row,
  no push), so exactly one is open. When the 24 hours of the hand-off end (both clocks) and the camera is still offline, it goes back
  to the normal path: the offline clock starts again, it can be restarted, and if that does not help it is handed over again (into the
  open notification and the open ticket). The resolve says why: the camera is back, the feature was turned off, or the camera was left
  out. A failure to resolve is logged and never blocks the off switch or the opt-out.

## What changed

### 1. The engine (`services/self_heal.py`, new)

- **Worker.** `ENGINE` is a `PeriodicWorker` (`SW_SELF_HEAL`, every 60 s, first pass after 90 s), started only outside the HA-only mode.
  `tick()` takes a non-blocking process lock. It reads `enabled` in a read connection and returns at once when the feature is off.
- **Planning, in one write transaction:**
  1. the clock check (above), first; a held pass plans nothing and prunes nothing;
  2. housekeeping: stale `sending` history rows and their change-log rows become `unknown` (with an `nvr.write` audit row,
     `phase: "reconciled"`), and the history is pruned hourly (90 days);
  3. each watched camera is observed (`evidence`: online / offline / recorder_offline / no_reading, with the reading's own time);
     an offline reading is counted once;
  4. the mass outage is computed for the site (`mass_outage`).
  Each camera then goes through the pure `decide(Facts, cfg)`: hold (with the reason), escalate (with the reason), or restart. The
  candidates are ordered newest drop first, then the site cap applies.
- **Restarts** run after the transaction, one at a time, 3 s apart. Each one is claimed again (`_claim` checks the clocks again,
  observes the camera again, recomputes the mass outage and re-runs `decide`). The device call runs with no database lock, and the outcome is settled from
  `bulk_reboot.classify` (the second `nvr.write` audit row, `phase: "settled"`).
- **Outcomes:**
  - `sent`, `timeout` or `unknown` count as an attempt and wait `verify_min`;
  - `refused` escalates at once;
  - `not_sent` reverts the attempt and backs the recorder off (`send_backoff`).
- **Verdict.** After `verify_min` the camera is either back (`recovered`) or not (`not_recovered`). Then the next attempt follows, or the
  escalation.
- **State** (`self_heal_cameras`) survives an add-on restart. The first pass after the restart holds every stored camera as
  `no_reading`; then a camera that is `rebooting` is verified like any other, and the next restart needs 3 fresh readings.
- **Evidence helpers.** `recorder_health.channel_evidence()` gives one channel's verdict with the reading's own time, and
  `recorder_health.reading_after()` says whether a good reading came after a given time. On the self-heal path only, a channel whose
  `<online>` is missing in the device's answer is `no_reading`, not offline: `hikvision.parse_channel_states()` keeps true / false /
  unstated, and `ChannelReading.stated` carries it. `parse_channel_online()` and every other caller read the answer as before.

### 2. Settings, API and permissions (`routers/self_heal.py`, `wire/self_heal.py`, new)

Settings live in the stored setting `self_heal.settings`. Each change is partial and audited (`self_heal.settings`).

| Route | What it does | Who may call it |
|---|---|---|
| `GET /api/v1/self-heal` | the policy, each recorder's support and writes switch, the cameras, the counts, how many cameras are offline now, the engine, the limits | a recorder-configuration reader, cameras limited to `video.live` scope; departments, and who turned it on, only for `system.configure` |
| `PUT /api/v1/self-heal` | changes the policy; the opted-out cameras change only by `exclude_add` / `exclude_remove`, never by replacing the list | `system.configure` + `nvr.camera.reboot`; strict body (`extra="forbid"`, strict types, the ranges, `HH:MM`, start ≠ end, a known active department, known cameras, a camera in both lists or a list over the limit = 422); turning on needs `confirm` (422 `confirm_required`, audited) |
| `GET /api/v1/self-heal/history` | newest first, `before=at\|id` paging, 1-100 per page | the reader's cameras only; `camera_id` needs that camera |
| `GET /api/v1/cameras/{id}/self-heal` | one camera: its opt-out, the limits, the live state | a reader of that camera |
| `PUT /api/v1/cameras/{id}/self-heal` | `{excluded}` | `nvr.camera.reboot` on that camera; audited `self_heal.camera` |

### 3. Notification, ticket, health

- **Notification source** `camera.self_heal` ("מצלמה לא חזרה אחרי אתחול אוטומטי"; device faults, managers, resolves when the camera is
  back). Hebrew and English texts are in the notification policy tables. The source is left out of the ticket-rule triggers
  (`rules_doc.EXCLUDED_SOURCES`), because the engine opens its own ticket.
- **Notification source** `camera.self_heal_mass` ("כמה מצלמות לא מחוברות"; device faults, managers, subject: the recorder). One per
  recorder when a mass outage is handed over; resolves as `cameras_back` when the last of its cameras answers, `mass_ended` when the
  shared fault is over and a camera still down is judged alone, or with the off / opt-out / removed codes. The engine opens no ticket
  for it, so a ticket rule may use it.
- **Ticket.** Created by `tickets.create.create_by_rule` (`origin=rule`, `rule_ref=self_heal:<camera>`), with the dedupe key
  `self_heal:camera:<hash>`. Before creating, the engine looks for an open ticket with its own key or a `camera.offline` rule's key.
  Titles and notes are system notes (`ticket.self_heal_*`, `bell.self_heal_*`) in Hebrew and English.
  The "camera is back" note reads the ticket as the system (`tickets.store.ticket_row_system`, only to skip a closed ticket), so
  `services/self_heal.py` is on the system-read allow-list of `test_tickets_monitor` (gate 2640r1, lead 14.12): "system note on the
  ticket self-heal opened itself; a system actor, never a person's read". The id comes only from `self_heal_cameras.ticket_id`, which
  only this module writes, from its own `create_by_rule` answer (a ticket it created, or the open ticket of the same camera that
  absorbed its request); never from a request, a person or another module's input.
- **Health line** `self_heal`: shown only while the setting is on (off, the default, has nothing to say, like the other optional
  checks), then ok or warn. It warns when cameras were handed over, when a ticket is expected but no department
  is chosen, when no recorder can be acted on, when a recorder is paused after commands that never left, when the clock jumped in the
  last hour or is behind the history. It also says when the poller is too slow for 3 readings inside `offline_min`. `module_health`
  lists the worker under video.

### 4. UI

- `components/self-heal-panel.ts` sits in Settings › system › health, after the camera picture check:
  - the switch, controlled: on only after the confirmation, with the focus on cancel; off at once. The confirmation says how many
    cameras are offline right now and that each is judged on its own by the rules ("כל אחת נבדקת לבד לפי הכללים שלמטה"), that
    cameras that dropped together are not restarted and get one notification after 30 minutes ("כשכמה מצלמות נפלו יחד אין אתחול:
    אחרי 30 דק׳ נשלחת התראה אחת לבדיקה"), and that the restart of a disconnected camera through the recorder is not yet verified on
    a real recorder. Seven lines; the evidence spec checks that nothing in the dialog scrolls, on desktop and on the phone;
  - the status line (who turned it on and when), the recorders the system cannot act on, and the counts;
  - the cameras that are now offline, restarting or handed over;
  - the four limits, quiet hours and the ticket department, as a draft with field checks that match the server;
  - the opted-out cameras, on demand; saved as the cameras added and removed against the list the screen loaded;
  - "מה המערכת ניסתה לבד": ten lines at a time; "עוד" adds the next ten to the page, so there is no inner scrolling.
  States: loading, error with retry, empty, ready. It is read-only without the edit permissions and draws nothing on 403.
- `components/self-heal-camera.ts` is the camera's own line in its settings drawer, under the manual restart: what the system does with
  this camera now, and the switch that leaves it out.
- `components/self-heal-logic.ts` holds the words, pure. The result words are reused from the bulk reboot: "נשלחה", never "אותחלה".
  `api/self-heal.ts` is new, and the wire types are generated into `api/generated/wire-self-heal.ts`. English is in the components pack.

### Migration

`migrations/0238_self_heal.sql` creates two tables and three indexes, all `IF NOT EXISTS`. `self_heal_cameras` keeps the first drop
of the episode (`dropped_at`), the start of the current offline clock (`offline_since`), the last counted reading (`observed_at`) and
the number of readings (`readings`), and whether the row was first seen in the first pass after turning it on or a process start
(`seeded`). `self_heal_events` keeps the monotonic time and the boot id next to the wall time (`mono`, `boot`),
and has an index on `(recorder_id, kind)` for the per-recorder back-off.

**The number is 0238, agreed in the lead's migration plan (2026-12-13):**
- the 2.64 train holds 0234 (recording proof), 0235 (equipment register) and 0236 (shift handovers);
- RECORDING-CERT-2650 takes 0237;
- SELF-HEAL-2660 keeps 0238;
- ALARM-PROCEDURE-2660 moves to 0239.

**If it is ever renumbered anyway, two places change:** the file name, and the literal `"0238"` in `db.GUARDED_MIGRATIONS` (`smplwise/db.py`, line 57).
`test_review_notes_the_guard_list_holds_the_migration_number` fails if the guard list does not hold the file's actual number. The
migration-history tests in `test_migrations.py` read the later numbers from the directory, so they need no change.

**Pilot databases are not supported** (re-review L4): the shape of both tables changed inside 0238 during the reviews, and
`CREATE TABLE IF NOT EXISTS` keeps an older shape. No build with an earlier 0238 was ever installed (lab, NMC or elsewhere), so there is
nothing to upgrade; a developer database that ran an earlier pilot build must be recreated.

### Wire, inventory, texts

`scripts/gen_wire_types.py` gains the `SelfHeal` family. `contracts/API_INVENTORY.md` was regenerated (2007 routes, five new lines). Five
new server refusal texts have English in `error_text_en.json`. The wire ratchet holds (897 unmodelled, unchanged), and so do the
request-strictness ratchet (144) and the error-contract ratchet (0).

## Review 2026-12-13 and its fixes

The correctness and safety review (Fable) found 2 HIGH, 6 MEDIUM and 5 LOW findings and some notes; its verdict was "not ready for a
real site". Every finding is fixed, each with a regression test named `test_review_<n>_...` in `tests/test_self_heal_2660.py`. The
review's five proof tests (P1-P5) are among them.

| # | Finding | Fix |
|---|---|---|
| 1 HIGH | One health reading could trigger a restart when the poller's interval was raised: evidence was counted by engine passes. | At least 3 distinct readings by `reading_at`, spanning `offline_min`, the newest at most 120 s old. With a slow poller the camera waits (`few_readings`) and the health line says so. |
| 2 HIGH | The claim re-checked the limits but not the evidence. | `_claim` observes the camera again and recomputes the site's mass outage right before the send. |
| 3 MEDIUM | A partial switch or PoE fault (6 of 16) was no mass outage; small recorders had no rule. | Correlation: 3 or more drops within 3 minutes, site-wide or on one recorder; every camera of a recorder with 2 or more down; the share rule kept; handed-over and opted-out cameras not counted. |
| 4 MEDIUM | "Not sent" was retried every pass, with a change-log and an audit row each time. | Per-recorder back-off: 5 minutes and a newer good reading; after 3 in a row an hour, doubling up to a day; the health line names the recorder. 24 hours of a dead path leave 7 change-log rows. |
| 5 MEDIUM | The offline clock ran through a hold, so the restart fired the moment the hold ended. | The clock starts again when a mass-outage, recorder-busy, recorder-offline or no-reading hold ends. |
| 6 MEDIUM | Turning off or opting out failed if resolving the notification failed. | The resolve runs in a savepoint, is logged on failure, and never blocks the switch or the opt-out. |
| 7 MEDIUM | A flapping camera past its daily limit escalated on every flap. | One escalation per camera in any 24 hours; later drops are a quiet history line (`repeat`). |
| 8 MEDIUM | A sent restart could end with no `nvr.write` audit row. | An audit row is written with the claim (`phase: "sent"`, `"sending"` since round 2) and another at settle (`"settled"`); housekeeping turns stale `sending` change-log rows into `unknown`, with a `"reconciled"` audit row. |
| 9 LOW | A wall-clock jump could shorten the waits or forget the limits. | Monotonic time and boot id stored per event; waits take the shorter clock, counts the union; a pass that sees a jump is held and logged; history in the future holds every pass (fail closed); the health line warns. |
| 10 LOW | A stale screen could overwrite the opt-out list. | `exclude_add` / `exclude_remove` only; sending the whole list is a 422. |
| 11 LOW | Turning it on acted on months-dead cameras first, using the site budget. | Newest drop first. The enable dialog says how many cameras are offline right now. |
| 12 LOW | "The camera is back" was announced when nobody came back. | The resolve says why: `camera_back`, `self_heal_off`, `camera_excluded`, `camera_removed`, in Hebrew and English. |
| 13 LOW | A missing `<online>` read as offline. | On the self-heal path it is `no_reading`; the generic Hikvision parser is unchanged for every other caller. |
| 14 notes | The guard-list literal, `enabled_by` to every reader, a silent cut of the stored list, the device question. | The change note names `db.py:57` and a test checks it; `enabled_by` only for `system.configure`; over the limit is a 422 and a stored list is never cut; the device question is NOT_RUN, in this note and in the enable dialog. |

The review's note that `PUT /self-heal` validates the body before the permission check is the codebase's usual FastAPI order and is
left as is.

## Re-review 2026-12-13 (round 2) and its fixes

The Fable re-review of `53f75358d` confirmed both HIGH findings fixed and found no new CRITICAL or HIGH: 3 MEDIUM and 6 LOW. The
lead decided each one (13.12); all are fixed on this branch. Its end-to-end probes RR1-RR5 asserted the faulty behaviour; they are now
real regression tests that assert the fix (`test_rereview_<finding>_...` in `tests/test_self_heal_2660.py`).

| # | Finding | Fix (lead decision) | Tests |
|---|---|---|---|
| M3 | After a gap in readings, ONE reading could restart a camera that already had an attempt (the gap rule skipped such rows), e.g. after an add-on or host restart. | The gap rule applies to every camera, whatever its attempts or state. The first pass after a process start holds every stored camera as `no_reading`, so each needs 3 fresh readings after the start. | `test_rereview_m3_after_a_gap_one_reading_never_restarts_a_camera_that_had_an_attempt` (probe RR3), `test_rereview_m3_the_first_pass_after_a_process_start_holds_every_stored_camera`, `test_state_survives_a_process_restart` (updated) |
| M1 | Cameras already dead at turn-on shared the engine's first reading time, so the correlation rule held them as a mass outage for ever: no restart, no hand-off, nobody told; half a recorder dead at turn-on blocked every later fault on it; the dialog said the opposite. | Rows created in the first pass after turn-on or a start are `seeded` and never part of the 3-minute correlation; they are judged one by one. A mass outage has an end: after 30 minutes held (both clocks) the cameras are handed over once, with ONE `camera.self_heal_mass` notification per recorder ("כמה מצלמות במקליט <שם> לא מחוברות — אין אתחול אוטומטי, נדרשת בדיקה"), no restart, no ticket; they leave the counts. When the shared fault is over, a camera still down is a single fault again. The dialog says so. | `test_rereview_m1_cameras_dead_at_turn_on_are_judged_one_by_one` (RR1), `..._a_correlated_drop_after_turn_on_is_still_one_event`, `..._half_a_recorder_dead_at_turn_on_is_handed_over_once_after_30_minutes` (RR1b; 3 of 6), `..._a_mass_hold_that_breaks_starts_its_30_minutes_again`, `..._when_the_shared_fault_ends_a_camera_still_down_is_a_single_fault`, `test_review_5_...` (updated); unit and evidence specs (dialog text) |
| M2 | A camera that dropped again inside the 24 hours after a hand-off was never followed up: no notification, no restart, for ever. | When the 24 hours of the hand-off end (both clocks) and the camera is still offline, it goes back to the normal path (clock restarted) and can be handed over again. A repeat inside the window reopens the camera's own notification quietly (no new row, no push): exactly one open notification. | `test_rereview_m2_after_the_24_hours_a_camera_still_offline_is_handed_over_again` (RR2), `test_attempts_cap_then_one_ticket_and_one_notification` (updated) |
| L1 | Readings between two passes were not seen (poller faster than the engine). | The poller keeps the last reading that said each channel is connected (`recorder_health.last_online`); such a reading after the last offline one restarts the offline clock (the simpler of the two options). | `test_rereview_l1_a_reading_between_two_passes_that_saw_the_camera_is_counted` (RR4) |
| L2 | After the wall clock went back, a reading taken before the step counted as fresh (negative age). | A reading or check more than 5 s in the future of the wall clock is `no_reading` (`channel_evidence`); `_due` and `_claim` also refuse a negative age. | `test_rereview_l2_a_reading_from_the_future_is_no_evidence` (RR5) |
| L3 | Housekeeping (and the 90-day prune) ran before the clock check; the claim did not check the clock. | The clock check runs first; a held pass prunes nothing (the `sending` reconciliation still runs). The claim refuses when the wall clock moved against the monotonic one since the plan. | `test_rereview_l3_a_held_pass_prunes_nothing_and_the_claim_checks_the_clock`, `test_rereview_l3_the_claim_stops_when_the_clock_moved_since_the_plan` |
| L4 | A database that ran an earlier 0238 keeps the old table shape. | Not supported: that build was never installed (see Migration). | - |
| L5 | A slow cascade never becomes a mass outage. | Documented as a known limit (below), bounded by the caps. | - |
| L6 | The pre-send audit said `sent`; a repeat hand-off and a clock-held pass wrote no audit row. | `phase: "sending"`; a repeat writes `camera.self_heal` `phase: "repeat"` (with `notification: reopened`); a held pass writes `camera.self_heal` `phase: "clock_held"` (denied, `clock_jump` / `clock_behind`), once per jump and once per "history ahead" hold; a return to the normal path writes `phase: "resumed"`. | `test_rereview_l6_a_held_clock_is_audited_once_per_hold`, `test_review_8_...` and `test_threshold_restart_verify_recovered` (updated) |

Existing tests that fed one reading every 10, 11, 30 or 31 minutes now feed one at most every 5 minutes (`walk`): a longer gap is a gap
in readings, and since M3 it restarts the offline clock of every camera. `test_review_3_a_partial_switch_outage_is_one_event` now drops
the six cameras after a first pass with all up (cameras down at the very first pass are `seeded`). `test_review_9_a_wall_clock_jump_...`
now expects attempt 2 two minutes later: a forward jump of the wall clock looks like a gap in the readings' own times, so the offline
clock starts again after it (fail-safe).

## Tests

All runs on the workstation, under the slot limiter, on 2026-12-13. Nothing ran against a real device.

**Round 2 (the re-review fixes, 2026-12-13)**
- `tests/test_self_heal_2660.py`: **74 passed, 0 failed** (61 functions, some parametrized). 14 are the round-2 regressions
  (`test_rereview_<finding>_...`; the probes RR1-RR5 among them, now asserting the fix). Thirteen earlier tests were updated (readings at
  most 5 minutes apart, the start hold, the mass hand-over, `phase: "sending"`); see the round-2 table above. The first run of the
  updated file gave 72 passed / 2 failed: two of my new tests expected the mass notification to stay open after two of three cameras
  came back, and the M2 test fed readings 11 minutes apart (a gap). Both tests were corrected (the engine was right: once the group is
  no longer a mass outage, the last camera is a single fault again), and a test of its own was added for that case.
- Backend lint (`scripts/gate/lint_backend.py --strict`, ruff F): 0 findings.
- Static checks: `gen_wire_types.py --check` OK (`mass_handover_min` in the limits); `wire_ratchet.py` 897 (baseline 897);
  `request_strict_ratchet.py --check` holds (144); `error_contract_inventory.py --check` holds (0); `api_inventory.py` 2007 routes,
  `contracts/` unchanged.
- Frontend light gates, all exit 0: eslint on src; `i18n_missing_keys` (the new strings have English; the overall gap of 4 and the one
  placeholder mismatch in `tickets/rfq-text` were there before); design ratchet (no count above the baseline); `unused-exports
  --enforce`; `lazy-tags-check`.
- `tests/unit-self-heal-2660.spec.ts`: **16 passed** (the new dialog lines 0 and 3 with the 30 minutes, the mass words, an English
  string with the same placeholders for every new text).
- Final run at the round-2 head (13.12 evening):
  - `tests/test_self_heal_2660.py`: **74 passed, 0 failed** (again, at the final code).
  - The tests of the directly touched modules, one run of 9 files (`test_recorder_health`, `test_recorder_health_nn6`, `test_notify_core`,
    `test_notify_sources`, `test_notify_lang_senders_2520`, `test_notify_recipient_lang_2520`, `test_i18n_sysnotes_2630`,
    `test_get_routes_read_conn` (the three new GET routes run on the read connection), `test_migrations`): **936 passed, 0 failed**.
  - Frontend, in one limiter slot: `tests/unit-self-heal-2660.spec.ts` + `tests/unit-uxfix-rtl.spec.ts` **30 passed** (16 + 14; the
    latter includes "no source line pairs a Hebrew string with U+203A"; the two `›` on this branch's lines are in comments);
    `npm run typecheck` exit 0, no TS errors; `npm run build` exit 0; `tests/evidence-self-heal-2660.spec.ts` **12 passed** (6 tests ×
    desktop and mobile, `--workers=2`, its own preview on port 4277). The turn-on test checks the new lines 0 and 3 and that no element
    of the dialog scrolls; the Hebrew screenshots (desktop and phone) show all 7 lines and both buttons without scrolling.
- NOT_RUN for this row (lead decision: the overnight release gate covers them): `gate:budget` and the broad backend groups. Not shot:
  the turn-on dialog in English (the English test covers the card, not the dialog).

**Round 1 (the review fixes)**

**Backend**
- `tests/test_self_heal_2660.py`: **60 passed** (47 functions, some parametrized; 0 failed). 22 of the functions are the review's
  regressions (`test_review_<n>_...`, one or more per finding, including the proof tests P1-P5). The rest cover:
  - the policy order and quiet-hours windows;
  - off by default;
  - threshold, restart, verify and recovery;
  - the per-camera and site caps, quiet hours, the recorder unreachable / stale / disabled, the writes switch off, Provision unsupported,
    mass outage, playback and export holds, the manual-restart window;
  - a refused command, a command that never left, an unknown outcome;
  - one ticket and one notification, dedupe with an open `camera.offline` rule ticket, the tickets module off, no department;
  - opt-out, turning off, state across a restart, one pass at a time (busy and a threaded race);
  - the settings API validation and confirmation, permissions with denied cases and their audit, history paging and scope, the health
    line.
  The adapter is a fake Hikvision NVR (`httpx.MockTransport`) with a hook that changes the world while a request is "on the wire", plus
  a fake clock with a separate monotonic clock (`jump()` moves the wall clock only).
- The related suites after the review fixes (40 files: camera and bulk reboot, Frigate, Provision-ISR and the Provision push / v2
  adapters, the recorder adapter write path, recorder alert links, wire recorders, singletons, routers table, i18n, notify and the
  recipient-language senders, wire, migrations, janitor, request strictness, error contract, health, module health, recorder health,
  ticket rules, release check):
  - **972 passed, 4 failed**;
  - two failures were real: the new refusal text "the same camera both added and removed" had no English. Fixed in
    `error_text_en.json`; the two i18n files then gave **17 passed**;
  - the other two are expected on this branch alone: `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final`
    and `test_release_check::test_repository_is_release_consistent` ("migrations contiguous"). 0238 sits after 0234-0237, which are on
    the 2.64 train and the RECORDING-CERT-2650 branch, not here. They pass once the train holds all of them (the lead's plan: 0237
    RECORDING-CERT-2650, 0238 this row, 0239 ALARM-PROCEDURE-2660).
  - The `ChannelReading.stated` field (default `True`) changed no other adapter's result: the Frigate and Provision suites pass.
- Before the review (for the record): run 1 of 33 files gave 832 passed / 7 failed, fixed in `7f70c21d3`; the rerun of 10 files gave
  300 passed / 2 failed (the same two contiguity checks).
- Static checks after the review fixes:
  - `api_inventory.py`: 2007 routes, inventory unchanged;
  - `request_strict_ratchet.py --check`: holds, 144;
  - `error_contract_inventory.py --check`: holds, 0;
  - `gen_wire_types.py`: regenerated `wire-self-heal.ts` (3 hold reasons, the limits, `offline_now`); `--check` OK;
  - `wire_ratchet.py`: 897 unmodelled (baseline 897).

**Frontend**

After the review fixes:
- light gates, all exit 0: eslint on src; `i18n_missing_keys` (no gap in the components pack; the overall gap of 4 was there before);
  design ratchet (no count above the baseline); `unused-exports --enforce`; `lazy-tags-check`;
- `npm run build` (tsc on src and the vite build): exit 0. `npm run typecheck` (tests and scripts): exit 0, no TS errors.
- `tests/unit-self-heal-2660.spec.ts`: **16 passed** (two new tests: the draft is sent as added / removed cameras; a repeat hand-over
  and the new waits have their own words; the turn-on question now has 7 lines, with the offline-now count and "not yet verified on a
  real recorder").
- `tests/evidence-self-heal-2660.spec.ts`: **12 passed** (6 tests × desktop and mobile). The turn-on test checks the offline-now count
  and the "not verified" line; the draft test checks that the opted-out cameras are sent as `exclude_add` / `exclude_remove`.
  It refreshed the 20 screenshots. The 7-line confirmation fits without scrolling on desktop and on the phone, with the focus on cancel.
- `gate:budget`: OK.

Before the review (for the record):
- `npm run build` (tsc on src and the vite build): exit 0. `npm run typecheck` (tests and scripts): exit 0, no TS errors.
- `tests/unit-self-heal-2660.spec.ts`: **14 passed**. It covers:
  - the wording, states, field checks and confirmation lines;
  - an English string for every key, with the same placeholders and no Hebrew;
  - placement: Settings › health, and the camera drawer;
  - the controlled switch with the focus on cancel, no inner scrolling, no hand-built switch.
- `tests/evidence-self-heal-2660.spec.ts`: **12 passed** (6 tests × desktop and mobile). The six tests:
  - ready, with "עוד" and no inner scrollers or page errors;
  - turning on with confirm and cancel, then off;
  - the draft and its field checks;
  - read-only, and Provision;
  - loading and error;
  - English (LTR).
  It wrote 20 screenshots (desktop and mobile; RTL and English; loading, empty, error and ready).
- Light gates:
  - eslint on src: 0 errors;
  - `i18n_missing_keys`: no gap in the components pack (the overall gap of 4 was there before);
  - design ratchet: no count above the baseline;
  - `unused-exports --enforce`: OK;
  - `lazy-tags-check`: OK;
  - `gate:budget`: OK;
  - `impeccable detect` on the new components: no findings.
- NOT_RUN:
  - the Linux pixel suite on the runner (no runner in this task);
  - any real recorder or camera.

## Decisions (the ideas page left them to the recommendation)

1. **The daily cap is a rolling 24 hours**, not a calendar day, so there is no burst at midnight.
2. **A refused command escalates at once.** A command that never left counts nothing and holds with the recorder's reason.
3. **The ticket needs a department chosen in the setting.** Without one, only the notification goes out. The history says why, and the
   health line warns.
4. **Mass outage** (changed by both reviews): 3 or more drops within 3 minutes, on the site or on one recorder (cameras `seeded` at
   turn-on or at a start are not part of this rule); every camera of a recorder with 2 or more down; or 3 or more and at least half
   of a recorder's cameras. Handed-over and opted-out cameras are not counted. Nothing is restarted; when it ends every camera's
   offline clock starts again; after 30 minutes held it is handed over once per recorder (lead decision, 13.12).
5. **The HA power-socket restart** from the ideas page (a camera on a smart plug) is not in this slice.
6. **Provision-ISR is "not supported"**, because its API has no per-channel restart (BULK-REBOOT-2631).

## Lab test plan (approved by the owner 2026-12-13, NOT RUN yet)

The owner approved one lab test of the automatic restart. It runs only on a camera that is **already offline**, or one **the owner
disconnects himself**; we never cut a camera, a cable or a PoE port. Nothing in this row ran on any site. The test answers the open
device question: does a Hikvision recorder pass a restart to a camera it reports as disconnected?

**Before**
1. Install the build that carries this branch on the site the owner names. Note the recorder, the camera and its channel, privately; no
   address or serial goes into the repository.
2. Check that the recorder's switch "אפשר שינויי הגדרות ב־NVR" is on, and that the recorder health poller runs every 60 s (the default).
3. In Settings › health › "מצלמה שנפלה חוזרת לבד", before turning it on:
   - opt out every other camera of the site, so only the test camera can be restarted;
   - set offline 5 min, verify 5 min, 1 restart per camera in 24 hours, 1 per hour on the site, quiet hours off;
   - pick a ticket department, or leave the tickets module as it is (without one, only the notification goes out);
   - save, so the opt-outs are stored before the switch is turned on.
4. The camera must show as disconnected in the recorder's own answer: the health page shows the channel not connected. A channel the
   recorder says nothing about is never acted on.

**Run**
5. Turn the switch on and answer the confirmation (it says how many cameras are offline now: expect 1).
6. Watch, without touching anything:
   - the card's "מה המערכת ניסתה לבד" and the camera's line in its settings drawer;
   - the health line `self_heal`;
   - the NVR change log (`nvr_changes`, kind `camera_reboot`) and the audit log.
7. Expected timeline: three readings showing the camera offline over at least 5 minutes, then **one** restart command ("אתחול אוטומטי ·
   ניסיון 1"). Its result tells us the answer:
   - `sent`: the recorder accepted it. 5 minutes later the camera is either back ("המצלמה חזרה") or not ("לא חזרה אחרי האתחול"); with
     1 restart a day, a camera that is not back is handed over at once, with one notification and at most one ticket;
   - `refused`: the recorder rejected a restart to a disconnected camera. The camera is handed over at once. Record the recorder's
     status code and sub-status from the change-log row;
   - `unknown` / `timeout`: the answer was lost. It counts as the one attempt; record it, and do not repeat it the same day.
8. If the owner reconnects the camera during the wait, the history says it came back, and the notification (if any) resolves as
   `camera_back`.

**Stop (any of these, at any moment, takes effect at once)**
- turn the switch off: nothing more is sent, the live state is forgotten, and an open notification resolves as `self_heal_off`;
- opt the camera out in its drawer: it resolves as `camera_excluded`;
- turn the recorder's NVR-changes switch off: the next claim holds with `writes_off`.
At the end, turn the switch off, and put the other cameras back only if the owner asks for it.

**Expected audit lines** (audit log, in order)
1. `self_heal.settings`, allowed: `changed` lists the limits and `excluded`, with the new values and the counts `excluded_count` /
   `excluded_added`.
2. `self_heal.settings`, allowed, `enabled: true`, `previous_enabled: false` (only after the confirmation; without it the request is
   refused with `confirm_required`, and that refusal is audited too).
3. `nvr.write`, allowed, `phase: "sending"`, `self_heal: true`, the change id, the path, `attempt: 1`, `enabled_by`: written in the same
   transaction as the change-log row, before the request.
4. `nvr.write`, `phase: "settled"`, with the result: allowed for `sent` / `timeout` / `unknown`, denied for `refused` / `not_sent`.
5. `camera.self_heal`, `phase: "reboot"`, the same result and change id.
6. Then either `camera.self_heal` `phase: "recovered"`, or `camera.self_heal` `phase: "escalated"`, with the ticket outcome.
7. `self_heal.settings`, allowed, `enabled: false`, when the switch is turned off.
A `sending` change-log row that stays after the run is a fault: housekeeping turns it into `unknown`, with an `nvr.write`
`phase: "reconciled"` line. Report it.

**Record afterwards:** the result, the times of the three readings and of the command, the change-log row's status and any sub-status,
and whether the camera came back. Those go in this note and in the registry row's evidence, with no address, serial or MAC.

## Not done / known limits

- **NOT_RUN, device question:** whether a Hikvision recorder passes a restart to a camera it itself reports as disconnected. If it
  does not, the command is refused or fails and the camera is handed over at once (a refused command escalates). The owner approved
  the lab test above (2026-12-13); it has not run, so the answer is still open, and the enable dialog says "not yet verified on a real
  recorder".
- NOT_RUN: everything against a real recorder or camera. The restart request is the CAMERA-REBOOT-2407 one, verified against fakes
  only here. A lab check needs the owner's task-specific approval.
- Back-off and history after a process restart: the boot id comes from Linux `boot_id`; elsewhere (the Windows workstation) it is
  per process, so after a restart there the monotonic window falls back to the wall clock.
- "In use" is known only inside this process: the playback registry and export jobs. A person watching the recorder's own UI is not
  seen.
- A `camera.offline` ticket rule that fires *after* the engine opened its own ticket opens its own ticket, because the rule engine
  dedupes by its own key. Before that, the engine absorbs into the rule's ticket.
- Found, not changed here (a shared component, there before this row): in English (LTR), the checked `sw-toggle` thumb was drawn
  outside its track on the left (`:host-context([dir='ltr'][checked])` never matches, because `[checked]` is on the host, not on an
  ancestor). **Fixed in the 2.64 train by SW-TOGGLE-LTR-2640**; this branch, cut before it, still shows it.
- The Linux pixel baselines of the Settings › health tab may need a runner refresh. The card is new on that tab, so a page baseline
  that shows the whole tab will differ.
- **Known limit, a slow cascade** (re-review L5, documented, not changed): cameras that fail one after another more than 3 minutes
  apart (a PoE supply that is dying) are never one event. Each is restarted up to `attempts_per_day` times and handed over, and the
  handed-over ones leave the share rule's counts, so it never fires. The caps bound it: with the defaults, 16 such cameras on one
  recorder get at most 32 restarts, at most 4 an hour, and each is handed over with its own notification. A wider rule ("5 or more
  hand-offs on one recorder in 24 hours: stop and say so") is a candidate for a later version.
- A wall-clock jump forward looks like a gap in readings (their own times jump), so the offline clock starts again after it: a restart
  waits up to `offline_min` longer. Fail-safe, by design.
- After a mass hand-over the cameras of that group wait until the shared fault is over or they come back; a group that stays down for
  good stays handed over (one open notification), and nothing restarts it.

## CHANGELOG (DRAFT, for the 2.64.0 section)

- מצלמה שנפלה חוזרת לבד: בהגדרות › בריאות ועבודות יש הגדרה חדשה, כבויה כברירת מחדל. כשמפעילים אותה (מנהל מערכת עם הרשאת אתחול מצלמות, אחרי אישור), מצלמה שהמקליט מדווח שהיא מנותקת יותר מ־10 דקות מקבלת פקודת אתחול דרך המקליט. המערכת ממתינה 10 דקות ובודקת אם המצלמה חזרה. עד 2 אתחולים למצלמה ב־24 שעות, ועד 4 באתר בשעה. כל המספרים ניתנים לשינוי. אין אתחול כשהמקליט לא זמין, כשכמה מצלמות נפלו יחד (אז נשלחת אחרי 30 דקות התראה אחת למקליט), בשעות שקטות, בזמן צפייה בהקלטה או ייצוא, או כשהמתג „אפשר שינויי הגדרות ב־NVR” כבוי. אפשר להוציא מצלמה מהאתחול האוטומטי. אם האתחול לא עזר, נשלחת התראה אחת, ואם מודול הקריאות פעיל ונבחרה מחלקה נפתחת קריאת שירות אחת (או שמתווסף עדכון לקריאה פתוחה על המצלמה). „מה המערכת ניסתה לבד” מציג כל ניסיון, וכל פקודה נרשמת ביומן השינויים ובאודיט. במקליטי Provision-ISR האפשרות אינה נתמכת. - A dropped camera comes back by itself: Settings › health has a new setting, off by default. Once turned on (a system administrator with the camera-restart permission, after a confirmation), a camera that the recorder reports disconnected for more than 10 minutes gets a restart command through the recorder. The system waits 10 minutes and checks whether it came back. There are up to 2 restarts per camera in 24 hours and up to 4 per hour on the site; every number can be changed. There is no restart while the recorder is unreachable, when several cameras dropped together (then one notification per recorder after 30 minutes), in quiet hours, while recordings are watched or exported, or while "Allow setting changes on the NVR" is off. A camera can be left out. If the restart did not help, one notification goes out, and, when the tickets module is on and a department is chosen, one service ticket is opened (or an update is added to an open ticket on that camera). "What the system tried by itself" lists every attempt, and every command is recorded in the change log and the audit. Not supported on Provision-ISR recorders.
- API: `GET`/`PUT /api/v1/self-heal` (the opt-out list changes by `exclude_add` / `exclude_remove`), `GET /api/v1/self-heal/history`, `GET`/`PUT /api/v1/cameras/{id}/self-heal` (new). Notification sources `camera.self_heal` and `camera.self_heal_mass`. Health check `self_heal`. Migration 0238.

## Rollback

Revert the branch's commits. The two tables can stay; they are read by nothing else. To drop them:
`DROP TABLE self_heal_events; DROP TABLE self_heal_cameras;` and delete the `self_heal.settings` row. Turning the setting off stops every
action at once without a rollback.
