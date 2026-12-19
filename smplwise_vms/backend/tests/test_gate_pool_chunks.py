"""GATE-POOL-CHUNKS: the release gate's v2 pool plans the wide Playwright jobs in chunks of 1-2 workers (scripts/gate/release_gate.py,
plan_pw_jobs / chunk_group). Only the process boundaries move: the union of all chunks is exactly the original set of (spec, project)
pairs - no duplicate, no omission - and GATE_PW_CHUNK_WORKERS=0 restores the old plan."""
from __future__ import annotations

import importlib.util
import re
from collections import Counter
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
P3 = ["desktop", "tablet", "mobile"]


@pytest.fixture()
def g(monkeypatch, tmp_path):
    """A fresh copy of the engine per test (module globals are state), v2 schedule, an empty results directory."""
    for k in ("GATE_SCHEDULE", "GATE_PW_CHUNK_WORKERS", "GATE_PW_MAX_CHUNKS", "GATE_HEAVY_SPLIT_SECS", "GATE_HEAVY_SPLIT_FRAC",
              "GATE_HEAVY_MAX_JOBS", "GATE_CHUNK_TARGET_SECS", "GATE_W1_MAX_CHUNKS", "GATE_PW_MAX_WORKERS", "GATE_COSTS_DIR", "GATE_LANE"):
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("GATE_RESULTS_DIR", str(tmp_path / "results"))
    monkeypatch.setenv("GATE_HOME", str(tmp_path / "home"))
    (tmp_path / "results").mkdir()
    spec = importlib.util.spec_from_file_location("release_gate_pool_chunks", GATE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.SCHEDULE = "v2"
    return mod


def pairs_of(table):
    return Counter((n, p) for n, v in table.items() for p in v["projects"])


def pairs_run(jobs):
    return Counter((n, p) for j in jobs for n in j["names"] for p in j["projects"])


def wide_group(n=600, heavy=None):
    """A parallel desktop-tablet-mobile group of n files (~20 s each) plus heavy files {name: {project: seconds}}."""
    table = {f"evidence-{i:04d}.spec.ts": {"projects": list(P3), "workers1": False, "one": False} for i in range(n)}
    costs = {f"evidence-{i:04d}.spec.ts": 15.0 + (i % 5) * 3 for i in range(n)}
    pcosts = {f: {p: c / 3 for p in P3} for f, c in costs.items()}
    for f, pp in (heavy or {}).items():
        table[f] = {"projects": list(P3), "workers1": False, "one": False}
        costs[f], pcosts[f] = sum(pp.values()), dict(pp)
    return table, costs, pcosts


def test_chunk_mode_is_the_v2_default_and_off_on_v1(g):
    table, costs, pcosts = wide_group()
    g._COSTS, g._PCOSTS = costs, pcosts
    v2 = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)              # the v2 schedule's defaults: chunks of 2 workers
    assert len(v2) > 1 and max(j["workers"] for j in v2) == 2
    g.SCHEDULE = "v1"
    v1 = g.plan_pw_jobs("preview", table, costs, 1500, 3, 3, 3)              # v1: one job of the whole group, as before
    assert [(j["label"], j["workers"]) for j in v1] == [("preview_desktop-tablet-mobile", 3)]


def test_the_union_of_the_chunks_is_the_group_exactly_once(g):
    table, costs, pcosts = wide_group(heavy={"evidence-wall-retry.spec.ts": {"desktop": 456.0, "tablet": 490.0, "mobile": 407.0},
                                              "layout-skin.spec.ts": {"desktop": 429.0, "tablet": 3.0, "mobile": 120.0}})
    table["untimed.spec.ts"] = {"projects": list(P3), "workers1": False, "one": False}
    g._COSTS, g._PCOSTS = costs, pcosts
    jobs = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    run = pairs_run(jobs)
    assert run == pairs_of(table)                       # no omission and nothing extra
    assert set(run.values()) == {1}                     # no duplicate
    assert max(j["workers"] for j in jobs) == 2         # the old plan: one 6-worker job
    assert len({j["label"] for j in jobs}) == len(jobs)


def test_heavy_units_run_alone_and_first(g):
    table, costs, pcosts = wide_group(heavy={"evidence-wall-retry.spec.ts": {"desktop": 456.0, "tablet": 490.0, "mobile": 407.0}})
    g._COSTS, g._PCOSTS = costs, pcosts
    jobs = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    heavy = [j for j in jobs if j.get("heavy")]
    assert sorted(p for j in heavy for p in j["projects"]) == sorted(P3)       # 375 s+ units: one job per project
    assert all(j["workers"] == 1 and j["names"] == ["evidence-wall-retry.spec.ts"] and j.get("first") for j in heavy)
    order = g._order(jobs)
    assert {j["label"] for j in order[:len(heavy)]} == {j["label"] for j in heavy}


def test_workers1_files_are_never_split_by_project(g):
    table = {f"w{i:03d}.spec.ts": {"projects": ["desktop", "mobile"], "workers1": True, "one": False} for i in range(80)}
    costs = {f"w{i:03d}.spec.ts": 60.0 for i in range(80)} | {"w000.spec.ts": 779.0, "w001.spec.ts": 526.0}
    g._COSTS, g._PCOSTS = costs, {}
    jobs = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    assert pairs_run(jobs) == pairs_of(table)
    assert all(j["workers"] == 1 and j["projects"] == ["desktop", "mobile"] for j in jobs)
    assert [j["names"] for j in jobs if j.get("first")] == [["w000.spec.ts"], ["w001.spec.ts"]]


def test_knob_zero_restores_the_old_wide_job(g, monkeypatch):
    table, costs, pcosts = wide_group()
    g._COSTS, g._PCOSTS = costs, pcosts
    monkeypatch.setenv("GATE_PW_CHUNK_WORKERS", "0")
    jobs = g.plan_pw_jobs("preview", table, costs, 1500, 8, 6, 3)
    assert [(j["label"], j["workers"]) for j in jobs] == [("preview_desktop-tablet-mobile", 6)]
    assert not any(j.get("first") for j in jobs)


def test_this_tree_runs_every_spec_project_pair_once_in_narrow_jobs(g):
    g.TABLET_FULL = False
    cls = g.classify(ROOT / "frontend", "L")
    jobs = g.v2_jobs(cls, g.prior_costs(), "L", False)
    for cat, table in (("preview", cls["rest"]), ("dev", cls["dev"])):
        run = pairs_run([j for j in jobs if j["cat"] == cat])
        assert run == pairs_of(table), cat
        assert set(run.values()) <= {1}, cat
    assert max(j["workers"] for j in jobs if j["kind"] == "pw") <= 2
    early = g.plan_early_jobs(cls, g.pick_early(cls, g.prior_costs()), g.prior_costs())
    assert not any(re.search(r"_p\d+$", j["label"]) for j in early)    # the early layout stage is not chunked
