"""METERS-RATIO-2790: a meter that was replaced, with the wrong ratio typed for the new one, corrected from the day it was put in. The quarter hour and the
day of the replacement hold the energy of two meters, and only one of them is corrected: every screen, the report and the bill show the number worked
out by hand. The share of the old meter is written down by the replacement (energy_meter_epochs.before_*); empty means that it is not known, not zero."""
from __future__ import annotations

import datetime as dt
import json
import random
import zipfile
from types import SimpleNamespace

import pytest
from bill_ratio_story_2790 import E, _z, account, draft, issue, ok, tariffs
from fastapi.testclient import TestClient
from meter_face_2790 import Meter, bills, drafts_now, surfaces, wrong
from test_energy_store import TZ, local
from test_meter_restore_keep_2790 import restore

from smplwise.db import Database
from smplwise.main import create_app
from smplwise.services import backup
from smplwise.services import energy_billing as eb
from smplwise.services import energy_billing_pdf as pdfseam
from smplwise.services import energy_calibration as cal
from smplwise.services import energy_provider as ep
from smplwise.services import energy_store as st
from smplwise.services.energy_billing_provider import set_provider

NOW = local(2026, 11, 2, 11)
OCT, NOV, DAY, SWAP = local(2026, 10, 1), local(2026, 11, 1), local(2026, 10, 12), local(2026, 10, 12, 9, 7)
SHARE = ("before_quarter_wh", "before_day_wh", "before_estimated")


@pytest.fixture()
def app(settings, monkeypatch):
    set_provider(None)
    pdfseam.set_renderer(None)
    monkeypatch.setattr(eb, "now_utc", lambda: NOW.astimezone(dt.timezone.utc))
    monkeypatch.setattr(ep.EnergyProvider, "now", lambda self: int(self._now if self._now is not None else NOW.timestamp()))
    monkeypatch.setattr(eb, "AUTO_EVERY_S", 10**9)
    c = TestClient(create_app(settings))
    assert c.get("/api/v1/me").status_code == 200
    yield c, Database(settings.db_path), settings
    pdfseam.set_renderer(None)


def swapped(app, new_per_day: float = 3, name: str = "feeder") -> Meter:
    """The old meter had no transformer and used 50 kW until 09:07 of 12.10. The new one is behind a transformer of 80, and nobody typed it."""
    m = Meter(app, name, 1, OCT, 1000)
    m.walk(OCT, 11 * 48 + 18, 1200)
    m.replace(SWAP, round(m.face[1] + 5.83, 3), 0, 1)
    m.walk(SWAP, 30, new_per_day)
    m.walk(local(2026, 10, 13), 20 * 48, new_per_day)
    return m


def share(m: Meter) -> tuple:
    e = m.epoch()
    return tuple(e[k] for k in SHARE)


def held(m: Meter, at: dt.datetime) -> tuple[int, int]:
    """What the store holds for the quarter hour and for the local day of `at`."""
    m.flush()
    q = int(at.timestamp()) // 900 * 900
    return tuple(sum(r[2] for r in rows) for rows in (m.rows("intervals", "bucket = ?", q), m.rows("daily", "date = ?", f"{at:%Y-%m-%d}")))


def counted(m: Meter, a: dt.datetime, b: dt.datetime) -> float:
    """Wh of [a, b) on the scale the store counts in here (1), by hand."""
    return sum(face * 1000 * ((min(y, b) - max(x, a)) / (y - x)) for x, y, face in m.steps if min(y, b) > max(x, a))


def adds_up(m: Meter, at: dt.datetime) -> None:
    """The part of the meters before `at` and the part of the one after it are what is stored, in the quarter hour and in the day."""
    q0, d0 = at.replace(minute=at.minute // 15 * 15), at.replace(hour=0, minute=0)
    for (lo, hi), before, whole in zip(((q0, q0 + dt.timedelta(minutes=15)), (d0, d0 + dt.timedelta(days=1))), share(m), held(m, at)):
        assert (before, whole - before) == (pytest.approx(counted(m, lo, at), abs=2), pytest.approx(counted(m, at, hi), abs=2)), (lo, hi)


# ---------------------------------------------------------------- one number everywhere

def test_a_new_meter_corrected_from_the_day_it_was_put_in_is_one_number_everywhere(app):
    m = swapped(app)
    tar = tariffs(app[0])
    bills(m, tar, "2026-10-01", "2026-10-31")
    raw = [m.rows(t, "1") for t in ("readings", "intervals", "daily")]
    log = ok(m.c.get(f"{E}/meters/{m.id}/ratio"))
    shown = m.fix("2026-10-12", 80, dry_run=True)["preview"]
    m.fix("2026-10-12", 80)
    true = m.by_hand(OCT, NOV)
    assert true == pytest.approx(18_365.83, abs=0.005), "1,000 to 14,655.83 on the old meter, and 58.875 times 80 on the new one"
    now = {"preview": round(m.by_hand(OCT, DAY) + sum(x["after_kwh"] for x in shown["months"] if x["month"] == "2026-10"), 3)}
    assert wrong(true, surfaces(m, OCT, NOV) | drafts_now(m) | now) == {}
    assert wrong(true, {k: float(b["kwh"]) for k, b in bills(m, tar, "2026-10-01", "2026-10-31").items()}) == {}, "and a bill that is made now"
    # the day itself: a Wh of the store is 80 Wh of the new meter, and its last reading of the day was after midnight
    assert {k: v for k, v in surfaces(m, DAY, local(2026, 10, 13)).items() if abs(v - m.by_hand(DAY, local(2026, 10, 13))) > 0.11} == {}
    assert [m.rows(t, "1") for t in ("readings", "intervals", "daily")] == raw, "no stored reading is rewritten"
    assert (log["first_date"], log["stays"], shown["estimated"], shown["calibration"], shown["drafts"]) == ("2026-10-12", None, False, None, 2)
    adds_up(m, SWAP)


def test_what_the_old_meter_counted_is_never_multiplied(app):
    """The new meter has counted nothing yet: the correction changes nothing."""
    m = swapped(app, 0)
    tar = tariffs(app[0])
    was = bills(m, tar, "2026-10-12", "2026-10-12")
    m.fix("2026-10-12", 80)
    assert m.by_hand(DAY, local(2026, 10, 13)) == pytest.approx(455.83, abs=0.001)
    assert wrong(455.83, surfaces(m, DAY, local(2026, 10, 13)) | drafts_now(m) | {k: float(b["kwh"]) for k, b in was.items()}) == {}


def test_a_window_that_ends_inside_the_shared_quarter_hour_takes_its_part_of_each(app):
    m = swapped(app)
    m.fix("2026-10-12", 80)
    m.flush()
    at = lambda minute: local(2026, 10, 12, 9, minute)  # noqa: E731
    for a, b in ((0, 7), (7, 15), (3, 11), (0, 15), (5, 30)):
        got = ok(m.c.get(f"{E}/consumption", params={"meter_ids": m.id, "from": _z(at(a)), "to": _z(at(b))}))["items"][0]["kwh"]
        assert got == pytest.approx(m.by_hand(at(a), at(b)), abs=0.09), (a, b)


def test_a_month_whose_quarter_hours_are_gone_is_still_right(app, monkeypatch):
    m = swapped(app)
    m.flush()
    old = int(NOV.timestamp())
    st.store_for(m.settings).prune(raw_before=old, intervals_before=old, daily_before=dt.date(2020, 1, 1))
    monkeypatch.setattr(ep.EnergyProvider, "interval_floor", lambda self: old)
    assert ok(m.c.get(f"{E}/meters/{m.id}/ratio"))["first_date"] == "2026-10-12", "the replacement wrote down what the old one counted that day"
    m.fix("2026-10-12", 80)
    assert wrong(m.by_hand(OCT, NOV), surfaces(m, OCT, NOV, hours=False)) == {}


def test_more_corrected_meters_do_not_mean_more_openings_of_the_counters(app, monkeypatch):
    """CUSTOMERS-SPEED-2790 reads all the meters in one opening of the store: also when each of them has a ratio of its own from the day it was put in."""
    from test_customers_speed_2790 import questions

    many = [swapped(app, name=f"feeder{n}") for n in range(4)]
    for m, ratio in zip(many, (80, 40, 60, 80)):
        m.fix("2026-10-12", ratio)
    opened = []
    for some in (many[:2], many):
        with questions(monkeypatch) as asked:
            got = ok(app[0].get(f"{E}/consumption", params={"meter_ids": ",".join(m.id for m in some), "from": _z(OCT), "to": _z(NOV)}))["items"]
        assert [i["kwh"] for i in got] == [pytest.approx(m.by_hand(OCT, NOV), abs=0.05) for m in some]
        opened.append(asked["opened EnergyDatabase"])
    assert opened[0] == opened[1] <= 3, opened


# ---------------------------------------------------------------- the two parts are what is stored

def test_the_parts_follow_a_reading_that_is_added_to_the_old_meter_and_taken_back(app):
    """The old meter was read at 23:00 and at 00:20, and replaced at 00:25: a reading typed for 23:30 moves energy between the two days."""
    m = Meter(app, "feeder", 1, OCT, 1000)
    m.walk(OCT, 11 * 48 - 2, 48)  # until 23:00 of 11.10
    m.sample(local(2026, 10, 12, 0, 20), m.face[1] + 8)
    swap = local(2026, 10, 12, 0, 25)
    m.replace(swap, m.face[1] + 1, 0, 1)
    m.walk(swap, 47, 3)
    adds_up(m, swap)
    was, steps = share(m), list(m.steps)
    i, (x, y, d) = next((i, s) for i, s in enumerate(m.steps) if s[2] == 8)
    typed = 1000 + 48 * 11 - 2 + 6
    saved = ok(m.c.post(f"{E}/meters/{m.id}/manual-readings", json={"read_at": _z(local(2026, 10, 11, 23, 30)), "value": typed, "unit": "kWh"}))
    [r] = [r for r in saved["log"]["items"] if r["effect_reason"] == "closed_gap"]
    m.steps[i:i + 1] = [(x, local(2026, 10, 11, 23, 30), 6), (local(2026, 10, 11, 23, 30), y, 2)]
    assert share(m)[:2] != was[:2]
    adds_up(m, swap)
    m.fix("2026-10-12", 80)
    assert wrong(m.by_hand(OCT, local(2026, 10, 13)), surfaces(m, OCT, local(2026, 10, 13), hours=False)) == {}
    ok(m.c.post(f"{E}/meters/{m.id}/manual-readings/{r['id']}/undo", json={}))
    m.steps = steps
    assert share(m) == was
    adds_up(m, swap)
    # and the final reading of the old meter, taken back
    [last] = [r for r in ok(m.c.get(f"{E}/meters/{m.id}/manual-readings"))["items"] if r["effect_reason"] == "replacement_final"]
    ok(m.c.post(f"{E}/meters/{m.id}/manual-readings/{last['id']}/undo", json={}))
    m.steps = [s for s in steps if s[:2] != (local(2026, 10, 12, 0, 20), swap)]
    adds_up(m, swap)


def test_two_replacements_in_one_day_and_in_one_quarter_hour(app):
    m = Meter(app, "feeder", 1, OCT, 1000)
    m.walk(OCT, 11 * 48 + 18, 1200)
    for at, final, start in ((local(2026, 10, 12, 9, 2), 1.5, 0), (local(2026, 10, 12, 9, 11), 0.4, 7), (local(2026, 10, 12, 14, 0), 0.7, 0), (local(2026, 10, 12, 14, 5), 0.2, 3)):
        m.replace(at, round(m.face[1] + final, 3), start, 1)
        adds_up(m, at)
    m.walk(local(2026, 10, 12, 14, 5), 48, 3)
    adds_up(m, local(2026, 10, 12, 14, 5))
    m.fix("2026-10-12", 80)
    end = local(2026, 10, 13)
    assert m.by_hand(DAY, end) == pytest.approx(452.8 + 80 * 3 * 595 / 1440, abs=0.01)
    assert {k: v for k, v in surfaces(m, DAY, end).items() if abs(v - m.by_hand(DAY, end)) > 0.11} == {}


# ---------------------------------------------------------------- a replacement from before it was written down

def test_an_older_replacement_is_divided_by_its_readings(app):
    m = swapped(app)
    first = share(m)
    adds_up(m, SWAP)
    m.forget_the_share()
    m.fix("2026-10-12", 80, dry_run=True)
    assert share(m) == (None, None, 0), "asking saves nothing"
    assert m.fix("2026-10-12", 80)["preview"]["estimated"] is False
    assert share(m) == first
    b = bills(m, tariffs(app[0]), "2026-10-01", "2026-10-31")
    assert wrong(18_365.83, surfaces(m, OCT, NOV) | {k: float(x["kwh"]) for k, x in b.items()}) == {}
    assert not [n for x in b.values() for n in x["snapshot"]["notes"] if n["code"] == "swap_estimated"]


def test_without_the_readings_the_quarter_hour_is_an_estimate_and_the_bill_says_so(app):
    m = swapped(app)
    m.flush()
    first = share(m)
    st.store_for(m.settings).prune(raw_before=int(local(2026, 10, 20).timestamp()), intervals_before=0, daily_before=dt.date(2020, 1, 1))
    m.forget_the_share()
    assert m.fix("2026-10-12", 80)["preview"]["estimated"] is True
    got = share(m)
    assert got[2] == 1 and got[0] == pytest.approx(first[0], abs=20) and got[1] - got[0] == first[1] - first[0], "by the quarter hours beside it: 50 kW, and next to nothing"
    b = bills(m, tariffs(app[0]), "2026-10-01", "2026-10-31")
    shown = surfaces(m, OCT, NOV) | {k: float(x["kwh"]) for k, x in b.items()}
    assert shown["usage"] == pytest.approx(18_365.83, abs=1.7) and wrong(shown["usage"], shown) == {}, "an estimate, and the same one everywhere"
    for name, x in b.items():
        [n] = [n for n in x["snapshot"]["notes"] if n["code"] == "swap_estimated"]
        assert "הערכה" in n["text_he"] and "12.10.2026" in n["text_he"], name
    other = draft(m.c, account(m.c, "later", "[feeder]", ok(m.c.get(f"{E}/tariffs"))["items"][0]["id"]), "2026-10-13", "2026-10-31")
    assert not [n for n in other["snapshot"]["notes"] if n["code"] == "swap_estimated"], "only the bill with that day in it"


def test_without_the_quarter_hours_the_correction_starts_the_day_after_and_says_what_stays(app, monkeypatch):
    m = swapped(app)
    m.flush()
    old = int(NOV.timestamp())
    st.store_for(m.settings).prune(raw_before=old, intervals_before=old, daily_before=dt.date(2020, 1, 1))
    monkeypatch.setattr(ep.EnergyProvider, "interval_floor", lambda self: old)
    m.forget_the_share()
    log = ok(m.c.get(f"{E}/meters/{m.id}/ratio"))
    assert (log["first_date"], log["stays"], log["bills"]) == ("2026-10-13", "2026-10-12", [])
    r = m.fix("2026-10-12", 80, 422)
    assert (r["code"], r["details"]["first_date"]) == ("ratio_day_gone", "2026-10-13") and "12.10.2026" in r["user_message"] and "13.10.2026" in r["user_message"]
    m.fix("2026-10-13", 80)
    assert share(m) == (None, None, 0), "not known is not written down as zero"
    assert wrong(m.by_hand(OCT, NOV), surfaces(m, OCT, NOV, hours=False)) == {}


def test_the_two_parts_of_a_calibrated_meter_are_what_was_counted_also_when_the_customer_changes_that_day(app):
    """100 Wh a minute on the old meter, with a calibration of 1.02, until 09:07 and 50 Wh a minute on the new one after it. Whatever the minute the day is
    cut at, nothing is lost and nothing is counted twice, and each side has what was counted in it."""
    c, db, settings = app
    m = Meter(app, "feeder", 1, OCT, 1000)
    m.walk(OCT, 11 * 48 + 18, 48)
    ok(c.post(f"{E}/meters/{m.id}/calibrations", json={"effective_date": "2026-10-01", "factor": "1.02", "offset_kwh": 0}))
    nine = local(2026, 10, 12, 9)
    minute = lambda k: nine + dt.timedelta(minutes=k)  # noqa: E731
    for k in range(1, 7):
        m.sample(minute(k), round(1546 + 0.1 * k, 3))
    m.replace(SWAP, round(1546.7 * 1.02, 3), 0, 1)
    for k in range(8, 31):
        m.sample(minute(k), round(0.05 * (k - 7), 3))
    m.walk(minute(30), 20 * 48, 24)
    assert (share(m)[0], held(m, SWAP)[0]) == (700, 1100)
    until = lambda k: 102 * min(k, 7) + 50 * max(0, k - 7)  # noqa: E731 - Wh of the first k minutes, by hand
    with db.connection() as conn:
        p = ep.EnergyProvider(conn, st.store_for(settings), now=NOW.timestamp())
        q = int(nine.timestamp())
        assert [wh for *_x, wh in cal.shared(p.segments(m.id), q, q + 900, 1100)] == [700, 400]
        assert cal.quarter_energy(p.segments(m.id), q, 1100) == until(15) == 1114
        whole = p.consumption(m.id, DAY, DAY + dt.timedelta(days=1)).wh
        assert whole == cal.round_int(cal.day_energy(p.segments(m.id), int(DAY.timestamp()), int(DAY.timestamp()) + 86400, held(m, SWAP)[1]))
        for k in range(1, 15):
            assert [x.wh for x in p.consumption_windows(m.id, [(nine, minute(k)), (minute(k), minute(15))])] == [until(k), 1114 - until(k)], k
            assert [p.consumption(m.id, a, b).wh for a, b in ((nine, minute(k)), (minute(k), minute(15)))] == [until(k), 1114 - until(k)], k
            assert sum(p.consumption(m.id, a, b).wh for a, b in ((DAY, minute(k)), (minute(k), DAY + dt.timedelta(days=1)))) == whole, k
    # the customer passes on the day of the replacement: it is the last day of the one who leaves, or the first day of the one who enters
    price = tariffs(c)[0]
    leaves, enters = account(c, "leaves", "[feeder]", price), account(c, "enters", "[feeder]", price)
    for last, first, by_hand in (("2026-10-11", "2026-10-12", [538.56, 490.72]), ("2026-10-12", "2026-10-13", [573.28, 456.00])):  # 1,029.28 together, both times
        two = [draft(c, leaves, "2026-10-01", last), draft(c, enters, first, "2026-10-31")]
        assert [float(b["snapshot"]["meters"][0]["consumption_kwh"]) for b in two] == by_hand, last
        for b in two:
            assert c.delete(f"{E}/bills/{b['id']}", params={"row_version": b["row_version"]}).status_code == 204


def test_not_known_is_not_zero(app):
    """A calibrated meter that was replaced at noon, without a word of its ratio: a replacement from before the columns reads as it always did, a new one
    is divided. Nothing was counted before a meter that was put in at midnight, and that is known."""
    m = Meter(app, "feeder", 1, OCT, 1000)
    m.walk(OCT, 48, 48)
    ok(m.c.post(f"{E}/meters/{m.id}/calibrations", json={"effective_date": "2026-10-01", "factor": "1.5"}))
    m.walk(local(2026, 10, 2), 18, 48)
    at = local(2026, 10, 2, 9, 7)
    m.replace(at, round(m.face[1] * 1.5 + 0.3, 3), 0, 1)
    m.walk(at, 30, 12)
    whole = held(m, at)
    q = {"from": _z(local(2026, 10, 2)), "to": _z(local(2026, 10, 3))}
    drawn = lambda step: sum(i["wh"] or 0 for i in ok(m.c.get(f"{E}/meters/{m.id}/series", params={**q, "step": step}))["items"])  # noqa: E731
    known = share(m)
    assert (drawn("1d"), drawn("15m")) == (pytest.approx(known[1] * 1.5 + whole[1] - known[1], abs=1), pytest.approx(known[1] * 1.5 + whole[1] - known[1], abs=60))
    m.forget_the_share()
    assert drawn("1d") == pytest.approx(whole[1] * 1.5, abs=1), "all of the day with the factor it began with"
    assert drawn("15m") == pytest.approx((known[1] - known[0]) * 1.5 + whole[0] * 1.5 + whole[1] - known[1] + known[0] - whole[0], abs=60), "and all of the quarter hour"
    n = Meter(app, "midnight", 1, OCT, 0)
    n.walk(OCT, 47, 48)
    n.replace(local(2026, 10, 2), n.face[1] + 1, 0, 1)
    assert share(n) == (0, 0, 0)


def older(app, tmp_path, version: int, strip: dict[str, tuple[str, ...]]):
    """A backup of what there is now, as a version before this one wrote it."""
    _c, db, settings = app
    with db.connection() as conn:
        made = backup.backups_dir(settings) / backup.create(settings, conn)["name"]
    path = tmp_path / "older.zip"
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            text, table = src.read(n), n.removeprefix("data/").removesuffix(".json")
            if table == "energy_meter_ratio_changes":
                continue
            if table in strip:
                text = json.dumps([{k: v for k, v in r.items() if k not in strip[table]} for r in json.loads(text)]).encode()
            if n == "manifest.json":
                text = json.dumps({**json.loads(text), "schema_version": version}).encode()
            dst.writestr(n, text)
    return path


def test_a_backup_of_278_or_279_brings_a_replacement_whose_share_is_not_known(app, tmp_path):
    c, db, settings = app
    m = swapped(app)
    first = share(m)
    with db.connection() as conn:  # replaced before there were ratios: 2.78 left the column empty
        conn.execute("UPDATE energy_meter_epochs SET ratio = NULL WHERE meter_id = ?", (m.id,))
    path = older(app, tmp_path, 262, {"energy_meter_epochs": ("counted", *SHARE), "energy_meter_calibrations": ("ratio",)})
    m.fix("2026-10-12", 80)
    restore(SimpleNamespace(db=db, settings=settings), path)
    with db.connection(mode="read") as conn:
        lives = [dict(r) for r in conn.execute("SELECT * FROM energy_meter_epochs ORDER BY started_at")]
        assert conn.execute("SELECT COUNT(*) FROM energy_meter_ratio_changes").fetchone()[0] == 0
    assert [(e["ratio"], *(e[k] for k in SHARE)) for e in lives] == [(1, None, None, 0), (None, None, None, 0)]
    m.lives[-1] = (SWAP, [(SWAP, 1)])
    assert ok(c.get(f"{E}/meters/{m.id}"))["ratio"] == 1 and wrong(m.by_hand(OCT, NOV), surfaces(m, OCT, NOV)) == {}
    m.fix("2026-10-12", 80)
    assert share(m) == first and wrong(18_365.83, surfaces(m, OCT, NOV)) == {}


# ---------------------------------------------------------------- around a correction

def feeder(app) -> Meter:
    """10 a day on the face, connected with 60 where the transformer is 80."""
    m = Meter(app, "feeder", 60, local(2026, 9, 1), 1000)
    m.walk(local(2026, 9, 1), 62 * 48, 10)
    return m


def test_a_merge_leaves_a_meter_that_is_here_with_one_ratio(app):
    """The archive of before the correction is restored, and then the later one is merged into it."""
    c, db, settings = app
    world = SimpleNamespace(db=db, settings=settings)
    m = feeder(app)

    def archive(name: str):
        with db.connection() as conn:
            made = backup.backups_dir(settings) / backup.create(settings, conn)["name"]
        return made.rename(made.with_name(name))

    first, before = archive("first.zip"), surfaces(m, OCT, NOV)
    m.fix("2026-10-01", 80)
    later = archive("later.zip")
    restore(world, first)
    assert surfaces(m, OCT, NOV) == before
    restore(world, later, "merge")
    assert surfaces(m, OCT, NOV) == before
    assert (ok(c.get(f"{E}/meters/{m.id}"))["ratio"], ok(c.get(f"{E}/meters/{m.id}/ratio"))["changes"]) == (60, [])


def test_the_first_bill_after_a_correction_from_its_first_day_says_why_it_starts_elsewhere(app):
    m = feeder(app)
    aid = account(m.c, "shop", "[feeder]", tariffs(m.c)[0])
    one = issue(m.c, draft(m.c, aid, "2026-09-01", "2026-09-30"))
    m.fix("2026-10-01", 80)
    two = draft(m.c, aid, "2026-10-01", "2026-10-31")["snapshot"]
    assert (one["snapshot"]["meters"][0]["end"]["reading_kwh"], two["meters"][0]["start"]["reading_kwh"]) == ("78000.000", "104000.000")
    [n] = [n for n in two["notes"] if n["code"] == "ratio_changed"]
    assert all(x in n["text_he"] for x in ("80", "60", "01.10.2026", "1300.000")), n
    assert not [n for n in two["notes"] if n["code"] == "reading_difference"]
    after = draft(m.c, account(m.c, "next", "[feeder]", ok(m.c.get(f"{E}/tariffs"))["items"][0]["id"]), "2026-10-02", "2026-10-31")["snapshot"]
    assert not [n for n in after["notes"] if n["code"] == "ratio_changed"]


def test_a_bill_that_ends_at_the_midnight_of_another_time_zone_keeps_its_last_hours(app):
    m = feeder(app)
    aid = account(m.c, "shop", "[feeder]", tariffs(m.c)[0])
    with m.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET timezone = 'Europe/London' WHERE id = ?", (aid,))
    b = issue(m.c, draft(m.c, aid, "2026-09-01", "2026-09-30"))
    p = {"meter_ids": m.id, "from": b["snapshot"]["period"]["start_utc"], "to": b["snapshot"]["period"]["end_utc"]}
    used = lambda: ok(m.c.get(f"{E}/consumption", params=p))["items"][0]["kwh"]  # noqa: E731
    was = used()
    log = ok(m.c.get(f"{E}/meters/{m.id}/ratio"))
    assert (log["first_date"], [x["number"] for x in log["bills"]]) == ("2026-10-02", [b["number"]])
    r = m.fix("2026-10-01", 80, 409)
    assert (r["code"], r["details"]["first_date"]) == ("ratio_billed", "2026-10-02")
    m.fix("2026-10-02", 80)
    assert used() == was


def test_a_calibration_that_may_stand_for_the_ratio_is_shown_before_it_counts_twice(app):
    m = feeder(app)
    ok(m.c.post(f"{E}/meters/{m.id}/calibrations", json={"effective_date": "2026-10-05", "factor": "1.3333", "offset_kwh": 0}))
    for day in ("2026-10-01", "2026-10-20"):
        got = m.fix(day, 80, dry_run=True)["preview"]["calibration"]
        assert (got["factor"], got["effective_date"]) == ("1.3333", "2026-10-05"), day
    ok(m.c.post(f"{E}/meters/{m.id}/calibrations", json={"effective_date": "2026-10-15", "factor": "1"}))
    assert m.fix("2026-10-20", 80, dry_run=True)["preview"]["calibration"] is None, "it ended before the correction"


def test_a_meter_that_is_silent_since_before_its_correction_reads_with_the_ratio_it_has(app):
    m = Meter(app, "feeder", 60, OCT, 1000)
    m.walk(OCT, 30 * 48, 10)
    m.fix("2026-11-02", 80)
    card = ok(m.c.get(f"{E}/meters/{m.id}"))
    assert (card["ratio"], card["value_kwh"]) == (80, 1300 * 80), "divided by its ratio it is the number on the meter"
    shown = m.fix("2026-11-02", 90, dry_run=True)["preview"]["reading"]
    assert shown == {"face_kwh": 1300.0, "before_kwh": 1300.0 * 80, "after_kwh": 1300.0 * 90}
    assert ok(m.c.get(f"{E}/consumption", params={"meter_ids": m.id, "from": _z(OCT), "to": _z(NOV)}))["items"][0]["kwh"] == 18_000.0


def test_the_record_of_a_replacement_says_the_ratio_and_the_limit_of_before(app):
    m = feeder(app)
    m.replace(local(2026, 11, 2, 9), m.face[1] + 1, 0, 100)
    with m.db.connection(mode="read") as conn:
        said = json.loads(conn.execute("SELECT details_json FROM audit_log WHERE action = 'energy.meter.replace'").fetchone()[0])
    assert (said["ratio_before"], said["ratio"]) == (60, 100) and said["max_kw_before"] <= said["max_kw"]


@pytest.mark.parametrize("old,new", [(60, 80), (80, 60), (1, 40)])
def test_a_replacement_written_down_after_a_later_correction_reads_the_old_meter_with_the_ratio_it_had(app, old, new):
    """The meter and its transformers were replaced on 31.10 at 18:07. First the ratio was corrected from 1.11, and only then the replacement was written
    down, with its time. The last reading of the old meter is 0.25 above the one before it, whatever the ratio is now."""
    m, at = Meter(app, "feeder", old, OCT, 100), local(2026, 10, 31, 18, 7)
    m.walk(OCT, 30 * 48 + 24, 1)
    m.fix("2026-11-01", new)
    final = round(m.face[1] + 0.25, 3)
    said = ok(m.c.post(f"{E}/meters/{m.id}/replace/preview", json={"revision": m.revision(), "at": _z(at), "old_final_reading_kwh": final, "new_start_reading_kwh": 0,
                                                                   "ratio": new}))
    assert (said["final"]["added_kwh"], said["warnings"], said["needs_confirm"]) == (0.25 * old, [], False)
    m.lives = [(OCT, [(OCT, old)])]  # the old meter was taken out before the correction began
    m.replace(at, final, 0, new)
    m.walk(at, 30, 1)
    true = m.by_hand(OCT, NOV)
    assert wrong(true, surfaces(m, OCT, NOV) | {k: float(b["kwh"]) for k, b in bills(m, tariffs(app[0]), "2026-10-01", "2026-10-31").items()}) == {}


def test_a_correction_from_the_day_of_a_replacement_says_the_ratio_of_the_new_meter(app):
    """That day begins with the old meter, which had another ratio. Asked again it is the same, and it is not saved twice."""
    m = Meter(app, "feeder", 1, OCT, 100)
    m.walk(OCT, 11 * 48 + 18, 1)
    m.replace(SWAP, m.face[1] + 0.1, 0, 40)
    m.walk(SWAP, 48, 1)
    assert m.fix("2026-10-12", 40, 409)["code"] == "ratio_same"
    assert m.fix("2026-10-12", 80, dry_run=True)["preview"]["ratio_before"] == 40
    m.fix("2026-10-12", 80)
    assert m.fix("2026-10-12", 80, 409)["code"] == "ratio_same"
    m.fix("2026-10-12", 1)
    log = ok(m.c.get(f"{E}/meters/{m.id}/ratio"))["changes"]
    assert [(x["ratio_before"], x["ratio"], x["voided_at"] is None) for x in log] == [(80, 1, True), (40, 80, False)]


@pytest.mark.parametrize("right", [80, 400])
def test_a_ratio_that_was_forgotten_twice_does_not_make_the_steps_of_the_counter_larger(app, right):
    """Both meters were added without their ratio, and both were corrected. What is stored is whole Wh of the face of the meter, so a period is right to
    the ratio in Wh at each of its ends."""
    m = Meter(app, "feeder", 1, OCT, 100)
    m.walk(OCT, 2 * 48 + 18, 90 / right)
    m.fix("2026-10-01", right)
    at = local(2026, 10, 3, 9, 7)
    m.replace(at, round(m.face[1] + 0.01, 3), 0, 1)
    m.fix("2026-10-03", right)
    m.walk(at, 29 * 48, 90 / right)
    for a, b in ((OCT, NOV), (local(2026, 10, 3), local(2026, 10, 4)), (local(2026, 10, 5), local(2026, 10, 15))):
        used = ok(m.c.get(f"{E}/consumption", params={"meter_ids": m.id, "from": _z(a), "to": _z(b)}))["items"][0]["kwh"]
        assert used == pytest.approx(m.by_hand(a, b), abs=3 * right / 1000), (a, b)


@pytest.mark.parametrize("seed", range(4))
def test_random_stories_add_up(app, seed):
    """Corrections from any day of the meter, the one it was put in too; resets; a replacement with any ratio."""
    rnd = random.Random(seed)
    ratios = [1, 1.5, 7.77, 40, 80, 100, 33.333]
    m, told, face = Meter(app, "feeder", rnd.choice([1, 40, 60, 0.5, 33.3]), OCT, 100.0), [], 100.0
    swap_day = rnd.randint(8, 25)
    for day in range(1, 32):
        midnight = local(2026, 10, day)
        if day == swap_day + 2 or (day > 3 and rnd.random() < 0.18):
            put_in = m.lives[-1][0]
            back = midnight - dt.timedelta(days=2 if day == swap_day + 2 else rnd.randint(0, 3))
            back, r = max(local(back.year, back.month, back.day), put_in.replace(hour=0, minute=0)), rnd.choice(ratios)
            line = m.lives[-1][1]
            if any(x[1] != r for i, x in enumerate(line) if i + 1 == len(line) or line[i + 1][0] > back):
                m.fix(f"{back:%Y-%m-%d}", r)
                told.append(f"{day}.10: {r} from {back:%d.%m}")
        minute = 0
        while minute < 1440:
            minute += rnd.choice([15, 30, 60, 60, 240])
            at = midnight + dt.timedelta(minutes=min(minute, 1440))
            if day == swap_day and at.hour >= 13 and len(m.lives) == 1:
                r, face = rnd.choice(ratios), 5.0
                m.replace(at + dt.timedelta(minutes=7), round(m.face[1] + 0.05, 3), face, r)
                told.append(f"{at:%d.%m %H:%M}: replaced, {r}")
                continue
            face += rnd.random() * 0.4
            m.sample(at, round(face, 4))
    d = rnd.randint(2, 20)
    for a, b in ((OCT, NOV), (local(2026, 10, d), local(2026, 10, d + 7)), (local(2026, 10, swap_day), local(2026, 10, swap_day + 1))):
        true, slack = m.by_hand(a, b), 2.0
        assert {k: v for k, v in surfaces(m, a, b).items() if abs(v - true) > max(slack, true * 0.002)} == {}, (told, a, true)
    true = m.by_hand(OCT, NOV)
    assert {k: b["kwh"] for k, b in bills(m, tariffs(app[0]), "2026-10-01", "2026-10-31").items() if abs(float(b["kwh"]) - true) > max(2.0, true * 0.002)} == {}, told
