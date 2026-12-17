"""TENANTS-ANSWERS-B-2690 Q29 and Q45 (owner answers b, 16.12).

* Q29: a service ticket opened from a resident's inquiry carries the resident's identity - the name and the apartment (and the
  building) - read live from the card through the inquiry, never copied into the ticket's text. The number follows the phone
  permission of the person who views the ticket: the masked number for one who may see the building's numbers, nothing otherwise.
  With the Tenant Relations module off the ticket carries no resident; with the tickets module off nothing changes (no ticket action).
* Q45: the canned replies are edited, not only added and deleted; an edit keeps the optimistic revision (a stale one is 409).
Fakes only."""
from __future__ import annotations

import json

from test_tenants_inquiries_2690 import API, CANNED, IN, ask, detail, g, h, resident, rows, tickets_on  # noqa: F401


def open_ticket(g, inquiry_id: str, user: str | None = None) -> dict:
    rev = detail(g, inquiry_id)["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inquiry_id}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "נזילה",
                                                     "description": "מים בחדר המדרגות"}, headers=h(g, user))
    assert r.status_code == 200, r.text
    return r.json()


def ticket(g, user: str | None = None, expect: int = 200) -> dict:
    tid = rows(g, "SELECT id FROM tickets")[0]["id"]
    r = g.c.get(f"{API}/tickets/{tid}", headers=h(g, user))
    assert r.status_code == expect, r.text
    return r.json()


def test_a_ticket_from_an_inquiry_names_the_resident_and_the_apartment(g):
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="management")["inquiry"]
    open_ticket(g, inq["id"])
    t = ticket(g)  # joni: the system administrator - may see the building's numbers
    who = t["resident"]
    assert (who["name"], who["unit"], who["inquiry_id"]) == ("דנה לוי", "5", inq["id"]) and who["building"]
    assert who["phone_masked"] and who["phone_masked"].endswith("01") and "0101" not in who["phone_masked"]
    stored = rows(g, "SELECT description FROM tickets")[0]["description"]
    assert stored == "מים בחדר המדרגות", "the identity is not copied into the ticket's text"


def test_the_number_follows_the_viewers_phone_permission(g):
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="management")["inquiry"]
    open_ticket(g, inq["id"])
    g.bind("vera", "tickets_all_departments")  # vera now reads every department's tickets; she holds no Tenant Relations permission
    seen = ticket(g, "vera")
    assert seen["resident"]["name"] and seen["resident"]["unit"] == "5"
    assert seen["resident"]["phone_masked"] is None
    text = json.dumps(seen, ensure_ascii=False)
    for digits in ("0500000101", "050-000-0101", "+972"):
        assert digits not in text


def test_with_the_tenants_module_off_the_ticket_carries_no_resident(g):
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="management")["inquiry"]
    open_ticket(g, inq["id"])
    with g.db.connection() as conn:
        conn.execute("UPDATE settings SET value = 'false' WHERE key = 'tenants.enabled'")
    assert ticket(g)["resident"] is None


def test_with_the_tickets_module_off_nothing_changes(g):
    p = resident(g)
    inq = ask(g, p, to="management")["inquiry"]
    d = detail(g, inq["id"])
    assert d["actions"]["ticket"] is False
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": d["inquiry"]["revision"], "department_id": "dept-maintenance", "title": "x"})
    assert r.status_code == 404
    assert rows(g, "SELECT COUNT(*) AS n FROM tickets")[0]["n"] == 0


def test_a_ticket_not_opened_from_an_inquiry_has_no_resident(g):
    tickets_on(g)
    r = g.c.post(f"{API}/tickets", json={"department_id": "dept-maintenance", "title": "בדיקה",
                                             "client_request_id": "c0ffee00-0000-4000-8000-000000000001"})
    assert r.status_code in (200, 201), r.text
    assert ticket(g)["resident"] is None


def test_canned_replies_are_edited_with_their_revision(g):
    made = g.c.post(CANNED, json={"title": "קיבלנו", "body": "פנייתך התקבלה.", "lang": "he"}, headers=h(g, "olga")).json()["reply"]
    r = g.c.patch(f"{CANNED}/{made['id']}", json={"revision": made["revision"], "title": "התקבל", "body": "פנייתך התקבלה ותטופל."},
                  headers=h(g, "olga"))
    assert r.status_code == 200, r.text
    edited = r.json()["reply"]
    assert (edited["title"], edited["body"], edited["revision"]) == ("התקבל", "פנייתך התקבלה ותטופל.", made["revision"] + 1)
    stale = g.c.patch(f"{CANNED}/{made['id']}", json={"revision": made["revision"], "title": "ישן"}, headers=h(g, "olga"))
    assert stale.status_code == 409
    assert g.c.patch(f"{CANNED}/{made['id']}", json={"revision": edited["revision"], "title": "x"}, headers=h(g, "kobi")).status_code == 403
