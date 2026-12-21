# GATE-SPEED-ANALYSIS-2720 - where the time of the full gate goes, and five steps to shorten it

A document only. Read-only on the runner's reports. It replaces the first version (branch `pilot/GATE-SPEED-ANALYSIS-2720`, `391c8e9ae`,
the 2.73 gate): since then the pool runs in small chunks (GATE-POOL-CHUNKS), the backend shards run in short processes
(GATE-BACKEND-RECYCLE), and the anchor is judged by files (GATE-ANCHOR-FILES-2740). The picture changed, so did the steps.

**Measured** = read from the two full runs of 2.75: `46908340f` (night, 178 min) and `b23a74c6c` (day, 181 min): the reports, the Playwright
JSON files, the backend junit files. **Estimate** = arithmetic on those numbers. No step was tried.

## 1. Measured: phases

| phase | night | day | on the critical path |
|---|---|---|---|
| tsc, build, release_check, static checks | 91 s | 81 s | yes |
| early layout stage (21 spec files, the pool waits for it) | 300 s | 194 s | yes |
| **Playwright pool** | **10,291 s** | **10,614 s** | yes: 96-97 % of the run |
| backend (3 shards, ended at) | 5,424 s | 4,419 s | no |
| retries, settling, waiting for lint / add-on build / backend | 23 s | 11 s | yes |
| **total** | **10,715 s** | **10,909 s** | |

## 2. Measured: groups in the pool (day run)

| group | slot-seconds | share |
|---|---|---|
| preview, 2-worker chunks | 40,050 | 52 % |
| preview, one-worker files | 15,943 | 21 % |
| dev server (all) | 10,931 | 14 % |
| preview, heavy files on their own | 3,906 | 5 % |
| fixtures (own backends) | 3,435 | 4 % |
| pixel + visual | 3,293 | 4 % |
| **total** | **77,558** | |

* A slot is busy with tests 95 % of its time; retries are 28-55 s. There is no waste inside the jobs.
* By viewport: desktop 58 %, mobile 24 %, tablet 18 %. By name: `evidence-*` 57 %, `layout-*` 24 %.
* 572 tests of 15 s or more are 32 % of the time. The 30 slowest of 1,658 files are 25 % (18,240 s); `evidence-wall-retry-2660` alone took
  1,317 s at night and 2,365 s by day.
* Backend: 52,704 tests, 12,274-14,573 test-seconds, flat (the 10 slowest files are 9 %).

## 3. Measured: what limits the run

| stretch | limit | Playwright slots | CPU busy |
|---|---|---|---|
| start to the end of the backend (about 4,400 s day, 5,400 s night) | **memory**: the plan reserves 8.0 GB (day) / 6.6 GB (night) for 3 shards | 3 (day), 4 (night) of 10 | 45-70 % |
| from there to the end (about 6,200 s day, 5,000 s night) | **CPU**: load 41-43 on 16 cores | 10 of 10 | 94-97 % |

* The tail of the 2.73 gate (75 min with 4 idle slots) is gone: the pool is full until its last minutes.
* The three shards together never held more than **4.3-4.7 GB**, against 6.6-8.0 GB reserved. The largest single process was 1.9-2.2 GB.
* The day run reserved more than the night run (2.7 against 2.3 GB per shard) because the reserve is derived from expected *seconds*, and those
  were recorded under load: 3 slots instead of 4 for over an hour.
* CPU work is the same in both runs: **about 136,000 core-seconds**. On 16 cores that is **142 min at 100 %**, 154 min at 92 %. The rest is idle
  time (35,000-38,600 core-seconds, 20-22 %), nearly all of it in the first stretch.
* So more workers do not help: after the backend ends the machine is full. Only two things do: fill the first stretch, or do less work.
* Free memory fell to 1.5-1.7 GB at the lowest, late in the run, with 10 slots. The live memory guard held jobs for 2-4 min in all.

## 4. Five steps, the most worthwhile first

Savings are **estimates** in minutes of one full run of about 180.

| # | step | saves | basis | risk | effort |
|---|---|---|---|---|---|
| 1 | **Reserve shard memory by the measured peak of its processes, not by expected seconds** (about 2.0 GB per shard, plus the live guard): 5 slots instead of 3-4 while the backend runs | **10-15** | CPU is 45-70 % busy there; two more slots for 4,400 s are 8,800 slot-seconds; the shards' real sum is 4.7 GB | medium: a shard killed for memory. The guard and the re-run of a killed shard exist; needs one watched full run | small, about half a day |
| 2 | **Tablet viewport of `evidence-*` specs moves to the nightly run** (the allowlist file exists) | **12-16** | 8,000-9,100 of about 70,000 test-seconds, 12 %, all CPU | medium: a tablet-only layout fault is found the next morning, not in the gate | small, a list and one review |
| 3 | **Make the 30 slowest spec files a third cheaper**, `evidence-wall-retry-2660` first (all of it costs 2-4 min of the run) | **8-11** | 6,000 of 18,240 test-seconds; CPU-bound, so work saved is time saved | low | medium, 2-3 days, file by file |
| 4 | **32 GB of memory instead of 16** in the test machine | **15-25** (with step 1 done: 8-12 more) | the planner's own simulation says 31-52 min without the memory cap; the CPU floor (154 min at 92 %) allows no more than about 25 | low | hours, and a purchase |
| 5 | **Start the pool together with the early layout stage** instead of after it | **2-4** | the stage is 194-300 s with 7 of 10 slots or fewer; at night the memory guard held one of its jobs for 143 s | low: up to 5 min of work is thrown away when the stage fails | small |

The savings of 1 and 4 overlap; 2 and 3 add to them. Steps 1, 2, 3 and 5 together: about **180 -> 135-150 min** (the sum of the ranges).

**Outside the run, and larger than all of them:** a full run that need not happen. The day run was a full run only because the anchor refused the
chain; its targeted twin took 17 min (measured), so GATE-ANCHOR-CHAIN-2760 saves about **160 min** each time that happens.

## 5. Limits

* Test-seconds stretch with load (the same file: 1,317 s and 2,365 s), so the savings of work are converted with the CPU share, not one to one.
* The CPU share of the browsers is not measured per test; step 2 and 3 assume it follows the test-seconds.
* NOT_RUN: any trial of a step, any profile of a slow file.

## 6. Questions for the lead

1. The tablet viewport (step 2): (a) recommended: move only after step 1 was measured, with the nightly as the net; (b) move now; (c) never.
2. Memory (step 4): (a) recommended: first step 1, then decide with its numbers; (b) buy now; (c) no.

## 7. Registry lines (for the lead)

- `tasks.json`: GATE-SPEED-ANALYSIS-2720 -> REVIEW; branch `pilot/GATE-ANCHOR-CHAIN-2760`; evidence this file.
- `test_catalog.json`: AT-GATE-SPEED-ANALYSIS-2720-1, document check: phases, groups, limits and five steps, measured and estimated apart.
