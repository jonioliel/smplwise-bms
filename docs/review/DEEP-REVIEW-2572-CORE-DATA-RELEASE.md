# DEEP-REVIEW-2572-CORE-DATA-RELEASE - fourth review pass, area CORE-DATA-RELEASE (id prefix `CD4`)

Reviewed trees (read-only):
- `efd6909e6` = `origin/release/2570-train` (contains FIX-CORE3-2571, merge `740601ab0`) - the product code and the "still not
  covered" list of `DEEP-REVIEW-2571-CORE-DATA-RELEASE.md`;
- `074447f93` = `origin/pilot/FIX-GATE3-2571` (NOT in the train yet) - the gate engine fix row, its diff against the train read end
  to end (`release_gate.py`, `release_gate2.sh`, `gate2_select.py`, `gate_entry.py`, `engine_sync.py`, `fixture_lane.sh`,
  `addon_build_check.sh`) together with the callers it touches (`gate2_verdict.py`, `gate_release.sh`, `gate2/select_tests.py`,
  `nightly_tests.sh`, `gate_budget.mode_of`).

Findings of the 2560 / 2570 / 2571 reports are not repeated. Everything below was read by the reviewer (no helper reviewers in
this pass).

## 0. For the lead, before the 2.57 `--after` run (FIX-GATE3-2571)

**No fail-open was found in FIX-GATE3-2571.** CD3-01 (the urgent one) is closed on every path read: the requirements check runs
before the resume decision on every run that counts the backend, the backend unit's signature carries the environment fingerprint,
an unknown fingerprint or a failed check never resumes, an old checkpoint (`backend|all`) is never reused. The other resumable
units (`pw` jobs only - preview / dev against a dead API port) do not use the Python environment; fixture, pixel and visual jobs
are never resumed (`release_gate.py:2524-2531` at `074447f93`). What is left are residual gaps (CD4-02, -03, -05, -10, all low)
and four operational points:

1. **The row is not finished on paper**: `docs/changes/FIX-GATE3-2571.md:126` is the literal `TESTS_PLACEHOLDER`; the last commit
   says the engine process tests are POSIX-only, so they are skipped on the workstation. No recorded run of
   `test_gate_trust_2571.py`, `test_gate_addon_build.py`, `selftest_engine_sync.py` exists (CD4-04). Run them on the runner before
   the install (a slot B job of this review was queued for exactly that; it did not start in 45 minutes and was withdrawn - section 4).
2. **Install and train must move together** (fail closed, but it will stop the run): after the install the drift check is strict
   for five more installed files and compares them with `origin/<branch under test>`. The train (`efd6909e6`) does not contain
   FIX-GATE3, so `release_gate2.sh release/2570-train ...` with the new files installed exits 2 ("engine drift") unless the row is
   merged into the train first or `--engine-drift-ok "<reason>"` is given. Merging it does not force a full tier (no
   `scripts/gate` path is a full-side trigger of the selector).
3. **The running gate is not on the train head**: `gate_status.json` says `831da0898`; the train head is `efd6909e6` (FIX-CORE3
   merged since) and the remaining 2571 rows are still outside. A targeted `--after` run needs its anchor within 20 commits / 36 h /
   40 product source files of the head (`gate_entry.py` limits); with all third-review rows merged that limit is likely exceeded and
   the wrapper will run the FULL tier on its own (correct, just plan the time).
4. **`addon_build` needs more than before**: `docker buildx imagetools inspect` (registry access; BLOCKING) and a second image
   build inside the same `GATE_ADDON_BUILD_SECS` (600 s). On a cold layer cache or without the buildx plugin the stage is a FAIL
   (fail closed). Check `docker buildx version` on the runner once, and warm the cache or raise the budget for the first run.

## 1. Summary

| Id | Severity | State | Title | file:line |
|---|---|---|---|---|
| CD4-01 | medium | CONFIRMED by reading (network effect PLAUSIBLE) | FIX-CORE3 CD3-14 regression: the SMTP connection is pinned to the FIRST resolved address only; the fallback to the host's other addresses that `smtplib` had is gone | `services/notify_email.py:245`, `:249-254`, `:638-646` (`efd6909e6`) |
| CD4-02 | low | CONFIRMED | CD3-08 residual: only `GATE_SKIP_BACKEND` / `GATE_SKIP_DEV` make a run "partial"; a nightly or full run with the visual step off or warn-only, the addon build off, the frontend static checks off or the spec lint off is still a FULL green run for `tagcheck`, `decide` and the anchor | `scripts/gate/release_gate.py:145`, `:2927`; `scripts/gate/nightly_tests.sh:245`; `scripts/gate/gate_entry.py:111-116` (`074447f93`) |
| CD4-03 | low | CONFIRMED (pure-Python check) | `judge_nightly` still calls a nightly "explained" when its only failure is a quarantined PROCESS-level item (a whole shard / Playwright process that did not run); `full_run_completed` rejects the same report | `scripts/gate/gate_entry.py:127-148` vs `:279-289` (`074447f93`) |
| CD4-04 | low (process) | CONFIRMED | FIX-GATE3-2571's change note has no test results (`TESTS_PLACEHOLDER`); the new engine tests are POSIX-only | `docs/changes/FIX-GATE3-2571.md:126` (`074447f93`) |
| CD4-05 | low | CONFIRMED | The CD3-02 fix relies on the `--after` run linting again, but the spec lint is silent when it cannot run (helper missing, any exception) and `lint_spec_waits.py` is in no drift check | `scripts/gate/release_gate.py:519-533`; `scripts/gate/engine_sync.py:71-87` (`074447f93`) |
| CD4-06 | low | CONFIRMED | FIX-CORE3 CD3-11 is "reported", not "repaired": after the second failed store nothing re-reads; the warning is cleared only by the next reconnect (a successful periodic reconcile does not clear it); entities are still served fresh | `services/ha_sync.py:932-941`, `:1407`, `:1413`; `services/health_report.py:253` (`efd6909e6`) |
| CD4-07 | low | CONFIRMED | E-mail digest: when the re-check query fails, every held item is mailed unchecked (the comment says "keep them"); addresses re-held by the CD3-16 change stay in the failing job's `ids` (CD3-13 residual) | `services/notify_email.py:929-934`, `:952-958`, `:972-974` (`efd6909e6`) |
| CD4-08 | low | CONFIRMED | The selection audit (the only detector of a missed selection) ignores process-level and visual reds, compares against every selection file ever written, and its result blocks nothing | `scripts/gate/select_tests.py:430-462`; `scripts/gate/nightly_tests.sh:319-325` (`efd6909e6`) |
| CD4-09 | low | CONFIRMED | A quarantine entry's `match` has no shape rule: a short or process-level substring (`shard`, `timeout`, one letter) is accepted and explains every failure whose id contains it | `scripts/gate/gate_quarantine.py:47-63`; `scripts/gate/gate2_verdict.py:98-104` (`efd6909e6`) |
| CD4-11 | medium | CONFIRMED by reading (not executed) | The automation dry run of an unsaved draft evaluates conditions on ANY entity and returns `passed`: a scoped manager reads the state (and, by bisection, the numeric value) of entities outside the reach | `services/automation_view.py:587-610`, `:658-668`, `:684-687`; `routers/automations.py:463-473` (`efd6909e6`) |
| CD4-10 | low | CONFIRMED | The engine drift check that cannot run (rc other than 0 / 4, or `engine_sync.py` not installed) is a WARNING and the gate runs unverified | `scripts/gate/release_gate2.sh:176-184` (`074447f93`) |

Paths under `services/` are relative to `smplwise_vms/backend/smplwise/`. Counts: critical 0, high 0, medium 2, low 9. (CD4-11 was found last and is listed before CD4-10 only to keep the two medium rows together.)

## 2. Findings

### CD4-01 (medium) - the pinned SMTP connection tries one address only (regression of FIX-CORE3-2571, CD3-14)

`vetted_address` resolves once, refuses when ANY address is loopback / link-local, and returns `addrs[0]`
(`notify_email.py:245`). `_Pinned._get_socket` connects to that one address (`:249-254`). Before the fix
`smtplib` -> `socket.create_connection((host, port))` walked every `getaddrinfo` result until one connected.

Scenario: the mail host has an AAAA and an A record (every large provider) or two A records with one dead server. The Home
Assistant host has an IPv6 address but no working IPv6 route (a common home-router state), so the resolver sorts the IPv6 address
first. 2.56: the first address times out, the second connects, the mail leaves. 2.57: every mail fails `timeout` / `connect`,
forever - notifications, escalations, the monthly report and the SMTP test. Nothing was executed (no network in a read-only
review); the code path is certain, the network condition is the plausible part.

Fix: return the whole vetted list and try each address in order inside the deadline (`_get_socket` loops over the pins); keep the
"any address refused -> refused" rule. A unit test with two addresses, the first refusing the connection.

### CD4-02 (low) - other switches that shorten a run are not "partial" (CD3-08 residual)

`SKIPPED_CATS` (`release_gate.py:145`) knows `GATE_SKIP_BACKEND` and `GATE_SKIP_DEV` only. Not recorded and still "full":
`SW_NIGHTLY_VISUAL=off|warn` (`nightly_tests.sh:245`: `--no-visual`, or a visual step that never fails the verdict),
`GATE_VISUAL=off|warn` / `-- --no-visual` on a full gate, `GATE_ADDON_BUILD=off`, `GATE_FE_STATIC=off`, `GATE_SPEC_LINT=0`,
`GATE_BACKEND_LINT=0`. `skipped_categories(doc)` (`gate_entry.py:111-116`) is empty for such a report, so `tag_ok`, `judge_nightly`
and `full_run_completed` accept it. All are deliberate operator switches (rollback knobs), hence low.
Fix: the engine writes every switched-off blocking stage into `skipped_categories` (`visual`, `addon_build`, `fe_static`, `lint`).

### CD4-03 (low) - a quarantined process-level failure "explains" a nightly

`judge_nightly` takes `fails` = every FAIL of a test category and asks `g2v.quarantined` per item; `process_failures()` is used by
`full_run_completed` only. A scratch call (workstation, pure functions, section 4): a report whose only FAIL is
`backend / "shard 3"` without `files`, with a quarantine entry `match: "shard 3"`, gives `judge_nightly` -> `explained`
(selection allowed, "nightly explained" anchor) while `full_run_completed(is_after=True)` -> `incomplete (process-level failure
... names no files)`. A shard that did not run is thousands of tests not run in the safety net. It needs a hand-made entry that
matches a process label (see CD4-09), hence low.
Fix: in `judge_nightly` a `process_failures(doc)` item is hard (`broken`), whatever the quarantine says.

The second CD2-01 path of the 2570 report (quarantined process-level failure -> empty re-run -> pass) is closed in the selector:
with `files` the files are re-selected, without them (or with an empty list) the side is full, stale file names raise
`NothingToRerun` -> full tier, and `rerun_mode` gives the full cases the full-tier limit (same scratch script). Not executed with
a real engine.

### CD4-04 (low, process) - FIX-GATE3-2571 has no recorded test run

`docs/changes/FIX-GATE3-2571.md` ends with `## Tests` / `TESTS_PLACEHOLDER`; the head commit is "engine process tests are
POSIX-only; change note draft". The engine that decides the 2.57 release would be installed with no recorded run of its own
tests. Fix: run the two test files and `selftest_engine_sync.py` / `selftest_gate_trust.py` on the runner, write the real numbers.

### CD4-05 (low) - the spec lint the anchor now trusts can be silently absent

FIX-GATE3 keeps a red run with a `lint` FAIL as a valid `--after` anchor because the targeted run lints again against the release
base (`spec_lint_base`). `spec_lint_phase` (`release_gate.py:519-533`) is silent on `ImportError` (helper not next to the engine)
and prints one line and passes on any other exception (for example the `git diff` against `origin/main` failing).
`lint_spec_waits.py` is in the install map but in neither `CHECK_RELEASE` nor `CHECK_NIGHTLY`. Same machine and same files as the
red run in practice, hence low. Fix: when the `--after` report has `lint` failures, a lint that did not run is a `lint` FAIL; add
the helper to the strict check.

### CD4-06 (low) - CD3-11: the lost snapshot is announced, not recovered

`apply_connect_snapshot` retries once and then raises with `snapshot_pending = True` (`ha_sync.py:932-940`). Nothing schedules a
re-read; the flag is cleared only at the next connect (`:1407`) or by a later successful job (`:941`). The periodic reconcile that
does repair the states does not clear it, so the health warning and the top-bar item stay until Home Assistant reconnects (days),
and until the reconcile ran the entities are still served as fresh. The fix is an honest report, which is what the change note
claims; recorded here as the remaining half. Fix: close the session after the second failure (the reconnect re-reads everything,
the 2.56 behaviour), or let a successful full reconcile clear the flag.

### CD4-07 (low) - digest: unchecked send after a failed re-check; re-held rows stay in the job's list

(a) `notify_email.py:929-934`: when the re-check connection raises, `verdict = {}` and the loop keeps every item - the pass then
mails them now, without the "is this notification still wanted / is the condition over" check the block exists for (the comment
says "keep them, the next pass checks again"). Fix: re-hold the items and return.
(b) `:952-958`: addresses that got no rate slot are re-held under a NEW `DigestJob`, but their delivery ids stay in this job's
`self.ids`; if this pass raises later (`compose_digest`, `run_job`), `_job_failed` removes them from the live set and the orphan
sweep marks them `failed / unavailable`, then the new job mails them (the CD3-13 picture on the new path). Fix: drop the waiting
ids from `self.ids` when they are re-held.

### CD4-08 (low) - the selection audit cannot see the misses that matter

`select_tests.audit` maps a nightly red to a file by its id; a process-level red (`shard 3`, a timed-out chunk) and every `visual`
red have no file and are skipped (`:435-441`). `nightly_tests.sh:324` feeds it `gate_*.selection.json` of every gate ever kept in
the results directory, with no relation to the nightly's sha, so old selections dilute the count. The result is one line in the
nightly summary; nothing reads it. Fix: count file-less reds as "cannot be attributed - treat as missed", limit the selections to
those whose head is an ancestor of the nightly's sha, and make a non-zero count a nightly `broken` reason.

### CD4-09 (low) - quarantine `match` accepts anything non-empty

`add_entry` requires only a non-empty `match` (`gate_quarantine.py:47-63`); `quarantined()` is a substring test on the item id
(`gate2_verdict.py:98-104`). A one-letter match with category `*` explains every failure; a match of `shard` explains a lost
shard (CD4-03). The all-quarantined re-run still has to pass, so a really failing test stays red in a gate; the nightly judge has
no re-run. Fix: `match` must contain a test file name (`test_*.py` or `*.spec.ts`) or a full visual case id, with a minimum
length; `check` reports entries that match more than N items of the last report.

### CD4-11 (medium) - the draft dry run is a state oracle for entities outside the caller's reach

`POST /automations/{kind}/{item_id}/dry-run` with a body `{draft}` (`routers/automations.py:463-473`) needs the view permission of
the kind, one item the caller can see and the manage permission of the kind. `dry_run_draft` sanitises the draft (the sanitiser
restores locked blocks; it does not limit entity ids) and calls `dry_run(..., scoped=True)`. `scoped` guards only the EFFECTS list
(`seen()`, `automation_view.py:675-677`); the conditions are evaluated by `evaluate_condition` straight from the mirror
(`ctx.entity(e)`, `:587-610`) and every one is returned with `passed: true / false` (`:684-687`).

Scenario: a delegated manager whose reach is one floor posts a draft with a typed condition `state` on
`alarm_control_panel.<the building's>` = `disarmed`, or on a lock, a person, a door sensor of another unit - the answer is the live
state. A `numeric_state` condition with `above` / `below` bisects any numeric sensor (a neighbour's meter or temperature) in a few
requests. Nothing is written and nothing is audited as a read of that entity. The same module takes care that a draft preview
never NAMES a device outside the reach (`names_scoped`), and the ready-made templates refuse a watched entity outside the reach
(`entity_not_in_reach`), so the intent is clear; the truth value was overlooked. The stored-item dry run (viewer gate,
`scoped=False`) shows the same `passed` values for the conditions somebody else saved - milder, the same fix covers it.
Not executed (no pytest on the workstation; a runner job was not added for it).

Fix: in `dry_run`, a condition that names an entity the caller cannot read (`ctx.access.can_read_state`) - directly or inside
`and` / `or` / `not` - is `passed: None` ("cannot be checked"); a test with a scoped manager and a state / numeric condition on an
entity of another floor. Decide separately whether SAVING a trigger or condition on an entity outside the reach should be refused
(today it is allowed and is a slower channel of the same kind).

### CD4-10 (low) - an engine check that cannot run is a warning

`release_gate2.sh:176-184`: rc 4 refuses; any other non-zero rc (a crash, a missing ref) prints "the engine was NOT verified" and
the gate runs; a missing `engine_sync.py` likewise. With five more strict files since FIX-GATE3 the check carries more weight
than before. Fix: refuse on any rc other than 0 unless `--engine-drift-ok`.

## 3. The third-review fix rows of this area

| Row / finding | Verdict |
|---|---|
| FIX-GATE3-2571 CD3-01 (resume + requirements) | fix verified by reading end to end; no residual path found |
| FIX-GATE3-2571 CD3-07 (stop on a requirements failure) | fix verified; the stop is a `gate` item, so such a run is never an anchor. Note: the nightly engine stops the same way (a venv that differs from main's pins = no nightly = every gate full; main and the train carry the same `constraints.txt` today) |
| FIX-GATE3-2571 CD3-02 (`visual-run`, `lint` in the `--after` run) | fix verified (pure-Python check: `visual_decision` -> `run`); residual CD4-05 |
| FIX-GATE3-2571 CD3-03 (nightly hard failures) | fix verified (pure-Python check for `visual-run`, `addon_build`, `fe_static`); residual CD4-03 |
| FIX-GATE3-2571 CD3-04 (strict drift) | fix verified; `missing` and `not-in-tree` refuse too; operational point 2; residual CD4-10 |
| FIX-GATE3-2571 CD3-05 (default build, base platforms) | reads right; not executed (no docker here); operational point 4 |
| FIX-GATE3-2571 CD3-06, CD3-09, CD3-10 | fix verified by reading (`rerun_mode` also by the pure-Python check) |
| FIX-GATE3-2571 CD3-08 (`skipped_categories`) | fix verified for the two switches; residual CD4-02 |
| FIX-GATE3-2571 as a row | INCOMPLETE on paper only: CD4-04 (no test results) |
| FIX-CORE3-2571 CD3-11 | incomplete: reported, not repaired (CD4-06) |
| FIX-CORE3-2571 CD3-12 | fix verified |
| FIX-CORE3-2571 CD3-13 | fix verified for the mailed addresses; the re-held ones are CD4-07 (b) |
| FIX-CORE3-2571 CD3-14 | the rebinding, the deadline and the mapped address are fixed; NEW regression CD4-01 |
| FIX-CORE3-2571 CD3-15, CD3-17, CD3-18 | fix verified (CD3-18: a crafted archive can now cost up to 4 x 512 MB of repeated decompression before it is refused - bounded, administrator-only) |
| FIX-CORE3-2571 CD3-16 | fix verified; side note CD4-07 (b) |

CD3-19 .. CD3-24 belong to FIX-AUTOMATION3-2571, which is not in the train at `efd6909e6`: all six are still open at the head
reviewed (not re-reported).

## 4. Tests run and their results

- Workstation, one scratch script of pure function calls (not committed) against `scripts/gate` of `074447f93`:
  `gate2_verdict.classify`, `gate2_select.failed_files` / `rerun_only_selection` / `rerun_mode` / `visual_decision`,
  `gate_entry.full_run_completed` / `judge_nightly` on 11 synthetic reports. As printed: shard with files -> targeted, 2 files;
  shard without files / with an empty list -> full backend side; stale file names -> `NothingToRerun`, `rerun_mode` full; chunk
  with files -> 2 specs; `vite preview` -> full frontend side; `skipped_categories: [dev]` -> no anchor, nightly `broken`;
  `visual-run` + one test -> anchor complete, `visual_decision` = `run ...`, nightly `broken`; `addon_build` / `fe_static` + one
  test -> nightly `broken`; quarantined `shard 3` -> nightly `explained` (CD4-03).
- Workstation, one static scan script over `migrations/*.sql` (section 5).
- Runner (slot B, job `p2571q_cd_job.sh`, worktree `~/work/p2571q_cd` at `074447f93`): `test_gate_trust_2571.py`,
  `test_gate_addon_build.py`, `selftest_engine_sync.py`, `selftest_gate_trust.py` - NOT_RUN: the job waited 45 minutes behind the
  running release gate (831da0898, Playwright pool) and about 35 other slot B jobs, never started, and was withdrawn (process,
  worktree and files removed). The three CD3-01 / CD3-07 tests of that file are `engine_posix`, i.e. skipped on the workstation:
  as far as any record goes they have never run.
- NOT_RUN: a real engine run (`--resume`, `--after`, the quarantine re-run) end to end; docker build / `imagetools inspect`; the
  aarch64 image; any SMTP connection; pytest on the workstation; Playwright; anything on the lab.

## 5. Checked and fine

- FIX-GATE3: the requirements script (imports, the fingerprint inside its own try, a broken distribution cannot crash it); an
  empty fingerprint never resumes; `GATE_REQUIREMENTS_STOP=0` stays red and is no anchor; the same-sha `--after` path with and
  without `--full`; the renamed-report guard; the quarantine re-run keeps `--second` on the first report when no new report is
  written; `rerun_mode` on an unreadable or malformed report -> full limit; `fixture_lane.sh` exit 3.
- `gate2_verdict.py` read whole: non-test FAIL categories are hard (never rc 10); an expired, undated or over-long entry explains
  nothing.
- `gate_release.sh`: a failing `gate_entry.py` -> full tier; `--after` always goes through the anchor check.
- `engine_sync.py install`: atomic replace, backup once, refuses while a gate / nightly / entry check runs, verifies the hash.
- Nightly discovery: `gate_main_<sha>.checkpoint.json` / `.engine.json` in the nightly directory match the report glob; when a
  nightly writes no report they are judged as a report with no verdict / no backend -> not healthy (fail closed).
- Migrations ("64 tables the replay could not fill"): no migration is new in 2.57 (only the 0215 comment). A static scan of all
  migration files found 24 rebuild steps in 19 files; only three rebuild a table that has `ON DELETE CASCADE` children (0087
  `ticket_links`, 0117 `ticket_cost_claims`, 0186 `backup_offbox_targets`) - the three the 2570 pass replayed by hand. No other
  rebuilt table has a child table, so a rebuild under `foreign_keys=ON` cannot cascade there. The column-by-column copy lists of
  the other 21 steps were not compared.
- `automation_blueprints.py` read whole: closed service list, forbidden domains and names checked on the definition and again on
  the expanded config, text parameters refuse `{ } < >` (no template can enter), numbers refuse NaN / bool, the notify target must
  be an approved one, creation goes through the ordinary create path, created disabled. One dependency: the `scheduled_scene`
  blueprint takes any readable scene and `check_config` does not look at the scene's members, so what a scene may contain is
  decided by the ordinary save rules only - i.e. by CD3-21 / CD3-22, still open at this head.
- `door_run_guard.py` read whole: no item is converted (`CONVERSIONS is None`), every run / tile action / enable that reaches a
  WisKey door statically or possibly is refused; "present" is read from the database, not from the live sync.
- CD2-18 (weekly digest window) re-read: both ends are scheduled local instants. CD2-11 re-read: every failed disable after copy /
  split / restore / update is returned as a `not_disabled` warning. CD2-12 / CD2-13 / CD2-17 re-read with the FIX-CORE3 changes
  (CD4-01 and CD4-07 are what was found).

## 6. Still not covered

- The legacy v1.5.27 source is in neither this tree nor the main checkout: CD3-23 (`untilIso` format) stays PLAUSIBLE.
- The aarch64 image build and the content of the multi-arch base tag (no docker, no registry call).
- A real engine run of `--resume` / `--after` / the quarantine re-run with the FIX-GATE3 files.
- `branch_check.sh` beyond its visual / lint hooks, the `selftest_*` contents, `coverage_lane.*`, `gate_budget.py limit`.
- `automation_view.py` beyond the dry run and the visibility helpers (list filters, catalog, capture), `automation_ext.py`, `schedule_model.validate_draft` / `to_component_payload` in depth,
  `door_path_guard.check_config`, the bridge's runtime beyond `config_policy.py`, the frontend - not read in this pass.
- Column lists of the 21 rebuild migrations without child tables; no replay on a real old installation database.
- Home Assistant core's handling of `target` + `entity_id` (CD3-19) was not executed.
