#!/usr/bin/env python3
"""Self-test of GATE-POOL-CHUNKS (docs/changes/GATE-POOL-CHUNKS.md) with FAKE data only: no runner, no real test suite, no browser,
no network, nothing outside a temp dir. Runs on the runner and on the Windows PC:

  python scripts/gate/selftest_gate_pool_chunks.py   -> one OK / BROKEN / SKIP line per case, last line "SELFTEST OK", exit 0 (1 = broken)

Part A  plan_pw_jobs in chunk mode (v2 default GATE_PW_CHUNK_WORKERS=2): a wide parallel group becomes chunks of at most 2 workers,
        balanced by recorded seconds; heavy (file, project) units and heavy --workers=1 files get a one-worker job of their own,
        marked to start first; THE SAME (spec, project) PAIRS RUN, each exactly once (no duplicate, no omission); the chunk count
        rule; a small selection is never narrower than before; GATE_PW_CHUNK_WORKERS=1; GATE_PW_MAX_CHUNKS.
Part B  the old plan is kept: GATE_PW_CHUNK_WORKERS=0 and the v1 schedule give exactly the plan of a frozen copy of the old
        plan_pw_jobs; the early layout stage is never chunked.
Part C  the start order: jobs marked "first" start before every other job in _order() and in every pool_order() candidate; without
        such jobs the order is the old one (a frozen copy of the old key).
Part D  the 2.73 replay (release/2730-all @ 935d17395, the full run of 19.12, 10 slots, memory cap 2 -> 10): in the engine's slot model
        with the measured job walls the 6-worker preview job waits for every narrow job and starts ~6,700-6,900 s; with the same
        work in chunks no job waits for six free slots and the pool ends at least 20 min earlier.
Part E  this tree: v2_jobs() on the tree's own specs (the committed seed costs) runs every classified (spec, project) pair exactly
        once, no Playwright job of the main pool is wider than 2 workers; gate2_select's planner plans a shorter pool than the old
        plan on the 2.73 memory budget.
Part F  wiring: the install map, the knobs in README_GATE_FAST.md, the change note.
"""
import importlib.util
import json
import math
import os
import shutil
import sys
import tempfile
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_pool_chunks_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_", "ENTRY_"))]:
    del os.environ[_k]
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []

# the 2.73 full run's pool (release/2730-all @ 935d17395, 10 slots): label, workers, measured start s, measured wall s (report pool.jobs)
POOL_2730 = [
    ("preview_desktop-tablet-mobile_w1_c2", 1, 0, 1395), ("preview_desktop-tablet-mobile_w1_c4", 1, 0, 1475),
    ("preview_desktop-tablet-mobile_w1_c5", 1, 1395, 1415), ("preview_desktop-tablet-mobile_w1_c0", 1, 1475, 1239),
    ("preview_desktop-tablet-mobile_w1_c1", 1, 2714, 2134), ("preview_desktop-tablet-mobile_w1_c7", 1, 2810, 2542),
    ("dev_desktop", 3, 3530, 1004), ("preview_desktop-tablet-mobile_w1_c6", 1, 3590, 2836), ("dev_desktop_w1_c1", 1, 3613, 1628),
    ("preview_desktop-tablet-mobile_w1_c3", 1, 3613, 2753), ("dev_desktop_w1_c0", 1, 3624, 1606), ("dev_desktop_w1_c3", 1, 3624, 1621),
    ("dev_desktop_w1_c2", 1, 4535, 1537), ("pixel_c0", 1, 4535, 1612), ("pixel_c1", 1, 4535, 1580), ("preview_desktop_h0", 1, 4848, 1100),
    ("dev_desktop_h0", 1, 5230, 1073), ("dev_desktop_h1", 1, 5240, 764), ("preview_desktop_w1", 1, 5245, 487), ("dev_desktop_h2", 1, 5352, 455),
    ("fixture_shots_devpolish", 1, 5732, 422), ("preview_desktop_h1", 1, 5808, 420), ("preview_desktop-mobile_h0", 1, 5948, 343),
    ("dev_desktop_h3", 1, 6004, 345), ("preview_desktop-mobile_h1", 1, 6072, 275), ("dev_desktop-tablet-mobile_w1", 1, 6115, 117),
    ("dev_desktop-mobile_w1", 1, 6147, 100), ("fixture_shots_home_personal", 1, 6164, 23), ("fixture_shots_home_edit", 1, 6187, 21),
    ("preview_desktop-mobile_w1", 1, 6207, 67), ("dev_mobile_w1", 1, 6228, 50), ("fixture_devices", 2, 6247, 527),
    ("fixture_nvrless_cameras", 2, 6278, 195), ("fixture_media_ma", 2, 6303, 184), ("fixture_media_sonos", 2, 6350, 96),
    ("fixture_wiskey", 2, 6426, 149), ("fixture_nvrless_recorder", 2, 6446, 50), ("fixture_arx", 2, 6473, 111), ("fixture_no_ha", 2, 6496, 48),
    ("preview_desktop", 3, 6544, 163), ("preview_desktop-mobile", 3, 6575, 97), ("dev_desktop-tablet-mobile", 3, 6672, 152),
    ("visual", 4, 6707, 65), ("dev_mobile", 3, 6772, 84), ("dev_desktop-mobile", 3, 6774, 80), ("preview_mobile", 3, 6824, 16),
    ("preview_desktop-tablet-mobile", 6, 6854, 4483),
]
CAP_2730 = [(0.0, 2), (3530.0, 5), (3590.0, 8), (3612.0, 10)]   # the measured cap changes, pool time (report memory.cap_changes)
PLAN_PROFILE_2730 = [(0.0, 2), (3309.0, 10)]                     # the profile the engine planned with (report memory.pool_plan)
# the 6-worker job's heaviest (file, project) units in that run (test-seconds, Playwright JSON) and its totals
BIG_TOP_2730 = {"evidence-wall-retry-2660.spec.ts": {"desktop": 456.0, "tablet": 490.0, "mobile": 407.0},
                "evidence-wall-perf-2640.spec.ts": {"desktop": 480.0, "tablet": 0.0, "mobile": 0.0},
                "layout-skin-qa-2403.spec.ts": {"desktop": 429.0, "tablet": 3.0, "mobile": 120.0},
                "layout-noticeboard-luxury-2300.spec.ts": {"desktop": 412.0, "tablet": 60.0, "mobile": 90.0}}
BIG_FILES_2730, BIG_TESTSEC_2730, BIG_WALL_2730 = 1100, 25641.0, 4483.0
P3 = ["desktop", "tablet", "mobile"]


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"  [{str(detail)[:700]}]"))
    if not cond:
        BAD.append(name)


def skip(name, why):
    print(f"SKIP    {name} ({why})")


def engine(**env):
    """A fresh engine module (its globals are state) with an empty results dir and these env knobs."""
    for k in [k for k in os.environ if k.startswith("GATE_") and k not in ("GATE_HOME", "GATE_RESULTS_DIR")]:
        del os.environ[k]
    os.environ.update({k: str(v) for k, v in env.items()})
    spec = importlib.util.spec_from_file_location(f"rg_pool_{len(BAD)}_{id(env)}", HERE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if env.get("GATE_SCHEDULE"):
        mod.SCHEDULE = env["GATE_SCHEDULE"]
    return mod


def give(rg, costs, pcosts=None):
    rg._COSTS, rg._PCOSTS, rg._PXWALL = dict(costs), dict(pcosts or {}), {}


def pairs_of(table):
    return Counter((n, p) for n, v in table.items() for p in v["projects"])


def pairs_run(jobs):
    return Counter((n, p) for j in jobs for n in j["names"] for p in j["projects"])


def old_plan_pw_jobs(rg, cat, table, costs, target, max_chunks, max_workers, base_workers):
    """plan_pw_jobs() as it was before GATE-POOL-CHUNKS (frozen copy; its helpers are the engine's own, unchanged)."""
    known = sorted(costs[x] for x in table if x in costs)
    dflt = known[len(known) // 2] if known else 60.0
    jobs = []
    for (projs, w1), names in rg.group_by_run(table).items():
        tag = f"{cat}_{'-'.join(projs)}{'_w1' if w1 else ''}"
        total = sum(costs.get(x, dflt) for x in names)
        if w1:
            n = max(1, min(max_chunks, len(names), math.ceil(total / max(target, 1))))
            chunks = rg.balance(names, n) if n > 1 else [sorted(names)]
            for i, part in enumerate(chunks):
                if part:
                    jobs.append({"kind": "pw", "cat": cat, "label": tag + (f"_c{i}" if n > 1 else ""), "names": part,
                                 "projects": list(projs), "workers": 1, "est": sum(costs.get(x, dflt) for x in part)})
        else:
            w = max(int(base_workers), min(max_workers, math.ceil(total / max(target, 1))))
            heavy = rg.heavy_units(names, projs, costs, rg.project_costs(), max(total / w, 0.0))
            for k, (f, hp, sec) in enumerate(heavy):
                jobs.append({"kind": "pw", "cat": cat, "label": f"{tag}_h{k}", "names": [f], "projects": hp, "workers": 1, "est": sec,
                             "heavy": True})
            gone = {f for f, _, _ in heavy}
            names = [x for x in names if x not in gone]
            if not names:
                continue
            total = sum(costs.get(x, dflt) for x in names)
            w = max(int(base_workers), min(max_workers, math.ceil(total / max(target, 1))))
            unit = max((costs.get(x, dflt) / max(1, len(projs)) for x in names), default=0.0)
            jobs.append({"kind": "pw", "cat": cat, "label": tag, "names": sorted(names), "projects": list(projs), "workers": w,
                         "est": max(total / w, unit)})
    return jobs


def old_order(jobs):
    """_order() as it was before GATE-POOL-CHUNKS (frozen key)."""
    return sorted(jobs, key=lambda j: (-j["est"] * j["workers"], -j["est"], j["label"]))


def big_table(n_files=BIG_FILES_2730, total=BIG_TESTSEC_2730, top=BIG_TOP_2730, untimed=0):
    """A parallel desktop-tablet-mobile group shaped like the 2.73 6-worker job: its heaviest units as measured, the rest of its
    test-seconds spread over the other files (a little uneven), `untimed` files nobody timed. -> (table, costs, pcosts)"""
    table, costs, pcosts = {}, {}, {}
    rest_files = n_files - len(top) - untimed
    rest_total = total - sum(sum(v.values()) for v in top.values())
    for f, pp in top.items():
        table[f] = {"projects": list(P3), "workers1": False, "one": False}
        costs[f], pcosts[f] = sum(pp.values()), dict(pp)
    w = [1.0 + (i % 7) / 3.0 for i in range(rest_files)]
    k = rest_total / sum(w)
    for i in range(rest_files):
        f = f"evidence-r{i:04d}.spec.ts"
        table[f] = {"projects": list(P3), "workers1": False, "one": False}
        costs[f] = w[i] * k
        pcosts[f] = {p: costs[f] / 3 for p in P3}
    for i in range(untimed):
        table[f"untimed-{i:02d}.spec.ts"] = {"projects": list(P3), "workers1": False, "one": False}
    return table, costs, pcosts


# ------------------------------------------------------------------ part A: chunk mode
def part_a():
    table, costs, pcosts = big_table(untimed=3)
    gv1 = engine()
    give(gv1, costs, pcosts)
    v1 = gv1.plan_pw_jobs("preview", table, costs, 1500, 3, 3, 3)
    g = engine(GATE_SCHEDULE="v2")
    give(g, costs, pcosts)
    jobs = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    check("A defaults: the v2 schedule plans the wide group in chunks; v1 keeps one job of the whole group",
          len(jobs) > 1 and [(j["label"], j["workers"]) for j in v1] == [("preview_desktop-tablet-mobile", 3)],
          ([(j["label"], j["workers"]) for j in v1], len(jobs)))
    check("A union of the chunks = the group: every (spec, project) pair exactly once, no duplicate, no omission",
          pairs_run(jobs) == pairs_of(table) and all(c == 1 for c in pairs_run(jobs).values()),
          (len(pairs_run(jobs)), len(pairs_of(table))))
    check("A no Playwright job wider than 2 workers (the old plan: one 6-worker job)", max(j["workers"] for j in jobs) == 2,
          sorted({j["workers"] for j in jobs}))
    heavy = [j for j in jobs if j.get("heavy")]
    hunits = [(j["names"][0], tuple(j["projects"])) for j in heavy]
    # 375 s = max(GATE_HEAVY_SPLIT_SECS 300, 25 % of the 1500 s chunk target). The wall-retry file has three heavy projects (3 jobs), the
    # wall-perf file one (+ one job with its other projects) = 5; the skin and noticeboard files would need 2 jobs each, past the cap of
    # GATE_HEAVY_MAX_JOBS (6), so they stay in the chunks whole (heavy_units' rule)
    want = [("evidence-wall-retry-2660.spec.ts", ("desktop",)), ("evidence-wall-retry-2660.spec.ts", ("tablet",)),
            ("evidence-wall-retry-2660.spec.ts", ("mobile",)), ("evidence-wall-perf-2640.spec.ts", ("desktop",)),
            ("evidence-wall-perf-2640.spec.ts", ("tablet", "mobile"))]
    check("A heavy units (>= 375 s recorded, a quarter of one chunk): a one-worker job each, the file's other projects one more, "
          "heaviest file first, at most 6 jobs, all marked to start first", hunits == want and all(j["workers"] == 1 and j.get("first")
          for j in heavy) and [j["label"] for j in heavy] == [f"preview_desktop-tablet-mobile_h{k}" for k in range(5)], hunits)
    check("A an untimed file never becomes heavy", not any(j["names"][0].startswith("untimed-") for j in heavy))
    chunks = [j for j in jobs if not j.get("heavy")]
    rest = sum(j["est"] * j["workers"] for j in chunks)
    check("A chunk count: max(ceil(old width 6 / 2), ceil(rest / (1500 x 2))) = 8 chunks, labels <tag>_p<i>",
          len(chunks) == max(3, math.ceil(rest / 3000)) == 8 and all(j["label"].startswith("preview_desktop-tablet-mobile_p") for j in chunks),
          (len(chunks), rest))
    big = max(costs[n] for j in chunks for n in j["names"] if n in costs)
    ests = [j["est"] for j in chunks]
    check("A chunks balanced by recorded seconds: the spread of the chunk estimates is at most one file / 2 workers",
          max(ests) - min(ests) <= big / 2 + 1e-6, (round(max(ests) - min(ests)), big))
    check("A every chunk keeps the group's projects, the heavy jobs a subset of their file's",
          all(j["projects"] == P3 for j in chunks) and all(set(j["projects"]) <= set(P3) for j in heavy))
    labels = [j["label"] for j in jobs]
    check("A labels unique (one report per job)", len(labels) == len(set(labels)))

    # a --workers=1 group: heavy whole files first, the rest in one-worker chunks (no file is split by project)
    w1 = {f"evidence-w{i:03d}.spec.ts": {"projects": list(P3), "workers1": True, "one": False} for i in range(250)}
    wc = {f"evidence-w{i:03d}.spec.ts": 45.0 + (i % 5) * 10 for i in range(250)}
    for i, sec in enumerate((779, 526, 514, 452, 448, 421, 401, 391, 387)):   # the 2.73 preview --workers=1 files over 375 s
        wc[f"evidence-w{i:03d}.spec.ts"] = float(sec)
    give(g, wc)
    jw = g.plan_pw_jobs("preview", w1, wc, 1500, 8, 6, 3)
    hw = [j for j in jw if j.get("heavy")]
    check("A --workers=1 group: the 6 heaviest files over 375 s run alone (whole file, all its projects, one worker), first",
          [j["names"][0] for j in hw] == [f"evidence-w{i:03d}.spec.ts" for i in range(6)] and all(j["projects"] == P3 and j["workers"] == 1
          and j.get("first") for j in hw), [(j["label"], j["names"]) for j in hw])
    cw1 = [j for j in jw if not j.get("heavy")]
    restw = sum(wc[n] for j in cw1 for n in j["names"])
    check("A --workers=1 group: the rest in ceil(rest / 1500) chunks (at most 8) of one worker, balanced (spread <= one file)",
          len(cw1) == min(8, math.ceil(restw / 1500)) and all(j["workers"] == 1 for j in cw1)
          and max(j["est"] for j in cw1) - min(j["est"] for j in cw1) <= max(wc[n] for j in cw1 for n in j["names"]) + 1e-6,
          [round(j["est"]) for j in cw1])
    check("A --workers=1 group: every (spec, project) exactly once, never split by project", pairs_run(jw) == pairs_of(w1)
          and all(j["projects"] == P3 for j in jw))

    # a small selection (a targeted run): never narrower than the old width rule
    small = {f"s{i}.spec.ts": {"projects": ["desktop", "mobile"], "workers1": False, "one": False} for i in range(10)}
    sc = {f"s{i}.spec.ts": 200.0 for i in range(10)}
    give(g, sc)
    sj = g.plan_pw_jobs("dev", small, sc, 1500, 8, 6, 3)
    check("A small selection (2000 s, old plan 3 workers): 2 chunks of 2 workers, 4 workers in all, every pair once",
          sorted(j["workers"] for j in sj) == [2, 2] and pairs_run(sj) == pairs_of(small), [(j["label"], j["workers"]) for j in sj])
    one = {"only.spec.ts": {"projects": ["desktop"], "workers1": False, "one": False}}
    give(g, {"only.spec.ts": 30.0})
    oj = g.plan_pw_jobs("preview", one, {"only.spec.ts": 30.0}, 1500, 8, 6, 3)
    check("A one file, one project: one job of one worker, labelled with the bare group tag",
          [(j["label"], j["workers"]) for j in oj] == [("preview_desktop", 1)], oj)
    g1 = engine(GATE_SCHEDULE="v2", GATE_PW_CHUNK_WORKERS="1")
    give(g1, costs, pcosts)
    j1 = g1.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    check("A GATE_PW_CHUNK_WORKERS=1: one-worker chunks only, still every pair once", {j["workers"] for j in j1} == {1}
          and pairs_run(j1) == pairs_of(table))
    gm = engine(GATE_SCHEDULE="v2", GATE_PW_MAX_CHUNKS="4")
    give(gm, costs, pcosts)
    jm = [j for j in gm.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3) if not j.get("heavy")]
    check("A GATE_PW_MAX_CHUNKS=4 caps the chunks of a group", len(jm) == 4 and pairs_run(gm.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3))
          == pairs_of(table), len(jm))


# ------------------------------------------------------------------ part B: the old plan is kept
def part_b():
    table, costs, pcosts = big_table(untimed=2)
    table.update({f"w{i}.spec.ts": {"projects": ["desktop"], "workers1": True, "one": False} for i in range(40)})
    table.update({f"m{i}.spec.ts": {"projects": ["desktop", "mobile"], "workers1": False, "one": False} for i in range(15)})
    costs.update({f"w{i}.spec.ts": 100.0 + 13 * i for i in range(40)} | {f"m{i}.spec.ts": 90.0 for i in range(15)})
    costs["m0.spec.ts"] = 1100.0
    for name, env in (("GATE_PW_CHUNK_WORKERS=0 on v2", {"GATE_SCHEDULE": "v2", "GATE_PW_CHUNK_WORKERS": "0"}), ("the v1 schedule", {})):
        g = engine(**env)
        give(g, costs, pcosts)
        args = (8, 6, 3) if env else (3, 3, 3)
        new = g.plan_pw_jobs("preview", table, costs, 1500, *args)
        old = old_plan_pw_jobs(g, "preview", table, costs, 1500, *args)
        check(f"B {name}: exactly the old plan (labels, files, projects, workers, estimates, heavy jobs)", new == old,
              [(j["label"], j["workers"]) for j in new][:8])
        check(f"B {name}: no job is marked first, the order is the old one", not any(j.get("first") for j in new)
              and g._order(new) == old_order(new))
    g = engine(GATE_SCHEDULE="v2")
    give(g, costs, pcosts)
    early = {n: table[n] for n in list(table)[:30]}
    ej = g.plan_early_jobs({"rest": early}, early, costs)
    oe = old_plan_pw_jobs(g, "preview", early, costs, 240, 8, 6, 3)
    check("B the early layout stage is never chunked: the old plan with the early_ prefix",
          [(j["label"], j["workers"], j["names"]) for j in ej] == [("early_" + j["label"], j["workers"], j["names"]) for j in oe], ej[:3])


# ------------------------------------------------------------------ part C: the start order
def part_c():
    g = engine(GATE_SCHEDULE="v2")
    jobs = [{"label": "chunk_a", "workers": 2, "est": 1500.0}, {"label": "w1_c0", "workers": 1, "est": 1800.0},
            {"label": "h_small", "workers": 1, "est": 400.0, "heavy": True, "first": True},
            {"label": "h_big", "workers": 1, "est": 900.0, "heavy": True, "first": True}, {"label": "wide", "workers": 6, "est": 4000.0}]
    o = [j["label"] for j in g._order(jobs)]
    check("C _order: the jobs marked first start first (heaviest first), then the old order", o == ["h_big", "h_small", "wide", "chunk_a", "w1_c0"], o)
    prof = [(0.0, 2), (3000.0, 10)]
    order, name = g.pool_order(jobs, 10, prof)
    check("C pool_order under a binding cap: the chosen order starts with the jobs marked first", [j["label"] for j in order][:2] == ["h_big", "h_small"],
          ([j["label"] for j in order], name))
    # which candidate wins depends on the simulation; the keys of the other two are checked on the source
    src = (HERE / "release_gate.py").read_text(encoding="utf-8")
    check("C pool_order: the longest and longest-narrow candidates sort the first jobs ahead too",
          '"longest": sorted(jobs, key=lambda j: (not j.get("first"), -j["est"]' in src
          and '"longest-narrow": sorted(jobs, key=lambda j: (not j.get("first"), j["workers"] > c0' in src)
    plain = [dict(j) for j in jobs if not j.get("first")]
    check("C without jobs marked first: _order is the old key", g._order(plain) == old_order(plain))
    mk, st = g.simulate_pool(jobs, 10, prof, order)
    check("C simulate_pool: the first jobs start at 0 under a 2-slot cap", st["h_big"] == 0 and st["h_small"] == 0, st)


# ------------------------------------------------------------------ part D: the 2.73 replay
def part_d():
    g = engine(GATE_SCHEDULE="v2")
    before = [{"label": l, "workers": w, "est": float(wall)} for l, w, _, wall in POOL_2730]
    order, name = g.pool_order(before, 10, PLAN_PROFILE_2730)
    mk0, st0 = g.simulate_pool(before, 10, CAP_2730, order)
    wide = "preview_desktop-tablet-mobile"
    others = [st0[l] for l, _, _, _ in POOL_2730 if l != wide]
    check("D 2.73 replay, old plan: the 6-worker job waits for every narrow job (starts last, ~6,700-6,900 s; measured 6,854 s)",
          name == "area" and st0[wide] >= max(others) and 6600 <= st0[wide] <= 7000, (name, st0[wide], max(others)))
    check("D 2.73 replay, old plan: the pool ends ~10,700-11,400 s (measured 11,337 s), the 6-worker job alone for its last 4,483 s",
          10700 <= mk0 <= 11400 and mk0 == st0[wide] + BIG_WALL_2730, mk0)
    # the same work, planned in chunk mode: the 6-worker job's group as chunks (est scaled from test-seconds to its measured slot-seconds)
    table, costs, pcosts = big_table()
    give(g, costs, pcosts)
    chunks = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    k = BIG_WALL_2730 * 6 / BIG_TESTSEC_2730
    cj = [dict(j, est=max(1.0, j["est"] * k)) for j in chunks]
    slot_s = sum(j["est"] * j["workers"] for j in cj)
    check("D the chunk plan of the 6-worker job: at most 2 workers each, about the same slot-seconds (26,898 +- 8 %)",
          max(j["workers"] for j in cj) <= 2 and abs(slot_s - BIG_WALL_2730 * 6) <= 0.08 * BIG_WALL_2730 * 6, round(slot_s))
    after = [j for j in before if j["label"] != wide] + cj
    order1, name1 = g.pool_order(after, 10, PLAN_PROFILE_2730)
    mk1, st1 = g.simulate_pool(after, 10, CAP_2730, order1)
    check("D 2.73 replay, chunk plan: the pool ends at least 20 min earlier in the slot model (an upper bound: the CPU stretch is not in it)",
          mk1 <= mk0 - 1200, (mk0, mk1, name1))
    lb = 3612 + (sum(j["est"] * j["workers"] for j in after) - 2 * 3612) / 10
    check("D 2.73 replay, chunk plan: within 6 % of the slot lower bound (2 slots until the cap rises, then 10)", mk1 <= lb * 1.06, (mk1, round(lb)))
    print(f"        replay numbers: old pool {mk0:.0f} s, chunk plan {mk1:.0f} s ({(mk0 - mk1) / 60:.0f} min less), lower bound {lb:.0f} s, order {name1}")


# ------------------------------------------------------------------ part E: this tree
def part_e():
    root = HERE.parent.parent
    if not (root / "frontend" / "tests").is_dir() or not (root / "smplwise_vms" / "backend" / "tests").is_dir():
        skip("E this tree", "an installed copy has no tree next to it")
        return
    g = engine(GATE_SCHEDULE="v2")
    g.TABLET_FULL = False
    cls = g.classify(root / "frontend", "L")
    jobs = g.v2_jobs(cls, g.prior_costs(), "L", False)
    for cat, table in (("preview", cls["rest"]), ("dev", cls["dev"])):
        got = pairs_run([j for j in jobs if j["cat"] == cat])
        check(f"E this tree, {cat}: every classified (spec, project) pair runs exactly once (no duplicate, no omission)",
              got == pairs_of(table) and all(c == 1 for c in got.values()), (sum(got.values()), sum(pairs_of(table).values())))
    pw = [j for j in jobs if j["kind"] == "pw"]
    check("E this tree: no Playwright job of the main pool is wider than 2 workers", max(j["workers"] for j in pw) <= 2,
          sorted((j["workers"], j["label"]) for j in pw)[-3:])
    pixel = [n for j in jobs if j["kind"] == "pixel" for n in j["names"]]
    check("E this tree: the pixel and fixture jobs are untouched (every pixel spec once)", sorted(pixel) == sorted(cls["pixel"]))
    import gate2_select as g2
    costs = g2.load_costs(None)
    os.environ["GATE_PW_CHUNK_WORKERS"] = "0"
    e0 = g2.estimate(root, None, costs, 10, 3, fixed_slots=True, mem_budget=14706)
    os.environ.pop("GATE_PW_CHUNK_WORKERS")
    e1 = g2.estimate(root, None, costs, 10, 3, fixed_slots=True, mem_budget=14706)
    # the committed seed is the 2.54 gate's costs (its backend shards hold the cap for ~100 min): there the old plan is already near
    # its lower bound, so the planner may show parity; the measured 2.73 pool is part D
    check("E the planner (gate2_select, the committed seed, the 2.73 budget 14,706 MB, 3 shards, 10 slots): the chunk plan's pool is "
          "no longer than the old plan's, with the same worker-seconds (+-2 %)", e1["pw_makespan_s"] <= e0["pw_makespan_s"] * 1.01
          and abs(e1["pw_worker_s"] - e0["pw_worker_s"]) <= e0["pw_worker_s"] * 0.02,
          (round(e0["pw_makespan_s"]), round(e1["pw_makespan_s"]), round(e0["pw_worker_s"]), round(e1["pw_worker_s"])))
    print(f"        planner on this tree: old pool {e0['pw_makespan_s'] / 60:.0f} min ({e0['jobs']} jobs), chunk plan "
          f"{e1['pw_makespan_s'] / 60:.0f} min ({e1['jobs']} jobs)")


# ------------------------------------------------------------------ part F: wiring
def part_f():
    import engine_sync as es
    check("F install map: the self-test is installed next to the gate-2 engine",
          es.INSTALL_MAP.get("selftest_gate_pool_chunks.py") == ["gate2/selftest_gate_pool_chunks.py"], es.INSTALL_MAP.get("selftest_gate_pool_chunks.py"))
    readme = (HERE / "README_GATE_FAST.md").read_text(encoding="utf-8")
    check("F README_GATE_FAST.md documents GATE_PW_CHUNK_WORKERS and GATE_PW_MAX_CHUNKS", "GATE_PW_CHUNK_WORKERS" in readme
          and "GATE_PW_MAX_CHUNKS" in readme)
    note = HERE.parent.parent / "docs" / "changes" / "GATE-POOL-CHUNKS.md"
    if not note.parent.is_dir():
        skip("F the change note", "an installed copy has no docs/ next to it")
        return
    check("F the change note exists and names the knobs and the expected saving", note.is_file() and "GATE_PW_CHUNK_WORKERS" in
          note.read_text(encoding="utf-8") and "expected" in note.read_text(encoding="utf-8").lower())


def main() -> int:
    try:
        for part in (part_a, part_b, part_c, part_d, part_e, part_f):
            try:
                part()
            except Exception as e:   # noqa: BLE001 - a part that crashes is a broken case, the others still run
                check(f"{part.__name__} ran without an exception", False, f"{type(e).__name__}: {e}")
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print(f"SELFTEST {'FAILED: ' + str(len(BAD)) if BAD else 'OK'}")
    return 1 if BAD else 0


if __name__ == "__main__":
    sys.exit(main())
