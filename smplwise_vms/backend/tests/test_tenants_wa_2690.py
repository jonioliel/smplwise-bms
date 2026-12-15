"""TENANTS-WA-2690 (docs/changes/TENANTS-WA-2690.md; design docs/changes/CR-TENANTS-2690.md section 9, docs/security/TENANTS_RESIDENT_GATE.md
sections 6, 7 and T13): the two WhatsApp uses of Tenant Relations on the shared platform number.

The interface first (rows GATE / MSG / LINK / PAY build against it): `send_code` / `send_message` return a queued handle at once, with
no database work on the caller's thread, for any recipient (uniform answers); the outcome arrives once through the callback.
Fakes only: the fake `ha-whatsapp` transport (tests/fake_ha_whatsapp.py) and the interface fake (tests/tenants_wa_fake.py); no Home
Assistant, no phone, no network."""
from __future__ import annotations

import pytest
from tenants_wa_fake import FakeTenantsWa

from smplwise.services.tenants import wa

PHONE_KEY = "a" * 64


# ---------------------------------------------------------------- the interface and its fake

def test_send_code_checks_its_arguments_before_anything_else():
    for bad in ({"code": "12345"}, {"code": "12345a"}, {"minutes": 1}, {"minutes": 11}, {"minutes": True}, {"lang": "fr"},
                {"ref": "has space"}, {"ref": "x" * 65}):
        kw = {"phone_key": PHONE_KEY, "code": "123456", "minutes": 5, **bad}
        with pytest.raises(ValueError):
            wa.send_code(object(), **kw)


def test_send_message_checks_its_arguments():
    with pytest.raises(ValueError):
        wa.send_message(object(), card_id="", text="שלום")
    with pytest.raises(ValueError):
        wa.send_message(object(), card_id="c1", text="   ")


def test_the_fake_records_and_finishes_with_the_callback(monkeypatch):
    fake = FakeTenantsWa.install(monkeypatch)
    seen: list[wa.Outcome] = []
    h = wa.send_code(object(), phone_key=PHONE_KEY, code="654321", minutes=5, ref="att1", on_outcome=seen.append)
    assert fake.last_code(PHONE_KEY) == "654321"
    assert h.done() and h.outcome().state == wa.SENT and h.outcome().ref == "att1" and h.use == wa.USE_CODES
    assert seen == [h.outcome()]
    assert "654321" not in repr(h) and PHONE_KEY not in repr(h)


def test_the_fake_can_hold_and_settle(monkeypatch):
    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    seen: list[str] = []
    h = wa.send_message(object(), card_id="c1", text="שלום\x07 לכולם", ref="r1", on_outcome=lambda o: seen.append(o.state))
    assert not h.done() and h.outcome() is None
    assert fake.messages[0].text == "שלום לכולם"  # controls removed before the sending side sees the text
    assert fake.settle(h, wa.UNDELIVERED, "deadline")
    assert not fake.settle(h, wa.SENT)  # once only
    assert seen == [wa.UNDELIVERED] and h.outcome().reason == "deadline"


def test_a_cancelled_handle_reports_it():
    h = wa.Handle(wa.USE_MESSAGES, "r")
    assert h.cancel() and h.cancelled
    wa.complete(h, wa.CANCELLED, "withdrawn")
    assert not h.cancel()
