#!/usr/bin/env python3
"""Self-test of GATE-PLAN-MEM-2600 (docs/changes/GATE-PLAN-MEM-2600.md) with FAKE data in a temp directory. No runner, no real suite,
no network, no test process; the only processes started are `git` (a throw-away repository) and the planners' own CLIs.
Runs on the runner and on the Windows PC:

  python3 scripts/gate/selftest_gate_plan_mem_2600.py   -> one OK / BROKEN line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part A  cap_profile / cap_at / mean_slots / profile_text / shards_fit: the slot cap over the pool's time from the shard schedule and the
        GATE-OOM-2590 memory model (the 2.58 run-2 numbers), head start, equal ends, GATE_MEM_SIZING=0, no budget.
Part B  simulate_pool: without a cap and an order it is the old simulation step for step (a frozen copy, 300 random pools); under a cap
        it follows the budget over time (a cap change between two job ends starts a job at once).
Part C  pool_order / planned_pool: a cap that never binds keeps "largest area first" (the same order); a binding cap picks the order with
        the shortest simulated pool (a constructed case: area 4000 s, longest first 3000 s); ties keep area.
Part D  run_pool honours the order; an order with other jobs falls back to _order(); live_cap_profile from the run's shard schedule.
Part E  the time warning: settle_reserve_for (6 % of the limit, 300..1200 s, at most a tenth; GATE_SETTLE_RESERVE_SECS), wall_warning.
Part F  gate2_select.py: estimate without a budget is the old estimate; with one the pool is longer, the memory fields are set, the shard
        search skips counts whose reservation does not fit; the memory lines and the time warning; the plan CLI on a throw-away repo
        (GATE_PLAN_MEM_BUDGET_MB, GATE_TOTAL_SECS) and gate_budget.parse_plan still reads its ESTIMATE line.
Part G  release_gate.py --plan prints the memory line and the warning; wiring (the pool's order, the shard schedule, install map, docs).
"""
import importlib.util
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_plan_mem_2600_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_"))]:
    del os.environ[_k]
# GATE-MEM-2630: this self-test checks the GATE-OOM-2590 / GATE-PLAN-MEM-2600 mechanism on the numbers it was written with, so it
# pins that (flat) model; the recalibrated defaults are checked by selftest_gate_mem_2630.py
os.environ.update(GATE_MEM_PER_SHARD_MB="2000", GATE_MEM_PER_PW_WORKER_MB="650", GATE_MEM_RESERVE_MB="1200", GATE_MEM_SHM_MB="0",
                  GATE_MEM_FLOOR_MB="0", GATE_MEM_SHARD_MIN_GROWTH_MB="0", GATE_MEM_EARLY_LIVE="1")
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
os.environ["GATE_SCHEDULE"] = "v2"
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"   <- {str(detail)[:900]}"))
    if not cond:
        BAD.append(name)


def load_engine():
    spec = importlib.util.spec_from_file_location("rg_plan_mem_2600", HERE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def job(label, est, workers=1):
    return {"label": label, "est": float(est), "workers": workers}


def old_simulate(rg, jobs, slots):
    """simulate_pool() as it was before GATE-PLAN-MEM-2600 (frozen copy)."""
    pending, running, t, free, starts = rg._order(jobs), [], 0.0, slots, {}
    while pending or running:
        pick = next((j for j in pending if rg._fits(j["workers"], free, slots)), None)
        if pick is not None:
            pending.remove(pick)
            free -= pick["workers"]
            starts[pick["label"]] = t
            running.append((t + pick["est"], pick["workers"]))
            continue
        running.sort()
        end, w = running.pop(0)
        t, free = end, free + w
    return t, starts


# ------------------------------------------------------------------------------------------------------------ Part A: cap profile
def part_a(rg):
    check("A no budget (no /proc) -> the request, one step", rg.cap_profile(None, [3600, 5400], 10) == [(0.0, 10)])
    p = rg.cap_profile(14000, [3600, 5400, 5400, 7200], 10)
    check("A 14000 MB, 4 shards: 7 of 10 slots, 10 once the first shard ends (3 x 2000 + 1200 leave 10.4 workers)",
          p == [(0.0, 7), (3600, 10)], p)
    p = rg.cap_profile(12000, [3600, 5400, 5400, 7200], 10)
    check("A 12000 MB: 4 -> 7 at 3600 s -> 10 at 5400 s (two equal ends are one step)", p == [(0.0, 4), (3600, 7), (5400, 10)], p)
    p = rg.cap_profile(12000, [3600, 5400, 5400, 7200], 10, head_s=3600)
    check("A head start 3600 s: the shard that ended before the pool does not count, the rest move earlier",
          p == [(0.0, 7), (1800, 10)], p)
    p = rg.cap_profile(12000, [100.4, 100.2, 5400], 10)
    check("A ends in whole seconds: 100.4 / 100.2 merge into one step", [x for x, _ in p] == [0.0, 100], p)
    check("A no shard: the budget alone", rg.cap_profile(14000, [], 10) == [(0.0, 10)] and rg.cap_profile(5000, [], 10) == [(0.0, 5)])
    rg.MEM_SIZING = False
    check("A GATE_MEM_SIZING=0: the request", rg.cap_profile(9000, [3600, 3600, 3600, 3600], 10) == [(0.0, 10)])
    check("A shards_fit: GATE_MEM_SIZING=0 -> always", rg.shards_fit(1000, 10))
    rg.MEM_SIZING = True
    p = [(0.0, 4), (3600, 7), (5400, 10)]
    check("A cap_at: before, on and after the steps", [rg.cap_at(p, t) for t in (0, 3599, 3600, 5000, 5400, 9e9)] == [4, 4, 7, 7, 10, 10])
    check("A mean_slots over 7200 s = (3600 x 4 + 1800 x 7 + 1800 x 10) / 7200 = 6.25", abs(rg.mean_slots(p, 10, 7200) - 6.25) < 1e-9,
          rg.mean_slots(p, 10, 7200))
    check("A mean_slots: a horizon before the first rise = the first cap; no profile = the slots",
          rg.mean_slots(p, 10, 1000) == 4 and rg.mean_slots(None, 10, 1000) == 10)
    t = rg.profile_text(p, 10)
    check("A profile_text in minutes", t == "4 of 10 slots at the start, 7 after ~60 min, 10 after ~90 min", t)
    check("A shards_fit: 14000 MB holds 5 shards (1200 + 5 x 2000 + 2 x 650 = 12500), not 6 (14500); no budget -> always",
          rg.shards_fit(14000, 5) and not rg.shards_fit(14000, 6) and rg.shards_fit(None, 10))


# ------------------------------------------------------------------------------------------------------------ Part B: simulation
def part_b(rg):
    rnd = random.Random(2600)
    same = 0
    for i in range(300):
        jobs = [job(f"j{i}_{k}", rnd.choice([30, 60, 90, 300, 600, 1500, 1500.5]) * rnd.random() + 1, rnd.choice([1, 1, 1, 2, 3, 6]))
                for k in range(rnd.randint(1, 40))]
        slots = rnd.randint(1, 14)
        same += rg.simulate_pool(jobs, slots) == old_simulate(rg, jobs, slots)
    check("B no cap, no order: the old simulation step for step (300 random pools, makespan and every start)", same == 300, same)
    jobs = [job(f"j{k}", 100) for k in range(8)]
    mk, st = rg.simulate_pool(jobs, 4)
    check("B 8 x 100 s on 4 slots: 200 s", mk == 200, mk)
    mk, st = rg.simulate_pool(jobs, 4, [(0.0, 2), (50, 4)])
    check("B cap 2 then 4 at 50 s: two start at 0, two at 50 (the cap change starts them at once), 250 s",
          mk == 250 and sorted(st.values()).count(0.0) == 2 and sorted(st.values()).count(50) == 2, (mk, st))
    mk, _ = rg.simulate_pool(jobs, 4, [(0.0, 9)])
    check("B a cap above the slots never raises the budget", mk == 200, mk)
    mk, st = rg.simulate_pool([job("wide", 100, 6), job("a", 100)], 4, [(0.0, 2)])
    check("B a job wider than the cap runs alone when the pool is empty (as run_pool)", mk == 200 and st == {"wide": 0.0, "a": 100}, (mk, st))
    order = [jobs[3], jobs[1], jobs[0], jobs[2], jobs[4], jobs[5], jobs[6], jobs[7]]
    _, st = rg.simulate_pool(jobs, 1, None, order)
    check("B an explicit order is the start order", [k for k, _ in sorted(st.items(), key=lambda kv: kv[1])][:4] == ["j3", "j1", "j0", "j2"], st)


# ------------------------------------------------------------------------------------------------------------ Part C: the order
def case_jobs():
    # GATE-MEM-2630: the wide job fits the starting cap (2 workers) - a job WIDER than a binding cap no longer starts alone while the
    # cap can still rise (it was 3 workers, 1200 s here), so "area first" loses by taking the early slots, not by an overshoot
    return [job("wide", 1600, 2), job("long", 3000), job("s1", 500), job("s2", 500), job("s3", 500), job("s4", 500)]


def part_c(rg):
    jobs = case_jobs()
    o, n = rg.pool_order(jobs, 4, None)
    check("C no profile: largest area first, named area", n == "area" and [j["label"] for j in o] == [j["label"] for j in rg._order(jobs)])
    o, n = rg.pool_order(jobs, 4, [(0.0, 4)])
    check("C a cap that does not bind: area (the old order)", n == "area" and [j["label"] for j in o] == [j["label"] for j in rg._order(jobs)])
    prof = [(0.0, 2), (1000, 4)]
    a = rg.simulate_pool(jobs, 4, prof, rg._order(jobs))[0]
    lng = rg.simulate_pool(jobs, 4, prof, sorted(jobs, key=lambda j: (-j["est"], -j["workers"], j["label"])))[0]
    check("C the constructed case: area first 4000 s (the wide job takes the early slots, the long one starts at 1000 s), "
          "longest first 3000 s", a == 4000 and lng == 3000, (a, lng))
    o, n = rg.pool_order(jobs, 4, prof)
    check("C a binding cap: the long job first (order longest or longest-narrow)", n in ("longest", "longest-narrow") and o[0]["label"] == "long",
          (n, [j["label"] for j in o]))
    pp = rg.planned_pool(jobs, 4, prof)
    check("C planned_pool: 3000 s with the cap, the uncapped makespan, effective slots, binds",
          pp["makespan_s"] == 3000 and pp["makespan_nomem_s"] == rg.simulate_pool(jobs, 4)[0] and pp["binds"]
          and 2 < pp["mean_slots"] < 4 and pp["order"] == n, pp)
    eq = [job(f"e{k}", 100) for k in range(6)]
    o, n = rg.pool_order(eq, 4, [(0.0, 2), (50, 4)])
    check("C equal jobs under a binding cap: every order ties -> area", n == "area", n)
    pp = rg.planned_pool(eq, 4, None)
    check("C planned_pool without a profile: the old makespan, no binding", pp["makespan_s"] == pp["makespan_nomem_s"] and not pp["binds"], pp)


# ------------------------------------------------------------------------------------------------------------ Part D: the engine pool
def part_d(rg):
    seen = []
    jobs = [job(f"j{k}", 10 + k) for k in range(5)]
    order = [jobs[0], jobs[2], jobs[4], jobs[1], jobs[3]]
    rg.run_pool(jobs, 1, lambda j: seen.append(j["label"]), min_free_mb=0, mem=lambda: None, order=order)
    check("D run_pool starts the jobs in the given order (1 slot)", seen == ["j0", "j2", "j4", "j1", "j3"], seen)
    seen.clear()
    rg.run_pool(jobs, 1, lambda j: seen.append(j["label"]), min_free_mb=0, mem=lambda: None, order=order[:3])
    check("D an order that is not exactly these jobs: _order() (longest first here)", seen == ["j4", "j3", "j2", "j1", "j0"], seen)
    seen.clear()
    rg.run_pool(jobs, 1, lambda j: seen.append(j["label"]), min_free_mb=0, mem=lambda: None)
    check("D no order: _order() as before", seen == ["j4", "j3", "j2", "j1", "j0"], seen)
    rg.MEM_PLAN.clear()
    rg.MEM_PLAN.update(budget_mb=12000, shard_walls=[3600, 5400, 5400, 7200], shards_at_s=60)
    p = rg.live_cap_profile(10, now=rg.T0 + 60 + 1800)
    check("D live_cap_profile: the shards have run 1800 s -> 4 now, 7 in 1800 s, 10 in 3600 s", p == [(0.0, 4), (1800, 7), (3600, 10)], p)
    rg.MEM_PLAN.clear()
    rg.MEM_PLAN.update(budget_mb=5000)
    p = rg.live_cap_profile(10, now=rg.T0 + 100)
    check("D live_cap_profile without a shard schedule: the budget alone", p == [(0.0, 5)], p)
    rg.MEM_PLAN.clear()


# ------------------------------------------------------------------------------------------------------------ Part E: the warning
def part_e(rg):
    check("E settle_reserve_for: 972 s at 16200 s, 324 s at 5400 s, 300 s floor (3600 s), 1200 s cap (36000 s)",
          [rg.settle_reserve_for(x) for x in (16200, 5400, 3600, 36000)] == [972, 324, 300, 1200])
    check("E settle_reserve_for: never more than a tenth (2000 s -> 200 s)", rg.settle_reserve_for(2000) == 200)
    keep = rg.TOTAL
    rg.TOTAL = 16200
    check("E settle_reserve_secs() = settle_reserve_for(TOTAL)", rg.settle_reserve_secs() == 972)
    os.environ["GATE_SETTLE_RESERVE_SECS"] = "600"
    check("E GATE_SETTLE_RESERVE_SECS wins in both", rg.settle_reserve_secs() == 600 and rg.settle_reserve_for(5400) == 600)
    del os.environ["GATE_SETTLE_RESERVE_SECS"]
    rg.TOTAL = keep
    check("E wall_warning: inside the limit minus the reserve -> None", rg.wall_warning(15000, 16200) is None and rg.wall_warning(15228, 16200) is None)
    w = rg.wall_warning(15300, 16200, "expected wall (high)")
    check("E wall_warning: 255 min > 270 - 16 = 254 min -> the warning names both numbers and the knobs",
          w and w.startswith("time WARNING: expected wall (high) ~255 min > the limit 270 min minus the retry reserve 16 min (= 254 min)")
          and "GATE_TOTAL_SECS" in w and "GATE_MEM_" in w, w)
    check("E wall_warning: no limit / no estimate -> None", rg.wall_warning(15300, 0) is None and rg.wall_warning(0, 16200) is None)


# ------------------------------------------------------------------------------------------------------------ Part F: gate2_select
def tiny_tree(g2, root, n_specs=30, n_be=8):
    (root / g2.FE / "tests").mkdir(parents=True)
    (root / g2.BE / "tests").mkdir(parents=True)
    for i in range(n_specs):
        (root / g2.FE / "tests" / f"unit-{i:02d}.spec.ts").write_text("// run: npx playwright test --workers=1\nimport { test } from '@playwright/test';\n",
                                                                     encoding="utf-8")
    for i in range(n_be):
        (root / g2.BE / "tests" / f"test_{i}.py").write_text("def test_x():\n    pass\n", encoding="utf-8")
    return {"seconds": {f"unit-{i:02d}.spec.ts": 600.0 for i in range(n_specs)}, "backend_seconds": {f"test_{i}.py": 900.0 for i in range(n_be)}}


def part_f():
    import gate2_select as g2
    import gate_budget as gb
    rg = sys.modules.get("release_gate") or __import__("release_gate")
    root = TMP / "tree"
    costs = tiny_tree(g2, root)
    # GATE-POOL-CHUNKS: the pinned makespans below derive from the plan without chunks (8 one-worker chunks of 3-4 files); the chunk
    # mode (the v2 default) takes the 600 s files out as heavy jobs first, so this part pins GATE_PW_CHUNK_WORKERS=0 (its own
    # self-test: selftest_gate_pool_chunks.py)
    os.environ["GATE_PW_CHUNK_WORKERS"] = "0"
    e0 = g2.estimate(root, None, costs, 8, 4)
    e0b = g2.estimate(root, None, costs, 8, 4, mem_budget=None)
    check("F estimate without a budget: the old estimate, no memory fields", e0 == e0b and e0["mem"] is None
          and e0["pw_makespan_s"] == rg.simulate_pool(rg.v2_jobs(rg.classify(root / g2.FE, "L"), rg._COSTS, "L", False), 8)[0], e0)
    big = g2.estimate(root, None, costs, 8, 4, mem_budget=64000)
    check("F a budget that fits everything: same makespan, the cap does not bind", big["pw_makespan_s"] == e0["pw_makespan_s"]
          and big["mem"] and not big["mem"]["binds"] and big["mem"]["order"] == "area", big["mem"])
    # 30 --workers=1 specs x 600 s = 8 one-worker chunks (6 x 2400 s, 2 x 1800 s) + the visual job (4 workers, 90 s): 2490 s on 8 free
    # slots. 4 shards of 1800 s each (8 x 900 s); 1200 + 4 x 2000 = 9200 MB -> 10000 MB leaves 1 -> the min 2 slots until the shards
    # end 1620 s into the pool (180 s head start): 2 chunks at 0 s (-> 2400 s), 6 at 1620 s (-> 4020 s), visual at 3420 s -> 4020 s
    e = g2.estimate(root, None, costs, 8, 4, mem_budget=10000)
    m = e["mem"]
    check("F 10000 MB, 4 shards: the cap binds (2 slots until the shards end ~1620 s into the pool, then 8), the pool is longer",
          m and m["binds"] and m["profile"] == [(0.0, 2), (1620, 8)] and e0["pw_makespan_s"] == 2490 and e["pw_makespan_s"] == 4020
          and m["makespan_nomem_s"] == e0["pw_makespan_s"] and m["shards"] == 4 and m["budget_mb"] == 10000, (e["pw_makespan_s"], m))
    check("F the backend side is unchanged by the memory model", e["backend_wall_s"] == e0["backend_wall_s"] == 1800.0)
    lines = g2.mem_lines(e)
    check("F the memory lines: budget, shards, the cap over time, effective slots, both makespans",
          len(lines) == 2 and "budget 10000 MB, 4 shard(s) x ~2000 MB + 1200 MB reserve" in lines[0] and "2 of 8 slots at the start" in lines[0]
          and "effective slots" in lines[1] and "with the cap vs" in lines[1], lines)
    check("F the memory line without a budget says so; with a budget that does not bind, one line",
          "no budget known" in g2.mem_lines(e0)[0] and g2.mem_lines(big)[0].endswith("the cap does not bind"))
    srch = g2.estimate(root, None, costs, mem_budget=14000)
    srch0 = g2.estimate(root, None, costs)
    # GATE-MEM-2630: with a budget the search starts at 3 shards (the recalibrated model fits 3, not 4, on the ~14.7 GB runner)
    check("F shard search with 14000 MB: only counts whose reservation fits (<= 5)", 3 <= srch["backend_shards"] <= 5, srch["backend_shards"])
    check("F shard search without a budget: the old search (4..10)", 4 <= srch0["backend_shards"] <= 10 and srch0["mem"] is None)
    tiny = g2.estimate(root, None, costs, mem_budget=3000)
    check("F no count fits (3000 MB): 3 shards, the smallest of the search (GATE-MEM-2630)", tiny["backend_shards"] == 3, tiny["backend_shards"])
    sel = {"full": {"backend": [], "frontend": []}}
    os.environ["GATE_TOTAL_SECS"] = "3600"
    w = g2.time_warning(sel, 50, 58, 160, 190, TMP / "results")
    check("F explicit GATE_TOTAL_SECS 3600: 58 min > 60 - 5 min -> the warning", w and "~58 min > the limit 60 min" in w, w)
    check("F explicit GATE_TOTAL_SECS 3600: 50 min -> none", g2.time_warning(sel, 40, 50, 160, 190, TMP / "results") is None)
    del os.environ["GATE_TOTAL_SECS"]
    check("F derived limit (>= estimate high x 1.25): no warning", g2.time_warning(sel, 50, 300, 160, 190, TMP / "results") is None)
    # the plan CLI on a throw-away repository
    if not shutil.which("git"):
        print("SKIP    F plan CLI: git not found")
        return
    r = TMP / "repo"
    tiny_tree(g2, r)
    (r / "smplwise_vms/backend/smplwise").mkdir(parents=True)
    (r / "smplwise_vms/backend/smplwise/__init__.py").write_text("")
    (r / "frontend/src").mkdir(parents=True)
    (r / "frontend/src/a.ts").write_text("export const a = 1;\n")

    def git(*a):
        subprocess.run(["git", "-C", str(r), "-c", "user.email=t@t", "-c", "user.name=t", "-c", "core.autocrlf=false", *a],
                       check=True, capture_output=True)
    git("init", "-q"); git("add", "-A"); git("commit", "-q", "-m", "base"); git("tag", "base")
    (r / "frontend/src/a.ts").write_text("export const a = 2;\n")
    for sp in (r / "frontend/tests").glob("*.spec.ts"):   # every spec and backend test changed: all selected
        sp.write_text(sp.read_text(encoding="utf-8") + "// changed\n", encoding="utf-8")
    for bt in (r / "smplwise_vms/backend/tests").glob("test_*.py"):
        bt.write_text(bt.read_text(encoding="utf-8") + "# changed\n", encoding="utf-8")
    git("commit", "-q", "-am", "change")
    cpath = TMP / "costs.json"
    cpath.write_text(json.dumps(costs), encoding="utf-8")
    env = dict(os.environ, GATE_PLAN_MEM_BUDGET_MB="10000", GATE_PW_SLOTS="8", GATE_BACKEND_SHARDS="4", GATE_TOTAL_SECS="1200")
    p = subprocess.run([sys.executable, str(HERE / "gate2_select.py"), "plan", "--root", str(r), "--base", "base", "--head", "HEAD",
                        "--costs", str(cpath), "--results", str(TMP / "results")], capture_output=True, text=True, timeout=300, env=env)
    out = p.stdout
    check("F plan CLI: rc 0, the memory line with the 10000 MB budget", p.returncode == 0 and "  memory: budget 10000 MB" in out, (p.returncode, out[-1500:], p.stderr[-1500:]))
    check("F plan CLI: GATE_TOTAL_SECS 1200 -> the time warning after the estimate", "  time WARNING: expected wall (high)" in out
          and out.index("ESTIMATE gate2:") < out.index("time WARNING"), out[-1500:])
    pl = gb.parse_plan(out)
    check("F gate_budget.parse_plan still reads the ESTIMATE line; the new lines match no 'full backend/frontend' rule",
          pl["est_high_min"] is not None and pl["full_high_min"] is not None and not pl["full_backend"] and not pl["full_frontend"], pl)
    env.pop("GATE_PLAN_MEM_BUDGET_MB")
    env.pop("GATE_TOTAL_SECS")
    p2 = subprocess.run([sys.executable, str(HERE / "gate2_select.py"), "plan", "--root", str(r), "--base", "base", "--head", "HEAD",
                         "--costs", str(cpath), "--results", str(TMP / "results")], capture_output=True, text=True, timeout=300,
                        env=dict(env, GATE_PLAN_MEM_BUDGET_MB="64000"))
    check("F plan CLI with a large budget: the cap does not bind, no warning", p2.returncode == 0 and "the cap does not bind" in p2.stdout
          and "time WARNING" not in p2.stdout, p2.stdout[-1200:] + p2.stderr[-800:])
    keep = (gb.parse_plan(out)["est_high_min"], gb.parse_plan(p2.stdout)["est_high_min"])
    check("F the binding cap raises the estimate the wrapper's limit is derived from", keep[0] > keep[1], keep)


# ------------------------------------------------------------------------------------------------------------ Part G: --plan + wiring
def part_g():
    r = TMP / "repo"
    if not r.is_dir():
        print("SKIP    G --plan: no repository (git missing)")
        return
    env = dict(os.environ, GATE_PLAN_MEM_BUDGET_MB="10000", GATE_PW_SLOTS="8", GATE_BACKEND_SHARDS="4", GATE_TOTAL_SECS="300",
               GATE_SCHEDULE="v2")
    p = subprocess.run([sys.executable, str(HERE / "release_gate.py"), "--plan", "--root", str(r)], capture_output=True, text=True,
                       timeout=300, env=env)
    out = p.stdout
    check("G release_gate.py --plan: the v2 memory line and the time warning", p.returncode == 0 and "  memory: budget 10000 MB, 4 shard(s)" in out
          and "start order" in out and "time WARNING: critical path" in out, (p.returncode, out[-2000:], p.stderr[-1500:]))
    p = subprocess.run([sys.executable, str(HERE / "release_gate.py"), "--plan", "--root", str(r)], capture_output=True, text=True,
                       timeout=300, env={k: v for k, v in env.items() if k not in ("GATE_PLAN_MEM_BUDGET_MB", "GATE_TOTAL_SECS")})
    check("G --plan without a budget on a machine without /proc says so (or plans with /proc's budget)",
          p.returncode == 0 and ("no budget known" in p.stdout or "  memory: budget " in p.stdout), p.stdout[-1500:])
    src = (HERE / "release_gate.py").read_text(encoding="utf-8")
    check("G wiring: the main pool runs in pool_order() under the live cap profile; the early stage keeps the old order",
          "run_pool(jobs, slots, runner, cap=cap, order=order)" in src and "order, order_name = pool_order(jobs, slots, prof)" in src
          and "prof = live_cap_profile(slots)" in src and "run_pool(early_jobs, slots, runner, cap=early_cap)" in src)   # GATE-MEM-2630
    check("G wiring: main() records the shard schedule next to the memory plan",
          "MEM_PLAN.update(shard_walls=[x[\"weight\"] for x in extra[\"backend_shards\"]], shards_at_s=" in src)
    g2src = (HERE / "gate2_select.py").read_text(encoding="utf-8")
    check("G wiring: the plan CLI estimates with the memory budget and prints the warning",
          "mem_budget=rg.plan_mem_budget()" in g2src and "time_warning(sel, lo, hi, flo, fhi, results)" in g2src)
    import engine_sync as es
    check("G install map: the self-test is installed next to the others (gate2/)",
          es.INSTALL_MAP.get("selftest_gate_plan_mem_2600.py") == ["gate2/selftest_gate_plan_mem_2600.py"])
    rd = HERE / "README_GATE_FAST.md"
    if rd.is_file():
        readme = rd.read_text(encoding="utf-8")
        check("G README_GATE_FAST.md documents the plan knobs", all(k in readme for k in ("GATE-PLAN-MEM-2600", "GATE_PLAN_MEM_BUDGET_MB",
                                                                                      "GATE_PLAN_SHARD_HEAD_SECS", "time WARNING")))
    else:
        print("SKIP    README_GATE_FAST.md is not next to this installed copy")


def main():
    rg = load_engine()
    try:
        part_a(rg)
        part_b(rg)
        part_c(rg)
        part_d(rg)
        part_e(rg)
        part_f()
        part_g()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print()
    print("SELFTEST PASSED" if not BAD else f"SELFTEST BROKEN: {len(BAD)} case(s)")
    return 0 if not BAD else 1


if __name__ == "__main__":
    sys.exit(main())
