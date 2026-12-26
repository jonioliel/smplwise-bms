"""METER-REPLAY-2820: the automatic bill of 2.81.0 that waited for a person waits now, all the way: the store, the computation, what was approved in the bill before, and the decision
(services/before_issue.py). The invented meters of test_stops_as_2810_2820.py, in the application, each with a bill of October that ends where something goes wrong.

Of each two meters one is in a bill with another meter, whose limit is far too low; the other has such a limit itself. A person approved that limit in the bill of September, with all
that it asked. What 2.81.0 did with each is in fixtures/auto_2810.json: w, it stayed a draft.
The file was written by `october` of this module, run with the code of the tag v2.81.0: of 70 meters it waited for a person
in 17. They are 16 of the file, and RESTED, which is a test of its own. Two that it issued are in the file too."""
from __future__ import annotations

import datetime as dt
import json
import logging
import random
from pathlib import Path

import pytest
from bill_ratio_story_2790 import account, draft, issue, tariffs
from test_bill_removed_and_back_2800 import E, energy_app  # noqa: F401 - a fixture
from test_bill_same_days_2800 import _backdate
from test_energy_store import TZ, add_meter
from test_stops_as_2810_2820 import FROZEN as STOPPED
from test_stops_as_2810_2820 import case

from smplwise.services import before_issue
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st

FROZEN = Path(__file__).parent / "fixtures" / "auto_2810.json"
BEGIN, OCTOBER, END = (int(dt.datetime(2026, m, 1, tzinfo=TZ).timestamp()) for m in (9, 10, 11))
STOPS = json.loads(STOPPED.read_text(encoding="utf-8"))
AT_ONCE = 6  # meters in one application
RESTED = 4_000
LOW = 0.5 / 60  # kW, the limit of a meter that counts half a kWh every hour


class Rested:
    """10 kWh an hour. Two hours without readings, then the old ones from the first of them, which stop at half an hour's use and stay there for 80 minutes."""
    load, limit, every, long = 10_000, 100.0, 5, 200

    def true(self, m: float) -> int:
        return 10_000_000 + round(self.load * m / 60)

    def shows(self, m: int) -> int | None:
        if 0 < m < 120 or (m > 220 and m % 60):
            return None
        return self.true(m) if m <= 120 or m >= 220 else self.true(min(30, 3 * (m - 125)))


def made(seed: int):
    if seed == RESTED:
        return Rested(), 540, True
    return invented(seed)


def invented(seed: int):
    """The meter of the case with the months before it, the minute of its story at which October ends, and whether everything has come by then."""
    c = case(seed)
    r = random.Random(seed * 7)
    stops = STOPS.get(str(seed), "")  # of the frozen meters a bill that 2.81.0 stopped, when there is one
    bills = [(x, stops[2 * i:2 * i + 2]) for i, x in enumerate(c.bills()) if x[1] >= 300]
    a, b, late = r.choice([x for x, said in bills if "w" in said] or [x for x, _said in bills])
    told, base = type(c).true, round(c.load * 24 * 62)
    c.true = lambda m: base + told(c, max(m, -300)) + round(c.load * min(0, m + 300) / 60)  # type: ignore[method-assign]
    return c, b, late


def meter(db, name: str, limit: float) -> str:
    mid = add_meter(db, name)
    with db.connection() as conn:
        conn.execute("UPDATE energy_meters SET max_kw = ? WHERE id = ?", (limit, mid))
    return mid


def october(app, monkeypatch, seeds: list[int]) -> dict[str, str]:  # noqa: F811
    c, db, settings = app
    store, price, bills = st.store_for(settings), tariffs(c)[0], {}
    now = dt.datetime.fromtimestamp(END, dt.timezone.utc) + dt.timedelta(hours=10)
    monkeypatch.setattr(eb, "now_utc", lambda: now)
    for seed in seeds:
        k, b, late = made(seed)
        itself = seed % 2 == 1
        limit = k.load / 1000 / 60 if itself else k.limit
        mid, zero = meter(db, f"m{seed}", limit), END - 60 * b
        first = (BEGIN - 7200 - zero) // 60
        minutes = [*range(first, 0, 60), *(m for m in range(0, k.long + 400, k.every) if late or zero + 60 * m < END + 7200)]
        rows = [st.Sample(mid, zero + 60 * m, v, limit) for m in minutes if (v := k.shows(m) if m >= 0 else k.true(m)) is not None]
        other = None
        if not itself:
            other = meter(db, f"low{seed}", LOW)
            rows += [st.Sample(other, t, 10_000 + 500 * (t - BEGIN + 7200) // 3600, LOW) for t in range(BEGIN - 7200, END + 10_800, 10_800)]
        for i in range(0, len(rows), 400):
            store.apply(rows[i:i + 400], TZ)
        asked = draft(c, account(c, f"before {seed}", f"[{'m' if itself else 'low'}{seed}]", price), "2026-09-01", "2026-09-30")
        said = c.get(f"{E}/bills/{asked['id']}/before-issue").json()
        assert "low_limit" in [r["kind"] for r in said["readings"]], (seed, said)
        issue(c, asked, said)
        bills[seed] = account(c, f"auto {seed}", f"[m{seed}]" if itself else f"[m{seed}] + [low{seed}]", price)
        with db.connection() as conn:
            conn.execute("UPDATE energy_accounts SET first_period_start = '2026-10-01' WHERE id = ?", (bills[seed],))
            _backdate(conn, "energy_accounts", bills[seed])
    out = eb.auto_generate(db, now=now)
    assert (out.created, out.failed) == (len(seeds), 0)
    done = {}
    for seed, aid in bills.items():
        [bill] = c.get(f"{E}/bills", params={"account_id": aid}).json()["items"]
        done[str(seed)] = ("w " + str(bill["waits_for"])) if bill["state"] == "draft" else "issued"
    return done


def test_a_limit_that_was_approved_before_is_no_answer_to_old_numbers(energy_app, monkeypatch):  # noqa: F811
    """The other meter of the bill is far above its limit every day, and a person approved that in September. It is not asked again, and nothing else is asked by
    this version alone. 2.81.0 waited: for it the counter of the first meter fell."""
    assert october(energy_app, monkeypatch, [RESTED]) == {str(RESTED): "w meter_reading"}


SEEDS = [int(k) for k in json.loads(FROZEN.read_text(encoding="utf-8"))]


@pytest.mark.parametrize("seeds", [SEEDS[i:i + AT_ONCE] for i in range(0, len(SEEDS), AT_ONCE)], ids=lambda s: f"{s[0]}-{s[-1]}")
def test_an_automatic_bill_that_waited_in_2810_waits(energy_app, monkeypatch, seeds):  # noqa: F811
    before, now = json.loads(FROZEN.read_text(encoding="utf-8")), october(energy_app, monkeypatch, seeds)
    assert {s: now[s] for s in now if before[s] != "issued" and now[s] == "issued"} == {}


def test_a_jump_that_was_taken_off_the_bill_before_is_no_answer_to_a_fall(energy_app, monkeypatch):  # noqa: F811
    """A meter of 10 W, silent for twelve hours before the end of September. Then come numbers that are too high, lower ones that climb, the ones too high again,
    and at midnight a jump of 215 Wh. For 2.81.0 the counter fell, and was back at its level at that midnight with 0.26 kWh too much: a time at which nobody can take
    anything off. Here it is a jump, somebody takes it off the bill of September, and it reaches into October."""
    c, db, settings = energy_app
    now = dt.datetime.fromtimestamp(END, dt.timezone.utc) + dt.timedelta(hours=10)
    monkeypatch.setattr(eb, "now_utc", lambda: now)
    mid = meter(db, "m", 5.0)
    first = [3002, 3003, 3005, 3007, 3008, 3010, 3012, 3013, 3015, 3017, 3018, 3020, 3022, 3023, 3025, 3027, 3028, 3030, 3032, 3033]
    then = [4233, 3755, 3796, 3836, 3877, 3917, 3957, 3998, 4038, 4079, 4252, 4253, 4255, 4257, 4258, 4260, 4262, 4263, 4478, 4480, 4482, 4483, 4485, 4487]
    rows = [(OCTOBER - 45_390 + 60 * i, v) for i, v in enumerate(first)] + [(OCTOBER - 1_050 + 60 * i, v) for i, v in enumerate(then)]
    rows = [(t, 3002 - round((OCTOBER - 45_390 - t) / 360)) for t in range(BEGIN - 7200, OCTOBER - 45_390, 3600)] + rows
    rows += [(t, 4487 + round((t - OCTOBER - 330) / 360)) for t in range(OCTOBER + 3600, END + 7200, 3600)]
    st.store_for(settings).apply([st.Sample(mid, t, v, 5.0) for t, v in rows], TZ)
    aid = account(c, "m", "[m]", tariffs(c)[0])
    bill = draft(c, aid, "2026-09-01", "2026-09-30")
    said = c.get(f"{E}/bills/{bill['id']}/before-issue").json()
    [line] = [r for r in said["readings"] if r["kind"] == "jump"]
    r = c.post(f"{E}/bills/{bill['id']}/jumps", json={"row_version": bill["row_version"], "meter_id": mid, "at": line["at"], "amount": line["take_off"], "reason": "checked at the meter"})
    assert r.status_code == 200, r.text
    bill = c.get(f"{E}/bills/{bill['id']}").json()
    issue(c, bill, c.get(f"{E}/bills/{bill['id']}/before-issue").json())
    with db.connection() as conn:
        _backdate(conn, "energy_accounts", aid)
    assert eb.auto_generate(db, now=now).failed == 0
    [bill] = [b for b in c.get(f"{E}/bills", params={"account_id": aid}).json()["items"] if b["period"]["from"] == "2026-10-01"]
    assert (bill["state"], bill["waits_for"]) == ("draft", "meter_reading")


# ---------------------------------------------------------------- the drafts that wait are read again every five minutes (before_issue.settle)

def counted(monkeypatch) -> list[str]:
    """The meters that the engine of 2.81.0 is run for, from now on."""
    asked, real = [], st.EnergyStore.as_2810
    monkeypatch.setattr(st.EnergyStore, "as_2810", lambda self, mid, *a, **k: (asked.append(mid), real(self, mid, *a, **k))[1])
    return asked


def passes(app, times: int = 1) -> None:  # noqa: F811
    _c, db, settings = app
    for _ in range(times):
        before_issue.settle(eb.KIND, db, lambda conn: eb.get_provider(conn, settings), logging.getLogger("smplwise"))


def history(app, bill: dict) -> list[tuple]:  # noqa: F811
    with app[1].connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("SELECT action, details_json FROM energy_bill_events WHERE bill_id = ? ORDER BY rowid", (bill["id"],))]


def test_a_draft_that_waits_for_this_version_is_not_computed_as_2810_again(energy_app, monkeypatch, caplog):  # noqa: F811
    """10 kWh an hour, read each quarter of an hour. Every night the readings of three hours come late, after the newest one, and this version asks about them by itself.
    Three passes over the draft: the engine of 2.81.0 does not run, and nothing about the draft changes."""
    c, db, settings = energy_app
    monkeypatch.setattr(eb, "now_utc", lambda: dt.datetime.fromtimestamp(END, dt.timezone.utc) + dt.timedelta(hours=10))
    mid, rows = meter(db, "m", 100.0), []
    for q in range(-8, (END - OCTOBER) // 900 + 9):
        night = q % 96
        if not 4 <= night < 16:
            rows.append((q * 900, q))
        if night == 16:
            rows += [(q * 900 + 60 * (k + 1), q - 12 + k) for k in range(12)]
    st.store_for(settings).apply([st.Sample(mid, OCTOBER + at, 10_000_000 + 2_500 * q, 100.0) for at, q in rows], TZ)
    asked = counted(monkeypatch)
    bill = draft(c, account(c, "m", "[m]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    said, before = c.get(f"{E}/bills/{bill['id']}/before-issue").json(), history(energy_app, bill)
    assert bill["waits_for"] == "meter_reading" and {r["kind"] for r in said["readings"]} == {"old_numbers"} and asked, said
    asked.clear()
    passes(energy_app, 3)
    assert asked == []
    assert history(energy_app, bill) == before and c.get(f"{E}/bills/{bill['id']}").json() == bill
    assert c.get(f"{E}/bills/{bill['id']}/before-issue").json() == said and asked, "whoever opens it is told by both, as before"
    assert "could not be read again" not in caplog.text


def test_a_draft_goes_on_waiting_for_2810_when_the_question_of_this_version_is_gone(energy_app, monkeypatch, caplog):  # noqa: F811
    """RESTED, about which only 2.81.0 asks, in one bill with a meter whose newest reading is far too low and waits for the next one. That one is as it should be."""
    c, db, settings = energy_app
    monkeypatch.setattr(eb, "now_utc", lambda: dt.datetime.fromtimestamp(END, dt.timezone.utc) + dt.timedelta(hours=10))
    k, b, _late = made(RESTED)
    zero, store = END - 60 * b, st.store_for(settings)
    mid, other = meter(db, "m", k.limit), meter(db, "other", 100.0)
    minutes = [*range((OCTOBER - 7200 - zero) // 60, 0, 60), *range(0, k.long + 400, k.every)]
    store.apply([st.Sample(mid, zero + 60 * m, v, k.limit) for m in minutes if (v := k.shows(m) if m >= 0 else k.true(m)) is not None], TZ)
    use = lambda t: 5_000_000 + (t - OCTOBER) // 7  # noqa: E731 - half a kWh an hour
    store.apply([st.Sample(other, t, use(t), 100.0) for t in range(OCTOBER - 7200, END, 3600)] + [st.Sample(other, END + 3600, 1_000, 100.0)], TZ)
    asked = counted(monkeypatch)
    bill = draft(c, account(c, "both", "[m] + [other]", tariffs(c)[0]), "2026-10-01", "2026-10-31")
    said = lambda: {(r["meter"]["id"], r["kind"]) for r in c.get(f"{E}/bills/{bill['id']}/before-issue").json()["readings"]}  # noqa: E731
    assert bill["waits_for"] == "meter_reading" and (other, "held") in said(), said()
    asked.clear()
    passes(energy_app)
    assert asked == [], "the question of this version keeps it"
    store.apply([st.Sample(other, END + 7200, use(END + 7200), 100.0)], TZ)
    passes(energy_app)
    assert mid in asked, "nothing of this version keeps it any more, so 2.81.0 is asked"
    assert c.get(f"{E}/bills/{bill['id']}").json()["waits_for"] == "meter_reading" and said() == {(mid, "old_numbers")}, said()
    for attempt, code in (("the-sum-moved", "draft_stale"), ("without-a-person", "issue_needs_confirmation")):  # the new reading is in the bill first, and then it is asked
        r = c.post(f"{E}/bills/{bill['id']}/issue", json={"row_version": c.get(f"{E}/bills/{bill['id']}").json()["row_version"], "client_request_id": attempt})
        assert (r.status_code, r.json()["code"]) == (409, code), r.text
    assert c.get(f"{E}/bills/{bill['id']}").json()["state"] == "draft"
    assert "could not be read again" not in caplog.text
