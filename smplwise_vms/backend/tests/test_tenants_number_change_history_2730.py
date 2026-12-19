"""TENANTS-NUMBER-CHANGE-HISTORY-2730 (docs/changes/TENANTS-NUMBER-CHANGE-HISTORY-2730.md): after the management writes another number
on a card, whoever pairs the new number must not see the previous holder's inquiries (to the committee or to the management) or
receive the full copy - until the watch week of the change ends, or another manager confirms it is the same person.

TENANTS-PRIVACY-PHONE-SWAP-2730 built the watch week and hid the earlier inquiries in the residents' inquiry routes. What was left:

* the copy - a copy asked from the new number inside the week waits until the week ends, then held EVERYTHING of the card: the
  previous holder's inquiries with their conversation, the messages they received and read, their consent history, their payment
  reports, the activity rows about them, the app-link sends to their number and their earlier privacy requests. Now a copy asked
  inside the week holds what was recorded since the change (the copy says from when), in the app and in the management's hand-over,
  unless another manager confirmed it is the same person; a copy asked after the week holds everything (like the inquiry list then);
* the inquiry list took the newest 50 BEFORE it hid the earlier ones, so the previous holder's inquiries pushed the new phone's own
  out of the list; and the limits of new inquiries counted the hidden ones (a refusal that told the new phone the card has earlier
  inquiries, and stopped it from writing).

Time: the change happens at the database's clock (now); the previous holder's history is moved an hour back by writing its rows'
times, never slept - except the activity log, which is append-only (its rows stay at the time they were written, before the change,
and the copy keeps only the rows after the change's second); the managers' wait reads `privacy._now` (set by the test). Every name
and number is invented (050-000-0xxx)."""
from __future__ import annotations

import datetime as dt
import json

from tenants_gate_world import API, PHONE_A, crid
from test_tenants_inquiries_2690 import jpeg_with_exif, upload
from test_tenants_privacy_on_behalf_2710 import DANA, _fulfil, _manager, _signed_in
import test_tenants_privacy_on_behalf_2710 as behalf
from test_tenants_privacy_phone_swap_2730 import MINE, _ask, _back, _card_row, _later, _row, _swap

from smplwise.db import new_id

g = behalf.g  # the gate world with the privacy routes (a fixture)

UTC = dt.timezone.utc


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _past(g) -> dict:
    """Dana's history from before any change of her number, all of it an hour old: from her phone, an inquiry to the committee and
    one to the management (with a photo) and a copy request; in the database, a message she received and read, an app-link send to
    her number and an "I paid" report with her note."""
    p = _signed_in(g, PHONE_A)
    photo = upload(g, p, jpeg_with_exif())
    assert photo.status_code == 201, photo.text
    out = {"p": p}
    for to, subject, extra in (("committee", "complaint to the committee", {}),
                               ("management", "complaint to the management", {"photo_id": photo.json()["photo"]["id"]})):
        r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": to, "subject": subject, "text": f"secret words to the {to}", **extra})
        assert r.status_code == 201, r.text
        out[to] = r.json()["inquiry"]["id"]
    out["photo"] = photo.json()["photo"]["id"]
    _ask(g, p, "copy")
    card = g.cards[DANA]
    then = _iso(dt.datetime.now(UTC) - dt.timedelta(hours=1))
    with g.db.connection() as conn:
        mid = new_id()
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, body, created_at, sent_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                     (mid, g.ids["building"], "your debt reminder", "the previous holder owes", then, then, then))
        conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach, app_seen_at, read_at) "
                     "VALUES (?, ?, ?, ?, ?, 'app', ?, ?)", (new_id(), mid, card["id"], card["unit_id"], g.ids["building"], then, then))
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                     "VALUES (?, 'b1', ?, ?, 'whatsapp', 'sent', 'u-1', ?)", (new_id(), card["id"], g.ids["building"], then))
        cid, cu = new_id(), new_id()
        conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, created_at, updated_at) "
                     "VALUES (?, ?, 'house committee', 25000, '2027-01-10', 'once', ?, ?)", (cid, g.ids["building"], then, then))
        conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, state, reported_at, created_at, updated_at) "
                     "VALUES (?, ?, ?, '2027-01', '2027-01-10', 'reported', ?, ?, ?)", (cu, cid, card["unit_id"], then, then, then))
        conn.execute("INSERT INTO tenant_payment_reports(id, charge_unit_id, card_id, means, reported_at, note) VALUES (?, ?, ?, 'transfer', ?, ?)",
                     (new_id(), cu, card["id"], then, "paid by the previous holder"))
        conn.execute("UPDATE tenant_cards SET marketing_consent = 'yes', marketing_consent_at = ?, link_sent_at = ?, link_sent_count = 1 "
                     "WHERE id = ?", (then, then, card["id"]))
        # everything she did and everything about her happened an hour ago
        conn.execute("UPDATE tenant_inquiries SET created_at = ?, updated_at = ?, last_resident_at = ? WHERE card_id = ?", (then, then, then, card["id"]))
        conn.execute("UPDATE tenant_inquiry_messages SET created_at = ? WHERE inquiry_id IN (SELECT id FROM tenant_inquiries WHERE card_id = ?)",
                     (then, card["id"]))
        conn.execute("UPDATE tenant_inquiry_files SET created_at = ? WHERE inquiry_id IN (SELECT id FROM tenant_inquiries WHERE card_id = ?)",
                     (then, card["id"]))
        conn.execute("UPDATE tenant_privacy_requests SET created_at = ? WHERE card_id = ?", (then, card["id"]))
        # (the activity rows about her stay where they are: the log is append-only - they were written before the change)
        # her answer to the WhatsApp question in the app, an hour ago (the consent history of the copy)
        conn.execute("INSERT INTO tenant_activity(at, action, actor_kind, actor_ref, card_id, unit_id, building_id, detail_json, class) "
                     "SELECT ?, 'consent.changed', 'resident', 'dev-dana', id, unit_id, ?, ?, 'normal' FROM tenant_cards WHERE id = ?",
                     (then, g.ids["building"], json.dumps({"from": "unknown", "to": "yes", "via": "app"}), card["id"]))
    out["then"] = then
    return out


def _ready_copy_from_the_new_phone(g, monkeypatch) -> tuple[dict, dict]:
    """Noa writes her own number on Dana's card; Noa's phone pairs, writes its own inquiry and asks for a copy inside the week; Ron
    makes it ready once the week is over. Returns (Noa's phone, the request as Ron lists it)."""
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    own = g.post(mine, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "my own question", "text": "mine"})
    assert own.status_code == 201, own.text
    _ask(g, mine, "copy")
    _later(monkeypatch, 8)
    r = _fulfil(g, _row(g, "copy", ron), ron)
    assert r.status_code == 200 and r.json()["request"]["state"] == "ready", r.text
    return mine, _row(g, "copy", ron)


def _sections(copy: dict) -> dict:
    return copy["sections"]


def _text(obj) -> str:
    return json.dumps(obj, ensure_ascii=False)


PREVIOUS = ("complaint to the committee", "complaint to the management", "secret words", "your debt reminder", "the previous holder owes",
            "paid by the previous holder")


def _holds_nothing_of_before(copy: dict, then: str, stamp: str) -> None:
    s = _sections(copy)
    text = _text(copy)
    for words in PREVIOUS:
        assert words not in text, words
    assert [q["subject"] for q in s["inquiries"]] == ["my own question"], s["inquiries"]
    assert s["messages"] == [] and s["link_sends"] == [] and s["payment_reports"] == [], s
    assert all(r["at"] > stamp for r in s["activity"]), s["activity"]  # her rows were written before the change
    assert all(r["at"] > then for r in s["consent_history"]), s["consent_history"]
    assert not [r for r in s["consent_history"] if r.get("via") == "number_changed"], "the reset by the change shows the previous answer"
    assert [r["state"] for r in s["privacy_requests"]] == ["ready"], s["privacy_requests"]
    card = s["cards"][0]
    assert card["phone"] and card["marketing_consent"] is None and card["link_sent_count"] is None, card


# ================================================================ the copy

def test_a_copy_asked_from_the_new_number_inside_the_week_holds_only_what_came_after_the_change(g, monkeypatch):
    """The row's test for the copy (the app): the previous holder's inquiries to the committee and to the management, their messages,
    reports, link sends, consent answers, activity and earlier requests are not in it; the new phone's own inquiry and request are; the
    copy says from when it holds the card's data."""
    past = _past(g)
    mine, _req = _ready_copy_from_the_new_phone(g, monkeypatch)
    r = g.get(mine, "/api/privacy/copy")
    assert r.status_code == 200, r.text
    copy = r.json()
    _holds_nothing_of_before(copy, past["then"], _card_row(g)["phone_changed_at"])
    assert copy["limited_from"] == [_card_row(g)["phone_changed_at"]], copy.get("limited_from")


def test_the_managements_hand_over_of_that_copy_is_limited_the_same_way(g, monkeypatch):
    """The management hands over the same request: the same limit (the copy goes to whoever asked from the new number), and the log
    row of the hand-over says that it was limited."""
    past = _past(g)
    _mine, req = _ready_copy_from_the_new_phone(g, monkeypatch)
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert r.status_code == 200, r.text
    copy = r.json()
    _holds_nothing_of_before(copy, past["then"], _card_row(g)["phone_changed_at"])
    assert copy["limited_from"] == [_card_row(g)["phone_changed_at"]]
    rows = g.rows("SELECT detail_json FROM tenant_activity WHERE card_id = ? AND action = 'privacy.export' ORDER BY id", g.cards[DANA]["id"])
    assert json.loads(rows[-1]["detail_json"]).get("limited") is True, rows


def test_the_managements_list_says_the_copy_holds_only_what_came_after_the_change(g, monkeypatch):
    """The manager who prepares it sees that the copy will hold only what was recorded since the change (and from when)."""
    _past(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    stamp = _card_row(g)["phone_changed_at"]
    assert _row(g, "copy", ron)["copy_from"] == stamp
    assert _row(g, "copy", ron)["number_changed_at"] == stamp


def test_another_managers_confirmation_gives_the_whole_copy(g, monkeypatch):
    """Ron confirms inside the week that the new number is the same person: the copy holds everything again (and says nothing is
    left out)."""
    _past(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    detail = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=ron).json()["card"]
    assert g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": detail["revision"]}, headers=ron).status_code == 200
    assert _row(g, "copy", ron)["copy_from"] is None
    _later(monkeypatch, 8)
    assert _fulfil(g, _row(g, "copy", ron), ron).status_code == 200
    copy = g.get(mine, "/api/privacy/copy").json()
    subjects = sorted(q["subject"] for q in _sections(copy)["inquiries"])
    assert subjects == ["complaint to the committee", "complaint to the management"], subjects
    assert copy["limited_from"] == []


def test_a_copy_asked_after_the_week_holds_everything_like_the_inquiry_list(g):
    """After the week the card's history is the card's again (residual risk 8): a copy asked then holds it, and nothing is left out."""
    _past(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    _back(g, DANA, 8)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    row = _row(g, "copy", ron)
    assert row["copy_from"] is None and row["on_hold"] is False
    assert _fulfil(g, row, ron).status_code == 200
    copy = g.get(mine, "/api/privacy/copy").json()
    assert len(_sections(copy)["inquiries"]) == 2 and copy["limited_from"] == []


def test_a_card_whose_number_never_changed_gets_the_whole_copy_as_before(g):
    _past(g)
    ron = _manager(g, "ron")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_privacy_requests SET state = 'withdrawn' WHERE card_id = ?", (g.cards[DANA]["id"],))
    dana = _signed_in(g, PHONE_A)
    _ask(g, dana, "copy")
    assert _row(g, "copy", ron)["copy_from"] is None
    assert _fulfil(g, _row(g, "copy", ron), ron).status_code == 200
    copy = g.get(dana, "/api/privacy/copy").json()
    text = _text(copy)
    assert all(words in text for words in PREVIOUS[:5]) and copy["limited_from"] == []


# ================================================================ the inquiry list and the committee's inquiries

def test_the_new_phone_sees_neither_the_committee_nor_the_management_inquiry_nor_its_photo(g):
    """Both addressees are hidden while the week runs (list, conversation, reply, photo); after another manager's confirmation they
    show again, the photo too."""
    past = _past(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    listed = g.get(mine, "/api/inquiries")
    assert listed.status_code == 200 and listed.json()["inquiries"] == [], listed.text
    for to in ("committee", "management"):
        assert g.get(mine, f"/api/inquiries/{past[to]}").status_code == 404
    assert g.get(mine, f"/api/inquiries/{past['management']}/photos/{past['photo']}").status_code == 404
    detail = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=ron).json()["card"]
    assert g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": detail["revision"]}, headers=ron).status_code == 200
    assert sorted(x["to"] for x in g.get(mine, "/api/inquiries").json()["inquiries"]) == ["committee", "management"]
    assert g.get(mine, f"/api/inquiries/{past['management']}/photos/{past['photo']}").status_code == 200


def _old_inquiries(g, n: int, *, state: str, days_ago: float, updated_later: bool = False) -> None:
    card = g.cards[DANA]
    created = _iso(dt.datetime.now(UTC) - dt.timedelta(days=days_ago))
    updated = _iso(dt.datetime.now(UTC) + dt.timedelta(hours=1)) if updated_later else created
    with g.db.connection() as conn:
        for i in range(n):
            conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, state, created_at, updated_at, "
                         "last_resident_at) VALUES (?, ?, ?, ?, 'committee', ?, ?, ?, ?, ?)",
                         (new_id(), card["id"], card["unit_id"], g.ids["building"], f"old {i}", state, created, updated, created))


def test_the_previous_holders_inquiries_do_not_push_the_new_phones_own_out_of_the_list(g):
    """The list took the newest 50 and hid the earlier ones after: 50 earlier inquiries answered later left the new phone's own
    inquiry out. The hiding is in the reading itself now."""
    _old_inquiries(g, 50, state="answered", days_ago=2, updated_later=True)
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    own = g.post(mine, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "my own question", "text": "mine"})
    assert own.status_code == 201, own.text
    listed = g.get(mine, "/api/inquiries").json()
    assert [x["subject"] for x in listed["inquiries"]] == ["my own question"], listed
    assert listed["unread"] == 0


def test_the_hidden_inquiries_are_not_counted_in_the_new_phones_limits(g):
    """The previous holder's unopened inquiries (and the ones they wrote today) do not stop the new phone from writing, and the refusal
    does not tell it that the card has earlier inquiries. Its own inquiries are counted as before."""
    from smplwise.services.tenants import gate_inquiry_store as st

    _old_inquiries(g, st.NEW_UNOPENED_MAX, state="new", days_ago=2)
    _old_inquiries(g, st.NEW_PER_DAY, state="answered", days_ago=0.1)
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    for i in range(st.NEW_PER_DAY):
        r = g.post(mine, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": f"mine {i}", "text": "mine"})
        assert r.status_code == 201, (i, r.text)
    r = g.post(mine, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "one more", "text": "mine"})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_limit", r.text
