"""GATE-ENGINE-2580: the release-gate engine fixes, run by the backend suite (so every gate runs them).

CD5-01  a targeted --after run whose report did not complete its own run (stopped at once, budget exhausted, terminated, partial,
        a missing requirement, a crashed process naming no files) anchors nothing, even with a green full run in range; when the
        anchor is another report the selection base is the anchor's sha.
heavy   the memory-heavy backend files each run in a pytest process of their own (the 2.57 shard 5 OOM).
CD5-07  the default install set is every strict row; gate_release.sh and engine_sync.py are strict; branch_check.sh is compared.
The cases themselves live in scripts/gate/selftest_gate_engine_2580.py (fake data only: temp directories, a temp git repository).
"""
from __future__ import annotations

import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
if str(GATE) not in sys.path:
    sys.path.insert(0, str(GATE))

import gate_entry as ge  # noqa: E402


def test_the_gate_engine_2580_selftest_passes():
    r = subprocess.run([sys.executable, str(GATE / "selftest_gate_engine_2580.py")], capture_output=True, text=True, timeout=300)
    broken = [ln for ln in r.stdout.splitlines() if ln.startswith("BROKEN")]
    assert r.returncode == 0 and r.stdout.rstrip().endswith("SELFTEST PASSED") and not broken, (broken, r.stdout[-2000:], r.stderr[-1000:])


def test_an_early_stopped_after_report_anchors_nothing(tmp_path, monkeypatch):
    monkeypatch.setattr(ge, "git_relation", lambda repo, a, b: {"ancestor": True, "commits": 2, "product_files": 1})
    now = dt.datetime(2026, 11, 29, 12, 0, tzinfo=dt.timezone.utc)
    green = {"branch": "release/2580-train", "sha": "aaa1111", "tier": "L", "verdict": "pass", "finished": "2026-11-29T02:00:00+0000",
             "counts": {"backend": {"pass": 45000}}, "items": []}
    early = {**green, "sha": "bbb2222", "verdict": "fail", "finished": "2026-11-29T09:00:00+0000", "counts": {"backend": {"pass": 0}},
             "items": [{"category": "preview", "id": "x.spec.ts:3 [desktop] t", "status": "FAIL"},
                       {"category": "gate", "id": "early layout stage failed (fail-fast): the gate stopped at once", "status": "FAIL"}]}
    res = tmp_path / "results"
    res.mkdir()
    (res / "gate_release-2580-train_aaa1111.json").write_text(json.dumps(green), encoding="utf-8")
    (res / "gate_release-2580-train_bbb2222.json").write_text(json.dumps(early), encoding="utf-8")
    r = ge.anchor_check(res, tmp_path, "head", "release/2580-train", res / "gate_release-2580-train_bbb2222.json", now,
                        quarantine=tmp_path / "noq.json")
    assert not r["ok"] and "did not complete its own run" in r["why"], r          # before: anchored on aaa1111, the gate could pass
    done = {**early, "counts": {"backend": {"pass": 45000}}, "items": early["items"][:1]}
    (res / "gate_release-2580-train_bbb2222.json").write_text(json.dumps(done), encoding="utf-8")
    r = ge.anchor_check(res, tmp_path, "head", "release/2580-train", res / "gate_release-2580-train_bbb2222.json", now,
                        quarantine=tmp_path / "noq.json")
    assert r["ok"] and r["anchor"]["sha"] == "bbb2222" and r["select_base"] == "bbb2222", r
