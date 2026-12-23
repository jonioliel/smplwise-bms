"""TURNOVER-HOUR-AND-CARD-2800: a backup and a place that passed on inside a day.

The rules are of a turnover by days (test_customer_restore_merge_2790.py): what there is today wins, no two customers hold one place at the same
time, and no hour of a meter is on the bills of two. Here the day they share is the 12th, at 14:00. Every name and number is invented."""
from __future__ import annotations

import uuid

import pytest
from tenants_gate_world import API, set_switch
from test_customer_restore_2790 import archive as as_written_by
from test_customer_restore_merge_2790 import archive, drafts, forget, rows
from test_customer_turnover_2780 import OLD, URL, w, water  # noqa: F401 - fixtures
from test_turnover_hour_2800 import NOON, by_id

from smplwise.services import backup, customers

UNTIL_NOON = {"from": "2026-09-01", "to": "2026-09-12"}


def restore(w, path, mode: str = "merge") -> dict:  # noqa: F811
    with w.db.connection() as conn:
        out = backup.restore(w.g.settings, conn, path, mode=mode)["customers_left_out"]
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    set_switch(w.db, "customers.enabled", True)
    with w.db.connection(mode="read") as conn:
        for h in [dict(r) for r in conn.execute("SELECT * FROM customer_holdings").fetchall()]:
            assert customers.overlapping(conn, h, h["id"]) == [], "two customers in one place at the same time"
    return out


def hours(w) -> list[str]:  # noqa: F811
    return sorted(k.split(".")[2] for (k,) in rows(w, "SELECT key FROM settings WHERE key LIKE 'customers.account_hours.%'"))


@pytest.mark.parametrize("sealed", [False, True])
def test_a_draft_of_the_whole_day_does_not_come_back(w, sealed):  # noqa: F811
    """It was made before the turnover, over the same days as the final bill, and has the ten hours of the next customer too."""
    whole = w.draft(w.acc["id"], UNTIL_NOON)
    assert whole["kwh"] == "288.00"
    path = archive(w)
    w.ask("DELETE", f"{API}/energy/bills/{whole['id']}?row_version={whole['row_version']}", expect=204)
    w.save(**NOON)
    if sealed:
        [last] = [b for b in w.bills(w.old) if b["state"] == "draft"]
        assert w.issue(last)["kwh"] == "278.00"
    assert restore(w, path) == {"drafts": 1} == restore(w, path)
    assert drafts(w, w.old) == ([] if sealed else [("2026-09-01", "2026-09-12", "164.02")])


def test_a_turnover_that_was_undone_does_not_come_back_with_its_hour(w, water):  # noqa: F811
    done = w.save(**NOON, leaving=[])
    path = archive(w)
    w.undo(done)
    before = w.state()
    assert restore(w, path) == {"turnovers": 1, "customers": 1, "holdings": 1, "drafts": 2}
    assert w.state() == before and hours(w) == []
    assert w.draft(w.acc["id"], UNTIL_NOON)["kwh"] == "288.00"


def test_whoever_left_at_an_hour_comes_back_beside_who_entered_then(w):  # noqa: F811
    """Two stays of one day, one after the other, are not two customers in one place."""
    w.save(**NOON, leaving=[])
    path = archive(w)
    forget(w, w.old)
    assert "holdings" not in restore(w, path)
    back, noam = by_id(w, w.old), w.next_card()
    assert back["name"] == OLD and [(h["ends_on"], h["ends_time"]) for h in back["holdings"]] == [("2026-09-12", "14:00")]
    assert [(h["starts_on"], h["starts_time"]) for h in noam["holdings"]] == [("2026-09-12", "14:00")]


def test_whoever_held_all_of_the_day_does_not_come_back_beside_who_entered_in_it(w):  # noqa: F811
    path = archive(w)
    w.save(**NOON, leaving=[])
    forget(w, w.old)
    assert restore(w, path)["holdings"] == 1
    assert by_id(w, w.old)["holdings"] == []


def test_the_hours_outlive_a_backup_that_does_not_know_them(w, water):  # noqa: F811
    """The stays are kept with their hour, so the accounts keep it too, and the last bill is of the hours until then."""
    whole = w.draft(w.acc["id"], UNTIL_NOON)
    path = as_written_by(w.g, "2.78")
    w.ask("DELETE", f"{API}/energy/bills/{whole['id']}?row_version={whole['row_version']}", expect=204)
    done = w.save(**NOON, leaving=[])
    assert restore(w, path, "replace") == {"drafts": 1, "accounts": 2}
    assert hours(w) == ["energy", "water"]
    again = w.draft(w.acc["id"], UNTIL_NOON)
    assert again["kwh"] == "278.00"
    [hers] = w.ask("GET", w.url())["items"]
    assert (hers["id"], hers["ends_time"], hers["undo"]["possible"]) == (done["id"], "14:00", True)
    w.undo(done)
    assert hours(w) == []
    moved = w.ask("POST", f"{API}/energy/bills/{again['id']}/issue", {"row_version": again["row_version"], "client_request_id": uuid.uuid4().hex}, expect=409)
    assert (moved["code"], moved["details"]["old_kwh"], moved["details"]["new_kwh"]) == ("draft_stale", "278.00", "288.00"), "the day is his again, all of it"
    assert w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] is None
