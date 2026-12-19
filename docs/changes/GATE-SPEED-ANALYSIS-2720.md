# GATE-SPEED-ANALYSIS-2720 - where the time of the full gate goes, and what could save it

Branch `pilot/GATE-SPEED-ANALYSIS-2720` (base `origin/pilot/TRAIN-2740`). **A document only: no engine, script, test or product file is
changed.** The numbers are measured from the recorded runs; every saving below is an **estimate** (the arithmetic is shown), not a
measurement - nothing was re-run to prove it.

## 0. Summary

* A full gate takes **187-195 min** (2.70-2.73), against a cap of 240 min. Since 2.62 it moved between 155 and 200 min and sits at the top
  of that range since 2.64.1 (section 2).
* The wall time is **not** one bottleneck. The 2.73 full run (`935d17395`, 194 min) has three stretches of about equal length:

| stretch (wall time) | what limits it | CPU busy | idle CPU |
|---|---|---|---|
| 281-3893 s (54 min) | **memory**: the 3 backend shards keep 8949 MB of the 14.7 GB, so the pool is capped at **2 of 10** slots | 44 % | 539 core-min |
| 3893-7135 s (54 min) | **CPU**: 10 slots, load up to 39 on 16 cores | 91 % | 79 core-min |
| 7135-11618 s (75 min) | **shape of the plan**: one 6-worker job runs alone, 4 slots idle | 67 % | 394 core-min |

* 1,034 of the run's 3,099 core-minutes (33 %) are idle, almost all in the first and the last stretch. At 100 % CPU the same work would
  take about **129 min**, at a realistic 85 % about **152 min**. So **about 40 min (20 %) is the reachable saving of the full run**, by
  scheduling and memory alone (section 4).
* The largest single saving is not in the run at all: the 2.73 second run was a **full** run (194 min) because the coverage anchor refused
  a targeted run (49 commits behind, limit 20, while only 28 of 40 product files changed). A targeted run is 12-26 min.
* The backend is **not** on the critical path (it ends at 3893 s of 11618 s). It matters only because its memory holds the pool at 2 slots.

## 1. Sources and method

Read-only on the runner: the reports `gate_release-27*.json / .md / .gate2.md / .checkpoint.json`, the gate-2 wrapper logs, and, for the
2.73 full run `935d17395`, the backend junit XML of the 3 big shards and the Playwright JSON of the 8 one-worker preview chunks, the big
preview job and the dev job. Nothing was started, stopped, cleaned or written on the runner; no host name, address or account is quoted.
In the repository: `docs/changes/RELEASE-27*-TRAIN.md`, `GATE-SPEED-2550.md`, `scripts/gate/release_gate*.sh`, `release_gate.py`,
`gate_entry.py`.

Runs read (all tier L):

| run | head | kind | verdict | wall | slots / cap at start | CPU busy | max load1 | min MemAvailable |
|---|---|---|---|---|---|---|---|---|
| 2.70 r1 | `583dfd457` | full | fail (18) | 187 min | 10 / 2 | 74 % | 40.7 | 840 MB |
| 2.70 r2 | `219f0d797` | full | pass | 187 min | 10 / 2 | 75 % | 42.8 | 456 MB |
| 2.71 r1 | `6e65fd33c` | full | fail (3) | 188 min | 10 / 2 | 66 % | 35.8 | 2344 MB |
| 2.71 r2 | `f48200ca2` | targeted | pass | 26 min | 10 / 5 | 25 % | 12.5 | 5538 MB |
| 2.72 r1 | `bc0652bb2` | full | fail (4) | 192 min | 10 / 2 | 66 % | 37.0 | 2302 MB |
| 2.72 r2 | `da23ffb1e` | targeted | pass | 12 min | 10 / 7 | 36 % | 15.0 | 5056 MB |
| 2.73 r1 | `6ceda1edb` | full | fail (6) | 192 min | 10 / 2 | 66 % | 37.0 | 2386 MB |
| 2.73 r2 | `935d17395` | **full** (anchor refused) | pass | 194 min | 10 / 2 | 67 % | 39.2 | 2579 MB |

"cap at start" is the memory-bound Playwright slot cap (GATE-MEM-2630). The per-file and per-job sections below use the 2.73 r2 run
(`935d17395`) because it is the newest full run and its logs are kept; the 2.71-2.73 r1 runs have the same shape (section 3.3).

## 2. Trend: wall time of the full runs

| version | full runs | wall (min) | backend tests | preview tests | note |
|---|---|---|---|---|---|
| 2.59-2.61 | 3 | 193, 202, 161 | 47.8-48.3k | 26.9-27.6k | slot cap 6-8 |
| 2.62 | 2 | 200, 172 | 48.4k | 28.0k | |
| 2.63 | 8 | 157-166 | 48.7k | 28.4-28.6k | memory cap 2 slots from here |
| 2.64 | 3 | 155-167 | 49.2-49.7k | 29.2-29.9k | |
| 2.64.1 | 1 | **195** | 50.0k | 30.2k | +28 min for +0.3k preview tests (not explained by the test count) |
| 2.66-2.67 | 3 | 184-188 | 50.2-50.7k | 30.7-31.1k | |
| 2.69-2.70 | 4 | 181-187 | 51.5-51.6k | 31.9k | |
| 2.71-2.73 | 4 | 188-194 | 51.6-52.1k | 32.0-32.2k | |

Backend +9 %, preview +20 % in tests since 2.59 (and the pool still takes 11.3 ks, the same as the 2.54 gate with 8 slots). The jump at
2.64.1 is the only step; the rest is a slow rise. The backend got much faster in the same period (2.54: 4 shards of about 10,500 s;
now 3 shards of about 3,870 s with more tests) and the wall time did not follow, because the Playwright pool, not the backend, is the end
of the run.

## 3. Where the time of the 2.73 full run goes

### 3.1 Phases (report `phases`, seconds)

| phase | seconds | note |
|---|---|---|
| spec-lint, modules, backend start, build-resident | 0-1 each | |
| tsc | 58 | parallel with the backend |
| build | 22 | |
| release_check | 6 | |
| fe_static (bundle budget, unused exports, ESLint) | 3 | the report shows ESLint as 11,523 s: that is its wait for the end of the run, not its work |
| early layout stage (3 jobs, 21 spec files) | 183 | ends at about 281 s; the pool starts here |
| **Playwright pool** | **11,336** | 98 % of the wall |
| add-on image check | about 141 | parallel, never on the path |
| backend (3 big shards + 3 single-file shards) | ends at 3811 / 3871 / 3893 s | parallel, not on the path |

### 3.2 Backend shards (3 big + 3 single-file)

| shard | files | tests | test-seconds | wall (s) | peak RSS (MB) |
|---|---|---|---|---|---|
| 1 | 463 | 22,950 | 3,731 | 3,868 | 3,300 |
| 2 | 463 | 14,364 | 3,696 | 3,811-3,893 (cap series) | 2,811 |
| 3 | 464 | 14,791 | 3,672 | 3,811-3,893 (cap series) | 3,245 |
| 4 / 5 / 6 (one file each) | 1 | not read | not read | 18-29 (weight) | 648 / 1,180 / 1,331 |

The three shards are balanced to within 2 % by recorded time (the file counts differ because shard 1 holds the many cheap files).
Total 11,099 test-seconds over 52,105 tests (mean 0.21 s).

| slice of the backend | tests | test-seconds | share |
|---|---|---|---|
| tests of 5 s or more | 134 | 1,584 | 14 % |
| 1 s to 5 s | 2,686 | 4,270 | 38 % |
| 0.1 s to 1 s | about 13,000 | about 5,100 | 46 % |
| under 0.1 s | about 36,300 | about 120 | 1 % |

The cost is **flat**: the 10 slowest files are 10 % of the time, the 30 slowest 20 %, the 100 slowest 40 %. No single file is a target.

| rank | file | test-seconds | tests |
|---|---|---|---|
| 1 | `test_get_routes_read_conn` | 184 | 821 |
| 2 | `test_doorwin_watch` | 155 | 22 |
| 3 | `test_support_window_2670` | 125 | 70 |
| 4 | `test_db_gate_stray_detector` | 119 | 6 |
| 5 | `test_wiskey_m12_s3_maintenance` | 108 | 52 |
| 6 | `test_report_uptime_2650` | 96 | 54 |
| 7 | `test_access_grants` | 96 | 72 |
| 8 | `test_tenants_gate_attacks_2690` | 80 | 76 |
| 9 | `test_bridge_keyrot_harness_295` | 75 | 34 |
| 10 | `test_capture_lease_local_actor` | 72 | 43 |

The six tests of 30 s or more are 266 s in all (the slowest three: 61, 60 and 54 s, in `test_db_gate_stray_detector` and `test_support_window_2670`).
The fresh-test-app cost is already cut by the migrated-database template (`GATESPEED-293`); what is left is app start-up and waits per test
(not measured here: NOT_RUN, would need a profile).

**Memory of the shards.** A shard's resident memory grows almost linearly from about 100 MB to 2.8-3.3 GB over its 3,870 s (it is not
released between files). The engine reserves a flat 2,983 MB per shard from the first second ("a share of 7,500 MB growth plus 500 MB").
The measured sum of the three shards (sampled every 60 s): 2.1 GB at 300 s, 3.9 GB at 700 s, 6.4 GB at 1,200 s, 7.0 GB at 1,800 s, 8.3 GB at 3,000 s, 9.3 GB at 3,800 s, against 8.9 GB reserved the whole time. So the unused reserve is large only in the first 1,200 s (6.8 GB at 300 s, 2.6 GB at 1,200 s) and gone after about 2,000 s.

### 3.3 The Playwright pool

Pool jobs of the 2.73 r2 run (47 jobs; slot-seconds = workers x wall):

| group | jobs | spec files | slot-seconds | share | longest job (s) |
|---|---|---|---|---|---|
| preview, one parallel job (6 workers) | 1 | 1,129 | 26,898 | 40.7 % | 4,483 |
| preview, `--workers=1` chunks | 8 | 267 | 15,789 | 23.9 % | 2,836 |
| dev (Vite) other | 11 | 65 | 6,864 | 10.4 % | 1,073 |
| dev `--workers=1` chunks | 4 | 31 | 6,392 | 9.7 % | 1,628 |
| preview other (single-file and small jobs) | 9 | 92 | 3,520 | 5.3 % | 1,100 |
| pixel (2 chunks) | 2 | 77 | 3,192 | 4.8 % | 1,612 |
| fixture (own backends) | 11 | 21 | 3,186 | 4.8 % | 527 |
| visual | 1 | 0 | 260 | 0.4 % | 65 |
| **total** | 47 | | **66,101** | | |

The pool had 10 slots and 11,337 s, so 113,370 slot-seconds were available: **58 % used** (the same 58-59 % in the 2.71-2.73 r1 runs;
75-77 % in 2.70, before the cap).

Slots busy by period (the pool starts about 281 s after the run starts):

| pool time | cap | slots busy (mean) | what runs |
|---|---|---|---|
| 0-3,612 s | 2 | 2.0 | two `--workers=1` preview chunks at a time (est 1,856 s each) |
| 3,612-6,854 s | 10 | 9.7 | the rest of the chunks, dev, pixel, fixtures, visual |
| 6,854-11,337 s | 10 | **6.0** | only `preview_desktop-tablet-mobile` (6 workers, 1,129 files), 4,483 s |

**Queueing inside the pool.** The plan queues every job at second 0, so a job's start time is its wait. The big 6-worker preview job and the
3-worker dev job were "wider than the memory cap" and waited for the shards (guard message in the log). After the cap rose at 3,611 s
the big job was **still not started**: the ten slots were filled by one-worker chunks that were already waiting, and a 6-slot job only
fits when six slots are free at once. It started at 6,854 s, when everything else had drained, and it then had the pool to itself. The
engine's own plan (log line "memory plan") predicted this: "planned pool about 154 min (about 110 min without the cap, 7.1 effective
slots)". The live memory guard held a job 4 times, 53 s in all (lowest "left after the job" 852 MB): negligible.

**The one-worker chunks are unbalanced.** The planner splits the `--workers=1` files into 8 preview chunks of equal *estimated* cost
(about 1,856 s). The measured wall and the ratio to the estimate:

| chunk (2.73 r2) | files | est (s) | start (s) | wall (s) | wall / est |
|---|---|---|---|---|---|
| c2 | 32 | 1,856 | 0 | 1,395 | 0.75 |
| c4 | 33 | 1,856 | 0 | 1,475 | 0.79 |
| c5 | 32 | 1,856 | 1,395 | 1,415 | 0.76 |
| c0 | 30 | 1,856 | 1,475 | 1,239 | 0.67 |
| c1 | 30 | 1,856 | 2,714 | 2,134 | 1.15 |
| c7 | 33 | 1,856 | 2,810 | 2,542 | 1.37 |
| c6 | 45 | 1,856 | 3,590 | 2,836 | 1.53 |
| c3 | 32 | 1,833 | 3,613 | 2,753 | 1.50 |

The same file set takes 0.67-0.79 of its estimate on a quiet machine (2 slots, 44 % CPU) and 1.15-1.53 on a saturated one (10 slots,
91 % CPU): **test-seconds are not constant; they stretch with CPU load.** The estimates come from the history and mix both conditions.
The 2.71-2.73 r1 runs show the same ratios (0.59-0.78 early, 1.14-1.34 late).

**Per-file cost of the preview and dev specs** (test-seconds, all three viewports, from the Playwright JSON of the three kinds of job):
total 44,123 test-seconds = 25,640 (big job) + 15,571 (chunks) + 2,912 (dev).

| spec files by cost | files | test-seconds | share |
|---|---|---|---|
| under 5 s | 796 | 365 | 1 % |
| 5-30 s | 257 | 4,105 | 9 % |
| 30-100 s | 226 | 12,605 | 29 % |
| 100-300 s | 88 | 14,135 | 32 % |
| over 300 s | 26 | 12,913 | 29 % |

| rank | spec file | job | test-seconds |
|---|---|---|---|
| 1 | `evidence-wall-retry-2660` | big | 1,354 |
| 2 | `evidence-nn1-p2` | big | 867 |
| 3 | `evidence-automations-list` | chunk | 779 |
| 4 | `layout-skin-qa-2403` | big | 596 |
| 5 | `evidence-system-update-apply` | big | 548 |
| 6 | `evidence-replay-3d` | big | 539 |
| 7 | `evidence-menu-opaque` | chunk | 526 |
| 8 | `uxrest-states` | big | 524 |
| 9 | `layout-tickets` | chunk | 514 |
| 10 | `evidence-wall-perf-2640` | big | 480 |

By name prefix: `evidence-*` 28,143 s (64 %: desktop 13,405, tablet 6,519, mobile 8,219), `layout-*` 8,664 s (20 %), `unit-*` 3,902 s,
`uxrest-*` 801 s. By viewport: desktop 23,961, mobile 11,229, tablet 8,934 s (20 %). Tests of 5 s or more are 793 tests and 12,139 s
(47 %) of the big job; 28,316 tests under 1 s add up to 944 s. Skipped tests cost 85 s: not a target. No retry ran in any of these
jobs (0 retries), so no time is lost to retries.

**Inside the big job** the work is well spread: 6 workers, each busy 2,070-2,230 s of the 4,483 s wall (sum of test time 25,555 s / 6 = 4,259 s of 4,479 s), 95 % efficient. The only waste is that it runs 6 wide in a pool of 10, alone.

### 3.4 Memory

| item | value |
|---|---|
| memory available to the gate (15.7 GB machine) | 14,706 MB |
| plan | 3 shards x 2,983 + 1,200 reserve + 400 shm + 2,000 floor leave room for **2** slots of 1,000 MB; the cap rises to 5 / 8 / 10 as shards end |
| lowest MemAvailable | 2,439 MB at 3,800 s (when the shards were largest) |
| peak resident by kind (MB) | Playwright workers 6,518; Chrome renderers 4,887; other Chrome 5,218; ESLint+tsc 3,653; Vite 3,156; Playwright runners 3,011; other 2,765 |
| headless renderers raised to the OOM-first score | 7,643 (the guard) |
| `/dev/shm` peak | 197 MB (of 400 reserved) |
| OOM kills / shard re-runs | 0 / 0 |

The memory plan works (no kill, no re-run) but it is **static and pessimistic early**: the shards are small in the first 15-30 minutes and
are charged their peak. It is also real at the end of the backend: 2.4 GB left at 3,800 s with only 2 slots running means the shards,
not the browsers, are the large item.

### 3.5 Queue and gaps

| where | measured | note |
|---|---|---|
| the release gate itself | no queue | `release_gate2.sh` takes the tests lock with `flock -n` and exits with "lock busy" instead of waiting |
| inside the pool | see 3.3 | wide jobs wait for slots (6,854 s for the big job); that wait is the tail problem |
| memory guard holds | 4 holds, 53 s in 2.73 r2 | negligible |
| between the first and the second run of a train | 2.70: 87 min, 2.71: 14 min, 2.72: 41 min, 2.73: 60 min | fix, merge, install of the engine, start; not machine time |
| runner entry check (old `entry_*.json`, 101 reports of 14-18 Nov) | waited up to 23 h for the lock (median about 10 h), ran 4-173 min | the FIFO queue (GATE-FIFO-2436) fixed the order, not the length; these reports end on 18 Nov |
| push check today (`push_status.json`, 143 branches since 10 Dec) | run time median 30 s, 90th percentile 553 s, longest 1,339 s; 5.9 h in all | **its queue wait is not recorded**, so it is not measured here |

### 3.6 Targeted ("after") runs

| run | wall | critical path |
|---|---|---|
| 2.69 r3 `f9160b3de` | 13 min | not read (report only) |
| 2.71 r2 `f48200ca2` | 26 min | backend wait 896 s (13,662 tests: 3 shards of 1,822 s weight) |
| 2.72 r2 `da23ffb1e` | 12 min | one `--workers=1` job of 8 files (est 640 s, wall 574 s); pool 21 % used |
| 2.73 r2 | **194 min (full)** | the anchor refused the targeted tier (below) |

A targeted run costs 6-13 % of a full run. For 2.70 the second run was also full (187 min): the anchor check did not exist yet.

**Why 2.73 r2 was full.** Coverage anchor TR-09 (`gate_entry.py`, `GATE2_ANCHOR_MAX_COMMITS` = 20, `..._MAX_HOURS` = 36,
`..._MAX_PRODUCT_FILES` = 40): the anchor report was 1 h old (limit 36 h), the change touched **28** product files (limit 40) and was
**49** commits behind (limit 20). Only the commit count refused. The train's after-part merged 30 rows, so 49 commits is normal for a
train, and the commit count does not measure how much code changed.

### 3.7 What the failing first runs cost

Every first full run since 2.58 failed except one (2.64.1) - 2.70 18 items, 2.71 3, 2.72 4, 2.73 6. They are few and
small: 2.71 failed on one stale-bundle `release_check` line (found about 100 s into a 188-min run) and its backend echo; 2.72 on four
tests of one file; 2.73 on two spec files (studio views) and one backend test. That is why each train spends one full run to learn
3-18 failures, and then a second run to prove the fixes.

## 4. Ranked proposals

Savings are per full gate unless stated, in minutes of wall time, and are **estimates**. "Owner" = needs an owner decision.

| # | proposal | estimated saving | basis | risk / cost | owner |
|---|---|---|---|---|---|
| 1 | **Anchor limit: judge the distance by changed product files, not by commits** (drop `GATE2_ANCHOR_MAX_COMMITS`, or raise it to about 80, keep the 40-file and 36-hour limits) | **about 170 min on a train whose r2 is over 20 commits behind** (2.73: 194 -> about 15-25); 0 elsewhere | the targeted tier cost 12-26 min on every run it was allowed; 2.73 was refused only on the commit count | the targeted selection (`--after`) is by changed files, so it follows the files; a large file count is still refused. A coverage-policy change | yes (Q1) |
| 2 | **Fill the tail: split the 6-worker preview job** (1,129 files, 4,483 s) into 3-4 jobs of at most 3 workers, or raise `GATE_PW_MAX_WORKERS` and let the job start wide | **18-27 min** | after 6,854 s 4 of 10 slots and 33 % of the CPU are idle for 4,483 s. With 8 workers the job needs 8/6 of the CPU it used (67 % -> 89 %): 4,483 -> about 3,360 s (-19 min). Split in chunks that backfill from 3,612 s: the post-cap work is 58.3k slot-seconds, 10 slots take at least 5,830 s, so the pool ends at about 9,700 s instead of 11,337 (-27 min), less the CPU stretch of a saturated machine | planner change in `release_gate.py` (`plan_pw_jobs`, `pool_order`); the order must stop wide jobs from being starved by backfill | no |
| 3 | **Use the memory early: charge the shards their actual resident size, or make them smaller** (a) pool cap from the live resident size of the shards plus a growth margin instead of the flat 2,983 MB; (b) recycle each backend shard's interpreter every 100-150 files so it stays near 1.5 GB; (c) more RAM | (a) **5-10 min**; (b) **15-20 min**; (c) **up to 25-30 min** (the engine's own plan says 154 -> 110 min if the cap did not exist: -44, before the CPU limit) | the first 3,600 s run 2 slots at 44 % CPU (539 idle core-min). (a): the unused reserve is large only until about 1,200-2,000 s (section 3.2): about 3-4 extra slots for 1,000 s = 3-4k slot-seconds = 5-7 min. (b): shards at about 1.5 GB each free about 4.8 GB for the whole stretch = 4 more slots x 3,600 s = 14k slot-seconds = 24 min at 10 slots, less the CPU limit (6 slots take the CPU from 44 % to about 70 %, 10 slots 91 %) | (a) a late OOM: running jobs are not stopped by the guard, and the low point is 2.4 GB at 3,800 s; the margin must be tested under a full run. (b) restart cost per shard, state shared across files in tests. (c) hardware | yes for (c) (Q2) |
| 4 | **Balance the one-worker chunks with load-aware costs, and cut the heaviest files** (rescale a chunk's estimate by the CPU load of the period it runs in; give the files over 300 s a chunk of their own at the front) | **5-10 min** | the chunks end at 1,395-2,836 s against an equal estimate of 1,856; the last chunk of the saturated period ends at 6,426 s and delays the start of the big job | planner estimate tuning only | no |
| 5 | **Smaller chunks for small selections** (`GATE_CHUNK_TARGET_SECS` lower in the targeted tier) | **about 5 min of a 12-min targeted run** | 2.72 r2: the pool was one `--workers=1` chunk of 8 files (574 s) with 21 % of the slots used; three chunks of about 200 s run side by side | none beyond a few more browser starts | no |
| 6 | Trim the tablet viewport of evidence specs (the nightly keeps it) - extend `gate_tablet_allowlist.json`; the tablet part of `evidence-*` is 6,519 test-seconds, all tablet 8,934 (20 %) | **7-12 min** | the saturated stretch (CPU 91 %) is where test-seconds turn into wall time: 6,500 s / 10 slots = 650 s, more with the stretch | loses a gate-time tablet check of those specs (the nightly still has it) | yes (Q3) |
| 7 | Make the 26 spec files over 300 s cheaper (12,913 test-seconds, 29 % of the preview work; the first, `evidence-wall-retry-2660`, takes 1,354 s) | **about 6 min per 30 % cut** | 3,900 test-seconds / 10 slots = 390 s; more under saturation | needs a profile per file; each one is test work, not engine work | no |
| 8 | Start the first run only after a PC-side pre-check of what cost whole runs before (`release_check` including the UI stamp; the files of the last red) | **190 min on a train that would have failed on one line** (2.71) | the 2.71 r1 failed on a stale UI stamp found in about 100 s of a 188-min run; the 18 Dec rule (UI build before r1) already covers it | process only | no |

**Not proposed (measured, small or unsafe):**
* Speeding up the backend itself: it ends at 3,893 s of 11,618 s. Its value is only in lifting the memory cap earlier (proposal 3).
* Stopping a gate at its first failure: the runs stop only in the early layout stage today; stopping a running gate needs the owner's
  approval (standing rule), and the failures of one run are fixed together.
* More Playwright slots than 10: the middle stretch is already at 91 % CPU and load 39 on 16 cores; more slots only stretch the tests
  (wall / estimate 1.15-1.53).
* Skipped tests (85 s), retries (0), the fixture lane (3,186 slot-seconds, longest job 527 s), the pixel lane (3,192 slot-seconds), tsc,
  build and release_check (about 90 s together, parallel): none is a target.

**Combined.** Proposals 2, 3 and 4 overlap (they all fill the same idle core-minutes), so the savings do not add. Taken together they aim
at CPU 80-85 % over the run: **about 152 min instead of 194 (-40 min, -20 %)**; the floor at 100 % CPU is 129 min. Proposal 1 is on top of
that, and is the only one that removes a whole run.

## 5. Limits of this analysis

* Estimates, not measurements: nothing was re-run. Test-seconds depend on CPU load (section 3.3), so a plan that changes the load changes
  the durations used above. The estimates of proposals 2 and 3 use the CPU ratio 44 % / 91 % of this one machine.
* Per-file and per-job numbers are from one run (`935d17395`); the 2.71-2.73 r1 runs were compared by their job tables and CPU series only.
* The queue wait of the push check, and the time a branch waits for the runner behind other jobs, are not recorded in any report that was
  read. A wait series would need a log line in the entry check (one row, no engine decision).
* The reports have no per-test timeline of the backend; the memory of a shard is sampled every 60 s.
* NOT_RUN: any timing re-measurement, any profile of the backend or of the slow spec files, any simulation by the engine's planner. The
  few arithmetic checks above were done by hand on the recorded numbers.

## 6. Open points (built with the recommendation: none was needed to write this document)

1. **Coverage anchor by files, not by commits.** Recommended: (a) keep the 36-hour and 40-file limits, drop the commit limit (or 80); (b)
   keep 20 commits and accept a full second run for every large train.
2. **More memory for the runner** (the machine has 15.7 GB for 16 cores). Recommended: (a) first do the software side (proposal 3a/3b) and
   measure; (b) double the RAM (about 32 GB), which removes the cap and is the largest single saving of the full run (up to 44 min by
   the engine's own plan); (c) neither.
3. **Tablet viewport of the evidence specs at gate time.** Recommended: (a) keep as is until proposals 2-4 are measured; (b) move them
   to the nightly.

## 7. Registry lines (for the lead; `management/*.json` not edited here)

- `tasks.json`, row GATE-SPEED-ANALYSIS-2720: status REVIEW; branch `pilot/GATE-SPEED-ANALYSIS-2720`; evidence
  `docs/changes/GATE-SPEED-ANALYSIS-2720.md` (the measurements of sections 1-3, the ranked proposals of section 4).
- `test_catalog.json`, row AT-GATE-SPEED-ANALYSIS-2720-1: status PASS (document check): `docs/changes/GATE-SPEED-ANALYSIS-2720.md` holds
  the per-shard, per-file, queue and memory measurements and eight ranked proposals with an estimated saving each; no engine change in
  the branch (`git diff --stat` against the base: this one file). Notes: all savings are estimates, NOT_RUN as measurements.
- New rows suggested, by the answers to section 6: GATE-ANCHOR-FILES-2750 (proposal 1), GATE-POOL-TAIL-2750 (proposals 2 and 4),
  GATE-MEM-EARLY-2750 (proposal 3), GATE-CHUNK-SMALL-2750 (proposal 5).
