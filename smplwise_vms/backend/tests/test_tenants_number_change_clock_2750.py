"""TENANTS-NUMBER-CHANGE-CLOCK-2750 - the second of a number change (docs/changes/TENANTS-NUMBER-CHANGE-CLOCK-2750.md;
docs/security/TENANTS_RESIDENT_GATE.md section 11, "The new number's phone does not see the card's earlier history").

The rule that hides a card's history from the phone of its new number during the watch week (TENANTS-PRIVACY-PHONE-SWAP-2730) and
limits that phone's copy (TENANTS-NUMBER-CHANGE-HISTORY-2730) compared whole seconds: a row the previous holder made in the very second
the management changed the number was not "before" the change, so the new phone saw it and its copy held it (the residual risk that
TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 recorded). Now the change and the holder's own rows that the rule compares - privacy requests,
inquiries, payment reports - carry an order stamp (microseconds, strictly increasing in the process): inside the change's own second
the stamps decide, and a row whose order there is not known (written before the stamps, or a change filled from the log) counts as
before the change. Every other second is decided by the whole seconds exactly as before - the older rows need no backfill.

Each test moves rows into the change's own second on purpose (`_into_the_second`: the time only, never the stamp), so the outcome never
depends on the second the test runs in. Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
import json
import re
import time

import pytest

from tenants_gate_world import API, PHONE_A, crid
from test_tenants_privacy_on_behalf_2710 import DANA, _decline, _fulfil, _manager, _record, _signed_in
import test_tenants_privacy_on_behalf_2710 as behalf
from test_tenants_privacy_phone_swap_2730 import MINE, OTHER, _ask, _card_row, _later, _row, _swap

from smplwise import db as dbmod
from smplwise.db import new_id

g = behalf.g  # the gate world with the privacy routes (a fixture)


@pytest.fixture(autouse=True)
def _stamps_start_from_the_clock(monkeypatch):
    """The last order stamp belongs to the process: a test that writes stamps ahead of the clock (the stepped back clock: 5 seconds)
    left it ahead for the tests after it, and on a fast machine the next change was stamped after the second it was made in (nightly of
    22.12). Every test starts from the clock, as after a restart of the add-on."""
    from smplwise.services.tenants import gate_number_watch as nw

    monkeypatch.setattr(nw, "_last_order", 0)

UTC = dt.timezone.utc
STAMPS = (("tenant_cards", "phone_changed_us"), ("tenant_privacy_requests", "created_us"), ("tenant_inquiries", "created_us"),
          ("tenant_payment_reports", "reported_us"))


def _card_id(g) -> str:
    return g.cards[DANA]["id"]


def _changed(g) -> str:
    return _card_row(g)["phone_changed_at"]


def _shifted(at: str, seconds: int) -> str:
    t = dt.datetime.strptime(at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC) + dt.timedelta(seconds=seconds)
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def _into_the_second(g, table: str, column: str) -> None:
    """Date the card's rows of `table` in the second of the card's last number change - the time only: an order stamp a row carries
    stays as it was written (the order in which the rows were really made)."""
    with g.db.connection() as conn:
        conn.execute(f"UPDATE {table} SET {column} = (SELECT phone_changed_at FROM tenant_cards WHERE id = ?) WHERE card_id = ?",
                     (_card_id(g), _card_id(g)))
    assert {r[column] for r in g.rows(f"SELECT {column} FROM {table} WHERE card_id = ?", _card_id(g))} == {_changed(g)}


def _same_person(g, headers: dict) -> None:
    detail = g.c.get(f"{API}/tenants/cards/{_card_id(g)}", headers=headers).json()["card"]
    r = g.c.post(f"{API}/tenants/cards/{_card_id(g)}/same-person", json={"revision": detail["revision"]}, headers=headers)
    assert r.status_code == 200, r.text


def _inquire(g, p: dict, subject: str) -> str:
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": subject, "text": f"the words of {subject}"})
    assert r.status_code == 201, r.text
    return r.json()["inquiry"]["id"]


# ================================================================ privacy requests

def test_a_request_the_previous_holder_made_in_the_second_of_the_change_is_hidden_from_the_new_phone(g):
    """Dana asks for a copy and Ron declines it; in the same second Noa writes her own number on the card. The new phone does not list
    the request - no kind, no date, no reason - until another manager confirms it is the same person."""
    dana = _signed_in(g, PHONE_A)
    _ask(g, dana, "copy")
    noa, ron = _manager(g), _manager(g, "ron")
    assert _decline(g, _row(g, "copy", ron), ron).status_code == 200
    _swap(g, noa)
    _into_the_second(g, "tenant_privacy_requests", "created_at")
    mine = _signed_in(g, MINE)
    r = g.get(mine, "/api/privacy")
    assert r.status_code == 200 and r.json()["requests"] == [] and "not_verified" not in r.text, r.text
    _same_person(g, ron)
    assert [x["state"] for x in g.get(mine, "/api/privacy").json()["requests"]] == ["declined"]


def test_the_new_phones_own_request_and_one_recorded_on_its_behalf_in_that_second_are_its_own(g):
    """The other side of the same second: a request the new phone asks right after the change, and an erasure Ron records on its
    behalf, are listed and counted on the home screen - the stamps say they came after the change."""
    noa, ron = _manager(g), _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    assert _record(g, DANA, "erase", ron).status_code == 200
    _into_the_second(g, "tenant_privacy_requests", "created_at")
    assert sorted(x["kind"] for x in g.get(mine, "/api/privacy").json()["requests"]) == ["copy", "erase"]
    assert g.get(mine, "/api/me").json()["privacy_behalf"] == 1


# ================================================================ inquiries

def test_an_inquiry_the_previous_holder_opened_in_the_second_of_the_change_is_hidden_from_the_new_phone(g):
    """Dana's inquiry and the new phone's own, both dated in the change's second: the new phone lists only its own, Dana's answers
    like an unknown one, and another manager's confirmation shows it again."""
    dana = _signed_in(g, PHONE_A)
    old = _inquire(g, dana, "private complaint")
    noa, ron = _manager(g), _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    own = _inquire(g, mine, "my own question")
    _into_the_second(g, "tenant_inquiries", "created_at")
    listed = g.get(mine, "/api/inquiries")
    assert listed.status_code == 200 and [q["subject"] for q in listed.json()["inquiries"]] == ["my own question"], listed.text
    assert "private complaint" not in listed.text
    assert g.get(mine, f"/api/inquiries/{old}").status_code == 404
    assert g.get(mine, f"/api/inquiries/{own}").status_code == 200
    _same_person(g, ron)
    assert sorted(q["subject"] for q in g.get(mine, "/api/inquiries").json()["inquiries"]) == ["my own question", "private complaint"]


def test_unopened_inquiries_of_that_second_do_not_count_against_the_new_phone(g):
    """The previous holder's unopened inquiries of the change's second (rows written before the stamps: no order) are not counted in
    the new phone's limits - they neither stop it nor reveal themselves through a refusal."""
    from smplwise.services.tenants import gate_inquiry_store as st

    noa = _manager(g)
    _swap(g, noa)
    card, at = g.cards[DANA], _changed(g)
    with g.db.connection() as conn:
        for i in range(st.NEW_UNOPENED_MAX):
            conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, state, created_at, updated_at, "
                         "last_resident_at) VALUES (?, ?, ?, ?, 'committee', ?, 'new', ?, ?, ?)",
                         (new_id(), card["id"], card["unit_id"], g.ids["building"], f"old {i}", at, at, at))
    mine = _signed_in(g, MINE)
    _inquire(g, mine, "mine")
    assert [q["subject"] for q in g.get(mine, "/api/inquiries").json()["inquiries"]] == ["mine"]


# ================================================================ the copy: payment reports and requests

def _unpaid_rows(g, n: int) -> list[str]:
    """`n` unpaid rows of Dana's apartment, each of its own open demand (one "I paid" each), due two months from now (after the card's
    first period, whenever the test runs)."""
    card, now = g.cards[DANA], dt.datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    period = (dt.datetime.now(UTC) + dt.timedelta(days=62)).strftime("%Y-%m")
    out = []
    with g.db.connection() as conn:
        for i in range(n):
            cid, cu = new_id(), new_id()
            conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, created_at, updated_at) "
                         "VALUES (?, ?, ?, 25000, ?, 'once', ?, ?)", (cid, g.ids["building"], f"house committee {i}", f"{period}-10", now, now))
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, state, created_at, updated_at) "
                         "VALUES (?, ?, ?, ?, ?, 'unpaid', ?, ?)", (cu, cid, card["unit_id"], period, f"{period}-10", now, now))
            out.append(cu)
    return out


def _paid(g, p: dict, row_id: str, note: str) -> None:
    r = g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": crid(), "means": "transfer", "note": note})
    assert r.status_code == 200, r.text


def test_the_new_phones_copy_leaves_out_the_previous_holders_report_and_request_of_that_second(g, monkeypatch):
    """Dana reports "I paid", opens an inquiry and asks for a copy, which Ron declines; Noa changes the number; the new phone reports its
    own payment, opens its own inquiry and asks for its copy - all of it dated in the change's second. The copy (ready after the week)
    holds the new phone's report, inquiry and request only (the review of 20.12, F3: the inquiries section too)."""
    first, second = _unpaid_rows(g, 2)
    dana = _signed_in(g, PHONE_A)
    _paid(g, dana, first, "paid by the previous holder")
    _inquire(g, dana, "private complaint")
    _ask(g, dana, "copy")
    noa, ron = _manager(g), _manager(g, "ron")
    assert _decline(g, _row(g, "copy", ron), ron).status_code == 200
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _paid(g, mine, second, "my own payment")
    _inquire(g, mine, "my own question")
    _ask(g, mine, "copy")
    _into_the_second(g, "tenant_payment_reports", "reported_at")
    _into_the_second(g, "tenant_inquiries", "created_at")
    _into_the_second(g, "tenant_privacy_requests", "created_at")
    _later(monkeypatch, 8)
    assert _fulfil(g, _row(g, "copy", ron), ron).status_code == 200
    r = g.get(mine, "/api/privacy/copy")
    assert r.status_code == 200, r.text
    copy = r.json()
    assert copy["limited_from"] == [_changed(g)], copy["limited_from"]
    s = copy["sections"]
    assert [x["note"] for x in s["payment_reports"]] == ["my own payment"], s["payment_reports"]
    assert [q["subject"] for q in s["inquiries"]] == ["my own question"], s["inquiries"]
    assert [x["state"] for x in s["privacy_requests"]] == ["ready"], s["privacy_requests"]
    assert "previous holder" not in r.text and "private complaint" not in r.text and "not_verified" not in r.text


# ================================================================ rows and changes without an order (before the stamps)

def test_a_row_written_before_the_stamps_counts_as_before_a_change_in_its_second_and_whole_seconds_decide_the_rest(g):
    """Rows from before the stamps carry none and get none (no backfill): one dated in the change's second counts as before the change
    (hidden), one dated a second later is after it (listed) - the whole seconds decide as they always did."""
    noa = _manager(g)
    _swap(g, noa)
    card, at = g.cards[DANA], _changed(g)
    with g.db.connection() as conn:
        for when, kind in ((at, "copy"), (_shifted(at, 1), "erase")):
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, reason, created_at, handled_at) "
                         "VALUES (?, ?, ?, ?, 'declined', 'app', 'duplicate', ?, ?)", (new_id(), card["id"], g.ids["building"], kind, when, when))
    mine = _signed_in(g, MINE)
    assert [x["kind"] for x in g.get(mine, "/api/privacy").json()["requests"]] == ["erase"]


def test_a_change_from_before_the_stamps_counts_every_row_of_its_second_as_before_it(g):
    """A change the start fills from the activity log (it was made before the stamps) has no order: every row of its second counts as
    before it, whoever made it (a new number's phone cannot pair in the second of the change) - in the list and in the home screen's
    count of the requests recorded on its behalf (the review of 20.12, F3)."""
    from smplwise.services.tenants import privacy

    noa, ron = _manager(g), _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    assert _record(g, DANA, "erase", ron).status_code == 200
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_changed_at = NULL WHERE id = ?", (_card_id(g),))
        assert privacy.fill_watch_from_log(conn) == 1
    _into_the_second(g, "tenant_privacy_requests", "created_at")
    assert g.get(mine, "/api/privacy").json()["requests"] == []
    assert g.get(mine, "/api/me").json()["privacy_behalf"] == 0


# ================================================================ the review of 20.12: a clock stepped back, rows without stamps, odd stamps

def _now() -> str:
    return dt.datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def test_a_change_after_a_clock_stepped_back_is_dated_after_the_previous_holders_rows(g, monkeypatch):
    """Review F1: Dana writes while the host's clock is 5 seconds ahead - her inquiry, her "I paid" and her copy request (declined) are
    dated and stamped then; the clock is corrected (the add-on restarted: its stamps start from the clock again) and Noa changes the
    number. The new phone does not list her inquiry or request, her inquiry answers 404 and the new phone's copy holds none of it: the
    change is dated after her rows (their newest time, a stamp above theirs). The week of that change runs although it is dated ahead
    of the clock: the new phone's own copy request (stamped after the change) is inside it - it waits for the week and the manager who
    wrote the number may not carry it out."""
    from smplwise.services.tenants import gate_number_watch as nw

    (row,) = _unpaid_rows(g, 1)
    dana = _signed_in(g, PHONE_A)
    old = _inquire(g, dana, "private complaint")
    _paid(g, dana, row, "paid by the previous holder")
    _ask(g, dana, "copy")
    noa, ron = _manager(g), _manager(g, "ron")
    assert _decline(g, _row(g, "copy", ron), ron).status_code == 200
    ahead = _shifted(_now(), 5)
    with g.db.connection() as conn:  # what the clock said when she wrote: the time and the stamp
        for table, column, stamp in (("tenant_inquiries", "created_at", "created_us"), ("tenant_payment_reports", "reported_at", "reported_us"),
                                     ("tenant_privacy_requests", "created_at", "created_us")):
            conn.execute(f"UPDATE {table} SET {column} = ?, {stamp} = {stamp} + 5000000 WHERE card_id = ?", (ahead, _card_id(g)))
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    listed = g.get(mine, "/api/inquiries")
    assert listed.status_code == 200 and listed.json()["inquiries"] == [] and "private complaint" not in listed.text, listed.text
    assert g.get(mine, f"/api/inquiries/{old}").status_code == 404
    assert g.get(mine, "/api/privacy").json()["requests"] == []
    card = _card_row(g)
    assert card["phone_changed_at"] == ahead, card
    highest = max(r["us"] for r in g.rows("SELECT created_us AS us FROM tenant_inquiries WHERE card_id = ? UNION ALL "
                                          "SELECT reported_us FROM tenant_payment_reports WHERE card_id = ? UNION ALL "
                                          "SELECT created_us FROM tenant_privacy_requests WHERE card_id = ?",
                                          _card_id(g), _card_id(g), _card_id(g)))
    assert card["phone_changed_us"] > highest
    _ask(g, mine, "copy")
    held = _row(g, "copy", ron)
    assert held["hold_until"] == nw.until(ahead) and held["number_changed_at"] == ahead, held
    assert _row(g, "copy", noa)["second_why"] == "number_changed"
    _later(monkeypatch, 8)
    assert _fulfil(g, _row(g, "copy", ron), ron).status_code == 200
    r = g.get(mine, "/api/privacy/copy")
    assert r.status_code == 200, r.text
    copy = r.json()
    assert copy["limited_from"] == [ahead], copy["limited_from"]
    assert copy["sections"]["inquiries"] == [] and copy["sections"]["payment_reports"] == [], copy["sections"]
    assert "previous holder" not in r.text and "private complaint" not in r.text


def test_the_previous_holders_message_link_send_and_marketing_answer_of_the_changes_second_stay_hidden(g, monkeypatch):
    """Review F4 (the note's question 2, answer a: no new columns): the rows without an order stamp - a message the management sent to
    Dana's card, an app-link send to her number and her marketing answer - dated in the very second the number changes (the change's
    clock is pinned to it) count as before the change: the new phone's feed does not show the message and its copy holds none of
    them."""
    from smplwise.services.tenants import store

    pinned = _now()
    monkeypatch.setattr(store, "now_iso", lambda: pinned)
    card = g.cards[DANA]
    mid = new_id()
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, body, created_at, sent_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                     (mid, g.ids["building"], "your debt reminder", "the previous holder owes", pinned, pinned, pinned))
        conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach) VALUES (?, ?, ?, ?, ?, 'app')",
                     (new_id(), mid, card["id"], card["unit_id"], g.ids["building"]))
        conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                     "VALUES (?, 'b1', ?, ?, 'whatsapp', 'sent', 'u-1', ?)", (new_id(), card["id"], g.ids["building"], pinned))
        conn.execute("UPDATE tenant_cards SET marketing_consent = 'yes', marketing_consent_at = ?, link_sent_at = ?, link_sent_count = 1 "
                     "WHERE id = ?", (pinned, pinned, card["id"]))
    noa, ron = _manager(g), _manager(g, "ron")
    _swap(g, noa)
    assert _changed(g) == pinned
    mine = _signed_in(g, MINE)
    feed = g.get(mine, "/api/messages")
    assert feed.status_code == 200 and feed.json()["messages"] == [] and "debt" not in feed.text, feed.text
    assert g.get(mine, f"/api/messages/before/{mid}").status_code == 404
    _ask(g, mine, "copy")
    _later(monkeypatch, 8)
    assert _fulfil(g, _row(g, "copy", ron), ron).status_code == 200
    r = g.get(mine, "/api/privacy/copy")
    assert r.status_code == 200, r.text
    s = r.json()["sections"]
    assert s["messages"] == [] and "debt" not in r.text, s["messages"]
    assert all(x["created_at"] > pinned for x in s["link_sends"]), s["link_sends"]
    kept = s["cards"][0]
    assert kept["marketing_consent"] is None and (kept["link_sent_at"] or "~") > pinned, kept


def test_a_stamp_that_is_not_an_integer_counts_as_none_in_the_lists_too(g):
    """Review F2: only a damaged or hand-edited archive brings a stamp of another type (the column is INTEGER; the product writes
    integers). The lists (SQL) treat it as the check by id (Python) does - no order, so a row of the change's second is hidden: a REAL
    and a text stamp of the previous holder's inquiries and a REAL one of her request."""
    dana = _signed_in(g, PHONE_A)
    real = _inquire(g, dana, "real stamp")
    text = _inquire(g, dana, "text stamp")
    _ask(g, dana, "copy")
    noa, ron = _manager(g), _manager(g, "ron")
    assert _decline(g, _row(g, "copy", ron), ron).status_code == 200
    _swap(g, noa)
    _into_the_second(g, "tenant_inquiries", "created_at")
    _into_the_second(g, "tenant_privacy_requests", "created_at")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiries SET created_us = 1e30 WHERE id = ?", (real,))
        conn.execute("UPDATE tenant_inquiries SET created_us = 'later' WHERE id = ?", (text,))
        conn.execute("UPDATE tenant_privacy_requests SET created_us = 1e30 WHERE card_id = ?", (_card_id(g),))
    kinds = g.rows("SELECT typeof(created_us) AS t FROM tenant_inquiries WHERE card_id = ? ORDER BY created_us", _card_id(g))
    assert sorted(k["t"] for k in kinds) == ["real", "text"], kinds
    mine = _signed_in(g, MINE)
    listed = g.get(mine, "/api/inquiries")
    assert listed.status_code == 200 and listed.json()["inquiries"] == [] and "stamp" not in listed.text, listed.text
    assert g.get(mine, f"/api/inquiries/{real}").status_code == 404 and g.get(mine, f"/api/inquiries/{text}").status_code == 404
    assert g.get(mine, "/api/privacy").json()["requests"] == []


def test_a_row_with_the_changes_own_stamp_counts_as_before_it_in_the_lists(g):
    """Review F3: equal stamps - a row given the change's own stamp in its second is before the change in the lists (SQL) as in the check
    by id (Python): the inquiry is not listed and answers 404, the request is not listed."""
    dana = _signed_in(g, PHONE_A)
    old = _inquire(g, dana, "same stamp")
    _ask(g, dana, "copy")
    noa, ron = _manager(g), _manager(g, "ron")
    assert _decline(g, _row(g, "copy", ron), ron).status_code == 200
    _swap(g, noa)
    _into_the_second(g, "tenant_inquiries", "created_at")
    _into_the_second(g, "tenant_privacy_requests", "created_at")
    with g.db.connection() as conn:
        for table in ("tenant_inquiries", "tenant_privacy_requests"):
            conn.execute(f"UPDATE {table} SET created_us = (SELECT phone_changed_us FROM tenant_cards WHERE id = ?) WHERE card_id = ?",
                         (_card_id(g), _card_id(g)))
    mine = _signed_in(g, MINE)
    listed = g.get(mine, "/api/inquiries")
    assert listed.status_code == 200 and listed.json()["inquiries"] == [], listed.text
    assert g.get(mine, f"/api/inquiries/{old}").status_code == 404
    assert g.get(mine, "/api/privacy").json()["requests"] == []


# ================================================================ the stamps themselves

def _epoch(at: str) -> int:
    return int(dt.datetime.strptime(at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC).timestamp())


def test_the_change_and_the_holders_rows_carry_increasing_stamps_that_never_leave_in_a_copy(g):
    """The stamps are written with the rows, in the order the rows were made (the previous holder's before the change, the new phone's
    after it), go with the watch (the log's fill and the forgetting write none) and are never in a copy, whole or limited."""
    from smplwise.services.tenants import gate_privacy_data as pd
    from smplwise.services.tenants import privacy

    first, second = _unpaid_rows(g, 2)
    dana = _signed_in(g, PHONE_A)
    _ask(g, dana, "copy")
    _inquire(g, dana, "before")
    _paid(g, dana, first, "before")
    noa = _manager(g)
    began = int(time.time())
    _swap(g, noa)
    ended = int(time.time())
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    _inquire(g, mine, "after")
    _paid(g, mine, second, "after")
    card = _card_row(g)
    change = card["phone_changed_us"]
    # both times are of this one request (the time is read when it starts, the stamp when the row is written: a busy machine puts seconds between)
    assert isinstance(change, int) and began <= _epoch(card["phone_changed_at"]) <= change // 1_000_000 <= ended, card
    requests = g.rows("SELECT created_us, withdrawn_why FROM tenant_privacy_requests WHERE card_id = ? ORDER BY created_us", _card_id(g))
    assert [r["withdrawn_why"] for r in requests] == ["number_changed", None] and requests[0]["created_us"] < change < requests[1]["created_us"]
    inquiries = g.rows("SELECT subject, created_us FROM tenant_inquiries WHERE card_id = ? ORDER BY created_us", _card_id(g))
    assert [q["subject"] for q in inquiries] == ["before", "after"] and inquiries[0]["created_us"] < change < inquiries[1]["created_us"]
    reports = g.rows("SELECT note, reported_us FROM tenant_payment_reports WHERE card_id = ? ORDER BY reported_us", _card_id(g))
    assert [x["note"] for x in reports] == ["before", "after"] and reports[0]["reported_us"] < change < reports[1]["reported_us"]
    with g.db.connection(mode="read") as conn:
        for limited in (None, {_card_id(g): card["phone_changed_at"]}):
            text = json.dumps(pd.build_copy(conn, [{"id": _card_id(g)}], limited_from=limited))
            assert not re.search(r"_us\b|\b_order\b", text), text
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_changed_at = NULL WHERE id = ?", (_card_id(g),))
        assert privacy.fill_watch_from_log(conn) == 1
    assert _card_row(g)["phone_changed_us"] is None, "a change filled from the log has no order (not the stamp left beside it)"
    _swap(g, noa, DANA, OTHER)
    assert isinstance(_card_row(g)["phone_changed_us"], int)
    with g.db.connection() as conn:
        privacy._forget_watch(conn, _card_id(g), unless_open=False)
    after = _card_row(g)
    assert after["phone_changed_at"] is None and after["phone_changed_us"] is None, "the stamp goes with the time it orders"


def test_the_order_rule_and_the_stamp_clock():
    """gate_number_watch: the stamps increase strictly and start above the stamp they are given; `before` decides by whole seconds, and
    inside the change's second by the stamps when both are known - a row or a change without one counts as before; `hidden_sql` says
    the same (a row of that second of a table without stamps is hidden, a stamp that is not an integer counts as none); the week of a
    change dated ahead of the clock runs, and a row written after the change by the stamps is inside it."""
    from smplwise.services.tenants import gate_number_watch as nw

    stamps = [nw.order_stamp() for _ in range(1000)]
    assert stamps == sorted(set(stamps)) and len(stamps) == 1000
    far = stamps[-1] + 10**12
    assert nw.order_stamp(far) == far + 1 and nw.order_stamp() == far + 2, "the clock never orders a write below the stamp it was given"
    at = "2026-12-19T10:00:00Z"
    cut = nw.Cut(at, 5_000_000)
    assert nw.before(cut, "2026-12-19T09:59:59Z", 9_000_000) and not nw.before(cut, "2026-12-19T10:00:01Z", 1)
    assert nw.before(cut, at, 4_999_999) and nw.before(cut, at, 5_000_000) and not nw.before(cut, at, 5_000_001)
    assert nw.before(cut, at, None) and nw.before(nw.Cut(at), at, 5_000_001) and nw.before(at, at, 5_000_001), "no order: before"
    assert nw.before(cut, "", None) and nw.before(cut, None, None), "a row without a date fails closed"
    assert nw.hidden_sql({"c1": at}, "card_id", "sent_at") == (" AND NOT ((card_id = ? AND COALESCE(sent_at, '') <= ?))", ["c1", at])
    assert nw.hidden_sql({"c1": cut}, "card_id", "created_at", "created_us") == (
        " AND NOT ((card_id = ? AND (COALESCE(created_at, '') < ? OR (COALESCE(created_at, '') = ? AND "
        "CASE WHEN typeof(created_us) = 'integer' THEN created_us ELSE -1 END <= ?))))", ["c1", at, at, 5_000_000])
    assert nw.hidden_sql({}, "card_id", "created_at", "created_us") == ("", [])
    ahead = (dt.datetime.now(UTC) + dt.timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    assert nw.open_now({"phone_changed_at": ahead}) and not nw.open_now({"phone_changed_at": "2026-01-01T00:00:00Z"})
    assert nw.in_watch(at, "2026-12-19T09:59:00Z", 5_000_000, 5_000_001), "written after the change: inside its week"
    assert not nw.in_watch(at, "2026-12-19T09:59:00Z", 5_000_000, 4_999_999) and not nw.in_watch(at, "2026-12-19T09:59:00Z")


# ================================================================ the migration

def test_the_migration_adds_the_four_stamps_empty_and_nothing_else(settings, tmp_path, monkeypatch):
    """The provisional number is the train's to give: the file is found by its name. It only adds four nullable INTEGER columns (no
    default, no UPDATE: an existing row keeps no stamp, so its meaning is unchanged); a database that ran every earlier migration gets
    them at the next start, empty."""
    import shutil

    real = dbmod.MIGRATIONS_DIR
    files = sorted(real.glob("*_tenants_number_clock.sql"))
    assert len(files) == 1, files
    text = files[0].read_text(encoding="utf-8")
    statements = [s.strip() for s in re.sub(r"--[^\n]*", "", text).split(";") if s.strip()]
    assert statements == [f"ALTER TABLE {t} ADD COLUMN {c} INTEGER" for t, c in STAMPS], statements
    assert re.search(r"^-- Rollback: .{20,}", text, re.M), "the header says what a rollback leaves"
    earlier = tmp_path / "earlier"
    earlier.mkdir()
    for f in real.glob("*.sql"):
        if f != files[0]:
            shutil.copy(f, earlier / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", earlier)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    with database.connection() as conn:
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, created_at) "
                     "VALUES ('r-old', 'c-old', 'b-old', 'copy', 'app', '2026-12-01T10:00:00Z')")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    assert database.migrate() == [int(files[0].name[:4])]
    with database.connection() as conn:
        for table, column in STAMPS:
            assert column in {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}, (table, column)
        assert conn.execute("SELECT created_us FROM tenant_privacy_requests WHERE id = 'r-old'").fetchone()[0] is None
