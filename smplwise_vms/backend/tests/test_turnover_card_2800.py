"""TURNOVER-HOUR-AND-CARD-2800: whoever enters by a turnover gets a resident card, unless somebody says no
(docs/changes/TURNOVER-HOUR-AND-CARD-2800.md; the rules: services/turnover_card.py).

Negative first: without a word about a card nothing is different, a card gives no access, one telephone gets no second card in a building,
and a telephone in a building the caller may not read is answered exactly as one nobody has. The world is of test_customer_turnover_2780
(17 September 2026; Dana leaves A-5); every name and number is invented."""
from __future__ import annotations

import json
import re
import uuid

import pytest
from tenants_gate_world import API, PHONE_B, PHONE_C, net
from test_customer_turnover_2780 import OLD, URL, codes, w, with_permissions  # noqa: F401 - the world is a fixture

NEW, PHONE = "גל לדוגמה", "050-000-0177"
SAME_PHONE = "+972 50 000 0177"


def enter(resident: dict | None = None, **more) -> dict:
    """The body of a turnover to a person nobody knows yet."""
    return {"next": {"name": NEW, "kind": "person", "phone": PHONE, **({} if resident is None else {"resident": resident}), **more}, "leaving": None}


def go(w, body: dict, expect: int = 201, accept: bool = True, user: str | None = None) -> dict:  # noqa: F811
    """A-5 has a card of nobody (Noam): `accept` says that he stays."""
    asked = {**body}
    plan = w.preview(user=user, **asked)["plan"]
    return w.ask("POST", w.url(), {**w.body(**asked), "plan": plan, "accept_missing": accept, "client_request_id": uuid.uuid4().hex}, user=user, expect=expect)


def another(p: dict) -> dict:
    """The part of `next` that says: he is not the customer of this name or telephone (a resident has a customer of his own)."""
    return {"not_same": [c["id"] for c in p["same"]]}


def cards(w, name: str = NEW) -> list[dict]:  # noqa: F811
    return w.g.rows("SELECT * FROM tenant_cards WHERE name = ? AND removed_at IS NULL", name)


def units(w, card_id: str) -> list[str]:  # noqa: F811
    return [r["unit_id"] for r in w.g.rows("SELECT unit_id FROM tenant_card_units WHERE card_id = ? ORDER BY unit_id", card_id)]


# ================================================================ nothing is different, and nothing is given

def test_without_a_word_about_a_card_none_is_made(w):  # noqa: F811
    p = w.preview(**enter())
    assert "resident" not in p and not {c for c in codes(p["missing"] + p["notes"]) if c.startswith("card_")}
    go(w, enter())
    assert cards(w) == []


def test_whoever_says_no_gets_none(w):  # noqa: F811
    p = w.preview(**enter({"make": False}))
    assert p["resident"] == {"action": None, "name": None, "with_phone": False, "known": []}
    go(w, enter({"make": False}))
    assert cards(w) == []


def test_a_person_gets_one_card_and_nothing_with_it(w):  # noqa: F811
    p = w.preview(**enter({}))
    assert p["resident"] == {"action": "make", "name": NEW, "with_phone": True, "known": []} and codes(p["missing"]) == ["resident_unlinked"]
    before = {t: len(w.g.rows(f"SELECT 1 FROM {t}")) for t in ("tenant_devices", "tenant_join_codes", "tenant_message_recipients", "tenant_link_sends", "tenant_pair_attempts")}
    fake = w.g.wa
    sent = (len(fake.codes), len(fake.messages), len(fake.previous), len(fake.left))
    go(w, enter({}))
    [card] = cards(w)
    assert (card["unit_id"], card["role"], card["phone"], card["lives_from"]) == (w.ids["a5"], "tenant", "972500000177", "2026-09-15")
    entered = w.next_card(NEW)
    assert [(c["card_id"], c["sees_bills"]) for c in entered["contacts"]] == [(card["id"], False)], "his bills are opened by hand"
    assert {t: len(w.g.rows(f"SELECT 1 FROM {t}")) for t in before} == before, "no phone, no code"
    assert (len(fake.codes), len(fake.messages), len(fake.previous), len(fake.left)) == sent, "and nothing was sent"


def test_the_card_and_the_turnover_are_saved_together_or_not_at_all(w, monkeypatch):  # noqa: F811
    from smplwise.services.tenants import store

    before = w.dump()

    def refuse(*_a, **_k):
        raise store.TenantsError("tenants_phone_limit", 409, {"field": "phone", "limit": 4})

    plan = w.preview(**enter({}))["plan"]
    monkeypatch.setattr(store, "create_card", refuse)
    r = w.ask("POST", w.url(), {**w.body(**enter({})), "plan": plan, "accept_missing": True, "client_request_id": uuid.uuid4().hex}, expect=409)
    assert r["code"] == "tenants_phone_limit" and w.dump() == before


# ================================================================ one telephone, one card in a building

def test_a_telephone_that_is_registered_is_asked_about_and_gets_no_second_card(w):  # noqa: F811
    known = w.g.card("a9", "גל ישן", SAME_PHONE)
    p = w.preview(**enter({}))
    assert p["resident"]["action"] is None and [(c["card_id"], c["unit_label"], c["can_link"]) for c in p["resident"]["known"]] == [(known["id"], "9", True)]
    assert [i["card_id"] for i in p["missing"] if i["code"] == "card_same"] == [known["id"]]
    him = enter({}, **another(p))
    assert go(w, him, accept=False, expect=409)["code"] == "turnover_missing"
    go(w, him)
    assert cards(w) == [] and units(w, known["id"]) == []


def test_the_card_that_is_there_gets_the_place_and_keeps_its_own(w):  # noqa: F811
    known = w.g.card("a9", "גל ישן", SAME_PHONE)
    p = w.preview(**enter({"card_id": known["id"]}))
    assert (p["resident"]["action"], p["resident"]["name"]) == ("link", "גל ישן") and "card_same" not in codes(p["missing"])
    assert [(x["name"], x["action"], x["unit_label"]) for x in p["people"] if x["side"] == "entering"] == [("גל ישן", "add_unit", "5")]
    before = w.state()
    done = go(w, enter({"card_id": known["id"]}, **another(p)))
    assert units(w, known["id"]) == [w.ids["a5"]] and w.g.rows("SELECT unit_id FROM tenant_cards WHERE id = ?", known["id"]) == [{"unit_id": w.ids["a9"]}] and cards(w) == []
    assert [c["card_id"] for c in w.next_card(NEW)["contacts"]] == [known["id"]]
    w.undo(done)
    assert w.state() == {**before, "tenant_cards": w.state()["tenant_cards"]} and units(w, known["id"]) == []


def test_a_customer_who_exists_brings_his_own_card(w):  # noqa: F811
    """He is asked about by his people too, not only by his telephone; one who is in this place already is not asked about."""
    eli = w.g.cards["אלי מזרחי"]
    known = w.customer("רות אלמוג", billing=False, contacts=[eli["id"]])
    p = w.preview(next={"customer_id": known["id"], "resident": {}}, leaving=None)
    assert [i["card_id"] for i in p["missing"] if i["code"] == "card_same"] == [eli["id"]]
    w.ask("POST", f"{URL}/{known['id']}/contacts", {"card_id": w.g.cards["נועם חדש"]["id"]})
    p = w.preview(next={"customer_id": known["id"], "resident": {}}, leaving=None)
    assert p["resident"]["action"] is None and "card_same" not in codes(p["missing"])


def test_the_people_of_a_customer_with_the_same_mail_are_offered(w):  # noqa: F811
    eli = w.g.cards["אלי מזרחי"]
    w.customer("רות אלמוג", billing=False, email="gal@example.invalid", contacts=[eli["id"]])
    p = w.preview(**enter({}, email="GAL@example.invalid"))
    assert [c["card_id"] for c in p["resident"]["known"]] == [eli["id"]]


def test_somebody_who_was_chosen_is_not_registered_twice(w):  # noqa: F811
    noam = w.g.cards["נועם חדש"]
    p = w.preview(next={"name": "נועם חדש", "phone": "050-000-0104", "contacts": [noam["id"]], "resident": {}})
    assert p["resident"]["action"] is None and not {c for c in codes(p["missing"]) if c.startswith("card_")}


def test_a_full_unit_is_said_before_the_save(w):  # noqa: F811
    w.g.put_settings({"pairing.phones_per_unit": 1})
    p = w.preview(**enter({}))
    assert p["resident"]["action"] is None and "card_full" in codes(p["missing"]), "Noam stays, and there is room for one"
    go(w, enter({}))
    assert cards(w) == []


def test_whoever_leaves_makes_room(w):  # noqa: F811
    w.g.put_settings({"pairing.phones_per_unit": 2})
    assert w.preview(**enter({}))["resident"]["action"] == "make", "Dana's telephone goes before the new card comes"
    go(w, enter({}))
    assert len(cards(w)) == 1


def test_a_business_gets_a_card_only_for_a_person_with_a_name(w):  # noqa: F811
    body = lambda resident: {"next": {"name": "ענבר דפוס בע״מ", "kind": "company", "phone": PHONE, "resident": resident}, "leaving": None}  # noqa: E731
    assert w.preview(**body({}))["resident"]["action"] is None
    p = w.preview(**body({"name": NEW}))
    assert (p["resident"]["action"], p["resident"]["name"]) == ("make", NEW)
    go(w, body({"name": NEW}))
    assert [c["role"] for c in cards(w)] == ["business"]


def test_a_whole_floor_is_one_card_with_all_its_units(w):  # noqa: F811
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with w.db.connection() as conn:
        more = store.create_unit(conn, floor_id=w.ids["floor3"], label="10", actor=SYSTEM)["id"]
    holder = w.customer("חברת הקומה", billing=False, holdings=[{"floor_id": w.ids["floor3"], "starts_on": "2026-01-01"}])
    body = {"holding_id": holder["holdings"][0]["id"], "starts_on": "2026-09-15", "next": {"name": NEW, "phone": PHONE, "resident": {}}}
    plan = w.ask("POST", w.url("/preview", holder), body)
    w.ask("POST", w.url("", holder), {**body, "plan": plan["plan"], "accept_missing": True, "client_request_id": uuid.uuid4().hex}, expect=201)
    [card] = cards(w)
    assert {card["unit_id"], *units(w, card["id"])} == {w.ids["a9"], more}


# ================================================================ another building

def test_a_card_in_another_building_is_mentioned_to_whoever_reads_it(w):  # noqa: F811
    p = w.preview(next={"name": NEW, "phone": PHONE_C, "resident": {}}, leaving=None)
    assert p["resident"]["action"] == "make" and [(c["name"], c["building_name"], c["can_link"]) for c in p["resident"]["known"]] == [("בינה כץ", "מגדל הדקל", False)]
    assert "card_elsewhere" in codes(p["notes"])
    bina = w.g.cards["בינה כץ"]["id"]
    w.preview(next={"name": NEW, "phone": PHONE_C, "resident": {"card_id": bina}}, leaving=None, expect=404)


def of_one_building(w) -> str:  # noqa: F811
    """She turns units over in building A only, and never sees a card of building B."""
    user = with_permissions(w, "tirza", ["energy.view", "energy.manage"], ["energy.bills"])
    w.g.bind(user, "tenants_manager", "building", w.ids["building"])
    return user


def test_a_telephone_of_a_hidden_building_is_answered_as_one_nobody_has(w):  # noqa: F811
    """The whole answer and the statements are the same, and the work of the database does not tell the two apart (the steps of its machine
    are counted, so that a busy computer changes nothing)."""
    from smplwise.rbac import Principal
    from smplwise.routers.customer_turnover import TurnoverIn
    from smplwise.services import customer_turnover, customers
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    user = of_one_building(w)
    body = {"next": {"name": NEW, "phone": PHONE, "email": "gal@example.invalid", "resident": {}}, "leaving": None}
    sent = TurnoverIn(**w.body(**body)).model_dump()

    def measured() -> tuple[dict, list[str], int]:
        steps, said = [0], []

        def step() -> int:
            steps[0] += 1
            return 0

        with w.db.connection(mode="read") as conn:
            reach = customers.Reach(conn, Principal(user_id=f"dev-{user}", username=user, display_name=user, source="dev"))
            conn.set_trace_callback(said.append)
            conn.set_progress_handler(step, 1)
            try:
                customer_turnover.preview(reach, w.g.settings, w.old["id"], sent)
            finally:
                conn.set_trace_callback(None)
                conn.set_progress_handler(None, 0)
        # who is allowed is asked at the second of the clock; two measurements on both sides of a second differ in it and in nothing else
        return w.preview(user=user, **body), [re.sub(r"(b\.expires_at > )'[^']*'", r"\1<now>", q) for q in said], steps[0]

    his = w.g.card("b1", "גל בבניין אחר", "050-000-0188")
    nobody = measured()
    with w.db.connection() as conn:  # the same building as before, but for the number on the card; his customer keeps a number of its own
        store.update_card(conn, his["id"], his["revision"], {"phone": PHONE}, actor=SYSTEM)
    hidden = measured()
    assert hidden[0] == nobody[0], "the same answer, with the same mark of the plan"
    assert hidden[1] == nobody[1], "the same statements"
    assert abs(hidden[2] - nobody[2]) <= nobody[2] * 0.01, (nobody[2], hidden[2])
    assert w.preview(**body)["resident"]["known"] != [], "whoever reads the other building is told"
    done = go(w, body, user=user)
    assert "גל בבניין אחר" not in json.dumps(done, ensure_ascii=False) and [c["unit_id"] for c in cards(w)] == [w.ids["a5"]]


def test_a_card_of_a_hidden_building_cannot_be_named(w):  # noqa: F811
    user, bina = of_one_building(w), w.g.cards["בינה כץ"]["id"]
    for card_id in (bina, "0" * 32):
        r = w.preview(user=user, next={"name": NEW, "phone": PHONE, "resident": {"card_id": card_id}}, leaving=None, expect=404)
        assert "בינה" not in json.dumps(r, ensure_ascii=False)


def test_whoever_may_not_keep_residents_makes_none_by_a_turnover(w):  # noqa: F811
    user = with_permissions(w, "omer", ["energy.view", "energy.manage"], ["energy.bills"])
    before = w.dump()
    r = w.preview(user=user, **enter({}), expect=403)
    assert PHONE not in json.dumps(r) and OLD not in json.dumps(r, ensure_ascii=False)
    assert {k: v for k, v in w.dump().items() if k.startswith("tenant_")} == {k: v for k, v in before.items() if k.startswith("tenant_")}


# ================================================================ the undo

def test_the_undo_erases_a_card_nobody_touched(w):  # noqa: F811
    before = w.state()
    done = go(w, enter({}))
    [card] = cards(w)
    left = w.undo(done)["not_restored"]
    row = w.g.rows("SELECT name, phone, phone_key, removed_at, purged_at FROM tenant_cards WHERE id = ?", card["id"])[0]
    assert cards(w) == [] and row["purged_at"] and (row["name"], row["phone"], row["phone_key"]) == ("", "", "")
    assert "card_kept" not in codes(left)
    now = w.state()
    assert {k: v for k, v in now.items() if k != "tenant_cards"} == {k: v for k, v in before.items() if k != "tenant_cards"}


@pytest.mark.parametrize("use", ["edited", "phone", "bills", "unit"])
def test_the_undo_leaves_a_card_somebody_used(w, use):  # noqa: F811
    done = go(w, enter({}))
    [card] = cards(w)
    if use == "edited":
        w.ask("PATCH", f"{API}/tenants/cards/{card['id']}", {"revision": card["revision"], "note": "מפתח נוסף אצל השומר"})
    elif use == "phone":
        w.g.pair(PHONE, client=w.g.public(net(62)))
    elif use == "bills":
        w.ask("POST", f"{URL}/{w.next_card(NEW)['id']}/contacts", {"card_id": card["id"], "sees_bills": True})
    else:
        w.ask("POST", f"{API}/tenants/cards/{card['id']}/units", {"revision": card["revision"], "unit_id": w.ids["a9"]})
    told = next(t for t in w.ask("GET", w.url())["items"] if t["id"] == done["id"])["undo"]
    assert told["possible"] and "card_kept" in codes(told["permanent"])
    assert "card_kept" in codes(w.undo(done)["not_restored"]) and [c["id"] for c in cards(w)] == [card["id"]]
    assert [c["card_id"] for c in w.next_card(NEW)["contacts"]] == [card["id"]], "and he stays the customer it belongs to"


def test_the_undo_of_a_customer_who_existed_leaves_him(w):  # noqa: F811
    """His only resident card was made by the turnover: erasing it does not take the customer away."""
    known = w.customer("רות אלמוג", billing=False, phone=PHONE)
    body = {"next": {"customer_id": known["id"], "resident": {}}, "leaving": None}
    done = go(w, body)
    assert len(cards(w, "רות אלמוג")) == 1
    w.undo(done)
    assert cards(w, "רות אלמוג") == [] and w.ask("GET", f"{URL}/{known['id']}")["name"] == "רות אלמוג"


def test_a_telephone_whose_app_is_connected_is_asked_about_as_well(w):  # noqa: F811
    """The app follows the telephone, so from the first day it would show the new place too: a second card of it is never made quietly."""
    eli = w.g.pair(PHONE_B, client=w.g.public(net(63)))
    w.g.session(eli)
    p = w.preview(next={"name": "אלי מזרחי", "phone": PHONE_B, "resident": {}}, leaving=None)
    assert p["resident"]["action"] is None and "card_same" in codes(p["missing"])


# ================================================================ the words

def test_the_sentences_have_both_languages_and_assume_no_gender():
    import re

    from smplwise import i18n
    from smplwise.services import turnover_card  # noqa: F401 - registers its texts

    texts = {k: v for k, v in i18n.CATALOGUE.items() if k.startswith("turnover_card.")}
    assert len(texts) == 8
    for key, said in texts.items():
        assert re.search(r"[A-Za-z]{3}", said["en"]) and not re.search(r"[\u0590-\u05ff]", said["en"]), key
        assert not re.search(r"\b(he|she|his|her|him)\b", said["en"], re.I), key


def test_the_log_names_nobody(w):  # noqa: F811
    done = go(w, enter({}))
    w.undo(done)
    rows = w.g.rows("SELECT action, details_json FROM audit_log WHERE action LIKE 'customers.turnover%' ORDER BY rowid")
    kept = w.g.rows("SELECT value FROM settings WHERE key LIKE 'customers.%'")
    assert json.loads(rows[0]["details_json"])["card"] == "make"
    assert [x for x in (NEW, PHONE, "972500000177") if x in json.dumps([rows, kept], ensure_ascii=False)] == []
