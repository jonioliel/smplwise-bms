"""BACKEND-TEST-MEM: the opt-in memory probe (tests/support/mem_probe.py) measures without changing the run or leaking itself.

The probe is loaded only with `-p support.mem_probe` (docs/changes/BACKEND-TEST-MEM.md); here it is imported as a plain module, which
registers no hook. What is pinned:
  * the memory reading works on this platform (the same counters psutil reads; psutil is not a dependency);
  * a reading costs nothing that stays: the first version built a ctypes Structure class per reading and ctypes cached every
    POINTER() type of it - 35 objects and ~7.5 KB per reading, 4,298 types in a 442-test run, i.e. the probe measured its own leak;
  * pymalloc's accounting is parsed (arenas, used bytes) when CPython reports it;
  * importing the module patches nothing (FastAPI / TestClient constructors are wrapped only when the plugin is configured);
  * the summary reads a report and prints the per-module table and the slope.
"""
from __future__ import annotations

import gc
import json
import sys
import tracemalloc

import pytest

from support import mem_probe


def test_the_memory_reading_works_here():
    m = mem_probe.memory()
    assert m.get("rss", 0) > 10 * 1024 * 1024, m
    if sys.platform == "win32" or sys.platform.startswith("linux"):
        assert m.get("private", 0) > 0 and m.get("handles", 0) > 0, m


def test_a_reading_keeps_nothing_alive():
    mem_probe.memory()  # the one-time setup (structure, prototypes) is done before counting
    gc.collect()
    before = len(gc.get_objects())
    for _ in range(300):
        mem_probe.memory()
    gc.collect()
    grown = len(gc.get_objects()) - before
    assert grown < 30, f"{grown} objects stayed after 300 readings (the per-reading ctypes types came back?)"


def test_pymallocs_accounting_is_parsed():
    if tracemalloc.is_tracing():
        pytest.skip("while tracemalloc runs CPython reports no pymalloc statistics")
    stats = mem_probe.mallocstats()
    if not stats:
        pytest.skip("this interpreter reports no pymalloc statistics (PYTHONMALLOC=malloc or no sys._debugmallocstats)")
    assert stats["arenas_current"] > 0 and stats["used"] > 0, stats
    assert stats["arenas_highwater"] >= stats["arenas_current"], stats


def test_importing_the_module_patches_nothing():
    if mem_probe.OUT:
        pytest.skip("the probe is loaded for this run (SW_MEM_PROBE_OUT is set)")
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    assert not getattr(FastAPI.__init__, "_sw_mem_probe", False)
    assert not getattr(TestClient.__init__, "_sw_mem_probe", False)


def test_the_summary_reads_a_report(tmp_path):
    mb = 1024 * 1024
    rows = []
    for i in range(1, 11):
        mod = "tests/test_a.py" if i <= 5 else "tests/test_b.py"
        rows.append({"i": i, "id": f"{mod}::t{i}", "mod": mod, "t": float(i), "rss": (100 + i) * mb, "private": (200 + 2 * i) * mb,
                     "handles": 50, "apps": i % 3, "dbs": 0, "clients": 0, "threads": 1, "gen2_runs": 0})
    report = {"tests": 10, "wall_s": 10.0, "trace": False, "frozen": None, "rows": rows, "gc": [], "gc_module": [],
              "fixtures": {"client@function": {"n": 10, "rss": 5 * mb, "traced": 0, "secs": 1.0}}}
    path = tmp_path / "mem.json"
    path.write_text(json.dumps(report), encoding="utf-8")
    text = mem_probe.summary(str(path))
    assert "10 tests" in text
    assert "tests/test_a.py | 5" in text and "tests/test_b.py | 5" in text
    assert "slope 2048.0 KB/test" in text, text  # private grows 2 MB per test
    assert "client@function: n=10 rss +5.0 MB" in text
