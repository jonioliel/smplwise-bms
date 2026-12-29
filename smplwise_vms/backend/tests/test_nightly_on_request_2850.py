"""NIGHTLY-SPECS-2850: the nightly runs the browser specs that run only on request (fixture_job.py --nightly), report only. The REAL
nightly_tests.sh runs here from its start to its end under a throw-away HOME, with a made-up repository, engine and runner: a green run, a
red one, one that hangs, too little time left, and a tree without the set. None of them may move the nightly's own exit code or the report
of its engine. Needs bash and git; the script resets the repository under $HOME, so it runs only when bash takes the HOME it is given."""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "scripts" / "gate" / "nightly_tests.sh"
BASH = shutil.which("bash")

RUNNER = """import os, sys, time
print("runner", *sys.argv[1:], "budget", os.environ["FIXTURE_TOTAL_SECS"], "tmp", os.path.isdir(os.environ["TMPDIR"]), flush=True)
kind = os.environ["MOCK_RUNNER"]
if kind == "hang":
    time.sleep(60)
print("FIXTURE_RESULT nightly_people_desktop a.spec.ts --project=desktop: PASS stats={}")
if kind == "red":
    print("FIXTURE_RESULT nightly_alarm_desktop b.spec.ts --project=desktop: FAIL (rc=1, failed=2) stats={}")
sys.exit(kind == "red")
"""
ENGINE = """import json, os, subprocess, sys
sha = subprocess.run(["git", "rev-parse", "--short", "origin/main"], capture_output=True, text=True).stdout.strip()
rc = int(os.environ["MOCK_ENGINE_RC"])
with open(os.path.join(os.environ["GATE_RESULTS_DIR"], f"gate_main_{sha}.json"), "w") as f:
    json.dump({"verdict": "fail" if rc else "pass", "wall_seconds": 60, "counts": {}, "items": []}, f)
sys.exit(rc)
"""


def _sh(path: Path, body: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("#!/usr/bin/env bash\n" + body + "\n", encoding="utf-8", newline="\n")
    path.chmod(0o755)


def _bash_takes_home(home: Path) -> bool:
    if not BASH or not shutil.which("git"):
        return False
    r = subprocess.run([BASH, "-c", 'command -v timeout >/dev/null && echo x > "$HOME/marker"'], env={**os.environ, "HOME": home.as_posix()}, capture_output=True, timeout=30)
    return r.returncode == 0 and (home / "marker").is_file()


@pytest.fixture
def nightly(tmp_path: Path):
    home = tmp_path / "home"
    home.mkdir()
    if not _bash_takes_home(home):
        pytest.skip("needs bash (with timeout) and git, and a bash that takes the HOME it is given")

    def run(runner: str, engine_rc: int = 0, max_min: int = 240, with_set: bool = True, script: Path = SCRIPT):
        repo, stubs = home / "smplwisebms", home / "stubs"
        env = {k: v for k, v in os.environ.items() if not k.startswith(("SW_NIGHTLY", "GIT_", "GATE_"))}
        env.update(HOME=home.as_posix(), GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1")
        python = Path(sys.executable).as_posix()
        _sh(repo / ".venv" / "bin" / "python", f'exec "{python}" "$@"')
        _sh(repo / ".venv" / "bin" / "python3", f'exec "{python}" "$@"')
        (repo / ".gitignore").write_text(".venv\n", encoding="utf-8")
        for rel, text in (("scripts/fixture_job.py", RUNNER), ("frontend/tests/fixtures/fixture_specs.json", '{"nightly": true}' if with_set else "{}")):
            (repo / rel).parent.mkdir(parents=True, exist_ok=True)
            (repo / rel).write_text(text, encoding="utf-8", newline="\n")
        for name in ("flock", "npm", "docker"):
            _sh(stubs / name, "exit 0")
        # the time of the set is cut to 3 seconds here; every other `timeout` is the real one
        _sh(stubs / "timeout", 'case "$*" in *fixture_job.py*) echo "$3" > "$HOME/cap"; shift 3; set -- -k 5 3 "$@";; esac; exec "$REAL_TIMEOUT" "$@"')
        engine = home / "engine.py"
        engine.write_text(ENGINE, encoding="utf-8")

        def git(*a: str) -> None:
            subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.test", "-c", "core.autocrlf=false", *a], cwd=repo, env=env, check=True, capture_output=True, timeout=60)

        git("init", "-q", "-b", "main")
        git("add", ".gitignore", "scripts", "frontend")
        git("commit", "-q", "-m", "x")
        subprocess.run(["git", "clone", "-q", "--bare", repo.as_posix(), (home / "origin.git").as_posix()], env=env, check=True, capture_output=True, timeout=60)
        git("remote", "add", "origin", (home / "origin.git").as_posix())
        real = subprocess.run([BASH, "-c", "command -v timeout"], env=env, capture_output=True, text=True, timeout=30).stdout.strip()
        env.update(REAL_TIMEOUT=real, MOCK_RUNNER=runner, MOCK_ENGINE_RC=str(engine_rc), SW_NIGHTLY_ENGINE=engine.as_posix(), SW_NIGHTLY_MAX_MIN=str(max_min),
                   SW_NIGHTLY_MIN_FREE_GB="0", SW_NIGHTLY_COVERAGE="off", SW_NIGHTLY_ARM64_CHECK="off", SW_NIGHTLY_LOCK_WAIT="0")
        p = subprocess.run([BASH, "-c", 'PATH="$HOME/stubs:$PATH"; exec bash "$0"', script.as_posix()], env=env, capture_output=True, text=True, encoding="utf-8", timeout=120)
        results = home / "smplwise-results"
        summary = next(results.glob("20*_main.md")).read_text(encoding="utf-8")
        log = next(iter(results.glob("20*_main.logs/on_request.log")), None)
        return p, summary, log.read_text(encoding="utf-8") if log else "", results

    return run


def _lines(summary: str) -> list[str]:
    at = summary.index("- on-request specs")
    return summary[at:].splitlines()


@pytest.mark.parametrize("engine_rc", [0, 1])
@pytest.mark.parametrize(("runner", "says"), [("green", "PASS ("), ("red", "FAIL rc=1 ("), ("hang", "TIMEOUT (")])
def test_the_set_is_reported_and_moves_nothing(nightly, runner: str, says: str, engine_rc: int) -> None:
    p, summary, log, results = nightly(runner, engine_rc)
    assert p.returncode == 0, p.stdout + p.stderr   # what the nightly returns with a red engine too: the verdict is in the report
    assert f"- verdict: {'FAIL' if engine_rc else 'PASS'} (engine rc={engine_rc}" in summary
    lines = _lines(summary)
    assert lines[0].startswith(f"- on-request specs (report only, never the verdict): {says}")
    assert "runner --nightly budget 2460 tmp True" in log and (results.parent / "cap").read_text().strip() == "2700"
    failed = [x for x in lines if x.startswith("  - FIXTURE_RESULT")]
    assert len(failed) == (runner == "red") and all("nightly_alarm" in x for x in failed)
    assert any(x.startswith("- coverage lane: NOT_RUN") for x in lines), "the rest of the nightly goes on"
    assert any(x.startswith("- arm64 Dockerfile check: NOT_RUN") for x in lines)
    assert not (results / "nightly_status.json").exists()
    assert bool(list(results.glob("20*_main.logs/on_request"))) == (runner != "green"), "the pictures of a green run do not pile up"


def test_with_less_than_25_minutes_left_it_does_not_start(nightly) -> None:
    p, summary, log, _ = nightly("red", max_min=28)   # 28 minutes less the 5 of the end mark
    assert p.returncode == 0 and log == ""
    assert _lines(summary)[0].startswith("- on-request specs: NOT_RUN (only 2") and "of the 28 min limit" in _lines(summary)[0]


def test_a_tree_without_the_set_says_so(nightly) -> None:
    p, summary, log, _ = nightly("red", with_set=False)
    assert p.returncode == 0 and log == "" and _lines(summary)[0].startswith("- on-request specs: NOT_RUN (no nightly group at ")
