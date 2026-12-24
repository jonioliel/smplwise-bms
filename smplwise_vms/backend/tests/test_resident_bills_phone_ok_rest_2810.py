"""RESIDENT-BILLS-PHONE-OK-REST-2810 (docs/changes/RESIDENT-BILLS-PHONE-OK-REST-2810.md): what a screen is told, so that it offers no button
that the server refuses and asks for nothing that is not this person's to read. World: tests/resident_bills_world.py; every name and number is
invented."""
from __future__ import annotations

from resident_bills_world import DANA, OCT
from test_customer_doors_2780 import role
from test_resident_bills_new_number_2800 import NEW, noa, on_the_card, renew, say, w  # noqa: F401 - the fixtures of that file

from smplwise.wire.tenants import TenantCardDetail


def watched(w, headers=None) -> dict:  # noqa: F811
    """The week of the new number, as the card tells it to this person."""
    card = w.api("GET", f"/tenants/cards/{w.g.cards[DANA]['id']}", None, 200, headers)["card"]
    assert TenantCardDetail.model_validate(card).number_watch.model_dump(mode="json", exclude_unset=True) == card["number_watch"]
    return card["number_watch"]


def test_in_the_week_the_card_says_who_may_not_open_what_was_closed(w, noa):  # noqa: F811
    """Any other manager confirms a new number. After that was taken back only whoever keeps the bills does, and the card says so before the
    button is pressed; when it is confirmed again nothing is closed."""
    w.bill(DANA, OCT)
    renew(w, noa, at=None)
    gil = w.g.bind("gil", "tenants_manager")
    assert "closed" not in watched(w, gil) and "closed" not in watched(w)
    say(w, "confirm")
    assert "closed" not in watched(w, gil)
    say(w, "withdraw")
    assert watched(w, gil)["closed"] is True and on_the_card(w, gil) == (409, "tenants_same_person_bills_office")
    assert "closed" not in watched(w), "who keeps the bills has the button"
    assert on_the_card(w) == (200, None)
    now = watched(w, gil)
    assert now["same_person_at"] and "closed" not in now


def test_a_customers_card_says_which_of_his_people_are_only_read(w, noa):  # noqa: F811
    """mira keeps the bills, reads the residents everywhere and manages them in the other building only. The server refuses to tell her whose number it
    is, and writes the refusal in the audit log; so the card tells the screen not to ask."""
    renew(w, noa)
    role(w.g, "mira", ["tenants.view", "energy.view"], ["energy.bills"])
    mira = w.g.bind("mira", "tenants_manager", "building", w.g.ids["building_b"])
    path = f"/customers/{w.customers[DANA]['id']}"

    def only_read(headers=None) -> list:
        """What is said of each person of the customer: she and whoever lives with her, both of the same building."""
        people = w.api("GET", path, None, 200, headers)["contacts"]
        assert w.g.cards[DANA]["id"] in {p["card_id"] for p in people} and len(people) == 2
        return [p.get("read_only") for p in people]

    assert only_read(mira) == [True, True]
    w.api("GET", f"{NEW}/{w.g.cards[DANA]['id']}", None, 403, mira)
    assert only_read() == [None, None]
    w.g.bind("mira", "tenants_manager", "building", w.g.ids["building"])
    assert only_read(mira) == [None, None]
    w.api("GET", f"{NEW}/{w.g.cards[DANA]['id']}", None, 200, mira)
