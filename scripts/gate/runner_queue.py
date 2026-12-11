#!/usr/bin/env python3
"""RUNNER-QUEUE-2630: one heavy job at a time on the test runner - a release gate and a WisKey HA acceptance run never side by side.

On 10.12 a WisKey HA acceptance run was OOM-killed next to a release gate (15.7 GB RAM; a full gate alone takes ~13 GB). The
acceptance harness's own busy check looked for `gate*` systemd units and Playwright processes only: a gate started with nohup (no
unit) during its first minutes (lint, tsc, build - no Playwright yet) was not seen. This is the shared lock both sides take:

  lock    ~/.smplwise-runner-queue.lock (RUNNER_QUEUE_LOCK), one EXCLUSIVE flock(2); released when the holder's file is closed
          (its process ends) - a crashed holder never blocks the queue
  record  ~/.smplwise-runner-queue.json (RUNNER_QUEUE_RECORD): kind, who, what, pid, unit, since - only for the messages; the lock
          decides. /proc/locks names the holding pid even without a record.
  other   a job of the other kind that runs WITHOUT the lock (an old wrapper, a hand start) counts as busy too: an acceptance run waits
          for any release_gate.py engine (a gate, an entry check, the nightly); a gate waits for bin/run_vendor_acceptance.py

  runner_queue.py acquire --fd N --kind KIND --who TEXT [--what TEXT] [--pid P] [--unit U] [--wait SECS] [--allow-busy]
        take the lock on the caller's open file descriptor N (`exec 7>>~/.smplwise-runner-queue.lock`): the lock stays with the caller's
        open file after this helper exits (the release gate wrappers). Exit 0 = held (or --allow-busy), 3 = busy: refused / waited out.
  runner_queue.py run --kind KIND --who TEXT [--what TEXT] [--unit U] [--wait SECS] [--allow-busy] -- CMD [ARGS...]
        take the lock, run CMD (SIGTERM / SIGINT are passed on), release it; exit = CMD's exit code, 3 when busy (CMD not started).
  runner_queue.py status [--json]      who holds the queue now (exit 0 free, 3 busy); never touches the lock
  runner_queue.py release --pid P      remove the record if P wrote it (the lock itself goes with the holder's file)

Semantics: --wait 0 refuses at once with a message naming the holder; --wait SECS waits up to SECS in the queue (a line every
--say-every seconds, default 300) and then refuses. --allow-busy is the explicit override: the job starts even while the queue is
held (a loud WARNING names the holder; nothing else is skipped). Without --allow-busy a busy queue is never ignored.
Exit codes: 0 ok, 2 usage, 3 busy (the gate wrappers' "lock busy" code and the harness's "runner busy" code).
Linux: flock(2) + /proc. Elsewhere (the Windows PC) the lock is a no-op that says so; the self-test runs the logic on fakes.
Python 3.8+, standard library only. Self-test: scripts/gate/selftest_gate_mem_2630.py (part Q).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

BUSY = 3
LOCK = Path(os.environ.get("RUNNER_QUEUE_LOCK") or Path.home() / ".smplwise-runner-queue.lock")
RECORD = Path(os.environ.get("RUNNER_QUEUE_RECORD") or Path.home() / ".smplwise-runner-queue.json")
PROC = Path(os.environ.get("RUNNER_QUEUE_PROC") or "/proc")
WHY = ("a release gate and a WisKey HA acceptance run never run side by side on the runner (RUNNER-QUEUE-2630; 10.12: an acceptance "
       "run was OOM-killed next to a gate)")
# kind -> command-line patterns of the OTHER heavy jobs that count as busy even when they run without the lock
FOREIGN = {
    "gate": [r"bin/run_vendor_acceptance\.py"],
    "wiskey-accept": [r"release_gate\.py", r"release_gate2?\.sh"],
}
LABEL = {"gate": "release gate", "wiskey-accept": "WisKey HA acceptance run"}

try:
    import fcntl
except ImportError:          # Windows: no flock; the helper says so and never blocks
    fcntl = None


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def age_min(since: str | None) -> int | None:
    try:
        t = dt.datetime.fromisoformat(str(since))
    except (TypeError, ValueError):
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    return max(0, int((dt.datetime.now(dt.timezone.utc) - t).total_seconds() // 60))


def pid_alive(pid) -> bool:
    try:
        pid = int(pid)
    except (TypeError, ValueError):
        return False
    if pid <= 0:
        return False
    if os.name == "nt":
        return False         # the record is never trusted on Windows (no lock there either)
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def read_record(path: Path = None) -> dict | None:
    path = RECORD if path is None else path
    try:
        d = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return d if isinstance(d, dict) else None


def write_record(rec: dict, path: Path = None) -> None:
    path = Path(RECORD if path is None else path)
    tmp = Path(f"{path}.{os.getpid()}.tmp")
    tmp.write_text(json.dumps(rec, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def remove_record(pid=None, path: Path = None) -> bool:
    """Remove the record (only if `pid` wrote it, when given). True when removed."""
    path = Path(RECORD if path is None else path)
    rec = read_record(path)
    if rec is None:
        return False
    if pid is not None and str(rec.get("pid")) != str(pid):
        return False
    try:
        path.unlink()
        return True
    except OSError:
        return False


def lock_holder_pids(lock: Path = None, proc: Path = None) -> list[int] | None:
    """The pids /proc/locks names for an FLOCK on the lock file (dev + inode), [] when none, None without /proc/locks."""
    lock, proc = Path(LOCK if lock is None else lock), Path(PROC if proc is None else proc)
    try:
        st = os.stat(lock)
        text = (proc / "locks").read_text()
    except OSError:
        return None
    out = []
    for ln in text.splitlines():
        f = ln.split()
        if len(f) < 6 or f[1] != "FLOCK" or "->" in f[0]:
            continue
        try:
            maj, mnr, ino = f[5].split(":")
            if int(ino) == st.st_ino and int(maj, 16) == os.major(st.st_dev) and int(mnr, 16) == os.minor(st.st_dev):
                out.append(int(f[4]))
        except (ValueError, AttributeError):
            continue
    return sorted(set(out))


def proc_cmdlines(proc: Path = None) -> dict[int, tuple[int, str]]:
    """{pid: (ppid, cmdline)} of every readable process ({} without /proc)."""
    proc = Path(PROC if proc is None else proc)
    out = {}
    try:
        names = os.listdir(proc)
    except OSError:
        return out
    for n in names:
        if not n.isdigit():
            continue
        try:
            st = (proc / n / "stat").read_text()
            ppid = int(st[st.rindex(")") + 2:].split()[1])
            cmd = (proc / n / "cmdline").read_bytes().replace(b"\0", b" ").decode("utf-8", "replace").strip()
        except (OSError, ValueError, IndexError):
            continue
        if cmd:
            out[int(n)] = (ppid, cmd)
    return out


def ancestors(table: dict, pid: int) -> set[int]:
    out, p = set(), pid
    while p in table and p not in out:
        out.add(p)
        p = table[p][0]
    out.add(pid)
    return out


def foreign_jobs(kind: str, me: int | None = None, proc: Path = None) -> list[str]:
    """Heavy jobs of the OTHER kind that run (with or without the lock): 'pid N: <command>' lines. Our own ancestors never count."""
    pats = [re.compile(p) for p in FOREIGN.get(kind, [])]
    if not pats:
        return []
    table = proc_cmdlines(proc)
    mine = ancestors(table, os.getpid() if me is None else me)
    out = []
    for pid, (_, cmd) in sorted(table.items()):
        if pid in mine or "runner_queue.py" in cmd or cmd.startswith(("pgrep", "grep")):
            continue
        if any(p.search(cmd) for p in pats):
            out.append(f"pid {pid}: {cmd[:160]}")
    return out


def describe(rec: dict | None, pids: list[int] | None = None) -> str:
    """'release gate "release/2620-all" (pid 1554194, since 2026-12-11T10:17:41+00:00, 103 min)' or the bare pids."""
    if rec and (not pids or int(rec.get("pid") or 0) in pids or pid_alive(rec.get("pid"))):
        kind = str(rec.get("kind") or "?")
        bits = [f"pid {rec.get('pid')}"] + ([f"unit {rec['unit']}"] if rec.get("unit") else [])
        a = age_min(rec.get("since"))
        bits.append(f"since {rec.get('since')}" + (f", {a} min" if a is not None else ""))
        return f"{LABEL.get(kind, kind)} \"{rec.get('who') or '?'}\" ({', '.join(bits)})"
    if pids:
        return "an unknown job (no record; the lock is held by pid " + ", ".join(str(p) for p in pids) + ")"
    return "an unknown job (no record)"


def try_lock(fd: int) -> bool:
    if fcntl is None:
        return True
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except OSError:
        return False


def unlock(fd: int) -> None:
    if fcntl is not None:
        try:
            fcntl.flock(fd, fcntl.LOCK_UN)
        except OSError:
            pass


def say(msg: str) -> None:
    print(f"runner queue: {msg}", flush=True)


def acquire(fd: int, kind: str, who: str, what: str = "", pid: int | None = None, unit: str = "", wait_s: float = 0.0,
            allow_busy: bool = False, poll_s: float = 15.0, say_every_s: float = 300.0, sleep=time.sleep, clock=time.time,
            proc: Path = None, lock_path: Path = None, record_path: Path = None) -> int:
    """Take the queue on fd. 0 = held (the record is written) or --allow-busy; BUSY = refused / waited out. See the module doc."""
    pid = os.getpid() if pid is None else int(pid)
    if fcntl is None:
        say("no flock on this system (not Linux): the queue is not taken")
        return 0
    t0, last_say, first = clock(), None, True
    while True:
        busy_txt = None
        if try_lock(fd):
            others = foreign_jobs(kind, pid, proc)
            if not others:
                write_record({"kind": kind, "who": who, "what": what or who, "pid": pid, "unit": unit or None, "since": now_iso(),
                              "waited_s": int(clock() - t0)}, record_path)
                if not first:
                    say(f"free after {int((clock() - t0) // 60)} min of waiting - {LABEL.get(kind, kind)} \"{who}\" holds the runner now")
                return 0
            unlock(fd)       # we got the lock, but a job of the other kind runs without it: not free
            busy_txt = f"a {('WisKey HA acceptance run' if kind == 'gate' else 'gate engine run (gate / entry check / nightly)')} runs without the queue lock: " + "; ".join(others[:3])
        else:
            busy_txt = describe(read_record(record_path), lock_holder_pids(lock_path, proc)) + " holds the runner"
        if allow_busy:
            say(f"WARNING - --allow-busy (explicit): starting {LABEL.get(kind, kind)} \"{who}\" BESIDE the other job: {busy_txt}. "
                f"{WHY}; this run takes that OOM risk knowingly")
            return 0
        waited = clock() - t0
        if waited >= wait_s:
            how = ("waited " + f"{int(waited // 60)} min, the limit" if wait_s > 0 else "no wait asked (--wait 0)")
            say(f"REFUSED - {busy_txt}. {WHY}. Nothing was started ({how}). Wait in the queue: --wait SECS (gate: --queue-wait SECS / "
                f"GATE_QUEUE_WAIT_SECS; run_one.sh: QUEUE_WAIT=SECS); run beside it knowing the OOM risk: --allow-busy (run_one.sh: ALLOW_BUSY=1)")
            return BUSY
        if first:
            say(f"busy - {busy_txt}. {WHY}. Waiting in the queue up to {int(wait_s // 60)} min (checked every {int(poll_s)} s)")
            last_say, first = clock(), False
        elif last_say is not None and clock() - last_say >= say_every_s:
            say(f"still waiting ({int(waited // 60)} of {int(wait_s // 60)} min): {busy_txt}")
            last_say = clock()
        sleep(min(poll_s, max(0.5, wait_s - waited)))


def run_cmd(cmd: list[str], kind: str, who: str, what: str = "", unit: str = "", wait_s: float = 0.0, allow_busy: bool = False,
            poll_s: float = 15.0, say_every_s: float = 300.0) -> int:
    """`run`: take the queue on our own open file, run cmd as a child, release. The child does not inherit the lock's file."""
    LOCK.parent.mkdir(parents=True, exist_ok=True)
    f = open(LOCK, "a+")
    try:
        rc = acquire(f.fileno(), kind, who, what or " ".join(cmd)[:200], os.getpid(), unit, wait_s, allow_busy, poll_s, say_every_s)
        if rc != 0:
            return rc
        try:
            child = subprocess.Popen(cmd, close_fds=True)
        except OSError as e:
            say(f"could not start {cmd[0]}: {e}")
            return 127

        def fwd(sig, _frame):
            try:
                child.send_signal(sig)
            except OSError:
                pass
        for s in (signal.SIGTERM, signal.SIGINT):
            signal.signal(s, fwd)
        rc = child.wait()
        return rc
    finally:
        remove_record(os.getpid())
        unlock(f.fileno())
        f.close()


def status(as_json: bool = False) -> int:
    pids = lock_holder_pids()
    rec = read_record()
    held = bool(pids) if pids is not None else (rec is not None and pid_alive(rec.get("pid")))
    d = {"held": held, "holder_pids": pids, "record": rec,
         "foreign_for_gate": foreign_jobs("gate"), "foreign_for_wiskey_accept": foreign_jobs("wiskey-accept")}
    if as_json:
        print(json.dumps(d, ensure_ascii=False, indent=1))
    elif held:
        say(f"BUSY - {describe(rec, pids)} holds the runner")
    else:
        say("free" + (" (a stale record of a finished job is left: " + describe(rec) + ")" if rec else ""))
        for k, v in (("a gate would wait for", d["foreign_for_gate"]), ("an acceptance run would wait for", d["foreign_for_wiskey_accept"])):
            if v:
                say(f"  but {k}: " + "; ".join(v[:3]))
    return BUSY if held else 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("acquire", "run"):
        p = sub.add_parser(name)
        p.add_argument("--kind", required=True, help="gate | wiskey-accept (another word is a heavy job without foreign patterns)")
        p.add_argument("--who", required=True)
        p.add_argument("--what", default="")
        p.add_argument("--unit", default="", help="the systemd unit the job runs in (for the messages)")
        p.add_argument("--wait", type=float, default=0.0, help="seconds to wait in the queue (0 = refuse at once)")
        p.add_argument("--allow-busy", action="store_true", help="explicit: start even while the queue is held (WARNING)")
        p.add_argument("--poll", type=float, default=15.0)
        p.add_argument("--say-every", type=float, default=300.0)
        if name == "acquire":
            p.add_argument("--fd", type=int, required=True, help="the caller's open file descriptor of the lock file")
            p.add_argument("--pid", type=int, default=None, help="the holder's pid for the record (the wrapper's $$)")
        else:
            p.add_argument("command", nargs=argparse.REMAINDER, help="-- CMD [ARGS...]")
    st = sub.add_parser("status")
    st.add_argument("--json", action="store_true")
    rl = sub.add_parser("release")
    rl.add_argument("--pid", type=int, required=True)
    a = ap.parse_args(argv)
    if a.cmd == "acquire":
        return acquire(a.fd, a.kind, a.who, a.what, a.pid, a.unit, a.wait, a.allow_busy, a.poll, a.say_every)
    if a.cmd == "run":
        cmd = list(a.command)
        if cmd and cmd[0] == "--":
            cmd = cmd[1:]
        if not cmd:
            ap.error("run needs -- CMD [ARGS...]")
        return run_cmd(cmd, a.kind, a.who, a.what, a.unit, a.wait, a.allow_busy, a.poll, a.say_every)
    if a.cmd == "status":
        return status(a.json)
    remove_record(a.pid)
    return 0


if __name__ == "__main__":
    sys.exit(main())
