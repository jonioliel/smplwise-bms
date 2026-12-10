"""CR-ROUTER-SQL-2620: the router SQL ratchet (code-review programme 3.6, review 05 SQL boundary).

The CR-ROUTER-SQL rows (2450, B, C, D, HA) moved the SQL of the HTTP routers into store modules; the wire tests of those batches pin
the routers they moved one by one. This file pins the whole layer: for every router module - every file under `smplwise/routers/`
and every other backend module that builds an `APIRouter(` (the public ticket portal routers under `services/tickets/`) - the
number of `.execute()` / `.executemany()` / `.executescript()` calls and of SQL string literals (plain and f-strings) is at most its
entry in BASELINE, and a module that is not listed holds none. The counts come from the storage-boundary scanner
(scripts/sql_boundary_report.py, ast, no import of the application).

Only an INCREASE fails. When a router loses SQL its count falls below the baseline and the test still passes; lower (or remove) the
entry in the same commit so the ratchet stays tight. The two entries left belong to the WisKey routers, which other branches own:
`wiskey_installer_common.py` (two transaction-control `BEGIN` calls, no SQL literal) and `wiskey_relay_map.py` (one user-name read).
"""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
PACKAGE = REPO / "smplwise_vms" / "backend" / "smplwise"

# module (relative to smplwise/) -> {"execute": .execute*() calls, "sql": SQL string literals}. Keep sorted; lower, never raise.
BASELINE: dict[str, dict[str, int]] = {
    "routers/wiskey_installer_common.py": {"execute": 2, "sql": 0},
    "routers/wiskey_relay_map.py": {"execute": 1, "sql": 1},
}


def _scanner():
    if "sql_boundary_report" in sys.modules:
        return sys.modules["sql_boundary_report"]
    spec = importlib.util.spec_from_file_location("sql_boundary_report", REPO / "scripts" / "sql_boundary_report.py")
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    sys.modules["sql_boundary_report"] = mod
    spec.loader.exec_module(mod)
    return mod


def router_modules(root: Path) -> list[Path]:
    """Every router module of a backend tree: the files under routers/ and any other module that builds an APIRouter."""
    out = set((root / "routers").rglob("*.py")) if (root / "routers").is_dir() else set()
    for p in root.rglob("*.py"):
        if p not in out and "APIRouter(" in p.read_text(encoding="utf-8"):
            out.add(p)
    return sorted(out)


def counts(root: Path) -> dict[str, dict[str, int]]:
    """module -> its execute / SQL counts, for router modules that hold any."""
    scan = _scanner().scan_file
    out: dict[str, dict[str, int]] = {}
    for p in router_modules(root):
        r = scan(p)
        if r["execute_calls"] or r["sql"]:
            out[p.relative_to(root).as_posix()] = {"execute": r["execute_calls"], "sql": r["sql"]}
    return out


def over_baseline(found: dict[str, dict[str, int]], baseline: dict[str, dict[str, int]]) -> list[str]:
    bad = []
    for mod, c in sorted(found.items()):
        b = baseline.get(mod, {"execute": 0, "sql": 0})
        for k in ("execute", "sql"):
            if c[k] > b.get(k, 0):
                bad.append(f"{mod}: {k} {c[k]} > baseline {b.get(k, 0)}")
    return bad


def test_no_router_holds_more_sql_than_its_baseline():
    bad = over_baseline(counts(PACKAGE), BASELINE)
    assert not bad, ("SQL in an HTTP router above the CR-ROUTER-SQL ratchet - move the statements into a services/<name>_store.py "
                     f"module (docs/changes/CR-ROUTER-SQL-2450.md): {bad}")


def test_the_baseline_is_consistent():
    assert list(BASELINE) == sorted(BASELINE), "keep the baseline sorted"
    for mod, c in BASELINE.items():
        assert set(c) == {"execute", "sql"} and all(isinstance(n, int) and n >= 0 for n in c.values()), mod
        assert c["execute"] or c["sql"], f"{mod}: an all-zero entry is the default - remove it"


def test_the_walk_sees_every_router_module():
    mods = {p.relative_to(PACKAGE).as_posix() for p in router_modules(PACKAGE)}
    assert len([m for m in mods if m.startswith("routers/")]) > 100, "the routers/ walk found too few modules"
    assert "routers/me.py" in mods and "routers/wiskey_relay_map.py" in mods
    assert "services/tickets/public_portal.py" in mods, "a router built outside routers/ is in scope"


def test_the_ratchet_catches_a_new_statement(tmp_path):
    (tmp_path / "routers").mkdir()
    (tmp_path / "services").mkdir()
    (tmp_path / "routers" / "things.py").write_text(
        'def f(conn, t):\n    conn.execute("SELECT id FROM things WHERE x = ?", (1,))\n'
        '    conn.execute(f"UPDATE things SET a = 1 WHERE id = {t}")\n', encoding="utf-8")
    (tmp_path / "routers" / "clean.py").write_text('def g(store, conn):\n    return store.read(conn)\n', encoding="utf-8")
    (tmp_path / "services" / "portal.py").write_text(
        'from fastapi import APIRouter\nrouter = APIRouter()\nQ = "DELETE FROM things WHERE id = ?"\n', encoding="utf-8")
    (tmp_path / "services" / "thing_store.py").write_text('def h(conn):\n    conn.execute("DELETE FROM things")\n', encoding="utf-8")
    found = counts(tmp_path)
    assert found == {"routers/things.py": {"execute": 2, "sql": 2}, "services/portal.py": {"execute": 0, "sql": 1}}
    assert over_baseline(found, {"routers/things.py": {"execute": 2, "sql": 2}, "services/portal.py": {"execute": 0, "sql": 1}}) == []
    assert over_baseline(found, {"routers/things.py": {"execute": 3, "sql": 5}, "services/portal.py": {"execute": 0, "sql": 1}}) == []
    assert over_baseline(found, {"routers/things.py": {"execute": 1, "sql": 2}, "services/portal.py": {"execute": 0, "sql": 1}}) == [
        "routers/things.py: execute 2 > baseline 1"]
    assert over_baseline(found, {}) == ["routers/things.py: execute 2 > baseline 0", "routers/things.py: sql 2 > baseline 0",
                                        "services/portal.py: sql 1 > baseline 0"]
