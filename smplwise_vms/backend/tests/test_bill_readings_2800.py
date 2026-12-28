"""BILL-SAME-DAYS-WARN-2800, the second rule: before a bill is issued, the person is told of a step of its meters that was not an ordinary
reading: a jump, whether it was counted or not, a counter that restarted, or a reading that is still held and was not counted. The day and the
amount of that step are said, for every meter of the formula (a meter that is taken off changes the bill too). The same window, the same
`seen`, the same record, and the automatic generation leaves the bill a draft that says why.
Days whose readings were deleted already cannot be checked: that is said, and it stops nothing.

The API on fakes (the world of test_energy_billing_api), the steps themselves on the real store of the readings."""
from __future__ import annotations

import datetime as dt
import json

import pytest

from energy_billing_world import utc
from smplwise.db import Database
from smplwise.services import energy_billing as eb
from smplwise.services import energy_counter as ec
from smplwise.services import energy_store as st
from smplwise.services import notify_policy as pol
from smplwise.services import water_meters as wm
from test_bill_same_days_2800 import MAIN, _backdate, _days, _draft, _issue, _notices, _water_issue
from test_energy_billing_api import API, OCT1, W, golden_readings, setup_billing, w  # noqa: F401 - `w` is the fixture
from test_water_billing_s3 import TZ, account, app, local  # noqa: F401 - `app` is the fixture
from test_water_billing_s3 import setup_billing as water_world

DAY10 = utc(2026, 9, 10, 9)
NOTHING = {"billed": [], "readings": [], "small": [], "removed": [], "unbilled_hours": [], "unchecked_until": None, "revision": None, "reason_required": False, "also": [], "pay_missing": True}
HELD = utc(2026, 9, 30, 18)


def _one(w: W, formula: str = MAIN) -> dict:
    golden_readings(w)
    return setup_billing(w, formula, auto_mode="off")["account"]


def test_a_counted_jump_is_said_with_its_day_and_amount_and_the_issue_stops_once(w):
    a = _one(w)
    w.r.odd = [("m1", utc(2026, 9, 10, 8), DAY10, "jump", 412_500)]
    d = _draft(w, a["id"])
    seen = _days(w, d)
    assert seen["billed"] == [] and seen["revision"]
    assert seen["readings"] == [{"meter": {"id": "m1", "name": "לוח ראשי"}, "kind": "jump", "at": "2026-09-10T09:00:00Z", "day": "2026-09-10",
                                 "last_day": "2026-09-10", "amount": "412.50", "count": 1, "pace": None, "take_off": None, "partly": False, "subtracted": False}]  # the fake says no parts
    r = _issue(w, d)
    assert r.status_code == 409 and r.json()["code"] == "issue_needs_confirmation" and r.json()["details"]["readings"] == seen["readings"]
    assert _issue(w, d, seen["revision"], reason="נבדק מול המונה").status_code == 200
    ev = w.c.get(f"{API}/bills/{d['id']}/events").json()["items"][-1]
    assert ev["action"] == "issue_confirmed" and ev["actor"]["display_name"] and ev["details"]["readings"] == [
        {"meter_id": "m1", "kind": "jump", "at": "2026-09-10T09:00:00Z", "amount": "412.50", "count": 1, "pace": None}]


def test_a_restart_and_a_held_reading_are_said(w):
    a = _one(w)
    w.r.read("m1", DAY10, 3_000, reset=True)
    w.r.odd = [("m1", utc(2026, 9, 30, 17), HELD, "held", 95_000), ("m1", utc(2026, 9, 30, 17), HELD + dt.timedelta(hours=1), "held", None)]
    got = _days(w, _draft(w, a["id"]))["readings"]
    assert [(x["kind"], x["day"], x["amount"]) for x in got] == [("reset", "2026-09-10", "3.00"), ("held", "2026-09-30", "95.00"), ("held", "2026-09-30", None)]


def test_a_jump_that_was_not_counted_is_said(w):
    a = _one(w)
    w.r.odd = [("m1", utc(2026, 9, 10, 8), DAY10, "uncounted", 150_066_000)]
    d = _draft(w, a["id"])
    assert [(x["kind"], x["day"], x["amount"]) for x in _days(w, d)["readings"]] == [("uncounted", "2026-09-10", "150066.00")]
    assert _issue(w, d).json()["code"] == "issue_needs_confirmation"


def test_a_step_outside_the_period_or_on_another_meter_is_not_said_and_one_that_crosses_the_edge_is(w):
    a = _one(w)
    w.r.odd = [("m1", utc(2026, 8, 20), utc(2026, 8, 21), "jump", 9_000), ("m1", OCT1, utc(2026, 10, 1, 9), "jump", 9_000), ("m2", utc(2026, 9, 1), DAY10, "jump", 9_000)]
    d = _draft(w, a["id"])
    assert _days(w, d) == NOTHING
    w.r.odd = [("m1", utc(2026, 8, 30), utc(2026, 9, 2), "jump", 9_000)]
    assert [x["day"] for x in _days(w, d)["readings"]] == ["2026-09-02"]


def test_a_step_of_a_meter_the_formula_takes_off_is_said_too(w):
    a = _one(w, MAIN + " - [מזגן לובי]")
    w.r.odd = [("m2", utc(2026, 9, 10, 8), DAY10, "jump", 9_000)]
    assert [x["meter"]["id"] for x in _days(w, _draft(w, a["id"]))["readings"]] == ["m2"]


def test_a_step_found_after_the_window_opened_stops_the_click(w):
    a = _one(w)
    d = _draft(w, a["id"])
    assert _days(w, d)["revision"] is None
    w.r.odd = [("m1", utc(2026, 9, 30, 17), HELD, "held", 95_000)]
    assert _issue(w, d).json()["code"] == "issue_needs_confirmation"


def test_an_automatic_bill_with_such_a_step_waits_and_says_why(w):
    a = _one(w)
    w.r.odd = [("m1", utc(2026, 9, 10, 8), DAY10, "jump", 412_500)]
    with w.db.connection() as conn:
        _backdate(conn, "energy_accounts", a["id"])
    out = eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))
    assert (out.created, out.issued, out.failed) == (1, 0, 0)
    [row] = w.c.get(f"{API}/bills", params={"account_id": a["id"]}).json()["items"]
    assert (row["state"], row["waits_for"]) == ("draft", "meter_reading")
    [n] = _notices(w.db, "energy.bill_draft")
    assert "מחכה לאישור" in n["body"] and "קריאה חריגה" in n["body"]
    _t, en = pol.render("energy.bill_draft", json.loads(n["params_json"]), "en")
    assert "unusual reading" in en and not any("א" <= ch <= "ת" for ch in en)


# ---------------------------------------------------------------- days whose readings were deleted already

def test_days_whose_readings_were_deleted_are_said_and_stop_nothing(w):
    a = _one(w)
    w.r.kept = {"m1": utc(2026, 9, 24, 9)}
    d = _draft(w, a["id"])
    assert _days(w, d) == {**NOTHING, "unchecked_until": "2026-09-24"}
    assert _issue(w, d).status_code == 200
    ev = w.c.get(f"{API}/bills/{d['id']}/events").json()["items"]
    assert [e["action"] for e in ev] == ["draft", "issue", "readings_unchecked"] and ev[-1]["details"] == {"until": "2026-09-24"}


def test_the_automatic_bill_is_issued_and_its_history_says_which_days_were_not_checked(w):
    a = _one(w)
    w.r.kept = {"m1": utc(2026, 9, 24, 9)}
    with w.db.connection() as conn:
        _backdate(conn, "energy_accounts", a["id"])
    out = eb.auto_generate(w.db, now=utc(2026, 10, 2, 9))
    assert (out.created, out.issued, out.failed) == (1, 1, 0)
    [row] = w.c.get(f"{API}/bills", params={"account_id": a["id"]}).json()["items"]
    assert (row["state"], row["waits_for"]) == ("issued", None)
    assert [e["details"] for e in w.c.get(f"{API}/bills/{row['id']}/events").json()["items"] if e["action"] == "readings_unchecked"] == [{"until": "2026-09-24"}]


def test_a_step_in_the_kept_days_is_asked_and_the_other_days_are_still_said(w):
    a = _one(w)
    w.r.kept, w.r.odd = {"m1": utc(2026, 9, 24, 9)}, [("m1", utc(2026, 9, 30, 17), HELD, "held", 95_000)]
    seen = _days(w, _draft(w, a["id"]))
    assert seen["unchecked_until"] == "2026-09-24" and len(seen["readings"]) == 1 and seen["revision"]


@pytest.mark.parametrize("kept,until", [
    (None, "2026-09-30"),                      # none is left
    (utc(2026, 11, 1), "2026-09-30"),          # only later ones are
    (utc(2026, 8, 31, 21), None),              # from the first moment of the period
])
def test_the_edges_of_the_days_that_were_not_checked(w, kept, until):
    a = _one(w)
    w.r.kept = {"m1": kept}
    assert _days(w, _draft(w, a["id"]))["unchecked_until"] == until


def test_a_meter_that_was_added_during_the_period_lost_nothing(w):
    s = _one(w)
    w.r.m["m1"].readings = [x for x in w.r.m["m1"].readings if x[0] >= utc(2026, 9, 12)]
    assert _days(w, _draft(w, s["id"]))["unchecked_until"] is None


# ---------------------------------------------------------------- the steps, on the real store

def _water_bill(c, settings, odd: dict[int, int], last: int) -> tuple[dict, dict]:
    """The apartment's meter counts 50 L an hour; `odd` adds litres to its reading from that hour on; `last` is the last hour with a reading."""
    ids = water_world(c, settings)
    a = account(c, ids, "דירה 12", {"m": ids["apt"]})
    store, more = wm.store_for(settings), 0
    for ts in range(local(10, 1) + 3600, last + 1, 3600):
        more += odd.get(ts, 0)
        store.apply([st.Sample(ids["apt"], ts, 1_000_000 + ((ts - local(9, 1)) // 3600 * 50 + more) * 1000, 20000.0)], TZ)
    r = c.post(f"/api/v1/infra/water/accounts/{a['id']}/bills", json={"period": {"from": "2026-10-01", "to": "2026-10-10"}, "client_request_id": "req-steps-01"})
    assert r.status_code == 201, r.text
    return ids, r.json()


def test_the_real_store_a_jump_that_was_counted(app):
    c, settings = app
    at = local(10, 5, 8)
    ids, d = _water_bill(c, settings, {at: 200_000}, local(10, 12))
    got = c.get(f"/api/v1/infra/water/bills/{d['id']}/before-issue").json()
    assert [(x["meter"]["id"], x["kind"], x["day"], x["amount"]) for x in got["readings"]] == [(ids["apt"], "jump", "2026-10-05", "200.050")]
    assert _water_issue(c, d).json()["code"] == "issue_needs_confirmation"
    assert _water_issue(c, d, got["revision"], "נבדק מול המונה").status_code == 200


def test_the_real_store_a_reading_that_is_still_held(app):
    c, settings = app
    at = local(10, 10, 20)
    _ids, d = _water_bill(c, settings, {at: 200_000}, at)
    got = c.get(f"/api/v1/infra/water/bills/{d['id']}/before-issue").json()["readings"]
    assert [(x["kind"], x["day"], x["amount"]) for x in got] == [("held", "2026-10-10", "200.050")]


def test_the_real_store_ordinary_readings_say_nothing(app):
    c, settings = app
    _ids, d = _water_bill(c, settings, {}, local(10, 12))
    assert c.get(f"/api/v1/infra/water/bills/{d['id']}/before-issue").json() == NOTHING
    assert _water_issue(c, d).status_code == 200


T0, WH = 1_760_000_400, 1_000_000
# 10 kW allow 10 x 0.25 x 1.5 + 0.05 = 3.8 kWh in a quarter of an hour, and fifty times that is 190: a jump of 150 is counted (METER-LEVEL-MEMORY-2800; it was 900)
UP, DROP = 150_000, -400_000


def _steps(app, rows: list[tuple]) -> list[tuple[str, int, int | None]]:
    """The steps the electricity provider tells of a counter that sent `rows` = (seconds, Wh over the first reading, the announced restart)."""
    from smplwise.services.energy_provider import EnergyProvider

    _c, settings = app
    store = st.store_for(settings)
    for s, more, *restart in rows:
        store.apply([st.Sample("e1", T0 + s, WH + more, 10.0, restart[0] if restart else None)], TZ)
    at = lambda s: dt.datetime.fromtimestamp(T0 + s, dt.timezone.utc)  # noqa: E731
    with Database(settings.db_path).connection(mode="read") as conn:
        p = EnergyProvider(conn, store)
        assert p.steps("e1", at(0), at(1800)) == [] and p.steps("e1", at(3600), at(7200)) == [] and p.steps("nobody", at(0), at(7200)) == []
        return [(x.kind, int(x.at.timestamp()) - T0, x.detail_wh) for x in p.steps("e1", at(0), at(7200))]


BEFORE = [(0, 0), (900, 100), (1800, 200)]


@pytest.mark.parametrize("rows,step", [
    ([(2700, 300 + UP), (3600, 400 + UP)], ("jump", 2699, 150_100)),
    ([(2700, 300 + UP)], ("held", 2700, 150_100)),
    ([(2700, 300 + DROP)], ("held", 2700, None)),                             # lower than the reading before it
    # METER-LEVEL-MEMORY-2800, by hand. The last number is 1,000,200 Wh and the next 1,000,300 - 990,000 = 10,300: a register that began again and measured
    # 10,300 Wh by then. The step is at the reading that showed it. In 2.79 it was at the one that confirmed it, 10,400: the same energy, in one step.
    ([(2700, 300 - 990_000), (3600, 400 - 990_000)], ("reset", 2699, 10_300)),
    # A lower level that stayed: 1,000,200 and then 600,300, so it fell by 399,900 Wh. In 2.79 the step was told as a reset of 0; nothing is counted in both.
    ([(2700, 300 + DROP), (3600, 400 + DROP)], ("level_down", 2699, -100 - DROP)),
])
def test_the_electricity_provider_tells_each_kind_of_step(app, rows, step):
    assert _steps(app, BEFORE + rows) == [step]


def _raw(app, rows: list[tuple]) -> list[tuple[str, int, int | None]]:
    """As `_steps`, without its checks of the edges."""
    from smplwise.services.energy_provider import EnergyProvider

    _c, settings = app
    store = st.store_for(settings)
    for s, more in rows:
        store.apply([st.Sample("e1", T0 + s, WH + more, 10.0)], TZ)
    with Database(settings.db_path).connection(mode="read") as conn:
        at = lambda s: dt.datetime.fromtimestamp(T0 + s, dt.timezone.utc)  # noqa: E731
        return [(x.kind, int(x.at.timestamp()) - T0, x.detail_wh) for x in EnergyProvider(conn, store).steps("e1", at(0), at(9 * 3600))]


def test_a_jump_from_a_zero_was_not_counted_and_is_told_with_its_amount(app):
    assert _raw(app, [(0, -WH), (2700, 0), (3600, 100)]) == [("uncounted", 2699, 1_000_000)]


def test_a_jump_belongs_to_the_days_its_energy_was_counted_in_whenever_it_was_confirmed(app):
    """The jump is at 2700 and the reading that confirmed it at 3600: a bill that ends between them has it, and the next bill does not."""
    from smplwise.services.energy_provider import EnergyProvider

    _raw(app, BEFORE + [(2700, 300 + UP), (3600, 400 + UP)])
    at = lambda s: dt.datetime.fromtimestamp(T0 + s, dt.timezone.utc)  # noqa: E731
    with Database(app[1].db_path).connection(mode="read") as conn:
        p = EnergyProvider(conn, st.store_for(app[1]))
        assert [[x.kind for x in p.steps("e1", at(a), at(b))] for a, b in ((0, 1800), (0, 2000), (0, 3000), (2699, 7200), (2700, 7200), (3600, 7200))] == [
            [], ["jump"], ["jump"], ["jump"], [], []]


def test_a_jump_that_an_earlier_version_counted_at_once_is_not_told_for_the_days_after_it(app):
    """No held reading is kept beside it, so it is told at its own reading; a bill that starts at that very second has none of it."""
    from smplwise.services.energy_provider import EnergyProvider

    store = st.store_for(app[1])
    store.apply([st.Sample("e1", T0, WH, 10.0)], TZ)
    with store.db.connection() as conn:
        mid = conn.execute("SELECT meter_id FROM cursor").fetchone()[0]
        conn.executemany("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)",
                         [(mid, T0 + 1800, WH + UP, ec.F_JUMP_ACCEPTED), (mid, T0 + 2700, WH + UP + 100, 0)])
    at = lambda s: dt.datetime.fromtimestamp(T0 + s, dt.timezone.utc)  # noqa: E731
    with Database(app[1].db_path).connection(mode="read") as conn:
        p = EnergyProvider(conn, store)
        assert [(x.kind, x.detail_wh) for x in p.steps("e1", at(0), at(1000))] == [("jump", None)] and p.steps("e1", at(1800), at(7200)) == []


def test_the_same_number_sent_again_stays_held_from_the_day_it_was_first_sent(app):
    same = [(2700 + 3600 * i, 300 - 990_000) for i in range(5)]
    assert _raw(app, BEFORE + same) == [("held", 2700, None)]
    # by hand: as above, 10,300 Wh at the first of the five; the 100 Wh of the reading that confirmed it are ordinary use (in 2.79: 10,400, at 8:00)
    assert _raw(app, [(8 * 3600, 400 - 990_000)]) == [("reset", 2699, 10_300)]


def test_a_restart_that_an_earlier_version_counted_at_once_is_its_own_reading(app):
    """2.78 and before: the flag is on the restart itself, and a held reading before it is another matter."""
    _c, settings = app
    store = st.store_for(settings)
    store.apply([st.Sample("e1", T0, WH, 10.0)], TZ)
    with store.db.connection() as conn:
        mid = conn.execute("SELECT meter_id FROM cursor").fetchone()[0]
        conn.executemany("INSERT INTO readings(meter_id, ts, value_wh, flags) VALUES (?, ?, ?, ?)",
                         [(mid, T0 + 900, WH + UP, ec.F_GLITCH), (mid, T0 + 1800, 700, ec.F_RESET), (mid, T0 + 2700, 900, 0)])
    assert _raw(app, []) == [("reset", 1800, 700)]


def test_deleted_readings_are_known_from_the_store(app):
    from smplwise.services.energy_provider import EnergyProvider

    _c, settings = app
    store = st.store_for(settings)
    for i in range(48):
        store.apply([st.Sample("e1", T0 + i * 3600, WH + i * 100, 10.0)], TZ)
    now = T0 + 48 * 3600
    with Database(settings.db_path).connection(mode="read") as conn:
        p = EnergyProvider(conn, store, now=now)
        assert p.kept_from("e1") == dt.datetime.fromtimestamp(T0, dt.timezone.utc) and p.kept_from("nobody") is None
        store.prune(raw_before=T0 + 24 * 3600, intervals_before=0, daily_before=dt.date(2020, 1, 1))
        assert p.kept_from("e1") == dt.datetime.fromtimestamp(T0 + 24 * 3600, dt.timezone.utc)


def test_a_spike_that_was_dropped_says_nothing(app):
    assert _steps(app, BEFORE + [(2700, 300 + UP), (3600, 400)]) == []


def test_a_counter_that_announces_its_restarts_says_nothing(app):
    assert _steps(app, [(0, 0, "a"), (900, 100, "a"), (1800, 200, "a"), (2700, 300 - 999_000, "b"), (3600, 400 - 999_000, "b")]) == []
