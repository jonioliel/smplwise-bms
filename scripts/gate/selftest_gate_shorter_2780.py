#!/usr/bin/env python3
"""Self-test of GATE-SHORTER-2780 (docs/changes/GATE-SHORTER-2780.md): the Playwright slot cap keeps the memory the recycled backend
shards were MEASURED to hold together, not the sum of their separate peaks - and the live memory guard still counts every shard at its
own peak. And the checks that cost seconds are run first. FAKE data only: no runner, no gate, no process is started, no /proc is read. Runs on the runner and on the PC:

  python3 scripts/gate/selftest_gate_shorter_2780.py   -> one OK / BROKEN line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part J  the joint reservation: read from the recorded reports (recycled runs of the same size only, at least three of them), the numbers
        of the four recorded runs, never above the sum of the separate peaks, never closer than GATE_MEM_JOINT_HARD_MB to the budget
        when every shard is at its own peak at once; one or two live shards, unrecycled shards, too few runs, a small recorded run and
        the two switches keep the old number.
Part C  the cap over the run: the profile the plan uses, the live cap, and the way back when the shards hold more than ever recorded.
Part G  the live guard: the growth it counts does not change with the joint reservation; with a free slot under the higher cap it
        still holds a job while the memory is short and lets it start when the memory is back.
Part E  early: the unit specs that only read the source tree run before everything else and stop the gate (the 2.77 gate found two of them
        red after 195 minutes); the pixel jobs start first in the pool, and a picture that differs is reported when its file ends.
Part W  wiring: main(), both planners, the install map, README and the change note.
"""
import contextlib
import importlib.util
import io
import json
import os
import sys
import tempfile
import threading
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_shorter_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_"))]:
    del os.environ[_k]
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


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def quiet(fn, *a, **k):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        r = fn(*a, **k)
    return r, buf.getvalue()


# The four recorded runs with recycled shards (read-only from the reports of 21-22.12: environment.guard, backend_shards), numbers only:
# n shards, files of the balanced shards, the reservation per shard of that run, the memory budget, the highest sum of all shards at one
# moment (5 s ticks), the highest sum of the m largest shards at one moment (60 s samples), the highest single process.
RUNS = {
    "a": {"n": 3, "files": 1440, "mb": [2128, 2147, 2296], "budget": 14637, "sum": 4724, "top": {1: 2199, 2: 3323, 3: 4421}, "peak": 2190},
    "b": {"n": 3, "files": 1440, "mb": [2670, 2611, 2731], "budget": 14659, "sum": 4345, "top": {1: 1763, 2: 3255, 3: 4299}, "peak": 1917},
    "c": {"n": 3, "files": 1450, "mb": [2284, 2307, 2417], "budget": 14666, "sum": 4394, "top": {1: 2056, 2: 3201, 3: 4319}, "peak": 2339},
    "d": {"n": 4, "files": 1450, "mb": [2511, 2460, 2460, 2540], "budget": 14686, "sum": 6224, "top": {1: 2385, 2: 3781, 3: 4805, 4: 5328}, "peak": 2479},
}


def report(run, segments=5, drop=None):
    """A gate report with what the joint reservation reads: the shards, their segments and the 60 s series that has the run's top-m sums."""
    r = RUNS[run] if isinstance(run, str) else run
    n = r["n"]
    shards = [{"shard": k + 1, "files": r["files"] // n, "weight": 4000.0,
               **({"segments": [{"i": i + 1, "weight": 800.0, "peak_mb": r["peak"] if (k, i) == (0, 0) else 1500, "ran": True}
                                for i in range(segments)]} if segments > 1 else {})} for k in range(n)]
    shards.append({"shard": n + 1, "files": 1, "weight": 20.0, "alone": "tests/test_heavy.py"})
    # sample m: the m largest shards of the run's record at m; their sum is top[m], the other shards are at rest
    series = {str(k + 1): [] for k in range(n)}
    for m, tot in sorted(r["top"].items()):
        for k in range(n):
            series[str(k + 1)].append([60 * m, tot // m + (tot % m if k == 0 else 0) if k < m else 1])
    series[str(n + 1)] = [[60, 900]]
    guard = {"shard_rss_max_mb": {str(k + 1): r["peak"] for k in range(n)} | {str(n + 1): 900}, "shards_rss_sum_max_mb": r["sum"], "shard_rss_series": series}
    if drop:
        guard.pop(drop)
    return {"verdict": "pass", "backend_shards": shards, "environment": {"guard": guard}}


def engine(name, runs=("a", "b", "c", "d"), docs=None, **env):
    """A fresh copy of the engine that reads its own results directory."""
    res = TMP / f"res_{name}"
    res.mkdir()
    for i, d in enumerate(docs if docs is not None else [report(x) for x in runs]):
        (res / f"gate_t{i}_{i:07d}.json").write_text(json.dumps(d), encoding="utf-8")
    keep = {k: os.environ.get(k) for k in [*env, "GATE_RESULTS_DIR"]}
    os.environ.update(GATE_RESULTS_DIR=str(res), **{k: str(v) for k, v in env.items()})
    try:
        return load("rg_" + name, HERE / "release_gate.py")
    finally:
        for k, v in keep.items():
            os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)


def cap_of(rg, run, live=None, files=None, slots=10):
    """The slot cap with the shards of a recorded run live (all of them, or the first `live`)."""
    r = RUNS[run]
    mbs = r["mb"][:live or r["n"]]
    return rg.slot_cap(r["budget"], [rg.pool_reserve_mb(mbs, [True] * len(mbs), rg.joint_table(files or r["files"]))], slots)


# --------------------------------------------------------------------------------------------------------- Part J: the joint reservation
def part_j():
    rg = engine("j")
    recs = rg.joint_records()
    check("J records: the four recycled runs, their shard count, files and the highest sum of 1..n shards at one moment",
          sorted((r["n"], r["files"]) for r in recs) == [(3, 1440), (3, 1440), (3, 1449), (4, 1448)]
          and sorted(r["top"][3] for r in recs) == [4345, 4394, 4724, 4805] and max(r["top"].get(4, 0) for r in recs) == 6224, recs)
    check("J one live shard: never less than the highest single process (its own wait4 peak, between two samples of the series)",
          max(r["top"][1] for r in recs) == 2479, recs)
    t = rg.joint_table(1450)
    check("J the table: the highest record x 1.25 per number of live shards", t == {1: 3099, 2: 4727, 3: 6007, 4: 7780}, t)
    c = RUNS["c"]
    check("J 2.76 gate: 3 shards reserve 6,007 MB instead of 7,008 -> 5 Playwright slots instead of 4",
          rg.pool_reserve_mb(c["mb"], [True] * 3, t) == 6007 and cap_of(rg, "c") == 5 and rg.slot_cap(c["budget"], c["mb"], 10) == 4,
          (rg.pool_reserve_mb(c["mb"], [True] * 3, t), cap_of(rg, "c")))
    check("J 2.75 night: 5 slots instead of 4", cap_of(rg, "a") == 5 and rg.slot_cap(RUNS["a"]["budget"], RUNS["a"]["mb"], 10) == 4, cap_of(rg, "a"))
    b = RUNS["b"]
    check("J 2.75 day (8,012 MB of separate peaks): the hard limit decides - 6,512 MB, 4 slots instead of 3, not 5",
          rg.pool_reserve_mb(b["mb"], [True] * 3, t) == 6512 and cap_of(rg, "b") == 4 and rg.slot_cap(b["budget"], b["mb"], 10) == 3,
          rg.pool_reserve_mb(b["mb"], [True] * 3, t))
    check("J one or two live shards: exactly the reservation of before (the joint record is not lower there)",
          all(rg.pool_reserve_mb(RUNS[r]["mb"][:m], [True] * m, t) == sum(RUNS[r]["mb"][:m]) for r in "ac" for m in (1, 2)))
    worst = []
    for budget in range(9000, 32001, 250):
        for mbs in ([1200] * 3, [2284, 2307, 2417], [2670, 2611, 2731], [3500] * 3, [2511, 2460, 2460, 2540], [5400, 900, 900]):
            for heavy in ([], [1200, 1197, 1352]):
                res = rg.pool_reserve_mb(mbs + heavy, [True] * len(mbs) + [False] * len(heavy), t)
                slots = rg.slot_cap(budget, [res], 12)
                left = budget - rg.MEM_RESERVE_MB - rg.MEM_SHM_MB - sum(mbs + heavy) - slots * rg.MEM_PER_PW_WORKER_MB
                if res > sum(mbs + heavy) or (slots > rg.PW_MIN_SLOTS and left < 500):
                    worst.append((budget, mbs, heavy, res, slots, left))
    check("J never above the sum of the separate peaks; with EVERY shard at its own peak at once and every slot full, 500 MB stay free",
          not worst, worst[:3])
    check("J heavy one-file shards keep their own full reservation beside the joint one",
          rg.pool_reserve_mb(c["mb"] + [1200, 1352], [True] * 3 + [False] * 2, t) == 6007 + 2552)
    check("J an unrecycled shard among the live ones: the old sum", rg.pool_reserve_mb(c["mb"], [True, True, False], t) == sum(c["mb"]))
    check("J more live shards than any record: the old sum", rg.pool_reserve_mb([2000] * 5, [True] * 5, t) == 10000)
    check("J no table: the old sum", rg.pool_reserve_mb(c["mb"], [True] * 3, {}) == sum(c["mb"]))
    # which runs count
    check("J fewer than three comparable runs: no joint reservation", engine("j2", ("a", "c")).joint_table(1450) == {})
    small = dict(RUNS["a"], files=600, sum=2000, top={1: 900, 2: 1500, 3: 1900}, peak=900)
    rg3 = engine("j3", docs=[report(small), report(small), report(small), report("a"), report("c")])
    check("J runs of a smaller backend never stand for a full one (two comparable runs left: none), but do for a run of their size",
          rg3.joint_table(1450) == {} and rg3.joint_table(600)[3] == 5905, (rg3.joint_table(1450), rg3.joint_table(600)))
    rg4 = engine("j4", docs=[report("a", segments=1), report("b"), report("c"), report("d", segments=1)])
    check("J a run with unrecycled shards is no record", len(rg4.joint_records()) == 2 and rg4.joint_table(1450) == {}, rg4.joint_records())
    rg5 = engine("j5", docs=[report("a", drop="shard_rss_series"), report("b", drop="shards_rss_sum_max_mb"), report("c"), {"backend_shards": "x"}, [1]])
    check("J a report without the series or the sum is no record; a broken report never stops a gate", len(rg5.joint_records()) == 1 and rg5.joint_table(1450) == {})
    check("J the switch GATE_MEM_JOINT=0: no table, the reservation of 2.76", engine("j6", GATE_MEM_JOINT="0").joint_table(1450) == {})
    check("J GATE_MEM_PER_SHARD_MB and GATE_MEM_CAL=0 keep their models: no table", engine("j7", GATE_MEM_PER_SHARD_MB="2600").joint_table(1450) == {}
          and engine("j8", GATE_MEM_CAL="0").joint_table(1450) == {})
    check("J GATE_MEM_JOINT_MARGIN: 1.5 -> 4 slots at 2.76 again; a value under 1 is 1", cap_of(engine("j9", GATE_MEM_JOINT_MARGIN="1.5"), "c") == 4
          and engine("j10", GATE_MEM_JOINT_MARGIN="0.5").joint_table(1450)[3] == 4805)
    check("J the shard COUNT is still decided by the separate peaks (the planner never adds a shard because of this)",
          rg.shards_fit(14666, 3) and rg.shards_fit(14666, 4) == engine("j11", GATE_MEM_JOINT="0").shards_fit(14666, 4))
    return rg


class FakeProc:
    def __init__(self, pid):
        self.pid, self.rc = pid, None

    def poll(self):
        return self.rc


def set_run(rg, run="c", heavy=(), files=None):
    """The state main() leaves for the pool: three live recycled shards of a recorded run."""
    r = RUNS[run]
    for d in (rg.SHARD_MB, rg.SHARD_WALL, rg.SHARD_PROCS, rg.MEM_PLAN):
        d.clear()
    rg.SHARD_JOINT.clear()
    bsh = [{"shard": k + 1, "files": r["files"] // r["n"], "weight": 4078.0, "chunk_weight": 1000.0, "segments": [{}, {}]} for k in range(r["n"])]
    bsh += [{"shard": r["n"] + 1 + i, "files": 1, "weight": 25.0, "alone": f"tests/{h}"} for i, h in enumerate(heavy)]
    res = list(r["mb"]) + [1200] * len(heavy)
    for x, mb in zip(bsh, res):
        rg.SHARD_MB[x["shard"]], rg.SHARD_WALL[x["shard"]] = mb, 1000.0
        rg.SHARD_PROCS[x["shard"]] = (FakeProc(1000 + x["shard"]), None)
    joint = rg.joint_of(bsh)
    rg.SHARD_JOINT.update(joint)
    rg.MEM_PLAN.update(rg.mem_plan(r["budget"], r["n"], 10, shard_mb=r["mb"], pool_mb=rg.pool_reserve_mb(r["mb"], [True] * r["n"], joint["table"])))
    rg.MEM_PLAN.update(shard_walls=[x["weight"] for x in bsh], shards_at_s=0, shard_mb_all=res)
    return bsh


# ------------------------------------------------------------------------------------------------------------ Part C: the cap over the run
def part_c(rg):
    c = RUNS["c"]
    flags, table = [True] * 3, rg.joint_table(1450)
    old = rg.cap_profile(c["budget"], [4100, 4200, 4300], 10, 0, c["mb"])
    new = rg.cap_profile(c["budget"], [4100, 4200, 4300], 10, 0, c["mb"], joint={"flags": flags, "table": table})
    check("C the profile of the plan: 4 -> 6 -> 8 -> 10 becomes 5 -> 6 -> 8 -> 10, the same steps", old == [(0.0, 4), (4100, 6), (4200, 8), (4300, 10)]
          and new == [(0.0, 5), (4100, 6), (4200, 8), (4300, 10)], (old, new))
    set_run(rg)
    note = rg.MEM_PLAN["note"]
    check("C the memory plan line says both numbers and that the cap starts at 5", rg.MEM_PLAN["slots"] == 5 and "6007" in note and "2284+2307+2417" in note
          and rg.MEM_PLAN["pool_mb"] == 6007 and rg.MEM_PLAN["shard_mb"] == c["mb"], rg.MEM_PLAN)
    rg.shard_rss_mb = lambda table=None: {1: 1400, 2: 1500, 3: 1300}
    cap = rg.pool_cap_fn(10)
    v, out = quiet(cap)
    check("C the live cap: 5 slots with three live shards (6,007 MB reserved)", v == 5 and "6007" in out, (v, out))
    rg.SHARD_PROCS[1][0].rc = 0
    check("C one shard ended: 6 slots, as before", quiet(cap)[0] == 6)
    rg.SHARD_PROCS[2][0].rc = 0
    check("C two ended: 8 slots; all ended: 10", quiet(cap)[0] == 8 and [rg.SHARD_PROCS[3][0].__setattr__("rc", 0), quiet(cap)[0]][1] == 10)
    check("C live_cap_profile (the pool's start order) sees the joint reservation too", rg.live_cap_profile(10, now=rg.T0)[0][1] == 5, rg.live_cap_profile(10, now=rg.T0))
    # the shards hold more together than any recorded run did: the record no longer describes this tree
    set_run(rg)
    held = {"v": {1: 1500, 2: 1600, 3: 1600}}
    rg.shard_rss_mb = lambda table=None: held["v"]
    cap = rg.pool_cap_fn(10)
    a = quiet(cap)[0]
    held["v"] = {1: 1700, 2: 1700, 3: 1500}          # 4,900 MB > 4,805 recorded
    b, out = quiet(cap)
    held["v"] = {1: 900, 2: 900, 3: 900}
    d = quiet(cap)[0]
    check("C the shards hold more together than any record: back to the separate peaks (4 slots), said once, for the rest of the run",
          (a, b, d) == (5, 4, 4) and "more than" in out and rg.MEM_PLAN.get("joint_off"), (a, b, d, out))


# ------------------------------------------------------------------------------------------------------------ Part G: the live guard
def part_g(rg, rg_off):
    rss = {1: 1000, 2: 1100, 3: 900}
    grow = []
    for e in (rg, rg_off):
        set_run(e)
        grow.append([e.shard_growth_mb(rss=rss), e.shard_growth_mb(rss=rss, window_s=300), e.shard_growth_mb(rss={1: 2500, 2: 1100, 3: 900}, window_s=300)])
    check("G the growth the live guard counts is the separate peaks' (7,008 - 3,000 MB), with the joint reservation and without it",
          grow[0] == grow[1] and grow[0][0] == 4008, grow)
    # a pool on the higher cap: four one-worker jobs run, a fifth slot is free by the cap; the shards climb and the memory is short
    set_run(rg)
    rg.POOL_RECHECK_SECS = 0.05
    rg.MEM_RAMP_SECS = 0.0
    rg.MEM_GUARD.update(holds=0, held_s=0.0, min_free_mb=None, events=[], wide_waits=0)
    state = {"avail": 14000, "rss": {1: 1500, 2: 1600, 3: 1400}}
    rg.mem_budget_mb = lambda: state["avail"]
    rg.shard_rss_mb = lambda table=None: state["rss"]
    free4, begun = threading.Event(), []

    def runner(j):
        begun.append((j["label"], state["avail"]))
        if j["label"] == "j4":
            state["avail"] = 5000                    # 5,000 - (7,008 - 4,500 growth) - 1,000 = 1,492 MB: under the 2,000 MB floor
        if j["label"] != "j5":
            free4.wait(20)
    jobs = [{"label": f"j{i}", "kind": "pw", "cat": "preview", "workers": 1, "est": 1500.0, "names": [f"x{i}"], "projects": ["desktop"]} for i in range(1, 6)]
    seen = {}

    def later():
        time.sleep(1.5)
        seen["held"] = [x for x, _ in begun]
        seen["cap"] = quiet(rg.pool_cap_fn(10))[0]
        state["avail"] = 9000
        time.sleep(1.5)
        seen["after"] = [x for x, _ in begun]
        free4.set()
    th = threading.Thread(target=later)
    th.start()
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rg.run_pool(jobs, 10, runner, cap=lambda: 5, order=jobs)
    th.join()
    check("G the guard stops a job: the cap has a free fifth slot, the memory is short -> the job waits (1.5 s, checked every 0.05 s)",
          seen["held"] == ["j1", "j2", "j3", "j4"] and seen["cap"] == 5 and rg.MEM_GUARD["holds"] == 1 and "memory guard: holding j5" in buf.getvalue(),
          (seen, rg.MEM_GUARD))
    check("G the memory is back: the held job starts, and nothing running was stopped", seen["after"] == ["j1", "j2", "j3", "j4", "j5"]
          and "memory recovered" in buf.getvalue(), (seen, buf.getvalue()))
    # the case is a real one: a guard that counted the joint number instead (6,007 - 4,500) would have started the job
    check("G the case tells the two apart: with the joint number in the guard the job would have started (2,493 MB left)",
          5000 - (6007 - 4500) - 1000 >= rg.MEM_FLOOR_MB > 5000 - (7008 - 4500) - 1000)


# --------------------------------------------------------------------------------------- Part E: the checks that cost seconds first
SCAN = "import fs from 'node:fs';\nimport { test, expect } from '@playwright/test';\ntest('no key without its English', () => { expect(fs.readdirSync('src')).toBeTruthy(); });\n"
NAMED = "import { readFileSync } from 'node:fs';\nimport { test, expect } from '@playwright/test';\ntest('the strip is a tablist', () => { expect(readFileSync('src/a.ts', 'utf8')).toContain('tablist'); });\n"
PAGE = "import fs from 'node:fs';\nimport { test } from '@playwright/test';\ntest('t', async ({ page }) => { fs.readdirSync('src'); await page.goto('/'); });\n"
PLAIN = "import { test } from '@playwright/test';\ntest('t', async ({ page }) => { await page.goto('/'); });\n"
PIXEL = "import { test, expect } from '@playwright/test';\ntest('pixel-stable: a', async ({ page }) => { await expect(page).toHaveScreenshot('a.png'); });\n"


def fake_frontend():
    fe = TMP / "wt" / "frontend"
    (fe / "tests").mkdir(parents=True, exist_ok=True)
    for name, text in {"unit-scan-a.spec.ts": SCAN, "unit-scan-b.spec.ts": SCAN.replace("fs.readdirSync('src')", "String('git ls-files')"),
                       "unit-scan-slow.spec.ts": SCAN, "unit-named.spec.ts": NAMED, "unit-with-page.spec.ts": PAGE, "evidence-scan.spec.ts": SCAN,
                       "layout-noscroll-1.spec.ts": PLAIN, "layout-other.spec.ts": PLAIN, "pixel-a.spec.ts": PIXEL,
                       "unit-heavy.spec.ts": PAGE, "evidence-tabs-ui.spec.ts": PLAIN, "page-access-screen-2770.spec.ts": PLAIN}.items():
        (fe / "tests" / name).write_text(text, encoding="utf-8")
    snap = fe / "tests" / "pixel-a.spec.ts-snapshots"
    snap.mkdir(exist_ok=True)
    (snap / "a-desktop-linux.png").write_bytes(b"png")
    return fe


CAPS = []        # the cap argument of each round of the last run_pool_of()


def run_pool_of(rg, fe, red):
    """run_frontend_v2 with every outside call replaced: [the spec files of each round, in order], the exit message (or None)."""
    rounds, notes = [], []
    CAPS.clear()
    rg.start_vite, rg.reap, rg.free_port = (lambda *a, **k: (None, True)), (lambda *a, **k: None), (lambda: 1)
    rg.list_tests, rg.visual_block = (lambda *a, **k: (None, "not read here")), (lambda *a, **k: None)
    rg.left = lambda: 999.0
    rg.STATE["sha"], rg.TAG, rg.BR = "eee5555", "pilot-E", "pilot/E"
    rg.ITEMS.clear(); rg.COUNTS.clear(); rg.EARLY.clear()

    def run_pw(fe_, specs, projects, url, logd, label, **k):
        return [{"file": s, "line": 3, "project": projects[0], "title": "t", "status": "unexpected" if s in red else "expected", "error": "differs"} for s in specs], 0, False

    def settle(cat, rows, rc, to, fe_, logd, url, env, label):
        for r in rows:
            if r["status"] == "unexpected":
                rg.item(cat, rg.ident_of(r), "FAIL", r["error"])

    def run_pool(jobs, slots, runner, cap=None, order=None, **k):
        rounds.append([(j["label"], list(j["names"])) for j in (order or rg._order(jobs))])
        CAPS.append(cap)
        return {j["label"]: (runner(j), 0, 1) for j in jobs}

    rg.run_pw, rg.settle, rg.run_pool = run_pw, settle, run_pool
    end, out = None, ""
    try:
        _, out = quiet(rg.run_frontend_v2, fe.parent, fe, TMP / "logs", rg.classify(fe, "L"), None)
    except SystemExit as e:
        end = str(e)
    return rounds, end, out


def part_e():
    fe = fake_frontend()
    (TMP / "logs").mkdir(exist_ok=True)
    rg = engine("e")
    cls = rg.classify(fe, "L")
    costs = {"unit-scan-a.spec.ts": 4.0, "unit-scan-b.spec.ts": 2.4, "unit-named.spec.ts": 1.5, "unit-scan-slow.spec.ts": 400.0, "unit-heavy.spec.ts": 500.0}
    st = rg.pick_static(cls, costs)
    check("E the static specs: unit specs that read the source and use no page, cheap by the recorded cost", sorted(st) == ["unit-named.spec.ts", "unit-scan-a.spec.ts", "unit-scan-b.spec.ts"], sorted(st))
    check("E the scanners of the whole tree are taken before the readers of one named file, whatever they cost", list(st) == ["unit-scan-b.spec.ts", "unit-scan-a.spec.ts", "unit-named.spec.ts"], list(st))
    check("E a new one nobody timed is in too", "unit-scan-slow.spec.ts" in rg.pick_static(cls, {}))
    os.environ["GATE_EARLY_STATIC"] = "0"
    check("E GATE_EARLY_STATIC=0: they run in the pool as before", rg.pick_static(cls, costs) == {})
    del os.environ["GATE_EARLY_STATIC"]
    js = rg.plan_early_jobs(cls, st, costs, "early_static_")
    check("E one short job, not wider than four workers", [sorted(j["names"]) for j in js] == [sorted(st)] and js[0]["label"].startswith("early_static_") and js[0]["workers"] <= 4, js)

    un = rg.pick_units(cls, costs, set(st) | set(rg.pick_early(cls, costs)))
    check("E the third round: the other unit specs, the tabs and the page access screen, under 120 s each and in no other round",
          sorted(un) == ["evidence-tabs-ui.spec.ts", "page-access-screen-2770.spec.ts", "unit-with-page.spec.ts"], sorted(un))
    slow = dict(costs, **{"evidence-tabs-ui.spec.ts": 121.0, "page-access-screen-2770.spec.ts": 300.0})
    check("E a spec named in the list stays in when its recorded time grows (the 120 s limit is for the unit specs)",
          sorted(rg.pick_units(cls, slow, set(st) | set(rg.pick_early(cls, slow)))) == sorted(un), sorted(rg.pick_units(cls, slow, set())))
    os.environ["GATE_EARLY_UNITS"] = "0"
    check("E GATE_EARLY_UNITS=0: they run in the pool as before", rg.pick_units(cls, costs, set()) == {})
    del os.environ["GATE_EARLY_UNITS"]
    check("E ... in one-worker jobs, that fill a low cap", all(j["workers"] == 1 and j["label"].startswith("early_units_") for j in rg.plan_early_jobs(cls, un, costs, "early_units_")))

    rg.prior_costs = lambda: dict(costs)
    rg.pool_cap_fn = lambda slots: (lambda: 5)
    rounds, end, out = run_pool_of(rg, fe, ())
    flat = [[n for _, names in r for n in names] for r in rounds]
    check("E four rounds: static, layout, units and tabs, the pool",
          len(flat) == 4 and sorted(flat[0]) == sorted(st) and flat[1] == ["layout-noscroll-1.spec.ts"] and sorted(flat[2]) == sorted(un) and end is None, (flat, end))
    check("E the third round keeps under the memory cap of the pool (the shards have grown by then)", CAPS[2] is not None and CAPS[2]() == 5 and CAPS[3] is CAPS[2], CAPS)
    check("E nothing is lost and nothing runs twice (a pixel file has its own pixel run next to its other tests)",
          sorted(sum(flat, [])) == sorted(list(cls["rest"]) + cls["pixel"]), flat)
    check("E the pixel job starts first in the pool", rounds[-1][0][0].startswith("pixel"), rounds[-1])
    check("E the report says what the static round did", rg.EARLY["static"]["failures"] == 0 and rg.EARLY["static"]["specs"] == sorted(st) and rg.EARLY["specs"] == ["layout-noscroll-1.spec.ts"], rg.EARLY)
    check("E ... and the third round", rg.EARLY["units"]["failures"] == 0 and rg.EARLY["units"]["specs"] == sorted(un), rg.EARLY)

    # a spec the early stage would take but for its recorded time is named in every run, never dropped in silence
    left = [["unit-heavy.spec.ts", 500], ["unit-scan-slow.spec.ts", 400]]
    check("E the specs left to the pool by their recorded time are in the report's data", rg.EARLY.get("left_out") == left, rg.EARLY.get("left_out"))
    check("E ... in the log", "unit-heavy.spec.ts (500 s)" in out and "unit-scan-slow.spec.ts (400 s)" in out, out[-600:])
    md = "\n".join(rg.early_md(dict(rg.EARLY)))
    check("E ... and in the summary of the gate, with their number", "unit-heavy.spec.ts (500" in md and "unit-scan-slow.spec.ts (400" in md and ": 2 " in md, md)
    check("E ... none left out is said too", "left_out" in rg.EARLY and ": 0" in "\n".join(rg.early_md(dict(rg.EARLY, left_out=[]))))

    # a red one is written at once; the short rounds still run, so that one stop gives the whole list; the pool never starts
    seen = []
    keep = rg.write_early_report
    rg.write_early_report = lambda bad, *a, **k: (seen.append([i["id"] for i in bad]), keep(bad, *a, **k))
    rounds, end, _ = run_pool_of(rg, fe, ("unit-scan-b.spec.ts", "evidence-tabs-ui.spec.ts"))
    rep = rg.RES / "gate_pilot-E_eee5555.early.md"
    text = rep.read_text(encoding="utf-8") if rep.is_file() else ""
    check("E a red static spec: the gate ends after the early rounds, before the pool", len(rounds) == 3 and "early" in (end or "") and rg.EARLY["stopped"] is True, (len(rounds), end))
    check("E ... the early report is written at once, with the first red one alone", seen and len(seen[0]) == 1 and "unit-scan-b.spec.ts:3" in seen[0][0], seen)
    check("E ... and names all of them at the end", "unit-scan-b.spec.ts:3" in text and "evidence-tabs-ui.spec.ts:3" in text, text[-400:])
    rounds, end, _ = run_pool_of(rg, fe, ("layout-noscroll-1.spec.ts",))
    check("E a red layout spec still stops the gate before the pool", len(rounds) == 3 and "early layout stage failed" in (end or ""), (len(rounds), end))
    rg.EARLY_STOP_FILES = 1
    rounds, end, _ = run_pool_of(rg, fe, ("unit-scan-a.spec.ts", "unit-scan-b.spec.ts"))
    check("E many red files in one round (the build itself is broken): no further round", len(rounds) == 1 and "early" in (end or ""), (len(rounds), end))
    rg.EARLY_STOP_FILES = 8
    rg.EARLY_FAILFAST = "continue"
    rounds, end, _ = run_pool_of(rg, fe, ("unit-scan-b.spec.ts",))
    check("E GATE_EARLY_FAILFAST=continue: reported, and the pool runs", len(rounds) == 4 and end is None, (len(rounds), end))
    rg.EARLY_STOP_FILES = 1
    rounds, end, _ = run_pool_of(rg, fe, ("unit-scan-a.spec.ts", "unit-scan-b.spec.ts"))
    check("E ... also with many red files: no round is left out of a gate that goes on", len(rounds) == 4 and end is None, (len(rounds), end))
    rg.EARLY_STOP_FILES = 8
    rg.EARLY_FAILFAST = "stop"
    check("E a finding of the spec wait lint is one of the early reasons", [i["id"] for i in rg.early_bad([{"category": "lint", "id": "a.spec.ts:228", "status": "FAIL"},
          {"category": "backend", "id": "b", "status": "FAIL"}, {"category": "preview", "id": "c", "status": "PASS"}], 3)] == ["a.spec.ts:228"])

    rounds, end, out = run_pool_of(rg, fe, ("pixel-a.spec.ts",))
    note = rg.RES / "gate_pilot-E_eee5555.early_pixel.md"
    check("E a picture that differs is reported when its file ends, before the retry; the gate goes on",
          end is None and len(rounds) == 4 and "pixel-a.spec.ts" in out and note.is_file() and "pixel-a.spec.ts:3" in note.read_text(encoding="utf-8"), out[-300:])
    check("E ... and the note is never read as a gate report", any(x in note.name for x in rg.BASELINE_REF_SKIP))
    off = engine("eoff", GATE_PIXEL_FIRST="0")
    check("E GATE_PIXEL_FIRST=0: the old start order", [bool(j.get("first")) for j in off.pixel_jobs(["pixel-a.spec.ts"], 1500)] == [False]
          and [bool(j.get("first")) for j in rg.pixel_jobs(["pixel-a.spec.ts"], 1500)] == [True])

    real = HERE.parent.parent / "frontend"
    if (real / "tests").is_dir():
        at = rg.classify(real, "L")
        got = rg.pick_static(at, {n: 2.0 for n in at["rest"]})
        want = {"unit-i18n-en-ratchet-2490.spec.ts", "unit-no-native-dialogs.spec.ts"}
        check("E this tree: the two static specs that were red in the 2.77 gate run first", want <= set(got), sorted(got)[:60])
        want = {"unit-i18n-en-ratchet-2490.spec.ts", "unit-empty-state-icons.spec.ts", "unit-i18n-cal-elec-completeness.spec.ts", "unit-a11y-r4-leftovers-2380.spec.ts"}
        check("E this tree: the four static specs that were red in the 2.78 gate run first", want <= set(got), sorted(want - set(got)))
        third = rg.pick_units(at, {n: 2.0 for n in at["rest"]}, set(got))
        want = {"unit-fix-fe3-2571-ui.spec.ts", "evidence-tabs-ui.spec.ts", "evidence-tabs-styles.spec.ts", "unit-devices-tiles.spec.ts", "unit-plan-3d-determinism.spec.ts"}
        named = {n for n in at["rest"] if n.startswith(("evidence-tabs-", "evidence-infra-tabs", "evidence-tabset", "page-access-"))}
        check("E this tree: every tab spec is in it whatever it costs", len(named) >= 5 and named <= set(rg.pick_units(at, {n: 200.0 for n in at["rest"]}, set())), sorted(named))
        check("E this tree: the other red ones of the 2.78 gate, and the unit specs with a page that were red since 2.66, are in the third round", want <= set(third), sorted(want - set(third)))


# ------------------------------------------------------------------------------------------------------------ Part W: wiring
def part_w():
    src = (HERE / "release_gate.py").read_text(encoding="utf-8")
    sel = (HERE / "gate2_select.py").read_text(encoding="utf-8")
    es = load("es_shorter", HERE / "engine_sync.py")
    main_part = src[src.index("procs, nbackend, extra[\"backend_shards\"] = backend_start_v2("):]
    check("W main(): the joint reservation is set from the shards of the run, the live guard's SHARD_MB stays each shard's own",
          "SHARD_JOINT.update(joint_of(bsh))" in main_part and 'SHARD_MB[x["shard"]], SHARD_WALL[x["shard"]] = mb,' in main_part and "pool_mb=" in main_part)
    check("W both planners plan with it (release_gate --plan, gate2_select.estimate)", "joint = joint_plan(" in src and "smb, joint=joint)" in src
          and "joint = rg.joint_plan(" in sel and "smb, joint=joint)" in sel)
    check("W install map: the self-test goes to ~/gate2 next to the others",
          es.INSTALL_MAP.get("selftest_gate_shorter_2780.py") == ["gate2/selftest_gate_shorter_2780.py"])
    check("W install map: the early list goes to ~ (release_gate2.sh and the entry check copy it next to their engine); it was a hand copy",
          es.INSTALL_MAP.get("gate_early_layout.json") == ["gate_early_layout.json"]
          and all("gate_early_layout.json; do" in (HERE / f).read_text(encoding="utf-8") for f in ("release_gate2.sh", "branch_check.sh")))
    lw = load("lw_shorter", HERE / "lint_spec_waits.py")
    code = "test('t', async ({ page }) => {\n  await page.click('#a');\n  %s\n  const b = await page.locator('#b').boundingBox();\n});\n"
    check("W the spec wait lint: quiet() and resized() are waits as settle() is; no wait at all is still a finding",
          [len(lw.lint_text(code % w)) for w in ("await quiet(page, { cap: 400 });", "await resized(page, 390);", "await settle(page);", "const x = 1;")] == [0, 0, 0, 1])
    readme = (HERE / "README_GATE_FAST.md")
    if readme.is_file():
        txt = readme.read_text(encoding="utf-8")
        check("W README: the switches and the three numbers", all(x in txt for x in ("GATE_MEM_JOINT", "GATE_MEM_JOINT_MARGIN", "GATE_MEM_JOINT_HARD_MB", "GATE_MEM_JOINT_MIN_RUNS", "GATE_EARLY_STATIC", "GATE_PIXEL_FIRST")))
    note = HERE.parent.parent / "docs" / "changes" / "GATE-SHORTER-2780.md"
    if (HERE.parent.parent / "docs").is_dir():
        check("W the change note is in the tree", note.is_file())


def main():
    try:
        rg = part_j()
        part_c(rg)
        part_g(engine("g"), engine("goff", GATE_MEM_JOINT="0"))
    except (AttributeError, TypeError, KeyError) as e:   # the base engine has none of it: say so, end red
        check(f"the engine has the joint reservation ({type(e).__name__}: {e})", False)
    try:
        part_e()
    except (AttributeError, TypeError, KeyError, IndexError) as e:   # an engine without the static round: say so, end red
        check(f"the engine runs the static specs first ({type(e).__name__}: {e})", False)
    part_w()
    print(f"\n{len(BAD)} broken" if BAD else "\nSELFTEST PASSED")
    return 1 if BAD else 0


if __name__ == "__main__":
    sys.exit(main())
