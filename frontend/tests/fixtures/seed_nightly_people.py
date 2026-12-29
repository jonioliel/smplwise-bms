"""Seed for the `nightly_people` group (scripts/fixture_job.py, NIGHTLY-SPECS-2850): the floor of seed_floor_plan.py, and what the specs that were
written against the developer database look for besides - two more people, more than four cameras and a few events of today. Everything is
invented and goes into the throwaway backend's own data folder (SW_DATA_DIR). Stdlib only. Usage: seed_nightly_people.py <api_port> [control_port]."""
from __future__ import annotations

import os
import sqlite3
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import seed_floor_plan  # noqa: E402

PEOPLE = ("nightly_dana", "nightly_ron")
CAMERAS = (203, 204, 205)


def insert(conn: sqlite3.Connection, table: str, row: dict) -> None:
    conn.execute(f"INSERT INTO {table}({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", list(row.values()))


def main(argv: list[str]) -> int:
    api = int(argv[1])
    rc = seed_floor_plan.main(argv)
    if rc:
        return rc
    for who in PEOPLE:  # the backend writes a person down when he asks for the first time
        with urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{api}/api/v1/me", headers={"X-SW-Dev-User": who}), timeout=60) as r:
            r.read()
    now = datetime.now(timezone.utc)
    conn = sqlite3.connect(str(Path(os.environ["SW_DATA_DIR"]) / "smplwise.db"), timeout=30)
    conn.row_factory = sqlite3.Row
    with conn:
        first = dict(conn.execute("SELECT * FROM cameras ORDER BY sort_order LIMIT 1").fetchone())
        for ch in CAMERAS:
            insert(conn, "cameras", {**first, "id": f"nightly-{ch}", "channel": ch, "sort_order": ch, "source_ref": str(ch), "alias": f"מצלמה {ch}"})
        for i in range(3):
            at = (now - timedelta(minutes=3 + i)).strftime("%Y-%m-%dT%H:%M:%SZ")
            insert(conn, "events", {"id": f"nightly-{i}", "source": "alertstream", "raw_type": "VMD", "type": "motion", "camera_id": first["id"], "channel": first["channel"],
                                    "occurred_at": at, "received_at": at, "state": "inactive", "count": 1, "severity": "info", "confidence": "measured", "details_json": "{}",
                                    "dedup_key": f"nightly:{i}", "created_at": at})
        cameras = conn.execute("SELECT count(*) FROM cameras").fetchone()[0]
    conn.close()
    print(f"seed_nightly_people: {len(PEOPLE)} more people, {cameras} cameras, 3 events", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
