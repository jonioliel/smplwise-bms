"""Opt-in memory probe of a backend pytest run (BACKEND-TEST-MEM, docs/changes/BACKEND-TEST-MEM.md).

Not loaded by default. From smplwise_vms/backend, put tests/ on the path (a `-p` plugin is imported before conftest.py), load it
with `-p support.mem_probe` and name the report file:

    PYTHONPATH=tests SW_MEM_PROBE_OUT=/tmp/mem.json python -m pytest -p support.mem_probe tests/test_a.py tests/test_b.py
    python tests/support/mem_probe.py /tmp/mem.json          # the summary of one or more reports

What it records (nothing is changed in the tests or the product unless a "candidate" switch below is set):
  * per test, after its teardown: resident and private memory of the process (the OS counters psutil reads, without psutil:
    GetProcessMemoryInfo on Windows, /proc/self/status on Linux), open handles / descriptors, live FastAPI
    applications, Database handles and TestClients (weakly tracked: nothing is kept alive), Python threads, the collector's
    generation counts and how many full (generation-2) collections it ran by itself;
  * per fixture (name@scope): the resident memory and, with tracing, the Python allocations of its setup;
  * per module: derived by the summary from the per-test rows;
  * at the warm-up mark (SW_MEM_PROBE_WARM, default the 40th test) and at the end, after a full collection: memory, a census of
    live objects by type (the growth between the two marks is what the run KEEPS, garbage excluded) and the names of live threads;
  * SW_MEM_PROBE_TRACE=1: tracemalloc from the warm-up mark (SW_MEM_PROBE_FRAMES frames, default 6), so every trace alive at the
    end is an allocation made after warm-up that is still referenced - grouped by file, line and traceback;
  * SW_MEM_PROBE_GC_EVERY=N: a full collection every N tests, memory before / after (how much of the growth was garbage);
  * SW_MEM_PROBE_CHAIN=1: for an application still alive after the final collection, the path from a module's globals or a
    thread's frame that keeps it alive.
Candidate switches (to measure a fix before writing it): SW_MEM_PROBE_FREEZE=1 (gc.freeze() once the collection is complete),
SW_MEM_PROBE_GC_MODULE=1 (a full collection at the end of every test module), SW_MEM_PROBE_TRIM=1 (the same collection, then the
C heap's free memory handed back to the system: glibc malloc_trim(0) on Linux, the CRT's _heapmin() on Windows). Allocator settings
need no switch, they are environment variables of the run (glibc: MALLOC_ARENA_MAX=2, MALLOC_TRIM_THRESHOLD_=...).
"""
from __future__ import annotations

import collections
import ctypes
import gc
import json
import os
import sys
import threading
import time
import tracemalloc
import types
import weakref

import pytest

OUT = os.environ.get("SW_MEM_PROBE_OUT")
TRACE = os.environ.get("SW_MEM_PROBE_TRACE") == "1"
FRAMES = int(os.environ.get("SW_MEM_PROBE_FRAMES") or "6")
GC_EVERY = int(os.environ.get("SW_MEM_PROBE_GC_EVERY") or "0")
WARM = int(os.environ.get("SW_MEM_PROBE_WARM") or "40")
CHAIN = os.environ.get("SW_MEM_PROBE_CHAIN") == "1"
GC_MODULE = os.environ.get("SW_MEM_PROBE_GC_MODULE") == "1"
FREEZE = os.environ.get("SW_MEM_PROBE_FREEZE") == "1"
TRIM = os.environ.get("SW_MEM_PROBE_TRIM") == "1"
MB = 1024 * 1024

_APPS: "weakref.WeakSet[object]" = weakref.WeakSet()
_DBS: "weakref.WeakSet[object]" = weakref.WeakSet()
_CLIENTS: "weakref.WeakSet[object]" = weakref.WeakSet()
_APP_REFS: list = []  # (weakref, test index it was built in), in birth order
STATE: dict = {"idx": 0, "t0": time.time()}
ROWS: list[dict] = []
FIXTURES: dict[str, dict] = collections.defaultdict(lambda: {"n": 0, "rss": 0, "traced": 0, "secs": 0.0})
SNAP: dict = {}
GCLOG: list[dict] = []


_WIN: dict = {}


def _win_api() -> dict:
    """The ctypes structure and prototypes, built ONCE. A Structure class built per call leaks: ctypes keeps every POINTER() type
    in its cache (the first version of this probe leaked ~7.5 KB per reading that way - 4,298 types in a 442-test run)."""
    if not _WIN:
        class PMC(ctypes.Structure):
            _fields_ = [("cb", ctypes.c_ulong), ("PageFaultCount", ctypes.c_ulong), ("PeakWorkingSetSize", ctypes.c_size_t),
                        ("WorkingSetSize", ctypes.c_size_t), ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                        ("QuotaPagedPoolUsage", ctypes.c_size_t), ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                        ("QuotaNonPagedPoolUsage", ctypes.c_size_t), ("PagefileUsage", ctypes.c_size_t),
                        ("PeakPagefileUsage", ctypes.c_size_t), ("PrivateUsage", ctypes.c_size_t)]
        k32, psapi = ctypes.windll.kernel32, ctypes.windll.psapi  # type: ignore[attr-defined]
        k32.GetCurrentProcess.restype = ctypes.c_void_p
        psapi.GetProcessMemoryInfo.argtypes = [ctypes.c_void_p, ctypes.POINTER(PMC), ctypes.c_ulong]
        k32.GetProcessHandleCount.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_ulong)]
        _WIN.update(PMC=PMC, h=k32.GetCurrentProcess(), info=psapi.GetProcessMemoryInfo, handles=k32.GetProcessHandleCount)
    return _WIN


def memory() -> dict:
    """{rss, private, handles} of this process, in bytes. The OS counters first, the same on every machine: Windows
    GetProcessMemoryInfo (working set, private bytes) and GetProcessHandleCount; Linux /proc/self/status (VmRSS, RssAnon) and
    /proc/self/fd. psutil, when installed, only elsewhere (its Linux memory_info has no private figure)."""
    if sys.platform == "win32":
        api = _win_api()
        c = api["PMC"]()
        c.cb = ctypes.sizeof(c)
        api["info"](api["h"], ctypes.byref(c), c.cb)
        n = ctypes.c_ulong()
        api["handles"](api["h"], ctypes.byref(n))
        return {"rss": c.WorkingSetSize, "private": c.PrivateUsage, "handles": n.value}
    out: dict = {}
    try:
        with open("/proc/self/status", encoding="ascii") as f:
            for line in f:
                k, _, v = line.partition(":")
                if k in ("VmRSS", "RssAnon"):
                    out["rss" if k == "VmRSS" else "private"] = int(v.split()[0]) * 1024
        out["handles"] = len(os.listdir("/proc/self/fd"))
    except OSError:
        pass
    if out:
        return out
    try:
        import psutil  # type: ignore[import-not-found]

        p = psutil.Process()
        out = {"rss": p.memory_info().rss}
        out["handles"] = p.num_fds()
    except Exception:  # noqa: BLE001 - optional
        pass
    return out


def mallocstats() -> dict:
    """pymalloc's own accounting (sys._debugmallocstats, its C stderr captured): arenas held, bytes used and free inside them."""
    import re
    import tempfile

    out: dict = {}
    try:
        sys.stderr.flush()
        saved = os.dup(2)
        with tempfile.TemporaryFile() as tf:
            os.dup2(tf.fileno(), 2)
            try:
                sys._debugmallocstats()
            finally:
                os.dup2(saved, 2)
                os.close(saved)
            tf.seek(0)
            text = tf.read().decode("ascii", "replace")
    except Exception:  # noqa: BLE001 - optional
        return out
    keys = {"# arenas allocated total": "arenas_total", "# arenas reclaimed": "arenas_reclaimed",
            "# arenas highwater mark": "arenas_highwater", "# arenas allocated current": "arenas_current",
            "# bytes in allocated blocks": "used", "# bytes in available blocks": "free_in_pools", "Total": "total"}
    for line in text.splitlines():
        for k, name in keys.items():
            if line.startswith(k) and name not in out:
                m = re.search(r"=\s*([\d,]+)\s*$", line)
                if m:
                    out[name] = int(m.group(1).replace(",", ""))
        m = re.match(r"(\d+) unused pools \* \d+ bytes\s*=\s*([\d,]+)", line.strip())
        if m:
            out["unused_pools_bytes"] = int(m.group(2).replace(",", ""))
    return out


def _track(cls, bag, born: bool = False) -> None:
    real = cls.__init__
    if getattr(real, "_sw_mem_probe", False):
        return

    def __init__(self, *a, **k):  # noqa: N807 - the wrapped constructor
        real(self, *a, **k)
        try:
            bag.add(self)
            if born:
                _APP_REFS.append((weakref.ref(self), STATE["idx"] + 1))
        except TypeError:
            pass

    __init__._sw_mem_probe = True  # type: ignore[attr-defined]
    cls.__init__ = __init__


def pytest_configure(config):
    if not OUT:
        return
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    _track(FastAPI, _APPS, born=True)
    _track(TestClient, _CLIENTS)


def pytest_collection_finish(session):
    if OUT and FREEZE:
        gc.collect()
        gc.freeze()
        STATE["frozen"] = gc.get_freeze_count()


def _counts() -> dict:
    g = gc.get_count()
    out = {"apps": len(_APPS), "dbs": len(_DBS), "clients": len(_CLIENTS), "threads": threading.active_count(),
           "gc0": g[0], "gc1": g[1], "gc2": g[2], "gen2_runs": gc.get_stats()[2]["collections"]}
    rc = sys.modules.get("support.route_cache")
    if rc is not None:
        out["route_cache"] = len(getattr(rc, "_CACHE", ()))
    if tracemalloc.is_tracing():
        out["traced"] = tracemalloc.get_traced_memory()[0]
    return out


def _census() -> collections.Counter:
    c: collections.Counter = collections.Counter()
    for o in gc.get_objects():
        t = type(o)
        c[f"{t.__module__}.{t.__qualname__}"] += 1
    return c


def _thread_names() -> dict:
    c: collections.Counter = collections.Counter()
    for t in threading.enumerate():
        name = t.name
        for sep in ("-", "_"):
            if name and name.rsplit(sep, 1)[-1].isdigit():
                name = name.rsplit(sep, 1)[0]
        c[name] += 1
    return dict(c)


def _mark(tag: str) -> None:
    gc.collect()
    gc.collect()
    SNAP[tag] = {"idx": STATE["idx"], "mem": memory(), "counts": _counts(), "census": _census(), "threads": _thread_names(),
                 "malloc": mallocstats()}
    if TRACE and tag == "warm":
        tracemalloc.start(FRAMES)
    elif TRACE and tracemalloc.is_tracing():
        SNAP[tag]["snapshot"] = tracemalloc.take_snapshot().filter_traces((
            tracemalloc.Filter(False, tracemalloc.__file__), tracemalloc.Filter(False, __file__)))


@pytest.hookimpl(wrapper=True)
def pytest_fixture_setup(fixturedef, request):
    if not OUT:
        return (yield)
    m0 = memory().get("rss", 0)
    t0 = tracemalloc.get_traced_memory()[0] if tracemalloc.is_tracing() else 0
    s0 = time.perf_counter()
    try:
        return (yield)
    finally:
        f = FIXTURES[f"{fixturedef.argname}@{fixturedef.scope}"]
        f["n"] += 1
        f["rss"] += memory().get("rss", 0) - m0
        if tracemalloc.is_tracing():
            f["traced"] += tracemalloc.get_traced_memory()[0] - t0
        f["secs"] += time.perf_counter() - s0


def pytest_runtest_setup(item):
    if OUT and not STATE.get("db_tracked"):  # smplwise.db is imported by conftest, after this plugin's configure
        db = sys.modules.get("smplwise.db")
        if db is not None:
            _track(db.Database, _DBS)
            STATE["db_tracked"] = True


def _trim() -> int | None:
    """Hand the C heap's free memory back to the system; None where there is no such call."""
    try:
        if sys.platform == "win32":
            return int(ctypes.CDLL("ucrtbase")._heapmin())
        if sys.platform.startswith("linux"):
            return int(ctypes.CDLL("libc.so.6").malloc_trim(0))
    except (OSError, AttributeError):
        pass
    return None


@pytest.hookimpl(trylast=True)
def pytest_runtest_teardown(item, nextitem):
    if OUT and (GC_MODULE or TRIM) and (nextitem is None or nextitem.module is not item.module):
        s = time.perf_counter()
        before = memory().get("private", 0)
        freed = gc.collect()
        trimmed = _trim() if TRIM else None
        STATE.setdefault("gc_module", []).append({"i": STATE["idx"] + 1, "freed": freed, "secs": round(time.perf_counter() - s, 3),
                                                  "private_before": before, "private_after": memory().get("private", 0),
                                                  "trim": trimmed})


def pytest_runtest_logfinish(nodeid, location):
    if not OUT:
        return
    STATE["idx"] += 1
    i = STATE["idx"]
    row = {"i": i, "id": nodeid, "mod": nodeid.split("::")[0], "t": round(time.time() - STATE["t0"], 2)}
    row.update(memory())
    row.update(_counts())
    if GC_EVERY and i % GC_EVERY == 0:
        mb = mallocstats()
        tb = tracemalloc.get_traced_memory()[0] if tracemalloc.is_tracing() else None
        s = time.perf_counter()
        freed = gc.collect()
        secs = round(time.perf_counter() - s, 3)
        after = memory()
        GCLOG.append({"i": i, "rss_before": row.get("rss", 0), "rss_after": after.get("rss", 0), "private_before": row.get("private", 0),
                      "private_after": after.get("private", 0), "apps_before": row["apps"], "apps_after": len(_APPS),
                      "dbs_after": len(_DBS), "freed_objects": freed, "secs": secs, "malloc_before": mb, "malloc_after": mallocstats(),
                      "traced_before": tb, "traced_after": tracemalloc.get_traced_memory()[0] if tracemalloc.is_tracing() else None})
    ROWS.append(row)
    if i == WARM:
        _mark("warm")


def _reports_held(session) -> dict:
    """What pytest's terminal reporter keeps until the end: every phase report of every test, with its captured sections."""
    tr = session.config.pluginmanager.get_plugin("terminalreporter")
    n = chars = 0
    by_kind: collections.Counter = collections.Counter()
    for reps in (getattr(tr, "stats", {}) or {}).values():
        for rep in reps:
            n += 1
            for title, text in getattr(rep, "sections", []) or []:
                chars += len(text)
                by_kind[title] += len(text)
    return {"reports": n, "section_chars": chars, "by_kind": dict(by_kind.most_common(12))}


def _holders(targets: list, budget: int = 3_000_000, seconds: float = 180.0) -> dict[int, tuple[str | None, list]]:
    """What keeps `targets` alive: one breadth-first walk FORWARD (gc.get_referents) from every module's globals and every live
    thread's frames, so the first path that reaches a target is the shortest one from a root. One walk for all targets, bounded
    in objects and time (a backward search through gc.get_referrers scans the whole heap per step and does not finish)."""
    want = {id(t) for t in targets}
    skip = {id(ROWS), id(SNAP), id(_APP_REFS), id(GCLOG), id(FIXTURES), id(STATE), id(targets)}
    atomic = (str, bytes, int, float, bool, complex, type(None))
    parent: dict[int, object] = {}
    label: dict[int, str] = {}
    queue: collections.deque = collections.deque()
    roots = [(f"module {name}", m.__dict__) for name, m in list(sys.modules.items()) if getattr(m, "__dict__", None) is not None]
    for tid, frame in sys._current_frames().items():
        while frame is not None:
            if frame.f_code.co_filename != __file__:  # the probe's own frames hold the targets it is looking for
                # a running frame does not show its locals to gc.get_referents: f_locals (a snapshot dict) does
                roots.append((f"thread {tid} frame {frame.f_code.co_qualname} {os.path.basename(frame.f_code.co_filename)}:"
                              f"{frame.f_lineno}", frame.f_locals))
            frame = frame.f_back
    for name, o in roots:
        if id(o) not in label:
            label[id(o)] = name
            parent[id(o)] = None
            queue.append(o)
    found: dict[int, object] = {}
    deadline = time.monotonic() + seconds
    while queue and len(found) < len(want) and len(parent) < budget and time.monotonic() < deadline:
        o = queue.popleft()
        for r in gc.get_referents(o):
            i = id(r)
            if i in parent or i in skip or isinstance(r, atomic):
                continue
            parent[i] = o
            if i in want:
                found[i] = r
            queue.append(r)
    out: dict[int, tuple[str | None, list]] = {}
    for i, obj in found.items():
        path, cur = [obj], parent.get(i)
        while cur is not None:
            path.append(cur)
            cur = parent.get(id(cur))
        out[i] = (label.get(id(path[-1])), path[::-1])
    return out


def _describe(o, nxt=None) -> str:
    """One step of a holder path: the object, and where in it the next step sits (a dict key, a sequence index, an attribute)."""
    where = ""
    if nxt is not None:
        if isinstance(o, dict):
            where = next((f" [{k!r}]"[:80] for k, v in o.items() if v is nxt), "")
        elif isinstance(o, (list, tuple)):
            where = next((f" [{i}]" for i, v in enumerate(o) if v is nxt), "")
        elif getattr(o, "__dict__", None) is nxt:
            where = " .__dict__"
    return _what(o) + where


def _what(o) -> str:
    t = type(o)
    name = f"{t.__module__}.{t.__qualname__}"
    if isinstance(o, types.FrameType):
        return f"frame {o.f_code.co_qualname} {os.path.basename(o.f_code.co_filename)}:{o.f_lineno}"
    if isinstance(o, dict):
        return f"{name} keys={list(o.keys())[:6]!r}"[:240]
    if isinstance(o, (list, tuple, set)):
        return f"{name} len={len(o)}"
    if hasattr(o, "__name__"):
        return f"{name} {getattr(o, '__qualname__', o.__name__)}"[:240]
    return name


def pytest_sessionfinish(session, exitstatus):
    if not OUT:
        return
    end_raw = {"mem": memory(), "counts": _counts(), "malloc": mallocstats()}
    pre = _census()   # garbage included: what the cycles not yet collected hold at the end
    _mark("end")
    rep: dict = {"platform": sys.platform, "python": sys.version, "argv": sys.argv, "trace": TRACE, "frames": FRAMES,
                 "frozen": STATE.get("frozen"), "trim": TRIM,
                 "env": {k: v for k, v in os.environ.items() if k.startswith(("MALLOC_", "PYTHONMALLOC"))},
                 "tests": STATE["idx"], "wall_s": round(time.time() - STATE["t0"], 1),
                 "rows": ROWS, "gc": GCLOG, "gc_module": STATE.get("gc_module", []), "end_before_collect": end_raw,
                 "reports_held": _reports_held(session),
                 "fixtures": dict(sorted(FIXTURES.items(), key=lambda kv: -kv[1]["rss"]))}
    w, e = SNAP.get("warm"), SNAP.get("end")
    if w and e:
        for tag, s in (("warm", w), ("end", e)):
            rep[tag] = {"idx": s["idx"], "mem": s["mem"], "counts": s["counts"], "threads": s["threads"], "malloc": s["malloc"]}
        rep["census_growth"] = (e["census"] - w["census"]).most_common(60)
        rep["garbage_at_end"] = (pre - e["census"]).most_common(60)
        if "snapshot" in e:
            snap = e["snapshot"]
            rep["trace_top_traceback"] = [{"size": s.size, "count": s.count, "frames": [f"{fr.filename}:{fr.lineno}" for fr in s.traceback]}
                                          for s in snap.statistics("traceback")[:40]]
            rep["trace_top_file"] = [{"size": s.size, "count": s.count, "at": s.traceback[0].filename} for s in snap.statistics("filename")[:40]]
            rep["trace_top_line"] = [{"size": s.size, "count": s.count, "at": f"{s.traceback[0].filename}:{s.traceback[0].lineno}"}
                                     for s in snap.statistics("lineno")[:60]]
    alive = [(r, born) for r, born in _APP_REFS if r() is not None]
    rep["apps_alive_after_collect"] = len(alive)
    rep["apps_alive_born_at"] = [born for _, born in alive][:300]
    with open(OUT, "w", encoding="utf-8") as f:   # written before the (slow) chain search, rewritten after it
        json.dump(rep, f, ensure_ascii=False, indent=1, default=str)
    if CHAIN and alive:
        picked = [alive[0], alive[len(alive) // 2]] if len(alive) > 1 else alive
        objs = [r() for r, _ in picked]
        found = _holders([o for o in objs if o is not None])
        rep["chains"] = []
        for (r, born), o in zip(picked, objs):
            root, path = found.get(id(o), (None, []))
            rep["chains"].append({"born_at": born, "root_module": root,
                                  "path": [_describe(p, path[k + 1] if k + 1 < len(path) else None) for k, p in enumerate(path)]})
        del objs, found
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(rep, f, ensure_ascii=False, indent=1, default=str)


# ---------------------------------------------------------------- the summary: python tests/support/mem_probe.py <report.json> ...
def _slope(pts: list[tuple[float, float]]) -> float:
    if len(pts) < 2:
        return 0.0
    mx = sum(x for x, _ in pts) / len(pts)
    my = sum(y for _, y in pts) / len(pts)
    den = sum((x - mx) ** 2 for x, _ in pts) or 1.0
    return sum((x - mx) * (y - my) for x, y in pts) / den


def summary(path: str, top: int = 20) -> str:
    r = json.load(open(path, encoding="utf-8"))
    rows = r["rows"]
    out = [f"# {path}: {r['tests']} tests, {r['wall_s']} s, trace={r['trace']}, frozen={r.get('frozen')}, trim={r.get('trim')},"
           f" env={r.get('env') or {}}"]
    if not rows:
        return "\n".join(out)
    first, last = rows[0], rows[-1]
    tail = rows[len(rows) // 5:]
    for k in ("rss", "private", "traced"):
        pts = [(x["i"], x[k]) for x in tail if k in x]
        if pts:
            out.append(f"  {k}: first {first.get(k, 0) / MB:.0f} MB, last {last.get(k, 0) / MB:.0f} MB, max {max(x.get(k, 0) for x in rows) / MB:.0f} MB,"
                       f" slope {_slope(pts) / 1024:.1f} KB/test (after the first 20 %)")
    for k in ("apps", "dbs", "clients", "threads", "handles", "route_cache", "gen2_runs"):
        if k in last:
            out.append(f"  {k}: first {first[k]}, last {last[k]}, max {max(x.get(k, 0) for x in rows)}")
    out.append("  module | tests | rss MB | private MB | live apps at its end | KB/test (private)")
    mods: dict[str, list] = {}
    for x in rows:
        mods.setdefault(x["mod"], []).append(x)
    prev = None
    for m, xs in mods.items():
        a, b = (prev if prev is not None else xs[0]), xs[-1]
        dp = (b.get("private", 0) - a.get("private", 0)) / MB
        out.append(f"  {m} | {len(xs)} | {(b.get('rss', 0) - a.get('rss', 0)) / MB:+.1f} | {dp:+.1f} | {b['apps']} | {dp * 1024 / len(xs):.0f}")
        prev = b
    eb = r.get("end_before_collect")
    if eb and "end" in r:
        out.append(f"  final collection: rss {eb['mem'].get('rss', 0) / MB:.0f} -> {r['end']['mem'].get('rss', 0) / MB:.0f} MB, private"
                   f" {eb['mem'].get('private', 0) / MB:.0f} -> {r['end']['mem'].get('private', 0) / MB:.0f} MB, apps {eb['counts']['apps']} -> {r['end']['counts']['apps']}")
    if r.get("gc"):
        out.append("  forced collections: i | rss before -> after MB | apps before -> after | freed objects | s")
        for g in r["gc"][:: max(1, len(r["gc"]) // 20)]:
            out.append(f"   {g['i']} | {g['rss_before'] / MB:.0f} -> {g['rss_after'] / MB:.0f} | {g['apps_before']} -> {g['apps_after']} | {g['freed_objects']} | {g['secs']}")
    if r.get("gc_module"):
        gm = r["gc_module"]
        secs = [g["secs"] for g in gm]
        back = sum(g.get("private_before", 0) - g.get("private_after", 0) for g in gm)
        out.append(f"  module-end collections: {len(secs)}, {sum(secs):.1f} s in all, max {max(secs):.2f} s,"
                   f" private memory handed back {back / MB:.1f} MB in all")
    if "warm" in r:
        w, e = r["warm"], r["end"]
        n = max(e["idx"] - w["idx"], 1)
        out.append(f"  kept after a full collection, test {w['idx']} -> {e['idx']} ({n} tests):")
        for k in ("rss", "private"):
            if k in w["mem"]:
                d = e["mem"][k] - w["mem"][k]
                out.append(f"    {k}: {w['mem'][k] / MB:.0f} -> {e['mem'][k] / MB:.0f} MB ({d / MB:+.1f} MB, {d / 1024 / n:.1f} KB/test)")
        if "traced" in e["counts"]:
            out.append(f"    traced (Python allocations made after the mark, still alive): {e['counts']['traced'] / MB:.1f} MB"
                       f" ({e['counts']['traced'] / 1024 / n:.1f} KB/test)")
        wm, em = w.get("malloc") or {}, e.get("malloc") or {}
        if wm and em:
            out.append(f"    pymalloc arenas: {wm.get('arenas_current')} -> {em.get('arenas_current')} (1 MiB each), used blocks"
                       f" {wm.get('used', 0) / MB:.1f} -> {em.get('used', 0) / MB:.1f} MB, free inside held arenas"
                       f" {(wm.get('free_in_pools', 0) + wm.get('unused_pools_bytes', 0)) / MB:.1f} ->"
                       f" {(em.get('free_in_pools', 0) + em.get('unused_pools_bytes', 0)) / MB:.1f} MB")
        out.append(f"    threads at the end: {e['threads']}")
        out.append("    live objects by type, growth:")
        for name, c in r["census_growth"][:top]:
            out.append(f"      {c:>8}  {name}  ({c / n:.1f}/test)")
    for key in ("trace_top_file", "trace_top_line"):
        for s in r.get(key, [])[:top]:
            out.append(f"  {key[10:]} {s['size'] / 1024:>9.0f} KB {s['count']:>8}  {s['at']}")
    for s in r.get("trace_top_traceback", [])[:10]:
        out.append(f"  traceback {s['size'] / 1024:.0f} KB {s['count']}: " + " <- ".join(reversed(s["frames"])))
    out.append(f"  reports held by pytest: {r.get('reports_held')}")
    out.append(f"  applications alive after the final collection: {r.get('apps_alive_after_collect')}")
    for c in r.get("chains", []):
        out.append(f"    held from module {c['root_module']} (built in test {c['born_at']}): " + " -> ".join(c["path"]))
    out.append("  fixtures by setup rss (top):")
    for k, v in list(r["fixtures"].items())[:top]:
        out.append(f"    {k}: n={v['n']} rss {v['rss'] / MB:+.1f} MB" + (f" traced {v['traced'] / MB:+.1f} MB" if r["trace"] else "") + f" {v['secs']:.1f} s")
    return "\n".join(out)


if __name__ == "__main__":
    for p in sys.argv[1:]:
        print(summary(p))
