"""PAYMENT-ASK-ONCE-2820 (docs/changes/PAYMENT-ASK-ONCE-2820.md): a demand for payment whose answer was lost is opened once, however often it is sent.

By hand: a demand of 250.00 in a building of N units opens N rows. Sent twice without a way to know it again it opened 2N rows, and every resident was
asked for 500.00."""
from __future__ import annotations

import sqlite3
import threading
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from tenants_gate_world import API, crid
from test_tenants_payments_2690 import acts, audits, charge_body, detail, g, mark, set_today  # noqa: F401 - `g` is the fixture

from smplwise import db as db_module
from smplwise.main import create_app
from smplwise.services.tenants import gate_payments as gp

URL = f"{API}/tenants/charges"


def ask(g, one: str, expect: int, c: TestClient | None = None, **over) -> dict:  # noqa: F811
    r = (c or g.c).post(URL, json=charge_body(g, client_request_id=one, **over))
    assert r.status_code == expect, r.text
    return r.json()


def rows(g) -> tuple[int, int]:  # noqa: F811
    return tuple(g.rows(f"SELECT COUNT(*) AS n FROM {t}")[0]["n"] for t in ("tenant_charges", "tenant_charge_units"))


def preview(g, **over) -> list[dict]:  # noqa: F811
    r = g.c.post(f"{URL}/preview", json=charge_body(g, **over))
    assert r.status_code == 200, r.text
    return r.json()["same"]


# ---------------------------------------------------------------- the answer was lost

def test_the_answer_was_lost_and_it_was_sent_again(g):  # noqa: F811
    one = crid()
    first = ask(g, one, 201)["charge"]
    once = rows(g)
    again = ask(g, one, 200)["charge"]
    assert again == first
    assert rows(g) == once and once[1] == first["counts"]["total"]
    assert (len(acts(g, "charge.created")), len(audits(g, "tenants.payments.create"))) == (1, 1)


def test_what_was_paid_meanwhile_is_in_the_second_answer(g):  # noqa: F811
    one = crid()
    first = ask(g, one, 201)["charge"]
    unit = detail(g, first["id"])["rows"][0]["unit_id"]
    mark(g, first["id"], unit, "paid", means="cash", reference="7")
    assert ask(g, one, 200)["charge"]["counts"]["paid"] == 1


def test_it_is_known_again_after_the_system_was_started_again(g):  # noqa: F811
    one = crid()
    first = ask(g, one, 201)["charge"]["id"]
    with_new_memory = TestClient(create_app(g.settings))
    assert ask(g, one, 200, with_new_memory)["charge"]["id"] == first
    assert rows(g)[0] == 1


def test_it_is_known_again_when_its_date_could_not_be_asked_for_any_more(g, monkeypatch):  # noqa: F811
    one = crid()
    first = ask(g, one, 201)["charge"]["id"]
    set_today(monkeypatch, "2028-06-01")
    assert ask(g, one, 200)["charge"]["id"] == first


@pytest.mark.parametrize("where", ["rows", "log"])
def test_the_system_stopped_in_the_middle_nothing_is_left_and_the_next_try_opens_it(g, monkeypatch, where):  # noqa: F811
    from smplwise.routers import tenants_payments as router

    def stop(*_a, **_k):
        raise RuntimeError("stopped")

    one, client = crid(), TestClient(g.c.app, raise_server_exceptions=False)
    with monkeypatch.context() as m:
        m.setattr(*((gp, "open_period", stop) if where == "rows" else (router, "audit", stop)))
        assert client.post(URL, json=charge_body(g, client_request_id=one)).status_code == 500
    assert rows(g) == (0, 0)
    ask(g, one, 201)
    assert rows(g)[0] == 1


def test_two_presses_at_the_same_moment(g):  # noqa: F811
    one, got = crid(), []
    presses = [threading.Thread(target=lambda: got.append(g.c.post(URL, json=charge_body(g, client_request_id=one)))) for _ in range(2)]
    for p in presses:
        p.start()
    for p in presses:
        p.join()
    assert sorted(r.status_code for r in got) == [200, 201]
    assert len({r.json()["charge"]["id"] for r in got}) == 1 and rows(g)[0] == 1


# ---------------------------------------------------------------- the same id with something else in it

@pytest.mark.parametrize("other", [{"amount_minor": 26000}, {"title": "ועד בית אפריל"}, {"due_date": "2027-03-11"}, {"audience": {"kinds": ["storage"]}},
                                   {"payee": "אחר"}, {"recurrence": "monthly"}])
def test_the_same_id_with_something_else_in_it_is_refused(g, other):  # noqa: F811
    one = crid()
    ask(g, one, 201)
    once = rows(g)
    no = ask(g, one, 409, **other)
    assert (no["code"], rows(g)) == ("tenants_charge_already_opened", once)


def test_the_id_of_another_building_tells_nothing_about_it(g):  # noqa: F811
    one = crid()
    first = ask(g, one, 201)["charge"]
    no = ask(g, one, 409, building_id=g.ids["building_b"])
    assert no["code"] == "tenants_charge_already_opened"
    assert first["id"] not in str(no) and first["title"] not in str(no)


@pytest.mark.parametrize("bad", ["", "short", "x" * 81, "רווח ועברית 12", "a b c d e f"])
def test_what_is_no_id_is_refused(g, bad):  # noqa: F811
    ask(g, bad, 422)
    assert rows(g) == (0, 0)


def test_without_an_id_it_is_as_it_was(g):  # noqa: F811
    for _ in range(2):
        assert g.c.post(URL, json=charge_body(g)).status_code == 201
    assert rows(g)[0] == 2


# ---------------------------------------------------------------- the same demand, opened on purpose or not

def test_before_the_same_demand_is_opened_again_it_is_said_and_not_stopped(g):  # noqa: F811
    first = ask(g, crid(), 201)["charge"]
    assert preview(g) == [{"id": first["id"], "title": first["title"], "state": "open", "recurrence": "once", "created_at": first["created_at"]}]
    assert preview(g, title="  ועד בית מרץ ") != []
    ask(g, crid(), 201)
    assert len(preview(g)) == 2


@pytest.mark.parametrize("other", [{"amount_minor": 26000}, {"title": "ועד בית אפריל"}, {"due_date": "2027-03-11"}, {"currency": "USD"},
                                   {"amount_minor": None, "split": "kind", "kind_amounts": {"apartment": 25000}}])
def test_another_title_sum_or_day_is_another_demand(g, other):  # noqa: F811
    ask(g, crid(), 201)
    assert preview(g, **other) == []


def test_another_building_is_another_demand(g):  # noqa: F811
    ask(g, crid(), 201)
    assert preview(g, building_id=g.ids["building_b"]) == []


def test_a_demand_by_kind_is_the_same_only_with_the_same_prices(g):  # noqa: F811
    by_kind = {"amount_minor": None, "split": "kind", "kind_amounts": {"apartment": 25000, "storage": 4000}}
    ask(g, crid(), 201, **by_kind)
    assert len(preview(g, **by_kind)) == 1
    assert preview(g, **{**by_kind, "kind_amounts": {"apartment": 25000, "storage": 5000}}) == []


def test_the_demand_whose_answer_was_lost_is_not_said_to_whoever_sends_it_again(g):  # noqa: F811
    one = crid()
    ask(g, one, 201)
    assert preview(g, client_request_id=one) == []


def test_two_people_who_saw_no_such_demand_do_not_both_open_it(g):  # noqa: F811
    """Both previews were empty. 250.00 once for every apartment: whoever saves second is told, and opens another one only after seeing the first."""
    assert preview(g) == [] and preview(g) == []
    first = ask(g, crid(), 201, same_seen=[])["charge"]
    once, mine = rows(g), crid()
    no = ask(g, mine, 409, same_seen=[])
    assert (no["code"], rows(g)) == ("tenants_charge_same_now", once)
    seen = [x["id"] for x in preview(g, client_request_id=mine)]
    assert seen == [first["id"]]
    ask(g, mine, 201, same_seen=seen)
    assert rows(g)[0] == 2
    assert ask(g, mine, 200, same_seen=[])["charge"]["id"] != first["id"], "the answer was lost: what was seen is no part of what was asked for"


def test_a_demand_for_other_units_asks_nobody_twice(g):  # noqa: F811
    """The same title, sum and day: one for the apartments, one for the storeroom."""
    ask(g, crid(), 201, audience={"kinds": ["apartment"]})
    assert preview(g, audience={"kinds": ["storage"]}) == []
    assert len(preview(g, audience={"units": [g.ids["a5"], g.ids["s1"]]})) == 1


def test_a_monthly_demand_that_is_open_is_said_whatever_its_first_day_was(g):  # noqa: F811
    first = ask(g, crid(), 201, recurrence="monthly")["charge"]
    assert [(x["id"], x["recurrence"]) for x in preview(g, due_date="2027-03-20")] == [(first["id"], "monthly")]
    assert g.c.post(f"{URL}/{first['id']}/close", json={"revision": first["revision"]}).status_code == 200
    assert preview(g, due_date="2027-03-20") == []


def test_a_closed_demand_is_said_as_closed(g):  # noqa: F811
    first = ask(g, crid(), 201)["charge"]
    assert g.c.post(f"{URL}/{first['id']}/close", json={"revision": first["revision"]}).status_code == 200
    assert [x["state"] for x in preview(g)] == ["closed"]


def test_a_site_that_has_two_alike_already_is_upgraded_and_both_stay():
    """The rows from before have no id, so the unique index has nothing to say about them."""
    [file] = (Path(db_module.__file__).parent / "migrations").glob("*_tenant_charge_request.sql")
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE tenant_charges(id TEXT PRIMARY KEY, title TEXT, amount_minor INTEGER, due_date TEXT)")
    conn.executemany("INSERT INTO tenant_charges VALUES (?, 'ועד בית מרץ', 25000, '2027-03-10')", [("a",), ("b",)])
    conn.executescript(file.read_text(encoding="utf-8"))
    assert conn.execute("SELECT id, client_request_id, request_hash FROM tenant_charges ORDER BY id").fetchall() == [("a", None, None), ("b", None, None)]
    conn.execute("UPDATE tenant_charges SET client_request_id = 'one-id-00' WHERE id = 'a'")
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE tenant_charges SET client_request_id = 'one-id-00' WHERE id = 'b'")
