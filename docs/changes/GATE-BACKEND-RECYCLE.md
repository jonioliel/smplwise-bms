# GATE-BACKEND-RECYCLE + GATE-MEM-RECAL - backend shards in short processes, memory estimates from the recorded runs

Rows: `GATE-BACKEND-RECYCLE` (P3, AT-GATE-BACKEND-RECYCLE-1) and `GATE-MEM-RECAL` (P3, AT-GATE-MEM-RECAL-1), one branch
`pilot/GATE-BACKEND-RECYCLE` (base `pilot/TRAIN-2740`, target the 2.75 train). Source: proposal 3 (b) of
`docs/changes/GATE-SPEED-ANALYSIS-2720.md` (branch `pilot/GATE-SPEED-ANALYSIS-2720`). Engine only: no backend test, no `conftest.py`,
no anchor check and no Playwright job split were touched.

## 1. Why

A balanced backend shard is ONE pytest process over about 460 files. Its resident memory is not given back between files: in the 2.73 r2
gate the three shards grew from about 100 MB to 2.8-3.3 GB over their 65 minutes, and in the 2.70 gates to 4.4-5.5 GB. The
GATE-MEM-2630 model charged each of them 2,983 MB from the first second, so the memory plan held the Playwright pool at **2 of 10
slots for the first 54 minutes** of a full gate (44 % CPU, 539 idle core-minutes) - and at the same time it was too LOW for the end of
the shards: in 2.70 r2 the three shards held 13.6 GB together against 8.9 GB planned, and MemAvailable fell to 393 MB.

Recorded runs (runner reports `~/smplwise-results/gate_*.json`, read-only; `environment.guard.shard_rss_max_mb` per shard,
`backend_shards[].weight` = the shard's expected seconds):

| gate | head | balanced shards | weight (s) each | peak MB each | together (MB) | reserved each (MB) |
| --- | --- | --- | --- | --- | --- | --- |
| 2.73 r2 | 935d17395 | 3 | 3587.4 | 3300 / 2811 / 3245 | 9350 | 2983 |
| 2.73 r1 | 6ceda1edb | 3 | 3389.8 | 2948 / 3150 / 3168 | 9185 | 2981 |
| 2.72 r2 | da23ffb1e | 3 | 747.2 | 1029 / 1190 / 1588 | 3589 | 1031 |
| 2.72 r1 | bc0652bb2 | 3 | 3107.5 | 2573 / 3895 / 2804 | 9238 | 2983 |
| 2.71 r2 | f48200ca2 | 3 | 1822.4 | 2148 / 2362 / 2002 | 6346 | 1813 |
| 2.71 r1 | 6e65fd33c | 3 | 2970.3 | 3764 / 3243 / 2654 | 9623 | 2981 |
| 2.70 r2 | 219f0d797 | 3 | 3105.3 | 4441 / 4753 / 4452 | 13585 | 2981 |
| 2.70 r1 | 583dfd457 | 3 | 3142.6 | **5454** / 3466 / 4129 | 12734 | 2980 |
| 2.69 | 399bc5b1c | 3 | 3188.4 | 4260 / 4344 / 4229 | 12231 | 2982 |
| 2.69 | f9160b3de | 3 | 724 / 724 / 723.9 | 1558 / 1504 / 1484 | 4278 | 1071 |
| 2.69 | 2fb02bfd9 | 3 | 628.9 | 1303 / 1304 / 1991 | 4588 | 1012 |
| 2.69 | c1785102f | 6 | 1375 | 2532 / 2747 / 2767 / 2040 / 2110 / 2372 | 13209 | 1741 |
| 2.67 | 3d0a9a454 | 3 | 528.2 | 1182 / 1273 / **2107** | 4513 | 986 |

Heavy one-file shards (GATE-ENGINE-2580), highest peak: `test_doorwin2_calendar.py` 805 MB, `test_error_contract_inventory_2490.py`
1182 MB, `test_request_strict_f123_2520.py` **1337 MB** (1200 reserved). The shards' RSS series show that most of the growth is early:
1.7-2.9 GB already after about 800 s.

So the 2630 estimate was below the measured peak in **36 of the 42** balanced shards: 16 of the 21 full-run shards (2.6-5.5 GB against
2,980-2,983 MB) and 20 of the 21 shards of the smaller runs (1.0-2.8 GB against 986-1,813 MB). "Together" is the sum of the shards'
highest SIMULTANEOUS sum of the shards (`guard.shards_rss_sum_max_mb`). The lowest MemAvailable of those runs: 393 MB (2.70 r2),
695 MB (2.70 r1), 660 MB (2.69 399bc5b1c) and **43 MB** (2.69 c1785102f, 6 shards).

## 2. GATE-BACKEND-RECYCLE: one shard, several short pytest processes in sequence

- `backend_segments(names, weights, max_files)` cuts a shard's files - in the shard's order - into `ceil(n / max_files)` consecutive
  segments, never more than `max_files` files each (`GATE_BACKEND_RECYCLE_FILES`, v2 default **100**), whose **largest weight is as
  small as possible** (greedy packing under a weight cap, binary search for the least cap that still fits the segment count): the shard
  reserves the memory of its largest segment. Every file exactly once, in order. A shard of at most `max_files` files (every targeted
  run so far) and a heavy one-file shard are not cut: they run exactly as before.
- Why 100 and the min-max cut (runner, this tree, 3 shards of 466 files, the engine's own per-file costs): a first cut at the mean
  weight left the remainder to the last segment once the cheap files hit the file cap (`[900, 628, 938, 1145]` s). With the min-max
  cut: 120 files -> 4 segments, largest 915-1028 s; 150 -> 4 segments, largest 913-921 s; **100 -> 5 segments, largest 765-824 s**
  (about 2.2 GB by the envelope of section 3, 4 Playwright slots beside 3 shards instead of 3) for one more process start per shard.
- A cut shard is started as a small **driver** (`RECYCLE_DRIVER` in `release_gate.py`, written next to the logs as
  `_gate_plugins/gate_shard_recycle.py`, standard library only) with a plan file `backend_s<k>.recycle_plan.json`. The plan holds, per
  segment, **the engine's own pytest command** (`backend_cmd`: the same `-m "not timing_lane"`, plugins, `-rfEs`, retention, progress
  plugin), with its own `--basetemp tmp_b<k>_r<i>` and its own junit XML `backend_s<k>_r<i>.xml` (it still matches `backend_s*.xml`, so
  the next gate's per-file costs keep working, without double counting: each file is in exactly one segment).
- The driver runs the segments **one after the other**, each a fresh process, so what a segment grew by is given back when it ends.
  Before each segment it writes `B <i> <files...>` into the shard's progress record. After the last one it prints **one** summary line
  over all segments, marked `gate-recycle:`, and exits with the code pytest would have given (the first rc other than 0 / 1 / 5; else 1
  when a segment failed; else 5 when nothing ran; else 0). Its own progress lines start with `[gate-recycle]`.
- A segment that ends without a pytest summary, by a signal, or with rc 137 / 143 is a **death**: no further segment runs, no total is
  printed, the driver ends the same way (the same signal, else the same rc). For the engine the driver IS the shard: the timeout, the
  kill of its process group, the guard's RSS (the driver plus its children) and the killed-shard re-run (GATE-OOM-2590) work unchanged.
  Three engine changes keep that exact:
  - `shard_counts(k, text)`: a recycled shard whose log does not end with the driver's total has no summary (an earlier segment's own
    summary is never the shard's) - used by `backend_finish` and the guard thread.
  - `read_progress` / `split_progress`: with `B` lines, only the files of segments whose collection completed can be "finished"; the
    files of segments that never started have no `C` line, and are re-run.
  - `death_cause` gets the segments' pids too (from the driver's state file `backend_s<k>.recycle.json`), so a kernel OOM line that
    names the killed segment (not the driver) still gives "OOM: kernel OOM killer".
- The report: each recycled shard's plan row gets `segments` (files, weight, and after the run pid, rc, wall, `maxrss_mb` from
  `wait4`), `chunk_weight` (the largest segment) and `recycle`; the markdown names the shard's processes and their peaks.
- Same tests, none dropped: the self-test starts the engine on this tree (backend start captured) and checks that the processes hand
  pytest every test file exactly once, the same files per shard as without recycling, with the same pytest arguments; and on a fake
  backend with real pytest it compares the junit test ids and outcomes of a recycled and an unrecycled run (section 6).

## 3. GATE-MEM-RECAL: the estimate of each backend process from the recorded runs

- `mem_records()` reads the newest `GATE_MEM_CAL_REPORTS` (12) gate reports at most `GATE_MEM_CAL_DAYS` (30) old in the results
  directory (and `GATE_COSTS_DIR`); the selection / engine / anchor / ... JSONs are skipped. One record per process: an unrecycled
  balanced shard (its weight, its guard peak), each segment that ran of a recycled shard (its weight, its own `wait4` peak, else the
  shard's), a heavy one-file shard by its file name.
- The estimate of a backend process of weight w is the **least non-decreasing concave envelope** over those records and
  (0, `GATE_MEM_SHARD_BASE_MB` 500), times `GATE_MEM_CAL_MARGIN` (1.0): no recorded process exceeds its estimate. Beyond the heaviest
  record it grows in proportion (a heavier shard is never assumed free). A heavy one-file shard reserves its file's highest record
  (an unknown file: the highest of all, at least 1200).
- No report with a record (a fresh machine, the PC): the seed `MEM_SEED` = the 13 recorded gates of section 1. The seed's envelope:
  (0 s, 500 MB) -> (528.2 s, 2107 MB) -> (3142.6 s, 5454 MB), flat to 3587.4 s, then proportional.
- A recycled shard reserves the estimate of its **largest segment** (`chunk_weight`), not of the whole shard; the live guard's growth
  rate uses that weight too (a segment grows, then the next starts afresh).
- The planner (`gate2_select.py plan` / `estimate`) and `release_gate.py --plan` cut the shards the same way (`rg.backend_segments`) and
  pass the segments to `shard_reservations(..., chunks=...)`; `equal_shard_mb(n)` uses the calibration's full-run weight and file count
  (the largest recorded backend, its heavy one-file shards included).
- Units: the weights are the engine's per-file seconds (the runner's junit, about 10.8k s for the whole backend). The planner weighs the
  files by the cost seed `gate2_costs.json` (18,297 s), so it converts with `cost_scale(be_full)` = the calibration's full weight / its
  own (`shard_reservations(..., scale=)`). Without that, on the runner, the planner put recycled shards at 3.3-3.7 GB and one-process
  shards at 9.7 GB. The GATE-MEM-2630 share (`GATE_MEM_CAL=0`) is scale-free and takes no scale.
- The memory plan line says `[memory model: calibrated from recorded runs (N report(s), M backend processes; least envelope); shards
  recycled every 100 files]` (or `seed`); the report's environment section adds `memory_calibration` (source, reports, envelope).

On the runner today the calibration reads 12 reports (2.69-2.73, 39 backend processes; the 2.67 report is no longer among the newest
12): envelope (0 s, 500 MB) -> (628.9 s, 1991 MB) -> (3142.6 s, 5454 MB). Each balanced shard of a 3-shard full run of this tree, and
the Playwright slot cap at the start (14,698 MB budget, 1,200 reserve, 400 shm, 2,000 floor, 1,000 MB per slot; requested 10; the
heavy one-file shards end in the first minute):

| model | engine (the runner's own costs, at gate time) | slots | planner (`gate2_select`, seed costs, converted) | slots |
| --- | --- | --- | --- | --- |
| GATE-MEM-2630 (before) | 2,983 x 3 | 2 | 2,992 x 3 | 2 |
| calibrated, one process per shard | 5,488 x 3 (WARNING: does not fit the floor) | 2 | 5,474 x 3 | 2 |
| calibrated, recycled every 150 files | 2,383 / 2,394 / 2,386 | 3 | 2,435 / 2,370 / 2,379 | 3 |
| calibrated, recycled every 120 files | 2,471 / 2,541 / 2,386 | 3 | 2,826 / 2,806 / 2,851 | 2 |
| **calibrated, recycled every 100 files (default)** | **2,205 / 2,260 / 2,179** | **4** | **2,384 / 2,554 / 2,355** | **3** |
| calibrated, recycled every 80 files | | | 2,463 / 2,301 / 2,122 | 4 |

(The planner's per-file seed is older than the runner's costs and spreads the weight differently; the engine's cap at gate time
follows the runner's costs.) These first numbers still come from one-process records: the envelope's line from (628.9 s, 1991 MB)
to (3142.6 s, 5454 MB) puts an 800 s segment at about 2.2 GB. As recycled gates are recorded, their per-segment peaks join the
records, and as the one-process reports leave the newest 12 (or 30 days), the estimate falls to what segments really take
(section 5). `GATE_MEM_CAL_REPORTS=6` would halve that transition.

## 4. Knobs (engine environment)

| knob | default | meaning |
| --- | --- | --- |
| `GATE_BACKEND_RECYCLE_FILES` | v2 100, v1 0 | most files per backend pytest process; 0 = one process per shard (the old behaviour) |
| `GATE_MEM_CAL` | 1 | 0 = the GATE-MEM-2630 model (500 + share of 7500; heavy 1200) |
| `GATE_MEM_CAL_REPORTS` | 12 | newest reports with a record that calibrate |
| `GATE_MEM_CAL_DAYS` | 30 | older reports are ignored |
| `GATE_MEM_CAL_MARGIN` | 1.0 | factor on the envelope |
| `GATE_MEM_PER_SHARD_MB` | unset | still wins: one flat value per shard (GATE-OOM-2590) |

## 5. Measurement on the runner (before / after)

### 5.1 Before: the recorded gates (one pytest process per shard)

`environment.guard.shard_rss_series` of two full gates (resident MB of the shard's process tree; seconds from the shard's start):

| gate | shard | 0 | ~6 min | ~12 min | ~18 min | ~30 min | ~42 min | ~54 min | end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2.73 r2 | 1 | 115 | 1,025 | 1,445 | 2,027 | 2,425 | 2,583 | 2,976 | 3,300 (64 min) |
| 2.73 r2 | 3 | 120 | 802 | 1,352 | 1,791 | 2,270 | 2,698 | 3,035 | 3,245 (63 min) |
| 2.70 r2 | 1 | 155 | 1,146 (5 min) | 1,550 (10 min) | 2,909 (15 min) | 3,202 | 3,764 (40 min) | 4,371 (45 min) | 4,193 (50 min) |
| 2.70 r2 | 2 | 158 | 982 (5 min) | 1,791 (10 min) | 2,264 (15 min) | 3,737 | 4,627 (40 min) | 4,716 (45 min) | 4,672 (50 min) |

(2.70 r2 was sampled every 5 min: the minutes in brackets.) The resident size grows along the whole run and is never given back.

### 5.2 After: the same files, one process vs recycled, side by side on the runner

Run on the runner on 2026-12-20, 01:10-01:47 UTC, from a detached worktree of `74b8c6a85` (the segment cut and the driver are
unchanged after it; the later commits change the default and the planner's scale only). The files: the first 300 of the runner's
balanced shard 1 (466 files) in the shard's order, 2,114.6 s by the runner's junit costs (299 of the 300 known). **A** = one pytest
process with exactly the engine's `backend_cmd` arguments; **B** = the engine's recycle driver (`recycle_command`) at 100 files per
process: 3 segments of 100 files (654.2 / 886.8 / 573.6 s). A and B started at the same moment, side by side, through `slotb.sh`
(nice 19, one heavy job at a time), with their scratch in /dev/shm. A sampler read the resident size of each process tree every
10 s; the driver recorded each segment's peak from `wait4`. The measuring script lived in the run's scratch directory and was
removed with it (it is not part of the engine).

| | A: one process | B: recycled, 3 x 100 files |
| --- | --- | --- |
| tests (junit ids) | 9,497 | 9,497, the same ids (none only in A, none only in B) |
| outcome | 9,490 passed, 1 failed, 6 skipped, 2 deselected (rc 1) | 9,491 passed, 6 skipped, 2 deselected (rc 0) |
| peak resident size | 2,284 MB, at the end of the run | 1,609 MB (segment 2; `wait4`) |
| per segment (`wait4`) | - | 1,120 / 1,609 / 1,292 MB |
| the envelope's estimate | 4,038 MB (2,114.6 s) | 2,026 / 2,346 / 1,860 MB |
| wall | 2,187 s | 2,193 s (+0.3 %) |

Resident MB of each process tree along the run (seconds from the start; the segments of B changed at 806 s and 1,578 s):

| run | 211 s | 431 s | 652 s | 873 s | 1,094 s | 1,314 s | 1,535 s | 1,755 s | 1,976 s | 2,187 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | 754 | 958 | 1,204 | 1,457 | 1,579 | 1,764 | 1,921 | 2,032 | 2,127 | 2,284 |
| B | 672 | 923 | 1,099 | 979 | 1,199 | 1,398 | 1,543 | 819 | 1,052 | 1,297 |

What it shows:

- **A grows along the whole run** (754 MB at 3.5 min, 1,579 at 18 min, 2,284 at 36 min) and never gives memory back - the same
  curve as the gates of 5.1, which reached 3.3-4.7 GB over the full 466-file shard.
- **B does not grow along the run.** Each segment starts again at about 200 MB (199 MB at 813-823 s and at 1,585-1,595 s), and its
  peak follows what the segment holds, not where it stands in the run: segment 2 (the heaviest, 886.8 s) peaked at 1,609 MB, the later
  segment 3 at 1,292 MB. The run's peak is 30 % under A's for 300 files; the gap widens with the shard's length, because A keeps growing
  and B stays at what 100 files take.
- **No overcommit**: every segment peaked at 55-69 % of the envelope's estimate (the estimate still comes from one-process records),
  and A at 57 % of its own. The estimate falls towards the measured peaks as recycled gates are recorded (section 6).
- **The same tests**: 9,497 junit ids in both runs, none missing on either side. One outcome differed:
  `test_fix_cd4_2572.py::test_cd4_06_a_snapshot_that_failed_twice_is_repaired_once_by_a_reconcile` failed in A and passed in B. It is a
  timing test (0.2 s delays and a worker thread), and both runs were at nice 19 next to each other; one run cannot tell machine load from
  state left by earlier files in the long process. The test code was not touched (out of this row's scope).
- **Start-up cost**: each segment spent about 20-40 s at about 200 MB before its first test (Python, the app import, collecting its 100
  files), while A spent about 80 s collecting all 300 files up front: the two extra starts cost about 6 s in all here.
- The runner's MemAvailable never fell under 6,525 MB during the run.

A PC run of the same comparison (Windows, through the PC's heavy-job queue) was started and stopped by me after about 13 minutes, when
the runner run began; it gave no result and is not used here.

## 6. Expected saving

Reference: the 2.73 r2 full gate (`GATE-SPEED-ANALYSIS-2720.md`, section 3): from 281 s to 3,893 s the pool ran at **2 of 10
slots** because of the shards' memory (44 % CPU, 539 idle core-minutes); the backend itself is not on the critical path.

1. **From the first gate with this engine** (the estimates still come from one-process records): at gate time the engine reserves
   2,179-2,260 MB per shard (the runner's costs, 100 files per process) -> **4 slots instead of 2** during that stretch. +2 slots x
   ~3,600 s = ~7,200 slot-seconds of Playwright work that today waits for the shards; at the 10 slots of the next stretch that is
   about 12 minutes of pool time, less the CPU cost of the extra slots (that stretch goes from 44 % towards 60-65 % CPU): **about 8-12
   minutes per full gate**. The planner, with its older seed costs, sees 3 slots: 222.1 -> 214.6 planner minutes (-7.5).
2. **After the transition** (the one-process reports leave the newest 12, the next 12 gates with a record, several days at the current pace): the estimate follows the recorded
   per-segment peaks. In 5.2 the 100-file segments peaked at 1,120-1,609 MB against the 1,860-2,346 MB the envelope gives them today; with reservations at about 1.6 GB the engine fits **6 slots** next to the three shards (`slot_cap`, 14,698 MB budget), against 4 at first and 2 today. The analysis's proposal 3 (b) (shards at about 1.5 GB: +4 slots for the stretch) put this
   at **15-20 minutes**; `GATE_MEM_CAL_REPORTS=6` shortens the transition.
3. **No overcommit**: the GATE-MEM-2630 plan of 2.70 r2 reserved 8,943 MB for shards that held 13,585 MB together (MemAvailable 393 MB);
   the 6-shard 2.69 run reserved 10,446 MB for 13,209 MB (MemAvailable 43 MB). With the calibrated model every one of the 13 recorded
   runs fits its reservations (self-test part M), one-process shards would reserve 5.5 GB each (the plan warns that 3 of them do not
   fit the floor), and recycled shards reserve the envelope of what processes of their size were measured to take.
4. **Cost**: 4 extra process starts per balanced shard (Python, the app import, the conftest), about 20-40 s each in 5.2, partly paid back because each process collects only its own files: the 300-file comparison ended 6 s apart (2,187 vs 2,193 s). For a 466-file shard (5 segments) that is under a minute of a shard that runs about an hour, off the critical path.

## 7. Tests

New self-test `scripts/gate/selftest_gate_recycle.py` (fakes and this tree only; no gate run), committed red first
(`264c2ce55`: 9 cases broken on the base), then the code. Parts:

- **S** segments: every file once, in order; at most `GATE_BACKEND_RECYCLE_FILES` per segment; balanced; the largest segment as small
  as the file cap allows (red at `a011974b3`, green at `74b8c6a85`); a shard of at most the cap stays one process; 0 = off; v1 off;
  the v2 default 100 (red at `74b8c6a85`, green at `b68a10acc`).
- **N** this tree, the engine's backend start captured (nothing runs): 3 and 6 shards - the segments hold every test file of the tree
  exactly once; with recycling on, the processes the engine starts hand pytest exactly the files of the run without recycling, shard
  for shard, with the same pytest arguments; per-segment junit names still match `backend_s*.xml`, none shared; the plan rows list the
  segments and the largest one.
- **R** a fake backend of 7 files with REAL pytest, run through `backend_start_v2` + `backend_finish`: recycled vs unrecycled - the same
  counts (8 passed, 1 skipped, 1 flaky retried), the same 10 junit test ids, 4 XMLs; the driver's aggregate rc and `B` lines; a kill
  in segment 2 (rc 137) -> RECOVERED, re-run of exactly the 4 unfinished files (the killed file and the never-started segments), the
  kernel OOM line names the segment's pid -> "OOM: kernel OOM killer"; a segment without a summary (rc 1) -> died, never an earlier
  segment's summary; a collection error -> FAIL rc=2, the other segments still ran; all deselected -> the same verdict as the
  unrecycled shard; POSIX: SIGKILL in a segment -> the driver dies of SIGKILL (rc -9), RECOVERED; wait4 peaks recorded.
- **M** the calibration: the seed covers all 42 recorded balanced shards and the 3 heavy files; monotone; proportional beyond the
  heaviest record; the exact envelope corners; every recorded run's simultaneous shard peak fits the sum of its recalibrated
  reservations (2.70 r2's 13,585 MB too - the 2630 model reserved 8,943); `shard_reservations` with segments and heavy names;
  `equal_shard_mb`; `cost_scale` and `scale=` (red at `b68a10acc`, green at `30d7b125e`); `GATE_MEM_CAL=0` = the 2630 numbers;
  the flat override; the plan's model text; `mem_records` on fake reports (unrecycled, per-segment, heavy, the selection JSON and a
  40-day-old report skipped, `GATE_MEM_CAL_REPORTS=1`, the full weight with the heavy shards); "recorded runs" as the source.
- **W** wiring: main(), `shard_counts` twice, the planner's `chunks=` / `rg.backend_segments(` / `scale=rg.cost_scale(`, the install
  map, the README knobs, this note.

Results (each run on the machine named; numbers from the run's own output):

| commit | machine | test | result |
| --- | --- | --- | --- |
| `264c2ce55` (tests only) | PC, Windows, Python 3.12 | selftest_gate_recycle | BROKEN: 9 cases (red, as intended) |
| `a011974b3` | PC | selftest_gate_recycle / mem_2630 / oom_2590 / plan_mem_2600 / engine_2580 / speed_2550 / engine_sync / trust / fast / entry_check / fe_static | 62 OK 3 SKIP / 65 OK 2 SKIP / 71 / 62 / 32 / 62 / 36 / 53 / 58 / 45 / 26 OK 1 SKIP - all passed |
| `a011974b3` | PC | selftest_gate.py | NOT_RUN on Windows (POSIX only; FileNotFoundError at start) - run on the runner below |
| `74b8c6a85` | runner, Linux (python3; pytest from the gate venv) | selftest_gate_recycle / mem_2630 / oom_2590 / plan_mem_2600 / engine_2580 / speed_2550 / engine_sync / trust / fast / selftest_gate | 65 OK 1 SKIP (this note was not committed yet) / 69 / 71 / 62 / 32 / 62 / 38 / 53 / 58 / 91 OK 1 SKIP - all passed; the Linux-only cases (wait4 peaks, SIGKILL) ran |
| `74b8c6a85` | runner, through `slotb.sh` | the A/B measurement of section 5.2 (300 real backend files, one process vs 3 x 100) | the same 9,497 junit ids; A 9,490 passed 1 failed, B 9,491 passed; peaks A 2,284 MB, B per segment 1,120 / 1,609 / 1,292 MB; wall 2,187 / 2,193 s |
| `30d7b125e` | PC | selftest_gate_recycle / plan_mem_2600 / mem_2630 / speed_2550 / oom_2590 / engine_sync | 69 OK 2 SKIP (Linux-only) / 62 / 65 OK 2 SKIP / 62 / 71 / 36 - all passed |
| `30d7b125e` + this note | PC | selftest_gate_recycle | 69 OK 2 SKIP (Linux-only) - passed, the W check of this note included |
| `30d7b125e` and the note | runner | the engine self-tests again | NOT_RUN: the lead stopped new runner work for the 2.74 full gate (rules update 03:35). The changes after `74b8c6a85` (default 100, the planner's scale, this note) are platform-independent and green on the PC. Command for after the gate: `git -C ~/smplwisebms fetch -q origin && git -C ~/smplwisebms worktree add --detach ~/work/GATE-BACKEND-RECYCLE-<sha> <sha> && cd ~/work/GATE-BACKEND-RECYCLE-<sha>/scripts/gate && for t in selftest_gate_recycle.py selftest_gate_mem_2630.py selftest_gate_oom_2590.py selftest_gate_plan_mem_2600.py selftest_gate_engine_2580.py selftest_gate_speed_2550.py selftest_engine_sync.py selftest_gate_trust.py selftest_gate_fast.py selftest_gate.py; do python3 $t \| tail -1; done` |

Not run: a gate (not allowed for this task); the coverage anchor check and the Playwright job split were not touched and not run.
The engine self-tests on the PC ran directly (fake data, a few minutes each), not through the PC's heavy-job queue.

## 8. Deploy

`engine_sync.py` installs `selftest_gate_recycle.py` as `~/gate2/selftest_gate_recycle.py` (INSTALL_MAP); `release_gate.py` and
`gate2_select.py` go where they go today. Nothing else on the runner changes: the driver is written by the engine into each run's log
directory. After the install: `python3 ~/gate2/selftest_gate_recycle.py` and the existing engine self-tests on the runner; the next
full gate's log shows `[gate-recycle] segment 1/5 ...` lines in `backend_s1.log`, the memory plan line names the model, and the
report's `backend_shards[].segments` carry the per-segment peaks the following gates calibrate from.

## 9. Limits and risks

- A test that relies on state left by an earlier FILE of the same shard (an import side effect, a module-level cache) could behave
  differently in a fresh process. None is known: the file order inside a shard is the name order, as before, the 2-file-per-segment
  fake run gave the same outcomes, and the real-shard comparison of 5.2 ran the same 9,497 tests with one timing test's outcome differing
  (it failed in the one process). A file that only passes after another file would already
  fail today when the shard split moves it.
- Each segment pays the start-up of Python, the app import and pytest collection again: about 20-40 seconds per segment
  (section 5), 4 extra starts per shard.
- The re-run of a killed recycled shard runs its unfinished files as one process (alone, after everything; memory is not the limit then).
- The calibration is only as good as the records: a segment heavier than any recorded one is extrapolated in proportion. The envelope
  is an upper bound of the records; it does not predict a new leak. The live guard (GATE-MEM-2630) still holds jobs while memory is short.
- Found on the way, not changed (existing behaviour, the same with and without recycling): a shard whose every test is deselected
  prints only "N deselected in X s", which `parse_pytest` does not read as a summary, so the shard counts as "died", and since every file
  finished by the progress record it ends RECOVERED with nothing re-run - not as the "ran zero tests" FAIL. A full or targeted gate never
  builds such a shard (the lane files are mixed with others), so it was left alone.

## Rollback

`GATE_BACKEND_RECYCLE_FILES=0` (one process per shard) and/or `GATE_MEM_CAL=0` (the GATE-MEM-2630 model) in the gate's environment, with
no code change; or revert the branch's code commit. Reports written by this engine stay readable by the old one (the new fields are
extra keys).

## Registry lines (management/*.json not edited)

- `tasks.json`, row `GATE-BACKEND-RECYCLE`: status REVIEW; branch `pilot/GATE-BACKEND-RECYCLE`; code at `30d7b125e` (this note is the commit after it); evidence this file
  (sections 2, 5, 7). Files: `scripts/gate/release_gate.py`, `scripts/gate/selftest_gate_recycle.py`, `scripts/gate/engine_sync.py`,
  `scripts/gate/README_GATE_FAST.md`, this note.
- `tasks.json`, row `GATE-MEM-RECAL`: status REVIEW; the same branch and commit; evidence this file (sections 1, 3, 6, 7). Files:
  `scripts/gate/release_gate.py`, `scripts/gate/gate2_select.py`, `scripts/gate/selftest_gate_recycle.py`,
  `scripts/gate/selftest_gate_mem_2630.py` (pins the 2630 model), `scripts/gate/README_GATE_FAST.md`, this note.
- `test_catalog.json`, `AT-GATE-BACKEND-RECYCLE-1`: status PASS for the engine checks (`scripts/gate/selftest_gate_recycle.py` parts
  S, N, R on the PC and the runner; section 7) and PASS for the runner measurement of section 5.2 (2026-12-20 01:10-01:47 UTC, 300 files of shard 1: the same 9,497 tests; the per-segment peaks 1,120 / 1,609 / 1,292 MB do not grow along the run, the one process grew to 2,284 MB) for the runner measurement of section 5; code at `30d7b125e` (this note is the commit after it);
  environment "PC Windows Python 3.12 + runner Linux (gate venv), fakes and this tree, no gate run". The first full gate with this
  engine records the per-segment peaks in its report (`backend_shards[].segments`) - the in-gate measurement.
- `test_catalog.json`, `AT-GATE-MEM-RECAL-1`: status PASS (`selftest_gate_recycle.py` parts M and W; the planner comparison of section 3
  on the runner, computation only); code at `30d7b125e` (this note is the commit after it); the same environment.

## Migration

None. Reports keep their keys; the new ones (`backend_shards[].segments`, `chunk_weight`, `recycle`,
`environment.memory_calibration`) are extra.
