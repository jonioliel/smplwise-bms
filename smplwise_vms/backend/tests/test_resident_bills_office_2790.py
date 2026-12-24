"""RESIDENT-BILLS-2790 (docs/changes/RESIDENT-BILLS-2790.md), the office's side of the bills in the residents' app: which bills nobody is
shown and why, how to pay (written once for the installation, sent only beside a bill that is to pay), whose a corrected bill is, who
reads in a resident's file that he opened a bill, and the mark after a restore. World: tests/resident_bills_world.py; every name and
number is invented."""
from __future__ import annotations

import datetime as dt
import json
import zipfile

import pytest
from resident_bills_world import DANA, ELI, NOV, NOW, OCT, PARKING, PARTNER, PHONE_A, PHONE_B, PHONE_NEW, WATER, build, close, utc
from tenants_gate_world import API, crid, set_switch

from smplwise.services import backup
from smplwise.wire import energy_billing as EW
from smplwise.wire import resident_bills as RW
from smplwise.wire import tenants_resident as TW

SETTINGS, HIDDEN = "/energy/billing-settings", "/resident-bills/hidden"
EMPTY = {"text": "", "payee": "", "bank": "", "branch": "", "account": "", "link": "", "phone": ""}
PAY = {"text": "אפשר גם במזומן במשרד.\nקומה 1, בימי חול.", "payee": "ניהול מבנים לדוגמה", "bank": "בנק לדוגמה", "branch": "012", "account": "000123456",
       "link": "https://pay.example.com/bills?site=7", "phone": "03-0000000"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


# ---------------------------------------------------------------- the bills nobody is shown

def hidden(w) -> list[dict]:
    got = w.api("GET", HIDDEN)
    assert RW.BillsHiddenList.model_validate(got).model_dump(mode="json") == got
    return got["items"]


def test_while_every_bill_says_its_unit_there_is_nothing_to_tell(w):
    w.bill(DANA, OCT)
    w.bill(ELI, OCT)
    assert hidden(w) == [], "one unit each: no meter has to say it"
    w.parking()
    w.bill(PARKING, OCT)
    assert hidden(w) == []


def test_the_office_is_told_which_meter_has_no_unit(w):
    unit = w.parking()
    w.bill(DANA, OCT)
    for period in (OCT, NOV):
        w.bill(PARKING, period)
    w.bill(PARKING, ("2026-12-01", "2026-12-05"), issue=False)
    w.stand("m3", None)
    card = w.customers[DANA]
    assert hidden(w) == [{"kind": "electricity", "customer_id": card["id"], "customer_number": card["billing"]["customer_number"], "customer_name": DANA, "bills": 2,
                          "reason": "no_place", "meters": [{"id": "m3", "name": "m3"}]}]
    w.stand("m3", unit)
    assert hidden(w) == []


def test_the_meters_that_have_no_unit_are_in_counting_order(w):
    """SENSOR-PICK-FAST-2810: m3, m9, m10 and not m10, m3, m9."""
    w.parking()
    for meter in ("m10", "m9"):
        w.readings.add_meter(meter, f"מונה {meter}")
        w.readings.linear(meter, utc(2026, 6, 30, 21), NOW, 1_000_000, 500, dt.timedelta(hours=6))
    w.counts(PARKING, "m3", "m10", "m9")
    w.bill(PARKING, OCT)
    for meter in ("m3", "m10", "m9"):
        w.stand(meter, None)
    (row,) = hidden(w)
    assert (row["reason"], [m["name"] for m in row["meters"]]) == ("no_place", ["m3", "m9", "m10"])


def test_the_office_is_told_of_a_bill_that_counts_a_unit_of_somebody_else(w):
    w.parking()
    w.counts(DANA, "m1", "m3")
    w.bill(DANA, OCT)
    w.stand("m3", w.g.ids["a9"])
    (row,) = hidden(w)
    assert (row["customer_name"], row["bills"], row["reason"], row["meters"]) == (DANA, 1, "other_unit", [{"id": "m3", "name": "m3"}])


def test_the_office_is_told_of_a_bill_of_days_after_he_left_the_unit(w):
    """The bill of October is closed to him because he left, and there is nothing to correct in it."""
    w.parking(until="2026-10-31")
    w.bill(PARKING, OCT)
    assert hidden(w) == []
    w.bill(PARKING, NOV)
    (row,) = hidden(w)
    assert (row["bills"], row["reason"], row["meters"]) == (1, "other_unit", [{"id": "m3", "name": "m3"}])


def test_only_bills_that_somebody_should_have_been_shown_are_counted(w):
    """A person who is not marked, one who left, and the days before he came: nobody expects those bills in the app."""
    w.parking()
    w.bill(PARKING, OCT)
    w.stand("m3", None)
    assert len(hidden(w)) == 1
    for day, told in (("2026-10-15", 0), ("2026-10-01", 1)):
        w.since(DANA, day)
        w.sql("UPDATE tenant_card_units SET lives_from = ? WHERE id = 'p17'", day)
        assert len(hidden(w)) == told, "October has to be all hers"
    w.mark(DANA, DANA, sees=False)
    assert hidden(w) == []
    w.mark(DANA, DANA)
    w.sql("UPDATE tenant_cards SET lives_until = '2026-12-09' WHERE id = ?", w.g.cards[DANA]["id"])
    assert hidden(w) == [], "she left yesterday"
    w.after_leaving(30)
    assert len(hidden(w)) == 1


def test_a_water_bill_nobody_is_shown_is_told_to_whoever_keeps_the_water_bills(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    w.water_bill(DANA, OCT)
    w.holds(DANA, w.g.ids["b1"], "2026-10-01")
    (row,) = hidden(w)
    assert (row["kind"], row["reason"], [m["name"] for m in row["meters"]]) == ("water", "no_place", ["מד מים five"])


def test_the_hidden_bills_are_for_whoever_keeps_the_bills(w):
    w.api("GET", HIDDEN, None, 403, w.g.bind("noa", "tenants_manager"))
    w.switch(False)
    w.api("GET", HIDDEN, None, 404)


# ---------------------------------------------------------------- whose a corrected bill is

@pytest.mark.parametrize("kind", ["electricity", "water"])
def test_a_corrected_bill_is_shown_to_the_customer_it_was_made_for(w, monkeypatch, kind):
    """The account is another customer's by now, and he lived elsewhere on those days (whose the bill is: test_bill_correct_customer_2800)."""
    base = "/energy" if kind == "electricity" else WATER
    if kind == "water":
        w.turn_water_on(monkeypatch)
    bill, account = (w.bill(DANA, OCT), w.accounts[DANA]) if kind == "electricity" else (w.water_bill(DANA, OCT), w.waters[DANA])
    w.hand(account, ELI, base)
    draft = w.api("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": crid()}, 201)
    w.api("POST", f"{base}/bills/{draft['id']}/issue", {"row_version": draft["row_version"], "client_request_id": crid()})
    w.sign_in(DANA, PHONE_A)
    w.sign_in(ELI, PHONE_B)
    assert w.ids(DANA) == [draft["id"]] and w.ids(ELI) == []


def test_a_bill_sealed_in_another_name_is_nobodys(w):
    """The row says one customer and the paper another: it is shown to neither."""
    bill = w.bill(DANA, OCT)
    w.sql("UPDATE energy_bills SET snapshot_json = json_set(snapshot_json, '$.customer.id', ?) WHERE id = ?", w.customers[ELI]["billing"]["id"], bill["id"])
    w.sign_in(DANA, PHONE_A)
    w.sign_in(ELI, PHONE_B)
    assert w.ids(DANA) == w.ids(ELI) == []


# ---------------------------------------------------------------- how to pay

def pay(w, expect: int = 200, headers: dict | None = None, **fields):
    return w.put_pay(fields, expect, headers)


def shown(w, bill_id: str, name: str = DANA, kind: str = "electricity"):
    got = w.get(name, f"/{kind}/{bill_id}")
    assert TW.ResidentBill.model_validate(got).model_dump(mode="json", exclude_unset=True) == got
    return got["how_to_pay"]


def test_until_somebody_writes_it_nothing_is_said_of_how_to_pay(w):
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    now = w.api("GET", SETTINGS)
    assert EW.EnergyBillingSettings.model_validate(now).how_to_pay.model_dump() == {**EMPTY, "updated_at": None, "updated_by": None}
    assert shown(w, bill["id"]) is None


def test_how_to_pay_is_beside_a_bill_that_is_to_pay_and_nowhere_else(w):
    paid, open_ = w.bill(DANA, OCT), w.bill(DANA, NOV)
    w.paid(paid)
    w.sign_in(DANA, PHONE_A)
    saved = pay(w, **PAY)["how_to_pay"]
    assert {k: saved[k] for k in PAY} == PAY and saved["updated_at"] and saved["updated_by"]
    assert shown(w, open_["id"]) == PAY, "written after the bill was made: always the newest"
    assert shown(w, paid["id"]) is None
    w.report(DANA, open_["id"])
    assert shown(w, open_["id"]) == PAY, "a report is not a payment"
    pay(w, phone="03-1111111")
    assert shown(w, open_["id"]) == {**PAY, "phone": "03-1111111"}, "one field was changed and the others stay"
    for path in ("", "/usage", f"/electricity/{paid['id']}"):
        assert "000123456" not in w.g.get(w.phones[DANA], f"/api/bills{path}").text, path
    assert "000123456" not in w.report(DANA, open_["id"]).text
    w.get(DANA, f"/electricity/{open_['id']}/file")
    assert "000123456" not in json.dumps(w.drawn, ensure_ascii=False), "it is not on the paper"
    assert w.g.rows("SELECT COUNT(*) AS n FROM energy_bills WHERE instr(snapshot_json, '000123456')")[0]["n"] == 0
    w.paid(open_)
    assert shown(w, open_["id"]) is None


def test_how_to_pay_is_not_beside_a_correction_of_a_paid_bill_or_a_bill_of_nothing(w):
    bill = w.bill(DANA, OCT)
    w.paid(bill)
    again = w.correct(bill)
    zero = w.bill(DANA, NOV)
    w.sql("UPDATE energy_bills SET total = '0.00' WHERE id = ?", zero["id"])
    pay(w, **PAY)
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA, f"/electricity/{again['id']}")["bill"]["state"] == "corrected_after_payment"
    assert shown(w, again["id"]) is None and shown(w, zero["id"]) is None


def test_a_water_bill_is_paid_the_same_way(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    bill = w.water_bill(DANA, OCT)
    pay(w, **PAY)
    w.sign_in(DANA, PHONE_A)
    assert shown(w, bill["id"], kind="water") == PAY


@pytest.mark.parametrize("link", ["http://pay.example.com/x", "https://user:pass@pay.example.com/", "https://bank.example@other.example/", "javascript:alert(1)", "https://localhost/x",
                                  "pay.example.com", "https://pay.example.com/a b", "https://תשלום.example/", "https://pay.example.com\\@other.example", "https://" + "a" * 200 + ".example"])
def test_a_link_that_is_not_one_plain_https_address_is_refused(w, link):
    pay(w, link=PAY["link"])
    r = w.g.c.put(API + SETTINGS, json={"how_to_pay": {"link": link}})
    assert r.status_code == 422, r.text
    told = r.json()["details"]
    assert told["fields"] == ["how_to_pay.link"]
    assert told["problems"][0]["field"] == "how_to_pay.link" and told["problems"][0]["message"]
    assert w.api("GET", SETTINGS)["how_to_pay"]["link"] == PAY["link"]


@pytest.mark.parametrize("fields", [{"text": "x" * 501}, {"payee": "x" * 101}, {"account": 5}, {"iban": "x"}, {"updated_by": "מישהו"}, {"updated_at": "2020-01-01T00:00:00Z"}])
def test_a_field_that_is_too_long_or_unknown_is_refused(w, fields):
    pay(w, 422, **fields)


def test_marks_that_turn_the_text_around_are_taken_out(w):
    saved = pay(w, account="12\u202e345\u200f6", text="שורה\r\nשנייה\u2066", payee="שם\nארוך")["how_to_pay"]
    assert (saved["account"], saved["text"], saved["payee"]) == ("123456", "שורה\nשנייה", "שם ארוך")


def test_a_link_that_came_into_the_settings_another_way_is_not_sent(w):
    """An archive that was changed by hand: the settings are read as they are, and a resident gets no link that would be refused here."""
    bill = w.bill(DANA, OCT)
    pay(w, **PAY)
    w.sql("UPDATE settings SET value = replace(value, 'https://pay.example.com', 'http://pay.example.com') WHERE key = 'energy.billing'")
    w.sign_in(DANA, PHONE_A)
    assert shown(w, bill["id"]) == {**PAY, "link": ""}


def test_only_whoever_manages_the_billing_settings_writes_how_to_pay(w):
    pay(w, 403, w.g.bind("noa", "tenants_manager"), **PAY)
    assert w.api("GET", SETTINGS)["how_to_pay"]["account"] == ""


def test_the_log_says_who_changed_what_without_the_account_number(w):
    def logged():
        rows = w.g.rows("SELECT actor_user_id, details_json FROM audit_log WHERE action = 'energy.billing_settings.how_to_pay' ORDER BY rowid")
        assert all(r["actor_user_id"] for r in rows)
        return [json.loads(r["details_json"]) for r in rows]

    pay(w, account="000123456", link="https://pay.example.com/a", payee="ניהול מבנים לדוגמה")
    first = w.api("GET", SETTINGS)["how_to_pay"]
    pay(w, account="000123789", link="https://other.example.com/b")
    assert logged() == [
        {"fields": ["payee", "account", "link"], "account": {"from": "", "to": "···456"}, "link": {"from": "", "to": "pay.example.com"}},
        {"fields": ["account", "link"], "account": {"from": "···456", "to": "···789"}, "link": {"from": "pay.example.com", "to": "other.example.com"}}]
    assert first["updated_by"]
    before = w.api("GET", SETTINGS)["how_to_pay"]
    pay(w, account="000123789")
    w.api("PUT", SETTINGS, {"auto": {"delay_hours": 7}})
    assert len(logged()) == 2 and w.api("GET", SETTINGS)["how_to_pay"] == before, "nothing was changed"
    assert not w.g.rows("SELECT 1 AS x FROM audit_log WHERE instr(details_json, '000123')")
    pay(w, branch="12")
    pay(w, account="12")
    assert logged()[2:] == [{"fields": ["branch"]}, {"fields": ["account"], "account": {"from": "···789", "to": "···"}}], "too short to be told in part"


# ---------------------------------------------------------------- a backup

def archive(w, change=None):
    """A backup of what there is now; `change`: (the table, what becomes of its rows; None leaves the table out) - an older version's."""
    with w.g.db.connection() as conn:
        made = backup.backups_dir(w.g.settings) / backup.create(w.g.settings, conn)["name"]
    if change is None:
        return made
    path = made.with_name("older.zip")
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for name in src.namelist():
            table = name.removeprefix("data/").removesuffix(".json")
            if table not in change:
                dst.writestr(name, src.read(name))
            elif change[table] is not None:
                dst.writestr(name, json.dumps(change[table](json.loads(src.read(name))), ensure_ascii=False))
    return path


def restore(w, path, mode: str = "replace") -> dict:
    with w.g.db.connection() as conn:
        said = backup.restore(w.g.settings, conn, path, mode=mode)
    set_switch(w.g.db, "customers.enabled", True)
    return said["customers_left_out"]


def test_how_to_pay_is_in_the_backup(w):
    pay(w, **PAY)
    path = archive(w)
    pay(w, account="999")
    restore(w, path)
    assert {k: w.api("GET", SETTINGS)["how_to_pay"][k] for k in PAY} == PAY


def test_a_backup_from_before_how_to_pay_brings_none(w):
    def without(rows):
        for r in rows:
            if r["key"] == "energy.billing":
                r["value"] = json.dumps({k: v for k, v in json.loads(r["value"]).items() if k != "how_to_pay"})
        return rows

    w.api("PUT", SETTINGS, {"business": {"name": "ניהול מבנים לדוגמה"}})
    path = archive(w, {"settings": without})
    pay(w, **PAY)
    restore(w, path)
    now = w.api("GET", SETTINGS)
    assert now["how_to_pay"] == {**EMPTY, "updated_at": None, "updated_by": None} and now["business"]["name"] == "ניהול מבנים לדוגמה"


def test_a_mark_does_not_pass_to_the_number_a_restore_brings_back(w):
    """The archive is from before the customers, so they stay with their marks; the card is the archive's, with the number of that time."""
    path = archive(w, dict.fromkeys(("customers", "customer_holdings", "customer_contacts", "customer_not_same")))
    card = w.g.card_now(DANA)
    w.api("PATCH", f"/tenants/cards/{card['id']}", {"revision": card["revision"], "phone": PHONE_NEW})
    w.mark(DANA, DANA)
    w.mark(DANA, PARTNER)

    def marked():
        return {r["card_id"] for r in w.g.rows("SELECT card_id FROM customer_contacts WHERE sees_bills = 1")}

    ids = {name: w.g.cards[name]["id"] for name in (DANA, ELI, PARTNER)}
    assert marked() == set(ids.values())
    restore(w, path)
    assert marked() == {ids[ELI], ids[PARTNER]}, "the same number is the same person"
    trace = w.g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after' ORDER BY rowid")
    assert json.loads(trace[-1]["details_json"])["bill_marks_ended"] == 1
    path = archive(w)
    restore(w, path)
    assert marked() == {ids[ELI], ids[PARTNER]}, "an archive that knows the marks brings its own"


def test_a_contact_who_was_taken_off_the_customer_stays_off_after_a_merge(w):
    """CUSTOMER-ROLE-2800: the people of a customer who is here are the ones of today, so what he was let see does not come back either.
    Whoever is a contact today keeps what today says."""
    w.mark(DANA, PARTNER)
    path = archive(w)
    card = w.g.card_now(PARTNER)
    w.api("PATCH", f"/tenants/cards/{card['id']}", {"revision": card["revision"], "phone": PHONE_NEW})
    w.sql("DELETE FROM customer_contacts WHERE card_id = ?", card["id"])
    w.mark(ELI, ELI, False)

    def contacts():
        return {r["card_id"]: r["sees_bills"] for r in w.g.rows("SELECT card_id, sees_bills FROM customer_contacts")}

    ids = {name: w.g.cards[name]["id"] for name in (DANA, ELI, PARTNER)}
    assert contacts() == {ids[DANA]: 1, ids[ELI]: 0}
    for _ in range(2):
        assert restore(w, path, "merge") == {"contacts": 1}
        assert contacts() == {ids[DANA]: 1, ids[ELI]: 0}


def test_the_contact_of_an_erased_resident_is_told_once(w):
    """His card stays out, and his contact with it."""
    w.mark(DANA, PARTNER)
    path, card = archive(w), w.g.cards[PARTNER]["id"]
    w.sql("DELETE FROM customer_contacts WHERE card_id = ?", card)
    w.sql("UPDATE tenant_cards SET removed_at = '2026-12-01T08:00:00Z', purged_at = '2026-12-01T08:00:00Z' WHERE id = ?", card)
    assert restore(w, path, "merge") == {"residents": 1}
    assert w.g.rows("SELECT 1 FROM customer_contacts WHERE card_id = ?", card) == []


def test_a_card_that_a_merge_adds_brings_its_own_mark(w):
    """The number on it and the mark are of one time. A resident who is here comes back with a customer who is not here, and without the mark:
    his card is the one of today."""
    from smplwise.services import customer_restore

    dana, card = w.customers[DANA]["id"], w.g.cards[ELI]["id"]
    data = {"customer_contacts": [{"customer_id": dana, "card_id": "not-here", "sees_bills": 1}, {"customer_id": "gone", "card_id": card, "sees_bills": 1}, "not a row"]}
    with w.g.db.connection() as conn:
        assert customer_restore.leave_out(conn, data) == {"marks": 1}
    assert [r["sees_bills"] for r in data["customer_contacts"][:2]] == [1, 0]


# ---------------------------------------------------------------- a resident's file

def test_who_opened_a_bill_is_read_by_whoever_keeps_the_bills(w):
    """That a person receives bills is not told to a tenants manager who does not see that there are any."""
    bill = w.bill(DANA, OCT)
    w.sign_in(DANA, PHONE_A)
    w.get(DANA, f"/electricity/{bill['id']}")
    w.report(DANA, bill["id"])
    paths = (f"/tenants/cards/{w.g.cards[DANA]['id']}/file/activity", f"/tenants/units/{w.g.ids['a5']}/file/activity")

    def said(headers=None):
        return [sorted(r["action"] for r in w.api("GET", p, headers=headers)["rows"] if r["action"].startswith("bill.")) for p in paths]

    assert said() == [["bill.opened", "bill.reported"]] * 2
    noa = w.g.bind("noa", "tenants_manager")
    assert said(noa) == [[], []]
    for path in paths:
        assert bill["id"] not in json.dumps(w.api("GET", path, headers=noa)) and w.api("GET", path, headers=noa)["rows"], "the rest of the file is there"
        assert bill["id"] not in w.g.c.get(API + path.replace("/activity", "/export"), headers=noa).text
