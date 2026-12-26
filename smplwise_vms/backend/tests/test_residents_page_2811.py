"""RESIDENTS-PAGE-2811: what the residents' page shows a committee member - by the settings of the committee, whatever other pages are open to him
(PAGE-ACCESS-2770). Every name and number is invented."""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user
from tenants_gate_world import API, build_gate
from test_customer_doors_2780 import role
from test_page_access_2770 import _choose

from smplwise.services import page_routes
from smplwise.services.rbac_admin import SENSITIVE

RESIDENTS, PAYMENTS, MESSAGES, HOME = "#/tenants/residents", "#/tenants/payments", "#/tenants/messages", "#/home"
DOCUMENTS = "#/tenants/documents"  # TENANT-DOCUMENTS-2820: what a committee member sees and changes there asks for the permission of the committee
WIDE = ["tenants.view", "tenants.committee", "tenants.file", "tenants.file.export", "tenants.reveal"]
PEOPLE = ("kobi", "tami", "dual")
LEVELS = ("basic", "with_payments", "full")


@pytest.fixture()
def g(settings, monkeypatch):
    """Of building A: kobi, a member of the committee; tami, its treasurer; dual, a member whose role has the full files, exports and reveals too."""
    world = build_gate(settings, monkeypatch)
    here = ("building", world.ids["building"])
    world.bind("kobi", "tenants_committee", *here)
    world.bind("tami", "tenants_treasurer", *here)
    role(world, "dual", [p for p in WIDE if p not in SENSITIVE], [p for p in WIDE if p in SENSITIVE], here)
    return world


def limit(g, how: str, *pages: str) -> None:
    """Everybody is left with these pages and the home page: by a choice of his own, or by the choice of his role."""
    for user in PEOPLE:
        sid = f"dev-{user}"
        [r] = g.rows("SELECT role_id FROM bindings WHERE subject_id = ? AND revoked_at IS NULL", sid)
        _choose(g.settings, how, sid if how == "user" else r["role_id"], mode="only", open=[HOME, *pages])


def ask(g, user: str, method: str, path: str, body: Any = None) -> tuple[int, Any]:
    r = g.c.request(method, API + path, json=body, headers=as_user(user))
    kind = r.headers.get("content-type", "")
    said = r.json() if "json" in kind else r.text
    return r.status_code, said if r.status_code == 200 else said.get("code") if isinstance(said, dict) else said


def seen(g, user: str) -> dict[str, tuple[int, Any]]:
    """What the residents' page answers him: the lists, the card, the two files with every part, and the three buttons."""
    b, unit, card = g.ids["building"], g.ids["a5"], g.cards["דנה לוי"]["id"]
    out = {p: ask(g, user, "GET", p) for p in (f"/tenants/buildings/{b}/structure", f"/tenants/buildings/{b}/residents", f"/tenants/units/{unit}/cards", f"/tenants/cards/{card}",
                                               f"/tenants/cards/{card}/file", f"/tenants/units/{unit}/file")}
    out |= {f"{p}/{part}": ask(g, user, "GET", f"{p}/{part}") for p in (f"/tenants/cards/{card}/file", f"/tenants/units/{unit}/file")
            for part in ("details", "inquiries", "access", "payments", "messages")}
    out["export"] = ask(g, user, "GET", f"/tenants/cards/{card}/file/export")[0], None
    out["hidden"] = ask(g, user, "POST", f"/tenants/cards/{card}/file/reveal", {"value": "code"})[0], None
    out["phone"] = ask(g, user, "POST", f"/tenants/cards/{card}/phone/reveal")
    return out


def without_payments(answers: dict[str, tuple[int, Any]]) -> dict[str, tuple[int, Any]]:
    """The same answers, to somebody who may not see who paid."""
    out = {}
    for key, (status, said) in answers.items():
        if key.endswith("/payments"):
            continue
        if isinstance(said, dict) and "parts" in said:
            said = {**said, "parts": [p for p in said["parts"] if p["id"] != "payments"]}
        out[key] = (status, said)
    return out


def file_answer(g, answers: dict[str, tuple[int, Any]]) -> tuple[int, Any]:
    return answers[f"/tenants/cards/{g.cards['דנה לוי']['id']}/file"]


@pytest.mark.parametrize("how", ["user", "role"])
@pytest.mark.parametrize("level", LEVELS)
def test_the_page_answers_the_same_with_every_page_open_and_alone(g, level, how):
    """Who paid belongs to the page of the payments."""
    g.put_settings(values={"committee.file": level, "committee.payments": "chair_treasurer"})
    before = {u: seen(g, u) for u in PEOPLE}
    limit(g, how, RESIDENTS)
    after = {u: seen(g, u) for u in PEOPLE}
    for u in PEOPLE:
        old, new = without_payments(before[u]), without_payments(after[u])
        assert {k: (old[k], new[k]) for k in old if old[k] != new[k]} == {}, (u, level)
        wide = u == "dual" and level != "basic"  # `tenants.file` counts from `with_payments` on
        assert file_answer(g, after[u])[1]["level"] == ("full" if wide else level), u
        assert after[u]["export"][0] == (404 if u == "dual" else 403) and after[u]["hidden"][0] == 404, f"{u}: the exports and the hidden values are the management's"
        assert after[u]["phone"][0] == 200, f"{u}: the committee sees the numbers here"


@pytest.mark.parametrize("how", ["user", "role"])
def test_the_numbers_stay_hidden_where_the_committee_does_not_see_them(g, how):
    g.put_settings(values={"committee.phones": False})
    limit(g, how, RESIDENTS)
    for u in PEOPLE:
        assert seen(g, u)["phone"] == (404, "not_found"), u


@pytest.mark.parametrize("how", ["user", "role"])
def test_who_paid_is_shown_while_the_page_of_the_payments_is_open(g, how):
    g.put_settings(values={"committee.file": "with_payments", "committee.payments": "committee"})
    card = g.cards["דנה לוי"]["id"]
    for u in PEOPLE:
        assert ask(g, u, "GET", f"/tenants/cards/{card}/file/payments")[0] == 200, f"{u}: every page is open"
    limit(g, how, RESIDENTS)
    for u in PEOPLE:
        answers = seen(g, u)
        assert "payments" not in [p["id"] for p in file_answer(g, answers)[1]["parts"]] and answers[f"/tenants/cards/{card}/file/payments"][0] == 404, u
    limit(g, how, RESIDENTS, PAYMENTS)
    for u in PEOPLE:
        assert ask(g, u, "GET", f"/tenants/cards/{card}/file/payments")[0] == 200, f"{u}: its page is open"


@pytest.mark.parametrize("how", ["user", "role"])
def test_no_page_and_no_other_action_opens(g, how):
    """The permission is asked by the menu for the page of the payments: it stays closed, with the messages and everything else."""
    limit(g, how, RESIDENTS)
    b = g.ids["building"]
    for u in PEOPLE:
        me = g.c.get(f"{API}/me", headers=as_user(u)).json()
        assert me["page_access"]["open"] == [HOME, RESIDENTS], u
        for method, path, body in (("GET", f"/tenants/charges?building_id={b}", None), ("GET", f"/tenants/messages?building_id={b}", None), ("POST", "/tenants/messages", {}),
                                   ("GET", f"/tenants/inquiries?building_id={b}", None), ("GET", f"/tenants/committee?building_id={b}", None)):
            assert ask(g, u, method, path, body) == (403, "page_closed"), (u, method, path)


def give(g, user: str, name: str, permissions: list[str], building: str = "building", open: list[str] | None = None) -> None:  # noqa: A002
    """One more role of this person, in this building; `open`: the only pages this role leaves him (None = every page)."""
    r = g.c.post(f"{API}/access/roles", json={"name": name, "permissions": [p for p in permissions if p not in SENSITIVE], "sensitive": [p for p in permissions if p in SENSITIVE]})
    assert r.status_code == 201, r.text
    g.bind(user, r.json()["id"], "building", g.ids[building])
    if open is not None:
        _choose(g.settings, "role", r.json()["id"], mode="only", open=open)


@pytest.mark.parametrize("level", LEVELS)
@pytest.mark.parametrize("left", [[HOME], [HOME, RESIDENTS], None], ids=["home", "residents", "every page"])
def test_a_committee_member_with_a_second_role_is_bound_by_the_settings(g, left, level):
    """The second role gives the files, and has no limit; whichever pages the role of the committee leaves, the settings of the committee hold."""
    g.put_settings(values={"committee.file": level, "committee.payments": "nobody"})
    give(g, "noga", "committee", ["tenants.view", "tenants.committee"], open=left)
    give(g, "noga", "files", ["tenants.view", "tenants.file", "tenants.file.export", "tenants.reveal", "tenants.payments.view"])
    answers = seen(g, "noga")
    said = file_answer(g, answers)[1]
    assert said["level"] == ("basic" if level == "basic" else "full")  # `tenants.file` counts from `with_payments` on, as in one role
    assert said["can"]["export"] is False and said["can"]["reveal"] is False and "payments" not in [p["id"] for p in said["parts"]]
    assert (answers["export"][0], answers["hidden"][0]) == (404, 404)


@pytest.mark.parametrize("level", LEVELS)
def test_what_the_committee_is_given_needs_one_of_its_pages(g, level):
    """The second role opens the page of the residents and gives no file and no numbers; the role of the committee leaves the home page only."""
    g.put_settings(values={"committee.file": level, "committee.payments": "committee"})
    give(g, "noga", "committee", ["tenants.view", "tenants.committee"], open=[HOME])
    give(g, "noga", "names", ["tenants.view"])
    card = g.cards["דנה לוי"]["id"]
    assert ask(g, "noga", "GET", f"/tenants/cards/{card}")[0] == 200
    assert ask(g, "noga", "GET", f"/tenants/cards/{card}/file")[0] == 403 and ask(g, "noga", "GET", f"/tenants/units/{g.ids['a5']}/file")[0] == 403
    assert ask(g, "noga", "POST", f"/tenants/cards/{card}/phone/reveal")[0] == 404


def test_the_payments_of_a_building_follow_the_role_of_that_building(g):
    """A committee member of A whose role leaves the residents' page, and the treasurer of B with every page: who paid is shown in B only."""
    g.put_settings(values={"committee.file": "with_payments", "committee.payments": "committee"})
    give(g, "noga", "committee of A", ["tenants.view", "tenants.committee"], open=[HOME, RESIDENTS])
    g.bind("noga", "tenants_treasurer", "building", g.ids["building_b"])
    for name, shown in (("דנה לוי", False), ("בינה כץ", True)):
        card = g.cards[name]["id"]
        status, said = ask(g, "noga", "GET", f"/tenants/cards/{card}/file")
        assert status == 200 and ("payments" in [p["id"] for p in said["parts"]]) is shown, name
        assert ask(g, "noga", "GET", f"/tenants/cards/{card}/file/payments")[0] == (200 if shown else 404), name
    give(g, "noga", "second committee of A", ["tenants.view", "tenants.committee"])
    assert ask(g, "noga", "GET", f"/tenants/cards/{g.cards['דנה לוי']['id']}/file/payments")[0] == 200, "another role of A leaves the page open"


def test_the_pages_of_the_committee_permission():
    assert page_routes.catalogue().owners["tenants.committee"] == {RESIDENTS, PAYMENTS, MESSAGES, DOCUMENTS}
