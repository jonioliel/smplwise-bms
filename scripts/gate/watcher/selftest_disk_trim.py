#!/usr/bin/env python3
"""Self-test of disk_trim.py and its push_watch.py hooks (RUNNER-DISK-2600). Hermetic: fake worktrees, a fake pytest root,
a fake process table and a fake free-space reading, all inside one temp dir. Touches nothing outside it, so it is safe to run
on the runner while a gate runs, and it runs on the Windows workstation too (symlink cases are skipped where Windows refuses them).
    python3 scripts/gate/watcher/selftest_disk_trim.py        (-v for names)
"""
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import time
import types
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import disk_trim as dt

NOW = time.time()
H = 3600
ENV_KEYS = ("SW_HOME", "SW_WORK", "SW_RESULTS", "SW_BASE", "SW_PYTEST_ROOT", "SW_TRIM_LOW_GB", "SW_TRIM_REFUSE_GB",
            "SW_FAKE_PS", "SW_DISK_TRIM", "SW_DISK_PATH")


def write(p, data=b"x" * 1000):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data)


def age_tree(p, seconds):
    """Set every mtime under p (and p) to NOW - seconds."""
    t = NOW - seconds
    for root, dirs, files in os.walk(p):
        for n in dirs + files:
            q = os.path.join(root, n)
            if not os.path.islink(q):
                os.utime(q, (t, t))
    os.utime(p, (t, t))


def can_symlink(tmp):
    try:
        os.symlink(tmp, os.path.join(tmp, "probe-link"), target_is_directory=True)
        os.unlink(os.path.join(tmp, "probe-link"))
        return True
    except (OSError, NotImplementedError):
        return False


class Base(unittest.TestCase):
    def setUp(self):
        self._saved = {k: os.environ.get(k) for k in ENV_KEYS}
        for k in ENV_KEYS:
            os.environ.pop(k, None)
        self.tmp = Path(tempfile.mkdtemp(prefix="disktrim-"))
        self.home = self.tmp / "home"
        self.work = self.home / "work"
        self.res = self.home / "smplwise-results"
        self.base = self.home / "smplwisebms"
        self.pyroot = self.tmp / "pytest-of-sw"
        for d in (self.work, self.res, self.base / ".git", self.pyroot):
            d.mkdir(parents=True)
        self.cfg = dt.Cfg(home=self.home, work=self.work, results=self.res, base=self.base, pytest_root=self.pyroot)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)
        for k, v in self._saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    def worktree(self, name, age_s=3 * H, tracked_change=False):
        w = self.work / name
        (w / ".git").parent.mkdir(parents=True, exist_ok=True)
        gd = self.base / ".git" / "worktrees" / name
        write(gd / "index", b"i")
        write(gd / "HEAD", b"h")
        (w / ".git").write_text(f"gitdir: {gd}\n")
        write(w / "AGENTS.md", b"tracked")
        if tracked_change:
            write(w / "AGENTS.md", b"tracked, edited")
        write(w / "frontend" / "package.json", b"{}")
        for i in range(5):
            write(w / "frontend" / "node_modules" / f"pkg{i}" / "index.js", b"y" * 200_000)
        write(w / "node_modules" / "a" / "b.js", b"z" * 50_000)
        write(w / ".tmp_b" / "test_x0" / "data.bin", b"t" * 30_000)
        write(w / ".tmp_s1" / "f", b"t")
        write(w / ".backend_s1.log", b"log")
        if age_s:
            age_tree(w, age_s)
            age_tree(gd, age_s)
        return w

    def log_lines(self):
        try:
            return self.cfg.log.read_text().splitlines()
        except OSError:
            return []


class Worktree(Base):
    def test_after_check_trims_scratch_keeps_worktree(self):
        w = self.worktree("pilot-A", tracked_change=True)
        r = dt.trim_worktree(self.cfg, w, apply=True, procs=[])
        self.assertEqual(r["state"], "trimmed")
        for gone in ("frontend/node_modules", "node_modules", ".tmp_b", ".tmp_s1"):
            self.assertFalse((w / gone).exists(), gone)
        for kept in (".git", "AGENTS.md", "frontend/package.json", ".backend_s1.log"):
            self.assertTrue((w / kept).exists(), kept)
        self.assertEqual((w / "AGENTS.md").read_bytes(), b"tracked, edited")  # tracked change intact
        self.assertGreater(r["bytes"], 1_000_000)
        lines = self.log_lines()
        self.assertEqual(len(lines), 4, lines)
        self.assertTrue(all(" TRIM after-check ~/work/pilot-A/" in l for l in lines), lines)

    def test_dry_run_removes_nothing(self):
        w = self.worktree("pilot-A")
        r = dt.trim_worktree(self.cfg, w, apply=False, procs=[])
        self.assertEqual(r["state"], "would")
        self.assertTrue((w / "frontend" / "node_modules").is_dir())
        self.assertEqual(self.log_lines(), [])

    def test_nothing_to_trim(self):
        w = self.worktree("pilot-A")
        dt.trim_worktree(self.cfg, w, apply=True, procs=[])
        self.assertEqual(dt.trim_worktree(self.cfg, w, apply=True, procs=[])["state"], "empty")

    def test_symlinked_node_modules_is_not_followed(self):
        if not can_symlink(str(self.tmp)):
            self.skipTest("this OS refuses symlinks here")
        shared = self.base / "frontend" / "node_modules"
        write(shared / "keep.js", b"shared")
        w = self.worktree("pilot-A")
        shutil.rmtree(w / "frontend" / "node_modules")
        os.symlink(shared, w / "frontend" / "node_modules", target_is_directory=True)
        r = dt.trim_worktree(self.cfg, w, apply=True, procs=[])
        self.assertEqual(r["state"], "trimmed")
        self.assertNotIn("frontend/node_modules", r["items"])
        self.assertTrue((shared / "keep.js").exists())
        self.assertTrue(os.path.islink(w / "frontend" / "node_modules"))

    def test_busy_by_cwd_args_job(self):
        w = self.worktree("pilot-A")
        cases = {
            "cwd": [{"pid": 11, "cwd": str(w / "frontend"), "args": ["node", "tsc"]}],
            "basetemp arg": [{"pid": 12, "cwd": "/", "args": ["python", "-m", "pytest", f"--basetemp={w}/.tmp_b"]}],
            "bash -c arg": [{"pid": 13, "cwd": "/", "args": ["bash", "-c", "cd ~/work/pilot-A && npm ci"]}],
            "run_remote job": [{"pid": 14, "cwd": str(self.base), "args": ["bash", "/x/run_remote.sh", "tsc", "pilot/A"]}],
            "entry check": [{"pid": 15, "cwd": "/", "args": ["bash", "/x/branch_check.sh", "origin/pilot/A"]}],
        }
        for why, procs in cases.items():
            r = dt.trim_worktree(self.cfg, w, apply=True, procs=procs)
            self.assertEqual(r["state"], "busy", why)
            self.assertTrue((w / "frontend" / "node_modules").is_dir(), why)

    def test_not_busy_for_a_sibling_with_the_same_prefix(self):
        w = self.worktree("pilot-A")
        sib = self.worktree("pilot-AB")
        procs = [{"pid": 1, "cwd": str(sib), "args": ["bash", "/x/run_remote.sh", "spec", "pilot/AB"]}]
        self.assertEqual(dt.trim_worktree(self.cfg, w, apply=True, procs=procs)["state"], "trimmed")
        self.assertEqual(dt.trim_worktree(self.cfg, sib, apply=True, procs=procs)["state"], "busy")

    def test_refused_targets(self):
        g = self.worktree("gate-release-x")
        self.assertEqual(dt.trim_worktree(self.cfg, g, apply=True, procs=[])["state"], "refused")
        self.assertTrue((g / "frontend" / "node_modules").is_dir())
        other = self.tmp / "elsewhere" / "pilot-Z"
        write(other / ".git", b"gitdir: x")
        write(other / "node_modules" / "a", b"a")
        self.assertEqual(dt.trim_worktree(self.cfg, other, apply=True, procs=[])["why"], "not directly under the work dir")
        self.assertTrue((other / "node_modules").is_dir())
        nogit = self.work / "pilot-nogit"
        write(nogit / "node_modules" / "a", b"a")
        self.assertEqual(dt.trim_worktree(self.cfg, nogit, apply=True, procs=[])["why"], "not a git worktree")
        self.assertEqual(dt.trim_worktree(self.cfg, self.work / "main", apply=True, procs=[])["state"], "refused")

    def test_min_idle(self):
        w = self.worktree("pilot-A", age_s=10 * 60)
        self.assertEqual(dt.trim_worktree(self.cfg, w, apply=True, min_idle_s=2 * H, procs=[])["state"], "fresh")
        self.assertEqual(dt.trim_worktree(self.cfg, w, apply=True, min_idle_s=5 * 60, procs=[])["state"], "trimmed")


class Daily(Base):
    def test_daily_trims_only_idle_old_pilot_worktrees(self):
        old = self.worktree("pilot-old", age_s=3 * H)
        new = self.worktree("pilot-new", age_s=30 * 60)
        busy = self.worktree("pilot-busy", age_s=5 * H)
        gate = self.worktree("gate-old", age_s=50 * H)
        other = self.worktree("redfix-x", age_s=50 * H)
        procs = [{"pid": 7, "cwd": str(busy), "args": ["node"]}]
        res = {Path(r["path"]).name: r["state"] for r in dt.trim_all_pilots(self.cfg, apply=True, procs=procs)}
        self.assertEqual(res, {"pilot-old": "trimmed", "pilot-new": "fresh", "pilot-busy": "busy"})
        self.assertFalse((old / "frontend" / "node_modules").exists())
        for w in (new, busy, gate, other):
            self.assertTrue((w / "frontend" / "node_modules").is_dir(), w.name)
        self.assertTrue(all("TRIM daily ~/work/pilot-old/" in l for l in self.log_lines()))


class Pytest(Base):
    def mk(self, name, age_s):
        d = self.pyroot / name
        write(d / "test_a0" / "f.bin", b"p" * 10_000)
        age_tree(d, age_s)
        return d

    def test_two_hour_rule(self):
        old = self.mk("pytest-1", 3 * H)
        fresh = self.mk("pytest-3", 30 * 60)
        owned = self.mk("pytest-4", 3 * H)
        cwd = self.mk("pytest-5", 3 * H)
        current = self.mk("pytest-6", 5 * H)
        has_link = can_symlink(str(self.tmp))
        if has_link:
            os.symlink(current, self.pyroot / "pytest-current", target_is_directory=True)
        procs = [
            {"pid": 1, "start": NOW - 4 * H, "cwd": "/", "args": ["python3", "-m", "pytest", "-q", "tests/"]},  # owns pytest-4 (and 1, 5)
            {"pid": 2, "start": NOW - 60, "cwd": str(cwd / "test_a0"), "args": ["sleep", "100"]},
        ]
        res = {Path(r["path"]).name: r for r in dt.trim_pytest(self.cfg, apply=True, procs=procs, now=NOW)}
        # the long pytest started 4 h ago may own every dir newer than its start: all of them stay
        self.assertEqual(res["pytest-4"]["why"], "a live pytest is older than it")
        self.assertEqual(res["pytest-3"]["why"], "fresh")
        procs[0]["start"] = NOW - 60  # a young pytest cannot own a dir that was idle for 3 h
        res = {Path(r["path"]).name: r for r in dt.trim_pytest(self.cfg, apply=True, procs=procs, now=NOW)}
        self.assertEqual(res["pytest-1"]["state"], "trimmed")
        self.assertEqual(res["pytest-4"]["state"], "trimmed")
        self.assertEqual(res["pytest-5"]["why"], "in use")
        self.assertFalse(old.exists())
        self.assertFalse(owned.exists())
        self.assertTrue(fresh.exists() and cwd.exists())
        if has_link:
            self.assertEqual(res["pytest-6"]["why"], "pytest-current")
            self.assertTrue(current.exists() and os.path.islink(self.pyroot / "pytest-current"))
        self.assertTrue(any("TRIM pytest-tmp" in l and "pytest-1" in l for l in self.log_lines()))

    def test_missing_root(self):
        shutil.rmtree(self.pyroot)
        self.assertEqual(dt.trim_pytest(self.cfg, apply=True, procs=[]), [])


class Guard(Base):
    def seq(self, *vals):
        it = iter(vals)
        return lambda: next(it)

    def test_enough_space_does_nothing(self):
        w = self.worktree("pilot-A")
        r = dt.guard(self.cfg, free_fn=self.seq(60.0), procs=[], now=NOW)
        self.assertTrue(r["ok"])
        self.assertTrue((w / "frontend" / "node_modules").is_dir())
        self.assertEqual(self.log_lines(), [])

    def test_pressure_trims_then_allows(self):
        w = self.worktree("pilot-A", age_s=H)  # 1 h idle: under pressure 15 min is enough
        young = self.worktree("pilot-young", age_s=5 * 60)
        p = self.pyroot / "pytest-9"
        write(p / "f", b"q" * 1000)
        age_tree(p, 3 * H)
        r = dt.guard(self.cfg, free_fn=self.seq(40.0, 45.0), procs=[], now=NOW)
        self.assertTrue(r["ok"])
        self.assertGreater(r["trimmed_bytes"], 1_000_000)
        self.assertFalse((w / "frontend" / "node_modules").exists())
        self.assertFalse(p.exists())
        self.assertTrue((young / "frontend" / "node_modules").is_dir())
        log = "\n".join(self.log_lines())
        self.assertIn("PRESSURE free=40.0GB < 50GB", log)
        self.assertIn("TRIM pressure ~/work/pilot-A/", log)
        self.assertIn("PRESSURE done free=45.0GB", log)

    def test_refuses_below_20(self):
        self.worktree("pilot-A", age_s=H)
        r = dt.guard(self.cfg, free_fn=self.seq(15.0, 18.0), procs=[], now=NOW)
        self.assertFalse(r["ok"])
        self.assertIn("REFUSE free=18.0GB < 20GB", "\n".join(self.log_lines()))

    def test_thresholds_from_env(self):
        os.environ["SW_TRIM_LOW_GB"] = "100"
        os.environ["SW_TRIM_REFUSE_GB"] = "99"
        c = dt.Cfg(home=self.home, work=self.work, results=self.res, base=self.base, pytest_root=self.pyroot)
        self.assertEqual((c.low_gb, c.refuse_gb), (100.0, 99.0))
        self.assertFalse(dt.guard(c, free_fn=self.seq(95.0, 95.0), procs=[], now=NOW)["ok"])


class Maintenance(Base):
    def test_daily_once_per_24h_and_deferred_by_flag(self):
        a = self.worktree("pilot-A")
        dt.watcher_maintenance(self.cfg, defer_daily=".gate-pending", procs=[], now=NOW)
        self.assertTrue((a / "frontend" / "node_modules").is_dir())  # deferred while a gate/nightly flag is set
        self.assertIsNotNone(dt.watcher_maintenance(self.cfg, procs=[], now=NOW))
        self.assertFalse((a / "frontend" / "node_modules").exists())
        b = self.worktree("pilot-B")
        self.assertIsNone(dt.watcher_maintenance(self.cfg, procs=[], now=NOW + 3600))  # stamp is fresh
        self.assertTrue((b / "frontend" / "node_modules").is_dir())
        self.assertIsNotNone(dt.watcher_maintenance(self.cfg, procs=[], now=NOW + 25 * H))
        self.assertFalse((b / "frontend" / "node_modules").exists())
        self.assertTrue(any(l.split(" ", 1)[1].startswith("DAILY 1 pilot worktrees checked, 1 trimmed") for l in self.log_lines()))


class CliEnv(Base):
    def env(self, procs=()):
        ps = self.tmp / "ps.json"
        ps.write_text(json.dumps(list(procs)))
        os.environ.update(SW_HOME=str(self.home), SW_WORK=str(self.work), SW_RESULTS=str(self.res), SW_BASE=str(self.base),
                          SW_PYTEST_ROOT=str(self.pyroot), SW_FAKE_PS=str(ps), SW_DISK_PATH=str(self.tmp),
                          SW_TRIM_LOW_GB="0", SW_TRIM_REFUSE_GB="0")  # this machine's real free space must not matter

    def run_cli(self, *argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            rc = dt.main(list(argv))
        return rc, out.getvalue()


class Cli(CliEnv):
    def test_cli_modes(self):
        w = self.worktree("pilot-A")
        self.env()
        rc, out = self.run_cli("worktree", str(w))
        self.assertEqual(rc, 0)
        self.assertIn("would", out)
        self.assertTrue((w / "node_modules").is_dir())
        rc, out = self.run_cli("worktree", str(self.worktree("gate-x")), "--apply")
        self.assertEqual(rc, 2)
        rc, out = self.run_cli("daily", "--apply")
        self.assertEqual(rc, 0)
        self.assertFalse((w / "node_modules").exists())
        os.environ.update(SW_TRIM_LOW_GB="1e12", SW_TRIM_REFUSE_GB="1e12")
        rc, out = self.run_cli("guard", "--apply")
        self.assertEqual(rc, 4)
        self.assertFalse(json.loads(out)["ok"])
        rc, out = self.run_cli("status")
        self.assertEqual(json.loads(out)["pilot_worktrees"], 1)
        self.assertEqual(self.run_cli("bogus")[0], 2)

    def test_cli_respects_fake_ps(self):
        w = self.worktree("pilot-A")
        self.env([{"pid": 5, "etimes": 10, "cwd": str(w), "args": ["node"]}])
        _, out = self.run_cli("worktree", str(w), "--apply")
        self.assertIn("busy", out)
        self.assertTrue((w / "node_modules").is_dir())


@unittest.skipUnless(os.path.isdir("/proc/self") and hasattr(os, "getuid"), "needs Linux /proc (run it on the runner)")
class RealProcessTable(Base):
    """The real /proc reader: a live child process with its cwd in a worktree makes that worktree busy."""

    def test_live_cwd_and_args(self):
        import subprocess
        w = self.worktree("pilot-live")
        child = subprocess.Popen(["sleep", "30"], cwd=str(w / "frontend"))
        try:
            time.sleep(0.3)
            procs = dt.processes(self.cfg)
            me = [p for p in procs if p["pid"] == child.pid]
            self.assertEqual(len(me), 1)
            self.assertEqual(me[0]["args"], ["sleep", "30"])
            self.assertTrue(abs(me[0]["start"] - time.time()) < 60)
            self.assertEqual(dt.trim_worktree(self.cfg, w, apply=True)["state"], "busy")
        finally:
            child.kill()
            child.wait()
        self.assertEqual(dt.trim_worktree(self.cfg, w, apply=True)["state"], "trimmed")


class WatcherHooks(CliEnv):
    """push_watch.py: the guard runs before each check, the trim after it, and SW_DISK_TRIM=0 turns both off."""

    def load_watcher(self):
        if "fcntl" not in sys.modules:
            try:
                import fcntl  # noqa: F401
            except ImportError:  # Windows workstation
                sys.modules["fcntl"] = types.SimpleNamespace(flock=lambda *a: None, LOCK_EX=2, LOCK_NB=4, LOCK_SH=1)
        sys.modules.pop("push_watch", None)
        import push_watch as pw
        out = self.res / "watch"
        pw.RES, pw.OUT, pw.LOCKDIR = self.res, out, self.home
        pw.STATE, pw.STATUS, pw.DEBOUNCE = out / "state.json", self.res / "push_status.json", out / "debounce.json"
        pw.DEBOUNCE_S = 0
        return pw

    def fake_pass(self, pw, sha="a" * 40):
        calls = []
        refs = f"origin/pilot/A {sha} {int(time.time())}"
        pw.git = lambda *a: (0, refs if a[0] == "for-each-ref" else "")
        pw.running_remote = lambda: 0
        pw.waiting_flag = lambda: None
        pw.OUT.mkdir(parents=True, exist_ok=True)
        (pw.OUT / "disk_trim_daily.stamp").write_text("fresh")  # the daily trim ran already: only the per-check hooks act
        pw.STATE.write_text(json.dumps({"pilot/other": "b" * 40}))
        pw.DEBOUNCE.write_text(json.dumps({"pilot/A": {"sha": sha, "first": 0}}))

        def process(branch, s, old, deadline=None):
            calls.append(branch)
            return {"state": "ok"}
        pw.process = process
        import warnings
        with contextlib.redirect_stdout(io.StringIO()) as buf, warnings.catch_warnings():
            warnings.simplefilter("ignore", ResourceWarning)  # push_watch keeps its lock files open for the whole pass
            pw.main()
        return calls, json.loads(pw.STATE.read_text()), buf.getvalue()

    def test_pass_checks_then_trims(self):
        w = self.worktree("pilot-A")
        self.env()
        pw = self.load_watcher()
        calls, state, out = self.fake_pass(pw)
        self.assertEqual(calls, ["pilot/A"])
        self.assertEqual(state.get("pilot/A"), "a" * 40)
        self.assertFalse((w / "frontend" / "node_modules").exists(), out)
        self.assertIn("trimmed", out)

    def test_pass_refused_on_low_disk(self):
        w = self.worktree("pilot-A", age_s=5 * 60)
        self.env()
        os.environ.update(SW_TRIM_LOW_GB="1e12", SW_TRIM_REFUSE_GB="1e12")
        pw = self.load_watcher()
        calls, state, out = self.fake_pass(pw)
        self.assertEqual(calls, [])  # no check started
        self.assertNotIn("pilot/A", state)  # and the branch is not marked tested
        self.assertIn("no check started", out)
        self.assertIn("REFUSE", "\n".join(self.log_lines()))
        self.assertTrue((w / "frontend" / "node_modules").is_dir())  # 5 min old: younger than the 15 min pressure floor

    def test_kill_switch(self):
        w = self.worktree("pilot-A")
        self.env()
        os.environ.update(SW_DISK_TRIM="0", SW_TRIM_LOW_GB="1e12", SW_TRIM_REFUSE_GB="1e12")
        pw = self.load_watcher()
        calls, _, _ = self.fake_pass(pw)
        self.assertEqual(calls, ["pilot/A"])
        self.assertTrue((w / "frontend" / "node_modules").is_dir())
        self.assertEqual(self.log_lines(), [])


if __name__ == "__main__":
    unittest.main()
