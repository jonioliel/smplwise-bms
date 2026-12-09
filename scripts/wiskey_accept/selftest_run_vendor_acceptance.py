#!/usr/bin/env python3
"""Self-test of WISKEY-HA-ACCEPT-2600 (docs/changes/WISKEY-HA-ACCEPT-2600.md): run_vendor_acceptance.py on FAKE deliveries.

A fake vendor repository (a 3-test "suite" in stdlib Python, a workflow file, a run_ha_acceptance.sh) is built in a temp
directory, bundled, check-summed and announced in a fake INBOX.md. No network, no runner, no vendor code.

  python scripts/wiskey_accept/selftest_run_vendor_acceptance.py      (or: python -m pytest that file)

Runs on the Windows PC and on Linux. Needs git and bash (Git for Windows' bash on the PC). Skipped with a reason:
  - the Landlock/seccomp sandbox probe: Linux with Landlock only;
  - the full isolated run (systemd-run --user + sandbox): only on Linux when WKA_SELFTEST_SYSTEMD=1 (it starts a transient
    user unit, so it is not run while the runner is busy).
The PC therefore covers every check, refusal, unpack, parity, collection, verdict and output path with --isolation none
(the test-only mode, which can never yield PASS).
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


@unittest.skipUnless(HAVE_GIT, "git is not installed")
class FakeDeliveries(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="wka_selftest_"))
        cls.repo = cls.tmp / "vendor-repo"
        cls.repo.mkdir()
        run_git(["init", "-q", "-b", "main"], cls.repo)
        (cls.repo / ".github" / "workflows").mkdir(parents=True)
        (cls.repo / ".github" / "workflows" / "tests.yml").write_text(WORKFLOW, encoding="utf-8", newline="\n")
        (cls.repo / "fake_suite.py").write_text(FAKE_SUITE, encoding="utf-8", newline="\n")
        (cls.repo / "mode.txt").write_text("pass\n", encoding="utf-8", newline="\n")
        run_git(["add", "-A"], cls.repo)
        run_git(["commit", "-q", "-m", "base"], cls.repo)
        cls.base_commit = run_git(["rev-parse", "HEAD"], cls.repo)
        run_git(["tag", "v0.0.1-frozen"], cls.repo)
        cls.commits = {}
        for mode in ("pass", "fail", "sleep"):
            run_git(["checkout", "-q", "-B", f"rc-{mode}", cls.base_commit], cls.repo)
            (cls.repo / "mode.txt").write_text(mode + "\n", encoding="utf-8", newline="\n")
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
             with_copy=True, mutate=None):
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

    def run_tool(self, root, d, inbox, *extra, run_id="r1"):
        args = [str(d), "--inbox", str(inbox), "--work-root", str(root / "work"), "--run-id", run_id,
                "--delivery-name", d.parent.name + "/" + d.name] + list(extra)
        code = rva.main(args)
        out = root / "work" / run_id / "result"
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
        self.assertEqual(res["collected"]["vendor_sha256sums"], {"checked": 4, "mismatch": []})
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


class Units(unittest.TestCase):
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


if __name__ == "__main__":
    unittest.main(verbosity=2)
