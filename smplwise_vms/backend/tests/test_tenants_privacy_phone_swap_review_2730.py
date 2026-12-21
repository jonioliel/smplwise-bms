"""TENANTS-PRIVACY-PHONE-SWAP-2730 - the fixes of the review of 19.12 (docs/changes/TENANTS-NUMBER-CHANGE-HISTORY-2730.md, section
"Review fixes"; the review's findings 1, 2, 3 and 9, and its missing tests 1-3 and 10).

* Finding 1 - one manager could keep the previous number from being told: remove the number in one edit (no notice, no log row), then
  write a new one in a second edit (no previous number, no notice). Now a removed number is told like a changed one (same consent, same
  limit of one a day), a number change that tells nobody is logged too, a notice that could not be queued is logged (`not_queued`) and
  does not count against the day's limit, and the management's list shows the manager who handles a request inside the week whether the
  previous number was told.
* Finding 2 - the new number's phone saw the card's earlier MESSAGES (titles and bodies) and its earlier PRIVACY REQUESTS (kind, dates,
  a decline's reason) at once: the hiding of the watch week covered the inquiries only. Now the same rule hides them (the feed, its
  paging, "read", the request list) until the week ends or another manager confirms it is the same person.
* Finding 3 - a manager who switched the card's WhatsApp consent off just before the change cancelled the notice. This notice is a
  security notice: a consent the management (not the resident) switched off in the week before the change still counts for it.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
import json

from tenants_gate_world import API, PHONE_A, crid
from test_tenants_privacy_on_behalf_2710 import DANA, _decline, _logged, _manager, _record, _signed_in, _whatsapp_reaches
import test_tenants_privacy_on_behalf_2710 as behalf
from test_tenants_privacy_phone_swap_2730 import MINE, OTHER, _ask, _card_row, _later, _row, _set_phone, _swap

from smplwise.db import new_id

g = behalf.g  # the gate world with the privacy routes (a fixture)

UTC = dt.timezone.utc


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _notices(g) -> list[dict]:
    return [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice") if json.loads(x["detail_json"]).get("kind") == "number"]


def _same_person(g, headers: dict) -> None:
    detail = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=headers).json()["card"]
    r = g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": detail["revision"]}, headers=headers)
    assert r.status_code == 200, r.text


# ================================================================ finding 1: the notice to the previous number

def test_removing_the_number_then_writing_a_new_one_still_tells_the_previous_number(g, monkeypatch):
    """Review missing test 1: Noa removes Dana's number, then writes her own in a second edit. Dana's number is told once (at the
    removal), the watch week opens at the second edit, and a request from the new number waits."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    before = _card_row(g)
    noa = _manager(g)
    assert _set_phone(g, DANA, "", noa).status_code == 200
    assert _card_row(g)["phone_changed_at"] is None, "a removed number opens no watch: nothing can pair to it"
    _swap(g, noa, DANA, MINE)
    sent = g.wa.previous
    assert len(sent) == 1 and sent[0].phone == before["phone"] and sent[0].card_id == before["id"], sent
    assert _notices(g) == [{"kind": "number", "notice": "whatsapp_queued"}, {"kind": "number", "notice": "whatsapp", "outcome": "sent"}]
    assert _card_row(g)["phone_changed_at"], "the second edit opens the week"
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    assert _row(g, "erase", noa)["on_hold"] is True


def test_a_removed_number_that_did_not_agree_to_whatsapp_is_logged_as_told_nobody(g):
    """Finding 1: a number change that tells nobody is in the log too (`notice: none`), a removal included."""
    noa = _manager(g)
    assert _set_phone(g, DANA, "", noa).status_code == 200
    assert g.wa.previous == [] and _notices(g) == [{"kind": "number", "notice": "none"}]


def test_a_notice_that_could_not_be_queued_is_logged_and_does_not_hold_the_next_one(g, monkeypatch):
    """Review finding 9: the queue refused the notice - an outcome row `not_queued`; the next change inside 24 hours is told (the
    refused one does not count against the day's limit)."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    noa = _manager(g)
    real = g.wa.send_previous

    def refused(*_a, **_k):
        raise RuntimeError("queue full")

    monkeypatch.setattr(g.wa, "send_previous", refused)
    _swap(g, noa, DANA, MINE)
    assert _notices(g) == [{"kind": "number", "notice": "whatsapp_queued"}, {"kind": "number", "notice": "whatsapp", "outcome": "not_queued"}]
    monkeypatch.setattr(g.wa, "send_previous", real)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id = ?", (g.cards[DANA]["id"],))
    _swap(g, noa, DANA, OTHER)
    assert len(g.wa.previous) == 1
    assert _notices(g)[-2:] == [{"kind": "number", "notice": "whatsapp_queued"}, {"kind": "number", "notice": "whatsapp", "outcome": "sent"}]


def test_the_manager_who_handles_a_request_of_the_week_sees_whether_the_previous_number_was_told(g, monkeypatch):
    """Finding 1: the management's list says, for a request inside the week, whether the previous number was told (sent), is being
    told (pending) or was not (not_sent) - the removal-then-write path counts the removal's notice."""
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)  # Dana never agreed to WhatsApp: nobody was told
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    assert _row(g, "copy", ron)["number_notice"] == "not_sent"
    # Eli agreed to WhatsApp; his number is removed, then another written: the removal told him
    from test_tenants_privacy_on_behalf_2710 import ELI

    _whatsapp_reaches(g, monkeypatch, ELI)
    assert _set_phone(g, ELI, "", noa).status_code == 200
    _swap(g, noa, ELI, OTHER)
    other = _signed_in(g, OTHER)
    _ask(g, other, "copy")
    assert _row(g, "copy", ron, ELI)["number_notice"] == "sent"
    # a request not inside a week carries none
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_changed_at = NULL WHERE id = ?", (g.cards[ELI]["id"],))
    assert _row(g, "copy", ron, ELI)["number_notice"] is None


def test_a_notice_still_on_its_way_reads_pending(g, monkeypatch):
    monkeypatch.setattr(g.wa, "hold", True)
    _whatsapp_reaches(g, monkeypatch, DANA)
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    assert _row(g, "copy", _manager(g, "ron"))["number_notice"] == "pending"


# ================================================================ finding 3: a consent switched off just before the change

def test_a_consent_the_management_switched_off_just_before_the_change_still_gets_the_notice(g, monkeypatch):
    """Review missing test 3: Noa saves "no WhatsApp" on Dana's card, then writes her own number - Dana's number is told anyway."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    before = _card_row(g)
    noa = _manager(g)
    card = g.card_now(DANA)
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "wa_consent": "no"}, headers=noa)
    assert r.status_code == 200 and _card_row(g)["wa_consent"] == "no", r.text
    _swap(g, noa)
    assert [p.phone for p in g.wa.previous] == [before["phone"]]
    assert {"kind": "number", "notice": "whatsapp_queued"} in _notices(g)


def test_the_residents_own_no_is_kept_and_a_consent_switched_off_long_ago_is_not_revived(g, monkeypatch):
    """The resident's own "no" (the app, the opt-out word) is never overridden; a consent the management switched off more than a week
    before the change is not counted either."""
    from smplwise.services.tenants import activity, wa

    _whatsapp_reaches(g, monkeypatch, DANA)
    noa = _manager(g)
    with g.db.connection() as conn:
        assert wa.withdraw_consent(conn, card_id=g.cards[DANA]["id"], via="inbound", actor=activity.Actor("resident", "dev-dana"))
    _swap(g, noa)
    assert g.wa.previous == [] and _notices(g)[-1] == {"kind": "number", "notice": "none"}
    from test_tenants_privacy_on_behalf_2710 import ELI

    _whatsapp_reaches(g, monkeypatch, ELI)
    card = g.card_now(ELI)
    assert g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "wa_consent": "no"}, headers=noa).status_code == 200
    _later(monkeypatch, 8)  # the switch-off was 8 days before the change (the log is append-only: the clock moves, not the row)
    _swap(g, noa, ELI, OTHER)
    assert g.wa.previous == []


# ================================================================ finding 2: messages and privacy requests of the previous holder

def _message(g, title: str, at: dt.datetime) -> str:
    card = g.cards[DANA]
    mid, when = new_id(), _iso(at)
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, body, created_at, sent_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                     (mid, g.ids["building"], title, f"the body of {title}", when, when, when))
        conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach) VALUES (?, ?, ?, ?, ?, 'app')",
                     (new_id(), mid, card["id"], card["unit_id"], g.ids["building"]))
    return mid


def test_the_new_phone_does_not_see_the_messages_sent_to_the_card_before_the_change(g):
    """Review missing test 2 (messages): a message sent to Dana's card before the change is not in the new phone's feed, its id answers
    like an unknown one as a paging cursor and for "read", and nothing marks it delivered; a message sent after the change is seen.
    Another manager's confirmation brings it back."""
    old = _message(g, "your debt reminder", dt.datetime.now(UTC) - dt.timedelta(hours=1))
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    new = _message(g, "the lift is fixed", dt.datetime.now(UTC) + dt.timedelta(seconds=5))
    mine = _signed_in(g, MINE)
    r = g.get(mine, "/api/messages")
    assert r.status_code == 200, r.text
    assert [m["id"] for m in r.json()["messages"]] == [new] and "debt" not in r.text, r.text
    assert g.get(mine, f"/api/messages/before/{old}").status_code == 404
    assert g.post(mine, f"/api/messages/{old}/read", {"client_request_id": crid()}).status_code == 404
    seen = g.rows("SELECT app_seen_at, read_at FROM tenant_message_recipients WHERE message_id = ?", old)
    assert seen == [{"app_seen_at": None, "read_at": None}], seen
    _same_person(g, ron)
    assert [m["id"] for m in g.get(mine, "/api/messages").json()["messages"]] == [new, old]
    assert g.post(mine, f"/api/messages/{old}/read", {"client_request_id": crid()}).status_code == 200


def _dated(g, at: str, *, state: str | None = None) -> None:
    """Date Dana's requests (or those in `state`) at `at`. The rule that hides a card's rows from before its number changed compared
    whole seconds (`created_at < phone_changed_at`), so this test, which asks and changes the number within one second, places its rows
    on the right side of the change itself (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730: the test was flaky). Since
    TENANTS-NUMBER-CHANGE-CLOCK-2750 the order stamps decide the change's own second (test_tenants_number_change_clock_2750.py); the
    explicit dates stay - they test the whole seconds."""
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_privacy_requests SET created_at = ? WHERE card_id = ?" + (" AND state = ?" if state else ""),
                     (at, g.cards[DANA]["id"], *((state,) if state else ())))


def test_the_new_phone_does_not_see_the_previous_holders_privacy_requests(g):
    """Review missing test 2 (privacy requests): Dana's copy request declined before the change, and an erasure recorded on her behalf,
    are not listed for the new phone (no kind, no date, no reason), and the home screen counts no request on its behalf; after another
    manager's confirmation the list shows them again. The previous holder's requests are dated 2 seconds before the change and the new
    phone's own request 2 seconds after it, so the result never depends on the second the test runs in."""
    dana = _signed_in(g, PHONE_A)
    _ask(g, dana, "copy")
    noa = _manager(g)
    ron = _manager(g, "ron")
    req = _row(g, "copy", ron)
    assert _decline(g, req, ron).status_code == 200
    assert _record(g, DANA, "erase", ron).status_code == 200
    _dated(g, _iso(dt.datetime.now(UTC) - dt.timedelta(seconds=2)))
    _swap(g, noa)
    changed = _card_row(g)["phone_changed_at"]
    assert max(x["created_at"] for x in g.rows("SELECT created_at FROM tenant_privacy_requests WHERE card_id = ?", g.cards[DANA]["id"])) < changed
    mine = _signed_in(g, MINE)
    r = g.get(mine, "/api/privacy")
    assert r.status_code == 200 and r.json()["requests"] == [] and "not_verified" not in r.text, r.text
    assert g.get(mine, "/api/me").json()["privacy_behalf"] == 0
    _ask(g, mine, "copy")
    _dated(g, _iso(dt.datetime.strptime(changed, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC) + dt.timedelta(seconds=2)), state="open")
    assert [x["kind"] for x in g.get(mine, "/api/privacy").json()["requests"]] == ["copy"]
    _same_person(g, ron)
    assert sorted(x["state"] for x in g.get(mine, "/api/privacy").json()["requests"]) == ["declined", "open", "withdrawn"]
