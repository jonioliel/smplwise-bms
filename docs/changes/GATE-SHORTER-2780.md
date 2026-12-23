# GATE-SHORTER-2780 - a shorter full gate: shard memory by what the shards hold together, and cheaper slow specs

Branch `pilot/GATE-SHORTER-2780`, base `v2.76.0`. Steps 1 and 3 of `docs/changes/GATE-SPEED-ANALYSIS-2720.md`. **Nothing was installed on
the runner and no gate was started.** The recorded reports were read only. No test and no assertion was removed.

**Measured** = a run or a recorded report. **Calculated** = arithmetic or a replay on recorded numbers. The two are never mixed below.

## 1. What changed

### Step 1: the Playwright slot cap (`scripts/gate/release_gate.py`)

| what | before | now |
|---|---|---|
| memory the slot cap keeps for the live backend shards | the sum of each shard's own peak | the highest sum any recorded run held at one moment, per number of live recycled shards, x 1.25 |
| memory the **live guard** counts (no job starts under 2,000 MB) | each shard at its own peak | the same, untouched |
| number of shards (`shards_fit`) | by the separate peaks | the same, untouched |

A recycled shard is a chain of about five short processes, so the shards are not at their peaks together. Measured in the four recorded full
runs: 6.6-10.0 GB reserved, 4.3-6.2 GB held at the highest moment.

The margins and limits, all in `pool_reserve_mb()` / `joint_table()` / `joint_now()`:

1. x 1.25 on the highest record of all runs, not on the mean.
2. Never above the old sum.
3. Never so low that less than 500 MB is left with **every** shard at its own peak at once **and** every slot full.
4. At least three recorded runs of at least 0.9 of this run's backend files; otherwise the old sum.
5. If the live shards ever hold more together than any record, the cap goes back to the old sum for the rest of the run (`joint_off`).
6. A shard that is not recycled, more shards than any record, or a heavy one-file shard: its own full reservation.

| knob | default | meaning |
|---|---|---|
| `GATE_MEM_JOINT` | 1 | **0 = exactly the reservation of 2.76** |
| `GATE_MEM_JOINT_MARGIN` | 1.25 | margin on the record |
| `GATE_MEM_JOINT_HARD_MB` | 500 | what must stay free in the worst case of limit 3 |
| `GATE_MEM_JOINT_MIN_RUNS` | 3 | recorded runs needed |

`gate2_select.py` (the planner), `engine_sync.py` (install map) and `README_GATE_FAST.md` follow. The wiring pin in
`selftest_gate_mem_2630.py` has the new argument in it.

### Step 3: the slow specs

12 spec files are cheaper (11 of the 30 slowest of the 2.76 gate, and `layout-electricity-meters`). Three things changed:

* **`tests/helpers/quiet.ts`: "the page is at rest" instead of a fixed sleep.** `quiet()` returns when for a short time (and at least
  three looks) no element, box, text or finite animation changed and no call to the server began, was answered or is on its way. It
  never waits longer than the sleep it replaces. Time in which the page got no processor time does not count as rest.
* **`tests/layout-guard.ts` asks the browser once per element for what it asked again and again** (style, box, text). The old guard is kept
  in `tests/helpers/layout-guard-before-2780.ts`, and `unit-layout-guard-same-2780.spec.ts` compares the findings of both, one by one.
* **Work that proved nothing twice:** `unit-map-num` made 40,000 `expect()` calls in a loop (now the same samples, each compared, and the
  list of misses is asserted empty).

The contrast probe of `layout-skin-qa-2403` was to photograph only the part of the screen its sample points are in. That is **taken back**: a
cropped photograph rounds a gradient differently (one level of 255 in 11-13 % of the points, measured on the runner; the full one twice: no
difference), which moved 308 of 70,727 contrast values by up to 0.19. It photographs the whole screen as before, after two frames, not 60 ms
(no point differs).

**Proof mode.** With `SW_QUIET_PROOF=1` `quiet()` also sleeps the rest of the old time and fails if the page is not the one it had called
"at rest", naming the elements. It found five cases the helper had wrong; each has a red test in `unit-quiet-2780.spec.ts`. Where it
could not be satisfied the old sleep is back: `layout-access-events`, `-access-schedules` and `-access-status` are the files of v2.76.0
(after a resize the shell's corner and tabs take a last step later than 80 ms of rest; the first version had saved 23-27 % there).

Tests and assertions, before -> after (`expect(` in the file; the layout guard's own classes are unchanged), and test seconds:

| file | tests | `expect(` | fixed sleeps | seconds, old and new side by side |
|---|---|---|---|---|
| `evidence-nn1-p2` | same | 55 -> 55 | 6 -> 2 | 682 -> 681 (first run, busy machine: **no gain**) |
| `layout-skin-qa-2403` | same | 23 -> 23 | 16 -> 9 | 882 -> 674 (first run, busy machine, still with the cropped photograph) |
| `uxrest-states` | same | 0 -> 0 (writes measurements) | 1 -> 0 | 411 -> 323 (first run, busy machine) |
| `layout-electricity` | same | 2 -> 2 | 1 -> 0 | 801 -> 446 |
| `layout-electricity-meters` | same | 2 -> 2 | 1 -> 0 | 367 -> 241 |
| `layout-schedules-parity` | same | 4 -> 4 | 3 -> 0 | 744 -> 684 |
| `layout-page-background` | same | 4 -> 4 | 3 -> 1 | 450 -> 280 |
| `unit-map-num` | same | 16 -> 18 | 0 -> 0 | 53 -> under 1 |
| `layout-update-screens` | same | 2 -> 2 | 1 -> 0 | NOT_RUN with the final helper |
| `layout-worstcase-screens-297` | same | 6 -> 6 | 1 -> 0 | NOT_RUN |
| `layout-tickets-tabs` | same | 3 -> 3 | 1 -> 0 | NOT_RUN |
| `layout-tickets-table` | same | 2 -> 2 | 1 -> 0 | NOT_RUN |

Machine: the runner, both versions at the same time on the same built v2.76.0 page. **These are interim numbers**; the deciding times, on a quiet
runner, follow after the full 2.78 gate, and a file that gains nothing goes back to v2.76.0. The measurements that
`uxrest-states` writes (810 values a project) are the same in both versions.

### The checks that cost seconds run first

The full 2.77 gate ran 195 minutes and was red because of four specs. Three of them needed seconds: a key without its English text
(`unit-i18n-en-ratchet-2490`, 2.4 s), a browser dialog (`unit-no-native-dialogs`, 3.9 s) and one picture file (`pixel-mfa-screens-2510`,
29 s). None was in the early stage; the pictures ran two hours after the start. The first full 2.78 gate (197 minutes) was red with four more
of the first kind (`unit-empty-state-icons`, `unit-i18n-en-ratchet-2490`, `unit-i18n-cal-elec-completeness`, `unit-a11y-r4-leftovers-2380`),
four stale specs that need a page (`unit-fix-fe3-2571-ui`, `evidence-tabs-ui`, `evidence-tabs-styles`, `page-access-screen-2770`) and one finding
of the spec wait lint. In the recorded full gates since 2.66, 13 different `unit-*` specs made a gate red.

The early stage has three rounds now, beside the backend shards; the pool starts after them:

| round | specs | worker-seconds (recorded) | answer, minutes after the start (calculated) |
|---|---|---|---|
| 1. **static**: every `unit-*` spec that reads the source and uses no page; the 51 that read the whole tree first | 329 | 451 | 3.5 |
| 2. the early **layout** stage, unchanged | 21 | 798 | 8-9 |
| 3. **units and tabs**: the tab specs and the page access screen, and every other `unit-*` spec up to 120 s | 505 | 3,145 | 18-25 |

* The counts are those of the 2.79 train at `33a3c5745` with the runner's recorded times. The static specs are found by their text
  (`scans_source()`), the third round by name patterns (`static` and `units` in `gate_early_layout.json`), so a new spec is in without a list.
  The tab specs and the page access screen are in whatever they cost (`named`). Eleven `unit-*` specs are over 120 s (five of them 3D
  drawing); they stay in the pool.
* **A spec that leaves the stage because its recorded time grew is named in every run**, in the log and in the gate's summary (`left_out`), with
  its seconds. The first version dropped `evidence-tabs-styles` at 121 s without a word.
* **Coverage:** all eight red spec files of the 2.78 gate, both static ones of 2.77 and all 13 unit specs are in rounds 1 and 3. The lint
  finding is listed with them.
* **A red one** is retried once alone and written at once to `gate_<tag>_<sha>.early.md` and the log. The rounds left still run, so that one stop
  gives the whole list; then the gate stops before the pool (the owner's answer 1A, as the layout stage did). More than eight red files in one
  round mean that the build itself is broken: it stops right there (`GATE_EARLY_STOP_FILES`). `GATE_EARLY_FAILFAST=continue`: reported, and the
  gate goes on.
* **If the stage itself breaks** (a crashed job, no Playwright report, a time-out, the preview server down): a failure like in the pool, never
  a silent pass. A missing or unreadable `gate_early_layout.json`: no early round, every spec runs in the pool.
* **Memory:** round 3 runs under the slot cap of the pool; rounds 1 and 2 are short and keep the live guard only, as before.
* **Time added to a green gate: 1-2 minutes** (calculated, the engine's planner, with steps 1 and 3 in both numbers: 2.76 165.6 -> 166.7 min,
  2.78 162.9 -> 164.6 min, nightly 178.9 -> 180.2 min). The specs run once, in the early stage instead of the pool. A red gate ends after about
  25 minutes instead of 195.
* **Pictures are not in the first five minutes.** All 78 files are 2,800-3,200 worker-seconds, and the choice by changed files does not help a
  train (70 of 78 for 2.77). Their jobs now start first in the pool, and a picture that differs is written at once to the log and to
  `gate_<tag>_<sha>.early_pixel.md`. The gate goes on; the verdict is still the retry alone at the end.

| run | pictures done, recorded | pictures done, now (calculated) | change of the pool time (calculated) |
|---|---|---|---|
| 2.75, night | minute 121 | minute 34 | -0.7 min |
| 2.75, day | minute 149 | minute 23 | +0.2 min |
| 2.76 | minute 135 | minute 33 | -0.7 min |
| **2.77** | minute 162 | minute 25 | +0.2 min |
| **2.78**, first run | minute 162 | minute 32 | +0.7 min |
| nightly of 22.12 | minute 120 | minute 44 | +1.4 min |

| knob | default | meaning |
|---|---|---|
| `GATE_EARLY_STATIC` | 1 | 0 = the specs of round 1 run in the pool, as in 2.76 |
| `GATE_EARLY_UNITS` | 1 | 0 = the specs of round 3 run in the pool, as in 2.76 |
| `GATE_EARLY_STOP_FILES` | 8 | more red files than this in one round: no further round |
| `GATE_PIXEL_FIRST` | 1 | 0 = the start order of 2.76 |

## 2. Expected saving of one full gate

### Step 1: 6-11 minutes a train gate (calculated)

A replay of the pool (`simulate_pool()` of the engine) on six recorded reports, with the recorded job times and shard ends. The simulator
gives the real pool time of these runs within 1 %.

| run | slots while the shards live, before -> now | pool, recorded | saved (calculated) | reserved -> now | held together, measured |
|---|---|---|---|---|---|
| 2.75, night | 4 -> 5 | 172 min | 7.2 min | 6,571 -> 6,007 MB | 4,724 MB |
| 2.75, day | 3 -> 4 | 177 min | 6.2 min | 8,012 -> 6,512 MB | 4,345 MB |
| 2.76 | 4 -> 5 | 175 min | 8.2 min | 7,008 -> 6,007 MB | 4,394 MB |
| **2.77** | 3 -> 4 | 189 min | 6.8 min | 7,762 -> 6,262 MB | 4,635 MB |
| **2.78**, first run | 3 -> 5 | 190 min | 11.3 min | 7,335 -> 6,007 MB | 4,297 MB |
| nightly of 22.12 (4 shards) | 2 -> 2 | 183 min | 0.3 min | 9,971 -> 8,471 MB | 6,224 MB |

The 2.77 and 2.78 runs came after the rule and its table were written and are a blind check of them: their shards held at most 4,635 and
4,297 MB together, under the 4,805 MB already recorded for three, so the table did not move and `joint_off` would not have been set.

Free memory with every slot of the new cap full, the lowest minute of each run (calculated on the measured shard series): 3,616 MB,
4,083 MB, 3,747 MB, 3,988 MB, 3,919 MB and 3,968 MB; with the old cap 3,935-4,083 MB. The live guard holds jobs at 2,000 MB.

**What limits the gate** (measured: the runner's own counters, read every 5-10 minutes during the full 2.78 gate):

| part of the gate | slots | processor | disk busy | I/O pressure (`some`) | free memory |
|---|---|---|---|---|---|
| minute 8-78, the backend shards live | 3 | 36-73 %, the rest idle | 1-12 %, once 49 % | 0-4 %, once 17 % | 7.3-9.6 GB |
| minute 78-185, only the pool | 8, then 10 | 91-96 % | 1-22 % | 0-6 % | 5.4-7.9 GB |

So the first part waits for the memory reservation, and step 1 gives it two more slots while a third of the processor and 7 GB are free. The
second part is limited by the processor: there a removed wait frees a slot but no processor time, so the saving of step 3 below is an upper
bound. The disk is the limit only when many other jobs run on the runner (I/O pressure up to 54 % over five minutes in the hours before the
gate, 57-77 % at single moments), not in a gate that has the machine for itself.

### Step 3

About 3 minutes a gate (calculated, interim: from the ratios above). The 12 files are 7,049 of the 70,479 worker-seconds of the 2.76 gate; the
saved seconds divided by the ten slots are the upper bound, and the engine's own planner with the reduced times gives the same.

## 3. Tests

| what | machine | result |
|---|---|---|
| `selftest_gate_shorter_2780.py` | PC | PASSED, 72 checks |
| `selftest_gate_fast`, `_pool_chunks`, `_speed_2550`, `_plan_mem_2600`, `_mem_2630`, `selftest_engine_sync` | PC | PASSED |
| **all 16 `selftest_*.py` on `f85685f64`**, the engine to install (a clean checkout) | runner | PASSED: engine_sync 38, entry_check 45, fe_static 30, anchor_chain 73, engine_2580 32, eslint_tests 33, fast 58, mem_2630 69, oom_2590 71, plan_mem 62, pool_chunks 39, selftest_gate 91, recycle 71, shorter_2780 72, speed_2550 62, trust 53 |
| `tests/test_gate_*.py` | runner | 452 passed with the first static round; on `f85685f64` NOT_RUN yet |
| the 51 files of the first static round, without a browser, one worker | PC | 432 passed |
| **the early stage by the engine's own `run_frontend_v2()`**, rounds 1 and 3 (324 and 487 files, one planted red spec, layout stage and pool left out), 3 workers, busy machine (load 25-40) | runner | 21,625 passed, 1 flaky (`unit-devices-tiles`, passed alone), 223 skipped; the planted one red in all three projects, reported after round 1, the gate stopped before the pool. 344 s and 1,669 s: not deciding times |
| **rehearsal of the three rounds on the 2.79 train at `33a3c5745`**, by the engine's own `run_frontend_v2()` of `277e87522` (pool left out), in three parts of 3 workers beside each other, busy machine (load 21-27) | runner | 853 files: 22,783 passed, 3 failed, 564 skipped. The three are one spec, `unit-i18n-en-ratchet-2490` (two keys of the train without their English), red in round 1. 11 tests failed once and passed alone. `evidence-tabs-styles` and `evidence-infra-tabs` did not run: that engine left them out by their time |
| the short checks on the same commit: `i18n_missing_keys --ratchet` 4 s, `design_ratchet` 13 s, `count_forms_check` 4 s, `gen_wire_types --check` 86 s, `lint_spec_waits` 1 s | runner | the first red for the same two keys, the others passed |
| proof mode, the shortened files | runner and PC | no difference left |
| `unit-quiet-2780`, `unit-layout-guard-same-2780` | PC | passed in parts; the whole run on the runner is NOT_RUN yet |
| types and eslint of the changed specs | runner | no finding |
| every shortened file three times in a row | runner | NOT_RUN yet |

## 4. Install (the train lead; not done here)

A gate compares the installed engine with `scripts/gate/` of the branch under test and **refuses to start** when they differ, so the engine
goes into the train first. 2.78 changed one line of `gate2_select.py` after this branch's base: never install from this branch itself, only from
the merged tree (an install from here would take that line back).

**The engine only, without the shortened specs** (the early stage in the 2.79 gate). In the train's checkout; tried on the train at `d9ac3cea7`:
it applies without a conflict and the self-test passes there (runner, 72 checks):

```
git diff v2.76.0 f85685f64 -- scripts/gate smplwise_vms/backend/tests/test_gate_shorter_2780.py | git apply --index --3way
git fetch origin && git checkout origin/pilot/GATE-SHORTER-2780 -- docs/changes/GATE-SHORTER-2780.md   # this note, newer than the engine commit
python3 scripts/gate/selftest_gate_shorter_2780.py && git commit
```

(The whole row: merge the branch instead.) Then, with the train pushed and no gate, entry check or acceptance run on the runner:

```
git -C ~/smplwisebms fetch origin && git -C ~/smplwisebms worktree add --detach --no-checkout ~/work/install-early79 origin/<train> \
  && git -C ~/work/install-early79 checkout HEAD -- scripts/gate                       # only the engine's files, not the whole tree of 2 GB
I="python3 $HOME/work/install-early79/scripts/gate/engine_sync.py install --src $HOME/work/install-early79 --suffix .bak_early79"
X=selftest_gate_shorter_2780.py,selftest_gate_mem_2630.py,gate_early_layout.json      # not in the default set
$I && $I --files $X                                                                    # a dry run: 8 files, then 3
$I --apply && $I --apply --files $X && cp -p ~/gate_early_layout.json ~/gate2/
cp -p ~/nightly-gate/release_gate.py.bak_early79 ~/nightly-gate/release_gate.py       # the nightly stays on the engine of 2.78, see below
python3 ~/gate2/engine_sync.py check --repo ~/smplwisebms --ref origin/<train>         # "installed gate tooling matches", exit 0
python3 ~/gate2/selftest_gate_shorter_2780.py                                          # SELFTEST PASSED (66 checks here, 72 in a tree)
git -C ~/smplwisebms worktree remove --force ~/work/install-early79
```

* `gate_early_layout.json` is installed in `~`; the gate's wrapper copies it next to its engine at every start. The `cp` does the same at once:
  without it the self-test in `~/gate2` reads the old file and reports 7 broken, though the gate would run right.
* **The nightly** takes `~/nightly-gate/release_gate.py`, and the two switches below do not reach it (cron). With the new engine there it would run
  step 1 and the pictures first, without the early stage. The second `cp` leaves it as it is today; drop that line when the whole row goes in.
* **Entry checks** stage `~/release_gate.py`, so they get the new engine as well, also without the two switches.

**The early stage alone** needs two switches in the environment of the gate, or the other two changes come with it:
`GATE_MEM_JOINT=0 GATE_PIXEL_FIRST=0 <the usual gate command>`. With three slots while the shards live, round 3 takes about 17 minutes
instead of 12: the early stage ends 20-27 minutes after the start, and a green gate is about two minutes longer than today (calculated: 2.76 176.3 ->
178.0, 2.78 180.6 -> 182.5). These minutes are calculated from the recorded times. In the rehearsal on the busy runner the same rounds took two to
three times as long; the first gate with the stage measures it. With step 1 on, both together are 6 to 13 minutes shorter than today.

Without the new `gate_early_layout.json` (its `static` and `units` entries) there are no new rounds and nothing else changes. The first gate with
step 1 on says `memory plan: ... measured together at most 6007 MB (x 1.25 margin)` and starts with 5 slots. Read afterwards in the report:
`environment.guard.mem_available_min_mb`, `holds`, and `pool.memory.joint_off`. The specs of step 3 need no install.

## 5. Back to the previous engine

* **At once, without files:** in the environment of the run `GATE_EARLY_STATIC=0 GATE_EARLY_UNITS=0` (no new rounds), `GATE_MEM_JOINT=0` (the cap of
  2.76), `GATE_PIXEL_FIRST=0` (the order of 2.76). Each one works alone.
* **The files, one command** (no gate running); every replaced file lies next to its new one:

```
for b in ~/*.bak_early79 ~/gate2/*.bak_early79 ~/nightly-gate/*.bak_early79; do [ -e "$b" ] && cp -p "$b" "${b%.bak_early79}"; done; cp -p ~/gate_early_layout.json ~/gate2/; python3 ~/gate2/engine_sync.py check --repo ~/smplwisebms --ref v2.78.0
```

  A gate of the train then needs `--engine-drift-ok "<reason>"`, or the engine commit reverted in the train.
* Install, check and way back were run on the runner with these commands in a **copy** of the home (`HOME` changed) with the engine `f85685f64` on
  the train at `d9ac3cea7`: 11 installed files change, the check says "matches" (exit 0) and exit 4 against v2.78.0, the self-test passes in its
  place; after the way back the check matches v2.78.0 and every file has its old sha256 (one new self-test file stays, nothing calls it). The
  real home was not touched.
* **A spec that turns out flaky:** revert that file only; `tests/helpers/quiet.ts` can stay.

## 6. Not done, and why

| what | why |
|---|---|
| step 5 (pool together with the early layout stage) | the recorded reports show the lowest free memory of the whole run (1.2-1.5 GB) 181-196 s after the start, in exactly that stage: the type check of the specs peaks at 8.2-8.4 GB against 5,000 MB planned. Starting the pool there needs that number fixed first |
| step 2 (tablet viewport to the nightly) | it gives up coverage in the gate; the task forbids it |
| step 4 (32 GB) | a purchase |
| `evidence-wall-retry-2660`, the slowest file | profiled on the PC: 10 minutes of the page's time take 44 s, 37 s of them the browser's own work (style, layout, paint of the camera wall), 7 s idle; three times fewer steps save only 8 s. No wait to remove; less page time would be less coverage |
| `evidence-replay-3d`, `evidence-plan-studio-6`, `evidence-plan-3d-dpr-cap`, `unit-plan-3d-*` | real 3D drawing in software |
| `evidence-header-order-2620` | the sampling window is the claim ("no jump for 6 s"); entering the route earlier would test another moment |
| `layout-noticeboard-luxury-2300`, `evidence-wall-perf-2640` | the claims are about time itself (transitions, the news turning, three minutes of play) |
| `evidence-system-update-apply`, `evidence-tenants-structure-building-page-2760`, `layout-alarm-procedure-worst-2660`, `evidence-automations-*`, `evidence-media-players`, `evidence-menu-opaque` | 2-4 s a test, nearly all of it loading the app; one load per test is what keeps the tests apart |
| `layout-access-events`, `-access-schedules`, `-access-status` (first version: 23-27 % less) | the proof mode refused it: see step 3 |
| the short checks in round 1 (`i18n_missing_keys --ratchet`, `design_ratchet`, `count_forms_check`, `lint_spec_waits` on new specs; together 22 s) | proposed for after 2.79; `gen_wire_types --check` takes 86 s and would run beside the round |
| the ~25 other layout specs that sleep 60-150 ms after a resize | outside the 30; `resized()` fits those that run in a harness page, and each needs a run in the proof mode first |

## 7. Registry lines (for the lead; `management/*.json` not edited)

`management/tasks.json`:

- `GATE-SHORTER-2780` | release tooling | P1 | REVIEW | the full gate is shorter: the Playwright slot cap keeps for the backend shards what
  the recorded runs held together (x 1.25), not the sum of their separate peaks; 12 slow specs wait until the page is at rest, not a
  fixed time; the source checks, the unit specs and the tabs run first and stop a red gate after about 25 minutes, not 195 | depends on `GATE-SPEED-ANALYSIS-2720`, `GATE-MEM-2630`, `GATE-OOM-2590` | tests `AT-GATE-SHORTER-2780-1`,
  `AT-GATE-SHORTER-2780-2`

`management/test_catalog.json`:

- `AT-GATE-SHORTER-2780-1` | automated | the slot cap by the recorded sum: margins, limits, the way back, and the live guard that still holds
  jobs under 2,000 MB; the three early rounds, one stop with the whole list, the pixel jobs at the head of the pool | `scripts/gate/selftest_gate_shorter_2780.py`, `smplwise_vms/backend/tests/test_gate_shorter_2780.py`
- `AT-GATE-SHORTER-2780-2` | automated | `quiet()` / `resized()` and the cheaper layout guard with the same findings |
  `frontend/tests/unit-quiet-2780.spec.ts`, `frontend/tests/unit-layout-guard-same-2780.spec.ts`
