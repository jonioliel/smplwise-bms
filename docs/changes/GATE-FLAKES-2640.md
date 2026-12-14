# GATE-FLAKES-2640 - the repeat offenders of the 2.59-2.63 gates, fixed at the cause

Branch `pilot/GATE-FLAKES-2640`, base `origin/release/2631-all` (`1c3ab802e`). Test code only: no product file changed, no pixel
baseline refreshed here. The pixel fix (section 2.5) removes a transient layer that the Linux baselines caught, so 12 baselines need the
train's runner refresh (section 6). The pixel fix commit is also named after **PIXEL-NOTICE-DARK-2631** (the 2.63.1 train row another
agent owns), so that row can take it instead of a second fix.

## 1. Input and ranking

Read on the runner, read-only (no tests, no builds there): the gate2 reports and their JSON / lane logs of release/2590-all
(`ea875e9db`, `34fcb7918`, `bde2d21a3`), release/2600-all (`65b490569`, `1ff517684`), release/2610-all (`37b986ac9`, `e18c81ac5`),
release/2620-all (`470a427d1`, `006b32f5b` = PASS), release/2630-all (`0c348b87f`, `ef4bb6261`, `3db899d80`), and the nightlies
27.11 - 12.12 (`~/smplwise-results/nightly/`; a nightly report lists only its first 20 flaky rows). "Flaky" = failed in the full
run, passed on its retry alone. Counted per report:

| # | test | lane | record | error kind | outcome |
|---|---|---|---|---|---|
| 1 | `test_gate_speed.py::test_plan_runs_nothing_and_prints_both_schedules` | backend | flaky in 7 of 7 full gates since 2600r1 | environment-dependent plan (memory budget) | **fixed** 2.2 |
| 2 | `test_presence.py::test_config_and_people_answer_while_the_write_lock_is_held` | backend | 2630r1, r2, r3; nightly 30.11 | 500 `database_busy` after a 10 s lock wait (shard only) | **fixed** 2.1 |
| 3 | `pixel-home-next-2500.spec.ts:62` wall notice board, all dark [desktop] | pixel | FAIL 2630r3 (41 px, pool and retry); FAIL nightly 01.12; flaky nightly 28.11 | pixel diff, bottom-left corner | **fixed** 2.5 (refresh needed) |
| 4 | `pixel-mb-filter-2520.spec.ts:30` home notice board on tower B dark [desktop] | pixel | flaky 2590r1, 2600r1, 2630r2, 2630r3 (56 px); nightly 28.11 | pixel diff, same corner | **fixed** 2.5 (refresh needed) |
| 5 | `layout-noticeboard-skins-2300.spec.ts:89` sign 1920x1080 / 16:10 [desktop] | preview | 2600r1, 2620r1 (x2), nightly 10.12 | `Expected: 7, Received: 6` after a blind 1.5 s wait | **fixed** 2.4 |
| 6 | `test_tempreport_297.py::test_the_audit_row_names_sender_recipient_and_time_but_never_the_number_or_the_link` | backend | nightly 12.12 | random-id collision with the asserted digits | **fixed** 2.3 |
| 7 | `test_wiskey_pkg_2590.py` (~21 tests), `test_wiskey_feed_2600.py` (~10), `test_wiskey_feed_ssrf_2600.py` (2) | backend | 5-6 runs each, once "failed twice" (2620r1) | `ha_too_old` from a leaked `ha_sync.STATE.ha_version` | already fixed in 2620r1 (`pin_ha_version`); not seen since |
| 8 | `test_util3_replace_2571.py` (2 tests) | backend | 6 + 3 runs | module-level clock | already fixed in 2620r1 (`_clock_at_test_start`); not seen since |
| 9 | `test_route_cache.py::test_the_product_app_answers_the_same_with_and_without_the_cache` | backend | 4 runs (2620r1, 2620r2, nightly 12.12, ...) | OpenAPI `paths` differ, cached vs plain app (shard only) | **not reproduced, not fixed** (section 4) |
| 10 | `unit-mfa-train-2500`, `unit-mfa-t095-rest-2530`, `unit-mfa-passkeys-2490`, `unit-mfa-recovery-codes-2490`, `unit-mfa-reset-channel-ui-2520` | preview + dev | ~7 runs over 5 specs, a different line each time | 5 s `toBeVisible` / `toContainText` / `toHaveCount`, a 60 s wait for `system-diagnostics`, `route.fetch: Test ended` | **not fixed** (section 4) |
| 11 | `evidence-schedules-list` | preview | 5 runs, different lines | timeouts | not investigated |
| 12 | `layout-skin-qa-2403.spec.ts:253` [desktop] | preview | 4 nightlies | `Target crashed` (renderer OOM) | environment, not a spec defect |
| 13 | `evidence-header-order-2620:428/432` | dev | 2630r1, r2 | frame-exact check on the Vite dev server | already quarantined (HEADER-ORDER-WARMUP-2631) and moved to the production lane; green in 2630r3 |
| 14 | `evidence-wiskey-people-native`, `screens.spec.ts`, `unit-local-user-create-2438`, `layout-page-background:92`, `layout-playback-stall:49`, `layout-dd-click:66`, `evidence-secrets-card:115` [tablet], `evidence-fix-video-2570:173`, `pixel-physical-confirm-2540:57` [mobile] | preview / pixel | 2-4 runs each | mostly timeouts | not investigated (below the cut) |
| 15 | `layout-update-screens.spec.ts:68` domus / dark [desktop] (added by RELEASE-2640-ALL, 2026-12-13) | preview | the train's PC run at `b62a45d0b` under load: failed once in the full desktop run (87 passed, 1 failed); alone with `--repeat-each=3`: **2 of 3 passed** with 0 findings, the third stopped by a browser crash (GPU / network service restarted) | layout finding `[target] button 59x28 < 44` (x8) in the run-verifying state at 320 px; domus / light, same layout, 0 findings | **watch** (lead 2026-12-13): a load flake while it stays one; if it shows in a quiet run, fix the button size (a 44 px target on touch layouts) |

## 2. Causes and fixes (one commit per cause)

### 2.1 Presence: an environment variable leaked by an earlier test (`9aca28fd0`)

`test_android_push_2550::test_config_reads_the_option_into_the_environment` cleared `SW_UNIFIEDPUSH_SERVERS` with
`monkeypatch.delenv(..., raising=False)` while it was absent. That records nothing to restore; `load_settings()` then writes
`os.environ` itself (`config.py`), so the value stayed in the process for every later test of the shard. With UnifiedPush on, the
presence test's first `GET /presence/config` creates the VAPID key pair (a write) and waits for the write lock the test is holding:
500 `database_busy` after 10 s. Alone, the variable is absent and the test passes.

Fix: the leaker uses `setenv` then `delenv` (the teardown now removes the variable); the presence test states its own precondition
(UnifiedPush off, the installation default) with `monkeypatch.delenv`.

### 2.2 gate_speed: the plan compared under whatever memory the shard left (`b60495aec`)

`release_gate.plan()` sizes the v2 Playwright pool under a memory cap, by default `MemAvailable` of the machine at that moment. Inside
a backend shard on the runner that is about 1-3 GB (the other shards hold the rest), so v2 gets 1-2 slots and plans slower than v1
(28,699 s vs 21,653 s in 2630r3) and the assertion `v2 < v1` fails; the retry runs after the shards with ~14 GB free and passes.
Reproduced on the PC with the plan of this branch: budget none / 64,000 MB -> v2 6,913 s; 14,700 -> 13,557 s; 10,000 -> 18,596 s;
1,500 / 3,000 / 6,000 -> 28,730 s > v1 21,793 s (the gate's numbers).

Fix: the test sets `GATE_PLAN_MEM_BUDGET_MB=14700` (the knob the engine documents for "a plan made elsewhere, or a test"): it compares
the two schedules on a runner-sized machine with nothing else running. The memory model keeps its own test
(`selftest_gate_plan_mem_2600`).

### 2.3 tempreport: the number's digits found inside a random id (`367158ad3`, refined in `625a3dee6`)

The audit check looked for the last four digits of the phone number ("0191") anywhere in the log; nightly 12.12 found them inside the
random building id `2c5aca0191b4590b`. A 16-hex id holds a given 4-digit string with p ~ 13/65,536 and the log carries dozens of ids.

Fix: the "0191" search runs on the log with the random hex identifiers (12-64 hex characters with at least one letter a-f)
replaced by `<id>`; a run of digits of any length - the number itself or any variant of it - is never scrubbed, so a leak of the
number is still a hit. The other assertions are unchanged.

### 2.4 Notice board styles: a blind 1.5 s per turn (`1ac739fe6`)

The Ink / Sign test stepped through the seven notices with `cmd('next')` + `waitForTimeout(1500)` and read `.first()` title of the
stage. Under a gate's load Sign's strip transition was not over after 1.5 s, the old message was still first on the stage, the same
title was read twice: `Expected: 7, Received: 6`. Fix: each turn waits with `lobbyTurn` (tests/notice-tv-fixtures.ts, used by the
luxury / hi-tech specs since 656b56147): a new title, one message left on the stage, no finite animation running there.

### 2.5 Dark notice-board pixel shots: the PERF-2490 probe layer in the corner (`e9f339d8d`, also PIXEL-NOTICE-DARK-2631)

What differs: both specs open the home without pinning the look's `performance` dial, so it is `auto`, and `design/performance.ts`
runs its frame probe at idle after the load: a fixed 380 x 280 layer at the bottom inline-end corner (bottom-left in Hebrew) with a
`repeating-linear-gradient` of white / #222 / #e33 22 px stripes under a blurred pane, at opacity 0.02, z-index max, for ~700 ms of
frames. The Linux baselines caught it: all 12 board / rooms baselines of the two specs carry faint vertical bars at x 0-380 of the
bottom 180 px (desktop `main` shot, i.e. page y 620-800) or 144 px (phone), right edge at x 380 on every row; the PC renders never
did. A shot taken before or after the probe therefore differs in that corner. In dark the bars are relatively strong: 41 px over
Playwright's threshold in 2630r3 (pool and retry alone, the same count) and 56 px for the tower-B board, over the 40 allowed; in light
they stay under the limit, which is why only the dark shots ever failed. On the PC the same layer, injected over the pinned page,
measures 33 px (dark) and 8 px (light) against the page without it.

Most pixel specs already pin the dial (`?look=performance:full`, design/look.ts: "a page pinned with ?look=performance:full is
deterministic: the pixel specs rely on it"). Fix: `pixel-home-next-2500.spec.ts` (`openWall` and the wall settings test) and
`mb-filter-2520-mocks.ts` `openHomeList` open the page with `?look=performance:full`. Checked on the PC: unpinned, the probe ran
(its verdict is written to `localStorage['sw.ui.performance']`); pinned, nothing is written - the probe never starts. The home styles
do not read the tier, and `auto` already draws `full` until the probe's verdict, so the pin changes nothing else in these shots.

## 3. Stress evidence (PC, `vite preview` of this branch's build)

Backend: the venv's Python 3.12 from `smplwise_vms/backend`. Frontend: the built UI served by `vite preview`, specs run from this
branch's `frontend/` against PC-local baselines kept outside the repository (scratch config, not committed). The PC was shared with
other agents at up to 100 % CPU; midway the coordinator capped this row at 2 Playwright workers, so the frontend "after" runs
below are at 2 workers with `--repeat-each`, not the heavier parallel load first planned.

| fix | before | after |
|---|---|---|
| 2.1 presence | leaker then victim in one process, original code: **1 failed, every time** (500 `database_busy` after the 10 s wait); leaker + a probe test asserting the variable is gone afterwards: probe **failed** | leaker + probe: 2 passed. Leaker then victim in a loop, each run one pytest process with the leaker, the presence test and the gate_speed test in a hostile environment (`SW_UNIFIEDPUSH_SERVERS` set in the process, `GATE_PLAN_MEM_BUDGET_MB=1500`): 15 runs -> 13 passed, 2 killed by the loop's own 300 s per-run limit at 100 % CPU (output stops after the first test, no failure line; the presence fixture's setup alone took 67 s under that load); again with a 900 s limit: **5 of 5 passed** (50-93 s each) |
| 2.2 gate_speed | the original test with `GATE_PLAN_MEM_BUDGET_MB=1500`: **failed**, `assert 28764.0 < 21901.2` | passes in every loop run above (same 1,500 MB environment) |
| 2.3 tempreport | forced collision (`secrets.token_hex` patched so every id starts with "0191"): **failed**, `'0191' is contained here` | forced test: passed (both versions of the scrub); the whole file: 18 passed |
| 2.4 Ink / Sign | the original spec, Sign x 4 sizes, `--repeat-each=15`, 2 workers: 60 passed (9.2 min) - **not reproduced** at the load this PC was allowed (the gate runs its Playwright pool beside the backend shards) | both skins x 4 sizes once: 8 passed; Sign x 4 sizes, `--repeat-each=15`, 2 workers: **60 passed** (6.5 min) |
| 2.5 pixel | unpinned, zero-tolerance copies (`maxDiffPixels: 0, threshold: 0`) of the 7 desktop tests of both specs, `--repeat-each=20`, 6 workers: 140 passed - on this PC the probe ends before the shot, so the flake does not reproduce by itself. The mechanism, reproduced: the layer injected exactly as `mountProbeLayer()` draws it over the pinned board = **33 px (dark) / 8 px (light)** different at Playwright's default threshold | probe started? unpinned: a verdict was cached (it ran); pinned: nothing cached (never started). Pinned zero-tolerance copies of the 12 board / rooms tests (desktop + phone, light + dark), `--repeat-each=8`, 2 workers: **95 passed, 0 pixel differences**; 1 failed before any shot - the spec's own unchanged 5 s wait for the home shell's first render (`.hs.v2`) on the phone project, at 100 % CPU on the PC (never seen in the runner logs). An earlier 4-5 worker attempt was stopped at the coordinator's request after 34 runs, 0 differences |

All four touched backend files in one run: 91 passed, 1 skipped.

## 4. Not reproduced / not fixed

- **route_cache** (`test_route_cache.py`, 4 shard-only runs): the cached and the plain app's OpenAPI `paths` differ. The cache
  (`tests/support/route_cache.py`) memoises FastAPI's `_EffectiveRouteContext.from_api_route` process-wide; the likely cause is a
  route context memoised while an earlier test had a dependency or annotation monkeypatched, but no candidate was found; the reports
  keep only the first lines of the diff, it passes alone, and a shard's order was not replayed on the PC. Left as is.
- **MFA step-up specs** (`unit-mfa-*`, ~7 runs over 5 specs): a different assertion every time (dialog count, a 5 s visible / text,
  a 60 s wait for `system-diagnostics`, `route.fetch: Test ended`), in both the dev and the preview lane, all in heavy nightlies. They
  look like load symptoms rather than one race; not stress-run here.
- **Renderer crashes** (`layout-skin-qa-2403:253`, `Target crashed`): renderer OOM on the runner, not a spec defect.
- The rows under the cut in table row 14 were not investigated.

## 5. Product follow-up (not changed here)

`GET /presence/config` performs the lazy VAPID key write when UnifiedPush is on (`services/mobile_push.py` `unifiedpush_config()`):
a read request that can wait for the write lock. The push server id already moved to start-up for the same reason
(`startup_steps.ensure_push_server_id`); the VAPID pair could follow. Recorded for the lead; no product change in this row.

Test follow-up: 30 other `pixel-*.spec.ts` files still open the page with the dial at `auto` (among them the home specs
`pixel-home-fb-2431`, `pixel-home-auditfix-2437`, `pixel-home-gaps-2436`, `pixel-home-account-2530`, `pixel-shades-home-2590`). Any of
their shots that covers the bottom inline-end 380 x 280 corner can catch the probe the same way. A scan of every full-viewport Linux
baseline for the layer (top edge 280 px above the bottom, right edge at x 380) found none; element shots of other specs were not
checked. Pinning the dial in a shared open helper (or an init script that writes a valid `sw.ui.performance` verdict) would close the
class; not done here to keep this row to the offenders.

## 6. Pixel baselines for the train's runner refresh

The probe layer is in these Linux baselines; with the fix it is never drawn, so the shots lose the bars. Refresh on the runner
(`--update-snapshots`) when this branch joins a train:

- `pixel-home-next-2500.spec.ts-snapshots/home-next-wall-board-{light,dark}-1440-desktop-linux.png`
- `pixel-home-next-2500.spec.ts-snapshots/home-next-wall-board-{light,dark}-390-mobile-linux.png`
- `pixel-mb-filter-2520.spec.ts-snapshots/mb-filter-home-notices-{light,dark}-1440-desktop-linux.png`
- `pixel-mb-filter-2520.spec.ts-snapshots/mb-filter-home-notices-{light,dark}-390-mobile-linux.png`
- `pixel-mb-filter-2520.spec.ts-snapshots/mb-filter-home-rooms-{light,dark}-1440-desktop-linux.png`
- `pixel-mb-filter-2520.spec.ts-snapshots/mb-filter-home-rooms-{light,dark}-390-mobile-linux.png`

Until then the two dark desktop shots are expected to fail every time (41 / 56 px, as in 2630r3); the light and phone shots may
pass or fail. The desktop sheet and settings shots of the same specs do not carry the layer (no edge at x 380). The phone sheet and
settings shots are narrower than the layer and could not be checked that way: if the refresh run shows them changed, refresh them
too. The resident shots never probe (that flow emulates reduced motion, a weak capability, so `auto` resolves without a probe).
