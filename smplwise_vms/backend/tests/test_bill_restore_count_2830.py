"""BILL-RESTORE-COUNT-2830 (docs/changes/BILL-RESTORE-COUNT-2830.md): how many payments a restore deletes, and of how much, is said before it and after
it. The bill is always 100.00; every archive is written and restored by the product, and everything in it is invented."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from automations_fixture import role  # noqa: E402
from resident_bills_world import DANA, NOV, WATER, build, close, set_switch  # noqa: E402
from test_bill_credit_2830 import issue, over, used  # noqa: E402
from test_bill_paid_amount_2830 import BOTH, bill, now, of, pay, sums, take_back  # noqa: E402
from test_bill_payments_backup_2830 import archive, written  # noqa: E402

NONE = {"payments": 0, "amount": "0.00", "refunds": 0, "refunded": "0.00"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def said(w, path: Path, **more) -> dict:
    return w.api("GET", f"/backups/{path.name}/restore-check", **more)["payments_lost"]


def restored(w, path: Path, mode: str = "replace") -> dict:
    r = w.api("POST", f"/backups/{path.name}/restore", {"mode": mode, "scope": "project", "confirm": "RESTORE"})
    set_switch(w.g.db, "customers.enabled", True)
    return r


def lost(payments: int = 0, amount: str = "0.00", refunds: int = 0, refunded: str = "0.00") -> dict:
    return {"payments": payments, "amount": amount, "refunds": refunds, "refunded": refunded}


def both_say(w, path: Path, what: dict) -> None:
    assert said(w, path) == what
    assert restored(w, path)["payments_lost"] == what


def test_what_was_paid_after_the_backup_is_said_before_and_after(w):
    """40.00 of electricity and 30.50 of water. 5.00 that was cancelled does not count: it was not money any more."""
    e, water = bill(w, "/energy"), bill(w, WATER)
    made = archive(w)
    e = pay(w, "/energy", pay(w, "/energy", e, "40.00"), "5.00")
    take_back(w, "/energy", e, e["payments"]["items"][-1]["id"])
    pay(w, WATER, water, "30.50")
    both_say(w, made, lost(2, "70.50"))
    assert written(w) == []


@BOTH
def test_what_the_backup_has_is_not_lost(w, base):
    b = pay(w, base, bill(w, base), "40.00")
    made = archive(w)
    b = pay(w, base, b, "25.00")
    both_say(w, made, lost(1, "25.00"))
    assert sums(now(w, base, b)) == ("issued", "40.00", "60.00", "0.00")


@BOTH
def test_nothing_is_lost_when_nothing_was_paid_since(w, base):
    pay(w, base, bill(w, base), "40.00")
    both_say(w, archive(w), NONE)


@BOTH
def test_money_that_went_back_is_said_apart(w, base):
    """120.00 were received for 100.00 and 20.00 went back: two sums, never one of 100.00."""
    b = bill(w, base)
    made = archive(w)
    b = pay(w, base, pay(w, base, b, "120.00"), "20.00")
    assert b["payments"]["items"][-1]["direction"] == "out"
    both_say(w, made, lost(1, "120.00", 1, "20.00"))


@BOTH
def test_an_older_backup_loses_only_the_payments_of_bills_it_does_not_have(w, base):
    """The first half of October was issued in it and its 100.00 stay. The second half was a draft and November was not there: 40.00 and 80.00."""
    october = bill(w, base, period=("2026-10-01", "2026-10-15"))
    period = ("2026-10-16", "2026-10-31")
    draft = w.bill(DANA, period, issue=False) if base == "/energy" else w.water_bill(DANA, period, issue=False)
    made = archive(w, older=True)
    pay(w, base, october, "100.00")
    pay(w, base, of(w, base, w.issue(draft, base), "100.00"), "40.00")
    pay(w, base, bill(w, base, "80.00", NOV), "80.00")
    both_say(w, made, lost(2, "120.00"))
    assert [r["bill_id"] for r in written(w)] == [october["id"]]


@BOTH
def test_a_credit_that_came_off_a_bill_is_not_money(w, base):
    over(w, base)
    made = archive(w)
    issue(w, base)
    assert used(w) == 1000
    both_say(w, made, NONE)


@BOTH
def test_a_merge_deletes_no_payment(w, base):
    b = bill(w, base)
    made = archive(w)
    pay(w, base, b, "40.00")
    r = restored(w, made, "merge")
    assert (r["payments_lost"], "payments" in r["customers_left_out"], len(written(w))) == (NONE, False, 1)


@BOTH
def test_a_merge_says_what_it_could_not_add(w, base):
    """The bill is a draft again today, so the payment of the backup has nowhere to go."""
    b = pay(w, base, bill(w, base), "40.00")
    made = archive(w)
    w.sql("DELETE FROM bill_payments")
    w.sql(f"UPDATE {'energy' if base == '/energy' else 'water'}_bills SET state = 'draft' WHERE id = ?", b["id"])
    r = restored(w, made, "merge")
    assert (r["payments_lost"], r["customers_left_out"]["payments"], written(w)) == (NONE, 1, [])


def restorer(w, name: str, more: list[str]) -> None:
    """No screen makes such a role: only the system administrator restores today, and he sees every bill. The answer does not count on that."""
    w.sql("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES (?, ?, ?, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')",
          name, name, json.dumps(["backup.manage", *more]))


@BOTH
def test_whoever_may_not_see_the_bills_is_told_how_many_and_not_how_much(w, base):
    b = bill(w, base)
    made = archive(w)
    pay(w, base, b, "40.00")
    restorer(w, "backup_only", [])  # both before the first question: roles are kept per permission revision, and SQL does not raise it
    restorer(w, "backup_and_bills", ["energy.bills" if base == "/energy" else "water.bills"])
    assert said(w, made, headers=w.g.bind("backup-user", "backup_only")) == {"payments": 1, "amount": None, "refunds": 0, "refunded": None}
    assert said(w, made, headers=w.g.bind("office-user", "backup_and_bills")) == lost(1, "40.00")
    no_backup = role(w.g.c, "no_backup", ["energy.view"], ["energy.bills"])  # a sensitive permission is given in its own list
    w.api("GET", f"/backups/{made.name}/restore-check", expect=403, headers=w.g.bind("bills-user", no_backup))


def test_the_log_says_how_many_and_not_how_much(w):
    b = bill(w, "/energy")
    made = archive(w)
    pay(w, "/energy", b, "43.21")
    restored(w, made)
    [row] = w.g.rows("SELECT * FROM audit_log WHERE action = 'backup.restore'")
    assert '"payments_lost": {"payments": 1, "refunds": 0}' in str(dict(row)) and "43.21" not in str(dict(row))


def test_the_check_changes_nothing_and_a_file_that_is_no_backup_is_refused(w):
    b = pay(w, "/energy", bill(w, "/energy"), "40.00")
    made = archive(w, older=True)
    before = written(w)
    said(w, made)
    assert (written(w), now(w, "/energy", b)["row_version"]) == (before, b["row_version"])
    w.api("GET", "/backups/manual-20200101-000000.zip/restore-check", expect=404)
    broken = made.with_name("broken.zip")
    broken.write_bytes(b"not a zip")
    assert w.api("GET", f"/backups/{broken.name}/restore-check", expect=422)["code"] == "invalid_backup"


def test_a_copy_from_outside_says_it_too(w, tmp_path):
    from smplwise.services import offbox_runtime

    url = "/backups/offbox"
    share = tmp_path / "share"
    share.mkdir()
    tid = w.api("POST", f"{url}/targets", {"name": "USB", "kind": "local", "enabled": True, "config": {"path": str(share)}}, 201)["id"]
    b = bill(w, "/energy")
    w.api("POST", "/backups", {}, 201)
    assert offbox_runtime.run_push(w.g.db, w.g.settings, tid, trigger="manual")["ok"]
    [copy] = share.glob("*.swxb")  # its name is the destination's to say
    pay(w, "/energy", b, "40.00")
    p = w.api("POST", f"{url}/restore/prepare", {"target_id": tid, "object": copy.name})
    assert p["payments_lost"] == lost(1, "40.00")
    r = w.api("POST", f"{url}/restore", {"stage_id": p["id"], "confirm": "RESTORE", "mode": "replace", "scope": "project"})
    assert r["payments_lost"] == lost(1, "40.00")


def test_a_backup_from_before_the_bills_leaves_them_and_their_payments(w):
    import zipfile

    made = archive(w, older=True)
    path = made.with_name("ancient.zip")
    with zipfile.ZipFile(made) as src, zipfile.ZipFile(path, "w") as dst:
        for n in src.namelist():
            if not n.startswith(("data/energy_", "data/water_")):
                dst.writestr(n, src.read(n))
    b = pay(w, "/energy", bill(w, "/energy"), "40.00")
    both_say(w, path, NONE)
    assert sums(now(w, "/energy", b)) == ("issued", "40.00", "60.00", "0.00")
