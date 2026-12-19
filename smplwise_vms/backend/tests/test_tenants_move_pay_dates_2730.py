"""TENANTS-MOVE-START-DATE-2730 and TENANTS-PAY-NO-DATE-START-2730 (docs/changes/TENANTS-MOVE-START-DATE-2730.md; review F6, M3
and L1): ONE start rule for a person's payment rows in a unit - the residents' payments tab, "I paid", the copy of "my data", the
management's resident file and the audience of a reminder.

* The first period of a card in a unit is the month of its "lives from" date. A card moved to another unit - by hand, or with its unit
  by a merge or a removal with a target - gets the day of the move (the site's calendar day) as its "lives from" when that day is
  later, so it never sees the months of the people who lived there before; a move back and forth never widens the window. A move into
  one of the card's own extra units keeps that unit's start. An extra unit that follows its unit to another one gets the same rule.
* A card without a "lives from" date starts at the site's month it was created; an extra unit without one at the month it was added.
  The management may set an earlier date by hand.

Negative first: the previous occupant's rows are not in the tab, "I paid" on them is the uniform 404, they are not in the copy, the
file or a reminder's audience. Fakes only: the gate world (no device, phone or network)."""
from __future__ import annotations

import datetime as dt
import json
from zoneinfo import ZoneInfo

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, build_gate, crid, net

from smplwise.db import new_id

ZONE = ZoneInfo("Asia/Jerusalem")
PHONE_D = "050-000-0104"  # invented
DANA, ELI, NOAM = "דנה לוי", "אלי מזרחי", "נועם חדש"


# ---------------------------------------------------------------- the world

def set_today(monkeypatch, day: str) -> None:
    """The site's calendar day: noon of `day` in the site's zone."""
    from smplwise.services.tenants import gate_payments

    noon = dt.datetime.fromisoformat(day).replace(hour=12, tzinfo=ZONE).timestamp()
    monkeypatch.setattr(gate_payments, "_now", lambda: noon)


@pytest.fixture()
def g(settings, monkeypatch):
    """The gate world (Dana in A-5, Eli in A-9, Bina in B-1) plus A-6 (floor 2); the site's day is 2027-06-15."""
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    world = build_gate(settings, monkeypatch)
    with world.db.connection() as conn:
        world.ids["a6"] = store.create_unit(conn, floor_id=world.ids["floor2"], label="6", actor=SYSTEM)["id"]
    set_today(monkeypatch, "2027-06-15")
    return world


def unit_rows(g, unit: str, periods: tuple[tuple[str, str], ...]) -> dict[str, str]:
    """One open demand of building A with one row per (period, state) of the unit; {period: row id}."""
    now = "2027-01-01T08:00:00Z"
    out: dict[str, str] = {}
    with g.db.connection() as conn:
        cid = new_id()
        conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, created_at, updated_at) "
                     "VALUES (?, ?, 'ועד בית', 25000, '2027-01-10', 'once', ?, ?)", (cid, g.ids["building"], now, now))
        for period, state in periods:
            rid = new_id()
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, state, created_at, updated_at) "
                         "VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (rid, cid, g.ids[unit], period, f"{period}-10", state, now, now))
            out[period] = rid
    return out


def set_card(g, name: str, **cols) -> None:
    with g.db.connection() as conn:
        conn.execute(f"UPDATE tenant_cards SET {', '.join(f'{k} = ?' for k in cols)} WHERE id = ?", (*cols.values(), g.cards[name]["id"]))


def remove(g, name: str) -> None:
    c = g.card_now(name)
    r = g.c.delete(f"{API}/tenants/cards/{c['id']}?revision={c['revision']}")
    assert r.status_code == 200, r.text


def move(g, name: str, unit: str) -> dict:
    c = g.card_now(name)
    r = g.c.post(f"{API}/tenants/cards/{c['id']}/move", json={"revision": c["revision"], "unit_id": g.ids[unit]})
    assert r.status_code == 200, r.text
    g.cards[name] = r.json()["card"]
    return g.cards[name]


def link(g, name: str, unit: str, **extra) -> dict:
    c = g.card_now(name)
    r = g.c.post(f"{API}/tenants/cards/{c['id']}/units", json={"revision": c["revision"], "unit_id": g.ids[unit], **extra})
    assert r.status_code == 200, r.text
    return r.json()["card"]


def unit_of(g, unit: str) -> dict:
    s = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/structure").json()
    return next(u for f in s["floors"] for u in f["units"] if u["id"] == g.ids[unit])


def resident(g, phone: str, peer: int) -> dict:
    p = g.pair(phone, client=g.public(net(peer)))
    g.session(p)
    return p


def tab(g, p) -> list[tuple[str, str]]:
    """(unit label, period) of every row of the resident's payments tab, sorted."""
    r = g.get(p, "/api/charges")
    assert r.status_code == 200, r.text
    return sorted((c["unit"], c["period"]) for c in r.json()["charges"])


def report(g, p, row_id: str):
    return g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": crid()})


def uniform_404(g) -> tuple[int, bytes]:
    r = g.public().get("/zz-no-family/x")
    return r.status_code, r.content


def copy_periods(g, name: str) -> list[str]:
    from smplwise.services.tenants import gate_privacy_data as pd

    with g.db.connection(mode="read") as conn:
        copy = pd.build_copy(conn, [{"id": g.cards[name]["id"]}])
    return sorted(x["period"] for x in copy["sections"]["payments"])


def file_periods(g, name: str) -> list[str]:
    """The periods of the management's resident file, part `payments` (read as a system administrator)."""
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access, registry

    part = {x.id: x for x in registry.file_parts()}["payments"]
    with g.db.connection(mode="read") as conn:
        v = access.Viewer(conn, Principal("dev-joni", "joni", "joni", "dev"))
        rows, _ = part.page(conn, v, g.cards[name]["id"], None, 50)
        assert part.count(conn, v, g.cards[name]["id"]) == len(rows)
    return sorted(x["period"] for x in rows)


def moved_detail(g) -> dict:
    row = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'card.moved' ORDER BY id DESC LIMIT 1")[0]
    return json.loads(row["detail_json"])


# ================================================================ TENANTS-MOVE-START-DATE-2730 (review F6, M3)

@pytest.mark.parametrize("lives_from", ["2027-01-01", None])
def test_a_card_moved_to_another_unit_sees_its_rows_only_from_the_month_of_the_move(g, lives_from):
    """Eli (A-9 since January, with or without the date) is moved to A-5 on 2027-06-15 after Dana left. A-5's rows of March to May
    are hers: not in his tab, not his to report (the uniform 404), not in his copy, not in his file. June is his."""
    a5 = unit_rows(g, "a5", (("2027-03", "unpaid"), ("2027-04", "paid"), ("2027-05", "exempt"), ("2027-06", "unpaid")))
    remove(g, DANA)
    set_card(g, ELI, lives_from=lives_from, created_at="2027-01-05T08:00:00Z")
    after = move(g, ELI, "a5")
    assert after["lives_from"] == "2027-06-15", "the day of the move is the card's start in the new unit"
    p = resident(g, PHONE_B, 42)
    assert tab(g, p) == [("5", "2027-06")]
    r = report(g, p, a5["2027-03"])
    assert (r.status_code, r.content) == uniform_404(g), "a period of the previous occupant is not his"
    assert report(g, p, a5["2027-06"]).status_code == 200
    assert copy_periods(g, ELI) == ["2027-06"]
    assert file_periods(g, ELI) == ["2027-06"]


def test_the_move_logs_that_the_date_changed_never_the_date(g):
    set_card(g, ELI, lives_from="2027-01-01")
    move(g, ELI, "a6")
    detail = moved_detail(g)
    assert detail["lives_from"] == {"changed": True}
    assert "2027-01-01" not in json.dumps(detail) and "2027-06-15" not in json.dumps(detail)


def test_a_later_lives_from_stays_as_it_is(g):
    """An incoming resident (a date after the move) keeps the date; nothing is logged about it."""
    set_card(g, ELI, lives_from="2027-08-01")
    assert move(g, ELI, "a6")["lives_from"] == "2027-08-01"
    assert "lives_from" not in moved_detail(g)


def test_a_move_back_and_forth_never_widens_the_window(g, monkeypatch):
    """A-9 -> A-6 in June -> back to A-9 in July: the start in A-9 is the second move, not the old date (someone else may have lived
    there in between)."""
    unit_rows(g, "a9", (("2027-02", "unpaid"), ("2027-06", "unpaid"), ("2027-07", "unpaid")))
    set_card(g, ELI, lives_from="2027-01-01")
    move(g, ELI, "a6")
    set_today(monkeypatch, "2027-07-02")
    assert move(g, ELI, "a9")["lives_from"] == "2027-07-02"
    p = resident(g, PHONE_B, 42)
    assert tab(g, p) == [("9", "2027-07")]
    assert copy_periods(g, ELI) == ["2027-07"]


def test_a_move_into_one_of_its_own_extra_units_keeps_that_units_start(g):
    """Dana holds A-6 as an extra unit since February; her home moves there: she lived there since February, not since the move."""
    set_card(g, DANA, lives_from="2027-01-01")
    link(g, DANA, "a6", lives_from="2027-02-01")
    unit_rows(g, "a6", (("2027-01", "unpaid"), ("2027-02", "unpaid"), ("2027-06", "unpaid")))
    after = move(g, DANA, "a6")
    assert after["lives_from"] == "2027-02-01" and after["extra_units"] == []
    p = resident(g, PHONE_A, 41)
    assert tab(g, p) == [("6", "2027-02"), ("6", "2027-06")]


def test_a_merge_moves_the_cards_and_the_links_with_the_same_rule(g):
    """A structure merge of A-6 into A-9: Noam (home A-6) and Dana's link to A-6 arrive in A-9 on the merge day; A-9's earlier rows
    are Eli's."""
    a9 = unit_rows(g, "a9", (("2027-03", "unpaid"), ("2027-06", "unpaid")))
    g.card("a6", NOAM, "050-000-0106", lives_from="2027-01-01")
    link(g, DANA, "a6", lives_from="2027-01-01")
    a6u, a9u = unit_of(g, "a6"), unit_of(g, "a9")
    r = g.c.post(f"{API}/tenants/units/{a6u['id']}/merge", json={"revision": a6u["revision"], "into": a9u["id"], "into_revision": a9u["revision"]})
    assert r.status_code == 200, r.text
    noam = g.card_now(NOAM)
    assert noam["unit_id"] == g.ids["a9"] and noam["lives_from"] == "2027-06-15"
    dana = g.card_now(DANA)
    assert [(u["unit_id"], u["lives_from"]) for u in dana["extra_units"]] == [(g.ids["a9"], "2027-06-15")]
    p = resident(g, PHONE_A, 41)
    assert ("9", "2027-03") not in tab(g, p) and ("9", "2027-06") in tab(g, p)
    r = report(g, p, a9["2027-03"])
    assert (r.status_code, r.content) == uniform_404(g)
    assert file_periods(g, NOAM) == ["2027-06"]


def test_a_removal_with_a_target_moves_the_cards_with_the_same_rule(g):
    g.card("a6", NOAM, "050-000-0106")
    a6u = unit_of(g, "a6")
    r = g.c.delete(f"{API}/tenants/units/{a6u['id']}?revision={a6u['revision']}&move_to={g.ids['a9']}")
    assert r.status_code == 200, r.text
    assert g.card_now(NOAM)["lives_from"] == "2027-06-15"


# ================================================================ TENANTS-PAY-NO-DATE-START-2730 (review F6, L1)

def test_a_card_without_a_date_starts_at_the_month_it_was_created(g):
    """Owner question 3 (recommendation a): Noam's card (no date) is created in A-5 in April, after Dana left. The tab, "I paid", the
    copy and the file all start at April; Dana's March is not his."""
    a5 = unit_rows(g, "a5", (("2027-03", "unpaid"), ("2027-04", "unpaid"), ("2027-05", "paid")))
    remove(g, DANA)
    g.card("a5", NOAM, PHONE_D)
    set_card(g, NOAM, created_at="2027-04-20T09:00:00Z")
    p = resident(g, PHONE_D, 43)
    assert tab(g, p) == [("5", "2027-04"), ("5", "2027-05")]
    r = report(g, p, a5["2027-03"])
    assert (r.status_code, r.content) == uniform_404(g)
    assert report(g, p, a5["2027-04"]).status_code == 200
    assert copy_periods(g, NOAM) == ["2027-04", "2027-05"]
    assert file_periods(g, NOAM) == ["2027-04", "2027-05"]


def test_the_month_a_card_was_created_is_the_sites_month(g):
    """Created at 22:30 UTC on 31 March = 01:30 on 1 April in the site's zone: the start is April (never the UTC month)."""
    unit_rows(g, "a5", (("2027-03", "unpaid"), ("2027-04", "unpaid")))
    remove(g, DANA)
    g.card("a5", NOAM, PHONE_D)
    set_card(g, NOAM, created_at="2027-03-31T22:30:00Z")
    p = resident(g, PHONE_D, 43)
    assert tab(g, p) == [("5", "2027-04")]
    assert copy_periods(g, NOAM) == ["2027-04"]
    assert file_periods(g, NOAM) == ["2027-04"]


def test_the_management_may_set_an_earlier_date_by_hand(g):
    a5 = unit_rows(g, "a5", (("2027-03", "unpaid"), ("2027-04", "unpaid")))
    remove(g, DANA)
    g.card("a5", NOAM, PHONE_D)
    set_card(g, NOAM, created_at="2027-04-20T09:00:00Z")
    noam = g.card_now(NOAM)
    r = g.c.patch(f"{API}/tenants/cards/{noam['id']}", json={"revision": noam["revision"], "lives_from": "2027-03-01"})
    assert r.status_code == 200, r.text
    p = resident(g, PHONE_D, 43)
    assert tab(g, p) == [("5", "2027-03"), ("5", "2027-04")]
    assert report(g, p, a5["2027-03"]).status_code == 200
    assert copy_periods(g, NOAM) == ["2027-03", "2027-04"]
    assert file_periods(g, NOAM) == ["2027-03", "2027-04"]


def test_an_extra_unit_without_a_date_starts_at_the_month_it_was_added(g):
    link(g, DANA, "a6")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_card_units SET created_at = '2027-05-03T08:00:00Z' WHERE card_id = ?", (g.cards[DANA]["id"],))
    a6 = unit_rows(g, "a6", (("2027-04", "unpaid"), ("2027-05", "unpaid")))
    p = resident(g, PHONE_A, 41)
    assert tab(g, p) == [("6", "2027-05")]
    r = report(g, p, a6["2027-04"])
    assert (r.status_code, r.content) == uniform_404(g)
    assert copy_periods(g, DANA) == ["2027-05"]
    assert file_periods(g, DANA) == ["2027-05"]


def test_a_reminder_never_names_a_card_whose_start_is_after_the_row(g):
    """The audience a delivery channel would use (payments.due_reminders): Dana's March row is not Noam's to be reminded of."""
    from smplwise.services.tenants import payments

    unit_rows(g, "a5", (("2027-03", "unpaid"), ("2027-04", "unpaid")))
    remove(g, DANA)
    noam = g.card("a5", NOAM, PHONE_D)
    set_card(g, NOAM, created_at="2027-04-20T09:00:00Z")
    with g.db.connection(mode="read") as conn:
        march = [d for d in payments.due_reminders(conn, "2027-03-17") if d["period"] == "2027-03"]
        april = [d for d in payments.due_reminders(conn, "2027-04-17") if d["period"] == "2027-04"]
    assert march and noam["id"] not in march[0]["card_ids"]
    assert april and noam["id"] in april[0]["card_ids"]
