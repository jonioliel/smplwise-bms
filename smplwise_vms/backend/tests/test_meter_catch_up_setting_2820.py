"""METER-CATCH-UP-HOLD-2820, the decision of the owner of 2026-12-25: an automatic bill with a completion is issued by itself, with a note in it. Two settings,
one pair for electricity and one for water: whether such a bill waits for a person after all, and whether the note is on the bill of the customer or for the
office only. The office always sees it, no amount changes, and a bill that was issued stays as it is.

As in test_meter_gap_caught_up_2820: one hour of use is 10 kWh, or 50 L. The number of the hour 100 is shown until the hour 172, so 72 hours of use come at once."""
from __future__ import annotations

import datetime as dt
import json
import uuid
from types import SimpleNamespace

import pytest
from bill_ratio_story_2790 import account as energy_account
from conftest import as_user
from test_bill_removed_and_back_2800 import FIRST, Energy, energy_app, water_app, world  # noqa: F401 - fixtures
from test_bill_same_days_2800 import _backdate, bind
from test_energy_store import add_meter
from test_meter_catch_up_hold_2820 import choose, stuck
from test_meter_gap_caught_up_2820 import STUCK, TZ, feed

from smplwise.services import account_span, bill_pdf_html, bill_pdf_model, customer_turnover, resident_bills
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services.energy_billing_provider import Stood
from smplwise.services.energy_consumption import Anchor, MeterWindow

NOW = dt.datetime(2026, 11, 1, 9, tzinfo=dt.timezone.utc)
PLAIN = ("jump_counted", "catch_up")


def notes(bill: dict, codes: tuple[str, ...] = PLAIN) -> list[dict]:
    return [n for n in bill["notes"] if n["code"] in codes]


def words(w, bill: dict) -> str:
    unit = "קוט״ש" if w.q == "kwh" else "מ״ק"
    return f"הצריכה של המונה {bill['snapshot']['meters'][0]['name']} מ-05.10.2026 עד 08.10.2026, {w.text(72)} {unit}, נרשמה יחד ביום האחרון. כל הכמות נספרה פעם אחת."


def printed(snapshot: dict, lang: str = "he") -> str:
    model = bill_pdf_model.BillSnapshot.from_billing_snapshot(snapshot, watermark="draft" if snapshot["bill"]["state"] == "draft" else None, lang=lang)
    return bill_pdf_html.build_html(model, has_logo=False)


def issue_as_it_is(w, bill: dict) -> dict:
    """Without a word of confirmation."""
    return w.ok(w.c.post(f"{w.api}/bills/{bill['id']}/issue", json={"row_version": w.now(bill)["row_version"], "client_request_id": uuid.uuid4().hex}))


def sealed(w, bill: dict) -> tuple:
    with w.db.connection(mode="read") as conn:
        return tuple(conn.execute(f"SELECT snapshot_json, snapshot_sha256 FROM {'energy' if w.q == 'kwh' else 'water'}_bills WHERE id = ?", (bill["id"],)).fetchone())


def month(w, monkeypatch, **kw) -> tuple[int, int, dict]:
    """The automatic run after the end of October: how many drafts, how many of them were issued, and the bill."""
    for module in (eb, wb):
        monkeypatch.setattr(module, "now_utc", lambda: NOW)
    stuck(w, last=755, **kw)
    table = "energy_accounts" if w.q == "kwh" else "water_accounts"
    with w.db.connection() as conn:
        conn.execute(f"UPDATE {table} SET first_period_start = '2026-10-01', auto_mode = 'issue' WHERE id = ?", (w.aid,))
        _backdate(conn, table, w.aid)
    if w.q == "m3":
        wb.set_now(NOW.timestamp())
    out = eb.auto_generate(w.db, now=NOW) if w.q == "kwh" else wb.auto_generate(w.db, w.c.app.state.settings, now=NOW)
    assert out.failed == 0
    [bill] = w.ok(w.c.get(f"{w.api}/bills", params={"account_id": w.aid}))["items"]
    return out.created, out.issued, w.now(bill)


# ---------------------------------------------------------------- it goes out, or waits

def test_an_automatic_bill_with_a_completion_goes_out_by_itself_and_says_so(world, monkeypatch):  # noqa: F811
    created, issued, bill = month(world, monkeypatch)
    assert (created, issued, bill["state"], bill["waits_for"]) == (1, 1, "issued", None)
    assert [(n["code"], n["text_he"], "staff_only" in n) for n in notes(bill)] == [("catch_up", words(world, bill), False)]


def test_the_other_choice_keeps_it_for_a_person(world, monkeypatch):  # noqa: F811
    choose(world, hold=True)
    created, issued, bill = month(world, monkeypatch)
    assert (created, issued, bill["state"], bill["waits_for"]) == (1, 0, "draft", "meter_reading")
    assert [n["code"] for n in notes(bill)] == ["catch_up"]


def test_a_number_that_does_not_fit_waits_in_any_case(world, monkeypatch):  # noqa: F811
    created, issued, bill = month(world, monkeypatch, extra=150)
    assert (created, issued, bill["waits_for"]) == (1, 0, "meter_reading")
    assert [n["code"] for n in notes(bill)] == ["jump_counted"], "it is not called a completion"


@pytest.mark.parametrize("tell", [True, False], ids=["on the bill", "for the office"])
def test_days_of_somebody_else_wait_in_any_case(world, monkeypatch, tell):  # noqa: F811
    choose(world, tell=tell)
    monkeypatch.setattr(customer_turnover, "in_line", lambda _conn, _medium, _account: ({"earlier"}, set()))
    stuck(world)
    bill = world.draft({"from": "2026-10-07", "to": "2026-10-10"})
    assert len(world.said(bill)["readings"]) == 1 and bill["waits_for"] == "meter_reading"
    [n] = notes(world.now(bill))
    assert n["code"] == "jump_counted" and n.get("staff_only") is (None if tell else True), "the days of another customer are not told on his bill"


def test_a_person_issues_it_without_a_question_and_with_the_other_choice_with_one(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    said = world.said(bill)
    assert (said["readings"], said["revision"], said["reason_required"], [(r["amount"], r["stood"]["fits"]) for r in said["small"]]) == ([], None, False, [(world.text(72), True)])
    choose(world, hold=True)
    r = world.c.post(f"{world.api}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (409, "issue_needs_confirmation")
    choose(world, hold=False)
    assert issue_as_it_is(world, bill)[world.q] == world.text(240)


# ---------------------------------------------------------------- the note

def test_a_hidden_note_is_seen_by_the_office_and_by_nobody_else(world):  # noqa: F811
    stuck(world)
    shown = world.draft()
    choose(world, tell=False)
    hidden = world.again(shown)
    assert [(n["text_he"], n.get("staff_only")) for n in notes(hidden)] == [(words(world, shown), True)]
    assert (hidden[world.q], hidden["total"], hidden["snapshot"]["lines"], hidden["snapshot"]["totals"]) == (shown[world.q], shown["total"], shown["snapshot"]["lines"], shown["snapshot"]["totals"])
    done = issue_as_it_is(world, hidden)
    for snapshot in (hidden["snapshot"], done["snapshot"]):
        for lang, part, jump in (("he", "נרשמה יחד", "קפיצה של"), ("en", "recorded together", "jump of")):
            assert part not in printed(snapshot, lang) and jump not in printed(snapshot, lang)
    assert "נרשמה יחד" in printed(shown["snapshot"]), "and the other way round it is there"
    everything = SimpleNamespace(shows=lambda *_a: True)
    always = [("0001-01-01", "9999-12-31")]
    with world.db.connection(mode="read") as conn:
        mine, _cut = resident_bills._for_resident(done["snapshot"], SimpleNamespace(billed=always, measured=always), everything,
                                                  account_span.of(conn, "energy" if world.q == "kwh" else "water", world.aid))
    assert "נרשמה יחד" not in json.dumps(mine, ensure_ascii=False), "what a resident's file is drawn from does not have it either"
    assert "נרשמה יחד" in json.dumps(done["snapshot"], ensure_ascii=False), "and the sealed bill was not touched"


@pytest.mark.parametrize("tell", [True, False], ids=["on the bill", "for the office"])
def test_a_number_that_does_not_fit_is_hidden_too(world, tell):  # noqa: F811
    """Whoever chose that the customer reads nothing of days without readings means these as well. A person approved the bill."""
    choose(world, tell=tell)
    stuck(world, extra=150)
    bill = world.draft()
    assert [(n["code"], n.get("staff_only")) for n in notes(bill)] == [("jump_counted", None if tell else True)]
    assert ("קפיצה של" in printed(bill["snapshot"]), "jump of" in printed(bill["snapshot"], "en")) == (tell, tell)
    assert len(world.said(bill)["readings"]) == 1, "and the bill waits as ever"


def test_the_note_in_english(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    name, unit = bill["snapshot"]["meters"][0]["name"], "kWh" if world.q == "kwh" else "m³"
    said = f"The usage of meter {name} from 05.10.2026 to 08.10.2026, {world.text(72)} {unit}, was recorded together on the last day. The whole amount was counted once."
    assert [n["text"] for n in eb.note_texts(bill["snapshot"]["notes"], "en") if n["code"] == "catch_up"] == [said]
    assert "recorded together" in printed(bill["snapshot"], "en") and "נרשמה יחד" in printed(bill["snapshot"])


@pytest.mark.parametrize("first", [True, False], ids=["shown, then hidden", "hidden, then shown"])
def test_the_moment_of_the_issue_decides(world, first):  # noqa: F811
    """A draft made before the choice was changed is issued by the new one, and what was issued stays, also when it is printed again."""
    choose(world, tell=first)
    stuck(world)
    bill = world.draft()
    choose(world, tell=not first)
    done = issue_as_it_is(world, bill)
    assert [n.get("staff_only") for n in notes(done)] == [True if first else None]
    seal, paper = sealed(world, done), printed(done["snapshot"])
    choose(world, tell=first, hold=True)
    assert sealed(world, done) == seal and printed(world.now(done)["snapshot"]) == paper


def test_a_completion_that_was_taken_off_is_not_told_as_counted(world):  # noqa: F811
    choose(world, hold=True)
    stuck(world)
    bill = world.draft()
    world.ok(world.off(bill, 72))
    assert [n["code"] for n in notes(world.now(bill), (*PLAIN, "jump_removed"))] == ["jump_removed"]


def test_whoever_checked_can_take_it_off_although_it_waits_for_nobody(world):  # noqa: F811
    stuck(world)
    bill = world.draft()
    [row] = world.said(bill)["small"]
    assert (row["stood"]["can_take_off"], row["take_off"]) == (True, None), "it can be, and nothing is proposed"
    world.ok(world.off(bill, 30, at=row["at"]))
    assert world.now(bill)[world.q] == world.text(210) and [n["code"] for n in notes(world.now(bill), (*PLAIN, "jump_removed"))] == ["jump_removed"]


def test_a_false_jump_beside_it_is_told_as_ever(world):  # noqa: F811
    choose(world, tell=False)
    stuck(world, last=179.75)
    feed(world, 180, 264, extra=20, **STUCK)
    bill = world.draft()
    assert sorted((n["code"], "staff_only" in n) for n in notes(bill)) == [("catch_up", True), ("jump_counted", False)]
    assert "קפיצה של" in printed(bill["snapshot"]) and "נרשמה יחד" not in printed(bill["snapshot"])


def test_many_jumps_do_not_swallow_it():
    def hour(h: int) -> dt.datetime:
        return dt.datetime(2026, 10, 1, tzinfo=dt.timezone.utc) + dt.timedelta(hours=h)

    w = MeterWindow("m", [], 0, Anchor(hour(0), None, "reading"), Anchor(hour(240), None, "reading"), jumps=[(hour(h), 1000) for h in range(1, 8)])  # type: ignore[arg-type]
    caught = {hour(3): (Stood(hour(-30), hour(3), 2000, True), True)}
    said = eb.jump_notes("m", "feeder", w, "UTC", "kwh", str, caught, True)
    assert [n["code"] for n in said] == ["catch_up", "jump_counted"] and "6 קפיצות" in said[1]["text_he"] and "יחד 6000" in said[1]["text_he"]


@pytest.mark.parametrize("tell", [True, False], ids=["on the bill", "for the office"])
def test_a_meter_that_is_subtracted_has_no_second_note_for_it(energy_app, tell):  # noqa: F811
    """"The meter is subtracted" stands beside what was counted too much or not at all. A completion is neither."""
    w = Energy(energy_app)
    choose(w, tell=tell)
    main = add_meter(w.db, "main")
    w.store.apply([st.Sample(main, w.start + h * 3600, 10**9 + h * 20_000, 1000.0) for h in range(-24, 266)], TZ)
    w.aid = energy_account(w.c, "the rest", "[main] - [feeder]", w.tariff)
    stuck(w)
    assert [n["code"] for n in notes(w.draft(FIRST), (*PLAIN, "meter_subtracted"))] == ["catch_up"]


# ---------------------------------------------------------------- the settings

def chosen(w) -> dict:
    if isinstance(w, Energy):
        return w.ok(w.c.get("/api/v1/energy/billing-settings"))["catch_up"]
    got = w.ok(w.c.get("/api/v1/infra/water/settings"))["values"]
    return {"hold": got["water.auto_bill_hold_catch_up"], "tell": got["water.bill_tell_catch_up"]}


def log(w) -> dict:
    action = "energy.billing_settings.update" if isinstance(w, Energy) else "infra.water.settings.update"
    with w.db.connection(mode="read") as conn:
        return json.loads(conn.execute("SELECT details_json FROM audit_log WHERE action = ? ORDER BY id DESC LIMIT 1", (action,)).fetchone()[0])


def test_each_choice_is_saved_alone_and_logged(world):  # noqa: F811
    assert chosen(world) == {"hold": False, "tell": True}
    choose(world, hold=True)
    assert chosen(world) == {"hold": True, "tell": True}
    choose(world, tell=False)
    assert chosen(world) == {"hold": True, "tell": False}
    assert log(world) == ({"sections": ["catch_up"], "values": {"catch_up": {"hold": True, "tell": False}}} if isinstance(world, Energy)
                          else {"keys": ["water.bill_tell_catch_up"], "tell_catch_up": False})


def test_who_may_choose_and_what_is_not_a_choice(world):  # noqa: F811
    energy = isinstance(world, Energy)
    path = "/api/v1/energy/billing-settings" if energy else "/api/v1/infra/water/settings"

    def body(v) -> dict:
        return {"catch_up": {"tell": v}} if energy else {"water.bill_tell_catch_up": v}

    role = world.ok(world.c.post("/api/v1/access/roles", json={"name": "reads", "permissions": ["energy.view", "water.view"], "sensitive": ["energy.bills", "water.bills"]}), 201)
    bind(world.c, world.c.app.state.settings, "reads", role["id"], "installation", "*")
    for who in ("reads", "nobody"):
        assert world.c.put(path, json=body(False), headers=as_user(who)).status_code == 403
    assert world.c.put(path, json=body("no")).status_code == 422
    assert chosen(world) == {"hold": False, "tell": True}


@pytest.mark.parametrize("body", [{}, {"hold": None}, {"hold": None, "tell": None}])
def test_a_request_that_changes_nothing_is_refused(energy_app, body):  # noqa: F811
    c = energy_app[0]
    before = c.get("/api/v1/energy/billing-settings").json()
    assert c.put("/api/v1/energy/billing-settings", json={"catch_up": body}).status_code == 422
    assert c.get("/api/v1/energy/billing-settings").json() == before


@pytest.mark.parametrize("stored,finds", [({}, (False, True)), ({"catch_up": {"tell": False}}, (False, False)), ({"catch_up": {"hold": None, "tell": None}}, (False, True))],
                         ids=["saved by the version before", "one of them", "not a choice"])
def test_what_an_upgrade_finds(energy_app, stored, finds):  # noqa: F811
    c, db, _settings = energy_app
    with db.connection() as conn:
        eb.set_setting(conn, eb.SETTINGS_KEY, json.dumps({"revision": 4, **stored}))
    got = c.get("/api/v1/energy/billing-settings").json()["catch_up"]
    assert (got["hold"], got["tell"]) == finds


def test_water_and_electricity_have_each_its_own(world):  # noqa: F811
    from smplwise.services import bill_catch_up

    choose(world, hold=True, tell=False)
    mine, other = (eb.KIND, wb.KIND) if isinstance(world, Energy) else (wb.KIND, eb.KIND)
    with world.db.connection(mode="read") as conn:
        assert tuple(bill_catch_up.choice(mine, conn)) == (True, False) and tuple(bill_catch_up.choice(other, conn)) == (False, True)
