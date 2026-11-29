"""FIX-UTIL3-2571 (third deep review, COMMS-UTILITIES): CU3-04 - a bill voided and made again for the same period (instead of "correct") never bills again what the next bill already carried. Fakes only; no device."""
from __future__ import annotations

from test_energy_billing_api import NOV1, SEP1, SEPT, draft, issue, setup_billing, utc, w  # noqa: F401  (the billing world)

API = "/api/v1/energy"

# ---------------------------------------------------------------- CU3-04: void + new draft of the same period


API = "/api/v1/energy"


def test_a_voided_bill_made_again_never_bills_the_carried_stretch_twice(w):  # noqa: F811
    s = setup_billing(w)
    w.r.read("m1", SEP1, 0)
    w.r.read("m1", utc(2026, 9, 25, 21), 250_000)  # silent from 26.09
    sep = issue(w, draft(w, s["account"]["id"], SEPT).json()).json()
    w.r.read("m1", utc(2026, 10, 5, 21), 350_000)  # back on 6.10: 50 of the gap's 100 kWh belong to September
    w.r.read("m1", NOV1, 400_000)
    w.clock.at = utc(2026, 11, 2, 9)
    octb = issue(w, draft(w, s["account"]["id"], {"from": "2026-10-01", "to": "2026-10-31"}).json()).json()
    assert octb["snapshot"]["meters"][0]["carried_in_kwh"] == "50.00"
    v = w.c.post(f"{API}/bills/{sep['id']}/void", json={"reason": "הוחלף בטיוטה חדשה", "row_version": sep["row_version"]})
    assert v.status_code == 200 and v.json()["state"] == "void", v.text
    again = draft(w, s["account"]["id"], SEPT)
    assert again.status_code == 201, again.text
    assert again.json()["kwh"] == "250.00", "the October bill already carried the 50 kWh of 26-30.09"
    assert float(octb["kwh"]) + float(again.json()["kwh"]) == 400.0  # nothing lost, nothing twice
