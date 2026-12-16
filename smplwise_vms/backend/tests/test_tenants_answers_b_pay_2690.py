"""TENANTS-ANSWERS-B-2690 Q14 (owner answer b, 16.12): a resident who marks "I paid" may add a short note - plain text, at most
NOTE_MAX characters, cleaned and refused when it looks like a card or an account number. The note is shown to the treasurer and the
management (a holder of `tenants.payments.manage`) only, never to another resident and never to a committee member who only sees the
payment states. The audit row is unchanged: it never carries the note. Fakes only."""
from __future__ import annotations

import json

from tenants_gate_world import API
from test_tenants_payments_2690 import PHONE_D, audits, create, detail, g, my_charges, report, resident, row_of  # noqa: F401

from smplwise.services.tenants import gate_payments


def reporter_of(g, charge_id: str, unit: str = "a5", user: str | None = None) -> dict:
    found = row_of(detail(g, charge_id, user=user), g.ids[unit]).get("reporters") or []
    assert len(found) == 1, found
    return found[0]


def test_the_note_is_stored_and_shown_to_the_treasurer_and_the_management_only(g):
    co = g.card("a5", "רון שושן", PHONE_D)
    dana = resident(g)
    ron = resident(g, PHONE_D, peer=43)
    c = create(g)["charge"]
    row_id = my_charges(g, ron)["charges"][0]["id"]
    r = report(g, ron, row_id, means="transfer", note="  שילמתי בהעברה ביום ראשון‮ ")
    assert r.status_code == 200, r.text
    assert "note" not in r.json()["charge"], "the resident's answer does not echo the note"
    stored = g.rows("SELECT note FROM tenant_payment_reports")
    assert [x["note"] for x in stored] == ["שילמתי בהעברה ביום ראשון"], "cleaned: trimmed, no direction marks"
    assert reporter_of(g, c["id"])["note"] == "שילמתי בהעברה ביום ראשון"  # joni: the system administrator
    g.bind("tami", "tenants_treasurer", "building", g.ids["building"])
    assert reporter_of(g, c["id"], user="tami")["note"] == "שילמתי בהעברה ביום ראשון"
    hk = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    g.c.put(f"{API}/tenants/settings", json={"revision": g.c.get(f"{API}/tenants/settings").json()["revision"],
                                              "values": {"committee.payments": "committee"}})
    seen = g.c.get(f"{API}/tenants/charges/{c['id']}", headers=hk)
    assert seen.status_code == 200 and "שילמתי" not in seen.content.decode("utf-8"), "a committee member sees the states, never the note"
    other = g.get(dana, "/api/charges")
    assert other.status_code == 200 and "שילמתי" not in other.content.decode("utf-8"), "never another resident"
    assert "שילמתי" not in g.get(ron, "/api/charges").content.decode("utf-8")
    assert co["id"]


def test_the_note_is_capped_and_refused_when_it_looks_like_a_card_number(g):
    p = resident(g)
    create(g)
    row_id = my_charges(g, p)["charges"][0]["id"]
    too_long = report(g, p, row_id, note="א" * (gate_payments.NOTE_MAX + 1))
    assert too_long.status_code == 422 and too_long.json().get("fields") == ["note"], too_long.text
    card_like = report(g, p, row_id, note="4580 4580 4580 4580")
    assert card_like.status_code == 422 and card_like.json().get("fields") == ["note"], card_like.text
    assert report(g, p, row_id, note=12).status_code == 422
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_payment_reports")[0]["n"] == 0, "a refused note writes nothing"
    ok = report(g, p, row_id, note="א" * gate_payments.NOTE_MAX)
    assert ok.status_code == 200, ok.text


def test_the_audit_and_activity_rows_never_carry_the_note(g):
    p = resident(g)
    create(g)
    row_id = my_charges(g, p)["charges"][0]["id"]
    assert report(g, p, row_id, note="מזומן לגזבר").status_code == 200
    logged = audits(g, "tenants.payments.report")
    assert len(logged) == 1 and "מזומן" not in logged[0]["details_json"] and "note" not in json.loads(logged[0]["details_json"])
    act = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'payment.reported'")
    assert len(act) == 1 and "מזומן" not in act[0]["detail_json"]


def test_a_report_without_a_note_stays_as_before(g):
    p = resident(g)
    c = create(g)["charge"]
    row_id = my_charges(g, p)["charges"][0]["id"]
    assert report(g, p, row_id).status_code == 200
    assert reporter_of(g, c["id"])["note"] == ""
