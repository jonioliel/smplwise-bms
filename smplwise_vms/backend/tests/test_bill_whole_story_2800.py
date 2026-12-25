"""BILL-WHOLE-STORY-2800: three months of bills as one story, with every change that version 2.80 knows falling on the same meters.

A false jump that was billed and corrected, a transformer ratio that was typed wrong, a meter that was replaced, a resident who left at two in the
afternoon and the next one who came two days later, a bill that was cancelled, days without a bill, a second bill over billed days, a payment and
a bill corrected after it, the water beside all of it, and who does what: `RAKEFET` has the role "customer management" and nothing else.

After every step the books are read (`Story.books`): all the bills, the hours between two customers and the days without a bill are what the meters
measured, no hour is on two bills and none is on none. Beside them, what each resident's phone gets. Every number is counted by hand from the hours."""
from __future__ import annotations

import pytest
from bill_whole_story_world import DANA, E, ELI, NOAM, PHONE_NOAM, WATER, at, build, close

RAKEFET = "rakefet"
SEP, OCT, NOV = ("2026-09-01", "2026-09-30"), ("2026-10-01", "2026-10-31"), ("2026-11-01", "2026-11-30")
FIVE, NINE, WATER_FIVE, WATER_NINE = "חשמל 5", "חשמל 9", "מים 5", "מים 9"


@pytest.fixture()
def s(settings, monkeypatch):
    story = build(settings, monkeypatch)
    yield story
    close(story)


def test_three_months_of_bills_are_what_was_measured(s):
    s.g.bind(RAKEFET, "customers_manager")

    # ---- 10 September: the number of "חשמל 5" jumps by ten. Behind 40, that is 400 kWh nobody used.
    s.go(at(9, 10, 8, 30))
    s.meters[FIVE].jumps.append((s.now, 10))
    s.go(at(10, 2, 9))

    # ---- 2 October: the bills of September. 720 hours: 0.8 an hour and the jump, 2 an hour, 20 and 50 litres an hour.
    first = s.draft("energy", DANA, *SEP, user=RAKEFET)
    assert (first["kwh"], first["total"], first["waits_for"]) == ("976.00", "575.84", "meter_reading")
    [jump] = s.said("energy", first, RAKEFET)["readings"]
    assert (jump["kind"], jump["take_off"]) == ("jump", "400.00")
    first = s.issue("energy", first, RAKEFET, seen=s.said("energy", first)["revision"], reason="נראה לי בסדר")
    eli = [s.bill("energy", ELI, *SEP, user=RAKEFET), s.bill("water", ELI, *SEP, user=RAKEFET)]
    water = s.bill("water", DANA, *SEP, user=RAKEFET)
    assert [(b.get("kwh") or b.get("m3"), b["total"]) for b in (*eli, water)] == [("1440.00", "849.60"), ("36.000", "637.20"), ("14.400", "254.88")]
    assert s.books(FIVE, at(10, 2)) == ["01.09 00:00 - 01.10 00:00 חשבון דנה 976", "01.10 00:00 - 02.10 00:00 פתוח 19.2"]
    s.sees(DANA, first, water)
    s.sees(ELI, *eli)

    # ---- 5 October: the transformer is a 50. September is billed, so it holds from October; the count goes on.
    s.go(at(10, 5, 9))
    assert s.correct_ratio(FIVE, 50, "2026-09-01", 409)["code"] == "ratio_billed"
    s.correct_ratio(FIVE, 50, "2026-10-01")
    assert s.books(FIVE, at(10, 5)) == ["01.09 00:00 - 01.10 00:00 חשבון דנה 976", "01.10 00:00 - 05.10 00:00 פתוח 96"]

    # ---- 6 October: דנה says it cannot be. The bill of September is corrected, without the jump and with the ratio it was billed with.
    s.go(at(10, 6, 9))
    s.api("POST", f"{E}/bills/{first['id']}/correct", {"client_request_id": "x" * 32}, 403, RAKEFET)
    again = s.api("POST", f"{E}/bills/{first['id']}/correct", {"client_request_id": "x" * 32}, 201)
    assert again["kwh"] == "976.00"
    s.sees(DANA, first, water)
    [jump] = s.said("energy", again)["readings"]
    again = s.api("POST", f"{E}/bills/{again['id']}/jumps", {"row_version": again["row_version"], "meter_id": jump["meter"]["id"], "at": jump["at"],
                                                              "amount": jump["take_off"], "reason": "המונה במקום מראה פחות"})
    again = s.issue("energy", again)
    assert (again["kwh"], again["total"]) == ("576.00", "339.84")
    september = "01.09 00:00 - 01.10 00:00 חשבון דנה 576 (הוסר 400)"
    assert s.books(FIVE, at(10, 6)) == [september, "01.10 00:00 - 06.10 00:00 פתוח 120"]
    s.sees(DANA, again, water)

    # ---- 12 October, 10:30: another meter, behind a 20. It shows 3 when it is put in.
    s.replace(FIVE, at(10, 12, 10, 30), shows=3, ratio=20)
    s.go(at(10, 18, 10))
    assert s.books(FIVE, at(10, 18)) == [september, "01.10 00:00 - 18.10 00:00 פתוח 408"]

    # ---- 18 October: דנה left on the 15th at 14:00, נועם entered on the 17th at 09:00. Taken back once, and done again.
    done = s.turn(at(10, 15, 14), at(10, 17, 9), RAKEFET)
    said = {a["medium"]: (a["final"]["quantity"], a["final"]["total"], a["empty"]["quantity"]) for a in s.plan["accounts"]}
    assert said == {"energy": ("350.00", "206.50", "43.00"), "water": ("7.000", "123.90", "0.860")}
    turned = [september, "01.10 00:00 - 15.10 14:00 טיוטה דנה 350", "15.10 14:00 - 17.10 09:00 ריק 43", "17.10 09:00 - 18.10 00:00 פתוח 15"]
    assert s.books(FIVE, at(10, 18)) == turned
    s.undo(done, RAKEFET)
    assert s.books(FIVE, at(10, 18)) == [september, "01.10 00:00 - 18.10 00:00 פתוח 408"]
    s.turn(at(10, 15, 14), at(10, 17, 9), RAKEFET)
    assert s.books(FIVE, at(10, 18)) == turned
    assert s.books(WATER_FIVE, at(10, 18)) == ["01.09 00:00 - 01.10 00:00 חשבון דנה 14.4", "01.10 00:00 - 15.10 14:00 טיוטה דנה 7",
                                               "15.10 14:00 - 17.10 09:00 ריק 0.86", "17.10 09:00 - 18.10 00:00 פתוח 0.3"]
    finals = [s.issue(m, next(b for b in s.bills(m) if b["state"] == "draft"), RAKEFET) for m in ("energy", "water")]
    assert [b["total"] for b in finals] == ["206.50", "123.90"]
    assert s.g.rows("SELECT 1 FROM tenant_cards WHERE name = ?", NOAM) == []  # her role registers no residents: whoever manages them does
    card = s.g.card("a5", NOAM, PHONE_NOAM, lives_from="2026-10-17")
    s.api("POST", f"/customers/{s.customers[NOAM]['id']}/contacts", {"card_id": card["id"], "sees_bills": True})
    s.sign_in(NOAM, PHONE_NOAM)
    s.sees(DANA, again, water, *finals)
    s.sees(NOAM)

    # ---- 2 November: the bills of October. 352 hours of נועם, the one that came twice too, and 745 of אלי.
    s.put_pay(payee="ועד הבית לדוגמה", bank="10", branch="001", account="123456")
    s.go(at(11, 2, 9))
    noam = [s.bill(m, NOAM, "2026-10-17", "2026-10-31", user=RAKEFET) for m in ("energy", "water")]
    october = s.bill("energy", ELI, *OCT, user=RAKEFET)
    eli.append(s.bill("water", ELI, *OCT, user=RAKEFET))
    assert [(b.get("kwh") or b.get("m3"), b["total"]) for b in (*noam, october, eli[-1])] == [
        ("352.00", "207.68"), ("7.040", "124.61"), ("1490.00", "879.10"), ("37.250", "659.33")]
    settled = [september, "01.10 00:00 - 15.10 14:00 חשבון דנה 350", "15.10 14:00 - 17.10 09:00 ריק 43"]
    assert s.books(FIVE, at(11, 2)) == [*settled, "17.10 09:00 - 01.11 00:00 חשבון נועם 352", "01.11 00:00 - 02.11 00:00 פתוח 24"]
    s.sees(DANA, again, water, *finals)
    s.sees(NOAM, *noam)
    s.sees(ELI, *eli, october)
    assert (s.month(DANA, "2026-10"), s.month(NOAM, "2026-10")) == (
        {"electricity": ("2026-10-01", "2026-10-15", "350.00"), "water": ("2026-10-01", "2026-10-15", "7.000")},
        {"electricity": ("2026-10-17", "2026-10-31", "352.00"), "water": ("2026-10-17", "2026-10-31", "7.040")})

    # ---- 3 November: the bill of אלי for October is cancelled. The days wait, are given up, are taken back, and are billed again.
    s.go(at(11, 3, 9))
    s.api("POST", f"{E}/bills/{october['id']}/void", {"reason": "טעות"}, 403, RAKEFET)
    s.api("POST", f"{E}/bills/{october['id']}/void", {"reason": "טעות"})
    nine = ["01.09 00:00 - 01.10 00:00 חשבון אלי 1440", "01.11 00:00 - 03.11 00:00 פתוח 96"]
    assert s.books(NINE, at(11, 3)) == [nine[0], "01.10 00:00 - 01.11 00:00 חסר חשבון אלי 1490", nine[1]]
    s.sees(ELI, *eli)
    path = f"{E}/accounts/{s.accounts['energy', ELI]['id']}/days-without-bill"
    s.api("POST", path, {"from": OCT[0], "to": OCT[1], "reason": "הוסכם איתו"})
    assert s.books(NINE, at(11, 3)) == [nine[0], "01.10 00:00 - 01.11 00:00 בלי חשבון אלי 1490", nine[1]]
    s.api("DELETE", f"{path}?from={OCT[0]}&to={OCT[1]}")
    draft = s.draft("energy", ELI, *OCT, user=RAKEFET)
    assert s.books(NINE, at(11, 3)) == [nine[0], "01.10 00:00 - 01.11 00:00 טיוטה אלי 1490", nine[1]]
    eli.append(s.issue("energy", draft, RAKEFET))
    assert s.books(NINE, at(11, 3)) == [nine[0], "01.10 00:00 - 01.11 00:00 חשבון אלי 1490", nine[1]]
    s.sees(ELI, *eli)

    # ---- 4 November: a second account over the meter of A-5, for אלי. Its bill is said to be of billed days, is issued anyway, and is cancelled.
    s.go(at(11, 4, 9))
    before, november = s.books(FIVE, at(11, 4)), s.month(ELI, "2026-11")
    wrong = s.accounts.pop(("energy", ELI))
    twice = s.draft("energy", s.second(ELI, FIVE), *OCT)
    s.accounts["energy", ELI] = wrong
    told = s.said("energy", twice)
    assert (twice["kwh"], twice["total"]) == ("745.00", "439.55")
    assert {(b["bill_id"], b["from"], b["to"]) for b in told["billed"]} == {(finals[0]["id"], "2026-10-01", "2026-10-15"), (noam[0]["id"], "2026-10-17", "2026-10-31")}
    assert s.api("POST", f"{E}/bills/{twice['id']}/issue", {"row_version": twice["row_version"], "client_request_id": "y" * 32}, 409)["code"] == "issue_needs_confirmation"
    twice = s.issue("energy", twice, seen=told["revision"])
    s.twice.add(twice["id"])
    # a bill in his name is his, and is in his October; what the meter of the other home measures is not, and nobody else sees anything of it
    for card, mine in ((DANA, [again, water, *finals]), (NOAM, noam), (ELI, [*eli, twice])):
        s.sees(card, *mine)
    assert (s.month(ELI, "2026-10")["electricity"][2], s.month(ELI, "2026-11")) == ("2235.00", november)
    s.api("POST", f"{E}/bills/{twice['id']}/void", {"reason": "חשבון על מונה של אחר"})
    s.twice.clear()
    s.sees(ELI, *eli)
    assert (s.month(ELI, "2026-10")["electricity"][2], s.month(ELI, "2026-11")) == ("1490.00", november)
    assert s.books(FIVE, at(11, 4)) == before

    # ---- 5 November: נועם says he paid, the office confirms, and the bill is corrected after that.
    s.go(at(11, 5, 9))
    assert (s.says_paid(NOAM, noam[0]), s.says_paid(NOAM, finals[0]), s.says_paid(ELI, noam[0])) == (200, 404, 404)
    s.api("POST", f"{E}/bills/{noam[0]['id']}/paid", {}, 403, RAKEFET)
    s.api("POST", f"{E}/bills/{noam[0]['id']}/paid", {"at": "2026-11-05"})
    assert s.books(FIVE, at(11, 5))[3] == "17.10 09:00 - 01.11 00:00 שולם נועם 352"
    assert s.resident(NOAM, f"/electricity/{noam[0]['id']}")["bill"]["state"] == "paid"
    s.put_pay(payee="ועד הבית לדוגמה", bank="10", branch="001", account="654321")
    fixed = s.issue("energy", s.api("POST", f"{E}/bills/{noam[0]['id']}/correct", {"client_request_id": "v" * 32}, 201))
    row = s.resident(NOAM, f"/electricity/{fixed['id']}")
    assert (row["bill"]["state"], row["bill"]["corrected"], row["how_to_pay"], fixed["kwh"]) == (
        "corrected_after_payment", {"number": noam[0]["number"], "paid_total": "207.68", "paid_on": "2026-11-05", "difference": "0.00", "settles": None}, None, "352.00")
    assert "how_to_pay" not in fixed["snapshot"], "nobody is asked for this money again"
    noam[0] = fixed
    s.sees(NOAM, *noam)
    # the paper keeps the account it was issued with, and the phone says the same one (RESIDENT-BANK-AS-PRINTED-2810); what was issued before there was any has none
    assert noam[1]["snapshot"]["how_to_pay"]["account"] == "123456" and "how_to_pay" not in finals[1]["snapshot"]
    assert s.resident(NOAM, f"/water/{noam[1]['id']}")["how_to_pay"]["account"] == "123456"

    # ---- 2 December: the bills of November, and the books of the three months.
    s.go(at(12, 2, 9))
    noam += [s.bill(m, NOAM, *NOV, user=RAKEFET) for m in ("energy", "water")]
    eli += [s.bill(m, ELI, *NOV, user=RAKEFET) for m in ("energy", "water")]
    assert s.books(FIVE, at(12, 1)) == [*settled, "17.10 09:00 - 01.11 00:00 חשבון נועם 352", "01.11 00:00 - 01.12 00:00 חשבון נועם 720"]
    assert s.books(NINE, at(12, 1)) == [nine[0], "01.10 00:00 - 01.11 00:00 חשבון אלי 1490", "01.11 00:00 - 01.12 00:00 חשבון אלי 1440"]
    assert s.books(WATER_FIVE, at(12, 1)) == [
        "01.09 00:00 - 01.10 00:00 חשבון דנה 14.4", "01.10 00:00 - 15.10 14:00 חשבון דנה 7", "15.10 14:00 - 17.10 09:00 ריק 0.86",
        "17.10 09:00 - 01.11 00:00 חשבון נועם 7.04", "01.11 00:00 - 01.12 00:00 חשבון נועם 14.4"]
    assert s.books(WATER_NINE, at(12, 1)) == [
        "01.09 00:00 - 01.10 00:00 חשבון אלי 36", "01.10 00:00 - 01.11 00:00 חשבון אלי 37.25", "01.11 00:00 - 01.12 00:00 חשבון אלי 36"]
    for card, mine in ((DANA, [again, water, *finals]), (NOAM, noam), (ELI, eli)):
        s.sees(card, *mine)
    assert s.api("GET", "/resident-bills/hidden")["items"] == []

    # what is on the paper of each: his own hours, his own numbers and nobody else
    last, first = s.paper(DANA, "energy", finals[0]), s.paper(NOAM, "energy", noam[0])
    before = [[(p["from"], p["to"], p["kwh"]) for p in b["snapshot"]["history"]["previous"]] for b in (finals[0], noam[0], noam[-2])]
    assert before == [[(*SEP, "576.00")], [], [("2026-10-17", "2026-10-31", "352.00")]]
    assert "14:00" in last and "350.00" in last and "נועם" not in last and "123456" not in last
    assert "09:00" in first and "352.00" in first and "דנה" not in first and "350" not in first


def test_the_same_months_by_themselves_and_the_turnover_is_written_down_late(s):
    """Every bill is made and issued by the morning run. דנה left in the middle of October, and nobody wrote it down before her bill of all October
    was issued. It is cancelled, and October is divided after it."""
    for (medium, _whose), account in s.accounts.items():
        base = {"energy": E, "water": WATER}[medium]
        s.api("PATCH", f"{base}/accounts/{account['id']}", {"base_revision": account["revision"], "auto_mode": "issue"})
    s.automatic = True
    s.go(at(10, 5, 9))
    assert s.books(FIVE, at(10, 5)) == ["01.09 00:00 - 01.10 00:00 חשבון דנה 576", "01.10 00:00 - 05.10 00:00 פתוח 76.8"]
    s.correct_ratio(FIVE, 50, "2026-10-01")
    s.replace(FIVE, at(10, 12, 10, 30), shows=3, ratio=20)
    s.go(at(11, 3, 9))
    september = "01.09 00:00 - 01.10 00:00 חשבון דנה 576"
    assert s.books(FIVE, at(11, 3)) == [september, "01.10 00:00 - 01.11 00:00 חשבון דנה 745", "01.11 00:00 - 03.11 00:00 פתוח 48"]
    october = {m: [b for b in s.bills(m) if b["snapshot"]["customer"]["name"] == DANA and b["period"]["from"] == OCT[0]] for m in ("energy", "water")}

    by_hand = ("first_bill_by_hand", "first_bill_by_hand")
    s.turn(at(10, 15, 14), at(10, 17, 9), blocked=("billed_after", "billed_after"), missing=by_hand)
    for medium, [bill] in october.items():
        s.api("POST", f"{E if medium == 'energy' else WATER}/bills/{bill['id']}/void", {"reason": "הדיירת עזבה ב-15.10"})
    s.turn(at(10, 15, 14), at(10, 17, 9), missing=by_hand)
    turned = [september, "01.10 00:00 - 15.10 14:00 טיוטה דנה 350", "15.10 14:00 - 17.10 09:00 ריק 43", "17.10 09:00 - 01.11 00:00 מחכה לחשבון נועם 352"]
    assert s.books(FIVE, at(11, 3)) == [*turned, "01.11 00:00 - 03.11 00:00 פתוח 48"]

    s.go(at(12, 8, 9))  # five weeks: a draft that waits longer than 30 days is still there, and November was made by itself
    assert s.books(FIVE, at(12, 1)) == [*turned, "01.11 00:00 - 01.12 00:00 חשבון נועם 720"]
    # the days before his account was opened are billed by hand, and her last bill after five weeks; that one is cancelled, given up, and made again
    noam = s.bill("energy", NOAM, "2026-10-17", "2026-10-31")
    [final] = [b for b in s.bills("energy") if b["state"] == "draft"]
    final = s.issue("energy", final)
    s.api("POST", f"{E}/bills/{final['id']}/void", {"reason": "שם שגוי"})
    rest = ["15.10 14:00 - 17.10 09:00 ריק 43", "17.10 09:00 - 01.11 00:00 חשבון נועם 352", "01.11 00:00 - 01.12 00:00 חשבון נועם 720"]
    assert s.books(FIVE, at(12, 1)) == [september, "01.10 00:00 - 15.10 14:00 חסר חשבון דנה 350", *rest]
    path = f"{E}/accounts/{s.accounts['energy', DANA]['id']}/days-without-bill"
    s.api("POST", path, {"from": "2026-10-01", "to": "2026-10-15", "reason": "הוסכם איתה"})
    assert s.books(FIVE, at(12, 1)) == [september, "01.10 00:00 - 15.10 14:00 בלי חשבון דנה 350", *rest]
    s.api("DELETE", f"{path}?from=2026-10-01&to=2026-10-15")
    assert s.bill("energy", DANA, "2026-10-01", "2026-10-15")["total"] == "206.50"
    assert s.books(FIVE, at(12, 1)) == [september, "01.10 00:00 - 15.10 14:00 חשבון דנה 350", *rest]
    assert s.books(FIVE, at(12, 8)) == [september, "01.10 00:00 - 15.10 14:00 חשבון דנה 350", *rest, "01.12 00:00 - 08.12 00:00 פתוח 168"]
    assert s.books(WATER_FIVE, at(12, 8)) == [
        "01.09 00:00 - 01.10 00:00 חשבון דנה 14.4", "01.10 00:00 - 15.10 14:00 טיוטה דנה 7", "15.10 14:00 - 17.10 09:00 ריק 0.86",
        "17.10 09:00 - 01.11 00:00 מחכה לחשבון נועם 7.04", "01.11 00:00 - 01.12 00:00 חשבון נועם 14.4", "01.12 00:00 - 08.12 00:00 פתוח 3.36"]


@pytest.mark.parametrize("ratio, kwh, took", [(50, "745.00", "500"), (20, "298.00", "200")])
def test_a_jump_that_was_taken_off_before_the_ratio_was_corrected(s, ratio, kwh, took):
    """The number of the meter jumps by ten and shows 14.90 more in October. Behind the 40 that was typed, the jump is 400 kWh, and it is taken off the
    draft. Then the ratio is corrected from 1 October, and the ten on the meter are 500 kWh, or 200. What is left has to be the 14.90 alone."""
    s.go(at(10, 10, 8, 30))
    s.meters[FIVE].jumps.append((s.now, 10))
    s.go(at(11, 2, 9))
    s.bill("energy", DANA, *SEP)
    draft = s.draft("energy", DANA, *OCT)
    [jump] = s.said("energy", draft)["readings"]
    assert (draft["kwh"], jump["take_off"]) == ("996.00", "400.00")
    draft = s.api("POST", f"{E}/bills/{draft['id']}/jumps", {"row_version": draft["row_version"], "meter_id": jump["meter"]["id"], "at": jump["at"],
                                                              "amount": jump["take_off"], "reason": "המונה במקום מראה פחות"})
    assert draft["kwh"] == "596.00"
    s.correct_ratio(FIVE, ratio, "2026-10-01")
    [draft] = [b for b in s.bills("energy") if b["state"] == "draft"]
    assert (draft["kwh"], draft["waits_for"], s.said("energy", draft)["readings"]) == (kwh, None, [])
    assert s.books(FIVE, at(11, 1))[1] == f"01.10 00:00 - 01.11 00:00 טיוטה דנה {kwh.removesuffix('.00')} (הוסר {took})"
