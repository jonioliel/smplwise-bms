"""METER-REPLAY-2820: the automatic bill of 2.81.0 that waited for a person waits now, all the way: the store, the computation, what was approved in the bill before, and the decision
(services/before_issue.py). The invented meters of test_stops_as_2810_2820.py, in the application, each with a bill of October that ends where something goes wrong.

Of each two meters one is in a bill with another meter, whose limit is far too low; the other has such a limit itself. A person approved that limit in the bill of September, with all
that it asked. What 2.81.0 did with each is in fixtures/auto_2810.json: w, it stayed a draft."""
from __future__ import annotations

import datetime as dt
import json
import random
from pathlib import Path

import pytest
from bill_ratio_story_2790 import account, draft, issue, tariffs
from test_bill_removed_and_back_2800 import E, energy_app  # noqa: F401 - a fixture
from test_bill_same_days_2800 import _backdate
from test_energy_store import TZ, add_meter
from test_stops_as_2810_2820 import case

from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st

FROZEN = Path(__file__).parent / "fixtures" / "auto_2810.json"
BEGIN, OCTOBER, END = (int(dt.datetime(2026, m, 1, tzinfo=TZ).timestamp()) for m in (9, 10, 11))
AT_ONCE = 6  # meters in one application
RESTED = 4_000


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
    a, b, late = r.choice([x for x in c.bills() if x[1] >= 300])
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
            other = meter(db, f"low{seed}", k.load / 100_000 / 60)
            rows += [st.Sample(other, t, 10_000 + round(k.load / 100 * (t - BEGIN + 7200) / 3600), k.load / 100_000 / 60) for t in range(BEGIN - 7200, END + 10_800, 10_800)]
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


SEEDS = [int(k) for k in json.loads(FROZEN.read_text(encoding="utf-8"))] if FROZEN.exists() else []


@pytest.mark.parametrize("seeds", [SEEDS[i:i + AT_ONCE] for i in range(0, len(SEEDS), AT_ONCE)], ids=lambda s: f"{s[0]}-{s[-1]}")
def test_an_automatic_bill_that_waited_in_2810_waits(energy_app, monkeypatch, seeds):  # noqa: F811
    before, now = json.loads(FROZEN.read_text(encoding="utf-8")), october(energy_app, monkeypatch, seeds)
    assert {s: now[s] for s in now if before[s] != "issued" and now[s] == "issued"} == {}
