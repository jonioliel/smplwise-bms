"""METERS-RATIO-2790: the electricity bills of six accounts over two months - plain meters, a calibrated one, a replaced one, time-of-use prices
and meters behind a transformer - as snapshots and as the printed page. It uses only what TRAIN-2780 (85b1fbf5e) has too, and since
BILL-SAME-DAYS-WARN-2800 the confirmation that the second bill of one meter asks for: its record there (tests/fixtures/bill_ratio_2790.json)
is what this version must answer for every bill (tests/test_meters_ratio_2790.py)."""
from __future__ import annotations

import copy
import datetime as dt
import re
import uuid
from typing import Any

from smplwise.services import bill_pdf_html, bill_pdf_model
from smplwise.services import energy_store as st
from test_energy_store import add_meter, feed, local

E = "/api/v1/energy"
UTC = dt.timezone.utc
NOW = dt.datetime(2026, 11, 2, 9, 0, tzinfo=UTC)  # what the bills take for now (energy_billing.now_utc)
DAYS = [(8, 1), (9, 1), (9, 16), (10, 1), (10, 9)]
LATER = [(10, 10), (10, 16), (11, 1), (11, 2)]


def _z(at: dt.datetime) -> str:
    return at.astimezone(UTC).isoformat().replace("+00:00", "Z")


def ok(r: Any, code: int = 200) -> Any:
    assert r.status_code == code, r.text
    return r.json()


def set_ratio(db, mid: str, ratio: float) -> None:
    with db.connection() as conn:
        conn.execute("UPDATE energy_meters SET ratio = ? WHERE id = ?", (ratio, mid))


def tariffs(c) -> tuple[str, str]:
    ok(c.post(f"{E}/vat-rates", json={"effective_from": "2026-01-01", "rate_percent": "18"}), 201)
    fixed = ok(c.post(f"{E}/tariffs", json={"name": "fixed", "price": "0.5000", "price_mode": "ex_vat", "effective_from": "2026-01-01"}), 201)["id"]
    from test_energy_tou_billing import definition

    tou = ok(c.post(f"{E}/tariffs", json={"name": "hours", "kind": "tou", "definition": definition(), "price_mode": "ex_vat", "effective_from": "2026-01-01"}), 201)["id"]
    return fixed, tou


def account(c, name: str, formula: str, tariff: str) -> str:
    cid = ok(c.post(f"{E}/customers", json={"name": f"customer {name}"}), 201)["id"]
    return ok(c.post(f"{E}/accounts", json={"name": name, "customer_id": cid, "formula": {"text": formula}, "tariff_id": tariff, "period_months": 1,
                                            "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"}), 201)["id"]


def draft(c, aid: str, frm: str, to: str) -> dict:
    return ok(c.post(f"{E}/accounts/{aid}/bills", json={"period": {"from": frm, "to": to}, "client_request_id": uuid.uuid4().hex}), 201)


def issue(c, bill: dict, said: dict | None = None) -> dict:
    """`said`: what is told before the issue; somebody saw it, and an unusual reading has a reason (BILL-JUMP-HOLD-2800). None: there is nothing to
    tell, and the bill is refused when there is."""
    seen = {} if said is None else {"seen": said["revision"], **({"reason": "checked"} if said["reason_required"] else {})}
    return ok(c.post(f"{E}/bills/{bill['id']}/issue", json={"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex, **seen}))


def page(snapshot: dict) -> str:
    return bill_pdf_html.build_html(bill_pdf_model.coerce_snapshot(snapshot), has_logo=False)


def _plain(v: Any, ids: dict[str, str]) -> Any:
    if isinstance(v, dict):
        return {k: _plain(x, ids) for k, x in v.items() if k != "software_version"}
    if isinstance(v, list):
        return [_plain(x, ids) for x in v]
    if isinstance(v, str):
        return re.sub(r"\b[0-9a-f]{16,40}\b", lambda m: ids.setdefault(m.group(0), f"<id{len(ids)}>"), v)
    return v


def story(c, db, settings) -> dict[str, dict]:
    """{account and month: {"snapshot", "html"}}. The clock of the bills is NOW (the test sets it)."""
    store = st.store_for(settings)
    ids = {n: add_meter(db, n) for n in ("plain", "swapped", "eighty", "sixty")}
    set_ratio(db, ids["eighty"], 80)
    set_ratio(db, ids["sixty"], 60)
    step = {"plain": 137_250, "swapped": 41_333, "eighty": 80 * 12_345, "sixty": 60 * 7_777}  # Wh of real energy between two readings
    for n, mid in ids.items():
        feed(store, mid, [(local(2026, m, d), 1_000_000 + i * step[n]) for i, (m, d) in enumerate(DAYS)])
    rev = lambda mid: ok(c.get(f"{E}/meters/{mid}"))["revision"]  # noqa: E731
    at = _z(local(2026, 10, 10))
    ok(c.post(f"{E}/meters/{ids['swapped']}/replace", json={"revision": rev(ids["swapped"]), "at": at, "old_final_reading_kwh": 1170.5, "new_start_reading_kwh": 3.25}))
    ok(c.post(f"{E}/meters/{ids['sixty']}/replace", json={"revision": rev(ids["sixty"]), "at": at, "old_final_reading_kwh": 47808.0 / 1000 + 0.02,
                                                          "new_start_reading_kwh": 5, "ratio": 40, "confirm": True}))
    base = {"plain": 1_000_000 + 5 * step["plain"], "swapped": 3_250, "eighty": 1_000_000 + 5 * step["eighty"], "sixty": 200_000}
    for n, mid in ids.items():
        feed(store, mid, [(local(2026, m, d, 1 if (m, d) == (10, 10) else 0), base[n] + i * step[n]) for i, (m, d) in enumerate(LATER)])
    ok(c.post(f"{E}/meters/{ids['plain']}/calibrations", json={"effective_date": "2026-10-16", "factor": "1.05", "offset_kwh": 12.5}))
    ok(c.post(f"{E}/meters/{ids['plain']}/manual-readings", json={"read_at": _z(local(2026, 9, 8)), "value": 1200.75, "unit": "kWh"}))
    fixed, tou = tariffs(c)
    accounts = {
        "plain": account(c, "plain", "[plain] + 0.5 * [swapped]", fixed), "hours": account(c, "hours", "[plain]", tou),
        "eighty": account(c, "eighty", "[eighty]", fixed), "sixty": account(c, "sixty", "[sixty]", fixed),
        "eighty-hours": account(c, "eighty-hours", "[eighty]", tou), "mixed": account(c, "mixed", "[plain] + [eighty]", fixed)}
    out: dict[str, dict] = {}
    names: dict[str, str] = {}

    def keep(key: str, bill: dict) -> None:
        out[key] = {"snapshot": _plain(copy.deepcopy(bill["snapshot"]), names), "html": _plain(page(bill["snapshot"]), names)}

    asked: dict[str, list[str]] = {}
    for n, aid in accounts.items():
        september = draft(c, aid, "2026-09-01", "2026-09-30")
        told = ok(c.get(f"{E}/bills/{september['id']}/before-issue"))
        asked[n] = [b["account_name"] for b in told["billed"]]
        keep(f"{n} 09", issue(c, september, told))
        keep(f"{n} 10", draft(c, aid, "2026-10-01", "2026-10-31"))
    assert asked == {"plain": [], "hours": ["plain"], "eighty": [], "sixty": [], "eighty-hours": ["eighty"], "mixed": ["plain", "hours", "eighty", "eighty-hours"]}
    return out
