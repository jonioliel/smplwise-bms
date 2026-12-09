#!/usr/bin/env python3
"""Self-test of WISKEY-HA-ACCEPT-2600 (docs/changes/WISKEY-HA-ACCEPT-2600.md): run_vendor_acceptance.py on FAKE deliveries.

A fake vendor repository (a 3-test "suite" in stdlib Python, a workflow file, a run_ha_acceptance.sh) is built in a temp
directory, bundled, check-summed and announced in a fake INBOX.md. No network, no runner, no vendor code.

  python scripts/wiskey_accept/selftest_run_vendor_acceptance.py      (or: python -m pytest that file)

Runs on the Windows PC and on Linux. Needs git and bash (Git for Windows' bash on the PC). Skipped with a reason:
  - the Landlock/seccomp sandbox probe: Linux with Landlock only;
  - the full isolated run (systemd-run --user + sandbox): only on Linux when WKA_SELFTEST_SYSTEMD=1 (it starts a transient
    user unit, so it is not run while the runner is busy);
  - RunnerIsolated (post-step + FLOW group + SHA256SUMS report through the real sandbox): WKA_SELFTEST_SYSTEMD=1 for the
    landlock case; plus WKA_SELFTEST_SYSTEM_USER=wiskeyrun WKA_SELFTEST_WORK_ROOT=/srv/wiskey-accept/runs (and
    WKA_SELFTEST_TMP=<a folder the dedicated user may be given read access to>) for the dedicated-user case. Idle runner only.
The PC therefore covers every check, refusal, unpack, parity, collection, post-step, FLOW, SHA256SUMS report, verdict and
output path with --isolation none (the test-only mode, which can never yield PASS).
"""
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import run_vendor_acceptance as rva  # noqa: E402
import sandbox_exec  # noqa: E402

GIT_ENV = {"GIT_AUTHOR_NAME": "fake", "GIT_AUTHOR_EMAIL": "fake@invalid", "GIT_COMMITTER_NAME": "fake",
           "GIT_COMMITTER_EMAIL": "fake@invalid", "GIT_AUTHOR_DATE": "2026-12-09T10:00:00+00:00",
           "GIT_COMMITTER_DATE": "2026-12-09T10:00:00+00:00", "GIT_CONFIG_NOSYSTEM": "1",
           "GIT_CONFIG_GLOBAL": os.devnull}

WORKFLOW = """name: Python checks
on:
  push:
jobs:
  tests:
    runs-on: ubuntu-latest
    steps:
      - run: python -m pytest -q
  home-assistant:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run the fake suite
        run: >-
          python fake_suite.py --flag-a
          --junitxml="${{ runner.temp }}/regression-ha.xml"
        env:
          WISKEY_ARX_GATE: "1"
"""

FAKE_SUITE = """import pathlib, sys, time
mode = pathlib.Path("mode.txt").read_text().strip()
junit = next(a.split("=", 1)[1] for a in sys.argv if a.startswith("--junitxml="))
if mode == "sleep":
    time.sleep(120)
cases = ['<testcase classname="fake" name="t%d"/>' % i for i in range(3)]
if mode == "fail":
    cases.append('<testcase classname="fake" name="bad"><failure message="boom"/></testcase>')
with open(junit, "w") as fh:
    fh.write('<?xml version="1.0"?><testsuites><testsuite name="fake" tests="%d">%s</testsuite></testsuites>'
             % (len(cases), "".join(cases)))
print("fake suite done", mode)
sys.exit(1 if mode == "fail" else 0)
"""

RUN_SH = """#!/usr/bin/env bash
# Fake vendor acceptance script for the self-test.
set -uo pipefail
source=$1; arx=$2; evidence=$3; python_base=${4:-python3}
delivery=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
mkdir -- "$evidence" || exit 64
export WISKEY_ARX_GATE=1
python() { "$python_base" "$@"; }
mkdir -p -- "$evidence/venv/bin" && printf '#!/usr/bin/env bash\\nexec "%s" "$@"\\n' "$python_base" > "$evidence/venv/bin/python" && chmod +x "$evidence/venv/bin/python"
cd -- "$source" || exit 65
[[ "$(git rev-parse HEAD)" == "$(cat "$delivery/SOURCE_COMMIT.txt")" ]] || { echo "commit mismatch"; exit 66; }
[[ -z "$(git status --porcelain)" ]] || { echo dirty; exit 67; }
[[ -d "$arx" ]] || { echo "no arx dir"; exit 68; }
python fake_suite.py --flag-a --junitxml="$evidence/regression-ha.xml" 2>&1 | tee "$evidence/regression-ha.log"
st=${PIPESTATUS[0]}
printf '{"full_ha":%s,"previous_provider":null}\\n' "$st" > "$evidence/STATUS.json"
mkdir -p -- "$evidence/fixtures" && printf '{}\n' > "$evidence/fixtures/SOURCES.json"
(cd -- "$evidence" && sha256sum regression-ha.log regression-ha.xml STATUS.json fixtures/SOURCES.json > SHA256SUMS)
exit "$st"
"""
VENV_LINE = next(ln for ln in RUN_SH.split("\n") if "venv/bin" in ln) + "\n"

# A post-step in the shape of a vendor comparison script: reuses the main script's venv, needs a clean checkout,
# makes its own git worktree, writes files + its own SHA256SUMS under the evidence directory.
POST_SH = """#!/usr/bin/env bash
# Fake vendor post-step for the self-test.
set -euo pipefail
[[ $# == 2 ]] || { echo "usage: compare_wire.sh CHECKOUT EVIDENCE" >&2; exit 2; }
repo=$1; evidence=$2
py="$evidence/venv/bin/python"
[[ -x "$py" ]] || { echo "no venv"; exit 3; }
[[ -z "$(git -C "$repo" status --porcelain)" ]] || { echo "dirty checkout"; exit 4; }
wire="$evidence/wire"
mkdir -- "$wire"
git -C "$repo" worktree add -q --detach "$wire/before-source" "$(git -C "$repo" rev-parse HEAD)"
trap 'git -C "$repo" worktree remove --force "$wire/before-source"' EXIT
"$py" -c 'import json, sys; json.dump({"items": [{"id": 1}]}, open(sys.argv[1], "w"))' "$wire/before.json"
cp -- "$wire/before.json" "$wire/after.json"
printf '<?xml version="1.0"?><testsuite name="wire" tests="1"><testcase classname="wire" name="same"/></testsuite>\\n' > "$wire/wire.xml"
echo "items identical" | tee "$wire/wire.log"
(cd -- "$wire" && sha256sum before.json after.json wire.xml wire.log > SHA256SUMS)
"""
POST_SH_MISSING_AND_FAIL = POST_SH + 'echo "' + "0" * 64 + '  never.json" >> "$wire/SHA256SUMS"\nexit 3\n'

# Stand-in for pytest (the fake repository has no third-party packages): `python -m pytest ... -- NODEID...` from the
# checkout finds this file first.
FAKE_PYTEST = '''"""Fake pytest for the harness self-test: runs the test_* functions of the node ids after "--"."""
import importlib.util
import sys
from xml.sax.saxutils import quoteattr

args = sys.argv[1:]
# like the real plugin set of a vendor venv: started as a bare `python -m pytest`, a plugin imports an HTTP client before
# the application aliased it and pytest dies before collecting anything (09.12 runner run)
if "no:respx" not in args:
    print("RuntimeError (simulated): the HTTP client was already imported before the application aliased it")
    sys.exit(1)
junit = next(a.split("=", 1)[1] for a in args if a.startswith("--junitxml="))
nodes = args[args.index("--") + 1:] if "--" in args else []
cases = []
for node in nodes:
    path, _, only = node.partition("::")
    spec = importlib.util.spec_from_file_location("vendor_test", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    for name in sorted(n for n in vars(mod) if n.startswith("test_") and (not only or n == only)):
        try:
            getattr(mod, name)()
            cases.append((path[:-3].replace("/", "."), name, None))
        except Exception as e:
            cases.append((path[:-3].replace("/", "."), name, repr(e)))
body = "".join('<testcase classname=%s name=%s>%s</testcase>'
               % (quoteattr(c), quoteattr(n), "" if err is None else "<failure message=%s/>" % quoteattr(err))
               for c, n, err in cases)
with open(junit, "w", encoding="utf-8") as fh:
    fh.write('<?xml version="1.0"?><testsuite name="flow" tests="%d">%s</testsuite>' % (len(cases), body))
print("fake pytest:", len(cases), "test(s),", sum(1 for c in cases if c[2]), "failed")
sys.exit(5 if not cases else 1 if any(e for _c, _n, e in cases) else 0)
'''

# A pytest entry point of the delivery, in the shape of a vendor runner: `run.py --full-regression PYTEST_ARGS...` starts
# pytest through its own bootstrap (application first, the early-importing plugin blocked).
FAKE_ENTRY = '''"""Fake vendor pytest entry point for the harness self-test."""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if sys.argv[1:2] != ["--full-regression"]:
    sys.exit(2)
print("fake entry point: --full-regression", flush=True)
sys.exit(subprocess.call([sys.executable, "-c", "import pytest", "-p", "no:respx", *sys.argv[2:]], cwd=ROOT))
'''

# A flow test with hard-coded steps (it neither names the FLOW file nor reads the harness's environment variable), like
# the vendor's first one: a focused group of the vendor's own run may already have run it.
FLOW_TEST_FIXED = '''"""Fake vendor flow test with hard-coded steps."""


def test_cfg_flow_hardcoded():
    steps = ["user", "confirm"]
    assert steps == ["user", "confirm"]
'''
ENTRY_CALL = 'if false; then python tools/accept/run.py --full-regression tests --junitxml="$evidence/never.xml"; fi\n'
LEFTOVER = "mkdir -p -- .leftover-x && echo x > .leftover-x/f\n"     # the main script leaves a folder in the checkout


def focused_group(inner="", node=("tests.ha.test_cfg_flow", "test_cfg_flow_hardcoded"), group="CFG-FLOW"):
    """run_ha_acceptance.sh lines that write a focused-group JUnit (evidence/focused/<group>/junit.xml) with the flow case
    (inner: '' passed, '<failure message="boom"/>', '<skipped/>') and one unrelated case."""
    xml = ('<?xml version="1.0"?><testsuite name="g" tests="2"><testcase classname="%s" name="%s">%s</testcase>'
           '<testcase classname="tests.ha.test_other" name="test_x"/></testsuite>' % (node[0], node[1], inner))
    return (f'mkdir -p -- "$evidence/focused/{group}"\n'
            f"printf '%s\\n' '{xml}' > \"$evidence/focused/{group}/junit.xml\"\n")


def run_sh_with(*snippets):
    return RUN_SH.replace('exit "$st"', "".join(snippets) + 'exit "$st"')

FLOW_TEST = '''"""Fake vendor test of FLOW.json: reads the verified copy the harness names in ARX_FLOW_JSON."""
import json
import os


def test_flow_json_creates_one_entry():
    assert os.environ["ARX_FLOW_GROUP"] == "ARX-FLOW"
    with open(os.environ["ARX_FLOW_JSON"], encoding="utf-8") as fh:
        flow = json.load(fh)
    assert [s["step_id"] for s in flow["steps"]] == ["user", "confirm"]
    assert flow["expected"]["flow_result"] == "create_entry", flow["expected"]
'''


def flow_json(result="create_entry", **extra):
    return json.dumps(dict({"domain": "fake", "source": "user",
                            "steps": [{"step_id": "user", "user_input": {"name": "synthetic"}},
                                      {"step_id": "confirm", "user_input": {}}],
                            "expected": {"flow_result": result}}, **extra), indent=2) + "\n"


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def run_git(args, cwd):
    p = subprocess.run(["git", *args], cwd=cwd, env=dict(os.environ, **GIT_ENV), stdout=subprocess.PIPE,
                       stderr=subprocess.PIPE)
    if p.returncode != 0:
        raise RuntimeError(f"git {args}: {p.stderr.decode()}")
    return p.stdout.decode().strip()


def find_bash():
    if os.name == "nt":
        g = shutil.which("git")
        if g:
            for cand in (Path(g).resolve().parents[1] / "bin" / "bash.exe",
                         Path(g).resolve().parents[1] / "usr" / "bin" / "bash.exe"):
                if cand.is_file():
                    return str(cand)
        b = shutil.which("bash")
        return b if b and "system32" not in b.lower() else None
    return shutil.which("bash")


BASH = find_bash()
HAVE_GIT = shutil.which("git") is not None


def rmtree(p):
    def onerror(func, path, _exc):
        os.chmod(path, stat.S_IWRITE | stat.S_IREAD | stat.S_IEXEC)
        func(path)
    shutil.rmtree(p, onerror=onerror)


class _Fixture:
    """A fake vendor repository + delivery builders, shared by the PC tests and the runner-only tests."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="wka_selftest_", dir=os.environ.get("WKA_SELFTEST_TMP") or None))
        cls.repo = cls.tmp / "vendor-repo"
        cls.repo.mkdir()
        run_git(["init", "-q", "-b", "main"], cls.repo)
        (cls.repo / ".github" / "workflows").mkdir(parents=True)
        (cls.repo / ".github" / "workflows" / "tests.yml").write_text(WORKFLOW, encoding="utf-8", newline="\n")
        (cls.repo / "fake_suite.py").write_text(FAKE_SUITE, encoding="utf-8", newline="\n")
        (cls.repo / "mode.txt").write_text("pass\n", encoding="utf-8", newline="\n")
        (cls.repo / "pytest.py").write_text(FAKE_PYTEST, encoding="utf-8", newline="\n")
        run_git(["add", "-A"], cls.repo)
        run_git(["commit", "-q", "-m", "base"], cls.repo)
        cls.base_commit = run_git(["rev-parse", "HEAD"], cls.repo)
        run_git(["tag", "v0.0.1-frozen"], cls.repo)
        cls.commits = {}
        for mode in ("pass", "fail", "sleep", "flow"):
            run_git(["checkout", "-q", "-B", f"rc-{mode}", cls.base_commit], cls.repo)
            (cls.repo / "mode.txt").write_text(("pass" if mode == "flow" else mode) + "\n", encoding="utf-8", newline="\n")
            if mode == "flow":                     # the only commit that ships a FLOW test under tests/ha
                (cls.repo / "tests" / "ha").mkdir(parents=True)
                (cls.repo / "tests" / "ha" / "test_flow_json.py").write_text(FLOW_TEST, encoding="utf-8", newline="\n")
                (cls.repo / "tests" / "ha" / "test_cfg_flow.py").write_text(FLOW_TEST_FIXED, encoding="utf-8",
                                                                            newline="\n")
                (cls.repo / "tools" / "accept").mkdir(parents=True)
                (cls.repo / "tools" / "accept" / "run.py").write_text(FAKE_ENTRY, encoding="utf-8", newline="\n")
                run_git(["add", "-A"], cls.repo)
            run_git(["commit", "-q", "--allow-empty", "-am", f"rc {mode}"], cls.repo)
            cls.commits[mode] = run_git(["rev-parse", "HEAD"], cls.repo)
        run_git(["checkout", "-q", "main"], cls.repo)
        cls.n = 0

    @classmethod
    def tearDownClass(cls):
        rmtree(cls.tmp)

    # -- builders --------------------------------------------------------------------------------------------------------
    def make(self, mode="pass", *, delta=False, source="bundle", script=RUN_SH, lock="pytest==9.0.3\n",
             workflow_sha=None, extra=None, inbox_commit=None, inbox_sha=None, ref=None, commit_txt=None,
             with_copy=True, mutate=None, files=None):
        type(self).n += 1
        root = self.tmp / f"case{self.n}"
        d = root / "deliveries" / f"rc.{self.n}"
        d.mkdir(parents=True)
        commit = self.commits[mode]
        branch = f"refs/heads/rc-{mode}"
        if source == "bundle":
            rng = [f"{self.base_commit}..{branch}"] if delta else [branch, "refs/tags/v0.0.1-frozen"]
            run_git(["bundle", "create", "-q", str(d / "SOURCE.bundle"), *rng], self.repo)
        elif source in ("tar", "tar-dirty", "tar-nogit"):
            co = root / "co"
            run_git(["clone", "-q", "--no-local", str(self.repo), str(co)], root)
            run_git(["checkout", "-q", "--detach", commit], co)
            if source == "tar-dirty":
                (co / "planted.py").write_text("print('not in the commit')\n", encoding="utf-8")
            with tarfile.open(d / "SOURCE.tar", "w") as tf:
                for p in sorted(co.rglob("*")):
                    rel = p.relative_to(co)
                    if source == "tar-nogit" and rel.parts[0] == ".git":
                        continue
                    tf.add(p, arcname=str(Path("checkout") / rel), recursive=False)
        (d / "SOURCE_COMMIT.txt").write_text((commit_txt or commit) + "\n", encoding="utf-8", newline="\n")
        if source == "bundle":
            (d / "SOURCE_REF.txt").write_text((ref or branch) + "\n", encoding="utf-8", newline="\n")
        (d / "run_ha_acceptance.sh").write_text(script, encoding="utf-8", newline="\n")
        (d / "requirements-ha.lock.txt").write_text(lock, encoding="utf-8", newline="\n")
        wsha = workflow_sha or hashlib.sha256(WORKFLOW.encode()).hexdigest()
        (d / "HA_WORKFLOW.sha256").write_text(f"{wsha}  .github/workflows/tests.yml\n", encoding="utf-8", newline="\n")
        if with_copy:
            (d / "HA_WORKFLOW.yml").write_text(WORKFLOW, encoding="utf-8", newline="\n")
        for name, text in (files or {}).items():          # listed in CHECKSUMS.sha256 (part of the delivery)
            (d / name).write_text(text, encoding="utf-8", newline="\n")
        for name, text in (extra or {}).items():
            (d / name).write_text(text, encoding="utf-8", newline="\n")
        lines = "".join(f"{sha(p)}  {p.name}\n" for p in sorted(d.iterdir()) if p.name not in (extra or {}))
        (d / "CHECKSUMS.sha256").write_text(lines, encoding="utf-8", newline="\n")
        if mutate:
            mutate(d)
        src_name = "SOURCE.bundle" if source == "bundle" else "SOURCE.tar"
        line = (f"2026-12-09 10:00:00 +02:00 | fake-rc.{self.n} | source | {inbox_sha or sha(d / 'CHECKSUMS.sha256')} | "
                f"deliveries/rc.{self.n} - HEAD {inbox_commit or commit}; {src_name} SHA256 {sha(d / src_name)}")
        inbox = root / "INBOX.md"
        inbox.write_text("# fake INBOX\n\n" + "2026-12-08 09:00:00 +02:00 | other | docs | " + "0" * 64
                         + " | unrelated\n" + line + "\n", encoding="utf-8", newline="\n")
        return root, d, inbox

    def make_addendum(self, root, inbox, files, *, announce=True, mutate=None, name="addendum-rc"):
        a = root / "addenda" / name
        a.mkdir(parents=True)
        for n, text in files.items():
            (a / n).write_text(text, encoding="utf-8", newline="\n")
        (a / "CHECKSUMS.sha256").write_text("".join(f"{sha(p)}  {p.name}\n" for p in sorted(a.iterdir())),
                                             encoding="utf-8", newline="\n")
        if announce:
            with open(inbox, "a", encoding="utf-8", newline="\n") as fh:
                fh.write(f"2026-12-09 11:00:00 +02:00 | fake-docs | docs | {sha(a / 'CHECKSUMS.sha256')} | "
                         f"addenda/{name} - FLOW.json\n")
        if mutate:
            mutate(a)
        return a

    def inbox_fields(self, out):
        line = (out / "INBOX_LINE.txt").read_text(encoding="utf-8").strip()
        f = [x.strip() for x in line.split(" | ")]
        self.assertEqual(len(f), 5, line)
        self.assertEqual(f[3], sha(out / "RESULT.json"))
        return f[4]

    def run_tool(self, root, d, inbox, *extra, run_id="r1", work_root=None):
        work_root = Path(work_root) if work_root else root / "work"
        args = [str(d), "--inbox", str(inbox), "--work-root", str(work_root), "--run-id", run_id,
                "--delivery-name", d.parent.name + "/" + d.name] + list(extra)
        code = rva.main(args)
        out = work_root / run_id / "result"
        result = json.loads((out / "RESULT.json").read_text(encoding="utf-8"))
        return code, result, out

    def run_isolation_none(self, root, d, inbox, *extra, run_id="r1"):
        if not BASH:
            self.skipTest("no POSIX bash (Git for Windows bash) found")
        return self.run_tool(root, d, inbox, "--isolation", "none", "--insecure-no-isolation", "--network", "pip-online",
                             "--python", sys.executable, "--bash", BASH, "--allow-busy", *extra, run_id=run_id)

    def assertRefused(self, made, needle, *extra):
        root, d, inbox = made
        code, res, out = self.run_tool(root, d, inbox, "--verify-only", *extra)
        self.assertEqual(code, rva.EXIT_REFUSED, res.get("reasons"))
        self.assertEqual(res["verdict"], "REFUSED")
        self.assertIn(needle, " ".join(res["reasons"]))
        self.assertTrue((out / "INBOX_LINE.txt").read_text(encoding="utf-8").count(" | ") == 4)
        self.assertFalse((root / "work" / "r1" / "box" / "evidence").exists())


@unittest.skipUnless(HAVE_GIT, "git is not installed")
class FakeDeliveries(_Fixture, unittest.TestCase):
    # -- end to end (isolation none) -------------------------------------------------------------------------------------
    def test_end_to_end_pass_is_review_without_isolation(self):
        root, d, inbox = self.make("pass")
        before = {p.name: (sha(p), p.stat().st_mtime_ns) for p in d.iterdir()}
        code, res, out = self.run_isolation_none(root, d, inbox, "--arx-repo", str(self.repo))
        self.assertTrue(res["arx_repo"]["per_run_clone"].endswith("arx.git"))
        self.assertEqual(res["arx_repo"]["head"], run_git(["rev-parse", "HEAD"], self.repo))
        self.assertEqual(res["run"]["exit_code"], 0, (out / "harness.log").read_text(encoding="utf-8", errors="replace"))
        self.assertEqual(res["verdict"], "REVIEW")                  # never PASS without isolation
        self.assertEqual(code, rva.EXIT_FAIL)
        self.assertIn("isolation 'none'", " ".join(res["reasons"]))
        self.assertEqual({j["name"]: j["result"] for j in res["jobs"]}, {"full_ha": "PASS", "previous_provider": "NOT_RUN"})
        ju = {j["path"]: j for j in res["collected"]["junit"]}
        self.assertEqual((ju["regression-ha.xml"]["tests"], ju["regression-ha.xml"]["failures"]), (3, 0))
        self.assertEqual(res["parity"]["verdict"], "match", res["parity"])
        vs = res["collected"]["vendor_sha256sums"]
        self.assertEqual((vs["listed"], vs["matching"], vs["missing"], vs["changed"], vs["not_collectable"]),
                         (4, 4, [], [], []))
        self.assertEqual([m["manifest"] for m in res["collected"]["manifests"]], ["SHA256SUMS"])
        self.assertNotIn("post_steps", [k for k, v in res.items() if v])           # nothing asked, nothing run
        self.assertNotIn("flow", res)
        self.assertTrue((out / "artifacts" / "fixtures" / "SOURCES.json").is_file())   # vendor-listed, any type
        self.assertTrue(res["delivery_unchanged"])
        self.assertEqual(before, {p.name: (sha(p), p.stat().st_mtime_ns) for p in d.iterdir()})
        line = (out / "INBOX_LINE.txt").read_text(encoding="utf-8").strip()
        f = [x.strip() for x in line.split(" | ")]
        self.assertEqual(len(f), 5)
        self.assertEqual(f[3], sha(out / "RESULT.json"))
        self.assertIn(self.commits["pass"], f[4])
        self.assertIn(f"junit regression-ha.xml {ju['regression-ha.xml']['sha256']}", f[4])
        self.assertIn("full log harness.log " + sha(out / "harness.log"), f[4])
        self.assertIn("jobs full_ha=PASS previous_provider=NOT_RUN", f[4])
        self.assertTrue((out / "SUMMARY.md").read_text(encoding="utf-8").startswith("# Vendor HA acceptance - REVIEW"))
        self.assertEqual(sha(out / "artifacts" / "regression-ha.xml"), ju["regression-ha.xml"]["sha256"])
        self.assertFalse((root / "work" / "r1" / "box" / "source").exists())     # cleaned after the run

    def test_failing_suite_is_fail(self):
        root, d, inbox = self.make("fail")
        code, res, _out = self.run_isolation_none(root, d, inbox)
        self.assertEqual(res["verdict"], "FAIL")
        self.assertEqual(code, rva.EXIT_FAIL)
        self.assertEqual(res["jobs"][0], {"name": "full_ha", "status": 1, "result": "FAIL"})
        self.assertEqual(res["collected"]["junit"][0]["failures"], 1)

    def test_wall_clock_timeout(self):
        root, d, inbox = self.make("sleep")
        code, res, _out = self.run_isolation_none(root, d, inbox, "--timeout-min", "0.08")
        self.assertEqual(res["verdict"], "TIMEOUT")
        self.assertEqual(code, rva.EXIT_FAIL)
        self.assertLess(res["run"]["seconds"], 60)

    def test_verify_only_real_checks(self):
        root, d, inbox = self.make("pass")
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertEqual((code, res["verdict"]), (0, "VERIFIED_NOT_RUN"))
        self.assertTrue(res["source"]["porcelain_empty"])
        self.assertEqual(res["source"]["head"], self.commits["pass"])
        self.assertEqual(res["workflows"][0]["verified"], True)

    @unittest.skipUnless(os.name == "posix", "set-group-id directories are POSIX only")
    def test_setgid_work_root_is_not_inherited(self):
        # regression (first system-user run, 09.12): runs/ is 2750, the run inherited S_ISGID and setuptools' copystat
        # chmod then hit RestrictSUIDSGID=yes (EPERM) while preparing metadata
        root, d, inbox = self.make("pass")
        (root / "work").mkdir()
        os.chmod(root / "work", 0o2750)
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])
        for p in (root / "work" / "r1", root / "work" / "r1" / "box"):
            self.assertFalse(p.stat().st_mode & 0o2000, p)
            self.assertFalse(p.stat().st_mode & 0o022, p)

    def test_delta_bundle_needs_the_base(self):
        made = self.make("pass", delta=True)
        self.assertRefused(made, "needs 1 base commit")
        root, d, inbox = made
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only", "--base-repo", str(self.repo), run_id="r2")
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])
        self.assertEqual(res["source"]["prerequisites"], [self.base_commit])
        # regression (runner, 09.12): a RELATIVE --base-repo was resolved from inside the fresh checkout
        cwd = os.getcwd()
        try:
            os.chdir(self.repo.parent)
            code, res, _out = self.run_tool(root, d, inbox, "--verify-only", "--base-repo", self.repo.name, run_id="r3")
        finally:
            os.chdir(cwd)
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])

    def test_tar_with_git(self):
        root, d, inbox = self.make("pass", source="tar")
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])
        self.assertEqual(res["source"]["kind"], "tar")

    # -- refusals ---------------------------------------------------------------------------------------------------------
    def test_refuse_tar_with_a_file_outside_the_commit(self):
        self.assertRefused(self.make("pass", source="tar-dirty"), "differ from commit")

    def test_refuse_tar_without_git(self):
        self.assertRefused(self.make("pass", source="tar-nogit"), "no .git directory")

    def test_refuse_tampered_file(self):
        def tamper(d):
            with open(d / "run_ha_acceptance.sh", "a", encoding="utf-8", newline="\n") as fh:
                fh.write("echo extra\n")
        self.assertRefused(self.make(mutate=tamper), "run_ha_acceptance.sh: sha256")

    def test_refuse_unlisted_file(self):
        self.assertRefused(self.make(extra={"NOTES.txt": "hello\n"}), "NOTES.txt is not listed")

    def test_refuse_sub_directory(self):
        self.assertRefused(self.make(mutate=lambda d: (d / "sub").mkdir()), "sub-directories are refused")

    def test_refuse_missing_inbox_line(self):
        self.assertRefused(self.make(inbox_sha="1" * 64), "no INBOX line carries")

    def test_refuse_inbox_naming_another_commit(self):
        self.assertRefused(self.make(inbox_commit="2" * 40), "does not name the full commit")

    def test_refuse_inbox_wrong_delivery_name(self):
        root, d, inbox = self.make()
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only", "--delivery-name", "deliveries/rc.999")
        self.assertEqual(res["verdict"], "REFUSED")
        self.assertIn("does not name the delivery", res["reasons"][0])

    def test_refuse_commit_not_in_bundle(self):
        self.assertRefused(self.make(commit_txt=self.commits["fail"], inbox_commit=self.commits["fail"]),
                           "SOURCE.bundle: ref refs/heads/rc-pass")

    def test_refuse_deselect_k_and_sudo(self):
        for bad, needle in (("python fake_suite.py --deselect x\n", "--deselect"),
                            ("python fake_suite.py -k 'not slow'\n", "-k (test selection)"),
                            ("sudo true\n", "sudo")):
            with self.subTest(needle=needle):
                self.assertRefused(self.make(script=RUN_SH + bad), needle)

    def test_comment_mentioning_k_is_fine(self):
        root, d, inbox = self.make(script=RUN_SH + "# we never use -k or --deselect or sudo\n")
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])

    def test_refuse_workflow_sha_mismatch(self):
        self.assertRefused(self.make(workflow_sha="3" * 64, with_copy=False), ".github/workflows/tests.yml: sha256")

    def test_refuse_workflow_copy_mismatch(self):
        self.assertRefused(self.make(workflow_sha="3" * 64), "HA_WORKFLOW.yml: sha256")

    def test_refuse_lock_with_index_url_or_url(self):
        for lock in ("--index-url https://example.invalid/simple\npytest==9.0.3\n",
                     "pytest @ https://example.invalid/pytest.whl\n", "pytest>=9\n", "-e .\n"):
            with self.subTest(lock=lock.split()[0]):
                self.assertRefused(self.make(lock=lock), "only 'name==version' pins")

    def test_refuse_malformed_checksums(self):
        def bad(d):
            (d / "CHECKSUMS.sha256").write_text("not a checksum line\n", encoding="utf-8", newline="\n")
        root, d, inbox = self.make(mutate=bad)
        self.assertRefused((root, d, inbox), "CHECKSUMS.sha256 line 1")

    def test_refuse_ref_not_at_commit(self):
        self.assertRefused(self.make(ref="refs/heads/rc-fail"), "SOURCE.bundle: ref refs/heads/rc-fail")

    @unittest.skipIf(os.name == "nt", "symlinks need extra privileges on Windows")
    def test_refuse_symlink(self):
        self.assertRefused(self.make(mutate=lambda d: os.symlink(d / "SOURCE_COMMIT.txt", d / "LINK.txt")),
                           "symbolic links are refused")

    # -- units ------------------------------------------------------------------------------------------------------------
    def test_parity_mismatch_when_a_flag_is_dropped(self):
        p = rva.workflow_parity(WORKFLOW, "home-assistant", RUN_SH.replace("--flag-a ", ""))
        self.assertEqual(p["verdict"], "mismatch")
        p = rva.workflow_parity(WORKFLOW, "home-assistant", RUN_SH.replace("export WISKEY_ARX_GATE=1", ""))
        self.assertEqual(p["verdict"], "mismatch")
        self.assertEqual(rva.workflow_parity(WORKFLOW, "no-such-job", RUN_SH)["verdict"], "job-not-found")

    # -- post-steps, FLOW, missing artefacts (added for the next vendor round) ---------------------------------------------
    def test_post_step_and_flow_end_to_end(self):
        root, d, inbox = self.make("flow", files={"compare_wire.sh": POST_SH, "FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox, "--arx-repo", str(self.repo),
                                                 "--post-step", "compare_wire.sh")
        log = (out / "harness.log").read_text(encoding="utf-8", errors="replace")
        self.assertEqual(res["run"]["exit_code"], 0, log)
        ps = res["post_steps"][0]
        self.assertEqual((ps["name"], ps["args"], ps["result"], ps["exit_code"]),
                         ("compare_wire.sh", ["source", "evidence"], "PASS", 0), log)
        self.assertEqual(ps["sha256"], sha(d / "compare_wire.sh"))
        self.assertEqual(ps["unit"], "r1-post1")
        # exactly the post-step's files: not the main script's evidence, not its worktree, not the flow's files
        self.assertEqual(sorted(o["path"] for o in ps["outputs"]),
                         ["wire/SHA256SUMS", "wire/after.json", "wire/before.json", "wire/wire.log", "wire/wire.xml"])
        for o in ps["outputs"]:
            self.assertEqual(sha(out / "artifacts" / o["path"]), o["sha256"])
        self.assertEqual(next(o for o in ps["outputs"] if o["path"] == "wire/wire.xml")["tests"], 1)
        man = (out / "POST_STEP_1_SHA256SUMS").read_text(encoding="utf-8")
        self.assertEqual(sorted(man.splitlines()), sorted(f"{o['sha256']}  {o['path']}" for o in ps["outputs"]))
        self.assertEqual(ps["outputs_manifest_sha256"], sha(out / "POST_STEP_1_SHA256SUMS"))
        rows = {m["manifest"]: m for m in res["collected"]["manifests"]}
        self.assertEqual(sorted(rows), ["SHA256SUMS", "wire/SHA256SUMS"])
        self.assertEqual((rows["wire/SHA256SUMS"]["listed"], rows["wire/SHA256SUMS"]["matching"]), (4, 4))
        # FLOW: verified by the delivery's CHECKSUMS.sha256, the test found by discovery, run as ARX-FLOW
        fl = res["flow"]
        self.assertEqual((fl["result"], fl["tests"], fl["sha256"]), ("PASS", ["tests/ha/test_flow_json.py"],
                                                                     sha(d / "FLOW.json")), log)
        self.assertTrue(fl["found_by"].startswith("discovery"))
        self.assertIn("delivery CHECKSUMS.sha256", fl["verified_by"])
        ju = {j["path"]: j for j in res["collected"]["junit"]}
        self.assertEqual((ju["arx-flow/FLOW.xml"]["tests"], ju["arx-flow/FLOW.xml"]["failures"]), (1, 0))
        self.assertTrue((out / "artifacts" / "arx-flow" / "flow.log").is_file())
        # no entry point in this delivery: the generic launcher (application before pytest, -p no:respx)
        self.assertEqual(fl["launcher"]["kind"], "wrapper")
        self.assertTrue(fl["reads_flow_json_env"])
        self.assertIn("reads ARX_FLOW_JSON", fl["coverage"]["reason"])
        self.assertIn("-p no:respx", " ".join(fl["argv"]))
        # the checkout before the post-step: recorded, clean
        cb = ps["checkout_before"]
        self.assertEqual((cb["exit_code"], cb["clean"], cb["porcelain"], cb["ignored"]), (0, True, [], []), cb)
        self.assertEqual(cb["sha256"], sha(out / "POST_STEP_1_GIT_STATUS.txt"))
        jobs = {j["name"]: j["result"] for j in res["jobs"]}
        self.assertEqual(jobs, {"full_ha": "PASS", "previous_provider": "NOT_RUN", "post:compare_wire.sh": "PASS",
                                "flow:ARX-FLOW": "PASS"})
        self.assertEqual(res["verdict"], "REVIEW")                  # isolation none: never PASS
        self.assertTrue(res["delivery_unchanged"])
        s = self.inbox_fields(out)
        self.assertIn("jobs full_ha=PASS previous_provider=NOT_RUN post:compare_wire.sh=PASS flow:ARX-FLOW=PASS", s)
        self.assertIn("post-step compare_wire.sh source,evidence PASS (exit 0", s)
        self.assertIn("; checkout before: git status --porcelain clean, POST_STEP_1_GIT_STATUS.txt " + cb["sha256"], s)
        self.assertIn("launcher generic (homeassistant imported before pytest, -p no:respx)", s)
        self.assertIn(f"5 output files, POST_STEP_1_SHA256SUMS {ps['outputs_manifest_sha256']}", s)
        self.assertIn(f"wire/wire.xml {ju['wire/wire.xml']['sha256']} (tests=1 failures=0 errors=0 skipped=0)", s)
        self.assertIn(f"vendor wire/SHA256SUMS {rows['wire/SHA256SUMS']['sha256']}: 4 listed, all present and matching", s)
        self.assertIn(f"FLOW.json {sha(d / 'FLOW.json')} verified by delivery CHECKSUMS.sha256", s)
        self.assertIn("flow ARX-FLOW=PASS (tests/ha/test_flow_json.py, found by discovery", s)
        self.assertIn(f"arx-flow/FLOW.xml {ju['arx-flow/FLOW.xml']['sha256']} tests=1", s)
        self.assertIn("## Post-steps", (out / "SUMMARY.md").read_text(encoding="utf-8"))
        self.assertFalse((root / "work" / "r1" / "box" / "evidence" / "wire" / "before-source").exists())
        self.assertFalse((root / "work" / "r1" / "box" / "evidence" / "venv").exists())     # cleaned

    def test_post_step_failure_and_its_missing_file(self):
        root, d, inbox = self.make("pass", files={"compare_wire.sh": POST_SH_MISSING_AND_FAIL})
        code, res, out = self.run_isolation_none(root, d, inbox, "--post-step", "compare_wire.sh:source,evidence")
        ps = res["post_steps"][0]
        self.assertEqual((ps["result"], ps["exit_code"]), ("FAIL", 3))
        self.assertEqual((res["verdict"], code), ("FAIL", rva.EXIT_FAIL))
        self.assertIn("job post:compare_wire.sh fail (status 3)", " ".join(res["reasons"]))
        rows = {m["manifest"]: m for m in res["collected"]["manifests"]}
        self.assertEqual(rows["wire/SHA256SUMS"]["missing"], ["wire/never.json"])
        s = self.inbox_fields(out)
        self.assertIn("post:compare_wire.sh=FAIL", s)
        self.assertIn("5 listed, 4 matching, missing [wire/never.json]", s)

    def test_main_script_missing_changed_and_odd_names(self):
        extra = ('echo "' + "0" * 64 + '  extra/VECTORS.json" >> "$evidence/SHA256SUMS"\n'
                 'echo "' + "1" * 64 + '  odd|name.json" >> "$evidence/SHA256SUMS"\n'
                 'echo changed >> "$evidence/fixtures/SOURCES.json"\n')
        root, d, inbox = self.make("pass", script=RUN_SH.replace('exit "$st"', extra + 'exit "$st"'))
        code, res, out = self.run_isolation_none(root, d, inbox)
        vs = res["collected"]["vendor_sha256sums"]
        self.assertEqual(vs["missing"], ["extra/VECTORS.json", "odd|name.json"])
        self.assertEqual(vs["changed"], ["fixtures/SOURCES.json"])
        self.assertEqual((vs["listed"], vs["matching"]), (6, 3))
        s = self.inbox_fields(out)                                    # still 5 fields: '|' in a vendor path is neutralised
        self.assertIn("6 listed, 3 matching, missing [extra/VECTORS.json, odd/name.json], "
                      "changed [fixtures/SOURCES.json]", s)
        self.assertIn("missing", (out / "SUMMARY.md").read_text(encoding="utf-8"))

    def test_missing_artefacts_turn_a_pass_into_review(self):
        res = {"run": {"exit_code": 0}, "jobs": [], "parity": {"verdict": "match"}, "isolation": {"mode": "landlock"},
               "collected": {"junit": [{"path": "a.xml", "failures": 0, "errors": 0}],
                             "manifests": [{"manifest": "SHA256SUMS", "listed": 2, "matching": 1, "missing": ["b.json"],
                                            "changed": [], "not_collectable": []}]}}
        verdict, reasons = rva.decide(res)
        self.assertEqual(verdict, "REVIEW")
        self.assertIn("missing [b.json]", " ".join(reasons))
        res["collected"]["manifests"][0].update(missing=[], matching=2)
        self.assertEqual(rva.decide(res)[0], "PASS")

    def test_post_step_and_flow_not_run_after_a_timeout(self):
        root, d, inbox = self.make("sleep", files={"compare_wire.sh": POST_SH, "FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox, "--timeout-min", "0.08", "--post-step", "compare_wire.sh",
                                                 "--flow-test", "tests/ha/test_flow_json.py")
        self.assertEqual(res["verdict"], "TIMEOUT")
        self.assertEqual((res["post_steps"][0]["result"], res["post_steps"][0]["reason"]),
                         ("NOT_RUN", "the main script timed out"))
        self.assertEqual(res["flow"]["result"], "NOT_RUN")
        s = self.inbox_fields(out)
        self.assertIn("post-step compare_wire.sh source,evidence NOT_RUN (the main script timed out)", s)

    def test_flow_without_a_test_is_not_run_with_the_reason(self):
        root, d, inbox = self.make("pass", files={"FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox)
        self.assertEqual(res["flow"]["result"], "NOT_RUN")
        self.assertIn("no pytest test for FLOW.json in the commit", res["flow"]["reason"])
        self.assertEqual(res["verdict"], "REVIEW")                   # a flow that did not run does not fail the run
        s = self.inbox_fields(out)
        self.assertIn("flow:ARX-FLOW=NOT_RUN", s)
        self.assertIn("flow ARX-FLOW=NOT_RUN (no pytest test for FLOW.json in the commit", s)
        self.assertFalse((out / "artifacts" / "arx-flow").exists())

    def test_flow_failing_test_fails_the_run(self):
        root, d, inbox = self.make("flow", files={"FLOW.json": flow_json("abort")})
        code, res, _out = self.run_isolation_none(root, d, inbox)
        self.assertEqual((res["flow"]["result"], res["flow"]["exit_code"]), ("FAIL", 1))
        self.assertEqual(res["verdict"], "FAIL")
        self.assertIn("arx-flow/FLOW.xml: 1 failure(s)", " ".join(res["reasons"]))

    def test_flow_without_the_vendor_venv(self):
        root, d, inbox = self.make("flow", script=RUN_SH.replace(VENV_LINE, ""), files={"FLOW.json": flow_json()})
        code, res, _out = self.run_isolation_none(root, d, inbox)
        self.assertEqual(res["flow"]["result"], "NOT_RUN")
        self.assertIn("no interpreter at <evidence>/venv/bin/python", res["flow"]["reason"])

    def test_flow_from_a_verified_addendum(self):
        root, d, inbox = self.make("flow")
        add = self.make_addendum(root, inbox, {"FLOW.json": flow_json(), "ACCEPTANCE.md": "# cases\n"})
        code, res, out = self.run_isolation_none(root, d, inbox, "--addendum", str(add))
        fl = res["flow"]
        self.assertEqual(fl["result"], "PASS", (out / "harness.log").read_text(encoding="utf-8", errors="replace"))
        self.assertEqual(fl["box_dir"], "addendum-1")
        self.assertIn(f"addendum addendum-rc CHECKSUMS.sha256 {sha(add / 'CHECKSUMS.sha256')} (INBOX line fake-docs)",
                      fl["verified_by"])
        self.assertTrue(res["delivery_unchanged"])
        self.assertIn("addendum addendum-rc: 3 files", " ".join(res["checks"]))
        self.assertIn("verified by addendum addendum-rc CHECKSUMS.sha256", self.inbox_fields(out))

    def test_addendum_refusals(self):
        root, d, inbox = self.make("flow")
        tampered = self.make_addendum(root, inbox, {"FLOW.json": flow_json()}, name="tampered",
                                      mutate=lambda a: (a / "FLOW.json").write_text("{}", encoding="utf-8"))
        # (its own content: an identical CHECKSUMS.sha256 would carry the sha256 the tampered one announced)
        unannounced = self.make_addendum(root, inbox, {"FLOW.json": flow_json(variant="unannounced")}, name="unannounced",
                                         announce=False)
        nested = self.make_addendum(root, inbox, {"FLOW.json": flow_json()}, name="nested",
                                    mutate=lambda a: (a / "sub").mkdir())
        for i, (folder, needle) in enumerate(((tampered, "addendum tampered: FLOW.json: sha256"),
                                              (unannounced, "addendum unannounced: no INBOX line carries"),
                                              (nested, "addendum nested: sub: sub-directories are refused"))):
            with self.subTest(needle=needle):
                code, res, _out = self.run_tool(root, d, inbox, "--verify-only", "--addendum", str(folder),
                                                run_id=f"ad{i}")
                self.assertEqual((code, res["verdict"]), (rva.EXIT_REFUSED, "REFUSED"))
                self.assertIn(needle, " ".join(res["reasons"]))

    def test_flow_test_named_by_flow_json_or_cli(self):
        root, d, inbox = self.make("flow", files={
            "FLOW.json": flow_json(pytest="tests/ha/test_flow_json.py::test_flow_json_creates_one_entry")})
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])
        self.assertEqual((res["flow"]["tests"], res["flow"]["found_by"], res["flow"]["result"], res["flow"]["reason"]),
                         (["tests/ha/test_flow_json.py::test_flow_json_creates_one_entry"], "FLOW.json pytest", "NOT_RUN",
                          "--verify-only"))
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only", "--flow-test", "tests/ha/test_nope.py",
                                        run_id="r2")
        self.assertIn("tests/ha/test_nope.py (no such file in the commit)", res["flow"]["reason"])
        root, d, inbox = self.make("flow", files={"FLOW.json": flow_json(pytest="tests/ha/../../evil.py")})
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertIn("flow test rejected", res["flow"]["reason"])
        root, d, inbox = self.make("flow", files={"FLOW.json": "[1, 2]\n"})
        code, res, _out = self.run_tool(root, d, inbox, "--verify-only")
        self.assertEqual(res["flow"]["reason"], "FLOW.json is not a JSON object")

    def test_post_step_refusals(self):
        self.assertRefused(self.make("pass"), "post-step compare_wire.sh is not a file of the delivery",
                           "--post-step", "compare_wire.sh")
        self.assertRefused(self.make("pass", files={"compare_wire.sh": POST_SH + "sudo true\n"}),
                           "compare_wire.sh uses sudo", "--post-step", "compare_wire.sh")
        root, d, inbox = self.make("pass", files={"compare_wire.sh": POST_SH})
        code, res, out = self.run_tool(root, d, inbox, "--verify-only", "--post-step", "compare_wire.sh")
        self.assertEqual(res["verdict"], "VERIFIED_NOT_RUN", res["reasons"])
        self.assertEqual((res["post_steps"][0]["result"], res["post_steps"][0]["reason"]), ("NOT_RUN", "--verify-only"))
        self.assertIn("post-step compare_wire.sh source,evidence NOT_RUN (--verify-only)", self.inbox_fields(out))

    # -- 2nd vendor round fixes (09.12 night): flow launcher, coverage by a focused group, the checkout before a post-step
    def test_post_step_records_a_dirty_checkout(self):
        # 09.12 runner run: the main script left a folder in the checkout; the post-step's clean-checkout precondition
        # exited 1 after seconds with no output. The evidence must show why.
        root, d, inbox = self.make("pass", script=run_sh_with(LEFTOVER), files={"compare_wire.sh": POST_SH})
        code, res, out = self.run_isolation_none(root, d, inbox, "--post-step", "compare_wire.sh")
        ps = res["post_steps"][0]
        self.assertEqual((ps["result"], ps["exit_code"]), ("FAIL", 4))              # "dirty checkout"
        cb = ps["checkout_before"]
        self.assertEqual((cb["exit_code"], cb["clean"], cb["entries"], cb["porcelain"]), (0, False, 1, ["?? .leftover-x/"]))
        self.assertEqual((out / "POST_STEP_1_GIT_STATUS.txt").read_text(encoding="utf-8"), "?? .leftover-x/\n")
        s = self.inbox_fields(out)
        self.assertIn("post-step compare_wire.sh source,evidence FAIL (exit 4, ", s)
        self.assertIn("checkout before: git status --porcelain 1 entries [?? .leftover-x/], POST_STEP_1_GIT_STATUS.txt", s)
        self.assertIn("    ?? .leftover-x/", (out / "SUMMARY.md").read_text(encoding="utf-8"))

    def test_flow_through_the_entry_point_the_main_script_uses(self):
        root, d, inbox = self.make("flow", script=run_sh_with(ENTRY_CALL), files={"FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox)
        fl = res["flow"]
        log = (out / "harness.log").read_text(encoding="utf-8", errors="replace")
        self.assertEqual(fl["result"], "PASS", log)
        self.assertEqual((fl["launcher"]["kind"], fl["launcher"]["script"], fl["launcher"]["args"],
                          fl["launcher"]["found_by"]),
                         ("entry", "tools/accept/run.py", ["--full-regression"], "found in run_ha_acceptance.sh"))
        self.assertIn("fake entry point: --full-regression",
                      (out / "artifacts" / "arx-flow" / "flow.log").read_text(encoding="utf-8"))
        self.assertIn("launcher tools/accept/run.py --full-regression (found in run_ha_acceptance.sh)", self.inbox_fields(out))
        self.assertIn("launcher tools/accept/run.py --full-regression", " ".join(res["checks"]))

    def test_flow_entry_declared_by_cli_or_flow_json(self):
        root, d, inbox = self.make("flow", files={"FLOW.json": flow_json(pytest_entry=["tools/accept/run.py",
                                                                                         "--full-regression"])})
        code, res, out = self.run_isolation_none(root, d, inbox)
        self.assertEqual((res["flow"]["result"], res["flow"]["launcher"]["found_by"]), ("PASS", "FLOW.json pytest_entry"))
        code, res, out = self.run_isolation_none(root, d, inbox, "--flow-entry", "tools/accept/run.py:--full-regression",
                                                 run_id="r2")
        self.assertEqual((res["flow"]["result"], res["flow"]["launcher"]["found_by"]), ("PASS", "--flow-entry"))
        # a declared entry point that is not in the commit: the flow does not run, with the reason
        code, res, out = self.run_tool(root, d, inbox, "--verify-only", "--flow-entry", "tools/nope/run.py", run_id="r3")
        self.assertEqual(res["flow"]["result"], "NOT_RUN")
        self.assertIn("flow entry point rejected: tools/nope/run.py is not a file of the commit", res["flow"]["reason"])

    def test_flow_covered_by_a_focused_group(self):
        root, d, inbox = self.make("flow", script=run_sh_with(focused_group()), files={"FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox, "--flow-test", "tests/ha/test_cfg_flow.py")
        fl = res["flow"]
        self.assertEqual(fl["result"], "COVERED", fl)
        self.assertFalse(fl["reads_flow_json_env"])
        cov = fl["coverage"]
        self.assertEqual((cov["group"], cov["junit"], cov["junit_tests"], cov["outcome"]),
                         ("CFG-FLOW", "focused/CFG-FLOW/junit.xml", 2, "passed"))
        self.assertEqual(cov["cases"], [{"node": "tests/ha/test_cfg_flow.py",
                                         "case": "tests.ha.test_cfg_flow::test_cfg_flow_hardcoded", "outcome": "passed"}])
        self.assertEqual(cov["junit_sha256"], sha(out / "artifacts" / "focused" / "CFG-FLOW" / "junit.xml"))
        self.assertNotIn("exit_code", fl)                                            # not run twice
        self.assertFalse((out / "artifacts" / "arx-flow").exists())
        self.assertEqual({j["name"]: j["result"] for j in res["jobs"]}["flow:ARX-FLOW"], "COVERED")
        self.assertEqual(res["verdict"], "REVIEW")                                   # isolation none; COVERED is no failure
        s = self.inbox_fields(out)
        self.assertIn("flow:ARX-FLOW=COVERED", s)
        self.assertIn(f"covered by focused group CFG-FLOW: focused/CFG-FLOW/junit.xml {cov['junit_sha256']} case "
                      "tests.ha.test_cfg_flow::test_cfg_flow_hardcoded passed", s)
        # --flow-always-run: run anyway
        code, res, out = self.run_isolation_none(root, d, inbox, "--flow-test", "tests/ha/test_cfg_flow.py",
                                                 "--flow-always-run", run_id="r2")
        self.assertEqual((res["flow"]["result"], res["flow"]["coverage"]),
                         ("PASS", {"covered": False, "reason": "--flow-always-run"}))
        self.assertIn("run by the harness: --flow-always-run", self.inbox_fields(out))

    def test_flow_coverage_failed_skipped_or_env_reading_test(self):
        root, d, inbox = self.make("flow", script=run_sh_with(focused_group('<failure message="boom"/>')),
                                   files={"FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox, "--flow-test", "tests/ha/test_cfg_flow.py")
        self.assertEqual((res["flow"]["result"], res["flow"]["coverage"]["outcome"]), ("FAIL", "failed"))
        self.assertEqual(res["verdict"], "FAIL")
        self.assertIn("flow:ARX-FLOW fail", " ".join(res["reasons"]))
        # skipped in the focused group: not covered, the harness runs it
        root, d, inbox = self.make("flow", script=run_sh_with(focused_group("<skipped/>")), files={"FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox, "--flow-test", "tests/ha/test_cfg_flow.py")
        self.assertEqual((res["flow"]["result"], res["flow"]["coverage"]["covered"]), ("PASS", False))
        self.assertIn("run by the harness: no focused group", self.inbox_fields(out))
        # a test that reads ARX_FLOW_JSON is always run by the harness, even when a focused group ran it
        root, d, inbox = self.make("flow", script=run_sh_with(focused_group(
            node=("tests.ha.test_flow_json", "test_flow_json_creates_one_entry"))), files={"FLOW.json": flow_json()})
        code, res, out = self.run_isolation_none(root, d, inbox)
        self.assertEqual(res["flow"]["result"], "PASS")
        self.assertIn("reads ARX_FLOW_JSON", res["flow"]["coverage"]["reason"])


class Units(unittest.TestCase):
    def test_sandbox_scripts_have_no_braced_expansion(self):
        # systemd-run substitutes ${...} inside ExecStart arguments: a braced expansion in a script handed to
        # `bash -c` is emptied before bash sees it (the flow group exited "numeric argument required")
        for text in (rva.FLOW_SCRIPT, rva.GIT_STATUS_SCRIPT, rva.FLOW_BOOTSTRAP):
            self.assertNotIn("${", text)
        self.assertNotIn("$", rva.FLOW_BOOTSTRAP)
        self.assertNotIn("%", rva.FLOW_BOOTSTRAP)

    def test_extract_job_folded_and_env(self):
        j = rva.extract_job(WORKFLOW, "home-assistant")
        self.assertEqual(j["env"], [("WISKEY_ARX_GATE", "1")])
        self.assertEqual(len(j["runs"]), 1)
        self.assertTrue(j["runs"][0].startswith("python fake_suite.py --flag-a --junitxml="))
        self.assertEqual(rva.extract_job(WORKFLOW, "tests")["runs"], ["python -m pytest -q"])

    def test_junit_doctype_refused(self):
        with tempfile.TemporaryDirectory() as t:
            p = Path(t) / "x.xml"
            p.write_text('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY b "c">]><testsuite/>', encoding="utf-8")
            with self.assertRaises(ValueError):
                rva.junit_counts(p)

    def test_build_command_landlock(self):
        argv = rva.build_command("landlock", ["bash", "run.sh"], unit="u1", run_dir=Path("/w/box"), memory_max="8G",
                                 swap_max="0", timeout_s=600, ro=[Path("/py")], rw=[Path("/w/box")], net="no-low-ports",
                                 env={"HOME": "/w/box/home"}, python_for_sandbox="/usr/bin/python3")
        s = " ".join(argv)
        self.assertEqual(argv[:3], ["systemd-run", "--user", "--wait"])
        for needle in ("MemoryMax=8G", "MemorySwapMax=0", "RuntimeMaxSec=600", "sandbox_exec.py", "--net no-low-ports",
                       "--rw /w/box", "--ro /py", "--env HOME=/w/box/home", "-- bash run.sh"):
            self.assertIn(needle, s.replace("\\", "/"))
        self.assertNotIn("sudo", argv)

    def test_build_command_system_user(self):
        argv = rva.build_command("system-user", ["bash", "run.sh"], unit="u1", run_dir=Path("/srv/x"), memory_max="8G",
                                 swap_max="0", timeout_s=600, ro=[Path("/py")], rw=[Path("/srv/x")], net="no-low-ports",
                                 env={"HOME": "/srv/x/home"}, python_for_sandbox="/usr/bin/python3",
                                 system_user="wiskeyrun")
        s = " ".join(argv).replace("\\", "/")
        for needle in ("sudo -n systemd-run --uid=wiskeyrun", "ProtectHome=tmpfs", "IPAddressDeny=any",
                       "IPAddressAllow=localhost", "NoNewPrivileges=yes", "BindPaths=/srv/x", "BindReadOnlyPaths=/py"):
            self.assertIn(needle, s)

    def test_seccomp_program_shape(self):
        orig = sandbox_exec._arch
        try:
            for arch in ("x86_64", "aarch64"):
                sandbox_exec._arch = lambda arch=arch: sandbox_exec.NR[arch]
                prog = sandbox_exec.seccomp_program()
                self.assertEqual(prog[0], (0x20, 0, 0, 4))
                self.assertEqual(prog[-1][3], sandbox_exec.RET_KILL_PROCESS)
                for i, (code, jt, jf, _k) in enumerate(prog):
                    if code in (0x15, 0x35):
                        self.assertLess(i + 1 + max(jt, jf), len(prog))
        finally:
            sandbox_exec._arch = orig

    def test_parse_post_step(self):
        self.assertEqual(rva.parse_post_step("cmp.sh"), {"name": "cmp.sh", "args": ["source", "evidence"]})
        self.assertEqual(rva.parse_post_step("cmp.sh:source,arx,evidence,python")["args"],
                         ["source", "arx", "evidence", "python"])
        for bad in ("cmp.py", "../cmp.sh", "cmp.sh:source,home", "cmp.sh:", "run_ha_acceptance.sh"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                rva.parse_post_step(bad)
        for argv in (["--post-step", "x.py"], ["--post-step", "a.sh", "--post-step", "a.sh"],
                     ["--flow-test", "tests/other/test_x.py"], ["--flow-python", "../venv/bin/python"]):
            with self.subTest(argv=argv), self.assertRaises(SystemExit):
                rva.parse_args(["d", "--inbox", "i", "--work-root", "w", *argv])

    def test_check_manifest_classifies_every_listed_file(self):
        with tempfile.TemporaryDirectory() as t:
            ev = Path(t) / "evidence"
            (ev / "sub").mkdir(parents=True)
            (ev / "sub" / "ok.txt").write_text("ok", encoding="utf-8")
            (ev / "sub" / "dir").mkdir()
            (Path(t) / "outside.txt").write_text("x", encoding="utf-8")
            lines = [f"{sha(ev / 'sub' / 'ok.txt')}  ok.txt", "0" * 64 + "  gone.txt", "0" * 64 + "  dir",
                     "0" * 64 + "  ../../outside.txt", "garbage line"]
            if os.name == "posix":
                os.symlink(ev / "sub" / "ok.txt", ev / "sub" / "link.txt")
                lines.append(f"{sha(ev / 'sub' / 'ok.txt')}  link.txt")
            (ev / "sub" / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
            row, files = rva.check_manifest(ev, ev / "sub" / "SHA256SUMS")
            self.assertEqual(row["manifest"], "sub/SHA256SUMS")
            self.assertEqual((row["listed"], row["matching"], row["missing"], row["changed"]),
                             (len(lines) - 1, 1, ["sub/gone.txt"], []))
            nc = row["not_collectable"]
            self.assertIn("sub/dir (not a regular file)", nc)
            self.assertIn("sub/../../outside.txt (outside the evidence directory)", nc)
            if os.name == "posix":
                self.assertIn("sub/link.txt (symbolic link)", nc)
            self.assertEqual([p.name for p in files], ["ok.txt"])
            self.assertIn("missing [sub/gone.txt]", rva.manifest_text(row))

    def test_discover_flow_tests(self):
        with tempfile.TemporaryDirectory() as t:
            src = Path(t)
            (src / "tests" / "ha" / "flows").mkdir(parents=True)
            (src / "tests" / "ha" / "test_other.py").write_text("def test_x(): pass\n", encoding="utf-8")
            r = rva.discover_flow_tests(src, {}, [])
            self.assertEqual(r["tests"], [])
            self.assertIn("no pytest test for FLOW.json", r["reason"])
            (src / "tests" / "ha" / "flows" / "test_cfg_flow.py").write_text("# reads FLOW.json\n", encoding="utf-8")
            (src / "tests" / "ha" / "helper.py").write_text("# FLOW.json but not a test file\n", encoding="utf-8")
            r = rva.discover_flow_tests(src, {}, [])
            self.assertEqual(r["tests"], ["tests/ha/flows/test_cfg_flow.py"])
            r = rva.discover_flow_tests(src, {"pytest": ["tests/ha/test_other.py::test_x"]}, [])
            self.assertEqual((r["tests"], r["found_by"]), (["tests/ha/test_other.py::test_x"], "FLOW.json pytest"))
            r = rva.discover_flow_tests(src, {"pytest": 5}, [])
            self.assertIn("not a node id", r["reason"])
            r = rva.discover_flow_tests(src, {"pytest": "tests/ha/test_other.py"}, ["tests/ha/flows/test_cfg_flow.py"])
            self.assertEqual(r["found_by"], "--flow-test")
            self.assertFalse(rva.discover_flow_tests(src, {}, [])["reads_flow_json_env"])
            # a test that reads ARX_FLOW_JSON (with its own default path, no literal FLOW.json) is found too
            (src / "tests" / "ha" / "flows" / "test_cfg_flow.py").unlink()
            (src / "tests" / "ha" / "test_synthetic_flow.py").write_text(
                'import os\nPATH = os.environ.get("ARX_FLOW_JSON", "fixtures/flow.json")\n', encoding="utf-8")
            r = rva.discover_flow_tests(src, {}, [])
            self.assertEqual(r["tests"], ["tests/ha/test_synthetic_flow.py"])
            self.assertTrue(r["reads_flow_json_env"])
            self.assertIn("ARX_FLOW_JSON", r["found_by"])

    def test_flow_script_passes_node_ids_as_arguments(self):
        self.assertIn('"$py" "$@"', rva.FLOW_SCRIPT)                # node ids never become script text
        self.assertIn("exit 97", rva.FLOW_SCRIPT)
        self.assertEqual(rva.FLOW_NO_PYTHON, 97)

    def test_flow_launch_args(self):
        nodes = ["tests/ha/test_a.py"]
        w = rva.flow_launch_args({"kind": "wrapper"}, "/e/arx-flow/FLOW.xml", nodes)
        self.assertEqual(w[:2], ["-c", rva.FLOW_BOOTSTRAP])
        self.assertEqual(w[2:], ["-p", "no:respx", "-p", "no:cacheprovider", "--junitxml=/e/arx-flow/FLOW.xml", "--",
                                 "tests/ha/test_a.py"])
        boot = rva.FLOW_BOOTSTRAP
        self.assertLess(boot.index("homeassistant"), boot.index("import pytest"))   # the application before pytest
        e = rva.flow_launch_args({"kind": "entry", "script": "tools/x/run.py", "args": ["--full-regression"]},
                                 "/e/arx-flow/FLOW.xml", nodes)
        self.assertEqual(e, ["tools/x/run.py", "--full-regression", "-p", "no:cacheprovider",
                             "--junitxml=/e/arx-flow/FLOW.xml", "--", "tests/ha/test_a.py"])
        # the bootstrap really starts pytest with the arguments (a stand-in pytest module, no homeassistant)
        with tempfile.TemporaryDirectory() as t:
            Path(t, "pytest.py").write_text("import sys\ndef main(a):\n    print('ARGS', a)\n    return 3\n",
                                            encoding="utf-8")
            p = subprocess.run([sys.executable, "-c", boot, "-p", "no:respx", "--", "tests/ha/test_a.py"], cwd=t,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            self.assertEqual(p.returncode, 3, p.stdout)
            self.assertIn(b"ARGS ['-p', 'no:respx', '--', 'tests/ha/test_a.py']", p.stdout)

    def test_flow_entry_from_script(self):
        vendor_like = ("#!/usr/bin/env bash\n# python tools/old/run.py --full-regression tests --junitxml=x\n"
                       "  python -m pip install '.[dev]'\n"
                       "  python tools/acc/run.py --full-regression tests \\\n    --cov=pkg --cov-report=term-missing \\\n"
                       '    --junitxml="$evidence/regression-ha.xml"\n'
                       "    python tools/acc/run.py\n"
                       "      python tools/acc/run.py --full-regression \\\n        tests/ha/test_rollback.py "
                       '--junitxml="$evidence/previous-provider.xml"\n')
        e = rva.flow_entry_from_script(vendor_like)
        self.assertEqual((e["script"], e["args"], e["commands_seen"]), ("tools/acc/run.py", ["--full-regression"], 2))
        self.assertNotIn("note", e)
        self.assertIsNone(rva.flow_entry_from_script(RUN_SH))     # fake_suite.py takes no test path: not a pytest entry
        self.assertIsNone(rva.flow_entry_from_script("python -m pytest tests --junitxml=x\n"))
        self.assertIsNone(rva.flow_entry_from_script("python ../x/run.py tests --junitxml=x\n"))
        two = rva.flow_entry_from_script("python a/run.py tests --junitxml=x\npython b/run.py --all tests --junitxml=y\n")
        self.assertEqual(two["script"], "a/run.py")
        self.assertIn("more than one entry point", two["note"])

    def test_parse_flow_entry(self):
        self.assertEqual(rva.parse_flow_entry("tools/x/run.py:--full-regression"),
                         {"script": "tools/x/run.py", "args": ["--full-regression"]})
        self.assertEqual(rva.parse_flow_entry(["run.py"]), {"script": "run.py", "args": []})
        self.assertEqual(rva.parse_flow_entry({"script": "t/run.py", "args": ["--a", "-b"]})["args"], ["--a", "-b"])
        for bad in ("/abs/run.py", "../run.py", "t/../run.py", "run.sh", "run.py:--a=1", "run.py:x", 5, [],
                    {"script": "run.py", "args": "--a"}, "run.py:--a,--b,--c,--d,--e"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                rva.parse_flow_entry(bad)
        with self.assertRaises(SystemExit):
            rva.parse_args(["d", "--inbox", "i", "--work-root", "w", "--flow-entry", "../x.py"])

    def test_node_matches(self):
        m = rva.node_matches
        self.assertTrue(m("tests/ha/test_a.py", "tests.ha.test_a", "test_x"))
        self.assertTrue(m("tests/ha/test_a.py", "tests.ha.test_a.TestK", "test_x"))
        self.assertFalse(m("tests/ha/test_a.py", "tests.ha.test_ab", "test_x"))
        self.assertTrue(m("tests/ha/test_a.py::test_x", "tests.ha.test_a", "test_x[p1]"))
        self.assertFalse(m("tests/ha/test_a.py::test_x", "tests.ha.test_a", "test_xy"))
        self.assertFalse(m("tests/ha/test_a.py::test_x[p1]", "tests.ha.test_a", "test_x[p2]"))
        self.assertTrue(m("tests/ha/test_a.py::TestK", "tests.ha.test_a.TestK", "test_y"))
        self.assertTrue(m("tests/ha/sub/test_a.py::TestK::test_y", "tests.ha.sub.test_a.TestK", "test_y"))
        self.assertFalse(m("tests/ha/sub/test_a.py::TestK::test_y", "tests.ha.sub.test_a", "test_y"))

    def test_flow_coverage_counts_focused_groups_only(self):
        case = '<testcase classname="tests.ha.test_a" name="test_x"%s</testcase>'

        def junit(p, inner="", n=1):
            p.parent.mkdir(parents=True, exist_ok=True)
            extra = "".join('<testcase classname="o" name="t%d"/>' % i for i in range(n - 1))
            p.write_text('<?xml version="1.0"?><testsuite>%s%s</testsuite>' % (case % (">" + inner), extra),
                         encoding="utf-8")
        with tempfile.TemporaryDirectory() as t:
            ev = Path(t)
            junit(ev / "full.xml", n=50)                                    # a full suite at the top: not a group
            junit(ev / "arx-flow" / "FLOW.xml")                             # the harness's own: not a group
            self.assertFalse(rva.flow_coverage(ev, ["tests/ha/test_a.py"])["covered"])
            junit(ev / "res" / "BIG" / "junit.xml", n=9)
            junit(ev / "res" / "SMALL" / "junit.xml", n=2)
            c = rva.flow_coverage(ev, ["tests/ha/test_a.py::test_x"])
            self.assertEqual((c["covered"], c["group"], c["junit"], c["outcome"], c["also_in"]),
                             (True, "SMALL", "res/SMALL/junit.xml", "passed", ["res/BIG/junit.xml"]))
            self.assertFalse(rva.flow_coverage(ev, ["tests/ha/test_a.py", "tests/ha/test_b.py"])["covered"])
            junit(ev / "res" / "SMALL" / "junit.xml", '<error message="x"/>', n=2)
            self.assertEqual(rva.flow_coverage(ev, ["tests/ha/test_a.py"])["outcome"], "failed")
            for g in ("SMALL", "BIG"):
                junit(ev / "res" / g / "junit.xml", "<skipped/>", n=2)
            self.assertFalse(rva.flow_coverage(ev, ["tests/ha/test_a.py"])["covered"])
            (ev / "res" / "BIG" / "junit.xml").write_text('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY b "c">]>'
                                                          '<testsuite/>', encoding="utf-8")
            self.assertFalse(rva.flow_coverage(ev, ["tests/ha/test_a.py"])["covered"])   # refused XML is ignored

    def test_read_git_status(self):
        with tempfile.TemporaryDirectory() as t:
            Path(t, "S.txt").write_text("?? .left/\n M a.py\n!! .cache/\n", encoding="utf-8", newline="\n")
            r = rva.read_git_status(t, "S.txt", 0)
            self.assertEqual((r["clean"], r["entries"], r["porcelain"], r["ignored"]),
                             (False, 2, ["?? .left/", " M a.py"], ["!! .cache/"]))
            self.assertIn("2 entries [?? .left/,  M a.py], ignored 1 [!! .cache/]", rva.git_status_text(r))
            Path(t, "C.txt").write_text("!! venv/\n", encoding="utf-8", newline="\n")
            c = rva.read_git_status(t, "C.txt", 0)
            self.assertTrue(c["clean"])                                     # ignored entries do not make it dirty
            Path(t, "F.txt.err").write_text("fatal: not a git repository\n", encoding="utf-8")
            f = rva.read_git_status(t, "F.txt", 128)
            self.assertIn("git status failed (exit 128: fatal: not a git repository", rva.git_status_text(f))

    def test_inbox_line_regex(self):
        m = rva.INBOX_LINE.match("2026-12-08 23:51:49 +02:00 | v | source | " + "a" * 64 + " | x/rc.21 - HEAD y")
        self.assertIsNotNone(m)
        self.assertEqual(m.group("version"), "v")


@unittest.skipUnless(sys.platform.startswith("linux") and sandbox_exec.landlock_abi() >= 4,
                     "Linux with Landlock ABI >= 4 only (the PC has no Landlock)")
class LinuxSandbox(unittest.TestCase):
    def test_probe(self):
        with tempfile.TemporaryDirectory() as rw, tempfile.TemporaryDirectory() as deny:
            res = sandbox_exec.probe(rw, deny)
            self.assertTrue(res["ok"], res)

    @unittest.skipUnless(os.environ.get("WKA_SELFTEST_SYSTEMD") == "1",
                         "starts a transient systemd --user unit; set WKA_SELFTEST_SYSTEMD=1 on an idle runner")
    def test_isolated_run_cannot_read_home(self):
        home = Path.home()
        with tempfile.TemporaryDirectory(dir=home) as t:
            box = Path(t) / "box"
            box.mkdir()
            secret = Path(t) / "outside.txt"
            secret.write_text("x")
            argv = rva.build_command("landlock", ["/bin/cat", str(secret)], unit=f"wka-selftest-{os.getpid()}",
                                     run_dir=box, memory_max="256M", swap_max="0", timeout_s=60, ro=[], rw=[box],
                                     net="no-low-ports", env={"PATH": "/usr/bin:/bin"},
                                     python_for_sandbox=sys.executable)
            p = subprocess.run(argv, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120)
            self.assertNotEqual(p.returncode, 0, p.stdout)
            self.assertIn(b"Permission denied", p.stdout)


@unittest.skipUnless(HAVE_GIT and sys.platform.startswith("linux") and os.environ.get("WKA_SELFTEST_SYSTEMD") == "1",
                     "runner only: the real isolation (systemd-run units); set WKA_SELFTEST_SYSTEMD=1 on an IDLE runner")
class RunnerIsolated(_Fixture, unittest.TestCase):
    """Post-step + FLOW group + vendor SHA256SUMS report through the REAL sandbox (landlock, and the dedicated user when
    WKA_SELFTEST_SYSTEM_USER + WKA_SELFTEST_WORK_ROOT are set). Phase 1 is skipped (--network pip-online: no PyPI needed);
    the network rules are covered by the end-to-end runs in the doc. NOT run on the PC. While a gate or Playwright runs
    they are NOT_RUN (skipped) unless WKA_SELFTEST_ALLOW_BUSY=1."""

    def run_tool(self, root, d, inbox, *extra, **kw):
        # WKA_SELFTEST_ALLOW_BUSY=1: run these small fake deliveries (1G, seconds) even while a gate / Playwright runs
        busy = ("--allow-busy",) if os.environ.get("WKA_SELFTEST_ALLOW_BUSY") == "1" else ()
        return super().run_tool(root, d, inbox, *extra, *busy, **kw)

    def check_run(self, res, out):
        if res["verdict"] == "NOT_RUN":
            self.skipTest("NOT_RUN: " + "; ".join(res["reasons"]))
        log = (out / "harness.log").read_text(encoding="utf-8", errors="replace")
        self.assertEqual(res["verdict"], "PASS", (res["reasons"], log[-4000:]))
        ps = res["post_steps"][0]
        self.assertEqual((ps["result"], ps["exit_code"]), ("PASS", 0), log[-4000:])
        self.assertEqual(sorted(o["path"] for o in ps["outputs"]),
                         ["wire/SHA256SUMS", "wire/after.json", "wire/before.json", "wire/wire.log", "wire/wire.xml"])
        self.assertEqual(res["flow"]["result"], "PASS", log[-4000:])
        self.assertEqual({j["name"]: j["result"] for j in res["jobs"]},
                         {"full_ha": "PASS", "previous_provider": "NOT_RUN", "post:compare_wire.sh": "PASS",
                          "flow:ARX-FLOW": "PASS"})
        self.assertEqual(sorted(m["manifest"] for m in res["collected"]["manifests"]), ["SHA256SUMS", "wire/SHA256SUMS"])
        self.assertTrue(all(not rva.manifest_problems(m) for m in res["collected"]["manifests"]))
        s = self.inbox_fields(out)
        self.assertIn("post:compare_wire.sh=PASS flow:ARX-FLOW=PASS", s)
        self.assertIn("flow ARX-FLOW=PASS", s)
        return log

    @unittest.skipUnless(sys.platform.startswith("linux") and sandbox_exec.landlock_abi() >= 4, "Landlock ABI >= 4 only")
    def test_post_step_and_flow_landlock(self):
        root, d, inbox = self.make("flow", files={"compare_wire.sh": POST_SH, "FLOW.json": flow_json()})
        code, res, out = self.run_tool(root, d, inbox, "--isolation", "landlock", "--network", "pip-online",
                                       "--python", sys.executable, "--arx-repo", str(self.repo), "--memory-max", "1G",
                                       "--timeout-min", "10", "--post-step", "compare_wire.sh")
        log = self.check_run(res, out)
        self.assertIn("systemd-run --user", log)
        self.assertEqual(code, rva.EXIT_PASS)

    @unittest.skipUnless(os.environ.get("WKA_SELFTEST_SYSTEM_USER") and os.environ.get("WKA_SELFTEST_WORK_ROOT"),
                         "set WKA_SELFTEST_SYSTEM_USER (e.g. wiskeyrun) and WKA_SELFTEST_WORK_ROOT (its runs/ folder)")
    def test_post_step_and_flow_system_user(self):
        root, d, inbox = self.make("flow", files={"compare_wire.sh": POST_SH, "FLOW.json": flow_json()})
        for dirpath, _dirs, files in os.walk(self.repo):          # the dedicated user reads the Arx stand-in (alternates)
            os.chmod(dirpath, 0o755)
            for f in files:
                os.chmod(os.path.join(dirpath, f), 0o644)
        work_root = Path(os.environ["WKA_SELFTEST_WORK_ROOT"])
        run_id = f"wkha-selftest-{os.getpid()}"
        self.addCleanup(lambda: rmtree(work_root / run_id) if (work_root / run_id).exists() else None)
        code, res, out = self.run_tool(root, d, inbox, "--isolation", "system-user", "--system-user",
                                       os.environ["WKA_SELFTEST_SYSTEM_USER"], "--network", "pip-online",
                                       "--python", sys.executable, "--arx-repo", str(self.repo), "--memory-max", "1G",
                                       "--timeout-min", "10", "--post-step", "compare_wire.sh", run_id=run_id,
                                       work_root=work_root)
        log = self.check_run(res, out)
        self.assertIn("--uid=" + os.environ["WKA_SELFTEST_SYSTEM_USER"], log)
        self.assertEqual(code, rva.EXIT_PASS)


if __name__ == "__main__":
    unittest.main(verbosity=2)
