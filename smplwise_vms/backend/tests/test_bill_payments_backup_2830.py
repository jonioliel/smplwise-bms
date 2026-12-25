"""BILL-PAID-AMOUNT-2830 (docs/changes/BILL-PAID-AMOUNT-2830.md, part 6): what was paid is in the backup and comes back with its bill. The bill is
always 100.00; every archive is written and restored by the product, and everything in it is invented."""
from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, NOV, WATER, build, close, set_switch  # noqa: E402
from smplwise.services import backup  # noqa: E402
from test_bill_paid_amount_2830 import BOTH, bill, now, of, pay, sums, take_back  # noqa: E402

TABLE = "bill_payments"


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def written(w) -> list[dict]:
    with w.g.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(f"SELECT * FROM {TABLE} ORDER BY id").fetchall()]


def archive(w, *, older: bool = False) -> Path:
    """A backup of what there is now; `older`: as a version from before this table wrote it."""
    with w.g.db.connection() as conn:
        made = backup.backups_dir(w.g.settings) / backup.create(w.g.settings, conn)["name"]
    if not older:
        return made
    path = made.with_name("older.zip")
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            if n == f"data/{TABLE}.json":
                continue
            text = src.read(n)
            dst.writestr(n, json.dumps({**json.loads(text), "schema_version": 280}).encode() if n == "manifest.json" else text)
    return path


def restore(w, path: Path, mode: str = "replace") -> None:
    with w.g.db.connection() as conn:
        backup.restore(w.g.settings, conn, path, mode=mode)
    set_switch(w.g.db, "customers.enabled", True)


def test_the_table_is_in_the_backup_after_both_lists_of_bills():
    at = backup.PROJECT_TABLES.index(TABLE)
    assert at > backup.PROJECT_TABLES.index("energy_bills") and at > backup.PROJECT_TABLES.index("water_bills")
    assert backup.PROJECT_TABLES.count(TABLE) == 1 and TABLE in backup.KEEP_WHEN_ABSENT


def test_what_was_paid_comes_back_with_its_bill(w):
    """A part, a payment that was cancelled and the reason of it, of electricity and of water; then everything is changed."""
    bills = {}
    for base in ("/energy", WATER):
        b = pay(w, base, bill(w, base), "40.00", reference="העברה 7")
        b = pay(w, base, b, "5.00")
        bills[base] = take_back(w, base, b, b["payments"]["items"][-1]["id"])
    before, made = written(w), archive(w)
    assert len(before) == 4
    for base, b in bills.items():
        assert sums(pay(w, base, b, "60.00")) == ("paid", "100.00", "0.00", "0.00")
    w.sql(f"UPDATE {TABLE} SET amount_agorot = 1")
    restore(w, made)
    assert written(w) == before
    for base, b in bills.items():
        back = now(w, base, b)
        assert sums(back) == ("issued", "40.00", "60.00", "0.00")
        assert (back["row_version"], back["payments"]) == (b["row_version"], b["payments"])


@BOTH
def test_an_archive_from_before_the_table_keeps_what_was_paid_and_the_bill_says_it(w, base):
    b = bill(w, base)
    made = archive(w, older=True)
    paid = pay(w, base, b, "100.00")
    before = written(w)
    restore(w, made)
    assert written(w) == before
    assert sums(now(w, base, b)) == sums(paid) == ("paid", "100.00", "0.00", "0.00")


@BOTH
def test_a_payment_whose_bill_did_not_come_back_does_not_stay(w, base):
    """November was issued after the archive, and October was a draft in it."""
    draft = w.bill(DANA, ("2026-10-01", "2026-10-31"), issue=False) if base == "/energy" else w.water_bill(DANA, ("2026-10-01", "2026-10-31"), issue=False)
    made = archive(w, older=True)
    first = of(w, base, w.issue(draft, base), "100.00")
    pay(w, base, first, "40.00")
    pay(w, base, bill(w, base, "80.00", NOV), "80.00")
    assert len(written(w)) == 2
    restore(w, made)
    assert (written(w), now(w, base, draft)["state"]) == ([], "draft")


@BOTH
def test_a_merge_writes_no_payment_twice_and_brings_no_cancelled_one_back(w, base):
    b = pay(w, base, bill(w, base), "40.00")
    made = archive(w)
    b = take_back(w, base, b, b["payments"]["items"][0]["id"])
    before = written(w)
    restore(w, made, "merge")
    assert written(w) == before and len(before) == 1
    assert sums(now(w, base, b)) == ("issued", "0.00", "100.00", "0.00")


@BOTH
def test_a_merge_brings_a_lost_payment_and_counts_the_bill_again(w, base):
    b = pay(w, base, bill(w, base), "100.00")
    made = archive(w)
    w.sql(f"DELETE FROM {TABLE}")
    w.sql(f"UPDATE {'energy' if base == '/energy' else 'water'}_bills SET state = 'issued', paid_at = NULL, paid_ref = NULL WHERE id = ?", b["id"])
    assert sums(now(w, base, b)) == ("issued", "0.00", "100.00", "0.00")
    restore(w, made, "merge")
    assert sums(now(w, base, b)) == ("paid", "100.00", "0.00", "0.00")
