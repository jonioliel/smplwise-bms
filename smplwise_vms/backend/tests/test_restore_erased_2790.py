"""RESTORE-ERASED-2790: a resident who was erased does not come back with any restore. The log says who was erased (services/tenants/privacy.py
`reconcile`), and it holds for a backup that replaces everything and for one that is merged: nothing that was made about the person comes in
again, not on the residents' side and not as a customer. What was issued stays: a bill keeps its paper and its sum. A merge of a backup since
which nobody was erased is what it was. Every name and number is invented."""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import pytest
from tenants_gate_world import set_switch
from test_customer_turnover_2780 import OLD, w  # noqa: F401 - Dana with a bill that was issued
from test_customers_2780 import ask, create, erase, g, unit  # noqa: F401 - the customers' world
from test_tenants_privacy_2690 import DANA, DIGITS_A, ELI, _seed_person_data, iso

from smplwise.db import new_id
from smplwise.services import backup, customer_restore
from smplwise.services.tenants import backup_lists

LOGS = {"audit_log", "schema_migrations", "tenant_activity"}
WORDS = (DANA, DIGITS_A, "050-000-0101", "תקוע בקומה 3", "מעלית תקועה", "photo.jpg")
OF_A_CARD = {"tenant_message_recipients", "tenant_link_sends", "tenant_payment_reports", "tenant_card_units", "tenant_inquiries", "tenant_privacy_requests",
             "customer_contacts"}


def tables(conn) -> dict[str, list[str]]:
    return {t: [c[1] for c in conn.execute(f"PRAGMA table_info({t})")] for (t,) in
            conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").fetchall() if t not in LOGS}


def about(g, *needles: str) -> set[tuple[str, str]]:  # noqa: F811
    """Every row of the database that has one of these words in it."""
    with g.db.connection(mode="read") as conn:
        return {(t, str(tuple(r))) for t in tables(conn) for r in conn.execute(f"SELECT * FROM {t}").fetchall() if any(n in str(tuple(r)) for n in needles)}


def of_card(g, card: str) -> dict[str, int]:  # noqa: F811
    """How many rows each table has of this card."""
    with g.db.connection(mode="read") as conn:
        found = {t: conn.execute(f"SELECT COUNT(*) FROM {t} WHERE card_id = ?", (card,)).fetchone()[0] for t, cols in tables(conn).items() if "card_id" in cols}
    return {t: n for t, n in found.items() if n}


def back(g) -> Path:  # noqa: F811
    with g.db.connection() as conn:
        return backup.backups_dir(g.settings) / backup.create(g.settings, conn)["name"]


def restore(g, path: Path, mode: str) -> dict:  # noqa: F811
    with g.db.connection() as conn:
        out = backup.restore(g.settings, conn, path, mode=mode)
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    return out


@pytest.fixture()
def archived(g):  # noqa: F811
    """Dana and Eli as residents with inquiries, messages, link sends and payments, each of them also a private customer without bills; then a
    backup."""
    g.seeded, dana = _seed_person_data(g), g.cards[DANA]
    now = iso(dt.datetime.now(dt.UTC))
    g.photo = Path(g.settings.data_dir) / "tenants" / "inquiries" / "ph1" / "photo.jpg"
    g.photo.parent.mkdir(parents=True)
    g.photo.write_bytes(b"\xff\xd8 jpeg")
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_inquiry_files(id, inquiry_id, path, sha256, bytes, width, height, created_at) VALUES (?, ?, 'tenants/inquiries/ph1/photo.jpg', ?, 8, 10, 10, ?)",
                     (new_id(), g.seeded[DANA]["inquiry"], "0" * 64, now))
        ticket = new_id()  # an inquiry that became a ticket stays with the building, without its words
        conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, ticket_id, ticket_number, created_at, updated_at, last_resident_at) "
                     "VALUES (?, ?, ?, ?, 'management', 'מעלית תקועה', 'tk-1', 7, ?, ?, ?)", (ticket, dana["id"], dana["unit_id"], g.ids["building"], now, now, now))
        conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, body, created_at) VALUES (?, ?, 'resident', 'תקוע בקומה 3', ?)", (new_id(), ticket, now))
        conn.execute("INSERT INTO tenant_card_units(id, card_id, unit_id, created_at) VALUES (?, ?, ?, ?)", (new_id(), dana["id"], g.ids["a9"], now))
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, created_at) VALUES (?, ?, ?, 'copy', 'done', 'app', ?)",
                     (new_id(), dana["id"], g.ids["building"], now))
    g.homes = {who: create(g, who, phone=phone, holdings=[unit(g, place)], contacts=[g.cards[who]["id"]])["id"]
               for who, phone, place in ((DANA, "050-000-0101", "a5"), (ELI, "050-000-0102", "a9"))}
    g.archive = back(g)
    assert OF_A_CARD <= set(of_card(g, dana["id"])), "the backup has something of her in each of these"
    return g


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_an_erased_resident_does_not_come_back(archived, mode):
    g = archived  # noqa: F811
    card, eli = g.cards[DANA]["id"], g.cards[ELI]["id"]
    others = of_card(g, eli)
    erase(g, card)
    was, had = about(g, *WORDS), of_card(g, card)
    for _ in range(2):
        restore(g, g.archive, mode)
        came = {"rows": {t: n for t, n in of_card(g, card).items() if n != had.get(t, 0)}, "words": sorted({t for t, _ in about(g, *WORDS) - was}), "photo": g.photo.exists(),
                "customers": [r["id"] for r in g.rows("SELECT id FROM customers") if r["id"] != g.homes[ELI]],
                "places": g.rows("SELECT unit_id FROM customer_holdings WHERE customer_id = ?", g.homes[DANA])}
        assert came == {"rows": {}, "words": [], "photo": False, "customers": [], "places": []}
        assert of_card(g, eli) == others, "nobody else lost anything"


def test_the_answer_says_how_many_stayed_out_and_never_who(archived):
    g = archived  # noqa: F811
    erase(g, g.cards[DANA]["id"])
    r = g.c.post(f"/api/v1/backups/{g.archive.name}/restore", json={"mode": "merge", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert r.json()["customers_left_out"] == {"residents": 1, "customers": 1, "holdings": 1}
    assert not any(x in r.text for x in (DANA, DIGITS_A, "050-000-0101", g.cards[DANA]["id"]))
    log = g.rows("SELECT details_json FROM audit_log WHERE action = 'backup.restore'")[0]["details_json"]
    assert json.loads(log)["customers_left_out"]["residents"] == 1 and DANA not in log


def test_a_customer_of_two_stays_with_the_other_one(archived):
    """The customer was named after the one who was erased, and somebody else is still in it: today's name stays."""
    g = archived  # noqa: F811
    second = g.card("a5", "אורי לוי", "050-000-0177")["id"]
    assert g.c.post(f"/api/v1/customers/{g.homes[DANA]}/contacts", json={"card_id": second}).status_code == 200
    path = back(g)
    erase(g, g.cards[DANA]["id"])
    for mode in ("merge", "replace"):
        restore(g, path, mode)
        assert g.rows("SELECT name, phone FROM customers WHERE id = ?", g.homes[DANA]) == [{"name": "אורי לוי", "phone": ""}], mode
        assert g.rows("SELECT card_id FROM customer_contacts WHERE customer_id = ?", g.homes[DANA]) == [{"card_id": second}], mode


def test_a_customer_of_today_stays_as_he_is(archived):
    """The place got another customer since the backup, in the same card: the merge changes nothing about him."""
    g = archived  # noqa: F811
    made = ask(g, "GET", f"/{g.homes[DANA]}")
    ask(g, "PATCH", f"/{made['id']}", {"revision": made["revision"], "name": "אורי לוי", "phone": "050-000-0177"})
    ask(g, "DELETE", f"/{made['id']}/contacts/{g.cards[DANA]['id']}")
    erase(g, g.cards[DANA]["id"])
    was = g.rows("SELECT * FROM customers WHERE id = ?", made["id"])
    assert restore(g, g.archive, "merge")["customers_left_out"].get("customers", 0) == 0
    assert was and g.rows("SELECT * FROM customers WHERE id = ?", made["id"]) == was
    assert g.rows("SELECT * FROM customer_contacts WHERE customer_id = ?", made["id"]) == []


# ================================================================ nobody was erased

class Undone(Exception):
    pass


def test_a_merge_since_which_nobody_was_erased_is_what_it_was(archived, monkeypatch):
    """The same merge with the two steps of this rule and without them: every row and every number of the answer. Eli left since, and rows of
    both of them are gone, so there is what to add."""
    g = archived  # noqa: F811
    e = g.card_now(ELI)
    assert g.c.delete(f"/api/v1/tenants/cards/{e['id']}?revision={e['revision']}").status_code == 200
    with g.db.connection() as conn:
        for t in ("tenant_payment_reports", "tenant_link_sends", "tenant_message_recipients", "tenant_inquiry_messages", "tenant_inquiry_files", "tenant_card_units"):
            assert conn.execute(f"DELETE FROM {t}").rowcount, t
        conn.execute("DELETE FROM customers WHERE id = ?", (g.homes[ELI],))
    start = iso(dt.datetime.now(dt.UTC))

    def merged() -> tuple[dict, dict]:
        try:
            with g.db.connection() as conn:
                out = backup.restore(g.settings, conn, g.archive, mode="merge")
                now = {t: sorted(re.sub(r"\d{4}-\d\d-\d\dT[\d:.]+Z", lambda m: "now" if m[0][:19] >= start[:19] else m[0], str(tuple(r))) for r in conn.execute(f"SELECT * FROM {t}"))
                       for t in tables(conn)}
                # every restore writes an id of its own
                now["settings"] = [re.sub(r"(?<=^\('backup\.restore\.done', '\[\")[0-9a-f]{16}", "this restore", r) for r in now["settings"]]
                raise Undone
        except Undone:
            return out, now

    had = of_card(g, e["id"])
    out, now = merged()
    assert of_card(g, e["id"]) == had, "what came in was taken back"
    monkeypatch.setattr(backup_lists, "leave_out_erased", lambda conn, data: 0)
    monkeypatch.setattr(customer_restore, "forget_again", lambda conn, data: {})
    assert (out, now) == merged()
    assert out["customers_left_out"] == {} and len(now["tenant_payment_reports"]) == 2 and len(now["customers"]) == 2


# ================================================================ the bills

def test_what_was_issued_stays_when_its_customer_is_erased(w):  # noqa: F811
    """The paper, the sum and the details of the customer of a bill are kept by law: after the erasure, a merge and a replace."""
    from smplwise.services.bill_pdf_html import build_html
    from smplwise.services.bill_pdf_model import BillSnapshot

    g = w.g  # noqa: F811

    def paper() -> tuple:
        with g.db.connection(mode="read") as conn:
            bills = [dict(r) for r in conn.execute("SELECT * FROM energy_bills ORDER BY id").fetchall()]
            who = [tuple(r) for r in conn.execute("SELECT id, customer_number, name, phone, tax_id FROM energy_customers ORDER BY id").fetchall()]
        seen = w.ask("GET", f"/api/v1/energy/bills/{w.august['id']}")
        return bills, who, seen["total"], seen["snapshot"], build_html(BillSnapshot.from_billing_snapshot(seen["snapshot"]), False)

    was, path = paper(), back(g)
    assert was[0][0]["state"] == "issued" and OLD in was[4] and was[2] == w.august["total"]
    erase(g, g.cards[OLD]["id"])
    assert paper() == was
    for mode in ("merge", "merge", "replace", "merge"):
        out = restore(g, path, mode)["customers_left_out"]
        assert out == ({"residents": 1} if mode == "merge" else {}), mode
        set_switch(g.db, "customers.enabled", True)
        assert paper() == was, mode
        assert g.rows("SELECT id, energy_customer_id FROM customers") == [{"id": w.old["id"], "energy_customer_id": w.old["billing"]["id"]}]
        assert g.rows("SELECT * FROM customer_contacts") == [], mode
