"""CUSTOMER-NEW-SPEC-2850: what the form of a new resident card is told about the customer the unit has already. The form draws one line for him, or
two choices when this person may also put another customer in his place (`turns`): he is in the answer in both, whatever day was typed."""
from __future__ import annotations

import pytest

from test_customer_doors_2780 import FIRST, g, look, person, role  # noqa: F401 (the world of the doors)


@pytest.mark.parametrize("day", [None, "2026-12-01", "2026-12-22", FIRST, "2027-06-01"])
@pytest.mark.parametrize(("who", "turns"), [("residents", False), ("administrator", True)])
def test_the_customer_of_the_unit_is_always_told_to_the_form(g, who, turns, day):  # noqa: F811
    first = person(g, "a6", "Noa Bareket", details={"lives_from": "2026-11-01"}, kind="person")
    role(g, "rita", ["tenants.view", "tenants.manage"])
    user = "rita" if who == "residents" else None
    for name in ("", "Omer Bareket"):
        got = look(g, "residents", user, name=name, phone="", unit_id=g.ids["a6"], **({"lives_from": day} if day else {}), customer={})
        assert [(c["id"], c["name"], c["turns"]) for c in got["customers"]] == [(first["customer"]["id"], "Noa Bareket", turns)]
        assert got["more"] is False and "customer" not in got["makes"]
    joined = person(g, "a6", "Omer Bareket", user=user, details={"lives_from": day})
    assert joined["customer"]["id"] == first["customer"]["id"], "saved as the form said"
