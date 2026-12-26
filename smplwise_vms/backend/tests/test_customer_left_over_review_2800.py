"""Review of CUSTOMER-ERASE-NUMBER-2800 (services/customer_left_over.py): a detail that went does not come back with any backup, what the office wrote
for who is there now stays through a restore and the one after it, what stays is the word of who may say it (the log has it without the
detail), and nothing of a bill is touched. Every name and number is invented."""
from __future__ import annotations

import itertools
import json

import pytest
from test_customer_erase_number_2800 import DANA, HERS, HIS, ORI, PLACE, TAX, asked, backed_up, change, long_ago, neighbour, nobody_knows, of_dana, says
from test_customer_restore_2790 import restore, rows
from test_customer_turnover_2780 import w  # noqa: F401 - Dana with an electricity account and an issued bill
from test_customers_2780 import PHONE_A, ask, before_the_switch, erase, g  # noqa: F401 - the customers' world
from test_restore_erased_2790 import about

WORDS = (DANA, "0500000101", "050-000-0101", "972500000101", HERS, TAX)
GIL = "גיל לוי"


def with_gil(g) -> tuple[dict, str]:  # noqa: F811
    """Dana's customer under another name, with somebody else in it."""
    gil = before_the_switch(g, lambda: g.card("a5", GIL, "050-000-0188"))["id"]
    made = nobody_knows(g)
    ask(g, "POST", f"/{made['id']}/contacts", {"card_id": gil})
    return made, gil


@pytest.mark.parametrize("modes", list(itertools.product(("merge", "replace"), repeat=2)), ids="-".join)
@pytest.mark.parametrize("when", ["under her name", "under another name", "after the erasure"])
def test_a_detail_that_went_does_not_come_back(g, when, modes):  # noqa: F811
    paths = {}
    made = of_dana(g)
    paths["under her name"] = backed_up(g)
    change(g, made, name=ORI)
    with g.db.connection() as conn:  # the log is kept for a time only
        conn.execute("DELETE FROM audit_log")
    long_ago(g)
    paths["under another name"] = backed_up(g)
    erase(g, g.cards[DANA]["id"])
    paths["after the erasure"] = backed_up(g)
    assert asked(g, made) == ["email", "tax_id", "address"]
    change(g, made, email="", tax_id="", address="")
    assert about(g, *WORDS) == set() and says(g) == [(ORI, "", "", "", "")]
    for mode in modes:
        restore(g, paths[when], mode)
        assert about(g, *WORDS) == set() and PLACE not in [r[4] for r in says(g)], mode


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_a_detail_that_went_by_the_log_does_not_come_back(g, mode):  # noqa: F811
    """The log says that they were typed for her, so nobody was asked."""
    made = of_dana(g)
    change(g, made, name=ORI)
    path = backed_up(g)
    erase(g, g.cards[DANA]["id"])
    assert asked(g, made) == [] and about(g, *WORDS) == set() and says(g) == [(ORI, "", "", "", "")]
    for _ in range(2):
        restore(g, path, mode)
        assert about(g, *WORDS) == set() and says(g) == [(ORI, "", "", "", "")]


def test_what_stays_is_the_word_of_who_may_say_it_and_the_log_has_no_detail(g):  # noqa: F811
    made = nobody_knows(g)
    erase(g, g.cards[DANA]["id"])
    g.bind("rina", "tenants_manager", "building", g.ids["building"])
    g.bind("yael", "tenants_committee", "building", g.ids["building"])
    now = ask(g, "GET", f"/{made['id']}")["revision"]
    for user, saved in (("rina", {"tax_id": TAX}), ("rina", {"address": PLACE}), ("yael", {"email": HERS})):
        ask(g, "PATCH", f"/{made['id']}", {"revision": now, **saved}, user=user, expect=403)
    change(g, made, name="אורי כהן לוי")
    assert asked(g, made) == ["email", "tax_id", "address"], "another detail was saved, and nobody said anything of these"
    ask(g, "PATCH", f"/{made['id']}", {"revision": ask(g, "GET", f"/{made['id']}")["revision"], "email": HERS}, user="rina")
    assert asked(g, made) == ["tax_id", "address"]
    said = rows(g, "SELECT actor_user_id, details_json FROM audit_log WHERE action = 'customers.update' AND decision = 'allowed' ORDER BY id")[-1]
    assert said[0] and json.loads(said[1])["fields"] == ["email"]
    log = json.dumps([rows(g, "SELECT * FROM audit_log"), rows(g, "SELECT * FROM settings"), rows(g, "SELECT * FROM tenant_activity")], ensure_ascii=False)
    assert not [x for x in (HERS, TAX, PHONE_A, PLACE) if x in log]


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_a_restore_that_was_a_mistake_and_the_newest_one_after_it_keep_the_new_detail(g, mode):  # noqa: F811
    """The backup from before the customer was a mistake, so the newest one is restored after it: the mail that the office wrote for Ori is there."""
    empty = backed_up(g)
    made = nobody_knows(g)
    long_ago(g)
    erase(g, g.cards[DANA]["id"])
    change(g, made, email=HIS, tax_id="", address=PLACE)
    newest = backed_up(g)
    restore(g, empty)
    assert says(g) == []
    restore(g, newest, mode)
    assert says(g) == [(ORI, "", HIS, "", PLACE)] and asked(g, made) == []


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_a_decision_outlives_a_restore_that_has_no_customer(g, mode):  # noqa: F811
    """After the mistake an older one is restored, from before the decision: what was cleared does not come back with it."""
    empty = backed_up(g)
    made = nobody_knows(g)
    long_ago(g)
    older = backed_up(g)
    erase(g, g.cards[DANA]["id"])
    change(g, made, email=HERS, tax_id="", address="")
    restore(g, empty)
    for _ in range(2):
        restore(g, older, mode)
        assert says(g) == [(ORI, "", HERS, "", "")] and asked(g, made) == []


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_the_newest_backup_twice_keeps_the_new_detail(g, mode):  # noqa: F811
    made = nobody_knows(g)
    long_ago(g)
    erase(g, g.cards[DANA]["id"])
    change(g, made, email=HIS, tax_id="", address="")
    newest = backed_up(g)
    for _ in range(2):
        restore(g, newest, mode)
        assert says(g) == [(ORI, "", HIS, "", "")] and asked(g, made) == []


def test_a_detail_that_was_kept_and_then_changed_does_not_ask_and_does_not_come_back(g):  # noqa: F811
    made = nobody_knows(g)
    long_ago(g)
    erase(g, g.cards[DANA]["id"])
    older = backed_up(g)
    change(g, made, email=HERS, address=PLACE)
    change(g, made, email=HIS)
    change(g, made, tax_id=TAX)
    restore(g, older)
    assert asked(g, made) == [] and says(g) == [(ORI, "", "", TAX, PLACE)], "the last word on the mail: another one"


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_two_who_were_erased_from_one_customer_and_the_office_is_not_asked_again(g, mode):  # noqa: F811
    """Dana and a neighbour were in it; both were erased, and then the office kept the mail and emptied the rest."""
    ori = neighbour(g, "050-000-0189")
    made, gil = with_gil(g)
    ask(g, "POST", f"/{made['id']}/contacts", {"card_id": ori})
    long_ago(g)
    older = backed_up(g)
    for card in (g.cards[DANA]["id"], gil):
        erase(g, card)
    assert asked(g, made) == ["email", "tax_id", "address"]
    change(g, made, email=HERS, tax_id="", address="")
    left = says(g)
    for _ in range(2):
        restore(g, older, mode)
        assert asked(g, made) == [] and says(g) == left


@pytest.mark.parametrize("second", ["cleared, merge", "cleared, replace", "still asked about"])
def test_a_detail_that_is_asked_about_after_each_of_two_who_were_erased(g, second):  # noqa: F811
    """Dana's mail was cleared and Gil's was written; then Gil was erased, and the mail is asked about again. A backup from between the two
    has Gil's, and one from before both has Dana's: neither comes back once it was cleared."""
    made, gil = with_gil(g)
    ask(g, "POST", f"/{made['id']}/contacts", {"card_id": neighbour(g, "050-000-0189")})
    long_ago(g)
    before = backed_up(g)
    erase(g, g.cards[DANA]["id"])
    change(g, made, email="gil@example.com", tax_id="", address="")
    with g.db.connection() as conn:
        conn.execute("DELETE FROM audit_log")
    long_ago(g)
    between = backed_up(g)
    erase(g, gil)
    assert asked(g, made) == ["email"]
    if second != "still asked about":
        change(g, made, email="")
        restore(g, between, second.split()[1])
        assert asked(g, made) == [] and says(g)[0][2] == ""
    restore(g, before, "replace")
    assert says(g)[0][2] == "" and asked(g, made) == []


BILLS = ("energy_bills", "water_bills", "energy_customers", "energy_accounts", "water_accounts")


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_nothing_of_a_bill_is_touched(w, mode):  # noqa: F811
    """Dana has a bill that was issued, and a private customer of another name still has her number."""
    other = w.customer("אורי כהן", billing=False, not_same=[w.old["id"]], phone=PHONE_A, email=HERS, holdings=[{"unit_id": w.g.ids["a9"], "starts_on": "2026-01-01"}])
    change(w.g, other, name="אורי לוי")

    def bills() -> dict:
        return {t: rows(w.g, f"SELECT * FROM {t} ORDER BY id") for t in BILLS}

    was, path = bills(), backed_up(w.g)
    assert was["energy_bills"]
    erase(w.g, w.g.cards[DANA]["id"])
    assert rows(w.g, "SELECT phone FROM customers WHERE id = ?", other["id"]) == [("",)]
    assert bills() == was
    for _ in range(2):
        restore(w.g, path, mode)
        assert bills() == was
