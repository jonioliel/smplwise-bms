"""GATE-ANCHOR-CHAIN-2760: run by the backend suite, so every gate runs it. The cases live in
scripts/gate/selftest_gate_anchor_chain_2760.py (fake data only: temp directories, a temp git repository).

A red full run whose failures were re-run and passed by a chain of targeted runs anchors the next targeted run; every doubt keeps the
FULL tier. gate_status.json says at once that a targeted run became a full one, with the expected minutes. The planner makes no
Playwright job for a (file, project) pair that holds no test by `playwright --list`.
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

GATE = Path(__file__).resolve().parents[3] / "scripts" / "gate"


def test_the_gate_anchor_chain_2760_selftest_passes():
    r = subprocess.run([sys.executable, str(GATE / "selftest_gate_anchor_chain_2760.py")], capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=300, env={**os.environ, "PYTHONUTF8": "1"})
    broken = [ln for ln in r.stdout.splitlines() if ln.startswith("BROKEN")]
    assert r.returncode == 0 and r.stdout.rstrip().endswith("SELFTEST PASSED") and not broken, (broken, r.stdout[-2000:], r.stderr[-1000:])
