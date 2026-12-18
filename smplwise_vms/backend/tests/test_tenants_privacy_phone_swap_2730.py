"""TENANTS-PRIVACY-PHONE-SWAP-2730 and TENANTS-PRIVACY-LOG-BUILDING-2730 (docs/changes/TENANTS-PRIVACY-PHONE-SWAP-2730.md).

The finding: a manager with `tenants.manage` writes a number of their own on a resident's card, pairs a phone to it and asks in the app
for the resident's erasure (or copy). A request from the app needed one manager and no wait, so the same manager carried it out at once -
around the wait, the notice and the second manager of a request recorded on the resident's behalf. The new number's phone also saw the
card's earlier inquiries at once. The owner did not answer the review's questions, so its recommendations hold (lead, 18.12):

* 1a - the watch week: for 7 days (fixed in code) after the management writes a NEW number on an existing card, a copy or erasure request
  recorded for the card waits until the week ends, and the person who wrote the number does not carry it out (another manager or the
  system administrator does); the management's list shows that the number was changed and when; the resident's page shows the date;
* 2a - a WhatsApp notice to the PREVIOUS number when it agreed to WhatsApp, at most one a day per card, no name and no building;
* 3a - the new number's phone does not see the inquiries opened before the change for that week, unless another manager confirmed it
  is the same person;
* 4a - the card form says so beside the number (frontend; pinned by the residents' editor unit test).

LOG-BUILDING (review F6, L2): the log rows of a privacy request are written under the card's building NOW, not the building where it
was asked (a card that moved to another building).

Time: the database's clock decides the watch (the clock of every `created_at`); a test moves the change back in time by writing the
card's `phone_changed_at`, never sleeps. The resident's wait is read with `privacy._now` (set by the test). Every name and number here
is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, crid
from test_tenants_privacy_on_behalf_2710 import (DANA, ELI, _fulfil, _listed, _logged, _manager, _record, _signed_in, _user_id,
                                                 _whatsapp_reaches)
import test_tenants_privacy_on_behalf_2710 as behalf
import test_tenants_wa_2690 as wa_world  # the real queue's world (its fixtures are not imported here: none of them is autouse here)

g = behalf.g  # the gate world with the privacy routes (a fixture)

UTC = dt.timezone.utc
MINE = "050-000-0177"  # the manager's own number (invented)
OTHER = "050-000-0178"


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse(s: str) -> dt.datetime:
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def _later(monkeypatch, days: float) -> None:
    """The resident's wait reads `privacy._now`: `days` from now."""
    from smplwise.services.tenants import privacy

    when = dt.datetime.now(UTC) + dt.timedelta(days=days)
    monkeypatch.setattr(privacy, "_now", lambda: when)


def _history(g, phone: str = PHONE_A) -> dict:
    """Dana's phone and an inquiry of hers to the committee, opened an hour ago (before any change of her number)."""
    p = _signed_in(g, phone)
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "private complaint", "text": "secret words"})
    assert r.status_code == 201, r.text
    iid = r.json()["inquiry"]["id"]
    an_hour_ago = _iso(dt.datetime.now(UTC) - dt.timedelta(hours=1))
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiries SET created_at = ? WHERE id = ?", (an_hour_ago, iid))
        conn.execute("UPDATE tenant_inquiry_messages SET created_at = ? WHERE inquiry_id = ?", (an_hour_ago, iid))
    return {"p": p, "inquiry": iid}


def _set_phone(g, who: str, phone: str | None, headers: dict | None = None, **extra):
    card = g.card_now(who)
    body = {"revision": card["revision"], **({"phone": phone} if phone is not None else {}), **extra}
    return g.c.patch(f"{API}/tenants/cards/{card['id']}", json=body, headers=headers)


def _swap(g, headers: dict | None, who: str = DANA, phone: str = MINE) -> dict:
    r = _set_phone(g, who, phone, headers)
    assert r.status_code == 200, r.text
    return r.json()["card"]


def _ask(g, p: dict, kind: str):
    r = g.post(p, "/api/privacy", {"kind": kind, "client_request_id": crid()})
    assert r.status_code == 200, r.text
    return r


def _row(g, kind: str, headers: dict | None = None, who: str = DANA) -> dict:
    rows = [x for x in _listed(g, headers) if x["kind"] == kind and x["card"]["id"] == g.cards[who]["id"] and x["state"] in ("open", "ready")]
    assert len(rows) == 1, rows
    return rows[0]


def _code(r) -> tuple[str, dict]:
    assert r.status_code == 409, r.text
    body = r.json()
    return body["code"], body.get("details") or {}


def _card_row(g, who: str = DANA) -> dict:
    return g.rows("SELECT * FROM tenant_cards WHERE id = ?", g.cards[who]["id"])[0]


def _back(g, who: str, days: float) -> None:
    """The management's last change of the card's number happened `days` ago."""
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_changed_at = ? WHERE id = ?",
                     (_iso(dt.datetime.now(UTC) - dt.timedelta(days=days)), g.cards[who]["id"]))


def _inquiries_of(g, who: str = DANA) -> int:
    return g.rows("SELECT COUNT(*) AS n FROM tenant_inquiries WHERE card_id = ?", g.cards[who]["id"])[0]["n"]


# ================================================================ the review's scenario (1a)

def test_the_manager_who_changed_the_number_cannot_carry_out_the_erasure_asked_from_the_new_phone(g):
    """Review test 1: Noa writes her own number on Dana's card, pairs her phone and asks for Dana's erasure in the app. Noa cannot carry
    it out (409 `second_manager`, why `number_changed`, the screen's own text); nothing is erased; the refusal is traced."""
    _history(g)
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    row = _row(g, "erase", noa)
    assert (row["second_needed"], row["second_why"], row["on_hold"]) == (True, "number_changed", True)
    code, details = _code(_fulfil(g, row, noa, confirm="ERASE"))
    assert code == "tenants_privacy_second_manager" and details.get("why") == "number_changed"
    r = _fulfil(g, row, noa, confirm="ERASE")
    assert "שינית" in r.json()["user_message"] or "changed" in r.json()["user_message"].lower(), r.json()
    assert _card_row(g)["purged_at"] is None and _inquiries_of(g) == 1
    traces = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.refused")]
    assert traces and traces[-1]["why"] == "number_changed" and traces[-1]["request"] == row["id"], traces


def test_another_manager_waits_for_the_end_of_the_week_then_may_carry_it_out(g, monkeypatch):
    """Review test 2: another manager trying before the week ends gets 409 `on_hold` (why `number_changed`) and a
    `privacy.erase_held` row; after it, the erasure is carried out (200)."""
    _history(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    changed = _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    row = _row(g, "erase", ron)
    assert (row["second_needed"], row["on_hold"]) == (False, True)
    stamp = _card_row(g)["phone_changed_at"]
    assert row["hold_until"] == _iso(_parse(stamp) + dt.timedelta(days=7)) and row["number_changed_at"] == stamp
    code, details = _code(_fulfil(g, row, ron, confirm="ERASE"))
    assert code == "tenants_privacy_on_hold" and details.get("why") == "number_changed" and details.get("hold_until") == row["hold_until"]
    held = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.erase_held")]
    assert held == [{"kind": "erase", "hold_until": row["hold_until"], "why": "number_changed"}], held
    assert _card_row(g)["purged_at"] is None
    _later(monkeypatch, 8)
    row = _row(g, "erase", ron)
    assert row["on_hold"] is False and row["number_changed_at"] == stamp, "the mark stays on the row after the week"
    r = _fulfil(g, row, ron, confirm="ERASE")
    assert r.status_code == 200, r.text
    assert _card_row(g)["purged_at"] is not None and changed["id"] == g.cards[DANA]["id"]
    still = _fulfil(g, {**row, "revision": row["revision"]}, noa, confirm="ERASE")
    assert still.status_code == 409  # handled already


def test_a_copy_asked_from_the_new_phone_waits_and_is_not_carried_out_by_the_changer(g, monkeypatch):
    """Review test 3: the same with a copy - the changer is refused, another manager waits, the copy is not ready and the app cannot
    download it; after the week another manager makes it ready."""
    _history(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    row = _row(g, "copy", noa)
    assert _code(_fulfil(g, row, noa))[0] == "tenants_privacy_second_manager"
    row = _row(g, "copy", ron)
    code, details = _code(_fulfil(g, row, ron))
    assert code == "tenants_privacy_on_hold" and details.get("why") == "number_changed"
    held = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.copy_held")]
    assert held == [{"kind": "copy", "hold_until": row["hold_until"], "why": "number_changed"}], held
    assert g.get(mine, "/api/privacy/copy").status_code == 404
    assert _row(g, "copy", ron)["state"] == "open"
    _later(monkeypatch, 8)
    r = _fulfil(g, _row(g, "copy", ron), ron)
    assert r.status_code == 200 and r.json()["request"]["state"] == "ready", r.text


def test_a_number_added_to_a_card_without_one_opens_the_same_week(g):
    """Review test 4: the population a request on the resident's behalf was built for - a card without a number. The manager adds a
    number of their own: the same refusals."""
    g.card("a5", "נעמה בלי טלפון", None)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa, "נעמה בלי טלפון", MINE)
    assert _card_row(g, "נעמה בלי טלפון")["phone_changed_at"]
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    row = _row(g, "erase", noa, "נעמה בלי טלפון")
    assert _code(_fulfil(g, row, noa, confirm="ERASE"))[0] == "tenants_privacy_second_manager"
    assert _code(_fulfil(g, row, ron, confirm="ERASE"))[0] == "tenants_privacy_on_hold"


def test_a_resident_whose_number_did_not_change_is_handled_as_before(g):
    """Review test 5: no change of the number - a request from the app is carried out by one manager at once (no wait, no mark)."""
    eli = _signed_in(g, PHONE_B)
    noa = _manager(g)
    _ask(g, eli, "erase")
    row = _row(g, "erase", noa, ELI)
    assert (row["second_needed"], row["on_hold"], row["hold_until"], row["number_changed_at"], row["second_why"]) == (False, False, None, None, None)
    assert _fulfil(g, row, noa, confirm="ERASE").status_code == 200


def test_a_request_on_the_eighth_day_after_the_change_has_no_wait_and_no_second_manager(g):
    """Review test 6: the week is over before the request is asked."""
    noa = _manager(g)
    _swap(g, noa)
    _back(g, DANA, 8)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    row = _row(g, "erase", noa)
    assert (row["second_needed"], row["on_hold"], row["hold_until"], row["number_changed_at"]) == (False, False, None, None)
    assert _fulfil(g, row, noa, confirm="ERASE").status_code == 200


def test_a_name_or_role_change_or_the_same_number_again_opens_no_week(g):
    """Review test 7: only a NEW number opens the week; also a removed number does not (nothing can pair to it)."""
    noa = _manager(g)
    assert _set_phone(g, DANA, None, noa, name="דנה לוי-כהן", role="owner").status_code == 200
    assert _card_row(g)["phone_changed_at"] is None
    assert _set_phone(g, DANA, PHONE_A.replace("-", ""), noa).status_code == 200  # the same number, written otherwise
    assert _card_row(g)["phone_changed_at"] is None
    assert _set_phone(g, ELI, "", noa).status_code == 200  # the number removed
    assert _card_row(g, ELI)["phone_changed_at"] is None


def test_the_system_administrator_as_the_executor_waits_but_is_another_manager(g):
    """Review test 8: the system administrator did not change the number - the wait holds, the "another manager" rule is met. When the
    administrator wrote the number, they are the one who may not carry it out."""
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    row = _row(g, "erase")
    assert (row["second_needed"], row["on_hold"]) == (False, True)
    assert _code(_fulfil(g, row, confirm="ERASE"))[0] == "tenants_privacy_on_hold"
    eli_card = g.card_now(ELI)
    _swap(g, None, ELI, OTHER)  # the administrator writes Eli's new number
    other = _signed_in(g, OTHER)
    _ask(g, other, "copy")
    row = _row(g, "copy", None, ELI)
    assert (row["second_needed"], row["second_why"]) == (True, "number_changed") and eli_card["id"] == row["card"]["id"]
    assert _code(_fulfil(g, row))[0] == "tenants_privacy_second_manager"


def test_a_caller_without_a_user_id_fails_closed():
    """Review test 9: nobody unknown is "another" manager - the rule fails closed for an unknown caller."""
    from smplwise.services.tenants import privacy

    now = _iso(dt.datetime.now(UTC))
    row = {"state": "open", "via": "app", "asked_by": "dev-x", "created_at": now, "card_phone_changed_at": now, "card_phone_changed_by": "dev-noa"}
    assert privacy._second_why(row, None) == "number_changed" and privacy._second_why(row, "") == "number_changed"
    assert privacy._second_why(row, "dev-noa") == "number_changed" and privacy._second_why(row, "dev-ron") is None
    assert privacy._second_why({**row, "card_phone_changed_at": None}, None) is None, "no change: a request from the app as before"


def test_the_list_shows_the_change_and_the_residents_page_shows_the_date_without_a_name(g):
    """Review test 10: the management's list carries `number_changed_at`; the resident's page carries the wait's date and no staff name
    or id; the copy carries the change's date and never who made it."""
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    _ask(g, mine, "copy")
    stamp = _card_row(g)["phone_changed_at"]
    assert _row(g, "copy", noa)["number_changed_at"] == stamp
    r = g.get(mine, "/api/privacy")
    assert r.status_code == 200
    mine_rows = r.json()["requests"]
    assert mine_rows[0]["hold_until"] == _iso(_parse(stamp) + dt.timedelta(days=7)) and mine_rows[0]["via"] == "app"
    assert "noa" not in r.text and _user_id("noa") not in r.text
    from smplwise.services.tenants import gate_privacy_data as pd

    with g.db.connection(mode="read") as conn:
        copy = pd.build_copy(conn, [{"id": g.cards[DANA]["id"]}])
    text = json.dumps(copy, ensure_ascii=False)
    assert copy["sections"]["cards"][0]["phone_changed_at"] == stamp
    assert _user_id("noa") not in text and "phone_changed_by" not in text and "same_person_by" not in text


def test_a_request_on_the_residents_behalf_inside_the_week_carries_the_mark_and_the_wait(g):
    """Review test 11: Ron records a copy on Dana's behalf inside the week Noa opened - the row is marked and waits; Noa (the changer)
    is not "another manager" for it either; the system administrator waits."""
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    r = _record(g, DANA, "copy", ron)
    assert r.status_code == 200, r.text
    req = r.json()["request"]
    stamp = _card_row(g)["phone_changed_at"]
    assert (req["number_changed_at"], req["on_hold"], req["hold_until"]) == (stamp, True, _iso(_parse(stamp) + dt.timedelta(days=7)))
    row = _row(g, "copy", noa)
    assert (row["second_needed"], row["second_why"]) == (True, "number_changed")
    assert _code(_fulfil(g, row, noa))[0] == "tenants_privacy_second_manager"
    assert _code(_fulfil(g, _row(g, "copy"), None))[0] == "tenants_privacy_on_hold"
    detail = json.loads(_logged(g)[-1]["detail_json"])
    assert detail.get("number_watch") is True, detail


def test_an_erasure_clears_the_new_columns(g):
    """Review test 12 (the allow-list test itself is in test_tenants_privacy_2690): an erasure clears the watch with the card."""
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET same_person_at = phone_changed_at, same_person_by = 'dev-ron' WHERE id = ?", (g.cards[DANA]["id"],))
    req = _record(g, DANA, "erase", ron).json()["request"]
    from smplwise.services.tenants import activity, privacy

    with g.db.connection() as conn:  # the erasure itself (its wait and its second manager are pinned above)
        privacy.erase_card(conn, g.settings.data_dir, g.cards[DANA]["id"], activity.Actor("system", "test"), request_id=req["id"])
    c = _card_row(g)
    assert (c["phone_changed_at"], c["phone_changed_by"], c["same_person_at"], c["same_person_by"]) == (None, "", None, "")


def test_an_archive_row_from_before_the_migration_restores_the_columns_empty(g):
    """Review test 13: a restore writes the archive's columns only - a card row from before 0254 comes back without a watch, and the
    card answers as before."""
    from smplwise.services import backup

    row = dict(g.rows("SELECT * FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0])
    for k in ("phone_changed_at", "phone_changed_by", "same_person_at", "same_person_by"):
        row.pop(k)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_changed_at = '2026-12-18T08:00:00Z', phone_changed_by = 'dev-noa' WHERE id = ?", (row["id"],))
        backup._insert_rows(conn, "tenant_cards", [row], replace=True)
    c = _card_row(g, ELI)
    assert (c["phone_changed_at"], c["phone_changed_by"], c["same_person_at"], c["same_person_by"]) == (None, "", None, "")
    assert g.card_now(ELI)["name"] == ELI


def test_a_restore_of_an_archive_made_before_the_change_brings_the_card_back_without_a_week(g):
    """Review test 13, through the restore itself: an archive made before the change; the change; the restore (replace) - the card has
    its earlier number and no watch."""
    noa = _manager(g)
    e = g.c.post(f"{API}/backups", json={"note": "before the change"}).json()
    _swap(g, noa)
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    c = _card_row(g)
    assert c["phone_changed_at"] is None and c["phone"] != "" and c["phone_changed_by"] == ""


def test_a_second_change_inside_the_week_measures_the_week_from_the_last_change(g):
    """Review test 14."""
    noa = _manager(g)
    _swap(g, noa, DANA, OTHER)
    _back(g, DANA, 5)
    first = _card_row(g)["phone_changed_at"]
    _swap(g, noa, DANA, MINE)
    last = _card_row(g)["phone_changed_at"]
    assert last > first
    mine = _signed_in(g, MINE)
    _ask(g, mine, "erase")
    assert _row(g, "erase", noa)["hold_until"] == _iso(_parse(last) + dt.timedelta(days=7))


# ================================================================ 3a: the earlier inquiries and "the same person"

def test_the_new_numbers_phone_does_not_see_the_inquiries_opened_before_the_change(g):
    """3a: the inquiry Dana opened before the change is not listed for the new number's phone, and its id answers like an unknown one;
    an inquiry the new phone opens itself is seen."""
    h = _history(g)
    noa = _manager(g)
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    r = g.get(mine, "/api/inquiries")
    assert r.status_code == 200 and r.json()["inquiries"] == [], r.text
    assert "secret words" not in r.text and "private complaint" not in r.text
    assert g.get(mine, f"/api/inquiries/{h['inquiry']}").status_code == 404
    assert g.post(mine, f"/api/inquiries/{h['inquiry']}/reply", {"client_request_id": crid(), "text": "hi"}).status_code == 404
    own = g.post(mine, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "new one", "text": "mine"})
    assert own.status_code == 201, own.text
    listed = g.get(mine, "/api/inquiries").json()["inquiries"]
    assert [x["subject"] for x in listed] == ["new one"]


def test_another_manager_confirms_the_same_person_and_the_earlier_inquiries_return(g):
    """3a: the changer cannot confirm "the same person" (409); another manager can - the earlier inquiry is seen again, the requests keep
    their wait, and the confirmation is logged and audited. A second confirmation is refused."""
    h = _history(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    _swap(g, noa)
    mine = _signed_in(g, MINE)
    detail = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=noa).json()["card"]
    watch = detail["number_watch"]
    assert watch["changed_by_you"] is True and watch["same_person_at"] is None and watch["changed_at"] == _card_row(g)["phone_changed_at"]
    r = g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": detail["revision"]}, headers=noa)
    assert _code(r)[0] == "tenants_same_person_changer"
    detail = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=ron).json()["card"]
    assert detail["number_watch"]["changed_by_you"] is False
    r = g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": detail["revision"]}, headers=ron)
    assert r.status_code == 200, r.text
    assert r.json()["number_watch"]["same_person_at"]
    seen = g.get(mine, "/api/inquiries").json()["inquiries"]
    assert [x["id"] for x in seen] == [h["inquiry"]]
    assert g.get(mine, f"/api/inquiries/{h['inquiry']}").status_code == 200
    _ask(g, mine, "erase")
    assert _row(g, "erase", ron)["on_hold"] is True, "the confirmation does not shorten the requests' wait"
    logged = _logged(g, "privacy.same_person")
    assert [x["actor_ref"] for x in logged] == [_user_id("ron")]
    assert g.rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'tenants.privacy.same_person'")[0]["n"] == 1
    detail = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=ron).json()["card"]
    r = g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": detail["revision"]}, headers=ron)
    assert _code(r)[0] == "tenants_same_person_none"


def test_the_same_person_needs_manage_and_an_open_week(g):
    """3a: a committee member gets the audited 403; a card without a running week answers 409 `tenants_same_person_none`; a stale revision
    409 `tenants_card_moved`; after the week the earlier inquiries are seen without a confirmation."""
    h = _history(g)
    noa = _manager(g)
    ron = _manager(g, "ron")
    kobi = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    eli = g.card_now(ELI)
    assert g.c.get(f"{API}/tenants/cards/{eli['id']}", headers=ron).json()["card"]["number_watch"] is None
    assert _code(g.c.post(f"{API}/tenants/cards/{eli['id']}/same-person", json={"revision": eli["revision"]}, headers=ron))[0] == "tenants_same_person_none"
    _swap(g, noa)
    rev = g.card_now(DANA)["revision"]
    assert g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": rev}, headers=kobi).status_code == 403
    assert _code(g.c.post(f"{API}/tenants/cards/{g.cards[DANA]['id']}/same-person", json={"revision": rev - 1}, headers=ron))[0] == "tenants_card_moved"
    kobi_view = g.c.get(f"{API}/tenants/cards/{g.cards[DANA]['id']}", headers=kobi).json()["card"]
    assert kobi_view.get("number_watch") is None, "the watch is the management's"
    mine = _signed_in(g, MINE)
    _back(g, DANA, 8)
    assert [x["id"] for x in g.get(mine, "/api/inquiries").json()["inquiries"]] == [h["inquiry"]]


# ================================================================ 2a: a notice to the previous number

def test_the_previous_number_is_told_once_a_day_without_a_name_or_a_building(g, monkeypatch):
    """2a: Dana agreed to WhatsApp; Noa writes another number on her card - one notice leaves for Dana's PREVIOUS number (not the new
    one), without a name or a building, logged without the number. A second change inside 24 hours sends nothing more (logged as
    limited)."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    before = _card_row(g)
    noa = _manager(g)
    _swap(g, noa, DANA, MINE)
    sent = g.wa.previous
    assert len(sent) == 1 and sent[0].phone == before["phone"] and sent[0].card_id == before["id"], sent
    text = sent[0].text
    assert "עודכן" in text and DANA not in text and "מבנה א" not in text and "אתר בדיקה" not in text, text
    assert g.wa.messages == [], "nothing goes to the new number"
    notices = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")]
    assert {"kind": "number", "notice": "whatsapp_queued"} in notices, notices
    assert {"kind": "number", "notice": "whatsapp", "outcome": "sent"} in notices, notices
    assert before["phone"] not in json.dumps(g.rows("SELECT detail_json FROM tenant_activity"))
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id = ?", (before["id"],))
    _swap(g, noa, DANA, OTHER)
    assert len(g.wa.previous) == 1
    notices = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")]
    assert notices[-1] == {"kind": "number", "notice": "whatsapp_limited"}, notices


def test_no_notice_without_the_previous_numbers_consent_or_without_a_previous_number(g, monkeypatch):
    """2a: the previous number did not agree to WhatsApp - nothing is sent (logged as `none`); a number added to a card without one has
    nobody to tell (no row)."""
    _whatsapp_reaches(g, monkeypatch, ELI)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'unknown' WHERE id = ?", (g.cards[ELI]["id"],))
    noa = _manager(g)
    _swap(g, noa, ELI, MINE)
    assert g.wa.previous == []
    assert [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")] == [{"kind": "number", "notice": "none"}]
    g.card("a5", "יוסי בלי טלפון", None)
    _swap(g, noa, "יוסי בלי טלפון", OTHER)
    assert g.wa.previous == [] and len(_logged(g, "privacy.notice")) == 1


# ================================================================ LOG-BUILDING (review F6, L2)

def test_the_log_rows_of_a_request_follow_the_cards_building_now(g):
    """L2: Dana's copy request, then her card moves to building B; B's manager handles it - every log row of the request now carries
    building B (the copy made ready, an early erasure refused, a decline, a withdrawal)."""
    from smplwise.services.tenants import privacy

    dana = _signed_in(g)
    _ask(g, dana, "copy")
    noa = _manager(g)
    rec = _record(g, DANA, "erase", noa)
    assert rec.status_code == 200, rec.text
    card = g.card_now(DANA)
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/move", json={"revision": card["revision"], "unit_id": g.ids["b1"]})
    assert r.status_code == 200, r.text
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])  # a manager of building B only
    copy = [x for x in _listed(g, mara) if x["kind"] == "copy"][0]
    assert _fulfil(g, copy, mara).status_code == 200
    erase = [x for x in _listed(g, mara) if x["kind"] == "erase"][0]
    assert _fulfil(g, erase, mara, confirm="ERASE").status_code == 409  # inside the resident's wait: traced
    r = g.c.post(f"{API}/tenants/privacy/requests/{erase['id']}/decline", json={"revision": erase["revision"], "reason": "other"}, headers=mara)
    assert r.status_code == 200, r.text
    with g.db.connection() as conn:
        privacy.withdraw_requests(conn, g.cards[DANA]["id"], why="number_changed")
    rows = g.rows("SELECT action, building_id FROM tenant_activity WHERE card_id = ? AND action IN "
                  "('privacy.ready', 'privacy.erase_held', 'privacy.declined', 'privacy.withdrawn') ORDER BY id", g.cards[DANA]["id"])
    assert [x["action"] for x in rows] == ["privacy.ready", "privacy.erase_held", "privacy.declined", "privacy.withdrawn"], rows
    assert {x["building_id"] for x in rows} == {g.ids["building_b"]}, rows


def test_the_notice_outcome_row_follows_the_cards_building_now(g, monkeypatch):
    """L2: the outcome row of the resident's WhatsApp notice is written under the card's building when the outcome arrives."""
    from smplwise.services.tenants import wa

    monkeypatch.setattr(g.wa, "hold", True)
    _whatsapp_reaches(g, monkeypatch, ELI)
    rec = _record(g, ELI, "erase", _manager(g))
    assert rec.status_code == 200, rec.text
    card = g.card_now(ELI)
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/move", json={"revision": card["revision"], "unit_id": g.ids["b1"]}).status_code == 200
    assert g.wa.settle_all(wa.SENT) == 1
    rows = g.rows("SELECT building_id, detail_json FROM tenant_activity WHERE card_id = ? AND action = 'privacy.notice' ORDER BY id", card["id"])
    assert json.loads(rows[-1]["detail_json"]).get("outcome") == "sent"
    assert rows[-1]["building_id"] == g.ids["building_b"], rows


@pytest.mark.parametrize("kind", ["copy", "erase"])
def test_the_watch_never_changes_a_request_asked_before_the_change(g, kind):
    """A change withdraws the card's open requests (P7) - so a request asked before the change is never put under the watch."""
    dana = _signed_in(g)
    _ask(g, dana, kind)
    noa = _manager(g)
    _swap(g, noa)
    states = g.rows("SELECT state, withdrawn_why FROM tenant_privacy_requests WHERE card_id = ?", g.cards[DANA]["id"])
    assert states == [{"state": "withdrawn", "withdrawn_why": "number_changed"}]


# ================================================================ 2a through the module's real WhatsApp queue


@pytest.fixture()
def w(settings, monkeypatch):
    monkeypatch.setattr(wa_world.mr, "ws_connected", lambda: True)
    monkeypatch.setitem(wa_world.ma.PACING_RANGES, "min_gap_s", (0, 600))
    yield wa_world.World(settings, monkeypatch)
    from smplwise.services.tenants import wa

    wa._reset()


def _change(w, card: dict, phone: str) -> dict | None:
    """The management writes another number on the card; the notice's job (the router's own two steps, without the HTTP layer)."""
    from smplwise.services.tenants import activity, privacy, store

    actor = activity.Actor("user", "dev-noa")
    with w.db.connection() as conn:
        before = store.get_card(conn, card["id"])
        after = store.update_card(conn, card["id"], before["revision"], {"phone": phone}, actor=actor)
        return privacy.number_notice(conn, before, after, actor)


def test_the_real_queue_sends_the_notice_to_the_previous_number_only(w):
    """2a: the job leaves through the module's queue to the PREVIOUS number (its digits never stored), with the fixed text; the outcome
    is logged on the card as `privacy.notice`; no `message.whatsapp` row (the card's own messages) and no number in any row."""
    from smplwise.services.tenants import privacy

    card = w.card(consent="yes")
    job = _change(w, card, "0500000177")
    assert job is not None and job["phone"] == card["phone"]
    privacy.dispatch_number_notice(w.db, job)
    w.settle()
    assert [c["data"]["target"] for c in w.fake.calls] == [card["phone"]]
    assert w.texts() == [privacy.number_notice_text("he")]
    rows = [json.loads(r["detail_json"]) for r in w.activity(card["id"], "privacy.notice")]
    assert rows == [{"kind": "number", "notice": "whatsapp_queued"}, {"kind": "number", "notice": "whatsapp", "outcome": "sent"}], rows
    assert w.activity(card["id"], "message.whatsapp") == []
    sends = w.audits()
    assert len(sends) == 1 and card["phone"] not in json.dumps(sends) and card["phone"] not in json.dumps(w.activity(card["id"], "privacy.notice"))


def test_the_real_queue_sends_nothing_when_the_change_was_undone_or_the_previous_number_opted_out(w):
    """2a: just before the send the queue checks again - the card holds the previous number again (`withdrawn`); a live card of the
    previous number said no to WhatsApp (`no_consent`). Nothing leaves either way."""
    from smplwise.services.tenants import privacy, store
    from smplwise.services.tenants.activity import SYSTEM

    card = w.card(consent="yes")
    job = _change(w, card, "0500000177")
    with w.db.connection() as conn:
        now = store.get_card(conn, card["id"])
        store.update_card(conn, card["id"], now["revision"], {"phone": card["phone"]}, actor=SYSTEM)
    privacy.dispatch_number_notice(w.db, job)
    w.settle()
    other = w.card(consent="yes")
    job2 = _change(w, other, "0500000178")
    with w.db.connection() as conn:
        store.create_card(conn, unit_id=w.unit2, fields={"name": "יוסי לדוגמה", "phone": other["phone"], "wa_consent": "no"}, actor=SYSTEM)
    privacy.dispatch_number_notice(w.db, job2)
    w.settle()
    assert w.fake.calls == []
    outcomes = [json.loads(r["detail_json"]).get("outcome") for c in (card, other) for r in w.activity(c["id"], "privacy.notice")]
    assert outcomes.count("not_sent") == 2, outcomes
    assert [a["reason"] for a in w.audits()] == ["withdrawn", "no_consent"]
