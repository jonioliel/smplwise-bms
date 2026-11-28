# DEEP-REVIEW-2571-CORE-DATA-RELEASE - third deep review pass, area 2 (id prefix `CD3`)

Reviewed tree: `39135709a` (release/2570-train with all 2.57 rows; read-only detached worktree). Two jobs: (1) the 2.57 changes of
this area (`git diff 6ea807b2e..39135709a`): FIX-GATE-2570, FIX-CORE-DATA-2570, FIX-CORE2-2570; (2) the "still not covered" list of
`DEEP-REVIEW-2570-CORE-DATA-RELEASE.md`. Findings of the 2560 / 2570 reports are not repeated.

Method: the gate engine and its wrappers were read end to end by the reviewer (`release_gate.py` changed hunks with their callers,
`release_gate2.sh`, `gate_release.sh`, `gate2_select.py`, `gate2/select_tests.py`, `gate_entry.py`, `gate2_verdict.py`,
`engine_sync.py` check path, `nightly_tests.sh`, `fixture_lane.sh`, `addon_build_check.sh` build step, `release_check.py` base rule,
Dockerfile / build.yaml / config.yaml). The product-code rows (FIX-CORE-DATA, FIX-CORE2) and the schedule / automation ground of the
"still not covered" list were read by two read-only helper reviewers; every helper finding taken in was spot-checked against the
code at the lines named where marked "helper, spot-checked"; the ones marked "helper" only were not re-read line by line.

**For the lead, before the 2.57 gate: CD3-01 is a gate fail-open in the engine being installed tonight** (`--resume` skips the new
product-requirements check and reuses backend results measured on the unpinned environment). Until fixed: never use `--resume`
after a `requirements` failure or after any change of the runner's venv (delete `gate_<tag>_<sha>.checkpoint.json` or run without
`--resume`). CD3-04: install `gate2_select.py` and `gate_entry.py` together with `release_gate.py` - their drift is only a warning.

## 1. Summary

| Id | Severity | State | Title | file:line (at `39135709a`) |
|---|---|---|---|---|
| CD3-01 | high | CONFIRMED (read end to end, not executed) | `--resume` reuses the backend unit and skips `product_requirements_check`: a run that was red only for a missing / differing product requirement turns green on resume, with backend results taken on the wrong versions | `scripts/gate/release_gate.py:3103-3107`, `:3113-3114`, `:875-921`, `:470-484`; `scripts/gate/release_gate2.sh:59` |
| CD3-02 | medium | CONFIRMED (pure-Python check) | The `--after` anchor accepts a red run whose hard failures the targeted run never re-checks: `visual-run` (2.57 made a crashed visual job one - a regression of the re-check) and the spec `lint` | `scripts/gate/gate_entry.py:278-281`; `scripts/gate/gate2_select.py:309-332`, `:381-391`; `scripts/gate/release_gate.py:2463-2469`, `:510-519`; `release_gate2.sh:232-233` |
| CD3-03 | medium | CONFIRMED (pure-Python check) | `judge_nightly` calls a nightly "red only through quarantined tests" when it also has a count-drop, `requirements`, tsc, build-check or `visual-run` failure - selection and the anchor then trust it | `scripts/gate/gate_entry.py:108-130` |
| CD3-04 | medium | CONFIRMED | The engine drift check refuses only for `release_gate.py`; `gate2_select.py` / `gate_entry.py` (the whole CD2-01 fix) may be the old files with a warning line | `scripts/gate/engine_sync.py:68-82`, `:139-141` |
| CD3-05 | medium | CONFIRMED (coverage regression) | Since the Dockerfile default changed, no gate step builds the image the way a current Supervisor does (no `BUILD_FROM`): the gate builds from build.yaml's amd64 name only; the arm64 check is nightly, main only, report only | `scripts/gate/addon_build_check.sh:8-9`, `:205-235`; `smplwise_vms/Dockerfile:5`; `scripts/gate/nightly_tests.sh:343-345` |
| CD3-06 | low | CONFIRMED | The quarantine re-run that falls back to the full tier (`NothingToRerun`, or `after.full`) runs under the fixed 1800 s limit: always red by time-out, the engine believing it has the first run's budget | `scripts/gate/release_gate2.sh:262-263`; `gate2_select.py:413-417` |
| CD3-07 | low | CONFIRMED | A `requirements` failure does not stop the gate: the full run continues for hours on the wrong versions (the change note says "red at once") | `release_gate.py:3113-3125` |
| CD3-08 | low | CONFIRMED | A run with `GATE_SKIP_DEV=1` (`nightly_tests.sh --no-dev`) is a "full" green run for `tagcheck`, `decide` and the anchor | `scripts/gate/gate_budget.py:55-57`; `gate_entry.py:150-158`, `:268-276`; `nightly_tests.sh:262` |
| CD3-09 | low | CONFIRMED | `fixture_lane.sh` exits 0 when it did not run (gate lock / tests lock busy) | `scripts/gate/fixture_lane.sh:44`, `:49` |
| CD3-10 | low | CONFIRMED | `--after <report>` on the report's own sha: the wrapper renames the report before the engine reads it; the selection fails and the full tier runs without saying why up front | `release_gate2.sh:243`, `:247-250`; `gate2/select_tests.py:30-33` |
| CD3-11 | medium | CONFIRMED (helper, spot-checked) | A connect snapshot queued behind old frames that fails on the worker is lost silently; the session stays connected and fresh | `services/ha_sync.py:1395`, `:915`, `:922-928`; `services/ha_state_worker.py` (`_run`) |
| CD3-12 | low | CONFIRMED (helper, spot-checked) | CD2-12 residual: `_record` leaves the live set before the outcome is written; the sweep can fail a mail that was just sent | `services/notify_email.py:695-699` |
| CD3-13 | low | CONFIRMED (helper) | A digest job that raises releases rows that already have a live retry job: shown failed, then sent | `services/notify_email.py:787`, `:847` |
| CD3-14 | low | CONFIRMED (helper) | CD2-17 residual: the host is resolved for the check and again by smtplib (rebinding); the DNS call is outside the deadline; `::ffff:127.0.0.1` passes on Python 3.12 | `services/notify_email.py:192-208`, `:583-587` |
| CD3-15 | low | CONFIRMED (helper, spot-checked) | CD2-15 incomplete: with the report switch off the planned rows are kept, not settled; switching it on later sends the old month | `services/insights_delivery.py:520-521` |
| CD3-16 | low | PLAUSIBLE (helper) | CD2-14 side effect: a digest to 4+ addresses needs an almost empty window and can starve until `MAX_HOLD_S`, then is dropped | `services/notify_email.py:647`, `:880` |
| CD3-17 | low | CONFIRMED (helper) | CD2-21 residual: the interrupted / timed-out alias write is reported `not_attempted` / `failed` though it may have landed; `http.client.HTTPException` still aborts without a report | `scripts/migrate_legacy.py:233-238` |
| CD3-18 | low | PLAUSIBLE (helper) | CD-05: a legitimate compressed outer archive is counted 2-3 times against the walk budget (rewind) | `services/legacy_source.py:208`, `:236` |
| CD3-19 | high | CONFIRMED in Arx (helper, spot-checked); the bridge lines per the helper; HA effect PLAUSIBLE | A service step with both `target` and a top-level `entity_id` is judged on the `target` entity while Home Assistant acts on `entity_id` | `services/automation_model.py:604-615`; `custom_components/smplwise_bridge/config_policy.py:508-518`, `:747` |
| CD3-20 | high | CONFIRMED (helper, spot-checked) | A sensitive locked step (disarm with a stored code, `lock.open`, `alarm_trigger`, ...) needs no grant on run - only a confirmation | `services/automation_scope.py:364-365`, `:656-657`, `:692-693`, `:510-511` |
| CD3-21 | high | CONFIRMED (helper, spot-checked) | Save, enable and schedules never apply the transitive closure: a trigger the author controls reaches a script / scene that disarms or unlocks without the grant | `services/automation_scope.py:711-715`; `services/automation_ops.py:1030`; `services/schedule_view.py:404-405` |
| CD3-22 | medium | CONFIRMED (helper, spot-checked) | Arming with bypass needs only `alarm.arm` in schedules and scene members (manual control needs `alarm.bypass`) | `services/schedule_view.py:567-568`; `services/automation_scope.py:660`; vs `services/ha_bridge.py:304-307` |
| CD3-23 | low | PLAUSIBLE (helper) | `legacy_import._manual` compares `untilIso` as a string: right only for a UTC `Z` stamp; the numeric `until` is dropped by the reader | `services/legacy_import.py:318-319`; `services/legacy_source.py:563` |
| CD3-24 | low | CONFIRMED (helper) | Copy / restore is create-live-then-disable (a live window, and live for good when the second call fails); door-layer switches are not a sensitive class in automations; schedule text arguments validated stripped, sent unstripped | `services/automation_ops.py:653-658`; `services/automation_scope.py:203-213`; `services/schedule_policy.py:457-466` |

Paths under `services/` are relative to `smplwise_vms/backend/smplwise/`. Counts: critical 0, high 4, medium 6, low 14.

## 2. Findings

### CD3-01 (high) - `--resume` drops the product-requirements check

`main()` decides `backend_resumed = ... ckpt_reusable("backend", bsig)` (`release_gate.py:3103-3104`) and runs
`product_requirements_check` only `if TIER in ("M", "L") and not SKIP_BACKEND and not backend_resumed` (`:3113-3114`). The check's
`count("requirements", "fail")` / `item(...)` calls are outside every `Recording`, so they are in no checkpoint unit; the backend
unit (`Recording("backend", bsig)` around `backend_finish`) is `clean` when the shards passed. `bsig` holds only the file list.
`release_gate2.sh --resume` exports `GATE_RESUME=1`; the checkpoint file is not moved by the wrapper (only json / md / selection).

Scenario (likely tonight: the change note itself expects the first 2.57 gate to be red until the pinned install): run 1 is red only
through `requirements` (versions differ), the backend shards pass on the unpinned set. The lead installs the pinned set (or not)
and re-runs the same sha with `--resume` to save two hours. The backend unit is merged from the checkpoint, the requirements check
is skipped, no `requirements` count exists, `compute_verdict` says pass. The gate is green although (a) the check never ran in
this run and (b) no backend test ran on the pinned versions. The same holds for a `requirements` "not installed" failure.

Not executed (it needs a real engine run); decided by reading the three places above with their callers.

Fix: run `product_requirements_check` on every run that counts the backend (resumed or not), and put a digest of its result (the
installed versions) into `bsig` so a changed environment invalidates the backend unit. Until then: no `--resume` after a
`requirements` failure or a venv change.

### CD3-02 (medium) - the `--after` anchor accepts hard failures the targeted run drops

`full_run_completed` rejects only `gate`, `baseline`, `requirements` and file-less process failures (`gate_entry.py:278-289`). A red
full run with a `visual-run` FAIL (the blocking visual step did not run: preview did not start, no results, or - new in 2.57 - the
visual pool job crashed, `release_gate.py:2466-2468`) or a `lint` FAIL (spec lint) is a valid anchor when it is the `--after`
report. `failed_files` ignores both (`visual-run` is no test category and has no files; a `lint` item only selects the spec). In
the targeted run `visual_decision` answers `skip` for a fix that touches no `frontend/src` (base = the report's sha), so
`release_gate2.sh:232` passes `--no-visual`; the spec lint diffs added specs against `SELECT_BASE` = the report's sha
(`release_gate.py:517`, `release_gate2.sh:233`), so the spec that failed the lint is no longer "new".

Result: red run (visual step never ran + one stale test) -> test-only fix -> `--after` -> green; the blocking visual matrix ran in
no run of the release. Before 2.57 a crashed visual job was a `visual` item named `visual`, which kept the visual step on in the
targeted run; it is now dropped (regression of that path). `gate2_verdict` prints "run the gate again" for a hard failure, but
nothing enforces it.

Confirmed with a scratch script (workstation, pure functions): `full_run_completed(doc, is_after=True)` -> `(True, 'complete')`,
`failed_files` -> no visual, `visual_decision` -> `skip`, for `visual-run` and `lint`.

Fix: in `full_run_completed` reject every FAIL of a category the targeted run does not always re-run (at least `visual-run`,
`lint`); or make `failed_files` turn `visual-run` into "visual: run" and keep the lint base at the release base.

### CD3-03 (medium) - a nightly with a hard failure and one quarantined test is "explained"

`judge_nightly` (`gate_entry.py:108-130`): `hard` = category `gate` only; `fails` = test categories. With `real == []` and
`expl != []` the state is `explained`, `ok = True`, whatever else failed. A nightly red through `baseline` (the suite lost tests),
`requirements` (new in 2.57; FIX-GATE-2570 added it to `full_run_completed` only), `tsc`, `release_check`, `addon_build`,
`fe_static` or `visual-run`, plus one quarantined test, is reported "red only through 1 quarantined test(s)": `decide` selects
by change, `gate_release.sh` adds `--accept-stale-nightly`, and `anchor_check` takes it as "nightly explained".

Confirmed with the same scratch script for `requirements`, `baseline`, `visual-run`, `tsc`, `release_check`.

Fix: `hard` = every FAIL whose category is not a test category; any -> `broken` / `red`.

### CD3-04 (medium) - a partial engine install leaves CD2-01 open with a warning

`CHECK_RELEASE` (`engine_sync.py:68-82`) marks only `release_gate.py` strict. `gate2_select.py` (reads `files`, `NothingToRerun`),
`gate_entry.py` (the anchor rules, Q1 a) and `gate2/select_tests.py` are non-strict: drift prints `WARNING drift` and the gate
runs. The change note says mixed versions "stay safe: the old selector ignores `files` (the old behaviour)" - the old behaviour is
CD2-01 itself. `selftest_gate_trust.py` is not in the check at all.

Fix: make `gate2_select.py`, `gate_entry.py`, `gate2_verdict.py`, `gate2/select_tests.py` and `release_gate2.sh` strict.

### CD3-05 (medium) - the gate no longer builds what a current Supervisor builds

FIX-CORE2-2570 changed the Dockerfile default to `ghcr.io/home-assistant/base-python:3.12-alpine3.22`. As far as reading goes this
is right for both generations: a Supervisor that passes no `BUILD_FROM` resolves the multi-arch name to the host's platform
(amd64 or arm64); an older Supervisor still passes build.yaml's per-arch name and never sees the default; `release_check.py` keeps
the default's tag equal to build.yaml's; nothing in the Dockerfile depends on `BUILD_ARCH`.

The gap: `addon_build_check.sh` still builds with `--build-arg BUILD_FROM=<build.yaml amd64>` (`:205-235`); its header still says
the default "is the same string" (`:8-9`), which is no longer true. So the image name every current Supervisor - the lab included -
actually pulls is checked only by a regular expression in `release_check.py` and by the nightly's report-only line on main, i.e.
after the release. If the multi-arch tag is missing, moved or differs from the per-arch images, the add-on fails to build on every
current installation with a green gate. Before the change the gate's amd64 build was the current-Supervisor amd64 build.

Not proven here (no docker, no registry call in a read-only review): the aarch64 build itself and the content of the multi-arch
tag; FIX-CORE2's note records the two digests as equal to the per-arch images on 28.11.

Fix: `addon_build_check.sh` builds once with NO `BUILD_FROM` (the default) - or both ways - and the gate (not only the nightly)
runs the `imagetools inspect` platform check of the default base; correct the header.

### CD3-06 (low) - the full-tier fallback of the quarantine re-run cannot finish

`release_gate2.sh:262-263` runs the re-run under `timeout -k 30 1800` with the first run's `GATE_TOTAL_SECS` still exported. When
`rerun_only_selection` raises `NothingToRerun` (-> the engine's full tier) or `after.full` makes a side full, a full tier is
started with 30 minutes; the engine plans for its larger budget and is killed. Red (fail closed), but the announced "runs the
full tier" can never pass. Fix: give that case the full limit, or stop with "run a full gate".

### CD3-07 (low) - a requirements failure does not stop the run

`product_requirements_check` only counts a failure; the shards and the whole Playwright pool then run to the end on the wrong
versions. The change note's "red at once" is the verdict, not the run time. Fix: `hard_fail` and stop before the shards (or say
so); this also removes the temptation of CD3-01.

### CD3-08 (low) - `--no-dev` runs count as full

`mode_of` is `select` only when files were dropped by a selection. A nightly started with `--no-dev` (`GATE_SKIP_DEV=1`) has no
`dev` category, verdict pass, mode full: `tag_ok`, `decide` and `anchor_check` accept it. Fix: write the skipped categories into
the report and reject such a run in the three places.

### CD3-09 (low) - the fixture lane's "NOT RUN" is exit 0

`fixture_lane.sh:44` and `:49` print "NOT RUN" and `exit 0`. A caller that reads the exit code takes it for a pass. Fix: exit 3.

### CD3-10 (low) - `--after` on the same sha

`GATE2_AFTER_REPORT` is the resolved path of the report (`:243`); when the head is the report's own sha the wrapper then renames
`gate_<tag>_<sha>.json` to `.pre-gate2.json` (`:247-250`). The shim's `failed_files` raises, the engine runs the full tier
("selection error"). Fail closed; the anchor line printed before still says the targeted run is fine. Fix: point the variable at
the renamed copy.

### CD3-11 (medium) - a failed connect-snapshot job is lost (helper, spot-checked)

On the slow path the session submits `apply_connect_snapshot` (`ha_sync.py:1395`) and sets `STATE.connected = True` without
waiting. In the job `_busy_retry(_write)` (`:915`) raises after its busy attempts (the slow path is taken exactly when the
database is contended); per the helper the worker's `_run` counts `failed` and logs. `last_snapshot_at` is never set (it is set
only after the store, `:925`), no `structure_changed` goes out, nothing retries; entities are served `fresh`. Only the periodic
reconcile repairs states (it can be switched off and never brings back a tombstoned entity). In 2.56 the store was awaited inside
`on_ready`, so a failure ended the session and the reconnect re-read everything. Fix: catch in the job and re-submit a bounded
number of times or close the session; keep a `snapshot_pending` flag out of `fresh` and into the health report. The new test
covers the success path only.

### CD3-12 .. CD3-18 (low) - residuals of the e-mail, report, legacy fixes (helper)

- **CD3-12** `_record` discards the ids from `_LIVE` before `record_outcome` writes (`notify_email.py:695-699`); the orphan sweep,
  between the two, matches `WHERE status = 'queued'` and writes `failed / interrupted` plus a `delivery_failed` event; the worker
  then writes `sent`. Fix: discard after the write for final statuses.
- **CD3-13** `_job_failed` removes every id of a digest (`:787`, `:847`), also those already handed to a live retry `MailJob`;
  the sweep fails them, the job later sends. Fix: drop ids from the job as they are handed on.
- **CD3-14** `refused_target` resolves, `smtplib` resolves again (`:583-587`): a TTL-0 name passes the check and connects to
  loopback; `getaddrinfo` is outside `TEST_DEADLINE_S`; `::ffff:127.0.0.1` is not `is_loopback` on 3.12 (`:205-208`); the refusal
  is shown as "invalid message". Administrator-only. Fix: connect to the vetted address, own detail code, unwrap mapped addresses.
- **CD3-15** `insights_delivery.py:520-521`: with `SW_REPORT` off `rows = []` and the rows stay `queued / held / retry`;
  `_still_wanted` is not reached. Switch the report on two months later and the old month is sent - what CD2-15 was to end.
  Fix: settle them `skipped / report_off`.
- **CD3-16** (PLAUSIBLE) with `MAX_MAILS_PER_MIN = 6` a digest to 4-10 addresses needs an (almost) empty window
  (`GATE.allow(len(fresh))`, `:880`); a steady stream of notifications or escalations (`force`) keeps it waiting until
  `MAX_HOLD_S`, then the held rows are `skipped / rate_limited`. Fix: reserve the window for a waiting digest.
- **CD3-17** `migrate_legacy.py:233-238`: Ctrl+C during the PATCH of camera i marks i `not_attempted`; a time-out after the
  request left is `failed`; both may have been applied. `http.client.HTTPException` is no `OSError`: traceback, no report.
  Fix: `unknown` for the in-flight row, catch it, re-read the alias.
- **CD3-18** (PLAUSIBLE) `legacy_source.py:208`: a backward seek re-opens the stream and the bytes are counted again; a
  real `.tar.gz` that unpacks to more than about 170-250 MB is refused `too_large_unpacked` (2.56 read it). HA's own backups
  have a plain outer TAR. Detection by magic bytes only (`:236`).

### CD3-19 (high) - `target` and top-level `entity_id` together (helper, spot-checked)

`automation_model.py:604-615` allows the keys `action, service, target, data, entity_id` together and reads the ids from `target`
when it is present (`elif "entity_id"`); the top-level `entity_id` is neither read nor validated. Per the helper the bridge's twin
does the same (`config_policy.py:508-518`, `step_targets` `:747`; not re-read here). Home Assistant's service-call preparation
writes the top-level `entity_id` into the target after reading `target`, so the top-level key wins (from knowledge of HA core; not
run here - the HA effect stays PLAUSIBLE). A delegated, floor-scoped user with the code view saves `{"action": "lock.unlock",
"target": {"entity_id": ["lock.mine"]}, "entity_id": "lock.other"}`: scope, grants, the sensitive flag, door guards and the
sentence are computed for `lock.mine`; HA unlocks `lock.other` (or `all`). Per the helper `emit_block` returns the stored raw
untouched, so the save is "builder expressible" and needs no HA admin. Fix: in both parsers lock the block when both keys are
present; a drift test.

### CD3-20 (high) - sensitive locked steps need no grant (helper, spot-checked)

A step the builder cannot type (`alarm_disarm` with `data.code`, `lock.open`, `alarm_arm_vacation`, `alarm_arm_custom_bypass`,
`alarm_trigger`) becomes a locked block; `facts_of` records it as `{"action": None, "entity_id": "", "role": "locked", "sens":
"locked"}` (`automation_scope.py:364-365`). `grant_reasons` skips every step whose role is not `device` (`:656-657`),
`control_reasons` skips alarm panels (`:692-693`), `run_closure` puts nested locked steps into the confirmation only (`:510-511`),
and the schedules' "lowering" test reads `action`, which is None. A user with `script.run` (or `automation.manage`) and
`alarm.view`, without `alarm.disarm`, runs an HA-authored "disarm on arrival" script from the automations screen or its tile: one
confirmation, no grant, no remote-channel rule, no step-up; the panel disarms with the stored code. FIX-AUTOMATION2-2570 covers
typed steps only. Fix: give a locked block whose raw service is sensitive a real step per static target (`lock.open` ->
`door.unlock`, bypass -> `alarm.bypass`); no static target = the unknown rule.

### CD3-21 (high) - save / enable / schedule ignore the transitive closure (helper, spot-checked)

`closure_reasons` is called only by `run_automation`, `run_script` and the tile route. `change_reasons`
(`automation_scope.py:711-715`) checks the item's own steps; a called script / scene adds targets only, and alarm panels are
skipped by the control check; `set_enabled` (`automation_ops.py:1030`) uses `run_reasons`. A user with `automation.manage` on
the floor and control of one light, without `alarm.disarm`, builds in the plain builder: trigger = that light, action =
`script.turn_on` of an existing disarming script (or `scene.turn_on`, `automation.trigger`). The save passes with
`sensitive: false`; toggling the light disarms. The human "run now" of the same item is refused since 2.57 - one indirection
bypasses it. Schedules: `schedule_view.py:404-405` computes `lowering` from the script's own steps. The change note lists save /
enable as unchanged; it is recorded here as open, not as accepted. Fix: apply the closure's grants in `change_reasons` (new
content), in `set_enabled(enable)` and in the schedule item facts.

### CD3-22 (medium) - bypass arming without `alarm.bypass` (helper, spot-checked)

Manual control requires `alarm.bypass` (`ha_bridge.py:304-307`, `routers/alarm.py`). Schedules offer `alarm_arm_custom_bypass`
and ask `alarm.arm` (`schedule_view.py:567-568`); scene members and typed steps the same (`automation_scope.py:660`). CD2-02's
fix asks the bypass step-up, which is off by default, never the grant. Fix: require `alarm.bypass` in both places.

### CD3-23, CD3-24 (low) - see the summary table

CD3-23: the legacy source directory is not in this tree nor in the main checkout, so the writer's `untilIso` format could not be
read; the fixture has a `Z` stamp. A local-offset stamp west of UTC would report a running recording as ended. Fix: keep the
numeric `until` and compare epochs. CD3-24: write `initial_state: false` in the upserted config instead of a second call; treat
door-layer switches as the door class; send the stripped argument.

## 3. The 2.57 rows of this area

| Row / finding | Verdict |
|---|---|
| FIX-GATE-2570 CD2-01 (files on process-level items, forced reselection, anchor) | fix verified on the paths read; incomplete at the edges: CD3-02 (hard failures), CD3-04 (install), CD3-06 (fallback time) |
| FIX-GATE-2570 CD2-03 (all-skipped fixture / pixel process, broken fixture JSON) | fix verified (read); preview / dev all-skipped stays a listed item by design |
| FIX-GATE-2570 CD2-09 (coverage lane early start) | fix verified (read) |
| FIX-GATE-2570 CD2-10 (`fixture_job.py` nothing to run) | fix verified (read) |
| FIX-GATE-2570 SA2-05 a (requirements pre-check, version pins, importorskip) | incomplete: CD3-01 (`--resume` skips it), CD3-03 (the nightly judge), CD3-07 |
| FIX-GATE-2570 Q1 a (a red run anchors only as the `--after` report) | fix verified (read) |
| FIX-GATE-2570 nightly arm64 check | reads as written; report only and after the release - see CD3-05 |
| FIX-CORE-DATA-2570 CD-05 (unpacked budget) | fix verified (helper); caveat CD3-18 |
| FIX-CORE-DATA-2570 CD-02 second path (snapshot behind old frames) | incomplete: CD3-11 (and a regression against the 2.56 slow path's failure handling) |
| FIX-CORE-DATA-2570 seen stamp, health counters, nightly coverage lane | fix verified (helper; the nightly lane read by the reviewer) |
| FIX-CORE2-2570 CD2-06, CD2-14, CD2-18, CD2-20 | fix verified (helper; CD2-14 side effect CD3-16; 0215 is comment-only and migrations are tracked by number, no content hash) |
| FIX-CORE2-2570 CD2-12, CD2-13, CD2-15, CD2-17, CD2-21 | incomplete: CD3-12, CD3-13, CD3-15, CD3-14, CD3-17 |
| FIX-CORE2-2570 CD2-08 (Dockerfile multi-arch default, release_check rule) | the Dockerfile and the rule read right for old and new Supervisors on amd64 and aarch64; coverage regression CD3-05; the aarch64 build stays unproven |
| FIX-AUTOMATION-2570 / FIX-AUTOMATION2-2570 (outside this area's rows, read for the "still not covered" list) | CD2-02 incomplete for bypass (CD3-22); CD2-04 residual window (CD3-24); CD2-05, CD2-07 complete per the helper; the transitive check covers typed steps and "run" only (CD3-20, CD3-21) |

## 4. Tests run and their results

- Workstation, one scratch script of pure function calls against the worktree's `scripts/gate` (not committed): `gate_entry
  .full_run_completed`, `gate2_select.failed_files`, `gate2_select.visual_decision`, `gate_entry.judge_nightly` on synthetic
  reports. Results as printed: `visual-run` / `lint` / `addon_build` + one test failure -> `(True, 'complete')` as the `--after`
  report, `visual: []`, `visual_decision` = `skip` (CD3-02); nightly with `requirements` / `baseline` / `visual-run` / `tsc` /
  `release_check` FAIL + one quarantined test -> `explained`, `ok=True` (CD3-03).
- NOT_RUN: anything on the runner (no slot B job was started: a release gate is expected tonight and the findings were decided by
  reading); CD3-01 was not executed end to end; no docker build, no registry inspection; no pytest; no Playwright; nothing on the
  lab. Every helper finding is from reading only.

## 5. Checked and fine

- Every `item(..., "FAIL")` of the engine has its `count(..., "fail")` (the verdict is the sum of the counts plus `hard_fail`).
- Early-stage stop, build failure, npm failure, budget exhaustion and a signal are `gate` items: such a run is never an anchor.
- A killed or report-less engine: `release_gate2.sh` exits 1; the quarantine re-run that writes no new report is judged on the
  first report with `--second` -> 1.
- Process-level items: backend shards (v1 and v2), every Playwright label, fixture group start failures and crashed pool jobs carry
  `files`; an empty or missing list makes the side full and is no anchor; failed files are added after the pixel drop and are
  pinned against the heavy deferral.
- `run()` with no time left returns a time-out (FAIL), never a silent skip.
- The requirement-skip line format and the marker handling; a non-matching version string fails closed.
- `gate_release.sh`: a failing `gate_entry.py` means the full tier; `--after` goes through the anchor check.
- Dockerfile: no arch-specific step, `BUILD_ARCH` unused, labels and `config.yaml` arch list agree, tag form without digest (the
  2.31.0 lesson), `release_check.py` holds the default's tag equal to build.yaml's.
- Helpers' lists: `store_states_newest`, `_stamp_seen`, the health counters' guard, `period_bounds` across both DST changes,
  schedule draft validation and payload, client drafts re-judged from the final config, templates / device / event actions locked,
  the alarm-code path (constant-time compare, lockout, never logged), every `smtp_send` caller.

## 6. Still not covered

- The aarch64 image was not built; the multi-arch tag's content was not inspected in this pass (no network, no docker).
- Home Assistant core's handling of `target` + `entity_id` (CD3-19) was not executed.
- Backend skips other than `importorskip` of a product requirement (`skipif`, environment gates) are counted but not judged; up to
  the count-drop tolerance they are invisible. The skip reasons are now in the shard logs (`-rfEs`) but nothing lists them.
- `gate_quarantine.py`, `engine_sync.py install`, `branch_check.sh` / `selftest_*`, `gate2_select.py nightly` (the wrapper's own
  nightly health check), `select_tests.py audit`, the v1 schedule's frontend path beyond the changed lines.
- The legacy v1.5.27 source (absent), `door_run_guard` / `guard.check_config`, `automation_blueprints.py`, `automation_view.py`
  list paths, the bridge's runtime beyond `config_policy.py`, the frontend.
- The new tests of `test_migrate_legacy.py` and `test_insight215_slice3.py` were not read line by line.
