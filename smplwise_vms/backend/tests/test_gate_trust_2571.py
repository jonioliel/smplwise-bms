"""FIX-GATE3-2571 (third deep review of 2.57, CD3-01 .. CD3-10): the release-gate trust fixes.

CD3-01  --resume runs the product requirements check every time and the backend unit's checkpoint signature carries the test
        environment's fingerprint: a resume after a venv change (or after a requirements failure) runs the backend again.
CD3-02  an --after report with a `visual-run` failure (the visual step never ran) forces the visual step; a spec-lint failure is
        linted again against the release base (not the red report's sha).
CD3-03  a nightly with any hard (non-test) failure is broken, never "explained" by a quarantined test.
CD3-04  the drift check refuses for gate2_select.py / gate_entry.py / the shim / the wrapper / the verdict like for the engine
        (the behaviour itself: scripts/gate/selftest_engine_sync.py).
CD3-05  (test_gate_addon_build.py) the gate builds the image without BUILD_FROM and checks the default base's arm64 manifest.
CD3-06  the quarantine re-run that falls back to the full tier is recognised (gate2_select.py rerun) and gets the full limit.
CD3-07  a requirements failure stops the gate before any test.
CD3-08  a partial run (--no-dev / --frontend-only) is no tag nightly, no selection nightly and no anchor.
CD3-09  fixture_lane.sh exits 3 when it did not run.
CD3-10  --after a report of the head's own sha says up front that the full tier runs.
Fake data only: temp directories, temp git repositories, no runner, no Playwright, no real gate.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
if str(GATE) not in sys.path:
    sys.path.insert(0, str(GATE))

import engine_sync as es  # noqa: E402
import gate2_select as g2s  # noqa: E402
import gate_entry as ge  # noqa: E402

posix = pytest.mark.skipif(os.name == "nt" or not shutil.which("bash") or not shutil.which("flock"),
                           reason="the gate wrappers run on the Linux runner (bash, flock)")
engine_posix = pytest.mark.skipif(os.name == "nt", reason="the engine's process helpers (process groups, SIGKILL) run on the Linux runner")


@pytest.fixture()
def rg(monkeypatch, tmp_path):
    """A fresh copy of the engine (module globals are state), with an empty results directory."""
    for k in [k for k in os.environ if k.startswith("GATE_") or k.startswith("GATE2_")]:
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("GATE_RESULTS_DIR", str(tmp_path / "results"))
    monkeypatch.setenv("GATE_HOME", str(tmp_path / "home"))
    (tmp_path / "results").mkdir()
    spec = importlib.util.spec_from_file_location("release_gate_trust_2571", GATE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.PY = sys.executable
    return mod


def _write(p: Path, doc) -> Path:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(doc), encoding="utf-8")
    return p


def _wt(tmp_path: Path, reqs: str = "pytest>=7\n") -> Path:
    wt = tmp_path / "wt"
    (wt / "smplwise_vms" / "backend").mkdir(parents=True, exist_ok=True)
    (wt / "smplwise_vms" / "backend" / "requirements.txt").write_text(reqs, encoding="utf-8")
    return wt


RED = {"branch": "release/2570-train", "sha": "abc1234", "tier": "L", "verdict": "fail", "finished": "2026-11-29T10:00:00+0000",
       "counts": {"backend": {"pass": 900, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}}}


# ------------------------------------------------------------------------------------------------ CD3-01: --resume and the environment

@engine_posix
def test_the_backend_unit_signature_carries_the_test_environment(rg, tmp_path):
    wt, logd = _wt(tmp_path), tmp_path / "logs"
    logd.mkdir()
    rg.STATE["sha"] = "abc1234"
    rg.RESUME = True
    extra: dict = {}
    sig, resumed, failed = rg.backend_unit_plan(wt, logd, extra, None)
    fp = extra["product_requirements"]["environment_fingerprint"]
    assert fp and sig == f"backend|all|env={fp}" and not resumed and not failed
    assert rg.COUNTS["requirements"]["pass"] == 1                                   # the check ran
    # the same environment: the finished, clean unit is reused - and the check STILL ran (a second pass count)
    rg.CKPT["units"]["backend"] = {"sig": sig, "counts": {"backend": {"pass": 900, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}},
                                   "items": [], "clean": True}
    sig2, resumed, failed = rg.backend_unit_plan(wt, logd, {}, None)
    assert sig2 == sig and resumed and not failed and rg.COUNTS["requirements"]["pass"] == 2
    # another environment (the pinned install changed a version): never reused
    rg.CKPT["units"]["backend"]["sig"] = "backend|all|env=0123456789abcdef0123"
    extra = {}
    _, resumed, _ = rg.backend_unit_plan(wt, logd, extra, None)
    assert not resumed and "environment" in extra["backend_resume_refused"]
    # the checkpoint of the engine before the fix (no environment in the signature): never reused
    rg.CKPT["units"]["backend"]["sig"] = "backend|all"
    assert not rg.backend_unit_plan(wt, logd, {}, None)[1]


@engine_posix
def test_a_resume_after_a_requirements_failure_runs_the_check_and_stops(rg, tmp_path, monkeypatch):
    """The CD3-01 scenario end to end through main(): run 1 left a clean backend unit; the environment lacks a product requirement;
    --resume must not merge the backend unit, must report the requirement and must stop before any test (CD3-07)."""
    wt = _wt(tmp_path, "pytest>=7\nsmplwise-no-such-pkg-2571==1.0\n")
    rg.BR, rg.TAG, rg.TIER = "release/2570-train", "release-2570-train", "L"
    rg.RESUME, rg.LATE_LINT_ENABLED, rg.GB = True, False, None
    monkeypatch.setattr(rg, "setup_worktree", lambda: (wt, "abc1234"))
    monkeypatch.setattr(rg, "load_baseline", lambda wt=None: (None, ""))
    reached = []

    def modules(*a, **k):
        reached.append("modules")
        raise SystemExit("node modules reached")
    monkeypatch.setattr(rg, "need_modules", modules)
    rg.STATE["sha"] = "abc1234"
    full = subprocess.run(["git", "-C", str(wt), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip() or "abc1234"
    _write(rg.RES / "gate_release-2570-train_abc1234.checkpoint.json",
           {"sha": full, "tier": "L", "select_base": "", "units": {"backend": {
               "sig": "backend|all", "clean": True, "items": [],
               "counts": {"backend": {"pass": 900, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}}}}})
    assert rg.main() == 1
    doc = json.loads((rg.RES / "gate_release-2570-train_abc1234.json").read_text(encoding="utf-8"))
    fails = [(i["category"], i["id"]) for i in doc["items"] if i["status"] == "FAIL"]
    assert ("requirements", "smplwise-no-such-pkg-2571: not installed") in fails                 # before: the check was skipped
    assert not doc.get("backend_resumed") and doc["checkpoint"]["reused_units"] == []            # before: the unit was merged
    assert "backend" not in doc["counts"] and doc["verdict"] == "fail"
    assert not reached and any(c == "gate" and "stopped before any test" in i for c, i in fails)  # CD3-07: nothing else ran
    assert doc["requirements_stopped"] and "count-drop check was NOT applied" in doc["baseline_warnings"][0]


@engine_posix
def test_the_requirements_stop_can_be_switched_off(rg, tmp_path, monkeypatch):
    rg.REQ_STOP = False
    wt = _wt(tmp_path, "smplwise-no-such-pkg-2571==1.0\n")
    rg.BR, rg.TAG, rg.TIER, rg.LATE_LINT_ENABLED, rg.GB = "b", "b", "L", False, None
    monkeypatch.setattr(rg, "setup_worktree", lambda: (wt, "abc1234"))
    monkeypatch.setattr(rg, "load_baseline", lambda wt=None: (None, ""))
    monkeypatch.setattr(rg, "need_modules", lambda *a, **k: (_ for _ in ()).throw(SystemExit("node modules reached")))
    assert rg.main() == 1
    doc = json.loads((rg.RES / "gate_b_abc1234.json").read_text(encoding="utf-8"))
    assert any(i["id"] == "node modules reached" for i in doc["items"]) and not doc.get("requirements_stopped")


# ------------------------------------------------------------------------------------------------ CD3-02: hard failures of the anchor

def test_a_visual_run_failure_of_the_after_report_forces_the_visual_step(tmp_path):
    rep = _write(tmp_path / "red.json", {**RED, "items": [
        {"category": "visual-run", "id": "visual matrix", "status": "FAIL", "reason": "job crashed: RuntimeError"},
        {"category": "backend", "id": "tests/test_x.py::test_one", "status": "FAIL", "reason": "assert"},
    ]})
    after = g2s.failed_files(rep)
    assert after["visual_run"] and after["backend"] == {"test_x.py"}
    assert g2s.visual_decision(["smplwise_vms/backend/tests/test_x.py"], False, after).startswith("run: the visual step of the --after")
    assert g2s.visual_decision([], False, g2s.failed_files(_write(tmp_path / "r2.json", {**RED, "items": []}))).startswith("skip")
    ok, _ = ge.full_run_completed({**json.loads(rep.read_text()), "counts": RED["counts"]}, is_after=True)
    assert ok                                       # still an anchor - the targeted run now re-runs the step it lacked


def test_a_spec_lint_failure_is_linted_again_against_the_release_base(rg, tmp_path, monkeypatch):
    rep = _write(tmp_path / "red.json", {**RED, "items": [
        {"category": "lint", "id": "new-thing.spec.ts:42", "status": "FAIL", "reason": "geometry read 1 line(s) after a click"}]})
    after = g2s.failed_files(rep)
    assert after["lint"] == ["new-thing.spec.ts:42"] and after["frontend"] == {"new-thing.spec.ts"}
    rg.SELECT_BASE, rg.VISUAL_BASE = "abc1234", "origin/main"
    monkeypatch.setenv("GATE2_AFTER_REPORT", str(rep))
    assert rg.spec_lint_base() == "origin/main"     # before: the red report's sha - the failing spec was no longer "new"
    monkeypatch.delenv("GATE2_AFTER_REPORT")
    assert rg.spec_lint_base() == "abc1234"
    seen = []

    class L:
        @staticmethod
        def new_specs(wt, base):
            seen.append(base)
            return []
    monkeypatch.setitem(sys.modules, "lint_spec_waits", L)
    monkeypatch.setenv("GATE2_AFTER_REPORT", str(rep))
    rg.spec_lint_phase(tmp_path, tmp_path)
    assert seen == ["origin/main"]


# ------------------------------------------------------------------------------------------------ CD3-03: the nightly judge

NOW = dt.datetime(2026, 11, 29, 12, 0, tzinfo=dt.timezone.utc)
QUAR = [{"match": "flaky.spec.ts", "category": "*", "ticket": "T-1", "owner": "lead", "reason": "r"}]


@pytest.mark.parametrize("cat", ["requirements", "baseline", "visual-run", "tsc", "release_check", "addon_build", "fe_static", "lint"])
def test_a_nightly_with_a_hard_failure_is_never_explained_by_a_quarantined_test(cat):
    doc = {**RED, "branch": "main", "items": [{"category": "preview", "id": "flaky.spec.ts:3 [desktop] t", "status": "FAIL"},
                                             {"category": cat, "id": f"{cat} item", "status": "FAIL", "reason": "x"}]}
    j = ge.judge_nightly(doc, NOW - dt.timedelta(hours=2), NOW, QUAR)
    assert j["state"] == "broken" and not j["ok"] and cat in j["why"], j    # before: "explained", ok
    only_q = {**doc, "items": doc["items"][:1]}
    assert ge.judge_nightly(only_q, NOW - dt.timedelta(hours=2), NOW, QUAR)["state"] == "explained"


# ------------------------------------------------------------------------------------------------ CD3-04: strict drift

def test_the_gate2_selection_files_are_strict_in_the_drift_check():
    strict = {rel for rel, _inst, s in es.CHECK_RELEASE if s}
    assert {"release_gate.py", "gate2_select.py", "gate_entry.py", "gate2_verdict.py", "gate2/select_tests.py", "release_gate2.sh"} <= strict


# ------------------------------------------------------------------------------------------------ CD3-06: the quarantine re-run budget

def _tree(tmp_path: Path) -> Path:
    root = tmp_path / "tree"
    (root / "smplwise_vms" / "backend" / "tests").mkdir(parents=True)
    (root / "frontend" / "tests").mkdir(parents=True)
    (root / "smplwise_vms" / "backend" / "tests" / "test_a.py").write_text("def test_ok():\n    pass\n", encoding="utf-8")
    (root / "frontend" / "tests" / "x.spec.ts").write_text("// spec\n", encoding="utf-8")
    return root


def test_rerun_mode_says_when_the_quarantine_rerun_is_a_full_tier(tmp_path):
    root = _tree(tmp_path)
    targeted = _write(tmp_path / "t.json", {**RED, "items": [{"category": "backend", "id": "tests/test_a.py::test_ok", "status": "FAIL"}]})
    assert g2s.rerun_mode(root, targeted)["mode"] == "targeted"
    side = _write(tmp_path / "s.json", {**RED, "items": [{"category": "backend", "id": "shard 2", "status": "FAIL", "reason": "crash"}]})
    r = g2s.rerun_mode(root, side)
    assert r["mode"] == "full" and "backend" in r["why"]
    gone = _write(tmp_path / "g.json", {**RED, "items": [{"category": "backend", "id": "tests/test_gone.py::t", "status": "FAIL"}]})
    assert g2s.rerun_mode(root, gone)["mode"] == "full"                       # NothingToRerun -> the engine runs the full tier
    out = subprocess.run([sys.executable, str(GATE / "gate2_select.py"), "rerun", "--root", str(root), "--after", str(side)],
                         capture_output=True, text=True, timeout=120)
    assert out.returncode == 0 and '"mode": "full"' in out.stdout, out.stdout + out.stderr


def test_the_wrapper_gives_a_full_rerun_the_full_limit_and_tells_the_engine():
    sh = (GATE / "release_gate2.sh").read_text(encoding="utf-8")
    block = sh[sh.index('if [ "$vrc" = 10 ]; then'):]
    assert "timeout -k 30 1800" not in block                                   # before: a fixed 30 minutes for any re-run
    assert 'gate2_select.py" rerun --root "$WT" --after "$R.gate2-first.json"' in block
    assert 'RLIM="$(printf' in block and "effective_limit full 12000" in block
    assert 'GATE_TOTAL_SECS="$RLIM"' in block and 'timeout -k 30 "$RLIM"' in block


# ------------------------------------------------------------------------------------------------ CD3-08: partial runs

def test_a_partial_run_is_no_tag_nightly_no_selection_nightly_and_no_anchor(rg, tmp_path):
    rg.SKIPPED_CATS = {"dev"}
    rg.BR, rg.TAG = "main", "main"
    rg.write_reports("abc1234", "pass", {})
    doc = json.loads((rg.RES / "gate_main_abc1234.json").read_text(encoding="utf-8"))
    assert doc["skipped_categories"] == ["dev"]
    green = {**RED, "branch": "main", "verdict": "pass", "items": [], "finished": "2026-11-29T10:00:00+0000"}
    res = tmp_path / "res"
    _write(res / "nightly" / "gate_main_abc1234.json", {**green, "skipped_categories": ["dev"]})
    assert not ge.tag_ok(res, 7, NOW)["ok"]                                    # before: a --no-dev nightly could tag a release
    j = ge.judge_nightly({**green, "skipped_categories": ["dev"]}, NOW - dt.timedelta(hours=2), NOW, [])
    assert j["state"] == "broken" and not j["ok"] and "partial" in j["why"]
    ok, why = ge.full_run_completed({**green, "skipped_categories": ["dev"]}, is_after=True)
    assert not ok and "partial" in why
    h = g2s.nightly_health(res)
    assert not h["ok"] and "PARTIAL" in h["why"]
    _write(res / "nightly" / "gate_main_abc1234.json", green)
    assert ge.tag_ok(res, 7, NOW)["ok"] and ge.judge_nightly(green, NOW - dt.timedelta(hours=2), NOW, [])["state"] == "green"


# ------------------------------------------------------------------------------------------------ CD3-09: the fixture lane not run

@posix
def test_the_fixture_lane_exits_3_when_it_did_not_run(tmp_path):
    import fcntl
    home = tmp_path / "home"
    home.mkdir()
    engine = tmp_path / "engine.py"
    engine.write_text("raise SystemExit(0)\n", encoding="utf-8")
    env = {**os.environ, "HOME": str(home), "GATE_ENGINE": str(engine), "GATE_RESULTS_DIR": str(tmp_path / "out"), "LANE_LOCK_WAIT": "1",
           "LANE_WAIT_SECS": "0"}
    with open(home / ".smplwise-tests.lock", "w") as lk:          # a gate / the nightly holds the tests lock exclusively
        fcntl.flock(lk, fcntl.LOCK_EX)
        r = subprocess.run(["bash", str(GATE / "fixture_lane.sh"), "pilot/x", "--now"], capture_output=True, text=True, env=env, timeout=60)
    assert r.returncode == 3 and "NOT RUN" in r.stdout, (r.returncode, r.stdout, r.stderr)    # before: 0 (read as a pass)
    with open(home / ".smplwise-gate.lock", "w") as lk:           # a release gate holds its lock
        fcntl.flock(lk, fcntl.LOCK_EX)
        r = subprocess.run(["bash", str(GATE / "fixture_lane.sh"), "pilot/x"], capture_output=True, text=True, env=env, timeout=60)
    assert r.returncode == 3 and "NOT RUN" in r.stdout, (r.returncode, r.stdout, r.stderr)
    r = subprocess.run(["bash", str(GATE / "fixture_lane.sh"), "pilot/x", "--now"], capture_output=True, text=True, env=env, timeout=60)
    assert r.returncode == 0, r.stdout + r.stderr                                             # the engine ran: its exit code


# ------------------------------------------------------------------------------------------------ CD3-10: --after the head itself

def _same_sha_fn() -> str:
    sh = (GATE / "release_gate2.sh").read_text(encoding="utf-8")
    m = re.search(r"^same_sha_after\(\) \{\n.*?^\}\n", sh, re.S | re.M)
    assert m, "release_gate2.sh defines same_sha_after()"
    return m.group(0)


@posix
def test_after_on_the_head_s_own_sha_is_recognised(tmp_path):
    repo = tmp_path / "repo"
    subprocess.run(["git", "init", "-q", str(repo)], check=True)
    for n in ("one", "two"):
        (repo / n).write_text(n, encoding="utf-8")
        subprocess.run(["git", "-C", str(repo), "-c", "user.email=t@t", "-c", "user.name=t", "add", "-A"], check=True)
        subprocess.run(["git", "-C", str(repo), "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", n], check=True)
    head = subprocess.run(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    prev = subprocess.run(["git", "-C", str(repo), "rev-parse", "--short", "HEAD~1"], capture_output=True, text=True).stdout.strip()
    fn = _same_sha_fn()
    for asha, want in ((head, 0), (prev, 1), ("", 1), ("nosuchsha", 1)):
        r = subprocess.run(["bash", "-c", fn + f'ASHA="{asha}"; same_sha_after "{repo}" HEAD'], capture_output=True, text=True)
        assert r.returncode == want, (asha, r.returncode, r.stderr)


def test_the_wrapper_says_up_front_that_the_same_sha_runs_the_full_tier():
    sh = (GATE / "release_gate2.sh").read_text(encoding="utf-8")
    real = sh[sh.index("# ------------------------------------------------------------------ real run"):]
    i_same = real.index('same_sha_after "$REPO" "origin/$BR"')
    assert i_same < real.index('anchor_check "$REPO"') < real.index('gate2_select.py" plan')
    after = real[i_same:i_same + 400]
    assert 'FULL=1; AFTER=""' in after and "FULL tier" in after
    dry = sh[sh.index('if [ "$DRY" = 1 ]; then'):sh.index("# ------------------------------------------------------------------ real run")]
    assert 'same_sha_after "$ROOT" HEAD' in dry


# ------------------------------------------------------------------------------------------------ fourth review (CD4-02 .. CD4-10)

def test_every_switched_off_blocking_stage_makes_the_run_partial(rg):
    """CD4-02: the visual step off or warn-only, the addon build off, the static checks off, the spec lint off."""
    assert rg.partial_categories() == []
    rg.VISUAL, rg.ADDON_BUILD, rg.FE_STATIC, rg.LATE_LINT_ENABLED = "warn", "off", "off", False
    assert rg.partial_categories() == ["addon_build", "fe_static", "lint", "visual"]
    rg.BR, rg.TAG = "main", "main"
    rg.write_reports("abc1234", "pass", {})
    doc = json.loads((rg.RES / "gate_main_abc1234.json").read_text(encoding="utf-8"))
    assert doc["skipped_categories"] == ["addon_build", "fe_static", "lint", "visual"]
    green = {**RED, "branch": "main", "verdict": "pass", "items": [], "skipped_categories": ["visual"]}
    assert ge.judge_nightly(green, NOW - dt.timedelta(hours=2), NOW, [])["state"] == "broken"


def test_a_quarantined_process_level_failure_never_explains_a_nightly():
    """CD4-03: a whole shard that did not run is hard, whatever the quarantine says."""
    doc = {**RED, "branch": "main", "items": [{"category": "backend", "id": "shard 3", "status": "FAIL", "reason": "no pytest summary"}]}
    j = ge.judge_nightly(doc, NOW - dt.timedelta(hours=2), NOW, [{"match": "shard 3", "category": "*", "ticket": "T", "owner": "o",
                                                                   "reason": "r"}])
    assert j["state"] == "broken" and not j["ok"] and "shard 3" in j["why"], j     # before: "explained"


def test_an_after_run_whose_report_failed_the_lint_cannot_skip_the_lint(rg, tmp_path, monkeypatch):
    """CD4-05: the helper missing or the lint crashing is a lint FAIL when the --after report failed the lint."""
    rep = _write(tmp_path / "red.json", {**RED, "items": [{"category": "lint", "id": "new.spec.ts:4", "status": "FAIL", "reason": "x"}]})
    monkeypatch.setenv("GATE2_AFTER_REPORT", str(rep))
    monkeypatch.setitem(sys.modules, "lint_spec_waits", None)              # import -> ImportError
    rg.spec_lint_phase(tmp_path, tmp_path)
    assert [(i["category"], i["id"], i["status"]) for i in rg.ITEMS] == [("lint", "spec lint did not run", "FAIL")]
    assert rg.compute_verdict([]) == "fail"

    class Boom:
        @staticmethod
        def new_specs(wt, base):
            raise RuntimeError("git diff origin/main failed")
    rg.ITEMS.clear(); rg.COUNTS.clear()
    monkeypatch.setitem(sys.modules, "lint_spec_waits", Boom)
    rg.spec_lint_phase(tmp_path, tmp_path)
    assert [i["id"] for i in rg.ITEMS] == ["spec lint did not run"] and "git diff" in rg.ITEMS[0]["reason"]
    rg.ITEMS.clear(); rg.COUNTS.clear()
    monkeypatch.delenv("GATE2_AFTER_REPORT")
    rg.spec_lint_phase(tmp_path, tmp_path)                                   # no --after lint failure: a lint problem stays silent
    assert rg.ITEMS == [] and rg.compute_verdict([]) == "pass"
    src = (GATE / "release_gate.py").read_text(encoding="utf-8")
    assert "if LATE_LINT_ENABLED or after_lint_failures():" in src           # GATE_SPEC_LINT=0 cannot switch it off there
    assert ("lint_spec_waits.py", "gate2/lint_spec_waits.py", True) in es.CHECK_RELEASE


def test_the_selection_audit_counts_unattributable_reds_and_marks_the_nightly(tmp_path):
    """CD4-08: file-less reds count as missed, only ancestor selections are compared, the result reaches the nightly judge."""
    import select_tests as st
    repo = tmp_path / "repo"
    subprocess.run(["git", "init", "-q", str(repo)], check=True)
    shas = []
    for n in ("one", "two"):
        (repo / n).write_text(n, encoding="utf-8")
        subprocess.run(["git", "-C", str(repo), "-c", "user.email=t@t", "-c", "user.name=t", "add", "-A"], check=True)
        subprocess.run(["git", "-C", str(repo), "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", n], check=True)
        shas.append(subprocess.run(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip())
    nightly = _write(tmp_path / "nightly" / "gate_main_x.json", {**RED, "branch": "main", "sha": shas[0], "items": [
        {"category": "backend", "id": "shard 3", "status": "FAIL", "reason": "no pytest summary"},
        {"category": "visual", "id": "sites / ready / light / desktop", "status": "FAIL", "reason": "diff"}]})
    old_sel = _write(tmp_path / f"gate_release-x_{shas[0]}.selection.json", {"backend": {"dropped": []}, "frontend": {"dropped": []}})
    new_sel = _write(tmp_path / f"gate_release-x_{shas[1]}.selection.json", {"backend": {"dropped": []}, "frontend": {"dropped": []}})
    txt = st.audit(nightly, [old_sel, new_sel], repo, mark=True, out_name="audit.md")
    a = json.loads(nightly.read_text(encoding="utf-8"))["selection_audit"]
    assert a == {"missed": 2, "unattributed": 2, "compared": 1, "skipped_not_ancestor": 1, "file": "audit.md"}, a   # before: 0 missed
    assert "cannot be attributed" in txt
    j = ge.judge_nightly(json.loads(nightly.read_text(encoding="utf-8")), NOW - dt.timedelta(hours=2), NOW,
                         [{"match": "sites / ready", "category": "*", "ticket": "T", "owner": "o", "reason": "r"}])
    assert j["state"] == "broken" and not j["ok"]
    sh = (GATE / "nightly_tests.sh").read_text(encoding="utf-8")
    assert 'AFLAGS=(--repo "$DIR" --mark-report)' in sh


@pytest.mark.parametrize(("match", "ok"), [("shard", False), ("shard 3", False), ("timeout", False), ("z", False),
                                           ("[mobile] pixel: CR-036 S12", False), ("test_flaky.py", True),
                                           ("tests/test_x.py::test_one", True), ("floorstrip.spec.ts:12", True),
                                           ("sites / ready", True), ("sites / ready / light / desktop", True)])
def test_a_quarantine_match_must_name_a_test(tmp_path, match, ok):
    """CD4-09: a quarantine `match` names a test file or a visual case; anything else is ignored (load) / refused (add)."""
    import gate2_verdict as g2v
    import gate_quarantine as gq
    assert (g2v.match_problem(match) == "") is ok
    q = _write(tmp_path / "q.json", {"entries": [{"match": match, "category": "*", "ticket": "T", "owner": "o", "reason": "r",
                                                  "added": "2026-11-28", "expires": "2026-12-01"}]})
    act, probs = g2v.load_quarantine(q, dt.date(2026, 11, 29))
    assert bool(act) is ok and (ok or any("names no test" in p or "shorter" in p for p in probs)), (act, probs)
    if not ok:
        with pytest.raises(ValueError):
            gq.add_entry(tmp_path / "q2.json", match, "backend", "T", "o", "r", 7, dt.date(2026, 11, 29))


def test_an_engine_check_that_cannot_run_refuses_the_gate():
    """CD4-10: only rc 0 passes; any other rc, or no engine_sync.py, refuses unless --engine-drift-ok."""
    sh = (GATE / "release_gate2.sh").read_text(encoding="utf-8")
    blk = sh[sh.index('if [ -f "$G2/engine_sync.py" ]; then\n  "$PY3" "$G2/engine_sync.py" check'):]
    blk = blk[:blk.index("\nfi\n")]
    assert 'gate2: REFUSED - the engine drift check could not run (rc=$src)' in blk and blk.count("exit 2") == 3, blk
    assert "engine_sync.py is not installed: the engine cannot be compared" in blk
    assert 'WARNING - the engine drift check could not run (rc=$src); the engine was NOT verified"' not in blk   # before: run on
