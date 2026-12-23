"""METER-TOTALS-2790: a bill is of its meters and never of a sum. The same period is billed before and after the sums change in every way they can:
main meters, a tree, a meter that is silent, and the two rules of a missing main turned off. Every name is invented."""
from __future__ import annotations

import sqlite3

import pytest
from test_energy_integration import API, _draft, rid, world
from test_energy_store import add_meter
from test_meter_control_upgrade_2780 import _differ, rows_of

from smplwise.services import energy_store, meter_parts

__all__ = ["world"]


@pytest.mark.parametrize("empty", [False, True])
def test_a_bill_does_not_change_with_the_sums(world, monkeypatch, empty):
    c, settings, db, _store, mid, acc = world

    def bill() -> dict:
        b = _draft(c, acc["id"])
        assert c.delete(f"{API}/bills/{b['id']}", params={"row_version": b["row_version"]}).status_code == 204
        del b["snapshot"]["bill"]["id"]  # every draft gets an id of its own
        return {k: b[k] for k in ("kwh", "total", "snapshot")}

    def counters() -> list[tuple]:
        with sqlite3.connect(settings.data_dir / energy_store.FILE_NAME) as conn:
            return [tuple(r) for t in ("readings", "intervals", "daily") for r in conn.execute(f"SELECT * FROM {t} ORDER BY 1, 2")]

    def sums() -> list[dict]:
        answers = [c.get(f"{API}/{path}") for path in ("meters", "control", "totals?from=2026-09-01T00:00:00Z&to=2026-10-01T00:00:00Z&by=day", "totals?area=_none")]
        assert [r.status_code for r in answers] == [200] * 4, [r.text[:200] for r in answers]
        return [r.json() for r in answers]

    before, raw = bill(), counters()
    assert before["kwh"] == "776.20"
    issued = _draft(c, acc["id"])
    assert c.post(f"{API}/bills/{issued['id']}/issue", json={"row_version": issued["row_version"], "client_request_id": rid()}).status_code == 200
    sealed, stored = c.get(f"{API}/bills/{issued['id']}").json(), rows_of(db, issued["id"])
    was = sums()

    main, silent = add_meter(db, "Main"), add_meter(db, "Silent")
    with db.connection() as conn:
        conn.execute("UPDATE energy_meters SET created_at = '2026-08-01T00:00:00Z'")
        conn.execute("UPDATE energy_meters SET is_main = 1 WHERE id = ?", (main,))
    r = c.put(f"{API}/meter-tree", json={"revision": 0, "items": [{"meter_id": main, "parent_id": None}, {"meter_id": mid, "parent_id": main}, {"meter_id": silent, "parent_id": main}]})
    assert r.status_code == 200, r.text
    if empty:
        monkeypatch.setattr(meter_parts, "SILENT_MAIN_SHOWS_UNITS", False)
        monkeypatch.setattr(meter_parts, "UNKNOWN_MAINS_SHOW_UNITS", False)
    now = sums()
    assert was[2]["range"] != now[2]["range"], "the sums did change"
    assert (now[2]["range"]["total"] is None) == empty

    assert counters() == raw
    assert _differ(sealed, c.get(f"{API}/bills/{issued['id']}").json()) == [] and rows_of(db, issued["id"]) == stored, "a bill that was issued is the same, to the last byte"
    other = c.post(f"{API}/accounts", json={"name": "חשבון שני", "customer_id": acc["customer"]["id"], "formula": {"text": "[לוח ראשי]"}, "tariff_id": acc["tariff"]["id"],
                                            "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"})
    assert other.status_code == 201, other.text
    again = _draft(c, other.json()["id"])
    assert (again["kwh"], again["total"]) == (before["kwh"], before["total"]), "the same meter, billed after the sums changed"
