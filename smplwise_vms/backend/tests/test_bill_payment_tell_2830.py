"""BILL-PAYMENT-TELL-2830 (docs/changes/BILL-PAYMENT-TELL-2830.md): whoever cancels a payment of a bill may also tell the resident, and it is off
unless he says so. The message says which bill, never why and never how much, and nobody but the residents of the bill and the office that keeps the
bills reads it. No real message leaves here: every name and number is invented."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, ELI, PARTNER, PHONE_A, PHONE_B, PHONE_PARTNER, WATER, build, close  # noqa: E402
from tenants_gate_world import API  # noqa: E402
from test_bill_paid_amount_2830 import BOTH, bill, now, pay, take_back  # noqa: E402

WHY = "נרשם בחשבון הלא נכון"  # what take_back writes as the reason
WHAT = {"/energy": "חשבון החשמל", WATER: "חשבון המים"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def feed(w, name: str = DANA) -> list[dict]:
    if name not in w.phones:
        w.sign_in(name, PHONE_A if name == DANA else PHONE_B)
    r = w.g.get(w.phones[name], "/api/messages")
    assert r.status_code == 200, r.text
    return r.json()["messages"]


def paid(w, base: str, amount: str = "100.00") -> tuple[dict, str]:
    """The October bill, 100.00, that was paid, and its payment. Dana has the app."""
    feed(w)
    b = pay(w, base, bill(w, base), amount)
    return b, b["payments"]["items"][-1]["id"]


def told(w, base: str, b: dict) -> list[dict]:
    return [e["details"] for e in w.api("GET", f"{base}/bills/{b['id']}/events")["items"] if e["action"] == "payment_told"]


@BOTH
def test_nobody_is_told_unless_the_worker_says_so(w, base):
    b, p = paid(w, base)
    assert b["payments"]["tell_to"] == 1
    take_back(w, base, b, p)
    assert (feed(w), told(w, base, b)) == ([], [])


@BOTH
def test_the_resident_is_told_which_bill_and_not_why(w, base):
    b, p = paid(w, base)
    assert take_back(w, base, b, p, tell=True)["state"] == "issued"
    [m] = feed(w)
    assert (m["title"], m["urgent"], m["author"]) == ("אישור התשלום בוטל", False, "management")
    assert m["body"] == f"אישור התשלום על {WHAT[base]} {b['number']} בוטל, והחשבון שוב לתשלום. הפרטים נמצאים במסך החשבונות."
    assert WHY not in json.dumps(m, ensure_ascii=False) and "100.00" not in m["body"]
    assert told(w, base, b) == [{"people": 1}]


@BOTH
def test_a_bill_that_is_still_paid_is_not_said_to_be_open(w, base):
    """40.00 and 100.00 were received for 100.00; without the 40.00 it is still paid."""
    b, first = paid(w, base, "40.00")
    b = pay(w, base, b, "100.00")
    assert take_back(w, base, b, first, tell=True)["state"] == "paid"
    [m] = feed(w)
    assert m["body"] == f"אישור תשלום על {WHAT[base]} {b['number']} בוטל. הפרטים נמצאים במסך החשבונות."


@BOTH
def test_a_mark_without_a_sum_too(w, base):
    feed(w)
    b = bill(w, base)
    w.paid(b, base)
    assert now(w, base, b)["payments"]["tell_to"] == 1
    w.api("POST", f"{base}/bills/{b['id']}/paid/cancel", {"reason": WHY, "tell": True})
    assert [m["title"] for m in feed(w)] == ["אישור התשלום בוטל"]


@BOTH
def test_a_neighbour_is_told_nothing(w, base):
    b, p = paid(w, base)
    feed(w, ELI)
    take_back(w, base, b, p, tell=True)
    assert (len(feed(w)), feed(w, ELI)) == (1, [])


@BOTH
def test_nobody_receives_the_bills_so_nobody_is_told(w, base):
    b, p = paid(w, base)
    w.mark(DANA, DANA, False)
    assert now(w, base, b)["payments"]["tell_to"] == 0
    assert take_back(w, base, b, p, tell=True)["state"] == "issued"
    assert (feed(w), told(w, base, b)) == ([], [])


@BOTH
def test_a_resident_whom_nothing_reaches_is_not_counted(w, base):
    """No app, and no WhatsApp number of the office."""
    b = pay(w, base, bill(w, base), "100.00")
    assert b["payments"]["tell_to"] == 0
    take_back(w, base, b, b["payments"]["items"][0]["id"], tell=True)
    assert told(w, base, b) == []


@BOTH
def test_pressed_twice_it_is_told_once(w, base):
    b, p = paid(w, base)
    take_back(w, base, b, p, tell=True)
    assert take_back(w, base, b, p, 409, tell=True)["code"] == "payment_cancelled"
    assert len(feed(w)) == 1


@BOTH
def test_what_is_refused_tells_nobody(w, base):
    b, p = paid(w, base)
    assert take_back(w, base, b, p, 422, reason=" ", tell=True)["code"] == "reason_required"
    assert take_back(w, base, b, p, 409, row_version=1, tell=True)["code"]
    assert feed(w) == []


@BOTH
def test_the_office_that_sends_messages_does_not_read_it(w, base):
    """The messages of a building are read also by its committee: a neighbour's payment is not theirs."""
    b, p = paid(w, base)
    take_back(w, base, b, p, tell=True)
    [m] = feed(w)
    assert w.g.c.get(f"{API}/tenants/messages").json()["messages"] == []
    assert w.g.c.get(f"{API}/tenants/messages").json()["total"] == 0
    for call in ("get", "post"):
        path = f"{API}/tenants/messages/{m['id']}" + ("" if call == "get" else "/withdraw")
        r = w.g.c.get(path) if call == "get" else w.g.c.post(path, json={"revision": 1})
        assert r.status_code == 404, r.text
    from smplwise.services.tenants import messages
    with w.g.db.connection(mode="read") as conn:
        assert messages._file_rows(conn, type("Office", (), {"holds": lambda *_: True})(), w.g.cards[DANA]["id"]) == []


@BOTH
def test_its_title_is_in_the_history_of_the_bill_only(w, base):
    b, p = paid(w, base)
    take_back(w, base, b, p, tell=True)
    [m] = feed(w)
    r = w.g.c.get(f"{API}/tenants/cards/{w.g.cards[DANA]['id']}/file/activity")
    assert r.status_code == 200, r.text
    assert "message.delivered" in {row["action"] for row in r.json()["rows"]} and m["title"] not in r.text


@BOTH
def test_a_resident_who_reads_english_reads_it_in_english(w, base):
    b, p = paid(w, base)
    w.sql("UPDATE tenant_cards SET lang = 'en' WHERE id = ?", w.g.cards[DANA]["id"])
    take_back(w, base, b, p, tell=True)
    [m] = feed(w)
    assert m["title"] == "Payment confirmation cancelled"
    kind = "electricity" if base == "/energy" else "water"
    assert m["body"] == f"The payment confirmation of {kind} bill {b['number']} was cancelled, and the bill is to pay again. The details are on the bills screen."


@BOTH
def test_a_refund_that_is_taken_back_is_not_a_payment_of_his(w, base):
    b, twenty = paid(w, base, "20.00")
    b = pay(w, base, b, "100.00")
    hundred = b["payments"]["items"][-1]["id"]
    b = take_back(w, base, b, hundred)  # 20.00 of 100.00 are left
    assert b["payments"]["received"] == "20.00"
    from smplwise.services import bill_message
    with w.g.db.connection() as conn:
        conn.execute("UPDATE bill_payments SET direction = 'out' WHERE id = ?", (twenty,))
        assert bill_message.is_told(conn, twenty) is False
        assert bill_message.is_told(conn, hundred) is True


@BOTH
def test_whatsapp_leaves_only_after_it_is_written(w, base, monkeypatch):
    from smplwise.services.tenants import messages

    b, p = paid(w, base)
    seen = []

    def dispatch(db, message_id, jobs, *, urgent, publishing):
        with db.connection(mode="read") as conn:
            seen.append((conn.execute("SELECT cancelled_at IS NOT NULL FROM bill_payments WHERE id = ?", (p,)).fetchone()[0],
                         conn.execute("SELECT state FROM tenant_messages WHERE id = ?", (message_id,)).fetchone()[0], urgent, publishing))

    monkeypatch.setattr(messages, "dispatch", dispatch)
    take_back(w, base, b, p, tell=True)
    assert seen == [(1, "sent", False, False)]


@BOTH
def test_a_message_about_a_bill_goes_with_the_last_of_its_readers(w, base):
    """Two of the household read it. A message to the whole building stays when both are erased."""
    from smplwise.services.tenants import privacy
    from smplwise.services.tenants.activity import SYSTEM

    w.sign_in(PARTNER, PHONE_PARTNER)
    w.mark(DANA, PARTNER)
    b, p = paid(w, base)
    assert b["payments"]["tell_to"] == 2
    take_back(w, base, b, p, tell=True)
    [about] = w.g.rows("SELECT * FROM tenant_messages")
    ordinary = {**about, "id": "to-the-building", "send_key": None}
    w.sql(f"INSERT INTO tenant_messages({', '.join(ordinary)}) VALUES ({', '.join('?' * len(ordinary))})", *ordinary.values())
    left = []
    for name in (DANA, PARTNER):
        with w.g.db.connection() as conn:
            privacy.erase_card(conn, w.g.settings.data_dir, w.g.cards[name]["id"], SYSTEM)
        left.append({m["id"] for m in w.g.rows("SELECT id FROM tenant_messages")})
    assert left == [{about["id"], "to-the-building"}, {"to-the-building"}]
