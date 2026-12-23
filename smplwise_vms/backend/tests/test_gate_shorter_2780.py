"""GATE-SHORTER-2780: the slot cap keeps what the recycled backend shards hold together, and the live memory guard still stops jobs. The
cases live in scripts/gate/selftest_gate_shorter_2780.py (fake data only: temp directories, fake processes); every gate runs them here."""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

GATE = Path(__file__).resolve().parents[3] / "scripts" / "gate"


def test_the_gate_shorter_2780_selftest_passes():
    r = subprocess.run([sys.executable, str(GATE / "selftest_gate_shorter_2780.py")], capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=300, env={**os.environ, "PYTHONUTF8": "1"})
    assert r.returncode == 0 and "SELFTEST PASSED" in r.stdout, r.stdout[-4000:] + r.stderr[-2000:]
    assert "OK      G the guard stops a job" in r.stdout
