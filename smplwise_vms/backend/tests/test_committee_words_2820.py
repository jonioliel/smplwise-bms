"""COMMITTEE-WORDS-2820: a message of a committee member - who may mark it urgent, and the sender the residents read. Every name and number is invented."""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user
from tenants_gate_world import PHONE_A
from test_residents_page_2811 import HOME, MESSAGES, RESIDENTS, ask, give
from test_tenants_messages_2690 import body, feed, g, send  # noqa: F401 - `g` is the fixture

COMMITTEE_ROLE = ["tenants.view", "tenants.committee"]
SENDER_ROLE = ["tenants.view", "tenants.messages.send"]
BOTH = {"messages.urgent_by": "management_and_committee"}


def compose(g, user: str, building: str = "building") -> dict[str, Any]:  # noqa: F811
    status, said = ask(g, user, "GET", f"/tenants/messages/compose?building_id={g.ids[building]}")
    assert status == 200, said
    return said


def urgent(g, user: str, building: str = "building") -> int:  # noqa: F811
    return ask(g, user, "POST", "/tenants/messages/preview", body(g, building, urgent=True))[0]


def stored(g, message_id: str) -> str:  # noqa: F811
    [r] = g.rows("SELECT author_kind FROM tenant_messages WHERE id = ?", message_id)
    return str(r["author_kind"])


@pytest.mark.parametrize(("left", "may"), [([HOME], False), ([HOME, RESIDENTS], False), ([HOME, MESSAGES], True), (None, True)],
                         ids=["home", "residents", "messages", "every page"])
def test_the_committee_marks_urgent_where_its_role_has_the_page_of_the_messages(g, left, may):  # noqa: F811
    g.put_settings(values=BOTH)
    give(g, "noga", "committee", COMMITTEE_ROLE, open=left)
    give(g, "noga", "sender", SENDER_ROLE)
    assert compose(g, "noga")["may_urgent"] is may
    assert urgent(g, "noga") == (200 if may else 403)


def test_the_setting_and_the_permission_decide(g):  # noqa: F811
    give(g, "noga", "committee", COMMITTEE_ROLE)
    give(g, "noga", "sender", SENDER_ROLE)
    assert urgent(g, "noga") == 403, "the management only"
    give(g, "dana", "committee, home only", COMMITTEE_ROLE, open=[HOME])
    give(g, "dana", "urgent sender", [*SENDER_ROLE, "tenants.messages.urgent"])
    assert urgent(g, "dana") == 200, "the permission itself"


def test_urgent_follows_the_role_of_that_building(g):  # noqa: F811
    """A committee role of A without the page of the messages, and the committee of B with every page: urgent in B only."""
    g.put_settings(values=BOTH)
    give(g, "noga", "committee of A", COMMITTEE_ROLE, open=[HOME, RESIDENTS])
    give(g, "noga", "sender in A", SENDER_ROLE)
    g.bind("noga", "tenants_committee", "building", g.ids["building_b"])
    assert (urgent(g, "noga"), urgent(g, "noga", "building_b")) == (403, 200)


@pytest.mark.parametrize("left", [[HOME], [HOME, RESIDENTS], [HOME, MESSAGES], None], ids=["home", "residents", "messages", "every page"])
def test_the_sender_is_the_committee_whatever_pages_its_role_has(g, left):  # noqa: F811
    phone = g.pair(PHONE_A)
    g.session(phone)
    give(g, "noga", "committee", COMMITTEE_ROLE, open=left)
    give(g, "noga", "sender", SENDER_ROLE)
    assert compose(g, "noga")["author"] == "committee"
    sent = send(g, headers=as_user("noga"))["message"]
    assert (sent["author"], stored(g, sent["id"])) == ("committee", "committee")
    assert [m["author"] for m in feed(g, phone)] == ["committee"]


def test_the_management_stays_the_management(g):  # noqa: F811
    give(g, "noga", "sender", SENDER_ROLE)
    assert compose(g, "noga")["author"] == "management"
    give(g, "dana", "committee, home only", COMMITTEE_ROLE, open=[HOME])
    give(g, "dana", "manager", [*SENDER_ROLE, "tenants.manage"])
    assert compose(g, "dana")["author"] == "management"


def test_a_manager_without_the_pages_of_the_management_writes_as_the_committee(g):  # noqa: F811
    give(g, "dana", "committee", COMMITTEE_ROLE)
    give(g, "dana", "manager, home only", ["tenants.view", "tenants.manage"], open=[HOME])
    give(g, "dana", "sender", SENDER_ROLE)
    assert compose(g, "dana")["author"] == "committee"


def test_a_message_keeps_the_sender_it_was_sent_with(g):  # noqa: F811
    phone = g.pair(PHONE_A)
    g.session(phone)
    give(g, "noga", "sender", SENDER_ROLE)
    old = send(g, headers=as_user("noga"))["message"]["id"]
    give(g, "noga", "committee", COMMITTEE_ROLE, open=[HOME])
    new = send(g, headers=as_user("noga"), title="ניקיון הלובי")["message"]["id"]
    assert (stored(g, old), stored(g, new)) == ("management", "committee")
    status, said = ask(g, "noga", "GET", f"/tenants/messages/{old}")
    assert (status, said["message"]["author"]) == (200, "management")
    assert {m["id"]: m["author"] for m in feed(g, phone)} == {old: "management", new: "committee"}
