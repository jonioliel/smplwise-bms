"""CUSTOMER-ROLE-BUILDING-2810 (docs/changes/CUSTOMER-ROLE-BUILDING-2810.md): the role "customer management" of one building, route by route.

`HOW` says for every route the role opens (`OPENS` of test_customer_role_2800, which itself fails on a route nobody decided) how it keeps to
the building. A route that is opened and is not here fails. Then every read of the whole application - the residents, the reports, the
exports, the searches, the log - is asked by a holder of one building with the ids of the other one; and what a mix of permissions opens is
compared with a table written by hand. Every name, number and reading is invented."""
from __future__ import annotations

import datetime as dt
import json
import re

import pytest
from conftest import as_user
from customer_role_world import API, FAMILIES, NOTHING, routes
from energy_billing_world import utc
from fastapi.testclient import TestClient
from test_customer_role_2800 import OPENS
from test_customer_role_building_2800 import BINA, BOTH, OF_B, OREN, hidden, person, two  # noqa: F401 (the world: building A, building B, a customer of both)
from test_customer_turnover_2780 import AUG1, AUGUST, NEW, NOW, OLD, URL, WATER, codes, w, water  # noqa: F401
from test_page_routes_2770 import app_routes

THING = "what the path names is of her building, or is nowhere"
PART = "lists, counts and sums are of her building alone"
SENT = "what is sent names her building alone, and an id of another one is an id of nothing"
WHOLE = "for whoever keeps every part of this customer"
ALL = "one for the whole installation, and says nothing of a customer"

HOW: dict[str, tuple[str, ...]] = {
    # ---------------------------------------------------------------- the customers
    "GET /customers": (PART,), "POST /customers": (SENT,), "GET /customers/{customer_id}": (THING, PART), "PATCH /customers/{customer_id}": (THING, WHOLE),
    "GET /customers/overview": (PART,), "GET /customers/units/{unit_id}": (THING, PART), "GET /customers/{customer_id}/parts": (THING, PART),
    "GET /customers/account-choices": (PART,), "POST /customers/preview": (SENT,),
    "GET /customers/suggestions": (PART,), "POST /customers/suggestions": (SENT,),
    "POST /customers/{customer_id}/billing": (THING, WHOLE), "POST /customers/{customer_id}/separate": (THING, WHOLE),
    "POST /customers/{customer_id}/holdings": (THING, SENT), "PATCH /customers/{customer_id}/holdings/{holding_id}": (THING, WHOLE),
    "POST /customers/{customer_id}/contacts": (THING, SENT), "DELETE /customers/{customer_id}/contacts/{card_id}": (THING, SENT),
    "GET /customers/{customer_id}/turnovers": (THING, PART), "POST /customers/{customer_id}/turnovers/preview": (THING, SENT),
    "POST /customers/{customer_id}/turnovers": (THING, SENT), "POST /customers/{customer_id}/turnovers/{turnover_id}/undo": (THING,),
    "GET /customers/{customer_id}/resident-view": (THING, WHOLE), "GET /customers/{customer_id}/resident-view/{card_id}": (THING, WHOLE),
    # ---------------------------------------------------------------- the electricity
    "GET /energy/customers": (PART,), "GET /energy/customers/{cid}": (THING, PART), "GET /energy/customers/next-number": (ALL,),
    "POST /energy/customers": (SENT,), "PATCH /energy/customers/{cid}": (THING, WHOLE),
    "GET /energy/accounts": (PART,), "GET /energy/accounts/{aid}": (THING,), "GET /energy/accounts/{aid}/periods": (THING,),
    "GET /energy/accounts/{aid}/history": (THING,), "GET /energy/accounts/{aid}/status": (THING,),
    "POST /energy/accounts": (SENT,), "PATCH /energy/accounts/{aid}": (THING, SENT),
    "POST /energy/formula/check": (SENT,), "POST /energy/formula/preset": (SENT,),
    "GET /energy/accounts/{aid}/bills": (THING,), "POST /energy/accounts/{aid}/bills": (THING,),
    "GET /energy/bills": (PART,), "GET /energy/bills/state": (PART,), "GET /energy/bills/not-made": (PART,), "GET /energy/bills/{bid}": (THING,), "GET /energy/bills/{bid}/events": (THING,),
    "GET /energy/bills/{bid}/pdf": (THING,), "POST /energy/bills/{bid}/recalculate": (THING,), "DELETE /energy/bills/{bid}": (THING,),
    "POST /energy/bills/{bid}/issue": (THING,), "POST /energy/bills/{bid}/sent": (THING,),
    "GET /energy/bills/{bid}/before-issue": (THING, PART), "POST /energy/bills/{bid}/jumps": (THING,), "POST /energy/bills/{bid}/jumps/preview": (THING,),
    "GET /energy/billing-settings/logo": (ALL,),
    # ---------------------------------------------------------------- the water
    "GET /infra/water/status": (ALL,),
    "GET /infra/water/customers": (PART,), "GET /infra/water/customers/{cid}": (THING, PART), "GET /infra/water/customers/next-number": (ALL,),
    "POST /infra/water/customers": (SENT,), "PATCH /infra/water/customers/{cid}": (THING, WHOLE),
    "GET /infra/water/accounts": (PART,), "GET /infra/water/accounts/{aid}": (THING,), "GET /infra/water/accounts/{aid}/status": (THING,),
    "GET /infra/water/accounts/{aid}/history": (THING,), "POST /infra/water/accounts": (SENT,), "PATCH /infra/water/accounts/{aid}": (THING, SENT),
    "POST /infra/water/formula/preset": (SENT,),
    "GET /infra/water/accounts/{aid}/bills": (THING,), "POST /infra/water/accounts/{aid}/bills": (THING,), "GET /infra/water/bills": (PART,), "GET /infra/water/bills/not-made": (PART,),
    "GET /infra/water/bills/{bid}": (THING,), "GET /infra/water/bills/{bid}/events": (THING,), "GET /infra/water/bills/{bid}/pdf": (THING,),
    "POST /infra/water/bills/{bid}/recalculate": (THING,), "DELETE /infra/water/bills/{bid}": (THING,), "POST /infra/water/bills/{bid}/issue": (THING,),
    "POST /infra/water/bills/{bid}/sent": (THING,),
    "GET /infra/water/bills/{bid}/before-issue": (THING, PART), "POST /infra/water/bills/{bid}/jumps": (THING,), "POST /infra/water/bills/{bid}/jumps/preview": (THING,),
}


def own(w, name: str, *gifts: tuple[tuple[str, ...], tuple[str, ...], str]) -> str:  # noqa: F811
    """An own role for each of `gifts`: the permissions, the sensitive ones, and where (a building's key, or "" for the installation)."""
    w.c.get(f"{API}/me", headers=as_user(name))
    for n, (plain, sensitive, where) in enumerate(gifts):
        made = w.ask("POST", f"{API}/access/roles", {"name": f"role {name} {n}", "permissions": list(plain), "sensitive": list(sensitive)}, expect=201)
        w.g.bind(name, made["id"], *(("building", w.ids[where]) if where else ("installation", "*")))
    return name


# ================================================================ every route of the three families

def test_every_open_route_says_how_it_keeps_to_a_building():
    opened = {r for r, opens in OPENS.items() if opens}
    assert opened - set(HOW) == set(), "a route the role opens: say here how it keeps to one building, or close it"
    assert set(HOW) - opened == set(), "a route the role does not open any more"
    assert {r for r, how in HOW.items() if ("{" in r) is not (THING in how)} == set(), "an id in the path is always asked about"


def test_every_route_with_an_id_is_asked_with_what_is_hidden(two, water):  # noqa: F811
    """The loop of test_customer_role_building_2800 goes over all of these, and leaves none out."""
    parts = hidden(two)
    for r in (r for r, how in HOW.items() if THING in how):
        path = r.split()[1]
        assert any(path.startswith(p) if p[0] == "/" else p in path for p in parts) or path.startswith("/infra/water/accounts/"), r


# ================================================================ every other read of the application

def of_b(w) -> dict[str, list[str]]:  # noqa: F811
    """What stands for each part of a path: what is in B."""
    ids, b = w.ids, ("bina", "both_b", "joined")
    return {"building_id": [ids["building_b"]], "site_id": [ids["site"]], "floor_id": [ids["floor_b1"]], "unit_id": [ids["b1"]], "card_id": [w.g.cards[BINA]["id"]],
            "meter_id": ["mb1"], "cid": [w.bina["billing"]["id"]], "customer_id": [w.bina["id"]], "aid": [w.accs[k]["id"] for k in b], "bid": [w.bs[k]["id"] for k in b]}


def reads(w) -> list[tuple[str, str]]:  # noqa: F811
    values, out = of_b(w), []
    for method, path in app_routes(w.c.app):
        if method != "GET":
            continue
        names = re.findall(r"{(\w+)(?::\w+)?}", path)
        for i in range(max([len(values.get(n, [""])) for n in names] or [1])):
            url = path
            for n in names:
                url = re.sub(r"{%s(?::\w+)?}" % n, (values.get(n) or [NOTHING] * (i + 1))[i % len(values.get(n) or [0])], url)
            out.append((path, url))
    return out


def test_no_read_of_the_application_tells_the_role_about_another_building(two, water):  # noqa: F811
    """Three people ask every read there is, with the ids of B: Rona with the role for A, Lia who only sees the residents of A, and the
    administrator. The role adds no name, number, amount or id of B to what Lia reads, and outside the customers and the bills it opens nothing."""
    w = two  # noqa: F811
    own(w, "lia", (("tenants.view",), (), "building"))
    b = ("bina", "both_b", "joined")
    marks = [*OF_B, "050-000-0103", "0500000103", "000000083", w.bina["id"], w.bina["billing"]["id"], w.g.cards[BINA]["id"], w.ids["b1"], w.ids["b2"], "mb1", "mb2",
             *(w.accs[k]["id"] for k in b), *(w.bs[k]["id"] for k in b), *(w.bs[k]["number"] for k in b), w.bs["joined"]["total"]]
    told, opened, named = [], [], set()
    c = TestClient(w.c.app, raise_server_exceptions=False)  # an answer that fails in this small world does not end the sweep
    for path, url in reads(w):
        got = {u: c.get(API + url, headers=as_user(u) if u else {}) for u in ("rona", "lia", "")}
        asked = url.split("/")
        texts = {u: re.sub(r'"correlation_id":\s?"[^"]*"', "", r.text) for u, r in got.items()}
        marked = {u: {m for m in marks if m and m in text and not (got[u].status_code >= 400 and m in asked)} for u, text in texts.items()}
        if marked["rona"] - marked["lia"]:
            told.append((url, got["rona"].status_code, sorted(marked["rona"] - marked["lia"])))
        if not any(path == f or path.startswith(f + "/") for f in FAMILIES) and got["rona"].status_code != got["lia"].status_code:
            opened.append((url, got["rona"].status_code, got["lia"].status_code))
        if marked[""]:
            named.add(path)
    assert not told, "\n".join(map(str, told))
    assert not opened, "\n".join(map(str, opened))
    assert named >= {"/customers", "/energy/bills", "/energy/accounts", "/energy/meters", "/tenants/cards/{card_id}"} and len(named) >= 20, sorted(named)


# ================================================================ what is said before a bill is issued

def test_days_billed_in_another_building_are_told_without_whose_they_are(two):  # noqa: F811
    """A meter of A is also in an account that reaches B. Rona is told that its days were billed, and by which meter; only of the bill that is
    hers is it said whose it is. So in the list, in the refusal of the issue and in the history of the bill."""
    w = two  # noqa: F811
    acc = w.account(w.old, "[מונה 9]", "חשמל 9")
    bill = w.draft(acc["id"], AUGUST)
    url, joined = f"/energy/bills/{bill['id']}", w.bs["joined"]
    marks = [joined["id"], joined["number"], w.accs["joined"]["id"], w.accs["joined"]["name"]]
    ask = lambda user, method, path, body=None: w.c.request(method, API + path, json=body, headers=as_user(user) if user else {})  # noqa: E731
    everything, hers = (ask(u, "GET", f"{url}/before-issue") for u in ("", "rona"))
    assert everything.status_code == hers.status_code == 200 and all(m in everything.text for m in marks)
    assert [m for m in marks if m in hers.text] == []
    told, all_of_it = hers.json(), everything.json()
    assert told["revision"] == all_of_it["revision"], "the same thing is confirmed, whoever looks"
    days = lambda found: sorted((i["from"], i["to"], i["meters"][0]["id"]) for i in found["billed"])  # noqa: E731
    assert days(told) == days(all_of_it) and len(told["billed"]) == 2
    assert {i["number"] for i in told["billed"]} == {w.bs["both_a"]["number"], ""} and len({i["bill_id"] for i in told["billed"]}) == 2
    body = {"row_version": bill["row_version"], "client_request_id": "k" * 32}
    refused = ask("rona", "POST", f"{url}/issue", body)
    assert refused.status_code == 409 and "issue_needs_confirmation" in refused.text and [m for m in marks if m in refused.text] == []
    done = ask("rona", "POST", f"{url}/issue", {**body, "seen": told["revision"], "reason": "נבדק"})
    assert done.status_code == 200, done.text
    kept, read = (ask(u, "GET", f"{url}/events") for u in ("", "rona"))
    assert joined["number"] in kept.text and read.status_code == 200 and [m for m in marks if m in read.text] == []
    [confirmed] = [e for e in read.json()["items"] if e["action"] == "issue_confirmed"]
    assert sorted(b["number"] for b in confirmed["details"]["bills"]) == sorted(["", w.bs["both_a"]["number"]])


def test_the_same_is_told_of_the_water(two, water, settings):  # noqa: F811
    """The warning, the refusal and the history of a water bill: another issued bill of the meter, in an account that reaches B."""
    from test_water_billing_s3 import feed_hourly, meter

    from smplwise.services import energy_formula as fx

    w, base, hers_too, of_b = two, WATER, two.water_meter, meter(two.c, "sensor.water_main")  # noqa: F811
    feed_hourly(settings, {of_b: 20}, int(AUG1.timestamp()), int(NOW.timestamp()))
    with w.db.connection() as conn:
        conn.execute("UPDATE water_meters SET floor_id = ?, unit_id = ? WHERE id = ?", (w.ids["floor2"], w.ids["a5"], hers_too))
        conn.execute("UPDATE water_meters SET floor_id = ?, unit_id = NULL WHERE id = ?", (w.ids["floor_b1"], of_b))
    account = lambda c, name, text: w.ask("POST", f"{base}/accounts", {  # noqa: E731
        "name": name, "customer_id": c["billing"]["id"], "tariff_id": water["tariff"]["id"], "auto_mode": "off", "first_period_start": "2026-08-01",
        "formula": {"ast": fx.parse_text(text, {hers_too: "x", of_b: "y"})}}, expect=201)
    joined = w.issue(w.draft(account(w.both, "מים משותף", "[x] + [y]")["id"], AUGUST, base), base)
    bill = w.draft(account(w.oren, "מים שלה", "[x]")["id"], AUGUST, base)
    url, marks = f"{base}/bills/{bill['id']}", [joined["id"], joined["number"], joined["account_id"], "מים משותף", BOTH]
    ask = lambda user, method, path, body=None: w.c.request(method, path, json=body, headers=as_user(user) if user else {})  # noqa: E731
    everything, hers = (ask(u, "GET", f"{url}/before-issue") for u in ("", "rona"))
    assert everything.status_code == hers.status_code == 200, hers.text
    assert all(m in everything.text for m in marks) and [m for m in marks if m in hers.text] == []
    [told] = hers.json()["billed"]
    assert (told["number"], told["meters"][0]["id"]) == ("", hers_too) and hers.json()["revision"] == everything.json()["revision"]
    body = {"row_version": bill["row_version"], "client_request_id": "k" * 32}
    refused = ask("rona", "POST", f"{url}/issue", body)
    assert refused.status_code == 409 and "issue_needs_confirmation" in refused.text and [m for m in marks if m in refused.text] == []
    done = ask("rona", "POST", f"{url}/issue", {**body, "seen": hers.json()["revision"], "reason": "נבדק"})
    assert done.status_code == 200, done.text
    kept, read = (ask(u, "GET", f"{url}/events") for u in ("", "rona"))
    assert joined["number"] in kept.text and read.status_code == 200 and [m for m in marks if m in read.text] == []


class Passed:
    """Dana's place passed on to Noam on 12 September at 14:00, with one meter of A in the account. `shown` is what the meter shows at each hour. Then
    her account, whose last bill was issued, came to count a meter of B too: Rona keeps the bills of Noam, and not that one."""

    def __init__(self, w, settings, medium: str) -> None:  # noqa: F811
        self.w, self.settings, self.medium, self.fed = w, settings, medium, None
        self.base = f"{API}/energy" if medium == "energy" else WATER
        self.meter, self.of_b, self.name, self.hour, self.more = "m5", "mb1", "חשמל 5", 1000, 400_000
        if medium == "water":
            from test_water_billing_s3 import meter

            self.name, self.hour, self.more = "מים של הקומה", 50_000, 10_000_000
            self.meter, self.of_b = meter(w.c, "sensor.water_main"), meter(w.c, "sensor.water_garden")
            with w.db.connection() as conn:
                conn.execute("UPDATE water_meters SET floor_id = ?, unit_id = ?, max_flow_lph = 200 WHERE id = ?", (w.ids["floor2"], w.ids["a5"], self.meter))
                conn.execute("UPDATE water_meters SET floor_id = ?, unit_id = NULL WHERE id = ?", (w.ids["floor_b1"], self.of_b))

    def read(self, until, but: tuple, more: int = 0) -> None:  # noqa: ANN001
        """A reading an hour until then, and none between the two of `but`; from its end on the meter shows `more`."""
        from test_water_billing_s3 import TZ

        from smplwise.services import energy_store as st
        from smplwise.services import water_meters as wm

        hours = [AUG1 + dt.timedelta(hours=n) for n in range(int((until - AUG1).total_seconds()) // 3600 + 1)]
        points = [(at, 1_000_000 + n * self.hour + (more if at >= but[1] else 0)) for n, at in enumerate(hours) if not but[0] < at < but[1]]
        if self.medium == "energy":
            self.w.r.m["m5"].readings = [(at, shown, False) for at, shown in points]
            return
        for at, shown in points:
            if self.fed is None or at > self.fed:
                wm.store_for(self.settings).apply([st.Sample(self.meter, int(at.timestamp()), shown, 200.0)], TZ)
                self.fed = at

    def account(self, customer: dict, name: str, first: str, half: bool = False) -> dict:
        from smplwise.services import energy_formula as fx

        text = "[x] * 0.5" if half else "[x]"
        if self.medium == "energy":
            return self.w.account(customer, text.replace("x", "מונה 5"), name, first)
        tariff = self.w.water["tariff"]["id"]
        return self.w.ask("POST", f"{WATER}/accounts", {"name": name, "customer_id": customer["billing"]["id"], "tariff_id": tariff, "auto_mode": "off",
                                                        "formula": {"ast": fx.parse_text(text, {self.meter: "x"})}, "first_period_start": first}, expect=201)

    def ask(self, method: str, bill: dict, tail: str, body: dict | None = None, user: str | None = None):
        return self.w.c.request(method, f"{self.base}/bills/{bill['id']}{tail}", json=body, headers=as_user(user) if user else {})

    def issue(self, bill: dict) -> dict:
        seen = self.ask("GET", bill, "/before-issue").json()["revision"]
        r = self.ask("POST", bill, "/issue", {"row_version": bill["row_version"], "client_request_id": bill["id"], "seen": seen, "reason": "נבדק"})
        assert r.status_code == 200, r.text
        return r.json()

    def pass_on(self) -> dict:
        """The last bill of Dana's account, a draft."""
        self.w.save(starts_on="2026-09-12", starts_time="14:00", accept=True)
        [last] = [b for b in self.w.bills(self.w.old, self.base) if b["state"] == "draft" and b["account_name"] == self.name]
        return self.ask("GET", last, "").json()

    def first(self) -> dict:
        """The first bill of Noam's account, a draft. Another bill of A has a half of its days, so the issue is refused until it is confirmed."""
        half = self.account(self.w.both, "חצי קומה", "2026-09-13", half=True)
        self.issue(self.w.draft(half["id"], {"from": "2026-09-13", "to": "2026-09-16"}, self.base))
        [mine] = [a for a in self.w.accounts(self.w.next_card(), self.base) if a["name"] == self.name]
        return self.w.draft(mine["id"], {"from": "2026-09-12", "to": "2026-09-16"}, self.base)

    def reach_b(self, last: dict) -> list[str]:
        """What names the bill of the other building."""
        from smplwise.services import energy_formula as fx

        formula = fx.parse_text("[x] + [y]", {self.meter: "x", self.of_b: "y"})
        with self.w.db.connection() as conn:
            conn.execute(f"UPDATE {self.medium}_accounts SET formula_json = ?, name = 'חשבון של בניין ב' WHERE id = ?", (json.dumps(formula), last["account_id"]))
        return [last["id"], last["number"], last["account_id"], "חשבון של בניין ב", OLD, self.of_b]

    def both_answers(self, bill: dict, marks: list[str]) -> tuple[dict, dict, dict]:
        """Before the issue of Noam's bill: what the administrator is told, what Rona is, and what her refusal says. Nothing of the other building in hers."""
        everything, hers = (self.ask("GET", bill, "/before-issue", user=u) for u in (None, "rona"))
        assert everything.status_code == hers.status_code == 200, hers.text
        assert all(m in everything.text for m in marks[:2]), "the administrator is told which bill it is"
        assert [m for m in marks if m in hers.text] == [], "told before the issue"
        refused = self.ask("POST", bill, "/issue", {"row_version": bill["row_version"], "client_request_id": "k" * 32}, "rona")
        assert refused.status_code == 409 and refused.json()["code"] == "issue_needs_confirmation", refused.text
        assert [m for m in marks if m in refused.text] == [], "told in the refusal"
        assert everything.json()["revision"] == hers.json()["revision"] == refused.json()["details"]["revision"]
        return everything.json(), hers.json(), refused.json()["details"]


@pytest.mark.parametrize("medium", ["energy", "water"])
def test_hours_on_nobodys_bill_are_told_without_the_bill_of_another_building(two, water, settings, medium):  # noqa: F811
    """The meter is quiet from the 12th at 08:00 until the 13th at 09:00: six of the hours are of who left. Rona is told how much, and not on whose bill."""
    p, quiet = Passed(two, settings, medium), (utc(2026, 9, 12, 5), utc(2026, 9, 13, 6))
    p.read(quiet[0], quiet)
    if medium == "water":
        p.account(two.old, p.name, "2026-09-01")
    last = p.issue(p.pass_on())
    p.read(NOW, quiet)
    bill, marks = p.first(), p.reach_b(last)
    everything, hers, refused = p.both_answers(bill, marks)
    [all_of_it], [told] = everything["unbilled_hours"], hers["unbilled_hours"]
    assert all_of_it["bill"] == {"id": last["id"], "number": last["number"]} and float(all_of_it["amount"]) == (6 if medium == "energy" else 0.3)
    assert all_of_it["change"] is not None, "a correction of that bill has these hours, and the meter that the account got since"
    assert told == {**all_of_it, "bill": {"id": "other", "number": ""}, "change": None} and refused["unbilled_hours"] == [told]


@pytest.mark.parametrize("medium", ["energy", "water"])
def test_another_decision_about_a_jump_is_told_without_the_bill_of_another_building(two, water, settings, medium):  # noqa: F811
    """The meter jumped between 13:00 and 15:00 of the 12th. It stayed in the last bill of who left, and is taken off the first one of who entered."""
    p, jumped = Passed(two, settings, medium), (utc(2026, 9, 12, 10), utc(2026, 9, 12, 12))
    p.read(NOW, jumped, p.more)
    if medium == "energy":
        two.r.odd = [("m5", *jumped, "jump", 402_000, 402_000, None, ((*jumped, 402_000),))]
    else:
        p.account(two.old, p.name, "2026-09-01")
    last = p.issue(p.pass_on())
    bill = p.first()
    [line] = [r for r in p.ask("GET", bill, "/before-issue").json()["readings"] if r["kind"] == "jump"]
    off = p.ask("POST", bill, "/jumps", {"row_version": bill["row_version"], "meter_id": p.meter, "at": line["at"], "amount": "400.00" if medium == "energy" else "10.000", "reason": "נבדק"})
    assert off.status_code == 200, off.text
    everything, hers, refused = p.both_answers(off.json(), p.reach_b(last))
    [all_of_it], [told] = everything["also"], hers["also"]
    assert (all_of_it["bill"]["id"], all_of_it["bill"]["number"], all_of_it["needs"]) == (last["id"], last["number"], "other")
    assert [told[k] for k in ("bill", "correction_id", "change", "total", "new_total")] == [None] * 5 and told["needs"] == "other"
    assert [(j["meter"]["id"], j["there"]) for j in told["jumps"]] == [(p.meter, None)]
    assert refused["also"] == [], "the refusal has only what is asked about"


# ================================================================ a mix of permissions

ROLE_ = (("tenants.view",), ("customers.manage", "customers.bills"))
A, B, EVERYWHERE = "building", "building_b", ""
ACCOUNTS = {"dana": "A", "bina": "B", "both_a": "A", "both_b": "B", "joined": "A and B", "oren": "nowhere"}
OF_A, IN_BOTH, EVERY = {"dana", "both_a"}, {"dana", "both_a", "bina", "both_b", "joined"}, set(ACCOUNTS)

# who: (the permissions, the accounts he reads, the bills he reads, the accounts he changes, the customers he reads, the customers whose details he changes)
MIXES: dict[str, tuple[tuple, set[str], set[str], set[str], set[str], set[str]]] = {
    "one_building": ((((*ROLE_, A),)), OF_A, OF_A, OF_A, {OLD, BOTH}, {OLD}),
    "both_buildings": (((*ROLE_, A), (*ROLE_, B)), IN_BOTH, IN_BOTH, IN_BOTH, {OLD, BOTH, BINA}, {OLD, BOTH, BINA}),
    "keeps_a_bills_of_b": (((("tenants.view",), ("customers.manage",), A), (("tenants.view",), ("customers.bills",), B)), IN_BOTH, {"bina", "both_b"}, OF_A, {OLD, BOTH, BINA}, {OLD}),
    "role_and_the_meters": (((*ROLE_, A), (("energy.view",), (), EVERYWHERE)), EVERY, OF_A, OF_A, {OLD, BOTH, BINA, OREN}, {OLD}),
    "role_and_every_bill": (((*ROLE_, A), ((), ("energy.bills",), EVERYWHERE)), EVERY, EVERY, OF_A, {OLD, BOTH, BINA, OREN}, {OLD}),
    "role_and_the_residents_of_b": (((*ROLE_, A), (("tenants.view", "tenants.manage"), (), B)), OF_A, OF_A, OF_A, {OLD, BOTH, BINA}, {OLD, BOTH, BINA}),
    "bills_alone": (((("tenants.view",), ("customers.bills",), A),), OF_A, OF_A, set(), {OLD, BOTH}, set()),
    "customers_alone": (((("tenants.view",), ("customers.manage",), A),), OF_A, set(), OF_A, {OLD, BOTH}, {OLD}),
}


@pytest.mark.parametrize("mix", sorted(MIXES))
def test_a_mix_opens_the_sum_of_its_parts_and_no_more(two, mix):  # noqa: F811
    w = two  # noqa: F811
    gifts, sees, paid, keeps, customers, details = MIXES[mix]
    user = own(w, "ori", *gifts)
    accounts = {"dana": w.acc, **w.accs}
    bills = {"dana": w.august, **w.bs}
    name_of = {a["id"]: k for k, a in accounts.items()}
    code = lambda method, url, body=None: w.c.request(method, API + url, json=body, headers=as_user(user)).status_code  # noqa: E731
    assert {name_of[a["id"]] for a in w.ask("GET", f"{API}/energy/accounts", user=user)["items"]} == sees
    assert {k for k, a in accounts.items() if code("GET", f"/energy/accounts/{a['id']}") == 200} == sees
    listed = w.c.get(f"{API}/energy/bills", headers=as_user(user))
    assert ({name_of[b["account_id"]] for b in listed.json()["items"]} if listed.status_code == 200 else set()) == paid
    assert {k for k, b in bills.items() if code("GET", f"/energy/bills/{b['id']}") == 200} == paid
    amounts = {name_of[a["id"]] for a in w.ask("GET", f"{API}/energy/accounts", user=user)["items"] if bills[name_of[a["id"]]]["total"] in str(a)}
    assert amounts <= paid
    # a revision that is not there: whoever may change it is told that it moved, the others are refused before that
    assert {k for k, a in accounts.items() if code("PATCH", f"/energy/accounts/{a['id']}", {"base_revision": 999, "name": "X"}) == 409} == keeps
    known = {OLD: w.old, BINA: w.bina, BOTH: w.both, OREN: w.oren}
    assert {c["name"] for c in w.ask("GET", URL, user=user)["items"]} == customers
    assert {n for n, c in known.items() if code("GET", f"/customers/{c['id']}") == 200} == customers
    assert {n for n, c in known.items() if code("PATCH", f"/customers/{c['id']}", {"revision": 999, "phone": "050-000-0111"}) == 409} == details
    shown = {n for n, c in known.items() if n in customers and w.ask("GET", f"{URL}/{c['id']}", user=user)["may"]["details"]}
    assert shown == details, "the screen shows the button to whoever the server lets"


def test_the_helpers_are_used():
    assert routes and person and water


# ================================================================ the button of a turnover (CUSTOMER-ROLE-MIXED-RIGHTS-2810)

OLD_ROLES = {"administrator": "system_admin", "viewer": "viewer", "tenants_manager": "tenants_manager"}  # the administrator of the module, and two who may not


@pytest.mark.parametrize("who", [*sorted(MIXES), "with_the_old_permissions", "bills_without_residents", *sorted(OLD_ROLES)])
def test_the_button_of_a_turnover_is_shown_to_whoever_the_server_lets_and_to_nobody_else(two, who):  # noqa: F811
    """Every answer that names a stay says whether this person may turn it over; the turnover itself is asked for each of them, and they agree."""
    w = two  # noqa: F811
    if who in OLD_ROLES:
        w.c.get(f"{API}/me", headers=as_user("ori"))
        w.g.bind("ori", OLD_ROLES[who], "installation", "*")
        user = "ori"
    elif who == "with_the_old_permissions":
        user = own(w, "ori", (("tenants.view", "tenants.manage"), (), A), (("energy.view", "energy.manage"), ("energy.bills",), EVERYWHERE))
    elif who == "bills_without_residents":
        user = own(w, "ori", (("tenants.view",), (), A), (("energy.view", "energy.manage"), ("energy.bills",), EVERYWHERE))
    else:
        user = own(w, "ori", *MIXES[who][0])
    seen, lets, says, units = 0, set(), set(), {}
    for c in (w.old, w.bina, w.both, w.oren):
        card = w.c.get(f"{URL}/{c['id']}", headers=as_user(user))
        if card.status_code != 200:
            continue
        says |= set(card.json()["may"]["turns"])
        for h in card.json()["holdings"]:
            seen += 1
            units[h["unit_id"]] = (c["id"], h["id"])
            for body in ({"ends_on": "2026-09-14", "next": None}, {"starts_on": "2026-09-15", "next": {"name": NEW, "kind": "person", "phone": "050-000-0177"}}):
                got = w.c.post(f"{URL}/{c['id']}/turnovers/preview", json={"holding_id": h["id"], **body}, headers=as_user(user))
                assert got.status_code in (200, 403, 404, 409), got.text
                assert (got.status_code in (200, 409)) == (h["id"] in card.json()["may"]["turns"]), (who, c["name"], got.status_code, got.text[:300])
            if h["id"] in card.json()["may"]["turns"]:
                lets.add(h["id"])
    assert lets == says, "no stay is said that the card does not show"
    for unit, (cid, holding) in units.items():
        strip = w.c.get(f"{URL}/units/{unit}", headers=as_user(user))
        # the unit itself is for whoever sees the residents of its building; somebody who only reads its bills has no strip, and no button
        assert strip.status_code in (200, 404) and (strip.status_code == 200 and cid in strip.json()["turns"]) == (holding in lets), (who, unit)
        door = w.c.post(f"{URL}/preview", json={"door": "electricity", "name": NEW, "customer": {"place": {"unit_ids": [unit], "starts_on": "2026-09-15"}}}, headers=as_user(user))
        if door.status_code == 200:
            assert {x["holding_id"]: x["turns"] for x in door.json()["customers"]}.get(holding, holding in lets) == (holding in lets), (who, unit)
    expected = {"one_building": 1, "both_buildings": 4, "administrator": 4, "with_the_old_permissions": 2, "viewer": 0, "tenants_manager": 0, "bills_alone": 0, "customers_alone": 0,
                "bills_without_residents": 0}
    assert who not in expected or len(lets) == expected[who], (who, seen, lets)


UTILITIES = {"electricity": (("tenants.view", "tenants.manage", "energy.view", "energy.manage"), ("energy.bills",)),
             "electricity_and_reads_water": (("tenants.view", "tenants.manage", "energy.view", "energy.manage", "water.view"), ("energy.bills",)),
             "both": (("tenants.view", "tenants.manage", "energy.view", "energy.manage", "water.view", "water.manage"), ("energy.bills", "water.bills"))}


LEFT = {"is_here": (None, {"starts_on": "2026-09-15"}), "left_on_a_day": ({"ends_on": "2026-09-14"}, {"starts_on": "2026-09-15"}),
        "left_at_an_hour_of_today": ({"ends_on": "2026-09-17", "ends_time": "09:00"}, {"starts_on": "2026-09-17", "starts_time": "10:00"})}  # it is noon of the 17th


@pytest.mark.parametrize("left", sorted(LEFT))
@pytest.mark.parametrize("who", sorted(UTILITIES))
def test_the_button_asks_of_every_utility_that_passes_on_also_after_the_customer_left(two, water, who, left):  # noqa: F811
    """Dana has an account of water too. After she left, the accounts that were closed on her last day are the ones the next customer goes on with."""
    w = two  # noqa: F811
    user = own(w, "ori", (*UTILITIES[who], EVERYWHERE))
    end, start = LEFT[left]
    if end:
        w.save(accept=True, starts_on=None, next=None, **end)
    card = w.ask("GET", f"{URL}/{w.old['id']}", user=user)
    [h] = card["holdings"]
    got = w.c.post(f"{URL}/{w.old['id']}/turnovers/preview", headers=as_user(user),
                   json={"holding_id": h["id"], **start, "next": {"name": NEW, "kind": "person", "phone": "050-000-0177"}})
    assert (got.status_code, card["may"]["turns"]) == ((200, [h["id"]]) if who == "both" else (403, [])), got.text[:300]


def test_a_place_he_left_at_an_hour_of_today_holds_no_account_back(two, water):  # noqa: F811
    """While he holds another place somebody chooses which of the accounts pass on. From the hour he left it nobody has to, and the button asks
    of all of them, as the turnover does."""
    w = two  # noqa: F811
    user = own(w, "ori", (*UTILITIES["electricity"], EVERYWHERE))
    other = next(h for h in w.ask("POST", f"{URL}/{w.old['id']}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-09-01", "together": True}, expect=None)["holdings"]
                 if h["unit_id"] == w.ids["a9"])
    here = w.old["holdings"][0]["id"]
    ask = {"starts_on": "2026-09-17", "starts_time": "11:00"}
    turns = lambda: set(w.ask("GET", f"{URL}/{w.old['id']}", user=user)["may"]["turns"])  # noqa: E731
    assert "choose_accounts" in codes(w.preview(**ask)["blockers"]) and turns() == {here, other["id"]}
    w.save(holding_id=other["id"], accept=True, starts_on=None, next=None, accounts=[], ends_on="2026-09-17", ends_time="09:00")
    assert "choose_accounts" not in codes(w.preview(**ask)["blockers"]) and here not in turns()
    assert w.c.post(f"{URL}/{w.old['id']}/turnovers/preview", json=w.body(**ask), headers=as_user(user)).status_code == 403
