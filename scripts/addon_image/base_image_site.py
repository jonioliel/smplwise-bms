#!/usr/bin/env python3
"""BASE-IMAGE-2820: the new base beside the old one on a database of the size of a real site, and the way back. Everything in it is invented.

    python3 scripts/addon_image/base_image_site.py --out DIR                             the images wt-base-image:old and wt-base-image:amd64
    python3 scripts/addon_image/base_image_site.py --out DIR --old-python P --new-python P     two interpreters of this machine, without a container

`base_image_compare.sh` calls it after it built the old image. The release is the same on both sides, only the base differs, so every answer has to
be the same.

  seed     by the old base: the installation of `scripts/upgrade_proof.py` (107 electricity meters with 150 days of readings, water meters, bills in
           every state with their files, residents, units, users), and over it --days of measurements every five minutes and --audit lines of the log
  same     both bases read it: every bill, every kept file byte for byte, the lists, the meters
  forward  the new base starts on it (no row changes) and writes: the waiting bills are issued, readings of the meters, a ticket
  back     the old base starts on what the new one wrote: every row of every table is there with its values, the databases are whole, every answer is
           the same; then the old base writes too, and the new one reads that
  cost     --rounds starts of the program itself on each base, in turns, on a copy of the full database: the seconds to /healthz, the memory at rest,
           the most it took while bills are drawn, and the memory of a video export's ffmpeg (an invented H.265 recording, the export's copy and AAC).
           The middle one of each is compared, and MORE THAN THE LIMIT FAILS: memory --max-memory percent (15), start --max-start percent (20)
           when it is also more than a second. What was not measured fails as well

Exit 0 = everything passed, 1 = something failed, 2 = usage or a gate is running."""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import shutil
import sqlite3
import statistics
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
SCRIPTS = HERE.parent
BACKEND = SCRIPTS.parent / "smplwise_vms" / "backend"
API = "/api/v1"
FED = (30, 40, 61)  # the meters that get readings from each base
COSTS = (("start_s", "seconds to the first answer"), ("rest_mb", "memory at rest, MB"), ("peak_mb", "most memory while bills are drawn, MB"), ("export_mb", "memory of a video export, MB"))


def proof() -> Any:
    """scripts/upgrade_proof.py: the seed, the digests of the tables and the writes are its own."""
    sys.path.insert(0, str(SCRIPTS))
    try:
        import upgrade_proof
    finally:
        sys.path.remove(str(SCRIPTS))
    return upgrade_proof


# ---------------------------------------------------------------- the judgement (no container, no product code)

def cost_findings(old: list[dict[str, Any]], new: list[dict[str, Any]], max_memory: float, max_start: float) -> tuple[list[str], list[str]]:
    """(what is said, what fails) of the rounds of both bases, one dict of COSTS each. None = it was not measured, which fails."""
    said, bad = [], []
    for key, what in COSTS:
        limit, slack = (max_start, 1.0) if key == "start_s" else (max_memory, 0.0)
        a, b = ([r.get(key) for r in side] for side in (old, new))
        if not a or not b or None in a or None in b:
            bad.append(f"{what}: not measured (old {a}, new {b})")
            continue
        x, y = statistics.median(a), statistics.median(b)
        more = (y - x) / x * 100 if x else float("inf")
        line = f"{what}: old {x:.1f}, new {y:.1f} ({more:+.0f}%, limit +{limit:.0f}%); all rounds: old {a}, new {b}"
        said.append(line)
        if more > limit and y - x > slack:
            bad.append(line)
    return said, bad


def unlike(a: Any, b: Any, at: str = "") -> list[str]:
    """Where two answers differ, the first ten places."""
    if isinstance(a, dict) and isinstance(b, dict):
        out = [x for k in sorted(set(a) | set(b)) for x in (unlike(a[k], b[k], f"{at}/{k}") if k in a and k in b else [f"{at}/{k}: only in {'the first' if k in a else 'the second'}"])]
    elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        out = [x for i, (v, w) in enumerate(zip(a, b, strict=True)) for x in unlike(v, w, f"{at}/{i}")]
    else:
        out = [] if a == b else [f"{at}: {str(a)[:80]} | {str(b)[:80]}"]
    return out[:10]


def broken(facts: dict[str, Any]) -> list[str]:
    return [f"{n}: integrity {d['integrity']}, {d['fk']} dangling references" for n, d in facts.items() if d["integrity"] != "ok" or d["fk"]]


# ---------------------------------------------------------------- inside a base: the product's own code

def child_grow(data: Path, out: Path) -> None:
    """Over the seed: measurements every five minutes for SW_SITE_DAYS days in all (the seed has the last three), and SW_SITE_AUDIT lines of the log."""
    from smplwise import config
    from smplwise.services import meter_history

    meters = json.loads(os.environ["SW_PROOF_SEED"])["meters"]
    ms = meter_history.store_for(config.load_settings())
    end = int(time.time()) // 300 * 300 - 3 * 86400
    for day in range(int(os.environ["SW_SITE_DAYS"]) - 3, 0, -1):
        base = end - day * 86400
        ms.add([(m, base + 300 * s, {"p": 4000 + 10 * i + (s + day) % 97, "u1": 2300 + s % 9, "i1": 1800 + i, "f": 950 - i % 5}) for s in range(288) for i, m in enumerate(meters)])
    conn = sqlite3.connect(data / "measure.db")
    with conn:
        conn.execute("DELETE FROM meta WHERE key = 'hours_done'")  # the seed summed up its three days: begin again from the first
    ms.roll(time.time())
    with sqlite3.connect(data / proof().FILES[0]) as db:
        now, n = dt.datetime.now(dt.timezone.utc), int(os.environ["SW_SITE_AUDIT"])
        db.executemany("INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, details_json) VALUES (?, 'dev-user1', 'user1', 'camera.live', 'camera', ?, 'allowed', ?)",
                       (((now - dt.timedelta(seconds=40 * (n - i))).strftime("%Y-%m-%dT%H:%M:%SZ"), f"camera-{i % 64}", json.dumps({"profile": "sub", "n": i})) for i in range(n)))
    out.write_text(json.dumps({"measurements": conn.execute("SELECT COUNT(*) FROM detail").fetchone()[0], "hours": conn.execute("SELECT COUNT(*) FROM hours").fetchone()[0],
                               "mb": {p.name: round(p.stat().st_size / 1e6) for p in data.glob("*.db")}}))


def child_facts(data: Path, out: Path) -> None:
    out.write_text(json.dumps({"python": sys.version.split()[0], "sqlite": sqlite3.sqlite_version, "facts": proof().facts(data)}))


def child_read(data: Path, out: Path) -> None:
    """Every bill as the office reads it, the files that were kept, the lists, the tickets, and the meters that were fed."""
    up = proof()
    conn = sqlite3.connect(data / up.FILES[0])
    kept = [r[0] for r in conn.execute("SELECT id FROM energy_bills WHERE pdf_path IS NOT NULL AND state <> 'void' ORDER BY id")]
    c = up._app(data)
    from smplwise.services import energy_limits

    energy_limits.take_pdf = lambda *_: None  # type: ignore[assignment]  # the limit of a person's renders in a minute is not what is compared here
    got: dict[str, Any] = {"bills": {}, "files": {}, "lists": {}, "meters": {}}
    for base, table in ((f"{API}/energy", "energy_bills"), (f"{API}/infra/water", "water_bills")):
        got["lists"][table] = up._ok(c.get(f"{base}/bills"))
        for (bid,) in conn.execute(f"SELECT id FROM {table} ORDER BY id").fetchall():
            got["bills"][bid] = up._plain(up._ok(c.get(f"{base}/bills/{bid}")))
    for bid in kept:
        r = c.get(f"{API}/energy/bills/{bid}/pdf")
        got["files"][bid] = [r.status_code, hashlib.sha256(r.content).hexdigest()]
    ids = json.loads(os.environ["SW_PROOF_SEED"])["meters"]
    for i in FED:
        m = up._ok(c.get(f"{API}/energy/meters/{ids[i]}"))
        got["meters"][str(i)] = {k: m[k] for k in ("display_name", "ratio", "month_kwh", "last_reading_kwh", "status")}
    r = c.get(f"{API}/tickets", params={"scope": "all", "status": "all"})
    got["tickets"] = sorted([t["id"], t["title"]] for t in r.json()["items"]) if r.status_code == 200 else r.status_code  # 404 while the module is off
    out.write_text(json.dumps(got, ensure_ascii=False), encoding="utf-8")


def child_ticket(data: Path, out: Path) -> None:
    up = proof()
    c = up._app(data)
    up._ok(c.patch(f"{API}/settings", json={"tickets.enabled": True}))
    title = os.environ["SW_SITE_TITLE"]
    dep = next(d for d in up._ok(c.get(f"{API}/tickets/meta"))["departments"] if d["can_create"])
    t = up._ok(c.post(f"{API}/tickets", json={"department_id": dep["id"], "title": title, "description": "Written by the comparison of the two bases", "client_request_id": title.lower().replace(" ", "-")}), 201)
    out.write_text(json.dumps({"id": t["id"], "title": title}))


def _memory(me: int) -> float | None:
    """The memory of every process that `me` started, in MB: what several of them share is counted once (Pss)."""
    parent: dict[int, int] = {}
    for p in Path("/proc").glob("[0-9]*"):
        try:
            parent[int(p.name)] = int((p / "stat").read_text().rsplit(")", 1)[1].split()[1])
        except (OSError, IndexError, ValueError):
            continue
    total = 0
    for pid in parent:
        up, seen = parent[pid], 0
        while up not in (0, me) and seen < 50:
            up, seen = parent.get(up, 0), seen + 1
        if up != me:
            continue
        try:
            total += next(int(x.split()[1]) for x in Path(f"/proc/{pid}/smaps_rollup").read_text().splitlines() if x.startswith("Pss:"))
        except (OSError, StopIteration):
            continue
    return round(total / 1024, 1) if total else None


def _export_memory(tmp: Path) -> float | None:
    """What ffmpeg takes for the export of a recording: the video copied, the sound to AAC (services/exports.py). None = it could not be measured."""
    if not shutil.which("ffmpeg") or not hasattr(os, "wait4"):
        return None
    ff = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y"]
    rec, mp4 = tmp / "rec.ts", tmp / "export.mp4"
    made = subprocess.run([*ff, "-f", "lavfi", "-i", "testsrc=size=1280x720:rate=25", "-f", "lavfi", "-i", "sine=frequency=1000:sample_rate=8000", "-t", "60", "-pix_fmt", "yuv420p", "-c:v", "libx265",
                           "-preset", "ultrafast", "-x265-params", "log-level=error", "-c:a", "aac", "-ar", "8000", "-f", "mpegts", str(rec)], check=False)
    if made.returncode:
        return None
    p = subprocess.Popen([*ff, "-f", "mpegts", "-i", str(rec), "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "copy", "-c:a", "aac", "-ar", "8000", "-b:a", "32k", "-movflags", "+faststart", str(mp4)])
    _, status, used = os.wait4(p.pid, 0)  # type: ignore[attr-defined]
    p.returncode = status
    ok = status == 0 and mp4.stat().st_size > 0
    rec.unlink()
    mp4.unlink(missing_ok=True)
    return round(used.ru_maxrss / 1024, 1) if ok else None


def child_cost(data: Path, out: Path) -> None:
    """The program itself on the full database: its start, its memory at rest, the most it takes while bills are drawn, and a video export's ffmpeg."""
    root = f"http://127.0.0.1:{os.environ['SW_PORT']}"
    seed = json.loads(os.environ["SW_PROOF_SEED"])

    def ask(path: str, wait: float = 180) -> int:
        try:
            with urllib.request.urlopen(urllib.request.Request(root + path, headers={"X-SW-Dev-User": "admin"}), timeout=wait) as r:
                r.read()
                return int(r.status)
        except urllib.error.HTTPError as e:
            return e.code
        except OSError:
            return 0
    export = _export_memory(data)
    t0 = time.monotonic()
    p = subprocess.Popen([sys.executable, "-m", "smplwise"], env=os.environ.copy())
    try:
        up = False
        while not up and time.monotonic() - t0 < 300 and p.poll() is None:
            up = ask("/healthz", 3) == 200
            if not up:
                time.sleep(0.1)
        took = round(time.monotonic() - t0, 2)
        time.sleep(float(os.environ["SW_SITE_REST_S"]) if up else 0)
        rest = _memory(os.getpid()) if up else None
        peak, busy = [rest or 0.0], threading.Event()

        def watch() -> None:
            while not busy.wait(0.3):
                peak[0] = max(peak[0], _memory(os.getpid()) or 0.0)
        t = threading.Thread(target=watch, daemon=True)
        t.start()
        fresh = [b for b in seed["sealed"] if b not in seed["with_pdf"]][:5]
        answers = {path: ask(path) for path in (f"{API}/me", f"{API}/energy/meters", f"{API}/energy/bills", f"{API}/infra/water/bills", *(f"{API}/energy/bills/{b}/pdf" for b in fresh))} if up else {}
        busy.set()
        t.join(10)
        ok = bool(answers) and p.poll() is None and all(v == 200 for v in answers.values())
    finally:
        p.terminate()
        try:
            p.wait(60)
        except subprocess.TimeoutExpired:
            p.kill()
    out.write_text(json.dumps({"python": sys.version.split()[0], "ok": ok, "start_s": took if up else None, "rest_mb": rest, "peak_mb": peak[0] or None, "export_mb": export, "answers": answers}))


CHILDREN = {"grow": child_grow, "facts": child_facts, "read": child_read, "ticket": child_ticket, "cost": child_cost}


# ---------------------------------------------------------------- the parent

class Site:
    def __init__(self, out: Path, bases: dict[str, str], container: bool) -> None:
        self.out, self.bases, self.container = out, bases, container
        self.failed: list[str] = []
        self.seed = "{}"

    def check(self, bad: Any, text: str, good: str = "") -> None:
        more = json.dumps(bad, ensure_ascii=False)[:3000] if bad else good
        print(f"{'FAIL' if bad else 'PASS'} {text}{': ' + more if more else ''}", flush=True)
        if bad:
            self.failed.append(text)

    def run(self, base: str, script: str, what: str, data: str, name: str, timeout: int = 3000, workers: bool = False, **more: str) -> Any:
        result, log, given = self.out / f"{name}.json", self.out / f"{name}.log", self.out / "env.list"
        result.unlink(missing_ok=True)
        env = {**({} if workers else {f"SW_{w}": "0" for w in proof().WORKERS}), "SW_DATA_DIR": str(self.out / data), "SW_DEV_USER": "admin", "SW_MODE": "ha_only", "SW_OPTIONS_FILE": str(self.out / "none.json"),
               "SW_BOOTSTRAP_ADMIN": "admin", "SW_BILL_PDF_FALLBACK_S": "60", "SW_BILL_PDF_TIMEOUT_S": "120", "SW_HOST": "127.0.0.1", "SW_PORT": "8099", "SW_LOG_LEVEL": "warning",
               "SW_SITE_REST_S": "30", "PYTHONUTF8": "1", "PYTHONDONTWRITEBYTECODE": "1", "SW_PROOF_SEED": self.seed, **more}
        args = [str(SCRIPTS / script), "--child", what, "--data", str(self.out / data), "--out", str(result)]
        full = None
        if self.container:
            given.write_text("".join(f"{k}={v}\n" for k, v in {**env, "HOME": "/tmp", "PYTHONPATH": "/app"}.items()), encoding="utf-8")
            cmd = ["docker", "run", "--rm", "--network", "none", "--user", f"{os.getuid()}:{os.getgid()}", "--env-file", str(given), "-v", f"{SCRIPTS}:{SCRIPTS}:ro",  # type: ignore[attr-defined]
                   "-v", f"{self.out}:{self.out}", "-w", "/app", "--entrypoint", "python3", self.bases[base], *args]
        else:
            cmd = [self.bases[base], *args]
            full = {**{k: v for k, v in os.environ.items() if not k.startswith(("SW_", "NVR_", "HA_", "SUPERVISOR"))}, "PYTHONPATH": str(BACKEND), **env}
        with open(log, "wb") as f:
            p = subprocess.run(cmd, env=full, cwd=self.out, stdout=f, stderr=subprocess.STDOUT, timeout=timeout)
        if p.returncode or not result.exists():
            raise RuntimeError(f"{what} on the {base} base ended with {p.returncode}: {log.read_text(encoding='utf-8', errors='replace')[-2500:]}")
        return json.loads(result.read_text(encoding="utf-8"))

    def own(self, base: str, what: str, data: str, name: str, **more: Any) -> Any:
        return self.run(base, f"{HERE.name}/{Path(__file__).name}", what, data, name, **more)

    def load(self, name: str) -> Any:
        return json.loads((self.out / f"{name}.json").read_text(encoding="utf-8"))

    def drop(self, *names: str) -> None:
        for n in names:
            shutil.rmtree(self.out / n, ignore_errors=True)

    def copy(self, src: str, dst: str) -> str:
        self.drop(dst)
        shutil.copytree(self.out / src, self.out / dst)
        return dst

    def feed(self, base: str, data: str, after: int, name: str) -> Any:
        """Two readings a minute apart for each of FED, `after` seconds past the last one of the seed, at 240 W."""
        return self.run(base, "upgrade_proof.py", "feed", data, name, SW_PROOF_MARKS=str(self.out / "marks.json"),
                        SW_PROOF_FEED=json.dumps({str(i): [[s, s // 15] for s in (after, after + 60)] for i in FED}))


def moved(a: dict[str, Any], b: dict[str, Any]) -> list[str]:
    """Rows or values that are not the same, but for what every start writes by itself."""
    up = proof()
    return [x for x in up.differences(a, b) if x.split(":")[0] not in up.OWN]


def step_seed(s: Site, a: argparse.Namespace) -> None:
    s.drop("base")
    (s.out / "base").mkdir()
    s.seed = json.dumps(s.run("old", "upgrade_proof.py", "seed", "base", "seed"))
    grown = s.own("old", "grow", "base", "grow", SW_SITE_DAYS=str(a.days), SW_SITE_AUDIT=str(a.audit))
    s.own("old", "read", "base", "settle")  # the old base's own next start: what it settles is settled before the comparison
    f = s.own("old", "facts", "base", "facts-base")["facts"]
    print("     rows", {n: sum(t["rows"] for t in d["tables"].values()) for n, d in f.items()}, grown, flush=True)
    s.check(broken(f), "the database is whole before anything is compared")


def step_same(s: Site, a: argparse.Namespace) -> None:
    old = s.own("old", "read", s.copy("base", "a"), "read-old")
    new = s.own("new", "read", s.copy("base", "b"), "read-new")
    s.check(unlike(old, new), "both bases read the same", f"{len(old['bills'])} bills, {len(old['files'])} kept files byte for byte")
    s.check({k: v[0] for k, v in old["files"].items() if v[0] != 200} or ([] if old["files"] else ["no file was compared"]), "the kept files are there")
    s.drop("a", "b")


def step_forward(s: Site, a: argparse.Namespace) -> None:
    s.copy("base", "site")
    (s.out / "marks.json").unlink(missing_ok=True)
    s.own("new", "read", "site", "read-first")
    s.check(moved(s.load("facts-base")["facts"], s.own("new", "facts", "site", "facts-first")["facts"]), "the start of the new base changes no row")
    issued = s.run("new", "upgrade_proof.py", "issue", "site", "issued")
    fell = {k: v for k, v in issued["bills"].items() if not isinstance(v, dict)}
    s.check(fell or ([] if issued["bills"] and issued["numbers"] == issued["different numbers"] else {k: v for k, v in issued.items() if k != "bills"}),
            "the new base issues bills, no number twice", f"{len(issued['bills'])} new bills")
    fed = s.feed("new", "site", 60, "fed-new")
    s.check([] if all(v["wh_since"] > 0 for v in fed.values()) else fed, "the new base takes readings of the meters")
    s.own("new", "ticket", "site", "ticket-new", SW_SITE_TITLE="From the new base")


def step_back(s: Site, a: argparse.Namespace) -> None:
    wrote = s.own("new", "read", "site", "read-wrote")
    f1 = s.own("new", "facts", "site", "facts-wrote")["facts"]
    back = s.own("old", "read", "site", "read-back")
    s.check(unlike(wrote, back), "the old base reads what the new one wrote", f"{len(back['bills'])} bills, {len(back['files'])} kept files, the meters, the tickets")
    f2 = s.own("old", "facts", "site", "facts-back")["facts"]
    s.check(moved(f1, f2), "the old base's start keeps every row and value")
    s.check(broken(f2), "the databases are whole on the old base")
    mine = s.load("ticket-new")
    s.check([] if isinstance(back["tickets"], list) and [mine["id"], mine["title"]] in back["tickets"] else {"tickets": back["tickets"]}, "the ticket of the new base is there on the old one")
    was = s.load("fed-new")
    fed = s.feed("old", "site", 240, "fed-old")
    s.check([] if all(v["wh_since"] > was[k]["wh_since"] for k, v in fed.items()) else {"before": was, "after": fed}, "the old base goes on taking readings")
    s.own("old", "ticket", "site", "ticket-old", SW_SITE_TITLE="From the old base")
    last_old, last_new = s.own("old", "read", "site", "read-last-old"), s.own("new", "read", "site", "read-last-new")
    s.check(unlike(last_old, last_new), "and the new base reads what the old one wrote after it")
    s.check(broken(s.own("new", "facts", "site", "facts-last")["facts"]), "the databases are whole at the end")
    s.drop("site")


def step_cost(s: Site, a: argparse.Namespace) -> None:
    got: dict[str, list[dict[str, Any]]] = {"old": [], "new": []}
    for n in range(a.rounds):
        for base in ("old", "new") if n % 2 == 0 else ("new", "old"):  # neither is always the one with the warm disk
            r = s.own(base, "cost", s.copy("base", "c"), f"cost-{base}-{n}", workers=True)
            s.check([] if r["ok"] else r["answers"] or "it did not start", f"round {n + 1}, the {base} base answers", f"python {r['python']}")
            got[base].append(r)
    s.drop("c")
    said, bad = cost_findings(got["old"], got["new"], a.max_memory, a.max_start)
    print("\n".join("     " + x for x in said), flush=True)
    s.check(bad, "the new base takes no more than the limits")


STEPS = {"seed": step_seed, "same": step_same, "forward": step_forward, "back": step_back, "cost": step_cost}


def gate_running() -> bool:
    if (Path.home() / ".gate-pending").exists():
        return True
    try:
        return bool(json.loads((Path.home() / "smplwise-results" / "gate_status.json").read_text(encoding="utf-8")).get("state") == "running")
    except (OSError, ValueError):
        return False


def main() -> int:
    ap = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--old", default="wt-base-image:old")
    ap.add_argument("--new", default="wt-base-image:amd64")
    ap.add_argument("--old-python")
    ap.add_argument("--new-python")
    ap.add_argument("--steps", default=",".join(STEPS))
    ap.add_argument("--days", type=int, default=90, help="days of measurements every five minutes: 90 is what a site keeps")
    ap.add_argument("--audit", type=int, default=200_000)
    ap.add_argument("--rounds", type=int, default=5)
    ap.add_argument("--max-memory", type=float, default=15)
    ap.add_argument("--max-start", type=float, default=20)
    ap.add_argument("--child")
    ap.add_argument("--data", type=Path)
    a = ap.parse_args()
    if a.child:
        sys.path[:] = [x for x in sys.path if Path(x or ".").resolve() != HERE]
        CHILDREN[a.child](a.data, a.out)
        return 0
    if bool(a.old_python) != bool(a.new_python) or any(x not in STEPS for x in a.steps.split(",")):
        ap.error("both --old-python and --new-python or none of them, and steps out of " + ", ".join(STEPS))
    if gate_running():
        print("BASE_IMAGE_SITE: REFUSED - a release gate is running or pending")
        return 2
    a.out.mkdir(parents=True, exist_ok=True)
    s = Site(a.out.resolve(), {"old": a.old_python or a.old, "new": a.new_python or a.new}, not a.old_python)
    if "seed" not in a.steps.split(",") and (s.out / "seed.json").exists():
        s.seed = json.dumps(s.load("seed"))
    for name in a.steps.split(","):
        print(f"== {name} {dt.datetime.now():%H:%M:%S}", flush=True)
        try:
            STEPS[name](s, a)
        except Exception as e:  # noqa: BLE001 - the other steps still say what they found
            s.check(f"{type(e).__name__}: {str(e)[:2900]}", f"the step {name} ended")
    print(f"BASE_IMAGE_SITE: {'FAIL' if s.failed else 'PASS'} - {len(s.failed)} failure(s)")
    return 1 if s.failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
