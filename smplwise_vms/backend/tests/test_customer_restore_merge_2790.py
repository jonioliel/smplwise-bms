"""CUSTOMERS-2790: a backup is merged into an installation in which a place passed to another customer, or came back to the first one.

A merge only adds rows, so what the archive says of a place, of an account's days or of a turnover may not fit what there is today. Today
wins: such a row stays out and the answer counts it. After any restore no two customers hold one place on the same days unless somebody
said that they are there together, and no day of a meter is on the bills of two of them. The world is the turnover's (Dana leaves A-5, Noam
enters; 1 kWh an hour at 0.50 before VAT); every name and number is invented."""
from __future__ import annotations

import json
import uuid

import pytest
from tenants_gate_world import API, set_switch
from test_customer_turnover_2780 import NEW, OLD, SEP15, URL, WATER, w, water  # noqa: F401 - the turnover's world

from smplwise.services import account_span, backup, customers
from smplwise.services import energy_periods as per

LEAVES, ENTERS = "2026-09-14", "2026-09-15"


def archive(w):  # noqa: F811
    with w.db.connection() as conn:
        return backup.backups_dir(w.g.settings) / backup.create(w.g.settings, conn)["name"]


def rows(w, sql: str, *args) -> list[tuple]:  # noqa: F811
    with w.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute(sql, args).fetchall()]


def one_customer_in_a_place(w) -> None:  # noqa: F811
    """What holds after every restore."""
    with w.db.connection(mode="read") as conn:
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        for h in [dict(r) for r in conn.execute("SELECT * FROM customer_holdings").fetchall()]:
            for other in customers.overlapping(conn, h, h["id"]):
                assert h["together"] or other["together"], f"two customers in one place: {h} {other}"
        for medium in ("energy", "water"):
            bills = conn.execute(f"SELECT b.*, a.customer_id AS owner, m.meter_id FROM {medium}_bills b JOIN {medium}_accounts a ON a.id = b.account_id "
                                 f"JOIN {medium}_account_meters m ON m.account_id = a.id WHERE b.state != 'void'").fetchall()
            for b in bills:
                days = per.Period(*(per.dt.date.fromisoformat(b[k]) for k in ("period_start", "period_end")))
                assert account_span.of(conn, medium, b["account_id"]).covers(days), f"a bill over the days of another customer: {dict(b)}"
                for o in bills:
                    assert o["owner"] == b["owner"] or o["meter_id"] != b["meter_id"] or o["period_start"] >= b["period_end"] or b["period_start"] >= o["period_end"], \
                        f"one day on the bills of two: {b['id']} {o['id']}"
            live = conn.execute(f"SELECT m.meter_id, COUNT(DISTINCT a.customer_id) FROM {medium}_accounts a JOIN {medium}_account_meters m ON m.account_id = a.id "
                                "WHERE a.status = 'active' AND a.deleted_at IS NULL GROUP BY m.meter_id HAVING COUNT(DISTINCT a.customer_id) > 1").fetchall()
            assert [tuple(r) for r in live] == [], "two customers with an open account on one meter"


def merge(w, path) -> dict:  # noqa: F811
    """The merge, twice: the second one adds nothing and leaves out the same rows. Returns what the first one left out, and what came in to rest."""
    said = []
    for _ in range(2):
        with w.db.connection() as conn:
            said.append(backup.restore(w.g.settings, conn, path, mode="merge")["customers_left_out"])
        set_switch(w.db, "customers.enabled", True)
        one_customer_in_a_place(w)
    assert {k: n for k, n in said[0].items() if k != "accounts"} == said[1]
    return said[0]


def drafts(w, customer: dict, base: str = f"{API}/energy") -> list[tuple]:  # noqa: F811
    return [(b["period"]["from"], b["period"]["to"], b["total"]) for b in w.bills(customer, base) if b["state"] == "draft"]


# ================================================================ after the turnover

@pytest.mark.parametrize("to, total", [("2026-09-16", "226.56"), (LEAVES, "198.24")])
def test_a_draft_from_before_the_turnover_does_not_come_back(w, to, total):  # noqa: F811
    """16 days of Dana's draft were 226.56; two of them are Noam's now. A draft of exactly her last days stays out too: the final bill is it."""
    old = w.draft(w.acc["id"], {"from": "2026-09-01", "to": to})
    assert old["total"] == total
    path = archive(w)
    w.ask("DELETE", f"{API}/energy/bills/{old['id']}?row_version={old['row_version']}", expect=204)
    w.save(accept=True)
    assert merge(w, path) == {"drafts": 1}
    assert drafts(w, w.old) == [("2026-09-01", LEAVES, "198.24")]
    w.ask("POST", f"{API}/energy/bills/{old['id']}/issue", {"row_version": old["row_version"], "client_request_id": uuid.uuid4().hex}, expect=404)
    assert rows(w, "SELECT COUNT(*) FROM energy_bill_events WHERE bill_id = ?", old["id"]) == [(0,)]


def test_a_water_draft_from_before_the_turnover_does_not_come_back(w, water):  # noqa: F811
    old = w.draft(water["id"], {"from": "2026-09-01", "to": "2026-09-16"}, WATER)
    path = archive(w)
    w.ask("DELETE", f"{WATER}/bills/{old['id']}?row_version={old['row_version']}", expect=204)
    w.save(accept=True)
    assert merge(w, path) == {"drafts": 1}
    assert drafts(w, w.old, WATER) == [("2026-09-01", LEAVES, "118.95")]


def test_a_draft_of_her_own_days_still_comes_back(w):  # noqa: F811
    """A correction of August that was opened before the turnover and deleted since: every day of it is Dana's."""
    fix = w.ask("POST", f"{API}/energy/bills/{w.august['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
    path = archive(w)
    w.ask("DELETE", f"{API}/energy/bills/{fix['id']}?row_version={fix['row_version']}", expect=204)
    w.save(accept=True)
    before = drafts(w, w.old)
    with w.db.connection() as conn:
        assert backup.restore(w.g.settings, conn, path, mode="merge")["customers_left_out"] == {}
    assert sorted(drafts(w, w.old)) == sorted([*before, ("2026-08-01", "2026-08-31", fix["total"])])


def test_a_resident_who_moved_to_the_next_customer_stays_with_him(w):  # noqa: F811
    ruth = "רות אלמוג"
    card = w.g.card("a5", ruth, "050-000-0105")
    path = archive(w)
    w.save(accept=True, leaving=[], next={"name": ruth, "phone": "050-000-0105", "contacts": [card["id"]]})
    assert merge(w, path) == {}
    assert ruth not in [p["name"] for p in w.ask("GET", f"{URL}/{w.old['id']}")["contacts"]]
    assert [p["card_id"] for p in w.next_card(ruth)["contacts"]] == [card["id"]]


# ================================================================ after the undo

def test_a_turnover_that_was_undone_does_not_come_back(w, water):  # noqa: F811
    """The archive was made between the turnover and its undo. Dana is there today: her account goes on and is billed as before."""
    done = w.save(leaving=[])
    path = archive(w)
    w.undo(done)
    before = w.state()
    assert merge(w, path) == {"turnovers": 1, "customers": 1, "holdings": 1, "drafts": 2}
    assert w.state() == before
    assert rows(w, "SELECT key FROM settings WHERE key LIKE 'customers.account.%' OR key LIKE 'customers.turnover.%'") == []
    assert [c["name"] for c in w.ask("GET", URL)["items"]] == [OLD] and w.ask("GET", w.url())["items"] == []
    bill = w.issue(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-16"}))
    assert bill["total"] == "226.56", "a new bill of the open account is not refused"


def test_after_the_merge_the_place_can_pass_on_again(w):  # noqa: F811
    done = w.save(leaving=[])
    path = archive(w)
    w.undo(done)
    merge(w, path)
    again = w.save()
    assert [f["total"] for f in again["finals"]] == ["198.24"] and again["undo"]["possible"] is True
    assert merge(w, path) == {"turnovers": 1, "customers": 1, "holdings": 1, "drafts": 1}
    assert [h["ends_on"] for h in w.ask("GET", f"{URL}/{w.old['id']}")["holdings"]] == [LEAVES]
    w.undo(again)


def test_a_bill_that_was_given_to_somebody_comes_back_and_his_account_rests(w):  # noqa: F811
    """The installation went back to a backup from before the turnover, and the newer one is merged into it. Dana is in the place, so the
    turnover stays out; Noam's bill has a number and is a document, so it comes in with him, and his account bills nobody by itself."""
    from smplwise.services import energy_billing as eb

    older = archive(w)
    w.save()
    noam = w.next_card()
    bill = w.issue(w.draft(w.accounts(noam)[0]["id"], {"from": ENTERS, "to": "2026-09-16"}))
    newer = archive(w)
    with w.db.connection() as conn:
        backup.restore(w.g.settings, conn, older, mode="replace")
    set_switch(w.db, "customers.enabled", True)
    assert merge(w, newer) == {"turnovers": 1, "holdings": 1, "drafts": 1, "accounts": 1}
    back = w.next_card()
    assert back["id"] == noam["id"] and back["holdings"] == []
    assert [(b["number"], b["state"], b["total"]) for b in w.bills(back)] == [(bill["number"], "issued", bill["total"])]
    assert [a["status"] for a in w.accounts(back)] == ["paused"] and [a["status"] for a in w.accounts(w.old)] == ["active"]
    eb.auto_generate(w.db)
    one_customer_in_a_place(w)


# ================================================================ a place somebody else holds today

def forget(w, customer: dict) -> None:  # noqa: F811
    """The installation never knew this customer."""
    eid = customer["billing"]["id"]
    with w.db.connection() as conn:
        for sql in ("DELETE FROM energy_bill_events WHERE bill_id IN (SELECT b.id FROM energy_bills b JOIN energy_accounts a ON a.id = b.account_id WHERE a.customer_id = ?)",
                    "DELETE FROM energy_bills WHERE account_id IN (SELECT id FROM energy_accounts WHERE customer_id = ?)",
                    "DELETE FROM energy_auto_runs WHERE account_id IN (SELECT id FROM energy_accounts WHERE customer_id = ?)",
                    "DELETE FROM energy_account_meters WHERE account_id IN (SELECT id FROM energy_accounts WHERE customer_id = ?)",
                    "DELETE FROM energy_accounts WHERE customer_id = ?", "DELETE FROM customers WHERE energy_customer_id = ?", "DELETE FROM energy_customers WHERE id = ?"):
            conn.execute(sql, (eid,))


@pytest.mark.parametrize("place", ["unit", "floor"])
def test_a_stay_over_the_stay_of_another_customer_does_not_come_back(w, place):  # noqa: F811
    """Whoever holds the unit, or its whole floor, is the only one there. Dana's bill of August comes back with her; her account on the
    meter that is Noam's now rests until a person decides."""
    path = archive(w)
    noam = w.customer(NEW)
    forget(w, w.old)
    floor = rows(w, "SELECT floor_id FROM tenant_units WHERE id = ?", w.ids["a5"])[0][0]
    w.ask("POST", f"{URL}/{noam['id']}/holdings", {**({"unit_id": w.ids["a5"]} if place == "unit" else {"floor_id": floor}), "starts_on": ENTERS})
    w.account(noam, "[מונה 5]", first=ENTERS)
    assert merge(w, path) == {"holdings": 1, "accounts": 1}
    back = w.ask("GET", f"{URL}/{w.old['id']}")
    assert back["name"] == OLD and back["holdings"] == [] and [b["state"] for b in w.bills(back)] == ["issued"]
    assert [a["status"] for a in w.accounts(back)] == ["paused"]
    assert [h["starts_on"] for h in w.ask("GET", f"{URL}/{noam['id']}")["holdings"]] == [ENTERS] and [a["status"] for a in w.accounts(noam)] == ["active"]


def test_a_stay_on_other_days_comes_back(w):  # noqa: F811
    w.stay_ends(w.old["holdings"][0]["id"], LEAVES)
    path = archive(w)
    with w.db.connection() as conn:
        conn.execute("DELETE FROM customers WHERE id = ?", (w.old["id"],))
    w.customer(NEW, billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": ENTERS}])
    assert merge(w, path) == {}
    assert [h["ends_on"] for h in w.ask("GET", f"{URL}/{w.old['id']}")["holdings"]] == [LEAVES]


def test_two_who_were_there_together_are_together_again(w):  # noqa: F811
    ron = w.customer("רון שקד", billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": "2026-03-01", "together": True}])
    path = archive(w)
    with w.db.connection() as conn:
        conn.execute("DELETE FROM customers WHERE id = ?", (ron["id"],))
    assert merge(w, path) == {}
    assert [h["together"] for h in w.ask("GET", f"{URL}/{ron['id']}")["holdings"]] == [True]


def test_whoever_was_there_with_another_one_is_not_let_in_beside_who_is_there_today(w):  # noqa: F811
    """`together` was said about the two who were there."""
    ron = w.customer("רון שקד", billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": "2026-03-01", "together": True}])
    path = archive(w)
    with w.db.connection() as conn:
        conn.execute("DELETE FROM customers WHERE id IN (?, ?)", (ron["id"], w.old["id"]))
    noam = w.customer(NEW, billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": ENTERS}])
    assert merge(w, path) == {"holdings": 2}
    assert rows(w, "SELECT customer_id FROM customer_holdings") == [(noam["id"],)]


# ================================================================ what the person who restores is told

def test_the_answer_and_the_log_count_what_stayed_out(w):  # noqa: F811
    done = w.save(leaving=[])
    name = archive(w).name
    w.undo(done)
    r = w.c.post(f"{API}/backups/{name}/restore", json={"mode": "merge", "confirm": "RESTORE", "safety_backup_password": "a long enough password"})
    assert r.status_code == 200, r.text
    want = {"turnovers": 1, "customers": 1, "holdings": 1, "drafts": 1}
    assert r.json()["customers_left_out"] == want
    [(details,)] = rows(w, "SELECT details_json FROM audit_log WHERE action = 'backup.restore'")
    assert json.loads(details)["customers_left_out"] == want and NEW not in details


def test_a_number_that_was_given_again_refuses_the_merge_in_words(w):  # noqa: F811
    """Known: the numbers are unique. Nothing is written, and the person reads why - not the words of the database."""
    path = archive(w)
    forget(w, w.old)
    noam = w.customer(NEW)
    number = noam["billing"]["customer_number"]
    assert number == w.old["billing"]["customer_number"]
    before = w.dump()
    r = w.c.post(f"{API}/backups/{path.name}/restore", json={"mode": "merge", "confirm": "RESTORE", "safety_backup_password": "a long enough password"})
    assert (r.status_code, r.json()["code"]) == (409, "restore_refused")
    assert "שום דבר לא נכתב" in r.json()["user_message"] and number in r.json()["user_message"] and "constraint" not in r.text
    assert w.dump() == before


def test_a_replace_restore_leaves_nothing_out(w):  # noqa: F811
    w.save()
    path = archive(w)
    with w.db.connection() as conn:
        out = backup.restore(w.g.settings, conn, path, mode="replace")
    assert out["customers_left_out"] == {}
    one_customer_in_a_place(w)
    assert SEP15.hour == 21 and w.next_card()["name"] == NEW


# ================================================================ a backup from before the customers replaces everything but them

@pytest.fixture()
def turned(w, water):  # noqa: F811
    """A backup of 2.78 with a draft of Dana's over 16 days, and the turnover that came after the update."""
    from test_customer_restore_2790 import archive as as_written_by

    old = w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-16"})
    w.archive = as_written_by(w.g, "2.78")
    w.ask("DELETE", f"{API}/energy/bills/{old['id']}?row_version={old['row_version']}", expect=204)
    w.before = w.save(leaving=[])
    with w.db.connection() as conn:
        w.said = backup.restore(w.g.settings, conn, w.archive, mode="replace")["customers_left_out"]
    set_switch(w.db, "customers.enabled", True)
    return w


def test_the_days_of_an_account_outlive_a_backup_that_does_not_know_them(turned):
    """The stays are kept, so the days of the accounts are too: Dana's end with her stay, and only a person makes the bill of her last days,
    which was not in the backup."""
    from smplwise.services import energy_billing as eb

    w = turned  # noqa: F811
    one_customer_in_a_place(w)
    assert w.said == {"drafts": 1, "accounts": 2}, "her draft of 16 days, and her two accounts"
    assert [a["status"] for a in w.accounts(w.old)] == ["paused"]
    refused = w.ask("POST", f"{API}/energy/accounts/{w.acc['id']}/bills", {"period": {"from": "2026-09-01", "to": "2026-09-16"}, "client_request_id": uuid.uuid4().hex}, expect=409)
    assert refused["code"] == "account_passed_on"
    w.clock.at = w.clock.at.replace(month=10, day=6)
    eb.auto_generate(w.db)
    assert drafts(w, w.old) == []
    assert w.draft(w.acc["id"], {"from": "2026-09-01", "to": LEAVES})["total"] == "198.24"
    keys = [r[0] for r in rows(w, "SELECT key FROM settings WHERE key LIKE 'customers.account.%'")]
    assert sorted(k.split(".")[2] for k in keys) == ["energy", "water"], "the accounts of the next customer are not in the backup, and neither are their days"


def test_both_cards_open_after_such_a_restore_and_the_undo_still_works(turned):
    w = turned  # noqa: F811
    noam = w.next_card()
    assert noam["billing"] is None and noam["holdings"][0]["starts_on"] == ENTERS
    [his] = w.ask("GET", w.url(customer=noam))["items"]
    assert (his["side"], his["opened"]) == ("entering", [])
    [hers] = w.ask("GET", w.url())["items"]
    assert (hers["id"], hers["undo"]["possible"], hers["finals"]) == (w.before["id"], True, [])
    w.undo(w.before)
    assert [c["name"] for c in w.ask("GET", URL)["items"]] == [OLD]
    assert [a["status"] for a in w.accounts(w.old)] == ["active"] and w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] is None
    assert w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-16"})["total"] == "226.56"
    one_customer_in_a_place(w)


def test_an_account_that_went_on_begins_on_his_first_day_also_after_such_a_restore(w):  # noqa: F811
    from test_customer_restore_2790 import archive as as_written_by

    noam = w.customer(NEW, phone="050-000-0104")
    mine = w.account(noam, "[מונה 5]", name="שלי")
    path = as_written_by(w.g, "2.78")
    done = w.save(accept=True, next={"customer_id": noam["id"], "contacts": []})
    with w.db.connection() as conn:
        backup.restore(w.g.settings, conn, path, mode="replace")
    set_switch(w.db, "customers.enabled", True)
    [back] = w.accounts(noam)
    assert (back["id"], back["first_period_start"]) == (mine["id"], ENTERS)
    one_customer_in_a_place(w)
    w.undo(done)
    assert [a["first_period_start"] for a in w.accounts(noam)] == ["2026-08-01"]


def test_a_broken_row_of_an_archive_does_not_stop_the_merge(w):  # noqa: F811
    from smplwise.services import customer_restore

    data = {"settings": [{"key": "customers.turnover.x", "value": "{"}, {"key": "customers.turnover.y", "value": "[]"}, {"key": "customers.turnover.w", "value": '{"from": "a", "to": "b", "accounts": []}'}, {"key": "customers.account.energy.z", "value": "7"},
                         {"key": "site.name", "value": "x"}, "not a row"]}
    with w.db.connection() as conn:
        assert customer_restore.leave_out(conn, data) == {}
    assert data["settings"] == [{"key": "site.name", "value": "x"}, "not a row"]
