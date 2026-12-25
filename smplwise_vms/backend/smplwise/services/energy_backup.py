"""CR-023: what the electricity module adds to the project backup (contract section 7).

- The main-DB tables in MAIN_TABLES (meters and billing, one list) join `backup.PROJECT_TABLES`; KEEP_WHEN_ABSENT and
  FILE_COLUMNS are merged into backup's lists the same way.
- Every archive carries `energy/daily.json` (the daily totals keyed by meter id; small, kept as long as bills), so a
  restore without the time-series still shows history and the bill chart.
- TURNOVER-HOUR-AND-CARD-2800: and `energy/split-days.json`, the quarter hours of the days that are split between two customers, when
  there are any: a daily total cannot say what each of them used.
- With the setting `energy.include_history_in_backup` (default off: the file can be hundreds of MB) the archive also
  carries `energy/energy.db`, a consistent copy made with the SQLite online backup API.
  METER-CONTROL-SERVER-2780: with the same setting the archive carries `energy/measure.db`, the history of the measurements
  (services/meter_history.py), restored the same way: known version, only the meters of the restored project.
- Restore follows the allow-list pattern of services/backup.py: only the allow-listed energy tables and columns, only
  for meter ids that exist in the restored main DB, one energy.db transaction; the archived file is extracted to a temp
  file, opened read-only and must carry a known schema version; anything else in it is ignored."""
from __future__ import annotations

import json
import logging
import sqlite3
import tempfile
import zipfile
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from . import backup_measured, backup_space
from . import energy_store as st
from . import meter_history as mh

log = logging.getLogger("smplwise.energy")

# The ONE list of electricity tables in the main DB that join the project backup (meters + billing). energy_bill_numbers stays
# OUT on purpose: the ledger of used bill numbers is never restored or emptied, so a restore can never make a number reusable.
MAIN_TABLES = ["energy_meters", "energy_meter_epochs", "energy_meter_sensors", "energy_meter_manual_readings", "energy_meter_calibrations", "energy_meter_ratio_changes",
               "energy_customers", "energy_tariffs", "energy_tariff_versions", "energy_vat_rates", "energy_accounts", "energy_account_meters",
               "energy_bills", "energy_bill_events", "energy_auto_runs", "energy_assets", "energy_meter_feeds", "energy_meter_alerts", "energy_virtual_meters"]
# Issued bills are financial records and accounts reference meters by id: a `replace` restore of an archive written before the
# electricity module existed keeps the current rows instead of emptying them.
KEEP_WHEN_ABSENT = frozenset(MAIN_TABLES)
# Stored bill PDFs and business logos travel as files in the archive.
FILE_COLUMNS = {"energy_bills": ["pdf_path"], "energy_assets": ["storage_path"]}
# Where those files live under the data directory; backup.RESTORABLE_ROOTS adds them, so a restore writes them back (and keeps the
# rows that reference them). energy.db itself is never a restored file (the allow-listed import below handles it).
RESTORABLE_ROOTS = ("energy/bills/", "energy/assets/")
# METER-RESTORE-KEEP-2790: what an archive written before the column does not say of a meter (migration 0261; its own time: METER-SETTINGS-2790).
METER_COLUMNS = {"energy_meters": ("ratio", "is_main", "floor_id", "unit_id", "stale_after_minutes"), "water_meters": ("floor_id", "unit_id")}
# METERS-RATIO-REST-2810: (the meters, their counter lives, what belongs to a counter life)
LIVES = (("energy_meters", "energy_meter_epochs", ("energy_meter_manual_readings", "energy_meter_calibrations")),
         ("water_meters", "water_meter_epochs", ("water_meter_manual_readings",)))
DAILY_MEMBER = "energy/daily.json"
SPLIT_MEMBER = "energy/split-days.json"
DB_MEMBER = "energy/energy.db"
MAX_DB_BYTES = 4 * 1024 * 1024 * 1024


def _keep_the_lives(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]]) -> None:
    """METERS-RATIO-REST-2810, a restore that merges: a meter that is here goes on with the counter lives it has. A life only the archive knows is of a
    replacement that did not happen here: it would be open beside the open one. So it is not taken, nor what was read or calibrated in it, nor the
    last reading of the meter it took the place of."""
    for meters, lives, parts in LIVES:
        here = {r[0] for r in conn.execute(f"SELECT id FROM {meters}").fetchall()}
        known = {r[0] for r in conn.execute(f"SELECT id FROM {lives}").fetchall()}
        if lives in data:
            data[lives] = [r for r in data[lives] if r.get("meter_id") not in here]
        for table in parts:
            if table in data:
                data[table] = [r for r in data[table] if r.get("meter_id") not in here
                               or (r.get("epoch_id") in known and not str(r.get("effect_reason") or "").startswith("replacement_"))]


def keep_what_is_not_said(conn: sqlite3.Connection, data: dict[str, list[dict[str, Any]]], aside: dict[str, list[dict[str, Any]]], *, merge: bool = False) -> None:
    """METER-RESTORE-KEEP-2790, before anything is deleted: fill the archive's meters (`data`) with what it is too old to know, from the meters as
    they are now, and make the rows that will be put back (`aside`) fit the meters it brings.
    The place, the main mark and the tree are of the meter. The transformer ratio and the other measurements are of the physical meter: they are kept
    only while the archive's meter reads the same source. A counter life that ended before there were ratios had none.
    METERS-RATIO-2790: an archive that says the ratio says the one of its day - the corrections that came later go with it. One that knows no
    ratio leaves the meter its own, with the corrections and with what its open counter is counted with. `merge`: a meter that is here stays as it is,
    so the corrections the archive has for it are not taken either - one of them alone would change what it used and not the ratio on its card."""
    if merge:
        _keep_the_lives(conn, data)
    if merge and "energy_meter_ratio_changes" in data:
        here = {r[0] for r in conn.execute("SELECT id FROM energy_meters").fetchall()}
        data["energy_meter_ratio_changes"] = [r for r in data["energy_meter_ratio_changes"] if r.get("meter_id") not in here]
    moved: set[str] = set()
    said = {str(r.get("id")) for r in data.get("energy_meters", []) if "ratio" in r}
    for table, cols in METER_COLUMNS.items():
        now = {r["id"]: r for r in conn.execute(f"SELECT * FROM {table}").fetchall()} if table in data else {}
        for row in data.get(table, []):
            cur = now.get(row.get("id"))
            if cur is None:
                continue
            if row.get("source_ref") != cur["source_ref"]:
                moved.add(cur["id"])
            row.update({c: cur[c] for c in cols if c not in row and (c != "ratio" or cur["id"] not in moved)})
    lives = data.get("energy_meter_epochs", [])
    last: dict[Any, str] = {}
    for life in lives:
        last[life.get("meter_id")] = max(last.get(life.get("meter_id"), ""), str(life.get("started_at") or ""))
    for life in lives:
        # 2.78 has the column and left it empty in a life that was replaced before it (migration 0266 does the same to the database)
        over = life.get("ended_at") and life.get("ratio") is None and str(life.get("started_at") or "") < last[life.get("meter_id")]
        if over or (life.get("ended_at") and "ratio" not in life):
            life["ratio"] = 1
        elif "ratio" not in life and life.get("meter_id") not in moved:
            cur = conn.execute("SELECT ratio, counted, before_quarter_wh, before_day_wh, before_estimated FROM energy_meter_epochs WHERE id = ? AND ended_at IS NULL",
                               (life.get("id"),)).fetchone()
            if cur is not None:
                life.update(dict(cur))
    if "energy_meter_ratio_changes" in aside:
        aside["energy_meter_ratio_changes"] = [r for r in aside["energy_meter_ratio_changes"] if r["meter_id"] not in moved | said]
    if "energy_meter_sensors" in aside:
        aside["energy_meter_sensors"] = [r for r in aside["energy_meter_sensors"] if r["meter_id"] not in moved]
    if feeds := aside.get("energy_meter_feeds"):
        from .meter_tree import living_parent

        stored = {r["meter_id"]: r["parent_id"] for r in feeds}
        there = {str(r.get("id")) for r in data.get("energy_meters", [])}
        for r in feeds:  # a meter the archive does not have leaves no hole: what it fed hangs off the meter above it
            r["parent_id"] = living_parent(stored, r["meter_id"], there)


def include_history(conn: sqlite3.Connection) -> bool:
    try:
        row = conn.execute("SELECT value FROM settings WHERE key = 'energy.include_history_in_backup'").fetchone()
    except sqlite3.Error:
        return False
    return bool(row and row[0] == "true")


def _add_measurements(settings: Any, z: zipfile.ZipFile, was: tuple[int, int] | None) -> dict[str, Any]:
    """What the manifest says of them (backup_measured.history); an error when they could not be read."""
    try:
        store = mh.existing(settings)
        if store is None:
            return backup_measured.history(was, None)
        with tempfile.TemporaryDirectory() as tmp:
            copy = Path(tmp) / mh.FILE_NAME
            store.copy_to(copy)
            z.write(copy, mh.DB_MEMBER)
        return backup_measured.history(was, store, backup_measured.kept_from(settings))
    except Exception as exc:  # noqa: BLE001 - never raises, like the rest
        if backup_space.is_full(exc):
            raise
        log.warning("the measurements were left out of the backup", exc_info=True)
        return {"error": True, "unread": True}


def _extract(z: zipfile.ZipFile, member: str, dest: Path) -> None:
    with z.open(member) as src, open(dest, "wb") as dst:
        while chunk := src.read(1024 * 1024):
            dst.write(chunk)


def _restore_measurements(settings: Any, z: zipfile.ZipFile, allowed: set[str], replace: bool, out: dict[str, Any]) -> None:
    if z.getinfo(mh.DB_MEMBER).file_size > MAX_DB_BYTES:
        return
    with tempfile.TemporaryDirectory() as tmp:
        dest = Path(tmp) / "archived-measure.db"
        _extract(z, mh.DB_MEMBER, dest)
        try:
            out["measurements"] = mh.store_for(settings).import_file(dest, allowed, replace)
        except (ValueError, sqlite3.Error, OSError) as exc:
            if backup_space.is_full(exc):
                raise  # RESTORE-SAFE-2820
            log.warning("the measurements in the backup were not restored: %s", exc)
            out["measurements_refused"] = str(exc)[:80]


def split_days(conn: sqlite3.Connection) -> dict[str, list[tuple[str, int, int]]]:
    """The days of electricity and of water whose quarter hours go with every archive (services/account_span.split_days)."""
    from . import account_span
    from .timeutil import site_zone

    there = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()}
    return {m: account_span.split_days(conn, m, site_zone(conn)) if f"{m}_account_meters" in there else [] for m in ("energy", "water")}


def add_split(store: st.EnergyStore, z: zipfile.ZipFile, member: str, days: Sequence[tuple[str, int, int]]) -> dict[str, Any]:
    rows = store.export_split(days) if days else []
    if rows:
        z.writestr(member, json.dumps(rows))
    return {"split_days": len(rows)} if rows else {}


def restore_split(store: st.EnergyStore, z: zipfile.ZipFile, member: str, names: set[str], allowed: set[str], replace: bool) -> dict[str, Any]:
    if member not in names:
        return {}
    try:
        rows = json.loads(z.read(member).decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return {}
    return {"split_quarters": store.import_split(rows, allowed, replace)} if isinstance(rows, list) else {}


def add_to_zip(settings: Any, z: zipfile.ZipFile, *, with_history: bool, split: Sequence[tuple[str, int, int]] = (), was: backup_measured.Days = frozenset(),
               was_hours: tuple[int, int] | None = None) -> dict[str, Any]:
    """Write the energy members into an open archive. Never raises (a backup is never lost over the energy part), except for a full disk. `was`, `was_hours`: the
    days and the hours the last archive had (backup_measured). `unread` in the answer (for backup_measured.new_start): a file is there and could not be read."""
    info = _add_counters(settings, z, with_history=with_history, split=split, was=was)
    if with_history:
        info |= _add_measurements(settings, z, was_hours)
    return info


def _add_counters(settings: Any, z: zipfile.ZipFile, *, with_history: bool, split: Sequence[tuple[str, int, int]], was: backup_measured.Days) -> dict[str, Any]:
    path = Path(settings.data_dir) / st.FILE_NAME
    if not path.exists():
        return {"daily": 0, "history": False, **backup_measured.lost(was, [])}
    try:
        store = st.store_for(settings)
        rows = store.export_daily()
        z.writestr(DAILY_MEMBER, json.dumps(rows, ensure_ascii=False))
        info: dict[str, Any] = {"daily": len(rows), "history": False, **add_split(store, z, SPLIT_MEMBER, split), **backup_measured.lost(was, rows)}
        if with_history:
            with tempfile.TemporaryDirectory() as tmp:
                copy = Path(tmp) / "energy.db"
                store.copy_to(copy)
                z.write(copy, DB_MEMBER)
            info["history"] = True
        return info
    except Exception as exc:  # noqa: BLE001
        if backup_space.is_full(exc):
            raise  # BACKUP-SIZE-2820: the disk is full, so there is no archive to save
        log.warning("energy part of the backup skipped", exc_info=True)
        return {"daily": 0, "history": False, "error": True, "unread": True}


def restore_from_zip(settings: Any, z: zipfile.ZipFile, names: set[str], *, allowed_meters: set[str], replace: bool) -> dict[str, Any]:
    """Load the energy members of an archive into the live energy.db (allow-listed, see the module docstring)."""
    out: dict[str, Any] = {"daily": 0, "history": {}}
    if not allowed_meters:
        return out
    store = st.store_for(settings)
    if DB_MEMBER in names:
        member = z.getinfo(DB_MEMBER)
        if member.file_size <= MAX_DB_BYTES:
            with tempfile.TemporaryDirectory() as tmp:
                dest = Path(tmp) / "archived-energy.db"
                _extract(z, DB_MEMBER, dest)
                try:
                    out["history"] = store.import_file(dest, allowed_meters, replace)
                except (ValueError, sqlite3.Error) as exc:
                    if backup_space.is_full(exc):
                        raise  # RESTORE-SAFE-2820
                    log.warning("energy history in the backup not restored: %s", exc)
                    out["history_refused"] = str(exc)[:80]
    if mh.DB_MEMBER in names:
        _restore_measurements(settings, z, allowed_meters, replace, out)
    if DAILY_MEMBER in names and not out["history"]:
        try:
            rows = json.loads(z.read(DAILY_MEMBER).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            rows = []
        if isinstance(rows, list):
            out["daily"] = store.import_daily(rows, allowed_meters, replace)
        out |= restore_split(store, z, SPLIT_MEMBER, names, allowed_meters, replace)
    return out
