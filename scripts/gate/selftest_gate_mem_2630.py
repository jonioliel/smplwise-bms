#!/usr/bin/env python3
"""Self-test of GATE-MEM-2630 and RUNNER-QUEUE-2630 (docs/changes/GATE-MEM-2630.md) with FAKE data in a temp directory. No runner, no
real suite, no network; the processes started are tiny Python children (the queue's `run`, a lock holder on POSIX) and the planner
on this tree's own spec / test files (nothing runs). Runs on the runner and on the Windows PC (the flock cases are POSIX-only and say
SKIP there):

  python3 scripts/gate/selftest_gate_mem_2630.py   -> one OK / BROKEN / SKIP line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part M  the recalibrated model on the measured numbers: shard reservations (a share of the suite's growth; heavy one-file shards;
        the flat GATE_MEM_PER_SHARD_MB override; a selection's small shards), slot_cap / mem_plan / shards_fit on the 2620r2 budget
        (14698 MB: the old plan "fits" 3 shards + 6 slots in 11100 MB, the new one keeps 2 slots and MemAvailable >= the 2 GB floor),
        the floor warning, the calibration against the measured peaks.
Part G  the shards' growth over time: to the reservation, inside a job's window (the rate), past the reservation (the minimum growth).
Part P  run_pool's live guard: a job that would leave less than the floor waits and a narrower one starts; it starts when memory
        recovers (nothing is stopped; logged both ways; the record); jobs still ramping up count; an empty pool waits while shards
        run and starts when none runs / after GATE_MEM_EMPTY_WAIT_SECS; a job wider than a binding cap waits for the shards.
Part S  simulate_pool mirrors the wide-job rule; cap_profile frees each shard's own reservation; the planner on this tree with the
        2620r2 budget (the cap binds at 2 slots while 3 shards run; searches from 3 shards).
Part E  the guard thread's new record on a fake /proc (rest by kind, Shmem peak, lowest MemAvailable, the shards' RSS series) and
        the report's environment lines.
Part Q  runner_queue.py: refuse / wait / --allow-busy / a foreign job without the lock / the record / describe / /proc/locks /
        `run` returns the command's exit; POSIX: a real flock held by another process.
Part W  wiring: the wrappers take the queue (fd 7, --queue-wait, --allow-busy, the engine does not inherit fd 7), the early stage on
        the live guard, the install map, the docs.
"""
import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_mem_2630_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_", "RUNNER_QUEUE_"))]:
    del os.environ[_k]
# GATE-MEM-RECAL / GATE-BACKEND-RECYCLE: this self-test checks the GATE-MEM-2630 model on the 2.62 numbers it was written with, so it
# pins that model and unrecycled shards; the calibrated defaults are checked by selftest_gate_recycle.py
os.environ.update(GATE_MEM_CAL="0", GATE_BACKEND_RECYCLE_FILES="0")
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
os.environ["GATE_SCHEDULE"] = "v2"
os.environ["RUNNER_QUEUE_LOCK"] = str(TMP / "q.lock")
os.environ["RUNNER_QUEUE_RECORD"] = str(TMP / "q.json")
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []
POSIX = os.name == "posix"


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"   <- {str(detail)[:900]}"))
    if not cond:
        BAD.append(name)


def skip(name, why):
    print(f"SKIP    {name} ({why})")


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def job(label, est, workers=1):
    return {"label": label, "est": float(est), "workers": workers}


def quiet(fn, *a, **kw):
    buf = io.StringIO()
    with redirect_stdout(buf):
        r = fn(*a, **kw)
    return r, buf.getvalue()


# ------------------------------------------------------------------------------------------------------------ Part M: the model
def part_m(rg):
    check("M defaults: worker 1000 MB, reserve 1200, /dev/shm 400, floor 2000, base 500, suite growth 7500, heavy 1200, no flat override",
          (rg.MEM_PER_PW_WORKER_MB, rg.MEM_RESERVE_MB, rg.MEM_SHM_MB, rg.MEM_FLOOR_MB, rg.MEM_SHARD_BASE_MB, rg.MEM_BACKEND_GROWTH_MB,
           rg.MEM_HEAVY_SHARD_MB, rg._FLAT_SHARD) == (1000, 1200, 400, 2000, 500, 7500, 1200, ""))
    r3 = rg.shard_reservations([4151.1, 4151.1, 4151.1, 31.2, 16.9, 29.4], [False, False, False, True, True, True], 12530.9)
    check("M 2620r1 shards (3 balanced x 4151 s of 12531 s + 3 heavy): ~2985 MB each, the heavy ones 1200",
          r3[:3] == [2985, 2985, 2985] and r3[3:] == [1200, 1200, 1200], r3)
    meas = [2466, 2859, 3592]   # 2620r1 measured peaks (report environment.guard.shard_rss_max_mb)
    mean = sum(meas) / 3
    check("M calibration: the 3-shard reservation is within 2 % of the measured mean peak (2972 MB) and above the simultaneous "
          "sum peak / 3 (8312 / 3 = 2771)", abs(r3[0] - mean) / mean < 0.02 and r3[0] * 3 > 8312, (r3[0], mean))
    check("M equal shards of a full run: 3 -> 3000, 4 -> 2375, 6 -> 1750 (2.57: six shards 1.6 GB at the kill; 2.58: four, 1.9-2.6 GB)",
          rg.equal_shard_mb(3) == [3000] * 3 and rg.equal_shard_mb(4) == [2375] * 4 and rg.equal_shard_mb(6) == [1750] * 6)
    small = rg.shard_reservations([400.0, 400.0], None, 12530.9)
    check("M a selection's small shards reserve their share of the WHOLE suite (2 x 400 s of 12531 s -> ~739 MB each)", small == [739, 739], small)
    check("M without a total the given shards are the whole suite (2 equal -> 500 + 3750)", rg.shard_reservations([10, 10]) == [4250, 4250])
    pw = 2457 + 1226 + 923 + 832   # 2620r2 pool-only phase, 6 slots, 4 jobs: PSS of workers, renderers, other chrome, runners (MB)
    check("M calibration: 1000 MB per worker covers the measured ~906 MB PSS per slot (workers + renderers + browser + runner share)",
          rg.MEM_PER_PW_WORKER_MB >= pw / 6, round(pw / 6))
    budget = 14698   # 2620r2 at its start, nothing else on the runner
    old_need = 1200 + 3 * 2000 + 6 * 650
    check("M the incident: the GATE-OOM-2590 numbers needed 11100 MB for 3 shards + 6 slots (the 2620r2 log line)", old_need == 11100)
    res = rg.equal_shard_mb(3)
    cap = rg.slot_cap(budget, res, 6)
    check("M 2620r2 budget, 3 shards: 2 of 6 slots while they run ((14698 - 1200 - 400 - 2000 - 9000) / 1000 = 2.1)", cap == 2, cap)
    left = budget - 1200 - 400 - sum(res) - cap * 1000
    check("M ... which keeps MemAvailable at the 2 GB floor or above by the model (left: 2098 MB)", left >= rg.MEM_FLOOR_MB, left)
    check("M after the shards: min(request, 11) - 6 of 6, 10 of 10, 11 of 12",
          (rg.slot_cap(budget, [], 6), rg.slot_cap(budget, [], 10), rg.slot_cap(budget, [], 12)) == (6, 10, 11))
    check("M slot_cap keeps the old integer form (n x per_shard)", rg.slot_cap(budget, 3, 6) == 2 and rg.slot_cap(budget, 3, 6, per_shard=2000) == 5)
    mp = rg.mem_plan(budget, 3, 6, shard_mb=res)
    check("M mem_plan: need 18600 MB at the request (1200 + 400 + 9000 + 6000 + 2000), 2 of 6 slots, in words, no floor warning",
          mp["need_mb_at_request"] == 18600 and mp["slots"] == 2 and "2 of the 6 requested" in mp["note"] and "kept free" in mp["note"]
          and "warning" not in mp and mp["shard_mb"] == res and mp["floor_mb"] == 2000, mp)
    mp4 = rg.mem_plan(budget, 4, 10, shard_mb=rg.equal_shard_mb(4))
    check("M 4 shards on 14698 MB: the floor is not kept even at 2 slots -> a WARNING in the plan", "warning" in mp4 and "fewer GATE_BACKEND_SHARDS" in mp4["note"], mp4)
    check("M shards_fit on 14698 MB: 3 yes, 4 no (reservation + reserve + shm + floor + 2 workers)",
          rg.shards_fit(budget, 3) and not rg.shards_fit(budget, 4))
    rg._FLAT_SHARD, keep = "2000", rg.MEM_PER_SHARD_MB
    rg.MEM_PER_SHARD_MB = 2000
    check("M GATE_MEM_PER_SHARD_MB set: every shard (heavy too) reserves the flat value",
          rg.shard_reservations([4000, 30], [False, True]) == [2000, 2000] and rg.equal_shard_mb(2) == [2000, 2000])
    rg._FLAT_SHARD, rg.MEM_PER_SHARD_MB = "", keep


# ------------------------------------------------------------------------------------------------------------ Part G: growth
def part_g(rg):
    rg.SHARD_MB.clear(); rg.SHARD_WALL.clear()
    rg.SHARD_MB.update({1: 3000, 2: 3000}); rg.SHARD_WALL.update({1: 5000.0, 2: 5000.0})
    g = rg.shard_growth_mb({1: 1000, 2: 2000})
    check("G to the reservation: 2000 + 1000", g == 3000, g)
    g = rg.shard_growth_mb({1: 1000, 2: 2000}, window_s=1000)
    check("G inside a 1000 s window: rate (3000 - 500) / 5000 s = 0.5 MB/s -> 500 each", g == 1000, g)
    g = rg.shard_growth_mb({1: 1000, 2: 2000}, window_s=10 ** 6)
    check("G a window longer than the shard: never more than what is left to the reservation", g == 3000, g)
    g = rg.shard_growth_mb({1: 3600})
    check("G a shard past its reservation (the 3592 MB shard of 2620r1) may still grow GATE_MEM_SHARD_MIN_GROWTH_MB (300)", g == 300, g)
    check("G job_mem_mb / job_window_s: 3 workers -> 3000 MB; 600 s estimate -> 600 x 1.5 + 90 s ramp; no estimate -> None",
          rg.job_mem_mb(job("j", 600, 3)) == 3000 and rg.job_window_s(job("j", 600)) == 990 and rg.job_window_s({"workers": 1}) is None)
    rg.SHARD_MB.clear(); rg.SHARD_WALL.clear()


# ------------------------------------------------------------------------------------------------------------ Part P: live guard
def part_p(rg):
    rg.MEM_GUARD.update(holds=0, held_s=0.0, min_free_mb=None, events=[], wide_waits=0)
    rg.T0 = time.time()
    rg.MEM_RAMP_SECS = 0.0
    rg.POOL_RECHECK_SECS = 0.05      # the waiting pool re-checks every 50 ms here (10 s in a gate)
    # 1. a 3-worker job would leave too little: a 1-worker job starts meanwhile; the big one starts once memory recovers
    state = {"free": 4500}
    started, gate = [], threading.Event()

    def runner(j):
        started.append((j["label"], time.time()))
        if j["label"] == "small":
            gate.wait(10)          # the small job runs until the test releases it
        return "ok"

    def mem():
        return state["free"]

    def release():
        time.sleep(0.4)
        state["free"] = 8000       # memory recovered (e.g. a shard ended)
        gate.set()
    threading.Thread(target=release, daemon=True).start()
    out, log = quiet(rg.run_pool, [job("big", 100, 3), job("small", 50, 1)], 6, runner, min_free_mb=2000, mem=mem,
                     need=lambda j: j["workers"] * 1000, shards_live=lambda: 1)
    order = [x for x, _ in started]
    check("P a job that would leave less than the floor waits, a narrower one starts first; both finish (nothing is stopped)",
          order == ["small", "big"] and set(out) == {"big", "small"} and all(v[0] == "ok" for v in out.values()), (order, out))
    check("P the hold and the recovery are logged, with the floor and 'not stopped'",
          "memory guard: holding big" in log and "under the 2000 MB floor" in log and "not stopped" in log and "memory recovered" in log, log)
    check("P the record: one hold, the lowest MB left after the held job (4500 - 3000 = 1500), the time held",
          rg.MEM_GUARD["holds"] == 1 and rg.MEM_GUARD["min_free_mb"] == 1500 and rg.MEM_GUARD["held_s"] > 0, rg.MEM_GUARD)
    # 2. the jobs still ramping up count against the free memory
    rg.MEM_RAMP_SECS = 30.0
    release_all = threading.Event()
    starts = []

    def slow(j):
        starts.append(j["label"])
        release_all.wait(10)
        return "ok"
    th = threading.Thread(target=lambda: rg.run_pool( [job(f"r{k}", 100) for k in range(4)], 6, slow, min_free_mb=2000,
                                              mem=lambda: 5000, need=lambda j: 1000, shards_live=lambda: 1), daemon=True)
    buf = io.StringIO()      # the pool prints from its thread: keep it out of the self-test's own lines
    keep_out, sys.stdout = sys.stdout, buf
    th.start()
    time.sleep(0.5)
    n_ramp = len(starts)
    release_all.set()
    th.join(15)
    sys.stdout = keep_out
    check("P ramp: with 5000 MB free and 1000 MB per job, only 3 jobs start at once (5000 - 2 x 1000 ramping - 1000 = 2000 = the floor)",
          n_ramp == 3 and len(starts) == 4, (n_ramp, starts))
    rg.MEM_RAMP_SECS = 0.0
    # 3. an empty pool: waits while shards run, starts when none runs
    live = {"n": 1}
    st = []

    def drop():
        time.sleep(0.4)
        live["n"] = 0
    threading.Thread(target=drop, daemon=True).start()
    t1 = time.time()
    quiet(rg.run_pool, [job("only", 10, 2)], 6, lambda j: st.append(time.time() - t1), min_free_mb=2000, mem=lambda: 1000,
          need=lambda j: 2000, shards_live=lambda: live["n"])
    check("P an empty pool waits while shards run (memory can still free up) and starts once none runs", st and st[0] >= 0.35, st)
    # 4. ... and after GATE_MEM_EMPTY_WAIT_SECS even with shards running
    rg.MEM_EMPTY_WAIT_SECS = 0.3
    st = []
    t1 = time.time()
    quiet(rg.run_pool, [job("only", 10, 2)], 6, lambda j: st.append(time.time() - t1), min_free_mb=2000, mem=lambda: 1000,
          need=lambda j: 2000, shards_live=lambda: 1)
    check("P an empty pool held longer than GATE_MEM_EMPTY_WAIT_SECS starts its job anyway (the pool must move)", st and st[0] >= 0.25, st)
    rg.MEM_EMPTY_WAIT_SECS = 1800.0
    st = []
    t1 = time.time()
    quiet(rg.run_pool, [job("only", 10, 2)], 6, lambda j: st.append(time.time() - t1), min_free_mb=2000, mem=lambda: 1000,
          need=lambda j: 2000, shards_live=lambda: 0)
    check("P an empty pool with no shard running starts at once (memory will not improve by waiting)", st and st[0] < 0.3, st)
    # 5. a job wider than a binding cap waits for the shards (no 'alone in an empty pool' while they hold the memory)
    live = {"n": 1}
    seen = []

    def drop2():
        time.sleep(0.4)
        live["n"] = 0
    threading.Thread(target=drop2, daemon=True).start()
    t1 = time.time()
    _, log = quiet(rg.run_pool, [job("wide6", 10, 6), job("one", 5, 1)], 6, lambda j: seen.append((j["label"], time.time() - t1)),
                   min_free_mb=0, mem=lambda: None, cap=lambda: 2 if live["n"] else 6, shards_live=lambda: live["n"])
    w = dict(seen)
    check("P a 6-worker job under a cap of 2 waits until the shards end; the 1-worker job starts at once",
          w.get("one", 9) < 0.3 and w.get("wide6", 0) >= 0.35 and "wider than the memory cap 2" in log, (seen, log[-300:]))
    # 6. without shards the old rule stands: a job wider than the budget runs alone in an empty pool
    seen = []
    quiet(rg.run_pool, [job("wide6", 1, 6)], 4, lambda j: seen.append(j["label"]), min_free_mb=0, mem=lambda: None, cap=lambda: 2,
          shards_live=lambda: 0)
    check("P no shard running: a job wider than the cap still runs alone (the old rule)", seen == ["wide6"], seen)


# ------------------------------------------------------------------------------------------------------------ Part S: simulation
def part_s(rg):
    mk, st = rg.simulate_pool([job("wide", 100, 6), job("a", 100)], 4, [(0.0, 2), (500, 4)])
    check("S simulate_pool: a job wider than a binding cap waits for the cap's last step (the shards' end), the narrow one runs",
          st == {"a": 0.0, "wide": 500} and mk == 600, (mk, st))
    mk, st = rg.simulate_pool([job("wide", 100, 6), job("a", 100)], 4, [(0.0, 2)])
    check("S ... a cap that never rises again: the old 'alone when empty' rule", mk == 200 and st == {"wide": 0.0, "a": 100}, (mk, st))
    p = rg.cap_profile(14698, [3000, 6000], 10, 0.0, [2000, 4000])
    check("S cap_profile frees each shard's own reservation: 14698 - 3600 - 6000 -> 5, then 7 at 3000 s, then 10 at 6000 s",
          p == [(0.0, 5), (3000, 7), (6000, 10)], p)
    p = rg.cap_profile(14698, [3000, 6000], 10, 0.0, None)
    check("S cap_profile without reservations uses shard_reservations(walls)", p == rg.cap_profile(14698, [3000, 6000], 10, 0.0, rg.shard_reservations([3000, 6000])), p)
    root = HERE.parent.parent
    if not (root / "frontend" / "tests").is_dir() or not (root / "smplwise_vms" / "backend" / "tests").is_dir():
        skip("S the planner on this tree", "an installed copy has no tree next to it")
        return
    g2 = load("g2_mem_2630", HERE / "gate2_select.py")
    costs = g2.load_costs(None)
    e = g2.estimate(root, None, costs, 10, 3, fixed_slots=True, mem_budget=14698)
    m = e["mem"]
    check("S the planner on this tree, 14698 MB, 3 shards, 10 slots: 2 slots while the shards run, then 10; the pool is longer than "
          "without the cap; each shard ~3000 MB", m and m["binds"] and m["profile"][0][1] == 2 and m["profile"][-1][1] == 10
          and e["pw_makespan_s"] > m["makespan_nomem_s"] and all(2800 <= x <= 3100 for x in m["shard_mb"]), (m, e["pw_makespan_s"]))
    lines = g2.mem_lines(e)
    check("S the plan's memory line names /dev/shm and the floor", "/dev/shm" in lines[0] and "kept free" in lines[0], lines)
    srch = g2.estimate(root, None, costs, 12, None, mem_budget=14698)
    check("S the shard search with the 2620r2 budget picks 3 (4 does not fit the floor)", srch["backend_shards"] == 3, srch["backend_shards"])
    bsec = costs.get("backend_seconds") or {}
    check("S the cost seed's backend seconds are the 2620r1 measurement (1226 files, ~18300 s), not the 2.54.0 42018 s",
          len(bsec) >= 1200 and 17000 < sum(bsec.values()) < 20000 and "2620r1" in costs.get("source", ""), (len(bsec), sum(bsec.values())))


# ------------------------------------------------------------------------------------------------------------ Part E: the record
def fake_proc(root, pid, ppid, cmd, rss_pages=2560):
    d = Path(root) / str(pid)
    d.mkdir(parents=True, exist_ok=True)
    (d / "stat").write_text(f"{pid} (x) S {ppid} 0 0 0\n")
    (d / "cmdline").write_bytes(cmd.replace(" ", "\0").encode() + b"\0")
    (d / "oom_score_adj").write_text("300\n")
    (d / "statm").write_text(f"10000 {rss_pages} 0 0 0 0 0\n")


def part_e(rg):
    proc = TMP / "proc"
    me = os.getpid()
    fake_proc(proc, me, 1, "python3 release_gate.py")
    fake_proc(proc, 40001, me, "/usr/bin/node /x/playwright/lib/worker/workerProcessEntry.js", rss_pages=115200)   # 450 MB
    fake_proc(proc, 40002, 40001, "/ms-playwright/chrome --type=renderer --lang=en", rss_pages=102400)            # 400 MB
    fake_proc(proc, 40003, 40001, "/ms-playwright/chrome --type=gpu-process", rss_pages=38400)                     # 150 MB
    fake_proc(proc, 40004, me, "node /x/node_modules/.bin/playwright test a.spec.ts", rss_pages=51200)             # 200 MB
    fake_proc(proc, 40005, me, "node /x/node_modules/.bin/vite preview --port 1", rss_pages=40960)                 # 160 MB
    fake_proc(proc, 40006, me, "python -m pytest -q tests/test_a.py", rss_pages=512000)                            # 2000 MB shard
    (proc / "meminfo").write_text("MemTotal: 16098416 kB\nMemAvailable: 2097152 kB\nShmem: 614400 kB\n")

    class LiveShard:
        pid = 40006

        def poll(self):
            return None
    rg.SHARD_PROCS.clear()
    rg.SHARD_PROCS[1] = (LiveShard(), TMP / "backend_s1.log")
    rg.ENVIRONMENT.clear()
    rg._SERIES_LAST["t"] = None
    rg.T0 = time.time() - 120
    rg.oom_guard_tick(str(proc))
    rg.oom_guard_tick(str(proc))     # a second tick inside GATE_MEM_SERIES_SECS adds no series point
    g = rg.ENVIRONMENT.get("guard") or {}
    rk = g.get("rest_by_kind_max_mb") or {}
    check("E rest by kind: worker 450, renderer 400, other chrome 150, runner 200, vite 160 (the shard is not in the rest)",
          rk == {"pw_worker": 450, "chrome_renderer": 400, "chrome_other": 150, "pw_runner": 200, "vite": 160}, rk)
    check("E Shmem peak 600 MB and the lowest MemAvailable 2048 MB with its time",
          g.get("shmem_max_mb") == 600 and g.get("mem_available_min_mb") == 2048 and g.get("mem_available_min_at_s") is not None, g)
    check("E the shards' RSS series: one point per GATE_MEM_SERIES_SECS (60 s)", (g.get("shard_rss_series") or {}).get("1") and
          len(g["shard_rss_series"]["1"]) == 1 and g["shard_rss_series"]["1"][0][1] == 2000, g.get("shard_rss_series"))
    check("E proc_kind: eslint / tsc, other pytest, other", rg.proc_kind("node eslint .") == "lint_tsc" and rg.proc_kind("python -m pytest x") == "pytest_other"
          and rg.proc_kind("bash") == "other")
    env = {"memory_plan": {"note": "n", "guard": {"holds": 2, "held_s": 75.0, "min_free_mb": 1500, "wide_waits": 1}}, "guard": g}
    md = "\n".join(rg.environment_md(env))
    check("E the report: the live guard's holds and the peaks by kind / Shmem / lowest MemAvailable",
          "live memory guard: held a job 2 time(s), 75 s" in md and "1 job(s) wider than the memory cap" in md
          and "peaks by kind" in md and "/dev/shm (Shmem) peak 600 MB" in md and "lowest MemAvailable 2048 MB" in md, md)
    rg.SHARD_PROCS.clear()


# ------------------------------------------------------------------------------------------------------------ Part Q: the queue
def part_q():
    rq = load("rq_2630", HERE / "runner_queue.py")
    rec_path, lock_path = TMP / "q.json", TMP / "q.lock"
    lock_path.write_text("")
    clock = {"t": 0.0}
    sleeps = []

    def fsleep(s):
        sleeps.append(s)
        clock["t"] += s
    real = (rq.fcntl, rq.try_lock, rq.unlock, rq.foreign_jobs)
    rq.fcntl = object()       # pretend flock exists (Windows has none); the lock itself is faked below
    busy = {"n": 3}

    def fake_try(fd):
        if busy["n"] > 0:
            busy["n"] -= 1
            return False
        return True
    rq.try_lock, rq.unlock, rq.foreign_jobs = fake_try, (lambda fd: None), (lambda kind, me=None, proc=None: [])
    rq.write_record({"kind": "wiskey-accept", "who": "arx-rc23", "pid": os.getpid(), "unit": "wkha-x-outer", "since": rq.now_iso()}, rec_path)
    busy["n"] = 10 ** 6
    rc, out = quiet(rq.acquire, 7, "gate", "release/2630-all", pid=4242, wait_s=0, sleep=fsleep, clock=lambda: clock["t"],
                    lock_path=lock_path, record_path=rec_path)
    check("Q --wait 0: busy -> exit 3, REFUSED naming the holder (kind, who, unit) and how to wait / override",
          rc == 3 and "REFUSED" in out and "WisKey HA acceptance run \"arx-rc23\"" in out and "unit wkha-x-outer" in out
          and "--queue-wait" in out and "--allow-busy" in out and "RUNNER-QUEUE-2630" in out, out)
    busy["n"] = 3
    clock["t"], sleeps[:] = 0.0, []
    rc, out = quiet(rq.acquire, 7, "gate", "release/2630-all", pid=4242, wait_s=600, poll_s=15, say_every_s=30, sleep=fsleep,
                    clock=lambda: clock["t"], lock_path=lock_path, record_path=rec_path)
    rec = rq.read_record(rec_path)
    check("Q --wait 600: waits (3 polls of 15 s), then holds the queue; the record says gate / who / pid / waited",
          rc == 0 and len(sleeps) == 3 and "Waiting in the queue up to 10 min" in out and "free after" in out
          and rec and rec["kind"] == "gate" and rec["who"] == "release/2630-all" and rec["pid"] == 4242 and rec["waited_s"] == 45, (out, rec))
    busy["n"] = 10 ** 6
    clock["t"] = 0.0
    rc, out = quiet(rq.acquire, 7, "wiskey-accept", "arx", pid=1, wait_s=60, poll_s=15, say_every_s=30, sleep=fsleep,
                    clock=lambda: clock["t"], lock_path=lock_path, record_path=rec_path)
    check("Q a wait that runs out: exit 3, 'still waiting' lines, then REFUSED (waited ...)", rc == 3 and "still waiting" in out
          and "REFUSED" in out and "waited 1 min" in out, out)
    rc, out = quiet(rq.acquire, 7, "wiskey-accept", "arx", pid=1, wait_s=0, allow_busy=True, sleep=fsleep, clock=lambda: clock["t"],
                    lock_path=lock_path, record_path=rec_path)
    check("Q --allow-busy (explicit): exit 0 with a loud WARNING naming the holder; the holder's record is not overwritten",
          rc == 0 and "WARNING - --allow-busy (explicit)" in out and "BESIDE" in out and rq.read_record(rec_path)["kind"] == "gate", out)
    busy["n"] = 0
    rq.foreign_jobs = lambda kind, me=None, proc=None: ["pid 77: python3 bin/run_vendor_acceptance.py inbox/x"] if kind == "gate" else []
    rc, out = quiet(rq.acquire, 7, "gate", "release/2630-all", pid=4242, wait_s=0, sleep=fsleep, clock=lambda: clock["t"],
                    lock_path=lock_path, record_path=rec_path)
    check("Q the lock is free but an acceptance run runs WITHOUT it (an old wrapper): busy, named", rc == 3 and "without the queue lock" in out
          and "pid 77" in out, out)
    rq.fcntl, rq.try_lock, rq.unlock, rq.foreign_jobs = real
    # foreign_jobs on a fake /proc
    proc = TMP / "qproc"
    me = os.getpid()
    fake_proc(proc, me, 1, "bash release_gate2.sh release/2630-all")
    fake_proc(proc, 50001, 1, "/usr/bin/python3 bin/run_vendor_acceptance.py inbox/d --allow-busy")
    fake_proc(proc, 50002, 1, "python3 /home/sw/gate2/release_gate.py release/2620-all --tier L")
    fake_proc(proc, 50003, 1, "python3 /home/sw/gate2/runner_queue.py run --kind wiskey-accept -- python3 bin/run_vendor_acceptance.py x")
    fj_gate = rq.foreign_jobs("gate", me, proc)
    fj_acc = rq.foreign_jobs("wiskey-accept", me, proc)
    check("Q foreign jobs: a gate sees the acceptance harness (not the queue's own `run` line)", [x.split(":")[0] for x in fj_gate] == ["pid 50001"], fj_gate)
    check("Q foreign jobs: an acceptance run sees the gate engine; its own ancestors (here the wrapper) never count",
          [x.split(":")[0] for x in fj_acc] == ["pid 50002"], fj_acc)
    rq.write_record({"kind": "gate", "who": "release/2620-all", "pid": 999999, "since": "2026-12-11T10:17:41+00:00"}, rec_path)
    d = rq.describe(rq.read_record(rec_path), [999999])
    check("Q describe: 'release gate \"release/2620-all\" (pid ..., since ..., N min)'", d.startswith('release gate "release/2620-all" (pid 999999, since 2026-12-11T10:17:41+00:00, '), d)
    check("Q describe without a record: the pids from /proc/locks", "pid 12, 13" in rq.describe(None, [12, 13]))
    check("Q release --pid: removes only the record that pid wrote", not rq.remove_record(1, rec_path) and rq.remove_record(999999, rec_path)
          and rq.read_record(rec_path) is None)
    if POSIX and hasattr(os, "major"):
        st = os.stat(lock_path)
        (proc / "locks").write_text(f"1: FLOCK  ADVISORY  WRITE 4242 {os.major(st.st_dev):02x}:{os.minor(st.st_dev):02x}:{st.st_ino} 0 EOF\n"
                                    f"2: POSIX  ADVISORY  WRITE 4343 {os.major(st.st_dev):02x}:{os.minor(st.st_dev):02x}:{st.st_ino} 0 EOF\n"
                                    "3: FLOCK  ADVISORY  WRITE 4444 00:01:1 0 EOF\n")
        check("Q /proc/locks: the FLOCK holder of this very file (dev + inode), not a POSIX lock or another file",
              rq.lock_holder_pids(lock_path, proc) == [4242], rq.lock_holder_pids(lock_path, proc))
    else:
        skip("Q /proc/locks parsing", "POSIX only (os.major)")
    # run: the command's exit code; on POSIX a real flock held by another process refuses
    env = dict(os.environ, RUNNER_QUEUE_LOCK=str(lock_path), RUNNER_QUEUE_RECORD=str(rec_path))
    p = subprocess.run([sys.executable, str(HERE / "runner_queue.py"), "run", "--kind", "selftest", "--who", "t", "--",
                        sys.executable, "-c", "import sys; sys.exit(5)"], capture_output=True, text=True, timeout=60, env=env)
    check("Q run: the command runs and its exit code comes back (5); the record is gone afterwards", p.returncode == 5 and not rec_path.exists(),
          (p.returncode, p.stdout, p.stderr))
    if POSIX:
        holder = subprocess.Popen([sys.executable, "-c", "import fcntl,sys,time; f=open(sys.argv[1],'a'); fcntl.flock(f, fcntl.LOCK_EX); "
                                   "print('held', flush=True); time.sleep(30)", str(lock_path)], stdout=subprocess.PIPE, text=True)
        holder.stdout.readline()
        p = subprocess.run([sys.executable, str(HERE / "runner_queue.py"), "run", "--kind", "selftest", "--who", "t", "--wait", "0", "--",
                            sys.executable, "-c", "print('ran')"], capture_output=True, text=True, timeout=60, env=env)
        check("Q POSIX: a real flock held by another process -> run refuses with exit 3, the command does not run",
              p.returncode == 3 and "ran" not in p.stdout and "REFUSED" in p.stdout, (p.returncode, p.stdout))
        p2 = subprocess.Popen([sys.executable, str(HERE / "runner_queue.py"), "run", "--kind", "selftest", "--who", "t2", "--wait", "60",
                               "--poll", "0.5", "--", sys.executable, "-c", "print('ran2')"], stdout=subprocess.PIPE, text=True, env=env)
        time.sleep(1.5)
        holder.kill()
        holder.wait()
        o, _ = p2.communicate(timeout=60)
        check("Q POSIX: a waiting run starts as soon as the holder's process ends (its lock goes with it)", p2.returncode == 0 and "ran2" in o, o)
        p = subprocess.run([sys.executable, str(HERE / "runner_queue.py"), "status"], capture_output=True, text=True, timeout=60, env=env)
        check("Q POSIX: status after the jobs: free (exit 0)", p.returncode == 0 and "free" in p.stdout, p.stdout)
    else:
        skip("Q a real flock held by another process / a waiting run / status", "POSIX only")


# ------------------------------------------------------------------------------------------------------------ Part W: wiring
def part_w():
    g2sh = (HERE / "release_gate2.sh").read_text(encoding="utf-8")
    check("W release_gate2.sh: takes the queue on fd 7 between the gate lock and the tests lock, waits --queue-wait (default 6 h)",
          'runner_queue.py" acquire --fd 7 --kind gate' in g2sh and 'QWAIT="${GATE_QUEUE_WAIT_SECS:-21600}"' in g2sh
          and g2sh.index('flock -n 9') < g2sh.index('acquire --fd 7') < g2sh.index('flock -n 8'))
    check("W release_gate2.sh: --allow-busy only explicit (option / GATE_ALLOW_BUSY=1), --queue-wait validated, exit 3 when busy",
          "--allow-busy) ALLOW_BUSY=1" in g2sh and '[ "${GATE_ALLOW_BUSY:-0}" = 1 ] && ALLOW_BUSY=1' in g2sh and "--queue-wait needs seconds" in g2sh
          and 'the runner queue is busy (see above); nothing was run"; exit 3' in g2sh)
    check("W release_gate2.sh: ~/.gate-pending is set before the queue wait; the EXIT trap removes the queue record",
          g2sh.index('touch "$HOME/.gate-pending"') < g2sh.index("acquire --fd 7") and 'runner_queue.py" release --pid $$' in g2sh)
    check("W release_gate2.sh: the engine (and the quarantine re-run) do not inherit the queue's fd 7", g2sh.count('7>&-') >= 2
          and '"${ENGINE[@]}" "${PASS[@]}" 7>&-' in g2sh)
    v1 = (HERE / "release_gate.sh").read_text(encoding="utf-8")
    check("W release_gate.sh (v1): the queue too (GATE_QUEUE_WAIT_SECS, GATE_ALLOW_BUSY), the engine without fd 7",
          'runner_queue.py" acquire --fd 7 --kind gate' in v1 and "GATE_QUEUE_WAIT_SECS:-21600" in v1 and '"$@" 7>&-' in v1)
    src = (HERE / "release_gate.py").read_text(encoding="utf-8")
    check("W the early layout stage runs on the live guard (GATE_MEM_EARLY_LIVE), the main pool under the cap + the guard",
          "early_cap = None if MEM_EARLY_LIVE else cap" in src and "run_pool(early_jobs, slots, runner, cap=early_cap)" in src
          and "run_pool(jobs, slots, runner, cap=cap, order=order)" in src)
    check("W main(): every shard's reservation (SHARD_MB) and the plan's shard_mb from shard_reservations()",
          "res_all = shard_reservations(" in src and "SHARD_MB[x[\"shard\"]], SHARD_WALL[x[\"shard\"]] = mb" in src and "MEM_PLAN.update(shard_mb_all=res_all)" in src)
    check("W the pool's cap and the live profile use each live shard's own reservation",
          "res = [SHARD_MB.get(k, MEM_PER_SHARD_MB) for k in keys]" in src and 'MEM_PLAN.get("shard_mb_all"), joint=joint)' in src)
    import engine_sync as es
    check("W install map: runner_queue.py into ~/gate2 and ~, the v1 wrapper into ~, the self-test into ~/gate2; the release check reports runner_queue.py",
          es.INSTALL_MAP.get("runner_queue.py") == ["gate2/runner_queue.py", "runner_queue.py"]
          and es.INSTALL_MAP.get("selftest_gate_mem_2630.py") == ["gate2/selftest_gate_mem_2630.py"] and es.INSTALL_MAP.get("release_gate.sh") == ["release_gate.sh"]
          and ("runner_queue.py", "gate2/runner_queue.py", False) in es.CHECK_RELEASE)
    doc = HERE.parent.parent / "docs" / "changes" / "GATE-MEM-2630.md"
    if doc.is_file():
        t = doc.read_text(encoding="utf-8")
        check("W the change note documents the knobs, the queue and the deploy steps",
              all(k in t for k in ("GATE_MEM_FLOOR_MB", "GATE_MEM_BACKEND_GROWTH_MB", "GATE_MEM_PER_PW_WORKER_MB", "runner_queue.py",
                                   "--queue-wait", "--allow-busy", "Deploy")))
    else:
        skip("W the change note", "an installed copy has no docs next to it")
    rd = HERE / "README_GATE_FAST.md"
    if rd.is_file():
        t = rd.read_text(encoding="utf-8")
        check("W README_GATE_FAST.md documents GATE-MEM-2630 and the runner queue", "GATE-MEM-2630" in t and "runner_queue.py" in t)


def main():
    try:
        rg = load("rg_mem_2630", HERE / "release_gate.py")
        part_m(rg)
        part_g(rg)
        part_p(rg)
        part_s(rg)
        part_e(rg)
        part_q()
        part_w()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print("SELFTEST PASSED" if not BAD else f"SELFTEST BROKEN: {len(BAD)} case(s)")
    return 0 if not BAD else 1


if __name__ == "__main__":
    sys.exit(main())
