"""GATE-BUILD-RESIDENT: the release gate builds the residents' page (`npm run build:resident` -> frontend/dist-resident) right after
the operator build and hands that folder to every Playwright run as SW_RESIDENT_BUNDLE (scripts/gate/release_gate.py).

Before 2.71 the engine built only `vite build`: the residents' specs (evidence-resident-*, unit-resident-2690) fell back to the
committed smplwise_vms/www-resident, which is older than its sources until the release rebuilds it - a false failure in tr2700r1
(evidence-resident-multi-unit-2700 against a bundle without the multi-unit header). Proven here: the command and folder, a stale
folder never survives, a failed / empty / timed-out build is a hard FAIL, a branch without the script is skipped, every Playwright
run gets this run's folder (and an inherited value is hidden when there is none), main() builds it before any Playwright run, and
every residents' spec reads the variable first. The process test uses a fake `npm` and runs where the gate runs (POSIX)."""
from __future__ import annotations

import importlib.util
import json
import os
import re
import shutil
import stat
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
posix = pytest.mark.skipif(os.name == "nt" or not shutil.which("bash"), reason="the gate engine runs on the Linux runner (process groups)")


def _load(name: str, monkeypatch, tmp_path):
    for k in ("GATE_LANE", "GATE_SCHEDULE", "GATE_RESIDENT_BUILD_SECS"):
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("GATE_RESULTS_DIR", str(tmp_path / "results"))
    monkeypatch.setenv("GATE_HOME", str(tmp_path / "home"))
    (tmp_path / "results").mkdir(exist_ok=True)
    spec = importlib.util.spec_from_file_location(name, GATE / f"{name.split('__')[0]}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


@pytest.fixture()
def g(monkeypatch, tmp_path):
    return _load("release_gate__resident", monkeypatch, tmp_path)


def _frontend(tmp_path: Path, script: str | None = "vite build -c vite.resident.config.ts") -> Path:
    fe = tmp_path / "frontend"
    fe.mkdir()
    scripts = {"build": "vite build"} | ({"build:resident": script} if script else {})
    (fe / "package.json").write_text(json.dumps({"name": "x", "scripts": scripts}), encoding="utf-8")
    return fe


class FakeRun:
    """Stands in for release_gate.run(): records the call; `writes` decides whether the fake build leaves an index.html."""

    def __init__(self, rc: int = 0, timed_out: bool = False, writes: bool = True) -> None:
        self.rc, self.timed_out, self.writes = rc, timed_out, writes
        self.calls: list[dict] = []

    def __call__(self, cmd, cwd, log, env=None, timeout=None, until=None):
        out = Path(cwd) / "dist-resident"
        self.calls.append({"cmd": list(cmd), "cwd": Path(cwd), "log": Path(log), "env": dict(env or {}), "timeout": timeout,
                           "stale_left": (out / "old-asset.js").exists()})
        if self.writes and list(cmd) == ["npm", "run", "build:resident"]:
            (out / "assets").mkdir(parents=True, exist_ok=True)
            (out / "index.html").write_text("<!doctype html>", encoding="utf-8")
        return self.rc, self.timed_out


def _stale(fe: Path) -> None:
    (fe / "dist-resident").mkdir()
    (fe / "dist-resident" / "index.html").write_text("an older build", encoding="utf-8")
    (fe / "dist-resident" / "old-asset.js").write_text("old", encoding="utf-8")


def test_a_passing_build_runs_the_npm_script_into_a_fresh_dist_resident(g, monkeypatch, tmp_path):
    fe, logd = _frontend(tmp_path), tmp_path / "logs"
    logd.mkdir()
    _stale(fe)
    fake = FakeRun()
    monkeypatch.setattr(g, "run", fake)
    out = g.build_resident(fe, logd)
    assert [c["cmd"] for c in fake.calls] == [["npm", "run", "build:resident"]]
    call = fake.calls[0]
    assert call["cwd"] == fe and call["log"] == logd / "build_resident.log" and call["timeout"] == g.RESIDENT_BUILD_SECS == 600
    assert call["stale_left"] is False, "the previous run's dist-resident is removed before the build"
    assert out == str((fe / "dist-resident").resolve()) == g.RESIDENT_BUNDLE["dir"]
    assert g.COUNTS[g.RESIDENT_BUILD_CAT]["pass"] == 1 and not g.ITEMS and g.compute_verdict([]) == "pass"


@pytest.mark.parametrize("rc,timed_out,writes,why", [(1, False, False, "rc=1"), (2, False, True, "rc=2"), (124, True, False, "timed out"),
                                                     (0, False, False, "no dist-resident/index.html")])
def test_a_failed_empty_or_timed_out_build_is_a_hard_fail_and_leaves_no_bundle(g, monkeypatch, tmp_path, rc, timed_out, writes, why):
    fe, logd = _frontend(tmp_path), tmp_path / "logs"
    logd.mkdir()
    _stale(fe)
    monkeypatch.setattr(g, "run", FakeRun(rc, timed_out, writes))
    g.RESIDENT_BUNDLE["dir"] = "/left/over/from/an/earlier/call"
    assert g.build_resident(fe, logd) is None and g.RESIDENT_BUNDLE["dir"] is None
    assert not (fe / "dist-resident" / "old-asset.js").exists(), "no older bundle is left for the specs' fallback"
    fails = [i for i in g.ITEMS if i["status"] == "FAIL"]
    assert len(fails) == 1 and fails[0]["category"] == "build_resident" and why in fails[0]["reason"], g.ITEMS
    assert g.COUNTS["build_resident"]["fail"] == 1 and g.compute_verdict([]) == "fail"


def test_a_branch_without_the_script_is_skipped_without_a_process(g, monkeypatch, tmp_path):
    fe, logd = _frontend(tmp_path, script=None), tmp_path / "logs"
    logd.mkdir()
    fake = FakeRun()
    monkeypatch.setattr(g, "run", fake)
    assert g.build_resident(fe, logd) is None and not fake.calls
    assert [i["status"] for i in g.ITEMS] == ["SKIPPED"] and g.compute_verdict([]) == "pass"
    assert g.resident_build_script(tmp_path / "no-such-frontend") is None


def test_every_playwright_run_gets_this_runs_bundle_and_never_an_inherited_one(g, monkeypatch, tmp_path):
    seen = FakeRun(writes=False)
    monkeypatch.setattr(g, "run", seen)
    monkeypatch.setattr(g, "collect_pw", lambda jp: [])
    monkeypatch.setenv("SW_RESIDENT_BUNDLE", "/a/folder/from/the/shell")
    logd = tmp_path / "logs"
    logd.mkdir()
    g.RESIDENT_BUNDLE["dir"] = None
    g.run_pw(tmp_path, ["a.spec.ts"], ["desktop"], "http://127.0.0.1:1/", logd, "nobuild")
    g.RESIDENT_BUNDLE["dir"] = "/work/frontend/dist-resident"
    g.run_pw(tmp_path, ["b.spec.ts"], ["desktop"], "http://127.0.0.1:1/", logd, "built", env={"FAKE": "1"})
    first, second = (c["env"] for c in seen.calls)
    assert first["SW_RESIDENT_BUNDLE"] == "", "not built: an empty value hides the shell's (the specs then skip it)"
    assert second["SW_RESIDENT_BUNDLE"] == "/work/frontend/dist-resident" and second["FAKE"] == "1"
    assert all(c["cmd"][:3] == ["npx", "playwright", "test"] for c in seen.calls)


def test_the_category_has_no_count_baseline_and_is_a_hard_deterministic_failure(g, monkeypatch, tmp_path):
    assert g.RESIDENT_BUILD_CAT == "build_resident" and g.RESIDENT_BUILD_CAT in g.OPTIONAL_CATS
    g.COUNTS["build_resident"] = {"pass": 1, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}
    g.COUNTS["tsc"] = {"pass": 1, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}
    assert not any("build_resident" in w for w in g.check_baselines({"tiers": {"L": {"tsc": 1}}}, "L"))
    base = json.loads((GATE / "gate_baselines.json").read_text(encoding="utf-8"))
    assert all("build_resident" not in t for t in base["tiers"].values())
    verdict = _load("gate2_verdict__resident", monkeypatch, tmp_path)
    summary = _load("gate_summary__resident", monkeypatch, tmp_path)
    row = {"category": "build_resident", "id": "npm run build:resident", "status": "FAIL", "reason": "rc=1 (see build_resident.log)"}
    assert verdict.classify({"items": [row]}, [])["hard"] == [row], "gate-2: a targeted re-run cannot prove a build"
    assert summary.classify_item(row, 5.0)[0] == "real"


def test_main_builds_the_residents_page_before_any_playwright_run():
    src = (GATE / "release_gate.py").read_text(encoding="utf-8")
    m = src[src.index("def main():"):src.index("def on_term(")]
    b = m.index('Phase("build", "vite build")')
    r = m.index("build_resident(fe, logd)")
    assert b < r < m.index("run_frontend_v2(") and r < m.index('Phase("playwright-preview"') and r < m.index('Phase("playwright-dev"')
    assert r < m.index("fixture_block(") and r < m.index("visual_block(")


def test_every_residents_spec_reads_the_variable_first():
    specs = sorted(p for p in (ROOT / "frontend" / "tests").glob("*.spec.ts")
                   if re.search(r"www-resident|dist-resident", p.read_text(encoding="utf-8")) and "resident" in p.name)
    assert len(specs) >= 7, specs
    for p in specs:
        txt = p.read_text(encoding="utf-8")
        lists = re.findall(r"\[(process\.env\.SW_RESIDENT_BUNDLE|path\.\w+\([^\]]*?(?:www|dist)-resident[^\]]*?)\s*,", txt)
        assert lists and all(x == "process.env.SW_RESIDENT_BUNDLE" for x in lists), f"{p.name}: the bundle list starts with SW_RESIDENT_BUNDLE"


FAKE_NPM = """#!/usr/bin/env bash
echo "npm $*" >> "$FAKE_NPM_ARGV"
[ "$1 $2" = "run build:resident" ] || exit 9
[ "${FAKE_NPM_MODE:-ok}" = fail ] && { echo "error during build: [vite]: Rollup failed to resolve import"; exit 1; }
mkdir -p dist-resident/assets && echo '<!doctype html>' > dist-resident/index.html
"""


@posix
@pytest.mark.parametrize("mode,verdict", [("ok", "pass"), ("fail", "fail")])
def test_real_process_with_a_fake_npm(g, monkeypatch, tmp_path, mode, verdict):
    b = tmp_path / "bin"
    b.mkdir()
    npm = b / "npm"
    npm.write_text(FAKE_NPM, encoding="utf-8")
    npm.chmod(npm.stat().st_mode | stat.S_IEXEC)
    monkeypatch.setenv("PATH", f"{b}{os.pathsep}{os.environ['PATH']}")
    monkeypatch.setenv("FAKE_NPM_ARGV", str(tmp_path / "argv.txt"))
    monkeypatch.setenv("FAKE_NPM_MODE", mode)
    fe, logd = _frontend(tmp_path), tmp_path / "logs"
    logd.mkdir()
    out = g.build_resident(fe, logd)
    assert (tmp_path / "argv.txt").read_text().strip() == "npm run build:resident"
    assert g.compute_verdict([]) == verdict and (out is not None) == (mode == "ok")
    if mode == "fail":
        assert "Rollup failed" in (logd / "build_resident.log").read_text()
