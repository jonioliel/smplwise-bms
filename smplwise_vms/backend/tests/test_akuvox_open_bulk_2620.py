"""AKUVOX-OPEN-2620 (docs/changes/AKUVOX-OPEN-2620.md), the bulk people jobs:

- item 4: the dry run lists the stations it skips for the read-only rule - `skipped_stations: [{station_id, name, reason, rows}]`, reason
  `station_read_only` (a station Arx connects read only) or `capabilities_not_read` (a station of the copy not read yet, once this WisKey
  offered the read) - and each such row names its stations; the screen words the reason in Hebrew and English
  (frontend/tests/unit-akuvox-open-2620.spec.ts). A site without either is unchanged;
- item 2: a job previewed and confirmed before a restart and applied after it is judged at the apply against the stations known NOW (the
  durable set loaded at the start): nothing is written at a station learned read only meanwhile.

Fakes only (tests/test_bulkpeople_295.py's directory); synthetic station ids. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

from typing import Any

import pytest
from test_akuvox_readonly_round2_2610 import _akuvox, clean  # noqa: F401 - clean is a fixture
from test_bulkpeople_295 import csv_rows, live, w  # noqa: F401 - fixtures
from intercom_station_scope import station_scope  # noqa: F401 - a fixture of `w`

from smplwise.db import Database
from smplwise.services import akuvox_readonly as ro
from smplwise.services import bulk_people as bp
from smplwise.services import wiskey_station_caps as sc

NEW_A = {"employee_no": "7001", "display_name": "New At A", "doors": "entry-a:1"}
NEW_B = {"employee_no": "7002", "display_name": "New At B", "doors": "entry-b:1"}


def _unread(monkeypatch: pytest.MonkeyPatch, *ids: str) -> None:
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: frozenset(ids))


def _errors(dry: dict[str, Any]) -> dict[int, dict[str, Any]]:
    return {r["row"]: r for r in dry["rows"] if r["status"] == "error"}


# ---------------------------------------------------------------- item 4: the dry run names the stations it skips, with the reason


def test_item4_the_dry_run_lists_a_read_only_station_with_its_reason_and_rows(live, monkeypatch, clean):  # noqa: F811
    _akuvox(monkeypatch, **{"entry-a": "akuvox", "entry-b": "hikvision"})
    dry = live.dry(live.staged(csv_rows(NEW_A, NEW_B))["id"])
    errors = _errors(dry)
    assert len(errors) == 1, dry["rows"]
    (n, row), = errors.items()
    assert row["codes"] == ["station_read_only"] and row["stations"] == ["entry-a"]
    assert dry["skipped_stations"] == [{"station_id": "entry-a", "name": None, "reason": "station_read_only", "rows": [n]}]
    assert dry["job"]["writes"] == 1, "the other row is still planned"


def test_item4_the_dry_run_lists_a_station_not_read_yet_with_its_own_reason(live, monkeypatch, clean):  # noqa: F811
    _akuvox(monkeypatch, **{"entry-a": "hikvision"})
    _unread(monkeypatch, "entry-b")
    dry = live.dry(live.staged(csv_rows(NEW_A, NEW_B))["id"])
    errors = _errors(dry)
    (n, row), = errors.items()
    assert row["codes"] == ["capabilities_not_read"] and row["stations"] == ["entry-b"]
    assert dry["skipped_stations"] == [{"station_id": "entry-b", "name": None, "reason": "capabilities_not_read", "rows": [n]}]
    assert dry["job"]["writes"] == 1


def test_item4_a_persons_own_read_only_station_is_listed_and_both_reasons_are_kept_apart(live, monkeypatch, clean):  # noqa: F811
    """u1 holds entry-a (read only) - an update of only their name is still skipped there; a new person at entry-b (not read) too."""
    _akuvox(monkeypatch, **{"entry-a": "akuvox"})
    _unread(monkeypatch, "entry-b")
    dry = live.dry(live.staged(csv_rows({"person_id": "u1", "display_name": "Dana Renamed"}, NEW_B))["id"])
    skipped = dry["skipped_stations"]
    assert [(s["station_id"], s["reason"]) for s in skipped] == [("entry-b", "capabilities_not_read"), ("entry-a", "station_read_only")]
    assert all(len(s["rows"]) == 1 for s in skipped)
    assert dry["job"]["writes"] == 0


def test_item4_one_station_holding_back_several_rows_is_listed_once(live, monkeypatch, clean):  # noqa: F811
    _akuvox(monkeypatch, **{"entry-a": "akuvox"})
    second = {"employee_no": "7003", "display_name": "Also At A", "doors": "entry-a:1"}
    dry = live.dry(live.staged(csv_rows(NEW_A, second))["id"])
    assert len(dry["skipped_stations"]) == 1 and sorted(dry["skipped_stations"][0]["rows"]) == sorted(_errors(dry))


def test_item4_a_site_without_read_only_or_unread_stations_is_unchanged(live, clean):  # noqa: F811
    dry = live.dry(live.staged(csv_rows(NEW_A, NEW_B))["id"])
    assert dry["skipped_stations"] == [] and not _errors(dry) and dry["job"]["writes"] == 2
    assert all("stations" not in r for r in dry["rows"])


def test_item4_skipped_stations_carries_ids_names_and_rows_only():
    rows = [{"row": 2, "status": "error", "codes": ["station_read_only"], "stations": ["st-k"], "name": "A Person"},
            {"row": 3, "status": "error", "codes": ["capabilities_not_read"], "stations": ["st-n"]},
            {"row": 4, "status": "error", "codes": ["scope"]},
            {"row": 5, "status": "write", "codes": []}]
    assert bp.skipped_stations(rows, {"st-k": "Lobby"}) == [
        {"station_id": "st-n", "name": None, "reason": "capabilities_not_read", "rows": [3]},
        {"station_id": "st-k", "name": "Lobby", "reason": "station_read_only", "rows": [2]},
    ]


# ---------------------------------------------------------------- item 2: confirmed before a restart, applied after it


def test_item2_a_job_confirmed_before_a_restart_is_judged_at_the_apply_against_the_stations_known_now(live, monkeypatch, clean):  # noqa: F811
    settings = live.settings
    Database(settings.db_path).migrate()
    _akuvox(monkeypatch, **{"entry-b": "hikvision"})
    job = live.ready(csv_rows(NEW_B))
    assert job["state"] == "confirmed" and live.engine.writes == []
    # entry-b was learned Akuvox (durably) before the restart; after it the memory is empty, the start loads the set, the first read fails
    ro.remember(settings, {"entry-b": "akuvox"})
    ro.flush()
    sc._reset_for_tests()
    ro._reset_for_tests()
    with Database(settings.db_path).connection(mode="read") as conn:
        ro.load_known(conn)
    failed = sc.Snapshot(sc.UNAVAILABLE, "timeout", {}, ok=False)
    monkeypatch.setattr(sc, "snapshot", lambda s, who="": failed)
    monkeypatch.setattr(sc, "cached_providers", lambda: {})
    live.engine.settings = settings  # the real engine carries the settings (bulk_people_engine.WiskeyBulkEngine)
    r = live.apply(job["id"])
    assert r.status_code == 200, r.text
    results = r.json()["job"]["results"]
    assert [(x["outcome"], x["code"]) for x in results] == [("failed", "station_read_only")], results
    assert live.engine.writes == [], "nothing was written at the station learned read only after the preview"
