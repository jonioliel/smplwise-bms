# Runner fixture job

Playwright specs that need a live fixture backend used to be skipped by `run_smart.py spec` (dev server, no backend), and agents
started the fixture by hand over ssh. The `fixture` job does it in one command.

    python private/runner/run_smart.py fixture <branch> [spec ...] [--project=desktop|tablet|mobile] [--no-build]
    # example: run_smart.py fixture pilot/x evidence-arx-second-factor --project=desktop

Chain: `run_smart.py fixture` -> ssh -> `~/run_remote.sh fixture <branch> ...` -> `scripts/fixture_job.py` of the branch worktree.

## What it does
1. `run_remote.sh fixture` takes `~/.smplwise-tests.lock` SHARED (same as `visual`): it waits up to `SW_LOCK_WAIT` s (default 900)
   while a release gate or the nightly run holds it exclusively, and never fights it.
2. `fixture_job.py`: `npm run build`, then per group of `frontend/tests/fixtures/fixture_specs.json`: the fixture backend
   (`devices_fake_ha.py` or `arx_fake_ha.py`) on a free port range with its own empty data dir, the optional seed, `vite preview`
   of `frontend/dist` proxying to it (`SW_API_PORT`), then `npx playwright test` (workers=1, JSON report) with the group's
   `pw_env` (`SW_LIVE=1` plus `SW_DEVICES_FIXTURE=1` or `SW_ARX_FIXTURE=1`). Same env, ports and teardown as the gate's
   `playwright-fixture` phase, plus the `arx` group's extra free ports (fake HA at port+2).
3. Teardown: SIGTERM then SIGKILL to the process groups it started (`start_new_session`), nothing by name. Verdict per run: PASS only
   when Playwright exited 0 and at least one test really ran (all-skipped = FAIL). Output lines `FIXTURE_RESULT ...` and
   `FIXTURE_PASS` / `FIXTURE_FAIL`; logs in a temp dir printed on the last line (on the runner).
4. No real Home Assistant or device: both fixtures force `.test` hosts and refuse to run inside the add-on.

## One list for the gate and the job
`frontend/tests/fixtures/fixture_specs.json`: groups with `script`, optional `seed`, `pw_env`, `extra_ports`, and `specs`
(`gate` flag, default projects). `scripts/gate/release_gate.py` reads it (`FIXTURE_SPECS` = specs with `"gate": true`, falling back
to the built-in default when the JSON is not beside the script, as in the `~/` copy on the runner); `test_fixture_job.py` pins that
both agree.

**GATE-FIXTURE-LANE-2530 (2026-11-25):** the gate now runs EVERY group with a `"gate": true` spec, each with its own backend (or none: `"script": null`), env (`backend_env`, `pw_env` with `{port}` / `{port+N}` / `{out}`) and `then` stages; the groups come from the worktree under test, and the projects from the JSON (else the header). New gate specs: floorstrip, home-screen (devices), evidence-nvrless-cameras-2412 (nvrless_cameras b then a, nvrless_recorder d), evidence-media-players-live (media_ma, media_sonos), devpolish-2331-shoot and the two hand-switch home shot specs (no backend). `fixture_job.py --gate` runs that set; `scripts/gate/fixture_lane.sh` runs it through the engine (docs/testing/GATE_LANES.md section 5). A spec may sit in more than one group. The `wiskey` group is listed for the job only (`"gate": false`, its specs predate the native people screen).

**STALE-FIXTURE-SPECS-2530 (2026-11-26):** `evidence-media-players-live` (media_ma, media_sonos) and `evidence-wiskey-people` /
`-editor` / `-capture` (wiskey) are `"gate": true`, after the spec guesses were settled against the merged product (one product fix:
a group leave is read back from the group, `services/ha_actions.still_grouped_elsewhere`) and the WisKey specs were rewritten for the
native people screen. New group `no_ha` (`frontend/tests/fixtures/no_ha_backend.py`: the real backend with no Home Assistant at all)
runs part 1 of `evidence-wiskey-people` (desktop + mobile), also `"gate": true`. No pixel baseline is involved.

**FIX-SECURITY2-2570 (2026-11-28, deep review 2.57 SA2-05 c):** group `arx` (`arx_fake_ha.py`, desktop only) joined the gate with
`evidence-arx-second-factor` (enrol, sign in with the code, no replay, administrator reset - its reset step now sends the typed username,
`{"confirm"}`, MFA-RESET-HARDENING-2510), `evidence-local-user-create-2438` and `evidence-arx-admin-default` (added to the group), all
`"gate": true`. `evidence-arx-remote` was added to the group. **CAL-MINE-SPECS-2580 (2026-11-29):** `evidence-arx-sessions` (own users `ofer` / `ron`, counts over
their rows only, retrying reload of a revoked browser) and `evidence-arx-remote` (sign-out reopens the user menu until the click lands)
are `"gate": true` too: the whole arx group, 5 runs on the runner, 12 passed each. No spec calls `toHaveScreenshot`; no pixel baseline is involved.

**What the gate ran before:** `evidence-camera-card.spec.ts`, and since CURVEDGATE-297 (2026-10-27) also `evidence-curved-walls.spec.ts`
and `evidence-curve-points.spec.ts` (group `devices`, the same `devices_fake_ha.py` backend the gate's fixture phase starts), are
`"gate": true`. The gate runs fixture specs on every project (header `--project=` flags win); both curved-wall specs skip every
test outside `desktop` / `mobile`, so the tablet project adds only skips. No gate baseline (pixel) is involved: neither spec calls
`toHaveScreenshot`. Before the promotion both specs were `"gate": false`. The four specs added to the list
(`evidence-arx-second-factor`, `evidence-arx-sessions`, `evidence-custom-roles`, `evidence-plan-package` live part) are
`"gate": false`: the job can run them, the gate still does not. Promoting one is a one-flag change plus a gate baseline refresh;
note it here when done. `evidence-local-user-create-2438` (group `arx`, desktop, `"gate": false`) was added on 2026-11-18
(CR-LOCAL-USER-CREATE-2438: the Arx-users create form and the administrator-set password on the real backend). `evidence-custom-roles` uses group `devices_floor`, which runs `seed_floor_plan.py` (a site / floor with a
published plan and two cameras through the backend's own routes) because that spec was written against the developer database.

## The nightly set: specs that run only on request (NIGHTLY-SPECS-2850)
`python scripts/fixture_job.py --nightly [--no-build]` runs the specs with `"nightly": true` and nothing else: 16 files that skip themselves in every
gate because nobody sets their variable. A spec is either `gate` or `nightly`, never both; no gate reads the flag, so a gate's list and length stay as
they are. One size per spec. Groups: `nightly_pictures` (no backend), `nightly_dev` (pages that are not in the build), `nightly_people`
(`devices_fake_ha.py` + `seed_nightly_people.py`: a floor, more people, more than four cameras, events of today), `nightly_alarm`, `nightly_pages`
(`tests/support/page_access_server.py`).

`nightly_tests.sh` runs it on `main` after the engine, report only (NIGHTLY-SPECS-2850).

Keys of this job alone, which a group with a gate spec may not use (a test says so): `"server": "dev"` (the Vite dev server through
`frontend/scripts/dev-server.mjs`, with a dependency cache of its own), `script_args`, and the placeholder `{data}` (the group's data folder).
Every `FIXTURE_RESULT` line ends with `secs=`.

A new spec file that runs only on request and is in no group fails `npm run lint:tests` (rule `arx/on-request-spec`,
`frontend/scripts/on-request-rule.mjs`). The files that existed before the rule are in `frontend/tests/on-request-known.json`; that list only gets shorter.

## Runner files (private/runner, gitignored; backups beside them, suffix `.bak-fixture-20261006`)
`run_remote.sh` (new `fixture` mode, shared lock for visual and fixture), `run_smart.py` (`JOB_MODE["fixture"] = "fixture"`, usage text),
`run_smart_README_HE.md`, `tests/test_run_smart.py` (one new test). Install `run_remote.sh` as `~/run_remote.sh` on the runner.
