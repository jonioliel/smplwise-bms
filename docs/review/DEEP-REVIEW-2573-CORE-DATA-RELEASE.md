# DEEP-REVIEW-2573-CORE-DATA-RELEASE - fifth review pass, area CORE-DATA-RELEASE (id prefix `CD5`)

Reviewed tree (read-only): `c8b659df9` = `origin/release/2570-train` when the pass started. It contains FIX-CD4-2572 (commit
`f39157d46`, merged as `12236cc2d` "its four files only") and FIX-GATE3-2571 (merge `eabf4e9b4`). The train moved to `4a0548a07`
during the pass; none of the files named below differ between the two heads (`git diff --stat` over them is empty).

Scope: the "still not covered" list of `DEEP-REVIEW-2572-CORE-DATA-RELEASE.md` and FIX-CD4-2572 end to end. Findings of the
2560 / 2570 / 2571 / 2572 reports are not repeated. Everything below was read by the reviewer (no helper reviewers).
Paths under `services/` and `routers/` are relative to `smplwise_vms/backend/smplwise/`.

## 0. Gate fail-open - for the lead before any `--after` run

**CD5-01 (high): a targeted `--after` run can be green although most of the suite never ran on part of the train.**
`release_gate2.sh --after R` selects "the failed tests of R + what changed since R's sha + the core" (`BASE="$ASHA"`,
`release_gate2.sh:81`, `:255`) and trusts a coverage anchor for the rest. Nothing checks that R ITSELF finished its run, unless R is
the anchor. When R is an incomplete run and ANOTHER report qualifies as the anchor (a green full gate run or a green / explained
nightly at an ancestor within 20 commits / 36 h / 40 product files), the changes between that anchor and R's sha are tested by
nobody: R stopped before reaching them, and the targeted run diffs from R's sha, not from the anchor's.

R is incomplete in the engine's most ordinary red case: an early-layout failure stops the gate "at once" by default
(`GATE_EARLY_FAILFAST=stop`, `release_gate.py:2572-2576`, `:2592`; recorded as one `gate` FAIL, `:3333-3334`). The Playwright pool
never starts and the backend shards are killed uncollected. The same holds for "budget exhausted" (`:3341-3343`) and
"terminated". `failed_files` (`gate2_select.py:297-343`) maps only FAIL items of test categories; the `gate` item is ignored.

Sequence: (1) full gate green at Z; (2) late rows are merged (up to 20 commits / 40 product files); (3) the gate at X stops at the
early-layout stage with one failing spec; (4) the spec is fixed, head Y; (5) `gate_release.sh <train> --after gate_<train>_<X>.json`.
The anchor check answers OK with the report of Z, the targeted run executes one spec + the fix's own selection + the core, and the
release gate is GREEN. The tests of the rows merged in step 2 ran in no run. The same with a green nightly on main as the anchor for a
small train (a hotfix release).

Confirmed on the workstation with the pure functions of `scripts/gate` at `c8b659df9` (section 4): `full_run_completed(R, is_after=True)`
-> `(False, 'the backend did not run')`, yet `anchor_check` -> `ok: True` with the older green report "11 commit(s) and 10 h behind the
head, 24 product source file(s) changed since"; `failed_files(R)` -> one spec, no full side. No engine was started.

For the 2.57 train today this needs a green full run of the train (or a nightly) within the limits behind the head; with the number
of rows merged since the last full gate that is unlikely, and without an anchor the wrapper already runs the FULL tier. It is the
pattern of every "late fix after a green gate" release, though.

Until it is fixed: do not pass `--after` a report that has a `gate`-category FAIL ("stopped at once", "budget exhausted",
"terminated") or no backend count; run `--full --resume` instead.

Fix: in `anchor_check`, when the anchor is not the `--after` report itself, require the `--after` report to be a completed run of its
own selection (no `gate` / `baseline` / `requirements` FAIL, no `skipped_categories`, no process-level failure without files) - else
no anchor -> FULL tier. Stronger: when the anchor is another report, select from the ANCHOR's sha (`--select-base <anchor sha>`) plus
R's failed files. A selftest case with an early-stopped report and an older green run.

No other fail-open was found in the gate files read in this pass (`branch_check.sh`, `branch_check.py`, `release_gate2.sh`,
`gate_release.sh`, `engine_sync.py`, `gate_entry.py` anchor / full-run rules, `gate2_verdict.py` main, the checkpoint / resume code of
`release_gate.py`). A mental `--resume` run: a checkpoint is loaded only for the same full sha, tier and select base; a unit is reused
only with the same signature; a unit that failed is reused as failed; the quarantine re-run has another select base and reuses
nothing; a report renamed to `.pre-gate2` is read from its kept copy. Not executed with a real engine.

## 1. Summary

| Id | Severity | State | Title | file:line (`c8b659df9`) |
|---|---|---|---|---|
| CD5-01 | high | CONFIRMED (pure-function run; no engine run) | `--after` with an incomplete report and another anchor: the changes between the anchor and the report's sha are tested by nobody, the gate can be green | `scripts/gate/gate_entry.py:326-385`, `:294-318`; `scripts/gate/release_gate2.sh:81`, `:204`, `:255`; `scripts/gate/gate2_select.py:297-343`; `scripts/gate/release_gate.py:2572-2576`, `:3333-3343` |
| CD5-02 | medium | CONFIRMED (local script, section 4) | FIX-CD4-2572 (CD4-01) regression: the time share of one address becomes the socket timeout of the 220 greeting and, on retries and digests, of the WHOLE session; a slow greeting is not retried on the next address | `services/notify_email.py:266-279`, `:638-647`, `:655`, `:667-672`, `:1005`, `:1053` |
| CD5-03 | medium | CONFIRMED by reading (not executed) | Door editor block: "possible door" steps are counted by REASON only and once per step - an item that already has one such step may swap its target for, or add, another script-backed entity / lock group / template lock / intercom button | `services/door_path_guard.py:173-196`, `:205-218`, `:221-231`; `services/door_path.py:396`, `:412-428`, `:446`, `:458` |
| CD5-04 | low | CONFIRMED by reading | The automations catalogue lists an alarm panel with its state to a floor-scoped author who lacks `alarm.view` | `services/automation_view.py:473-506`; `routers/automations.py:296-301` |
| CD5-05 | low | CONFIRMED by reading | The on-device test of a SCHEDULE needs `schedule.manage`, its "put the devices back" needs `automation.manage`: a schedule manager gets an audited 403 and the devices stay as the test left them | `routers/automation_ext.py:222-227`, `:256-262`; `frontend/src/screens/automation-ext-dialogs.ts:154` |
| CD5-06 | low | CONFIRMED by reading | FIX-CD4-2572 (CD4-06) residual: any reconcile without a failed row clears "snapshot pending", but a reconcile never brings back a tombstoned entity and never writes a row without a readable time - the two things only the snapshot does | `services/ha_sync.py:1632-1633`, `:1027-1050`, `:888-923` |
| CD5-07 | low (operational) | CONFIRMED by reading | The default install set of `engine_sync.py` is not the strict set; `engine_sync.py` itself, `gate_release.sh` and `branch_check.sh` are verified by nothing; the install document still says the gate-2 files "never refuse" | `scripts/gate/engine_sync.py:69`, `:72-90`; `scripts/gate/INSTALL_ON_RUNNER.md:33-37`; `scripts/gate/branch_check.sh:163-171` |

Counts: critical 0, high 1, medium 2, low 4.

## 2. Findings

### CD5-01 (high) - see section 0

### CD5-02 (medium) - the per-address share is the timeout of everything that follows (regression of FIX-CD4-2572, CD4-01)

`_Pinned._get_socket` gives address `i` of `n` the timeout `min(timeout, left / (n - i))` (`notify_email.py:274`).
`socket.create_connection(addr, timeout)` leaves that value as the socket's timeout. `smtplib.SMTP.connect` then reads the 220
greeting on the same socket inside `__init__`, i.e. outside the loop of `_get_socket`: a greeting slower than the share raises a
timeout and the other addresses are never tried. `_arm` (`:638-647`) resets the timeout before each later step only when a deadline
exists; `run_job` of a retry (`:1053`) and of a digest (`:1005`) passes none, so there the share stays the timeout of EHLO, STARTTLS,
login and DATA.

Scenario: a mail host that resolves to 8 addresses (the large hosted mail services answer with several A and AAAA records). First
address: 10 s / 8 = 1.25 s for connect, (implicit TLS: the handshake too,) and the greeting; a retry or a digest keeps 1.25 s for every
SMTP step, including the server's answer after DATA. Result `timeout`, transient, retried the same way - notifications that were
rate-held (digests) or failed once never leave. With one address (2.56 and FIX-CORE3) every step had 10 s.
Local check (section 4): 8 addresses, a server that greets after 1.5 s, no deadline -> `MailError(timeout)` after 1.3 s, one connect
with timeout 1.25; 16 addresses, greeting after 1.0 s -> timeout after 0.6 s; 1 or 2 addresses -> sent.

Also: `ssl.SSLError` is an `OSError`, so with implicit TLS a certificate failure on the first address moves on and the LAST error is
reported - a wrong certificate followed by an unreachable address reads `timeout` / `connect` (retried for ever) instead of `tls`.

Fix: share only the TCP connect; after it `sock.settimeout(min(TIMEOUT_S, time left))` before the handshake and the greeting; cap the
list (the first 4, both families) with a floor per address (2-3 s); treat a greeting timeout as "try the next address"; keep the first
TLS verification error as the one reported. Tests: many addresses + a slow greeting with and without a deadline.

### CD5-03 (medium) - the door editor block compares "possible door" steps by reason and by step

`check_config` / `check_schedule_payload` refuse a save when the new content holds MORE of a key than the stored content.
For a resolved door the key is `(entity, station, relay)`; for a step whose door cannot be resolved it is `("unresolved", reason)`
only (`door_path_guard.py:178`). `Unresolved.entities` (the entities that made the step unresolved) is not part of the key, and
`_script_backed` writes ONE `Unresolved` per step however many script-backed targets it has (`door_path.py:428`).

So, on an installation with a WisKey door and the block on (the default), in an item that already has one such step:
- a step `switch.turn_on` on template switch A (stored before the block, never released) may be edited to target template switch B,
  or to target A and B: the count of `("unresolved", "template_entity")` stays 1 -> not refused;
- the same for `template_lock` (another template lock), `group_lock` (another lock group whose members are unknown),
  `wiskey_button` (another button of the intercom component - `door_path.py:396` keeps no entity at all), `unknown_entity`.
The typed matcher of `check_automation_item` does not cover these (it judges `lock.*` on a WisKey or unknown lock only).
The author needs the edit right on the item and control of the new target; the item keeps running in Home Assistant by its own
trigger (the run guard of Arx covers manual run / enable only). This is exactly the "may hide a door opening" case SEC-WXD M3 closed
for new items. Not executed.

Fix: key the count by `(reason, entity)` for every entity in `Unresolved.entities` (one key per target), and give `wiskey_button`,
`group_lock`, `unknown_entity` their entity too; a step without a nameable entity keeps the reason key. Tests: swap and add inside
an existing step for each reason, automation and schedule.

### CD5-04 (low) - the catalogue shows an alarm panel's state without `alarm.view`

`catalog_payload` lists every entity of `CATALOG_DOMAINS` (which includes `alarm_control_panel`) the caller can read
(`can_read_state`: `entity.state.read` or `devices.read`) with `name` and `state`. The devices list requires `alarm.view` for a panel
(`routers/devices.py:85-89`), the schedules catalogue too (`services/schedule_view.py:1209`), and this module's own `entity_ok` does
for item visibility (`automation_scope.py:614-615`). A custom role with `automation.manage` (or scene / script manage) and a state
read on the floor, without `alarm.view`, reads armed / disarmed from `GET /automations/catalog`. The dry run's `effects[].from`
(scoped by `can_read_state` only) is the same class. Fix: skip a panel without `alarm.view` at its own placement in both places.

### CD5-05 (low) - a schedule manager cannot put the devices back after an on-device test

`POST /automations-ext/schedule/{id}/device-test` requires `schedule.manage`; the dialog then calls
`POST /automations-ext/device-test/restore`, which requires `automation.manage` (`_manage`). A person with `schedule.manage` and
without `automation.manage` runs the test steps (each through the device-control route) and the restore answers an audited 403:
lights / climate / covers stay in the tested state and the dialog reports a failure. Fix: the restore accepts
`automation.manage` or `schedule.manage` (it returns a plan from the caller's own snapshot, limited to entities the caller can read;
every action still goes through the device-control route).

### CD5-06 (low) - a reconcile is not the snapshot it now stands for (FIX-CD4-2572, CD4-06)

`reconcile_now` clears `snapshot_pending` when `counts["failed"] == 0`. `reconcile_decision` leaves a tombstoned entity ("removed")
and a row without a readable time ("unknown_time") as stored; `store_states_newest` writes both ("a tombstoned entity HA lists
again comes back"). After a lost snapshot such entities stay as they were while the health report says repaired. Narrow (an
entity removed and re-created while Arx was disconnected, with no later state event). Fix: clear the flag only when
`removed == 0 and unknown_time == 0`, or let the repair job call `store_states_newest` with the fresh listing.
Side note: `snapshot_error` can stay set with `snapshot_pending` False (a periodic reconcile ran between the two tries of the
snapshot job; the second try fails afterwards and sets the error only).

### CD5-07 (low, operational) - what is installed, what is checked

- `engine_sync.py install --apply` without `--files` installs `ENGINE_GROUP` (4 files). The strict check now covers 8 installed
  files; after a default install from a tree that changed `gate2_select.py`, `gate_entry.py` or `gate2_verdict.py` the next gate is
  refused for drift (fail closed, but at the worst moment). Fix: the default group = every strict row.
- `engine_sync.py` is in no check row: an older installed copy (fewer strict rows) is the judge of the drift and says "in sync".
  `gate_release.sh` (decides FULL or SELECT) is warn-only; `branch_check.sh` is in no row, and the entry check runs no drift check
  at all (`branch_check.sh:163-171` stages `~/release_gate.py` as it is).
- `INSTALL_ON_RUNNER.md:33-37` still says the other gate-2 files are "reported loudly, never refused".

## 3. FIX-CD4-2572 end to end

| Finding | Verdict |
|---|---|
| CD4-01 (try every vetted address) | The fallback is there, one refused address still refuses the name, the TLS name check keeps the host name. INCOMPLETE / new regression: CD5-02 |
| CD4-06 (repair a lost snapshot once) | Verified: one repair per connect, never a loop; a repair scheduled on a session that ended calls a closed socket, fails inside its own `try` and consumes nothing of the new session; a job that fails before the loop is published is scheduled when it is. Residual CD5-06 |
| CD4-07 (a) (re-check failure mails nothing unchecked) | Verified: the items are re-held with their original hold time (bounded by `MAX_HOLD_S`), the job's `ids` are emptied, the rows stay live under the new job |
| CD4-07 (b) (re-held addresses leave the failing job's ids) | Verified. The row's own note is honest that this test also passes at the base |
| CD4-11 (dry run is a state oracle) | Not part of this row; still open at the head reviewed (`automation_view.py:587-610`, `:684-687` unchanged; FIX-AUTOMATION3-2571 is not in the train) |
| The merge `12236cc2d` | Takes the row's four files only; `ha_sync.py` and `notify_email.py` of the train equal the row's. Nothing of FIX-FE3-2571 was reverted |

## 4. Tests run and their results

- Workstation, one script of pure function calls against `scripts/gate` of `c8b659df9` and the repository's real history
  (`gate_entry.full_run_completed`, `gate_entry.anchor_check`, `gate2_select.failed_files`; two synthetic reports in a scratch
  directory): result as quoted in section 0. Nothing was written to the repository; no engine, no runner.
- Workstation, one script (venv of the main checkout, no pytest): `notify_email.smtp_send` at `c8b659df9` against a local TCP server
  that greets late, `_resolve` replaced by a list of documentation addresses, `socket.create_connection` redirected to the local
  server. As printed: 1 address, greeting after 1.5 s, no deadline -> SENT (connect timeout 10.0); 2 addresses -> SENT (5.0);
  8 addresses, no deadline -> `MailError(timeout)` in 1.3 s (1.25); 8 addresses, deadline 30 s -> SENT (3.746); 16 addresses,
  greeting after 1.0 s, no deadline -> `MailError(timeout)` in 0.6 s (0.625).
- Workstation, one script (standard library `sqlite3`, an in-memory database, foreign keys off): all 227 migration files applied in
  order; before every step that rebuilds a table one synthetic row with a distinct value in every column was inserted and compared
  after the step. 18 steps "row copied intact": 0008, 0032, 0044, 0068, 0070, 0072, 0077, 0087, 0089, 0117, 0127, 0128 (two tables),
  0167, 0177, 0186 (three tables). 0143 (a rename-away rebuild) and 0170 (the seed row did not pass a CHECK) were compared by their
  column lists instead: 24 of 24 and 38 of 38 old columns copied, positions equal. 0088 drops `ticket_cost_quotes` after converting
  it into two other tables (a conversion, not compared row by row).
- NOT_RUN: pytest (any), a real engine run (`--resume`, `--after`, the quarantine re-run), `branch_check.sh` and the selftests on the
  runner (no runner job was queued in this pass), docker, any SMTP connection to a real host, Home Assistant, the lab.

## 5. Checked and fine

- `branch_check.sh` whole: no report, a report of another sha, a time-out before the report, a failed worktree, a missing engine
  or shim are all RED / NOT_RUN; the earlier report of the same sha is moved away before the run; the lint blocks only on a finding;
  the visual step is skipped only on the plan's literal `visual: skip`; the FIFO queue prunes dead tickets and never fails on busy.
  `branch_check.py`: GREEN only on engine `pass` or failures that are all in the active quarantine; a report without `verdict` /
  `items` is NOT_RUN.
- The selftests: every one works in a temporary home and results directory (`GATE_HOME`, `GATE_RESULTS_DIR`), so a fake report can
  never land among real ones; their only scheduled run is the report-only coverage lane (a FAIL is one line there - known, TR-08).
  The cases that need POSIX / node / git print SKIP elsewhere and count as OK.
- `automation_view.py` whole: visibility before counts and paging; a hidden scene is listed for everyone only with the explicit
  filter; the conflict and wall-button helpers of `automation_ext.py` read visible items only and name a device outside the reach by
  its id; "detect by pressing" releases its listener in `finally`, one listen per person; the test plan and the restore plan send
  nothing and list only readable entities.
- `schedule_model.to_component_payload`: create sends only set fields; an edit always carries `start_date` / `end_date` once
  anything is sent; untouched slots are re-sent in their write form, legacy-form slots are rebuilt; a schedule whose slots have
  different conditions is read-only (`conditions_differ`), so the schedule-level conditions are never copied over a different slot.
- `door_path_guard`: `editor_mode` reads anything but `allowed` as blocked and `allowed` cannot be selected; resolved doors are
  keyed by entity, station and relay; copy / create / restore compare against nothing (every door step is new).
- The bridge (read only): `__init__.py`, `wiskey_door_block.py`, `config_service.py` read whole. Every signed service passes
  `service_identity.screen` first; `execute` refuses a service outside the list, an area / device / label target, a scheduler
  switch, a WisKey door (fail closed when the registry cannot be read); `config_item` writes under one lock with compare-and-set
  and checks the caller's control of every target; a new item that never loaded is removed again. Nothing to report.
- Migrations: the rebuild steps copy every old column (section 4).

## 6. Still not covered

- The bridge: `keyset.py`, `native_keyset.py`, `service_identity.py`, `runnable.py`, `schedule_service.py`, `schedule_policy.py`,
  `schedule_fence.py`, `lease_*.py`, `media_*.py`, `cast_*.py`, `stream_source_service.py`, `config_store.py`, `config_flow.py`.
- `selftest_*.py` case by case (only their isolation, exit rule and SKIP paths were read); `coverage_lane.py`, `gate_budget.py limit`,
  `targeted_plan.py`, `shadow_compare.py`, `gate_backcompare.py`.
- `schedule_model.validate_draft`, `_check_action`, `_code_rules`, `_overlaps`; `door_path.py` beyond the parts `check_config` uses;
  `automation_draft.py` / `automation_model.py` (the sanitiser behind the dry run and the test plan).
- A real engine run of `--resume` / `--after` / the quarantine re-run; CD5-01 on a real results directory of the runner.
- CHECK constraints that a rebuild migration narrows, against real installation data; a replay with foreign keys on.
- The legacy v1.5.27 source, the aarch64 image, Home Assistant core's `target` + `entity_id` handling (as in the fourth pass).
