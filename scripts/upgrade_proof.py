#!/usr/bin/env python3
"""Proof of an upgrade between two releases on a rich, invented database (UPGRADE-PROOF-2790; docs/changes/UPGRADE-PROOF-2790.md).

    python scripts/upgrade_proof.py --old v2.78.0 --new HEAD --work DIR [--steps seed,first,again,serve,routes,copy,cut,repair,backup,back,used,customers,erased,floor,held]
    python scripts/upgrade_proof.py --old-tree DIR --new-tree DIR --work DIR

The database is built by the OLD release's own code (its routes write the meters, the bills, the residents and the access choices), then the
NEW release is started on a copy of it. Each step runs in a process of its own, so the two releases never share a module.

  seed    107 electricity meters with a tree, 150 days of readings and 3 days of measurements; electricity and water bills in every state;
          residents, units of a residential and of a commercial building; users with and without page access choices; settings
  first   the first start of the new release: time, migrations, foreign keys, every row and every value of every table that was there
  again   a second start changes nothing
  serve   the program itself (its own process, threads and port) on the old database, twice: it answers, and its log has no error
  routes  every GET route of the old release answers the same status in the new one, no route answers 5xx; every sealed bill and its PDF
          byte for byte (the stored file, and a PDF that is rendered for the first time after the upgrade)
  cut     the process is killed before each migration, inside it (before its COMMIT) and after the last one; the next start ends in the same
          database as an upgrade that was not cut
  copy    the archive the upgrade writes first: written before the migrations, opens, is restored by the old release, survives the cleaning; a full disk
  erased  a resident who was erased as he asked, then an older archive as merge and as replace: he does not come back, his bills stay
  floor   a floor a customer holds is not deleted; one that was deleted stays so after a merge, and nobody is registered in it again
  repair  a database where a migration is recorded and its column or tables are missing: the start adds them and fills the rows, once
  backup  an archive of the old release restored into the new one (replace and merge), and an archive of the new one into itself
  back    the old release on the upgraded database: does it start, what does it answer, what is left when the new one starts again;
          and the way back that is offered: the archive the upgrade wrote by itself, restored by the old release
  used    the same, after the new release's own features were used
  held    a meter with a reading that waits for the next one when the release changes, in both directions

Nothing here is a real person, address, meter or device. No network: the installation has no recorder and no home platform.
Exit 0 = every check passed, 1 = a check failed, 2 = usage. The facts are left in DIR/*.json, the summary is printed.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import io
import json
import os
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import tarfile
import threading
import time
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
BACKEND = "smplwise_vms/backend"
# the background workers stay off: what changes a row here is the upgrade alone (the names are those of tests/conftest.py)
WORKERS = ("ENERGY_SAMPLER", "GENERATOR", "ELEVATORS", "TEMPERATURE", "WISKEY_JOIN_LIVE_THREAD", "SCENARIOS", "MAPPING_AUTO_STARTUP", "RECORDER_HEALTH", "CAMERA_IMAGE_HEALTH",
           "RECORDING_PROOF", "SELF_HEAL", "CAMERA_SOURCE_HEALTH", "FRIGATE_EVENTS", "RELEASE_MARKER", "TICKETS_OUTBOX", "ACCESS_GRANTS_WORKER", "TRANSIT", "DOORWIN_WORKER",
           "SUPPORT_WINDOW_WORKER", "WISKEY_FEED_WORKER", "WISKEY_BUNDLE_STARTUP", "STARTUP_WARMUP", "WISKEY_EVENT_RESUME", "BILL_PDF_SELFCHECK")
API = "/api/v1"
FILES = ("smplwise.db", "energy.db", "water.db", "measure.db")
METERS = 107
LEAVES_PER_FLOOR = 17


# ---------------------------------------------------------------- plain facts of a data folder (no release's code)

def _db_files(data: Path) -> list[Path]:
    return sorted(p for p in data.iterdir() if p.is_file() and p.suffix in (".db", ".sqlite", ".sqlite3"))


_SEEN: dict[tuple[str, str], dict[str, Any]] = {}  # a file that is byte for byte the one that was read already is not read again


def facts(data: Path, columns: dict[str, dict[str, list[str]]] | None = None) -> dict[str, Any]:
    """Every table of every database file: its columns, its rows and a digest of them. `columns`: digest only these (the older release's),
    so a column that was added does not hide a value that changed."""
    out: dict[str, Any] = {}
    for f in _db_files(data):
        wal = f.with_name(f.name + "-wal")
        key = (hashlib.sha256(f.read_bytes() + (wal.read_bytes() if wal.exists() else b"")).hexdigest(), json.dumps((columns or {}).get(f.name)))
        if key in _SEEN:
            out[f.name] = _SEEN[key]
            continue
        conn = sqlite3.connect(f)
        tables: dict[str, Any] = {}
        for (t,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall():
            cols = [r[1] for r in conn.execute(f'PRAGMA table_info("{t}")')]
            use = [c for c in (columns or {}).get(f.name, {}).get(t, cols) if c in cols]
            sql = f'SELECT {", ".join(chr(34) + c + chr(34) for c in use)} FROM "{t}"'
            digest = 0
            n = 0
            for row in conn.execute(sql):  # an order-free digest: the sum of the rows' own digests
                n += 1
                digest = (digest + int.from_bytes(hashlib.sha256(repr(tuple(row)).encode()).digest()[:16], "big")) % (1 << 128)
            tables[t] = {"cols": cols, "rows": n, "digest": f"{digest:032x}"}
        out[f.name] = {"tables": tables, "integrity": conn.execute("PRAGMA integrity_check").fetchone()[0], "fk": len(conn.execute("PRAGMA foreign_key_check").fetchall()),
                       "schema": sorted([r[0], r[1], " ".join((r[2] or "").split())] for r in conn.execute("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'")),
                       "versions": [r[0] for r in conn.execute("SELECT version FROM schema_migrations ORDER BY 1")] if "schema_migrations" in tables else []}
        conn.close()
        _SEEN[key] = out[f.name]
    return out


def changed_values(a: Path, b: Path, name: str, table: str) -> dict[str, Any]:
    """Which columns of the rows that were there are not the same, and one example of each: {column: [rows, before, after]}."""
    x, y = sqlite3.connect(a / name), sqlite3.connect(b / name)
    try:
        info = x.execute(f'PRAGMA table_info("{table}")').fetchall()
        cols, key = [r[1] for r in info], [r[1] for r in info if r[5]] or [info[0][1]]
        sql = f'SELECT {", ".join(chr(34) + c + chr(34) for c in key + cols)} FROM "{table}"'
        left, right = ({r[:len(key)]: r[len(key):] for r in c.execute(sql)} for c in (x, y))
        out: dict[str, Any] = {}
        for k, row in left.items():
            if k not in right:
                out.setdefault("(row gone)", [0, k, None])[0] += 1
                continue
            for c, v, w in zip(cols, row, right[k]):
                if v != w:
                    out.setdefault(c, [0, str(v)[:60], str(w)[:60]])[0] += 1
        if len(right) > len(left):
            out["(new rows)"] = [len([k for k in right if k not in left])]
        return out
    finally:
        x.close()
        y.close()


def cols_of(f: dict[str, Any]) -> dict[str, dict[str, list[str]]]:
    return {n: {t: v["cols"] for t, v in d["tables"].items()} for n, d in f.items()}


def differences(a: dict[str, Any], b: dict[str, Any]) -> list[str]:
    """What is not the same in b, for what a has."""
    out = []
    for name, d in a.items():
        if name not in b:
            out.append(f"{name}: the file is gone")
            continue
        for t, v in d["tables"].items():
            w = b[name]["tables"].get(t)
            if w is None:
                out.append(f"{name}.{t}: the table is gone ({v['rows']} rows)")
            elif w["rows"] != v["rows"]:
                out.append(f"{name}.{t}: {v['rows']} -> {w['rows']} rows")
            elif w["digest"] != v["digest"]:
                out.append(f"{name}.{t}: {v['rows']} rows, values changed")
            gone = [c for c in v["cols"] if w is not None and c not in w["cols"]]
            if gone:
                out.append(f"{name}.{t}: columns gone {gone}")
    return out


# ---------------------------------------------------------------- inside a child: one release's code

def _app(data: Path, user: str = "admin") -> Any:
    from fastapi.testclient import TestClient
    from smplwise import config
    from smplwise.main import create_app

    c = TestClient(create_app(config.load_settings()), raise_server_exceptions=False)
    c.headers["X-SW-Dev-User"] = user
    return c


def _ok(r: Any, *want: int) -> Any:
    assert r.status_code in (want or (200, 201, 204)), f"{r.request.method} {r.request.url.path}: {r.status_code} {r.text[:500]}"
    return r.json() if r.content and "json" in r.headers.get("content-type", "") else r


def _months() -> list[tuple[dt.date, dt.date]]:
    """The five whole months before this one, oldest first: (first day, last day)."""
    end = dt.date.today().replace(day=1)
    out = []
    for _ in range(5):
        last = end - dt.timedelta(days=1)
        end = last.replace(day=1)
        out.append((end, last))
    return out[::-1]


def child_seed(data: Path, out: Path) -> None:
    from zoneinfo import ZoneInfo

    from smplwise.db import Database, now_iso, permission_revision, set_setting
    from smplwise.services import demo_mode, energy_store as est, ha_sync, meter_history, water_meters
    from smplwise.services.tenants import settings_doc, store, structure
    from smplwise.services.tenants.activity import SYSTEM

    tz = ZoneInfo("Asia/Jerusalem")
    months = _months()
    start = months[0][0] - dt.timedelta(days=3)
    created = f"{start - dt.timedelta(days=30)}T00:00:00Z"
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    c = _app(data)
    _ok(c.get(f"{API}/me"))
    settings = c.app.state.settings
    db = Database(settings.db_path)

    # the place: the example of the demo mode (three buildings, floors, units, residents, inquiries, messages, payment requests)
    with db.connection() as conn:
        demo_mode._seed(conn, "residential", "normal", now)
        conn.execute("DELETE FROM settings WHERE key = 'demo.example'")
        buildings = [r[0] for r in conn.execute("SELECT id FROM buildings ORDER BY sort_order, id")]
        shops = structure.add_unit(conn, floor_id=conn.execute("SELECT id FROM floors WHERE building_id = ? ORDER BY level LIMIT 1", (buildings[-1],)).fetchone()[0], label="S-1", kind="shop", actor=SYSTEM)
        for kind in ("office", "storage", "parking"):
            try:
                structure.add_unit(conn, floor_id=shops["floor_id"], label=f"{kind}-1", kind=kind, actor=SYSTEM)
            except Exception as e:  # noqa: BLE001 - a kind this release does not know
                print("unit kind", kind, type(e).__name__)
        settings_doc.write(conn, {"values": {}, "buildings": {buildings[-1]: {"site.kind": "commercial"}}}, {})
        removed = conn.execute("SELECT id, revision FROM tenant_cards ORDER BY id LIMIT 1").fetchone()
        store.remove_card(conn, removed[0], removed[1], actor=SYSTEM)
        floors = [r[0] for r in conn.execute("SELECT f.id FROM floors f JOIN buildings b ON b.id = f.building_id ORDER BY b.sort_order, b.id, f.level, f.id")]
        units = [tuple(r) for r in conn.execute("SELECT id, floor_id FROM tenant_units WHERE deleted_at IS NULL ORDER BY floor_id, id")]

    # 107 meters: a main one, one for each group, and the units'; every one stands behind a fake state of the home platform's mirror
    names = ["Main"] + [f"Feeder {i}" for i in range(1, 7)] + [f"Meter {i:03d}" for i in range(1, METERS - 6)]
    kwh = {"unit_of_measurement": "kWh", "device_class": "energy", "state_class": "total_increasing"}
    with db.connection() as conn:
        for i, n in enumerate(names):
            ha_sync.upsert_state(conn, {"entity_id": f"sensor.proof_{i}_energy", "state": "1500.0", "attributes": {"friendly_name": n, **kwh}})
            for key, value, attrs in (("power", "4.2", {"unit_of_measurement": "kW", "device_class": "power"}), ("voltage_l1", "231", {"unit_of_measurement": "V", "device_class": "voltage"}),
                                      ("current_l1", "18", {"unit_of_measurement": "A", "device_class": "current"})):
                ha_sync.upsert_state(conn, {"entity_id": f"sensor.proof_{i}_{key}", "state": value, "attributes": {"friendly_name": f"{n} {key}", "state_class": "measurement", **attrs}})
    picks = []
    for i, n in enumerate(names):
        place = {} if i < 7 or i % 9 == 0 else {"floor_id": units[i % len(units)][1], "unit_id": units[i % len(units)][0]} if i % 2 else {"floor_id": floors[i % len(floors)]}
        picks.append({"ref": f"sensor.proof_{i}_energy", "medium": "electricity", "name": n, "main": i < 7, "accept_no_reading": True, "ratio": 40 if i < 7 else 1,
                      "sensors": [{"role": "power", "ref": f"sensor.proof_{i}_power"}, {"role": "voltage", "slot": "1", "ref": f"sensor.proof_{i}_voltage_l1"},
                                  {"role": "current", "slot": "1", "ref": f"sensor.proof_{i}_current_l1"}], **place})
    made = _ok(c.post(f"{API}/energy/connect", json={"items": picks}))["items"]
    assert all(m["status"] == "created" for m in made), [m for m in made if m["status"] != "created"][:2]
    ids = [m["meter_id"] for m in made]
    feeds = [{"meter_id": ids[0], "parent_id": None}] + [{"meter_id": ids[i], "parent_id": ids[0]} for i in range(1, 7)]
    feeds += [{"meter_id": ids[i], "parent_id": ids[1 + (i - 7) // LEAVES_PER_FLOOR]} for i in range(7, METERS) if i % 25]
    _ok(c.put(f"{API}/energy/meter-tree", json={"revision": _ok(c.get(f"{API}/energy/meter-tree"))["revision"], "items": feeds}))
    with db.connection() as conn:  # they have been there for months
        conn.execute("UPDATE energy_meters SET created_at = ?", (created,))
        conn.execute("UPDATE energy_meter_epochs SET started_at = ?, created_at = ?", (created, created))

    # readings four times a day since then, and three days of measurements every five minutes
    es = est.store_for(settings)
    def grow(i: int, k: int) -> int:  # Wh in the k-th quarter of a day
        return 37_000 * 100 if i == 0 else 610_000 if i < 7 else 900 + 37 * i + 211 * (k % 4)
    total = [1_000_000 + 1000 * i for i in range(METERS)]
    at, k = dt.datetime.combine(start, dt.time(0), tz), 0
    while at.timestamp() <= now.timestamp():
        es.apply([est.Sample(ids[i], int(at.timestamp()), total[i], 5000.0) for i in range(METERS) if not (i == 50 and 200 < k < 260)], tz)  # one of them was silent for two weeks
        total = [t + grow(i, k) for i, t in enumerate(total)]
        k += 1
        at = dt.datetime.combine(start + dt.timedelta(days=k // 4), dt.time(6 * (k % 4)), tz)
    ms = meter_history.store_for(settings)
    base = int(now.timestamp()) // 300 * 300 - 3 * 86400
    for n in range(0, 3 * 288, 48):
        ms.add([(ids[i], base + 300 * s, {"p": 4000 + 10 * i + s % 7, "u1": 2300 + s % 9, "i1": 1800 + i, "f": 950 - i % 5}) for s in range(n, n + 48) for i in range(METERS) if i % 40 != 39])
    ms.roll(now.timestamp())

    # the life of a meter: replaced now (its ratio is written), replaced before there were ratios, calibrated, read by hand, paused, retired
    def rev(mid: str) -> int:
        return _ok(c.get(f"{API}/energy/meters/{mid}"))["revision"]
    for i in (20, 21):
        _ok(c.post(f"{API}/energy/meters/{ids[i]}/replace", json={"revision": rev(ids[i]), "old_final_reading_kwh": round(total[i] / 1000 + 1, 1), "new_start_reading_kwh": 0, "confirm": True, "note": "replaced"}))
    with db.connection() as conn:
        conn.execute("UPDATE energy_meter_epochs SET ratio = NULL WHERE meter_id = ? AND ended_at IS NOT NULL", (ids[21],))
    r = c.post(f"{API}/energy/meters/{ids[22]}/calibrations", json={"effective_date": str(months[4][1] + dt.timedelta(days=2)), "factor": "1.02", "note": "checked"})
    _ok(r, 200, 201)
    _ok(c.post(f"{API}/energy/meters/{ids[23]}/manual-readings", json={"read_at": now.isoformat(), "value": round(total[23] / 1000 + 0.5, 2), "note": "by hand"}), 200, 201)
    _ok(c.patch(f"{API}/energy/meters/{ids[24]}", json={"revision": rev(ids[24]), "status": "paused"}))
    _ok(c.delete(f"{API}/energy/meters/{ids[25]}", params={"revision": rev(ids[25])}))

    # the money: prices, tax, customers, accounts, and a bill in every state
    E = f"{API}/energy"
    seq = iter(range(1, 10_000))
    rid = lambda: f"proof-request-{next(seq):05d}"  # noqa: E731
    _ok(c.post(f"{E}/vat-rates", json={"effective_from": "2025-01-01", "rate_percent": "18"}))
    tariff = _ok(c.post(f"{E}/tariffs", json={"name": "General", "price": "0.5425", "price_mode": "ex_vat", "effective_from": "2025-01-01"}))
    st = _ok(c.get(f"{E}/billing-settings"))
    _ok(c.put(f"{E}/billing-settings", json={"base_revision": st["revision"], "business": {"name": "Example Management Ltd"}}))
    people = [_ok(c.post(f"{E}/customers", json={"name": f"Example customer {i}", "email": f"customer{i}@example.com", "address": f"Example street {i}"})) for i in range(1, 11)]
    _ok(c.patch(f"{E}/settings", json={"energy.stale_after_minutes": 90}))

    def life(base_url: str, aid: str, period: tuple[dt.date, dt.date], how: str) -> list[tuple[str, str]]:
        def act(bid: str, what: str, body: dict[str, Any]) -> Any:
            return _ok(c.post(f"{base_url}/bills/{bid}/{what}", json=body))
        b = _ok(c.post(f"{base_url}/accounts/{aid}/bills", json={"period": {"from": str(period[0]), "to": str(period[1])}, "client_request_id": rid()}))
        if how == "draft":
            return [(b["id"], how)]
        act(b["id"], "issue", {"row_version": b["row_version"], "client_request_id": rid()})
        if how in ("sent", "paid", "paid_then_corrected"):
            act(b["id"], "sent", {"how": "email"})
        if how in ("paid", "paid_then_corrected"):
            act(b["id"], "paid", {"reference": "Transfer 17"})
        if how == "void":
            act(b["id"], "void", {"reason": "Issued by mistake"})
        if how in ("corrected", "paid_then_corrected", "correction_draft"):
            d = act(b["id"], "correct", {"client_request_id": rid()})
            if how != "correction_draft":
                act(d["id"], "issue", {"row_version": d["row_version"], "client_request_id": rid()})
            return [(b["id"], how), (d["id"], how + "_new")]
        return [(b["id"], how)]

    STATES = ("issued", "sent", "paid", "corrected", "paid_then_corrected", "void", "correction_draft", "draft")
    bills: dict[str, list[tuple[str, str]]] = {"electricity": [], "water": []}
    for i in range(16):
        ast: Any = {"m": ids[30 + i]}
        if i == 1:
            ast = {"text": f"[{names[31]}] + [{names[60]}] * 0.5"}
        elif i == 2:
            ast = {"text": f"[{names[1]}] - [{names[8]}]"}
        acc = _ok(c.post(f"{E}/accounts", json={"name": f"Account {i + 1}", "customer_id": people[i % 10]["id"], "formula": ast if "text" in ast else {"ast": ast}, "tariff_id": tariff["id"],
                                                "period_months": 1, "period_anchor_day": 1, "first_period_start": str(months[0][0]), "auto_mode": "off"}))
        for j, m in enumerate(months):
            how = STATES[(i + j) % 7] if j < 4 else STATES[(i + j) % 8]
            bills["electricity"] += life(E, acc["id"], m, how)

    # water: its own meters, prices and accounts, the same customers and numbers
    WA = f"{API}/infra/water"
    litres = {"unit_of_measurement": "L", "device_class": "water", "state_class": "total_increasing"}
    with db.connection() as conn:
        for i in range(6):
            ha_sync.upsert_state(conn, {"entity_id": f"sensor.proof_water_{i}", "state": "1000", "attributes": {"friendly_name": f"Water {i}", **litres}})
    _ok(c.put(f"{WA}/settings", json={"water.enabled": True}))
    water = [_ok(c.post(f"{WA}/meters", json={"source_ref": f"sensor.proof_water_{i}", **({} if i == 0 else {"kind": "sub"})}))["id"] for i in range(6)]
    with db.connection() as conn:
        conn.execute("UPDATE water_meters SET created_at = ?", (created,))
        if conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'water_meter_epochs'").fetchone():
            conn.execute("UPDATE water_meter_epochs SET started_at = ?, created_at = ?", (created, created))
    ws = water_meters.store_for(settings)
    t, k = int(dt.datetime.combine(start, dt.time(0), tz).timestamp()), 0
    while t <= now.timestamp():
        ws.apply([est.Sample(m, t, 1_000_000 + k * (300_000 if i == 0 else 40_000 + 1000 * i), 20000.0) for i, m in enumerate(water)], tz)
        t, k = t + 6 * 3600, k + 1
    wt = _ok(c.post(f"{WA}/tariffs", json={"name": "Water and sewage", "water_price": "10.20", "sewage_price": "5.10", "effective_from": "2025-01-01"}))
    for i in range(5):
        acc = _ok(c.post(f"{WA}/accounts", json={"name": f"Water account {i + 1}", "customer_id": people[i]["id"], "tariff_id": wt["id"], "formula": {"ast": {"m": water[i + 1]}},
                                                 "first_period_start": str(months[0][0]), "auto_mode": "off"}))
        for j, m in enumerate(months):
            bills["water"] += life(WA, acc["id"], m, STATES[(i + j) % 7] if j < 4 else STATES[(i + j) % 8])

    # the people: roles, one whose pages are chosen one by one, one shut out of a page, one who sees no recorder; a role with a choice
    roles = ["viewer", "operator", "site_admin", "viewer", "operator", "viewer", "operator", "viewer"]
    for i, role in enumerate(roles):
        _ok(c.get(f"{API}/me", headers={"X-SW-Dev-User": f"user{i}"}))
    with db.connection() as conn:
        known = {r[0] for r in conn.execute("SELECT DISTINCT role_id FROM role_permissions")} if conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'role_permissions'").fetchone() else set(roles)
        for i, role in enumerate(roles):
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) VALUES (?, 'user', ?, ?, 'installation', '*', 'allow', ?, 'proof', ?)",
                         (f"proof-binding-{i}", f"dev-user{i}", role if role in known else "viewer", permission_revision(conn), now_iso()))
    full, shut = {"live": True, "rec": True, "exp": True}, {"live": False, "rec": False, "exp": False}
    def choose(kind: str, who: str, access: dict[str, Any], recorders: dict[str, Any]) -> None:
        _ok(c.put(f"{API}/access/page-access/{kind}/{who}", json={"access": access, "recorders": recorders, "revision": 0}))
    choose("user", "dev-user0", {"mode": "only", "open": ["#/live/wall"]}, {"mode": "all", "all": full})
    choose("user", "dev-user1", {"mode": "except", "closed": ["#/investigate/playback"]}, {"mode": "all", "all": full})
    choose("user", "dev-user4", {"mode": "perm"}, {"mode": "list", "all": shut, "each": {"demo-recorder": {**full, "exp": False}}})
    choose("role", "viewer", {"mode": "except", "closed": ["#/investigate/exports"]}, {"mode": "all", "all": full})

    # settings, alerts of the meters, and the PDF of every second sealed bill (the others are rendered after the upgrade)
    _ok(c.patch(f"{API}/settings", json={"ui.global_search": "all"}))
    with db.connection() as conn:
        for i, kind in enumerate(("silent", "voltage", "spread", "pf", "gap", "never")):
            conn.execute("INSERT INTO energy_meter_alerts(id, meter_id, kind, slot, value_num, limit_num, missing, started_at, ended_at, end_reason) VALUES (?,?,?,?,?,?,0,?,?,?)",
                         (f"proof-alert-{i}", ids[60 + i], kind, "1", 250.0, 240.0, now_iso(), None if i % 2 else now_iso(), None if i % 2 else "back_to_normal"))
        set_setting(conn, "app.version", __import__("smplwise").__version__)
    sealed = [b for b, how in bills["electricity"] if "draft" not in how]
    for n, b in enumerate(sealed[::2]):
        c.app.state.__dict__.get("_state", {}).pop("energy_guards", None)
        r = c.get(f"{E}/bills/{b}/pdf", headers={"X-SW-Dev-User": "admin"})
        while r.status_code == 429:
            time.sleep(5)
            r = c.get(f"{E}/bills/{b}/pdf")
        assert r.status_code == 200 and r.content[:5] == b"%PDF-", f"pdf {n}: {r.status_code} {r.text[:300]}"
    out.write_text(json.dumps({"meters": ids, "bills": bills, "water_meters": water, "buildings": buildings, "sealed": sealed, "with_pdf": sealed[::2], "months": [[str(a), str(b)] for a, b in months]}))


def child_start(data: Path, out: Path) -> None:
    """One start: the time to a working application, and what it migrated."""
    import logging

    logging.basicConfig(level=logging.INFO, stream=sys.stderr)
    import smplwise.main  # noqa: F401 - the import is not the upgrade
    from smplwise import db as dbmod
    from smplwise.services import backup as backup_svc

    took: dict[str, float] = {}

    def timed(owner: Any, name: str) -> None:
        real = getattr(owner, name)

        def run(*a: Any, **k: Any) -> Any:
            t = time.perf_counter()
            try:
                return real(*a, **k)
            finally:
                took[name] = round(took.get(name, 0) + time.perf_counter() - t, 3)
        setattr(owner, name, run)
    timed(dbmod.Database, "migrate")
    timed(dbmod.Database, "ensure_migration_objects")
    timed(backup_svc, "pre_upgrade")
    t0 = time.perf_counter()
    c = _app(data)
    ready = time.perf_counter() - t0
    r = c.get(f"{API}/me")
    import smplwise

    out.write_text(json.dumps({"seconds": round(ready, 2), "parts": took, "me": r.status_code, "version": smplwise.__version__, "backups": sorted(p.name for p in (data / "backups").glob("*")) if (data / "backups").is_dir() else []}))


def _version() -> None:
    """The version the new release will carry, when the tree does not say it yet: the copy before an upgrade is written by it."""
    if os.environ.get("SW_PROOF_VERSION"):
        import smplwise

        smplwise.__version__ = os.environ["SW_PROOF_VERSION"]


def child_cut(data: Path, out: Path) -> None:
    """A start that is killed: SW_PROOF_CUT = before:0264 | inside:0264 | after (all migrated, nothing of the start behind them ran)."""
    where, _, number = os.environ["SW_PROOF_CUT"].partition(":")
    from smplwise import db as dbmod

    die = lambda *_: os.kill(os.getpid(), getattr(signal, "SIGKILL", signal.SIGTERM))  # noqa: E731
    if where == "after":
        real = dbmod.Database.migrate

        def migrate(self: Any) -> list[int]:
            got = real(self)
            if self.path.name == FILES[0]:
                die()
            return got
        dbmod.Database.migrate = migrate
    else:
        read, opened = Path.read_text, dbmod.Database._open

        def read_text(self: Path, *a: Any, **k: Any) -> str:
            sql = read(self, *a, **k)
            if self.suffix == ".sql" and self.name.startswith(number) and self.parent.name == "migrations":
                if where == "before":
                    die()
                return sql + "\nSELECT sw_proof_die();\n"
            return sql

        def _open(self: Any, *a: Any, **k: Any) -> Any:
            conn = opened(self, *a, **k)
            conn.create_function("sw_proof_die", 0, die)
            return conn
        Path.read_text, dbmod.Database._open = read_text, _open
    _app(data)
    out.write_text("not killed")


SLOW_S = 25


def _ask(c: Any, url: str) -> tuple[int, bytes, str]:
    box: dict[str, Any] = {}

    def go() -> None:
        try:
            with c.stream("GET", url) as r:
                if "event-stream" in r.headers.get("content-type", "") or "multipart/x-mixed" in r.headers.get("content-type", ""):
                    box["r"] = (r.status_code, b"stream", r.headers.get("content-type", ""))
                    return
                box["r"] = (r.status_code, r.read(), r.headers.get("content-type", ""))
        except BaseException as e:  # noqa: BLE001
            box["r"] = (599, repr(e).encode()[:300], "")
    th = threading.Thread(target=go, daemon=True)
    th.start()
    th.join(SLOW_S)
    return box.get("r", (0, b"no answer in time", ""))


def _routes(app: Any) -> list[tuple[str, list[str]]]:
    out = []

    def walk(routes: Any, prefix: str = "") -> None:
        for r in routes:
            inner = getattr(r, "routes", None) or getattr(getattr(r, "original_router", None), "routes", None)
            path = getattr(r, "path", None)
            if path is not None and "GET" in (getattr(r, "methods", None) or ()):
                out.append((prefix + path, [p for p in getattr(r, "param_convertors", {})]))
            elif inner:
                ctx = getattr(r, "include_context", None)
                walk(inner, prefix + (getattr(ctx, "prefix", "") or ""))
    walk(app.routes)
    return sorted({p: q for p, q in out}.items())


# the value of a path parameter: the first row of a table. A parameter that is not here takes the word "proof-none" (the route must refuse it
# with the same status in both releases)
PARAMS = {"aid": "SELECT id FROM energy_accounts ORDER BY id LIMIT 1", "bid": "SELECT id FROM energy_bills ORDER BY id LIMIT 1", "cid": "SELECT id FROM energy_customers ORDER BY id LIMIT 1",
          "tid": "SELECT id FROM energy_tariffs ORDER BY id LIMIT 1", "meter_id": "SELECT id FROM energy_meters WHERE status = 'active' ORDER BY display_name LIMIT 1",
          "floor_id": "SELECT id FROM floors ORDER BY id LIMIT 1", "building_id": "SELECT id FROM buildings ORDER BY id LIMIT 1", "site_id": "SELECT id FROM sites ORDER BY id LIMIT 1",
          "camera_id": "SELECT id FROM cameras ORDER BY id LIMIT 1", "recorder_id": "SELECT id FROM recorders LIMIT 1", "unit_id": "SELECT id FROM tenant_units ORDER BY id LIMIT 1",
          "card_id": "SELECT id FROM tenant_cards ORDER BY id DESC LIMIT 1", "inquiry_id": "SELECT id FROM tenant_inquiries ORDER BY id LIMIT 1", "message_id": "SELECT id FROM tenant_messages ORDER BY id LIMIT 1",
          "user_id": "SELECT id FROM users ORDER BY id LIMIT 1", "subject_id": "SELECT subject_id FROM page_access WHERE subject_kind = 'user' ORDER BY 1 LIMIT 1", "kind": "SELECT 'user'",
          "year": "SELECT '2026'", "charge_id": "SELECT id FROM tenant_charges ORDER BY id LIMIT 1"}
WATER = {"aid": "SELECT id FROM water_accounts ORDER BY id LIMIT 1", "bid": "SELECT id FROM water_bills ORDER BY id LIMIT 1", "tid": "SELECT id FROM water_tariffs ORDER BY id LIMIT 1",
         "meter_id": "SELECT id FROM water_meters ORDER BY id LIMIT 1"}


def child_routes(data: Path, out: Path) -> None:
    """Every GET route, with ids that are there; what each sealed bill says, and its PDF."""
    c = _app(data)
    conn = sqlite3.connect(data / FILES[0])
    values: dict[str, str] = {}

    def value(path: str, name: str) -> str:
        sql = (WATER.get(name) if "/infra/water" in path else None) or PARAMS.get(name)
        key = f"{'water' if '/infra/water' in path else ''}:{name}"
        if key not in values:
            try:
                row = conn.execute(sql).fetchone() if sql else None
            except sqlite3.Error:
                row = None
            values[key] = str(row[0]) if row else "proof-none"
        return values[key]

    asked = os.environ.get("SW_PROOF_URLS")
    urls: dict[str, str] = json.loads(Path(asked).read_text()) if asked else {}
    for path, params in _routes(c.app):
        url = path
        for p in params:
            for form in ("{" + p + "}", "{" + p + ":path}", "{" + p + ":int}"):
                url = url.replace(form, value(path, p))
        urls.setdefault(path, url)
    answers = {}
    for path, url in urls.items():
        t0 = time.perf_counter()
        code, body, kind = _ask(c, url)
        answers[path] = {"url": url, "status": code, "ms": round((time.perf_counter() - t0) * 1000), "sha": hashlib.sha256(body).hexdigest(), "type": kind.split(";")[0],
                         "body": body[:200_000].decode("utf-8", "replace") if "json" in kind or code >= 500 or not code else ""}
    out.write_text(json.dumps({"answers": answers}))
    sys.stdout.flush()
    os._exit(0)  # a route that never answered keeps its thread


def _words(pdf: bytes) -> str:
    """The characters a PDF says, in any order: a page that is laid out otherwise gives them in another order."""
    import pymupdf

    return "".join(sorted("".join("".join(page.get_text().split()) for page in pymupdf.open(stream=pdf, filetype="pdf"))))


def _look(pdf: bytes) -> str:
    """What a PDF shows: the pixels and the words of its pages. The bytes of a new render always differ (the engine's own ids and font names)."""
    import pymupdf

    h = hashlib.sha256()
    doc = pymupdf.open(stream=pdf, filetype="pdf")
    for page in doc:
        h.update(page.get_pixmap(matrix=pymupdf.Matrix(2, 2)).samples)
        h.update(page.get_text().encode())
    return f"{len(doc)} pages {h.hexdigest()}"


def child_bills(data: Path, out: Path) -> None:
    conn = sqlite3.connect(data / FILES[0])
    # the bills whose file was kept before this run asked for any
    stored = {r[0]: [r[1], r[2]] for r in conn.execute("SELECT id, pdf_path, pdf_sha256 FROM energy_bills WHERE pdf_path IS NOT NULL")}
    c = _app(data)
    from smplwise.services import energy_limits

    energy_limits.take_pdf = lambda *_: None  # the limit of a person's renders in a minute is not what is proven here
    got: dict[str, Any] = {}
    only = set(json.loads(os.environ["SW_PROOF_PDFS"])) if "SW_PROOF_PDFS" in os.environ else None  # a render takes seconds: a sample where all of them were compared already
    for kind, base, table in (("electricity", f"{API}/energy", "energy_bills"), ("water", f"{API}/infra/water", "water_bills")):
        for bid, state in conn.execute(f"SELECT id, state FROM {table} ORDER BY id").fetchall():
            r = c.get(f"{base}/bills/{bid}")
            item = {"kind": kind, "state": state, "status": r.status_code, "json": r.json() if r.status_code == 200 else r.text[:300]}
            if state != "draft" and (only is None or bid in only):
                p = c.get(f"{base}/bills/{bid}/pdf")
                while p.status_code == 429:
                    time.sleep(4)
                    p = c.get(f"{base}/bills/{bid}/pdf")
                item |= {"pdf": p.status_code, "pdf_sha": hashlib.sha256(p.content).hexdigest() if p.status_code == 200 else None, "pdf_bytes": len(p.content), "pdf_look": _look(p.content) if p.status_code == 200 else None, "pdf_words": _words(p.content) if p.status_code == 200 else ""}
            got[bid] = item
    lists = {p: _ok(c.get(p)) for p in (f"{API}/energy/bills", f"{API}/infra/water/bills")}
    out.write_text(json.dumps({"bills": got, "stored": stored, "lists": lists}))


def child_backup(data: Path, out: Path) -> None:
    c = _app(data)
    from smplwise.services import backup

    body = {"note": "proof", "include_audit": True, "backup_password": "proof-archive-password-1"}
    e = _ok(c.post(f"{API}/backups", json=body))
    out.write_text(json.dumps({"name": e["name"], "path": str(backup.backups_dir(c.app.state.settings) / e["name"]), "entry": e}))


def child_restore(data: Path, out: Path) -> None:
    c = _app(data)
    src = Path(os.environ["SW_PROOF_ARCHIVE"])
    r = c.post(f"{API}/backups/upload", files={"file": (src.name, io.BytesIO(src.read_bytes()), "application/zip")})
    if r.status_code != 201:
        out.write_text(json.dumps({"upload": r.status_code, "answer": r.json()}))
        return
    t0 = time.perf_counter()
    q = c.post(f"{API}/backups/{r.json()['name']}/restore", json={"mode": os.environ.get("SW_PROOF_MODE", "replace"), "scope": "project+access", "confirm": "RESTORE", **json.loads(os.environ.get("SW_PROOF_BODY", "{}"))})
    out.write_text(json.dumps({"upload": 201, "status": q.status_code, "seconds": round(time.perf_counter() - t0, 2), "answer": q.json() if "json" in q.headers.get("content-type", "") else q.text[:500]}))


def child_use(data: Path, out: Path) -> None:
    """The new release's own features, once each: a customer with his places and people, a unit type, a corrected ratio, a meter with a time of its own."""
    c = _app(data)
    conn = sqlite3.connect(data / FILES[0])
    seed = json.loads(os.environ["SW_PROOF_SEED"])
    ids = seed["meters"]
    done: dict[str, Any] = {}
    _ok(c.patch(f"{API}/settings", json={"customers.enabled": "true"}))
    energy = [r[0] for r in conn.execute("SELECT id FROM energy_customers ORDER BY customer_number LIMIT 3")]
    places = conn.execute("SELECT u.id, (SELECT id FROM tenant_cards k WHERE k.unit_id = u.id AND k.removed_at IS NULL LIMIT 1) FROM tenant_units u WHERE u.deleted_at IS NULL AND u.kind = 'apartment' "
                          "ORDER BY u.id LIMIT 4").fetchall()
    for i, (unit, card) in enumerate(places):
        body: dict[str, Any] = {"name": f"Customer card {i}", "holdings": [{"unit_id": unit, "starts_on": "2026-01-01"}], "contacts": [card] if card else []}
        if i < len(energy):
            body["energy_customer_id"] = energy[i]
        r = c.post(f"{API}/customers", json=body)
        done[f"customer {i}"] = r.status_code if r.status_code == 201 else [r.status_code, r.text[:300]]
    t = _ok(c.post(f"{API}/tenants/unit-types", json={"name": "Hotel room", "plural": "Hotel rooms", "base": "apartment"}))
    key = conn.execute("SELECT key FROM tenant_unit_types ORDER BY created_at DESC LIMIT 1").fetchone()[0]
    unit, rev = conn.execute("SELECT id, revision FROM tenant_units WHERE deleted_at IS NULL AND kind = 'apartment' ORDER BY id DESC LIMIT 1").fetchone()
    _ok(c.patch(f"{API}/tenants/units/{unit}", json={"revision": rev, "type": key}))
    done["unit type"] = bool(t)
    first = seed["months"][-1][1]
    can = c.get(f"{API}/energy/meters/{ids[90]}/ratio").status_code == 200  # METERS-RATIO-2790 is not in every release after 2.78
    for i, ratio in ((90, 40), (1, 60)) if can else ():  # one that no bill holds; one that is in a formula, from after the last bill on
        m = _ok(c.get(f"{API}/energy/meters/{ids[i]}"))
        day = dt.date.fromisoformat(first) + dt.timedelta(days=3)
        r = c.post(f"{API}/energy/meters/{ids[i]}/ratio", json={"revision": m["revision"], "ratio": ratio, "effective_date": str(day), "note": "proof"})
        done[f"ratio {i}"] = [r.status_code, r.json().get("preview", r.json()) if r.status_code != 200 else r.json()["preview"]]
    m = _ok(c.get(f"{API}/energy/meters/{ids[91]}"))
    _ok(c.patch(f"{API}/energy/meters/{ids[91]}", json={"revision": m["revision"], "stale_after_minutes": 1440}))
    out.write_text(json.dumps(done))


def child_customers(data: Path, out: Path) -> None:
    """Customer cards in the new release, without a turnover: made for a place, matched with a billing customer (by hand and from the suggestions),
    one that got its billing customer and first account here, and a name that was changed on the card."""
    c = _app(data)
    conn = sqlite3.connect(data / FILES[0])
    seed = json.loads(os.environ["SW_PROOF_SEED"])
    ids, months = seed["meters"], seed["months"]
    done: dict[str, Any] = {}
    _ok(c.patch(f"{API}/settings", json={"customers.enabled": "true"}))
    was = conn.execute("SELECT id, customer_number, name, phone FROM energy_customers ORDER BY customer_number").fetchall()
    places = conn.execute("SELECT u.id, (SELECT id FROM tenant_cards k WHERE k.unit_id = u.id AND k.removed_at IS NULL LIMIT 1) FROM tenant_units u WHERE u.deleted_at IS NULL AND u.kind = 'apartment' "
                          "ORDER BY u.id LIMIT 8").fetchall()
    cards = []
    for i, (unit, card) in enumerate(places[:5]):  # 0-2 matched with a billing customer, with a phone the bills did not have; 3-4 without bills
        body: dict[str, Any] = {"name": f"Card {i}", "phone": f"050-000000{i}", "holdings": [{"unit_id": unit, "starts_on": "2026-01-01"}], "contacts": [card] if card else []}
        if i < 3:
            body["energy_customer_id"] = was[i][0]
        cards.append(_ok(c.post(f"{API}/customers", json=body)))
    done["suggestions"] = len(_ok(c.get(f"{API}/customers/suggestions")).get("items", []))
    r = c.post(f"{API}/customers/suggestions", json={"items": [{"energy_customer_id": was[5][0], "unit_id": places[5][0], "card_ids": [], "same": True},
                                                               {"energy_customer_id": was[6][0], "unit_id": places[6][0], "card_ids": [], "same": False}]})
    done["answers"] = [r.status_code, r.text[:200]]
    one = _ok(c.get(f"{API}/customers/{cards[0]['id']}"))
    _ok(c.patch(f"{API}/customers/{cards[0]['id']}", json={"revision": one["revision"], "name": "A name changed on the card"}))
    _ok(c.post(f"{API}/customers/{cards[3]['id']}/billing", json={"revision": cards[3]["revision"]}))
    eid = conn.execute("SELECT energy_customer_id FROM customers WHERE id = ?", (cards[3]["id"],)).fetchone()[0]
    tariff = conn.execute("SELECT id FROM energy_tariffs ORDER BY created_at LIMIT 1").fetchone()[0]
    acc = _ok(c.post(f"{API}/energy/accounts", json={"name": "Account of a new customer", "customer_id": eid, "formula": {"ast": {"m": ids[60]}}, "tariff_id": tariff, "period_months": 1,
                                                     "period_anchor_day": 1, "first_period_start": months[-2][0], "auto_mode": "off"}))
    b = _ok(c.post(f"{API}/energy/accounts/{acc['id']}/bills", json={"period": {"from": months[-2][0], "to": months[-2][1]}, "client_request_id": "proof-new-customer-1"}))
    b = _ok(c.post(f"{API}/energy/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": "proof-new-customer-2"}))
    done["a new customer"] = {"account": acc["id"], "first bill": b["number"]}
    done["rows"] = {t: conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("customers", "customer_holdings", "customer_contacts", "customer_not_same")}
    old = {r[0]: r[1:] for r in was}
    done["billing customers that are not as they were"] = [[old.get(r[0]), r[1:]] for r in conn.execute("SELECT id, customer_number, name, phone FROM energy_customers ORDER BY customer_number") if old.get(r[0]) != r[1:]]
    out.write_text(json.dumps(done, ensure_ascii=False), encoding="utf-8")


def child_person(data: Path, out: Path) -> None:
    """The OLD release: a resident with inquiries is also a customer with a bill in his name, whose file was kept; and another resident without bills."""
    c = _app(data)
    conn = sqlite3.connect(data / FILES[0])
    people = conn.execute("SELECT c.id, c.name, c.phone, c.unit_id FROM tenant_cards c WHERE c.removed_at IS NULL AND c.purged_at IS NULL AND c.phone != '' AND c.name != '' "
                          "ORDER BY (SELECT COUNT(*) FROM tenant_inquiries q WHERE q.card_id = c.id) DESC, c.id").fetchall()
    one = people[0]
    two = next(x for x in people if x[3] != one[3] and x[1] != one[1])
    bill, cid, revision = conn.execute("SELECT b.id, k.id, k.revision FROM energy_bills b JOIN energy_accounts a ON a.id = b.account_id JOIN energy_customers k ON k.id = a.customer_id "
                                       "WHERE b.state = 'draft' AND b.replaces_bill_id IS NULL ORDER BY b.id LIMIT 1").fetchone()
    _ok(c.patch(f"{API}/energy/customers/{cid}", json={"base_revision": revision, "name": one[1], "phone": one[2]}))
    b = _ok(c.get(f"{API}/energy/bills/{bill}"))
    b = _ok(c.post(f"{API}/energy/bills/{bill}/issue", json={"row_version": b["row_version"], "client_request_id": "proof-his-bill"}))
    assert b["snapshot"]["customer"]["name"] == one[1] and c.get(f"{API}/energy/bills/{bill}/pdf").status_code == 200
    out.write_text(json.dumps({"people": [{"card": x[0], "name": x[1], "phone": x[2], "unit": x[3]} for x in (one, two)], "customer": cid, "bill": bill, "number": b["number"]}, ensure_ascii=False), encoding="utf-8")


def child_cards(data: Path, out: Path) -> None:
    """The NEW release: a customer card for each of the two, the first with his bills."""
    c = _app(data)
    who = json.loads(os.environ["SW_PROOF_WHO"])
    _ok(c.patch(f"{API}/settings", json={"customers.enabled": "true"}))
    made = [_ok(c.post(f"{API}/customers", json={"name": x["name"], "phone": x["phone"], "holdings": [{"unit_id": x["unit"], "starts_on": "2026-01-01"}], "contacts": [x["card"]],
                                                 **({"energy_customer_id": who["customer"]} if i == 0 else {})}))["id"] for i, x in enumerate(who["people"])]
    out.write_text(json.dumps(made))


def child_erase(data: Path, out: Path) -> None:
    """Both are erased as asked: recorded by one manager, carried out by another. The days of waiting are over."""
    c = _app(data)
    who = json.loads(os.environ["SW_PROOF_WHO"])
    from smplwise.db import now_iso, permission_revision
    _ok(c.get(f"{API}/me", headers={"X-SW-Dev-User": "second"}))
    with sqlite3.connect(data / FILES[0]) as conn:
        conn.row_factory = sqlite3.Row
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) VALUES ('proof-binding-second', 'user', 'dev-second', 'system_admin', 'installation', '*', 'allow', ?, 'proof', ?)",
                     (permission_revision(conn), now_iso()))
    got = []
    for x in who["people"]:
        r = _ok(c.post(f"{API}/tenants/privacy/requests", json={"card_id": x["card"], "kind": "erase", "attested": True, "channel": "written"}))["request"]
        with sqlite3.connect(data / FILES[0]) as conn:
            conn.execute("UPDATE tenant_privacy_requests SET hold_until = '2026-01-01T00:00:00Z' WHERE id = ? AND hold_until IS NOT NULL", (r["id"],))
        r = c.post(f"{API}/tenants/privacy/requests/{r['id']}/fulfil", json={"revision": r["revision"], "confirm": "ERASE"}, headers={"X-SW-Dev-User": "second"})
        got.append(r.json()["request"]["state"] if r.status_code == 200 else [r.status_code, r.text[:300]])
    out.write_text(json.dumps({"states": got}))


def child_hold(data: Path, out: Path) -> None:
    """The NEW release: one customer has a whole floor, another a unit on a second one. Then both floors are to be deleted."""
    c = _app(data)
    _ok(c.patch(f"{API}/settings", json={"customers.enabled": "true"}))
    if "SW_PROOF_FLOORS" in os.environ:
        who = json.loads(os.environ["SW_PROOF_FLOORS"])
    else:
        conn = sqlite3.connect(data / FILES[0])
        floors = conn.execute("SELECT f.id, MIN(u.id) FROM floors f JOIN tenant_units u ON u.floor_id = f.id WHERE f.deleted_at IS NULL AND u.deleted_at IS NULL AND u.kind = 'apartment' "
                              "GROUP BY f.id ORDER BY f.id LIMIT 2").fetchall()
        who = {"floors": [f for f, _u in floors], "names": ["Holder of a floor", "Holder of a unit"]}
        who["customers"] = [_ok(c.post(f"{API}/customers", json={"name": who["names"][i], "holdings": [{**x, "starts_on": "2026-01-01"}]}))["id"]
                            for i, x in enumerate(({"floor_id": floors[0][0]}, {"unit_id": floors[1][1]}))]
    who["answers"] = []
    for i, f in enumerate(who["floors"]):
        for q in ("", "?force=true"):
            r = c.delete(f"{API}/floors/{f}{q}")
            who["answers"].append([r.status_code, *((r.json().get("code"), who["names"][i] in r.json().get("user_message", "")) if r.content else ())])
    out.write_text(json.dumps(who))


def child_remove(data: Path, out: Path) -> None:
    """Either release: the floors are deleted. Meters stand on them, so by hand the stays end only with a turnover; while the customers are switched
    off nobody is asked, the floor goes and the stays end with it."""
    c = _app(data)
    who = json.loads(os.environ["SW_PROOF_FLOORS"])
    known = bool(os.environ.get("SW_PROOF_END"))  # the new release, with its customers
    if known:
        _ok(c.patch(f"{API}/settings", json={"customers.enabled": "false"}))
    gone = [(r.status_code, r.text[:200]) for r in (c.delete(f"{API}/floors/{f}?force=true") for f in who["floors"])]
    if known:
        _ok(c.patch(f"{API}/settings", json={"customers.enabled": "true"}))
    out.write_text(json.dumps({"switched off for it": known, "gone": [a for a, _ in gone], "said": [b for _, b in gone]}))


def child_issue(data: Path, out: Path) -> None:
    """New bills by this release: every draft is issued, every period of a void bill is billed again, and the next month of an account that is named."""
    c = _app(data)
    conn = sqlite3.connect(data / FILES[0])
    months = json.loads(os.environ["SW_PROOF_SEED"])["months"]
    got: dict[str, Any] = {}
    n = 0

    def rid() -> str:
        nonlocal n
        n += 1
        return f"proof-issue-{n:06d}"

    def issue(base: str, b: dict[str, Any], key: str) -> None:
        r = c.post(f"{base}/bills/{b['id']}/issue", json={"row_version": b["row_version"], "client_request_id": rid()})
        if r.status_code != 200:
            got[key] = [r.status_code, r.text[:300]]
            return
        doc = r.json()
        snap = doc["snapshot"]
        for k in ("id", "issued_at", "calculated_at", "generated_at", "computed_at", "created_at"):
            snap.pop(k, None)
            snap.get("bill", {}).pop(k, None)
        meta = {k: v for k, v in snap.pop("meta", {}).items() if k not in ("computed_at", "software_version")}  # when, and by which release
        got[key] = {"number": doc["number"], "total": doc["total"], "state": doc["state"], "snapshot": snap, "meta": meta}
    for kind, base, table, accounts in (("electricity", f"{API}/energy", "energy_bills", "energy_accounts"), ("water", f"{API}/infra/water", "water_bills", "water_accounts")):
        name = dict(conn.execute(f"SELECT id, name FROM {accounts}").fetchall())
        drafts = conn.execute(f"SELECT id, account_id, period_start, revision FROM {table} WHERE state = 'draft' ORDER BY period_start, account_id, id").fetchall()
        void = conn.execute(f"SELECT account_id, period_start, period_end FROM {table} t WHERE state = 'void' AND replaced_by_bill_id IS NULL AND NOT EXISTS (SELECT 1 FROM {table} x WHERE x.replaces_bill_id = t.id) "
                            "ORDER BY period_start, account_id, id").fetchall()
        for bid, aid, start, rev in drafts:
            issue(base, _ok(c.get(f"{base}/bills/{bid}")), f"{kind}, {name[aid]}, {start}, draft {rev}")
        todo = [(aid, a, str(dt.date.fromisoformat(b) - dt.timedelta(days=1)), "again after void") for aid, a, b in void]
        todo += [(aid, *months[-1], "next month") for aid in [os.environ.get("SW_PROOF_ACCOUNT", "")] if aid in name]
        for aid, a, b, what in todo:
            r = c.post(f"{base}/accounts/{aid}/bills", json={"period": {"from": a, "to": b}, "client_request_id": rid()})
            key = f"{kind}, {name[aid]}, {a}, {what}"
            if r.status_code == 201:
                issue(base, r.json(), key)
            else:
                got[key] = [r.status_code, r.text[:300]]
    used = [r[0] for r in conn.execute("SELECT number FROM energy_bills WHERE number IS NOT NULL UNION ALL SELECT number FROM water_bills WHERE number IS NOT NULL")]
    out.write_text(json.dumps({"bills": got, "numbers": len(used), "different numbers": len(set(used))}, ensure_ascii=False), encoding="utf-8")


def child_read(data: Path, out: Path) -> None:
    """The answers a person would notice: what the meters used, for the ones the new features touched."""
    c = _app(data)
    ids = json.loads(os.environ["SW_PROOF_SEED"])["meters"]
    got = {}
    for i in (1, 90, 91, 92):
        m = _ok(c.get(f"{API}/energy/meters/{ids[i]}"))
        got[str(i)] = {k: m.get(k) for k in ("display_name", "ratio", "month_kwh", "today_kwh", "last_reading_kwh", "status", "stale_after_minutes") if k in m}
    out.write_text(json.dumps(got))


def child_feed(data: Path, out: Path) -> None:
    """Readings given to the store of this release, and what it made of them: SW_PROOF_FEED = {meter: [[seconds after the last accepted reading, Wh above
    it], ...]}; from 10^9 on the number itself (a counter that began again)."""
    from zoneinfo import ZoneInfo

    from smplwise.services import energy_store as est

    c = _app(data)
    es = est.store_for(c.app.state.settings)
    ids = json.loads(os.environ["SW_PROOF_SEED"])["meters"]
    conn = sqlite3.connect(data / "energy.db")
    marks = Path(os.environ["SW_PROOF_MARKS"])  # the level each meter had before the first of these readings
    mark = json.loads(marks.read_text()) if marks.exists() else {}
    got: dict[str, Any] = {}
    for i, points in json.loads(os.environ["SW_PROOF_FEED"]).items():
        ext = ids[int(i)]
        mid = conn.execute("SELECT meter_id FROM meter_map WHERE ext_id = ?", (ext,)).fetchone()[0]
        if i not in mark:
            mark[i] = [*conn.execute("SELECT last_ts, last_value_wh FROM cursor WHERE meter_id = ?", (mid,)).fetchone(), conn.execute("SELECT SUM(wh) FROM intervals WHERE meter_id = ?", (mid,)).fetchone()[0]]
        t0, v0, had = mark[i]
        for after, wh in points:
            es.apply([est.Sample(ext, t0 + after, v0 + wh if wh < 10 ** 9 else wh - 10 ** 9, 100.0)], ZoneInfo("Asia/Jerusalem"))
        cur = conn.execute("SELECT last_ts, last_value_wh, held_ts, held_value_wh, held_kind FROM cursor WHERE meter_id = ?", (mid,)).fetchone()
        used = conn.execute("SELECT SUM(wh) FROM intervals WHERE meter_id = ?", (mid,)).fetchone()[0] - had
        got[i] = {"level": cur[1] - v0, "held": None if cur[2] is None else [cur[3] - v0, cur[4]], "wh_since": used}
    marks.write_text(json.dumps(mark))
    out.write_text(json.dumps(got))


HEALTH = ("/health/report", "/health/summary", "/health/modules", "/readiness", "/backups", "/notifications", "/reports/handover")


def child_full(data: Path, out: Path) -> None:
    """A start on a disk with no room for the copy: the archive fails while it is written. Then every place that could tell somebody is asked."""
    import errno
    import logging

    from smplwise.services import backup

    seen: list[str] = []
    keep = logging.Handler()
    keep.emit = lambda r: seen.append(f"{r.levelname} {r.getMessage()}") if "backup" in r.getMessage() else None  # type: ignore[method-assign]
    logging.getLogger("smplwise").addHandler(keep)
    real = backup.zipfile.ZipFile.writestr
    left = [200_000]

    def writestr(self: Any, info: Any, text: Any, *a: Any, **k: Any) -> Any:
        left[0] -= len(text)
        if left[0] < 0 and "pre-upgrade" in str(self.filename):
            raise OSError(errno.ENOSPC, "No space left on device")
        return real(self, info, text, *a, **k)
    backup.zipfile.ZipFile.writestr = writestr
    c = _app(data)
    said = {}
    for u in HEALTH:
        r = c.get(API + u)
        said[u] = (r.status_code, sorted({m.group(0) for m in re.finditer(r"[^\"]*(?:לפני שדרוג|לפני עדכון|pre.upgrade)[^\"]*", r.text)})[:6])
    checks = [x for x in c.get(API + "/health/report").json().get("checks", []) if "backup" in json.dumps(x)]
    out.write_text(json.dumps({"me": c.get(f"{API}/me").status_code, "log": seen, "said": said, "backup checks": checks,
                               "files": {q.name: q.stat().st_size for q in (data / "backups").glob("*")}}, ensure_ascii=False), encoding="utf-8")


CHILDREN = {"hold": child_hold, "remove": child_remove, "person": child_person, "cards": child_cards, "erase": child_erase, "use": child_use, "customers": child_customers, "issue": child_issue, "full": child_full, "read": child_read, "feed": child_feed, "seed": child_seed, "start": child_start, "cut": child_cut, "routes": child_routes, "bills": child_bills, "backup": child_backup, "restore": child_restore}


# ---------------------------------------------------------------- the parent

class Proof:
    def __init__(self, work: Path, old: Path, new: Path, version: str = "") -> None:
        self.work, self.trees, self.version = work, {"old": old, "new": new}, version
        self.failed: list[str] = []
        self.lines: list[str] = []

    def say(self, text: str) -> None:
        self.lines.append(text)
        print(text, flush=True)

    def check(self, ok: bool, text: str, detail: Any = "") -> bool:
        self.say(f"{'PASS' if ok else 'FAIL'} {text}" + (f": {detail}" if detail != "" and (not ok or isinstance(detail, str)) else ""))
        if not ok:
            self.failed.append(text)
        return ok

    def run(self, release: str, what: str, data: Path, name: str, timeout: int = 1500, may_die: bool = False, **env: str) -> dict[str, Any]:
        out = self.work / f"{name}.json"
        out.unlink(missing_ok=True)
        full = self.env(release, data, **env)
        with open(self.work / f"{name}.log", "wb") as log:
            p = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--child", what, "--data", str(data), "--out", str(out)], env=full, stdout=log, stderr=subprocess.STDOUT,
                               timeout=timeout, cwd=self.work)
        if p.returncode != 0 or not out.exists():
            if may_die:
                return {"exit": p.returncode}
            tail = (self.work / f"{name}.log").read_text(encoding="utf-8", errors="replace")[-3000:]
            raise RuntimeError(f"{release} {what} ({name}) ended with {p.returncode}:\n{tail}")
        text = out.read_text(encoding="utf-8")
        return json.loads(text) if text.startswith("{") else {"text": text}

    def env(self, release: str, data: Path, **more: str) -> dict[str, str]:
        clean = {k: v for k, v in os.environ.items() if not k.startswith(("SW_", "NVR_", "HA_", "SUPERVISOR"))}
        return {**clean, **{f"SW_{w}": "0" for w in WORKERS}, "SW_DATA_DIR": str(data), "SW_DEV_USER": "admin", "SW_MODE": "ha_only", "SW_OPTIONS_FILE": str(self.work / "none.json"),
                "SW_BOOTSTRAP_ADMIN": "admin", "SW_BILL_PDF_FALLBACK_S": "60", "SW_BILL_PDF_TIMEOUT_S": "120", "PYTHONPATH": str(self.trees[release] / BACKEND),
                "PYTHONUTF8": "1", **({"SW_PROOF_VERSION": self.version} if release == "new" and self.version else {}), **more}

    def copy(self, src: str, dst: str) -> Path:
        d = self.work / dst
        shutil.rmtree(d, ignore_errors=True)
        shutil.copytree(self.work / src, d)
        return d

    def sample(self) -> str:
        """Bills whose PDF is asked for after a restore: sixteen that were rendered in the old release, and six that never were."""
        s = self.load("seed")
        rest = [b for b in s["sealed"] if b not in s["with_pdf"]]
        return json.dumps(s["with_pdf"][:: max(1, len(s["with_pdf"]) // 16)][:16] + rest[:: max(1, len(rest) // 6)][:6])

    def keep(self, name: str, value: Any) -> Any:
        (self.work / f"{name}.json").write_text(json.dumps(value))
        return value

    def load(self, name: str) -> Any:
        return json.loads((self.work / f"{name}.json").read_text())


# what a start writes by itself, in either release (the version it is, the time it started); everything else that changed is a finding
OWN = {"smplwise.db.settings", "smplwise.db.schema_migrations", "smplwise.db.audit_log", "smplwise.db.users"}  # users: when each was last seen


def step_seed(p: Proof) -> None:
    d = p.work / "base"
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    t0 = time.perf_counter()
    p.run("old", "seed", d, "seed", timeout=2400)
    p.run("old", "start", d, "seed-start")  # the old release's own second start: what it settles is settled before the upgrade
    f = p.keep("facts-base", facts(d))
    rows = {n: sum(t["rows"] for t in v["tables"].values()) for n, v in f.items()}
    p.say(f"     built in {time.perf_counter() - t0:.0f} s; versions up to {max(f[FILES[0]]['versions'])}; rows {rows}")
    s = p.load("seed")
    count: dict[str, int] = {}
    for kind, items in s["bills"].items():
        for _, how in items:
            count[f"{kind}/{how}"] = count.get(f"{kind}/{how}", 0) + 1
    p.say("     bills " + ", ".join(f"{k} {v}" for k, v in sorted(count.items())))


def _changed_settings(a: Path, b: Path) -> list[str]:
    def read(d: Path) -> dict[str, Any]:
        conn = sqlite3.connect(d / FILES[0])
        try:
            return dict(conn.execute("SELECT key, value FROM settings").fetchall())
        finally:
            conn.close()
    x, y = read(a), read(b)
    return sorted(f"{k}{' (new)' if k not in x else ' (gone)' if k not in y else ''}" for k in {*x, *y} if x.get(k) != y.get(k))


# the values a migration writes in columns that were there, by the name of its file (the number is the release train's): a counter life that ended
# before there were ratios had none
EXPECTED = {"meters_ratio_changes": ("energy_meter_epochs", "ratio")}


def _values(a: Path, b: Path, diff: list[str], expected: bool = False) -> dict[str, Any]:
    conn = sqlite3.connect(b / FILES[0])
    ratio = conn.execute("SELECT 1 FROM sqlite_master WHERE name = 'energy_meter_ratio_changes'").fetchone()
    conn.close()
    meant = {EXPECTED["meters_ratio_changes"]} if ratio else set()
    out = {}
    for line in diff:
        where = line.split(":")[0]
        if where in OWN or ".db." not in where:
            continue
        name, table = where.split(".db.")
        got = {c: v for c, v in changed_values(a, b, f"{name}.db", table).items() if ((table, c) in meant) == expected}
        if got:
            out[where] = got
    if not expected:
        out |= {x: "" for x in diff if ".db." not in x.split(":")[0] or "the table is gone" in x or "columns gone" in x}
    return out


def step_first(p: Proof) -> None:
    base = p.load("facts-base")
    d = p.copy("base", "up")
    s = p.run("new", "start", d, "first")
    f = p.keep("facts-up", facts(d, cols_of(base)))
    p.check(s["me"] == 200, "the new release starts on the old database", f"{s['seconds']} s, of them {s['parts']}")
    p.say(f"     migrations {[v for v in f[FILES[0]]['versions'] if v not in base[FILES[0]]['versions']]}; copy written before them: {[b for b in s['backups'] if 'pre-upgrade' in b]}")
    p.check(all(v["integrity"] == "ok" and v["fk"] == base.get(n, v)["fk"] for n, v in f.items()), "integrity and foreign keys", {n: (v["integrity"], v["fk"]) for n, v in f.items()})
    diff = differences(base, f)
    values = _values(p.work / "base", d, diff)
    p.check(not values, "every row and every value that was there", values)
    p.say(f"     changed on purpose: {_values(p.work / 'base', d, diff, expected=True)}; settings {_changed_settings(p.work / 'base', d)}")
    new = {n: {t: v["rows"] for t, v in x["tables"].items() if t not in base.get(n, {"tables": {}})["tables"]} for n, x in f.items()}
    p.say(f"     new tables {new}")
    conn = sqlite3.connect(d / FILES[0])
    fresh = {f"{t}.{c}": conn.execute(f'SELECT COUNT("{c}"), COUNT(*) FROM "{t}"').fetchone() for t, v in facts(d)[FILES[0]]["tables"].items() if t in base[FILES[0]]["tables"]
             for c in v["cols"] if c not in base[FILES[0]]["tables"][t]["cols"]}
    conn.close()
    p.say(f"     new columns (rows that got a value, rows): {fresh}")


def step_serve(p: Proof) -> None:
    """The program as the add-on runs it (its own process, its own threads, a port), on the old database: the first start and the second."""
    import urllib.request

    d = p.copy("base", "serve")
    for turn in ("the first start", "the second start"):
        env = p.env("new", d, SW_HOST="127.0.0.1", SW_PORT="18279", SW_STARTUP_WARMUP="1", SW_ENERGY_SAMPLER="1", SW_SELF_HEAL="1", SW_LOG_LEVEL="info")
        log = p.work / "serve.log"
        t0, status, took = time.perf_counter(), 0, 0.0
        with open(log, "wb") as f:
            proc = subprocess.Popen([sys.executable, "-m", "smplwise"], env=env, stdout=f, stderr=subprocess.STDOUT, cwd=p.work)
            try:
                while proc.poll() is None and time.perf_counter() - t0 < 240 and not status:
                    try:
                        status = urllib.request.urlopen("http://127.0.0.1:18279/api/v1/me", timeout=5).status
                    except OSError:
                        time.sleep(0.5)
                took = time.perf_counter() - t0
                time.sleep(75 if status else 0)  # the sampler and the warm-up have their turn
                pages = {x: urllib.request.urlopen(f"http://127.0.0.1:18279{API}{x}", timeout=60).status for x in ("/health", "/energy/control", "/energy/meters", "/energy/bills", "/infra/water/meters", "/settings")} if status else {}
            finally:
                proc.terminate()
                try:
                    proc.wait(30)
                except subprocess.TimeoutExpired:
                    proc.kill()
        text = log.read_text(encoding="utf-8", errors="replace")
        bad = [x[:300] for x in text.splitlines() if " ERROR " in x or " CRITICAL " in x or x.startswith("Traceback")]
        p.check(status == 200 and set(pages.values()) == {200} and not bad, f"the program itself, {turn}", f"answered after {took:.0f} s from the launch" if status == 200 and not bad else (status, pages, bad[:6], text[-600:] if not status else ""))


def step_again(p: Proof) -> None:
    d = p.copy("up", "again")
    before = facts(d)
    s = p.run("new", "start", d, "again")
    after = facts(d, cols_of(before))
    diff = differences(before, after)
    p.check(after[FILES[0]]["versions"] == before[FILES[0]]["versions"] and all(after[n]["schema"] == before[n]["schema"] for n in before), "a second start migrates nothing and changes no table", f"{s['seconds']} s, of them {s['parts']}")
    p.check(not [x for x in diff if x.split(":")[0] not in OWN - {"smplwise.db.settings"}], "a second start changes no row", diff or "")
    p.check(len([b for b in s["backups"] if "pre-upgrade" in b]) == 1, "a second start writes no second copy", s["backups"])


def _strip(v: Any) -> Any:
    """A document without the clock: two answers a minute apart are the same when only these differ."""
    if isinstance(v, dict):
        return {k: _strip(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_strip(x) for x in v]
    return "<time>" if isinstance(v, str) and len(v) >= 16 and v[:2] == "20" and v[4:5] == "-" and v[10:11] in "T " else v


def _delta(a: Any, b: Any, at: str = "") -> list[str]:
    if isinstance(a, dict) and isinstance(b, dict):
        return [x for k in sorted({*a, *b}, key=str) for x in (_delta(a[k], b[k], f"{at}.{k}") if k in a and k in b else [f"{at}.{k} {'new' if k in b else 'GONE'}"])]
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return [f"{at}[] {len(a)} -> {len(b)}"]
        return sorted({x for i in range(len(a)) for x in _delta(a[i], b[i], f"{at}[]")})
    return [] if a == b else [f"{at} {str(a)[:60]!r} -> {str(b)[:60]!r}"]


def step_routes(p: Proof) -> None:
    old, new, again = p.copy("base", "r-old"), p.copy("up", "r-new"), p.copy("base", "r-old2")
    a = p.run("old", "routes", old, "routes-old", timeout=3000)["answers"]
    p.keep("urls", {k: v["url"] for k, v in a.items()})
    b = p.run("new", "routes", new, "routes-new", timeout=3000, SW_PROOF_URLS=str(p.work / "urls.json"))["answers"]
    ok = sum(1 for v in a.values() if v["status"] == 200)
    p.say(f"     {len(a)} read routes in the old release ({ok} answer 200 here), {len(b)} in the new one")
    p.check(not [k for k in a if a[k]["status"] != b[k]["status"]], "every read route answers the same status as before", {k: (a[k]["status"], b[k]["status"], b[k]["body"][:160]) for k in a if a[k]["status"] != b[k]["status"]})
    bad = {k: (a.get(k, {}).get("status"), v["status"], v["body"][:200]) for k, v in b.items() if v["status"] in (0, 599) or v["status"] == 500}
    p.check(not bad, "no route fails", bad)
    p.say(f"     answers of 501-504, the same in both: {sorted(k for k, v in b.items() if 500 < v['status'] < 599)}")
    added = {k: v["status"] for k, v in b.items() if k not in a}
    p.say(f"     new routes: {added}")
    diff = {}
    for k, v in a.items():
        if v["type"] == "application/json" and v["status"] == b[k]["status"] == 200 and v["sha"] != b[k]["sha"]:
            try:
                d = _delta(_strip(json.loads(v["body"])), _strip(json.loads(b[k]["body"])))
            except ValueError:
                d = ["(too long to compare)"]
            if d:
                diff[k] = d[:200]
    p.keep("routes-diff", diff)
    z = p.run("old", "routes", again, "routes-old2", timeout=3000, SW_PROOF_URLS=str(p.work / "urls.json"))["answers"]
    moving = {k: {x.split(" ")[0] for x in _delta(_strip(json.loads(v["body"])), _strip(json.loads(z[k]["body"])))} for k, v in a.items() if k in diff and z[k]["status"] == 200}
    own = {k: [x for x in v if x.split(" ")[0] not in moving.get(k, set()) and not x.endswith(" new")] for k, v in diff.items()}
    p.say(f"     values that differ, and do not differ between two copies of the old release: { {k: v for k, v in own.items() if v} }")
    gone = {k: [x for x in v if x.endswith("GONE")] for k, v in diff.items() if any(x.endswith("GONE") for x in v)}
    p.say(f"     answers whose content differs beyond the clock: {len(diff)} (routes-diff.json); a field that is gone: {gone}")
    x, y, z = (p.run(r, "bills", d, n) for r, d, n in (("old", old, "bills-old"), ("new", new, "bills-new"), ("old", again, "bills-old2")))
    _same_bills(p, x, y, "after the upgrade")
    # the control: does the old release itself render the same file twice?
    asked = {k: v for k, v in x["bills"].items() if v.get("pdf_sha")}
    p.say(f"     the old release against itself, {len(asked)} PDFs: the same bytes {sum(1 for k, v in asked.items() if v['pdf_sha'] == z['bills'][k]['pdf_sha'])}, the same look {sum(1 for k, v in asked.items() if v['pdf_look'] == z['bills'][k]['pdf_look'])}")


def _plain(doc: Any) -> Any:
    """A bill without the name of the engine that drew its file: under load the simple engine takes over, in either release."""
    return {**doc, "pdf": {k: v for k, v in doc["pdf"].items() if k != "engine"}} if isinstance(doc, dict) and isinstance(doc.get("pdf"), dict) else doc


def _more(a: str, b: str) -> str:
    """The characters that only one of two PDFs says: "+ only the second, - only the first"."""
    from collections import Counter

    x, y = Counter(a), Counter(b)
    return f"+{''.join(sorted((y - x).elements()))[:60]} -{''.join(sorted((x - y).elements()))[:60]}"


def _same_bills(p: Proof, x: dict[str, Any], y: dict[str, Any], when: str) -> None:
    x, y = ({**d, "bills": {k: {**v, "json": _plain(v["json"])} for k, v in d["bills"].items()}} for d in (x, y))
    sealed = {k: v for k, v in x["bills"].items() if v["state"] != "draft"}
    bad = {k: _delta(v["json"], y["bills"].get(k, {}).get("json"))[:6] for k, v in sealed.items() if json.dumps(v["json"], sort_keys=True) != json.dumps(y["bills"].get(k, {}).get("json"), sort_keys=True)}
    p.check(not bad, f"every sealed bill is the same {when}", f"{len(sealed)} bills" if not bad else {k: bad[k] for k in list(bad)[:4]} | {"n": len(bad)})
    drafts = {k: _delta(v["json"], y["bills"].get(k, {}).get("json"))[:6] for k, v in x["bills"].items() if v["state"] == "draft" and v["json"] != y["bills"].get(k, {}).get("json")}
    p.check(not drafts, f"every draft is the same {when}", drafts or f"{len(x['bills']) - len(sealed)} drafts")
    pdf = {k: v for k, v in sealed.items() if v["kind"] == "electricity" and "pdf" in y["bills"].get(k, {"pdf": 0})}
    stored = {k for k in x["stored"]}
    kept = {k: v for k, v in pdf.items() if k in stored and v["state"] != "void"}  # a cancelled bill is always drawn again, with its mark
    wrong = [k for k, v in kept.items() if v["pdf"] != 200 or y["bills"][k]["pdf_sha"] != v["pdf_sha"]]
    p.check(not wrong, f"every PDF that was kept is the same byte for byte {when}", f"{len(kept)} files" if not wrong else {k: (kept[k]["pdf_bytes"], y["bills"][k]["pdf"], y["bills"][k]["pdf_bytes"], k in y["stored"]) for k in wrong[:4]} | {"n": len(wrong)})
    drawn = {k: v for k, v in pdf.items() if k not in kept}
    # drawn at each request: a void bill, with its mark, and a bill nobody asked the file of before. The layout is the one of the release that draws it
    said = [k for k, v in drawn.items() if v["pdf"] != 200 or y["bills"][k].get("pdf") != 200 or y["bills"][k].get("pdf_words") != v["pdf_words"]]
    p.check(not said, f"every PDF that is drawn now says the same {when}", f"{len(drawn)} files" if not said else {"n": len(said), "of": len(drawn), "more, less": sorted({_more(drawn[k]["pdf_words"], y["bills"][k].get("pdf_words") or "") for k in said})[:6]})
    look = [k for k, v in drawn.items() if y["bills"][k].get("pdf_look") != v["pdf_look"]]
    p.say(f"     of them pixel for pixel the same: {len(drawn) - len(look)}, laid out otherwise: {len(look)} ({sum(1 for k in look if drawn[k]['state'] == 'void')} void)")
    # `revision` moves with every event, also with a PDF that was drawn for this check
    odd = {k: _delta({**x["lists"][k], "revision": 0}, {**y["lists"][k], "revision": 0})[:5] for k in x["lists"]}
    p.check(not any(odd.values()), f"the lists of the bills are the same {when}", odd if any(odd.values()) else "")


def step_cut(p: Proof) -> None:
    base, up = p.load("facts-base"), p.load("facts-up")
    whole = facts(p.work / "up")
    added = [v for v in up[FILES[0]]["versions"] if v not in base[FILES[0]]["versions"]]
    for where in [f"{w}:{v:04d}" for v in added for w in ("before", "inside")] + ["after"]:
        d = p.copy("base", "cut")
        r = p.run("new", "cut", d, "cut", may_die=True, SW_PROOF_CUT=where)
        killed = r.get("exit") not in (None, 0)
        conn = sqlite3.connect(d / FILES[0])
        left = [v for (v,) in conn.execute("SELECT version FROM schema_migrations ORDER BY 1") if v in added]
        conn.close()
        old_starts = p.run("old", "start", p.copy("cut", "cut-old"), "cut-old", may_die=True) if where == f"inside:{added[-1]:04d}" else None
        s = p.run("new", "start", d, "cut-start")
        f = facts(d)
        same = f[FILES[0]]["schema"] == whole[FILES[0]]["schema"] and f[FILES[0]]["versions"] == whole[FILES[0]]["versions"]
        diff = [x for x in differences(whole, f) if x.split(":")[0] not in OWN]
        p.check(killed and s["me"] == 200 and same and not diff, f"cut {where}, then a start", f"{len(left)} of {len(added)} were in; the start took {s['seconds']} s" + (f"; the old release on what was left: {old_starts.get('me', old_starts)}" if old_starts else "")
                if killed and same and not diff else (r, s["me"], same, diff))
        if where.endswith(f"{added[-1]:04d}") and where.startswith("inside"):
            p.say(f"     copies written: {[b for b in s['backups'] if 'pre-upgrade' in b]}")
    shutil.rmtree(p.work / "cut", ignore_errors=True)
    shutil.rmtree(p.work / "cut-old", ignore_errors=True)


def step_repair(p: Proof) -> None:
    """A database where the unit types' migration is recorded and what it makes is not there (another numbering had its number): the start puts it right."""
    file = next((p.trees["new"] / BACKEND / "smplwise" / "migrations").glob("*_tenants_unit_types.sql"), None)
    if file is None:
        return p.say("     (no such migration in the new release)")
    number = int(file.name[:4])

    def rows(d: Path) -> list[Any]:
        conn = sqlite3.connect(d / FILES[0])
        try:
            return conn.execute("SELECT id, kind, type_key FROM tenant_units ORDER BY id").fetchall()
        finally:
            conn.close()
    want, whole = rows(p.work / "up"), facts(p.work / "up")
    for name, drop in (("nothing of it is there", ("tenant_unit_types", "tenant_unit_type_defaults")), ("only the column is missing", ())):
        d = p.copy("up", "repair")
        conn = sqlite3.connect(d / FILES[0])
        for t in drop:
            conn.execute(f"DROP TABLE {t}")
        conn.execute("ALTER TABLE tenant_units DROP COLUMN type_key")
        conn.commit()
        conn.close()
        s = p.run("new", "start", d, "repair")
        f = facts(d)
        got = rows(d)
        p.check(s["me"] == 200 and got == want and {x[1] for x in f[FILES[0]]["schema"]} == {x[1] for x in whole[FILES[0]]["schema"]}, f"{number:04d} recorded, {name}: the start repairs it and fills the rows",
                f"{sum(1 for r in got if r[2])} rows got their type" if got == want else {"rows": [x for x in zip(want, got) if x[0] != x[1]][:5], "me": s["me"]})
        t = p.run("new", "start", d, "repair2")
        diff = [x for x in differences(f, facts(d)) if x.split(":")[0] not in OWN]
        p.check(t["me"] == 200 and not diff, "     and the start after it changes nothing", diff)
    log = (p.work / "again.log").read_text(encoding="utf-8", errors="replace")
    p.check("schema guard" not in log and "schema guard" not in (p.work / "first.log").read_text(encoding="utf-8", errors="replace"), "an ordinary upgrade needs no repair, on the first start and on the second")


def _restore(p: Proof, release: str, on: str, archive: str, mode: str, name: str, **body: Any) -> tuple[Path, dict[str, Any]]:
    d = p.copy(on, name) if on else p.work / name
    if not on:
        shutil.rmtree(d, ignore_errors=True)
        d.mkdir()
    r = p.run(release, "restore", d, f"restore-{name}", SW_PROOF_ARCHIVE=archive, SW_PROOF_MODE=mode, SW_PROOF_BODY=json.dumps({"backup_password": "proof-archive-password-1", **body}))
    return d, r


# not carried by an archive of the project, by design: what this installation did, holds or measured itself
def _lost(before: dict[str, Any], after: dict[str, Any]) -> dict[str, str]:
    return {x.split(":")[0].split(".db.", 1)[-1] if x.startswith(FILES[0]) else x.split(":")[0]: x.split(": ", 1)[1] for x in differences(before, after)}


def step_backup(p: Proof) -> None:
    base = p.load("facts-base")
    old = p.run("old", "backup", p.copy("base", "b-old"), "backup-old")
    new = p.run("new", "backup", p.copy("up", "b-new"), "backup-new")
    truth = p.load("bills-old")
    control, r = _restore(p, "old", "base", old["path"], "replace", "r-control")
    known = _lost(base, facts(control, cols_of(base)))
    p.say(f"     control, the old archive into the old release itself: {r['status']}; what differs: {known}")
    for on, archive, mode, name, what in (("up", old["path"], "replace", "r-replace", "an archive of the old release, replace"), ("", old["path"], "replace", "r-empty", "an archive of the old release into a new installation, replace"),
                                          ("up", old["path"], "merge", "r-merge", "an archive of the old release, merge"), ("", old["path"], "merge", "r-merge-empty", "an archive of the old release into a new installation, merge"),
                                          ("up", new["path"], "replace", "r-self", "an archive of the new release into itself, replace"), ("up", new["path"], "merge", "r-self-merge", "an archive of the new release into itself, merge")):
        d, r = _restore(p, "new", on, archive, mode, name)
        if not p.check(r.get("status") == 200, what, f"{r.get('seconds')} s" if r.get("status") == 200 else r):
            continue
        f = facts(d, cols_of(base))
        lost = _lost(base, f)
        more = {k: v for k, v in lost.items() if k not in known}
        p.check(all(v["fk"] == base.get(n, v)["fk"] for n, v in f.items()), "     foreign keys", {n: v["fk"] for n, v in f.items()})
        p.say(f"     differs from the old database: {lost if on == '' else more}")
        p.say(f"     skipped {r['answer'].get('skipped_unsafe')}, settings refused {r['answer'].get('settings_invalid')}, dropped {r['answer'].get('dependents_dropped')}, kept {len(r['answer'].get('kept_current') or [])} tables")
        got = p.run("new", "bills", d, f"bills-{name}", SW_PROOF_PDFS=p.sample())
        _same_bills(p, truth, got, f"({what})")
        s = p.run("new", "start", d, f"start-{name}")
        p.check(s["me"] == 200, "     the next start")
        shutil.rmtree(d, ignore_errors=True)


def step_back(p: Proof, on: str = "up", tag: str = "") -> None:
    base = p.load("facts-base")
    d = p.copy(on, f"back{tag}")
    before = facts(d)
    s = p.run("old", "start", d, f"back-start{tag}", may_die=True)
    p.say(f"     the old release on the {'used ' if tag else ''}database of the new one: {s}")
    if s.get("me") != 200:
        p.say((p.work / f"back-start{tag}.log").read_text(errors="replace")[-600:])
        return
    diff = [x for x in differences(before, facts(d, cols_of(before))) if x.split(":")[0] not in OWN]
    p.check(not diff, "the old release's start leaves every row", diff)
    truth = p.load("bills-old") if not tag else p.run("new", "bills", p.copy(on, f"b-t{tag}"), f"bills-truth{tag}", SW_PROOF_PDFS=p.sample())
    _same_bills(p, truth, p.run("old", "bills", d, f"bills-back{tag}", SW_PROOF_PDFS=p.sample()), "in the old release on the upgraded database")
    if not tag:
        a = p.load("routes-old")["answers"]
        b = p.run("old", "routes", d, "routes-back", timeout=3000, SW_PROOF_URLS=str(p.work / "urls.json"))["answers"]
        p.check(not [k for k in a if a[k]["status"] != b[k]["status"]], "every read route of the old release answers as before", {k: (a[k]["status"], b[k]["status"], b[k]["body"][:160]) for k in a if a[k]["status"] != b[k]["status"]})
    s = p.run("new", "start", d, f"back-again{tag}")
    diff = [x for x in differences(before, facts(d, cols_of(before))) if x.split(":")[0] not in OWN]
    p.check(s["me"] == 200, "and the new release starts again after it", diff or "nothing changed")
    # the way back that the upgrade left: its own copy, restored by the old release
    copies = sorted((d / "backups").glob("auto-pre-upgrade*"))
    if copies:
        e, r = _restore(p, "old", on, str(copies[0]), "replace", f"back-copy{tag}", skip_sensitive=True)
        p.check(r.get("status") == 200, "the copy the upgrade wrote, restored by the old release on the upgraded database", r if r.get("status") != 200 else f"{r['seconds']} s")
        if r.get("status") == 200:
            p.say(f"     differs from the old database: {_lost(base, facts(e, cols_of(base)))}")
            _same_bills(p, p.load("bills-old"), p.run("old", "bills", e, f"bills-copy{tag}", SW_PROOF_PDFS=p.sample()), "after that restore")
    n = p.run("new", "backup", p.copy(on, f"b-n{tag}"), f"backup-n{tag}")
    _, r = _restore(p, "old", "base", n["path"], "replace", f"back-newer{tag}")
    p.say(f"     an archive of the new release in the old one: {r.get('status', r.get('upload'))} {json.dumps(r.get('answer'), ensure_ascii=False)[:500]}")


def step_copy(p: Proof) -> None:
    """The copy the upgrade writes for the way back: when it is written, what is in it, that 2.78 restores it, and that the cleaning leaves it."""
    base, folder = p.load("facts-base"), p.work / "up" / "backups"
    [made] = sorted(folder.glob("auto-pre-upgrade-*.zip"))
    log = (p.work / "first.log").read_text(encoding="utf-8", errors="replace")
    a, b = log.find("pre-upgrade backup written"), log.find("applied migrations")
    with zipfile.ZipFile(made) as z:
        m = json.loads(z.read("manifest.json"))
        whole = z.testzip() is None
        rows = {n[5:-5]: len(json.loads(z.read(n))) for n in z.namelist() if n.startswith("data/") and n.endswith(".json")}
    versions = [v for v in base[FILES[0]]["versions"]]
    p.check(0 <= a < b and whole and m["schema_version"] == max(versions), f"the copy is written before the migrations and opens: {m['note']}, schema {m['schema_version']}, {made.stat().st_size} bytes, {m['files']} files")
    tables = base[FILES[0]]["tables"]
    off = {t: (tables[t]["rows"], n) for t, n in rows.items() if t in tables and tables[t]["rows"] != n}
    p.say(f"     {sum(1 for t in rows if t in tables)} of {len(tables)} tables are in it; other row counts than the database: {off}")
    p.say(f"     tables with rows that are not in it: {dict(sorted((t, v['rows']) for t, v in tables.items() if v['rows'] and t not in rows))}")
    # the released 2.78.0 restores it to a new installation, and to the database as it was
    for on, where in ((None, "to a new installation"), ("base", "on the database as it was"), ("up", "on the upgraded database")):
        e, r = _restore(p, "old", on, str(made), "replace", f"copy-{on or 'new'}", skip_sensitive=True)
        p.check(r.get("status") == 200, f"the released version restores the copy {where}", r if r.get("status") != 200 else f"{r['seconds']} s")
        f = facts(e, cols_of(base))[FILES[0]]["tables"]
        other = {t: changed_values(p.work / "base", e, FILES[0], t) for t in rows if t in tables and f[t]["digest"] != tables[t]["digest"]}
        p.check(not [t for t, v in other.items() if "(row gone)" in v and t not in off], f"     every row of the copy is back {where}", other)
        p.say(f"     tables of the copy where a value differs {where}: {other}"[:1800])
        _same_bills(p, p.load("bills-old"), p.run("old", "bills", e, f"bills-copy-{on or 'new'}", SW_PROOF_PDFS=p.sample()), f"after the copy was restored {where}")
    # many copies there already; then the same with copies whose time is ahead of the clock
    for name, shift in (("older than now", -86400), ("ahead of the clock", 86400)):
        d = p.copy("base", "many")
        (d / "backups").mkdir(exist_ok=True)
        for kind in ("auto-pre-upgrade", "auto-daily", "auto-pre-restore", "manual"):
            for i in range(12):
                f0 = d / "backups" / f"{kind}-202601{i + 1:02d}-030000.zip"
                shutil.copy(made, f0)
                os.utime(f0, (time.time() + shift + i, time.time() + shift + i))
        s = p.run("new", "start", d, "many", may_die=True)
        left = sorted(x.name for x in (d / "backups").glob("*.zip"))
        kinds = {k: sum(1 for x in left if x.startswith(k)) for k in ("auto-pre-upgrade", "auto-daily", "auto-pre-restore", "manual")}
        fresh = [x for x in left if x.startswith("auto-pre-upgrade") and not x.startswith("auto-pre-upgrade-202601")]
        (p.check if shift < 0 else lambda ok, what, more="": p.say(f"     {'kept' if ok else 'LOST'}: {what} {more}"))(s["me"] == 200 and len(fresh) == 1, f"48 archives there, {name}: the copy just made stays", f"left {kinds}")
    s = p.run("new", "full", p.copy("base", "full"), "full")
    p.check(s["me"] == 200 and not [x for x in s["files"] if x.endswith(".zip")], "no room for the copy: the upgrade goes on without it", json.dumps({k: s[k] for k in ("log", "files", "said", "backup checks")}, ensure_ascii=False)[:3000])


def step_used(p: Proof) -> None:
    d = p.copy("up", "used")
    seed = json.dumps(p.load("seed"))
    p.say(f"     used in the new release: {json.dumps(p.run('new', 'use', d, 'use', SW_PROOF_SEED=seed), ensure_ascii=False)[:1500]}")
    p.say(f"     the meters in the new release: {p.run('new', 'read', p.copy('used', 'u-new'), 'read-new', SW_PROOF_SEED=seed)}")
    p.say(f"     the same in the old release:   {p.run('old', 'read', p.copy('used', 'u-old'), 'read-old', SW_PROOF_SEED=seed)}")
    n = p.copy("used", "u-self")
    s = p.run("new", "start", n, "used-again")
    diff = [x for x in differences(facts(d), facts(n)) if x.split(":")[0] not in OWN]
    p.check(s["me"] == 200 and not diff, "a start after the new features were used changes nothing", diff)
    a = p.run("new", "backup", p.copy("used", "u-b"), "backup-used")
    for mode in ("replace", "merge"):
        e, r = _restore(p, "new", "used", a["path"], mode, f"u-r-{mode}")
        lost = _lost(facts(d), facts(e, cols_of(facts(d)))) if r.get("status") == 200 else {}
        p.check(r.get("status") == 200, f"an archive with the new features into itself, {mode}", f"differs: {lost}" if r.get("status") == 200 else r)
    step_back(p, "used", "-used")


def step_customers(p: Proof) -> None:
    """Customer cards were made and matched in the new release, nobody was replaced, and the old release is started on the data."""
    seed = json.dumps(p.load("seed"))
    made = p.run("new", "customers", p.copy("up", "cards"), "customers", SW_PROOF_SEED=seed)
    p.say(f"     in the new release: {json.dumps(made, ensure_ascii=False)[:1800]}")
    truth = p.run("new", "bills", p.copy("cards", "cards-t"), "cards-truth", SW_PROOF_PDFS=p.sample())
    before = p.load("bills-old")
    _same_bills(p, before, {**truth, "bills": {k: v for k, v in truth["bills"].items() if k in before["bills"]}, "lists": before["lists"]}, "after customers were made and matched in the new release")
    b = p.copy("cards", "cards-back")
    was = facts(b)
    s = p.run("old", "start", b, "cards-back")
    diff = [x for x in differences(was, facts(b, cols_of(was))) if x.split(":")[0] not in OWN]
    p.check(s["me"] == 200 and not diff, "the old release starts on them and leaves every row", diff)
    _same_bills(p, truth, p.run("old", "bills", p.copy("cards-back", "cards-b"), "cards-bills", SW_PROOF_PDFS=p.sample()), "in the old release after customers were made and matched")
    env = {"SW_PROOF_SEED": seed, "SW_PROOF_ACCOUNT": made["a new customer"]["account"]}
    never, old, new = (p.run(r, "issue", p.copy(on, f"cards-i{i}"), f"issue-{i}", **env)["bills"] for i, (r, on) in enumerate((("old", "base"), ("old", "cards-back"), ("new", "cards"))))
    count = json.loads((p.work / "issue-1.json").read_text(encoding="utf-8"))
    bad = {k: v for k, v in old.items() if not isinstance(v, dict)}
    p.check(not bad and count["numbers"] == count["different numbers"], "the old release issues new bills on them, and no number twice", bad or f"{len(old)} new bills, {count['numbers']} numbers in all")
    # 2.79 keeps the months of whoever had the meter before out of the chart of a new customer's bill; 2.78 shows them
    chart = {k: x for k in old for x in _delta(old[k], new.get(k)) if x.startswith(".snapshot.history.previous[]") and "new customer" in k}
    p.say(f"     the chart of a new customer's bill, the months before him: {chart}")
    odd = {k: [x for x in _delta(old[k], new.get(k)) if x != chart.get(k)][:5] for k in old if [x for x in _delta(old[k], new.get(k)) if x != chart.get(k)]}
    p.check(old.keys() == new.keys() and not odd, "the same new bills as the new release issues on the same data", odd)
    money = {k: (never[k], old.get(k)) for k in never if not isinstance(never[k], dict) or [never[k][x] for x in ("number", "total")] != [old[k][x] for x in ("number", "total")]}
    p.check(not money, "the same numbers and sums as the old release issues where there never was an upgrade", money or f"{len(never)} bills")
    p.say(f"     what is different in them: {sorted({x for k in never for x in _delta(never[k], old[k])})}"[:1800])
    p.say(f"     only there: { {k: [v['number'], v['total']] for k, v in old.items() if k not in never} }")
    s = p.run("new", "start", b, "cards-again")
    diff = [x for x in differences(was, facts(b, cols_of(was))) if x.split(":")[0] not in OWN]
    p.check(s["me"] == 200 and not diff, "the new release starts again after it, and the customers are as they were", diff)


def _told(data: Path, who: dict[str, Any]) -> dict[str, dict[str, int]]:
    """Where the database still says something about each of them: {person: {table.column: rows}} for the name, the phone and the id of the card."""
    conn = sqlite3.connect(data / FILES[0])
    found: dict[str, dict[str, int]] = {}
    for i, x in enumerate(who["people"]):
        digits = re.sub(r"\D", "", x["phone"])[-9:]
        at: dict[str, int] = {}
        for (t,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").fetchall():
            for col in [r[1] for r in conn.execute(f'PRAGMA table_info("{t}")') if "CHAR" in (r[2] or "").upper() or "TEXT" in (r[2] or "").upper()]:
                n = conn.execute(f'SELECT COUNT(*) FROM "{t}" WHERE instr("{col}", ?) > 0 OR instr("{col}", ?) > 0', (x["name"], digits)).fetchone()[0]
                if n:
                    at[f"{t}.{col}"] = n
        found[f"person {i + 1}"] = at
    conn.close()
    return found


def step_erased(p: Proof) -> None:
    """A resident who was erased as he asked does not come back from an older archive; the bills that were issued to him stay."""
    p.copy("base", "er-old")
    who = p.run("old", "person", p.work / "er-old", "person")
    env = {"SW_PROOF_WHO": json.dumps(who)}
    archives = {"2.78": p.run("old", "backup", p.copy("er-old", "er-b"), "er-backup-old")["path"]}
    keep = p.work / "er-archives"
    shutil.rmtree(keep, ignore_errors=True)
    keep.mkdir()
    shutil.copy(archives["2.78"], keep / "old.zip")
    his = {"SW_PROOF_PDFS": json.dumps([*json.loads(p.sample()), who["bill"]])}
    truth = p.run("old", "bills", p.copy("er-old", "er-t"), "er-bills-old", **his)
    p.copy("er-old", "er-new")
    p.run("new", "cards", p.work / "er-new", "cards", **env)
    shutil.copy(p.run("new", "backup", p.copy("er-new", "er-b"), "er-backup-new")["path"], keep / "new.zip")
    p.say(f"     before the erasure the database says of them: {_told(p.work / 'er-new', who)}")
    done = p.run("new", "erase", p.work / "er-new", "erase", **env)
    if not p.check(done["states"] == ["done", "done"], "both are erased as they asked", done):
        return  # nobody was erased, so what follows would say nothing
    left = _told(p.work / "er-new", who)
    p.say(f"     after it: {left}")

    def state(d: Path) -> dict[str, Any]:
        conn = sqlite3.connect(d / FILES[0])
        ids = [x["card"] for x in who["people"]]
        marks = ",".join("?" * len(ids))
        got = {"cards": [list(r) for r in conn.execute(f"SELECT name, phone, purged_at IS NOT NULL FROM tenant_cards WHERE id IN ({marks}) ORDER BY id", ids)],
               "contacts": conn.execute(f"SELECT COUNT(*) FROM customer_contacts WHERE card_id IN ({marks})", ids).fetchone()[0],
               "customers named after them": conn.execute(f"SELECT COUNT(*) FROM customers WHERE name IN ({marks})", [x["name"] for x in who["people"]]).fetchone()[0]}
        for t in ("tenant_inquiries", "tenant_message_recipients", "tenant_payment_reports", "tenant_link_sends"):
            got[t] = conn.execute(f"SELECT COUNT(*) FROM {t} WHERE card_id IN ({marks})", ids).fetchone()[0]
        conn.close()
        return got
    now = state(p.work / "er-new")
    p.check(all(c == ["", "", 1] for c in now["cards"]) and not now["contacts"] and not now["customers named after them"], "they are gone as residents and as customers", now)
    _same_bills(p, truth, p.run("new", "bills", p.copy("er-new", "er-t"), "er-bills-0", **his), "after the erasure")
    for name in ("old", "new"):
        for mode in ("merge", "replace"):
            what = f"after an archive of the {name} release from before the erasure, {mode}"
            e, r = _restore(p, "new", "er-new", str(keep / f"{name}.zip"), mode, f"er-{name}-{mode}", skip_sensitive=True)
            if not p.check(r.get("status") == 200, f"restored {what}", r if r.get("status") != 200 else ""):
                continue
            here, told = state(e), _told(e, who)
            p.check(here == now, f"     they do not come back, as residents or as customers, {what}", {"was": now, "is": here})
            more = {k: {t: (left[k].get(t, 0), n) for t, n in v.items() if n > left[k].get(t, 0)} for k, v in told.items()}
            p.check(not any(more.values()), f"     nothing more is said of them than after the erasure, {what}", more)
            s = p.run("new", "start", e, f"er-again-{name}-{mode}")
            p.check(s["me"] == 200 and state(e) == now, "     also after the next start", state(e))
            _same_bills(p, truth, p.run("new", "bills", e, f"er-bills-{name}-{mode}", **his), what)


def step_floor(p: Proof) -> None:
    """A floor somebody holds is not deleted; one that was deleted does not get anybody back from an archive."""
    who = p.run("new", "hold", p.copy("up", "fl"), "fl-hold")
    p.check(len(who["floors"]) == 2 and who["answers"] == [[409, "floor_held", True]] * 4, "a floor that a customer holds, or has a unit in, is not deleted, also with force; the answer names him", who["answers"])
    env = {"SW_PROOF_FLOORS": json.dumps(who)}
    few = {"SW_PROOF_PDFS": json.dumps(p.load("seed")["with_pdf"][:3])}
    truth = p.run("old", "bills", p.copy("base", "fl-t"), "fl-bills-old", **few)
    keep = p.work / "fl-archives"
    shutil.rmtree(keep, ignore_errors=True)
    keep.mkdir()
    shutil.copy(p.run("new", "backup", p.copy("fl", "fl-b"), "fl-backup-new")["path"], keep / "new.zip")
    shutil.copy(p.run("old", "backup", p.copy("base", "fl-b"), "fl-backup-old")["path"], keep / "old.zip")
    marks = ",".join("?" * len(who["floors"]))

    def state(d: Path) -> dict[str, Any]:
        """The floors that are there, every stay with its end, and the stays of today and later in a place that was removed."""
        conn = sqlite3.connect(d / FILES[0])
        got = {"floors": conn.execute(f"SELECT COUNT(*) FROM floors WHERE id IN ({marks}) AND deleted_at IS NULL", who["floors"]).fetchone()[0],
               "stays": sorted([a, b or ""] for a, b in conn.execute("SELECT c.name, h.ends_on FROM customer_holdings h JOIN customers c ON c.id = h.customer_id")),
               "in a place that is gone": conn.execute("SELECT COUNT(*) FROM customer_holdings h LEFT JOIN tenant_units u ON u.id = h.unit_id LEFT JOIN floors f ON f.id = COALESCE(h.floor_id, u.floor_id) "
                                                       "LEFT JOIN buildings b ON b.id = f.building_id WHERE (h.ends_on IS NULL OR h.ends_on >= ?) AND (u.deleted_at IS NOT NULL OR f.id IS NULL "
                                                       "OR f.deleted_at IS NOT NULL OR b.deleted_at IS NOT NULL)", (str(dt.date.today()),)).fetchone()[0],
               "dangling": len(conn.execute("PRAGMA foreign_key_check").fetchall())}
        conn.close()
        return got

    def bills(d: Path, when: str) -> None:
        _same_bills(p, truth, p.run("new", "bills", d, "fl-bills", **few), when)

    # the floors go and the stays end; the same with customers who are not here any more; and an installation that never had them
    gone = p.run("new", "remove", p.copy("fl", "fl-go"), "fl-remove", SW_PROOF_END="1", **env)
    now = state(p.work / "fl-go")
    if not p.check(gone["gone"] == [204, 204] and now["floors"] == 0 and not now["in a place that is gone"] and all(end for _, end in now["stays"]), "while the customers are switched off both floors go, and the stays end", {**gone, **now}):
        return
    bills(p.work / "fl-go", "after the floors were deleted")
    with sqlite3.connect(p.copy("fl-go", "fl-none") / FILES[0]) as conn:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("DELETE FROM customers")
    never = p.run("new", "remove", p.copy("up", "fl-never"), "fl-remove-never", **env)
    p.check(never["gone"] == [204, 204], "a floor nobody holds is deleted", never)
    for on, what in (("fl-go", "the stays ended here"), ("fl-none", "the customers are not here"), ("fl-never", "the customers were never here")):
        for name in ("new", "old"):
            e, r = _restore(p, "new", on, str(keep / f"{name}.zip"), "merge", "fl-r", skip_sensitive=True)
            s = state(e)
            more = name == "new" and on != "fl-go"  # the customers come in; the places they had do not
            p.check(r.get("status") == 200 and s["floors"] == 0 and not s["in a place that is gone"] and not s["dangling"] and s["stays"] == state(p.work / on)["stays"],
                    f"a merge of an archive of the {name} release ({what}): the floors stay deleted and nobody is registered in them", {**s, "left out": (r.get("answer") or {}).get("customers_left_out")} if r.get("status") == 200 else r)
            again = p.run("new", "start", e, "fl-again")
            p.check(again["me"] == 200 and state(e) == s, "     also after the next start", "")
            if more:
                bills(e, f"after that merge ({what})")
    e, r = _restore(p, "new", "fl-go", str(keep / "new.zip"), "replace", "fl-r", skip_sensitive=True)
    s = state(e)
    p.check(r.get("status") == 200 and s["floors"] == 2 and s["stays"] == state(p.work / "fl")["stays"] and not s["in a place that is gone"], "an archive from before, as replace, brings the floors and the customers together", s)
    asked = p.run("new", "hold", e, "fl-hold-again", **env)["answers"]
    p.check(asked == who["answers"], "     and the floors are held again", asked)
    e, r = _restore(p, "new", "fl-go", str(keep / "old.zip"), "replace", "fl-r", skip_sensitive=True)
    s = state(e)
    p.check(r.get("status") == 200 and s["floors"] == 2 and not s["in a place that is gone"] and not s["dangling"], "an archive of the old release, as replace: the floors are there, nobody is in a place that is gone", s)
    # going back: the old release does not know who holds a floor
    back = p.run("old", "remove", p.copy("fl", "fl-back"), "fl-remove-back", **env)
    p.say(f"     the old release deletes a floor that somebody holds: {back['gone']}; then {state(p.work / 'fl-back')}")
    a = p.run("old", "backup", p.copy("fl-back", "fl-b"), "fl-backup-back")["path"]
    shutil.copy(a, keep / "back.zip")
    e, r = _restore(p, "new", "fl", str(keep / "back.zip"), "replace", "fl-r", skip_sensitive=True)
    s = state(e)
    p.check(r.get("status") == 200 and not s["in a place that is gone"], "its archive in the new release, as replace: nobody is in a place that is gone", s)
    p.run("new", "start", p.work / "fl-back", "fl-forward")
    p.say(f"     the new release started on that database: {state(p.work / 'fl-back')}")


# a reading that is held when the release changes. The numbers: seconds after the last accepted reading, Wh above its level
HELD: dict[str, tuple[int, list[list[int]], list[list[int]]]] = {
    "a false high number, then the counter is where it was": (70, [[900, 90_000_000]], [[1800, 700], [2700, 1100]]),
    "a jump that was real": (71, [[900, 90_000_000]], [[1800, 90_000_400], [2700, 90_000_900]]),
    "a counter that began again": (72, [[900, 10 ** 9 + 500]], [[1800, 10 ** 9 + 900], [2700, 10 ** 9 + 1500]]),
    "the same high number again and again": (73, [[900, 90_000_000]], [[1800, 90_000_000], [2700, 90_000_000]]),
}


def step_held(p: Proof) -> None:
    seed = json.dumps(p.load("seed"))
    before, after = ({str(i): x[n] for i, *x in HELD.values()} for n in (0, 1))
    results: dict[str, dict[str, Any]] = {}
    for first, second, name in (("old", "old", "2 old"), ("old", "new", "upgrade"), ("new", "old", "going back"), ("new", "new", "2 new")):
        d = p.copy("base" if first == "old" else "up", "held")
        env = {"SW_PROOF_SEED": seed, "SW_PROOF_MARKS": str(d / "marks.json")}
        a = p.run(first, "feed", d, "held-a", SW_PROOF_FEED=json.dumps(before), **env)
        b = p.run(second, "feed", d, "held-b", SW_PROOF_FEED=json.dumps(after), **env)
        s = p.run(second, "start", d, "held-start")
        p.check(s["me"] == 200, f"held in the {first} release, decided in the {second} one ({name})", "")
        results[name] = {what: (a[str(i)], b[str(i)]) for what, (i, *_rest) in HELD.items()}
        for what, (i, *_rest) in HELD.items():
            p.say(f"       {what}: held {a[str(i)]['held']}, then level {b[str(i)]['level']}, held {b[str(i)]['held']}, {b[str(i)]['wh_since']} Wh counted")
    # what was already decided before the change of release is what it is; what was still held is decided as the release that runs decides it
    for name, whole in (("upgrade", "2 new"), ("going back", "2 old")):
        diff = {what: (x[1], results[whole][what][1]) for what, x in results[name].items() if x[0]["held"] == results[whole][what][0]["held"] and x[1] != results[whole][what][1]}
        p.check(not diff, f"a reading held across the change ({name}) ends as if the same release had held it", diff)
        p.say(f"     held otherwise by the other release: { {what: (x[0]['held'], results[whole][what][0]['held'], x[1], results[whole][what][1]) for what, x in results[name].items() if x[0]['held'] != results[whole][what][0]['held']} }")


STEPS = {"seed": step_seed, "first": step_first, "again": step_again, "serve": step_serve, "routes": step_routes, "cut": step_cut, "repair": step_repair, "copy": step_copy, "backup": step_backup, "back": step_back, "used": step_used, "customers": step_customers, "erased": step_erased, "floor": step_floor,
         "held": step_held}


def _tree(work: Path, ref: str, name: str) -> Path:
    dest = work / f"tree-{name}"
    shutil.rmtree(dest, ignore_errors=True)
    dest.mkdir(parents=True)
    raw = subprocess.run(["git", "-C", str(ROOT), "archive", "--format=tar", ref, f"{BACKEND}/smplwise", "smplwise_vms/config.yaml", "scripts"], capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(raw)) as t:
        t.extractall(dest, filter="data")
    return dest


def main() -> int:
    ap = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    ap.add_argument("--old", default="v2.78.0")
    ap.add_argument("--new", default="HEAD")
    ap.add_argument("--old-tree", type=Path)
    ap.add_argument("--new-tree", type=Path)
    ap.add_argument("--new-version", default="", help="the version the new tree will be released as, when its config does not say it yet")
    ap.add_argument("--work", type=Path)
    ap.add_argument("--steps", default=",".join(STEPS))
    ap.add_argument("--child")
    ap.add_argument("--data", type=Path)
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    if a.child:
        sys.path[:] = [x for x in sys.path if Path(x or ".").resolve() != Path(__file__).resolve().parent]  # scripts/ never shadows a module of the release
        _version()
        CHILDREN[a.child](a.data, a.out)
        return 0
    if not a.work or any(s not in STEPS for s in a.steps.split(",")):
        ap.error("--work DIR, and steps out of " + ", ".join(STEPS))
    work = a.work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    p = Proof(work, (a.old_tree or _tree(work, a.old, "old")).resolve(), (a.new_tree or _tree(work, a.new, "new")).resolve(), a.new_version)
    for s in a.steps.split(","):
        p.say(f"== {s} {dt.datetime.now():%H:%M:%S}")
        try:
            STEPS[s](p)
        except Exception as e:  # noqa: BLE001 - the other steps still say what they found
            p.check(False, f"the step {s} ended", f"{type(e).__name__}: {str(e)[:3500]}")
    p.say(f"== {'FAILED ' + str(len(p.failed)) if p.failed else 'PASSED'}")
    return 1 if p.failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
