"""BILL-PAID-DIFFERENCE-2820, two remarks of the review of BILL-CORRECTION-PAID-2810 (039465f9c8): the residents' page says the sentence about the difference as it was
sealed into the bill, and the setting `paid_correction_to_pay` goes through a backup.

By hand: the bill was 283.20 more than the correction, so 283.20 are to refund, whatever the words are later."""
from __future__ import annotations

import json
import sys
import zipfile
from decimal import Decimal
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from resident_bills_world import DANA, OCT, WATER, build, close  # noqa: E402
from tenants_gate_world import PHONE_A  # noqa: E402

from smplwise.services import backup, bill_ledger  # noqa: E402

SETTINGS = "/energy/billing-settings"
TABLES = {"/energy": "energy_bills", WATER: "water_bills"}
BOTH = pytest.mark.parametrize("base", ["/energy", WATER], ids=["electricity", "water"])
SAID = {"he": "החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להחזר 283.20 ש״ח.", "en": "The previous bill was already paid, so only the difference is settled: refund ₪283.20."}
LATER = {"he": "נוסח חדש", "en": "new words", "ar": "كلمات جديدة", "ru": "новые слова"}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.turn_water_on(monkeypatch)
    yield world
    close()


def to_pay(w, on: bool) -> None:
    w.api("PUT", SETTINGS, {"paid_correction_to_pay": on})


def corrected(w, base: str) -> dict:
    """A bill that was marked as paid with 283.20 more, and its correction, issued as one to pay."""
    bill = w.bill(DANA, OCT) if base == "/energy" else w.water_bill(DANA, OCT)
    w.sql(f"UPDATE {TABLES[base]} SET total = ? WHERE id = ?", str(Decimal(bill["total"]) + Decimal("283.20")), bill["id"])
    w.paid(bill, base)
    to_pay(w, True)
    return w.correct(bill, base)


def page(w, base: str, bill: dict) -> dict:
    return w.get(DANA, f"/{'electricity' if base == '/energy' else 'water'}/{bill['id']}")["bill"]


# ---------------------------------------------------------------- the words of the day of the issue

@BOTH
def test_the_resident_reads_the_sentence_that_was_sealed(w, base, monkeypatch):
    new = corrected(w, base)
    w.sign_in(DANA, PHONE_A)
    first = page(w, base, new)["corrected"]["settles"]
    assert set(first) == {"he", "en", "ar", "ru"} and {k: first[k] for k in SAID} == SAID and all("283.20" in x for x in first.values())
    monkeypatch.setattr(bill_ledger, "settles_in", lambda _difference: dict(LATER))
    assert page(w, base, new)["corrected"]["settles"] == first


@BOTH
def test_a_bill_of_before_keeps_the_hebrew_that_was_sealed(w, base, monkeypatch):
    """2.81 sealed the Hebrew only; the other languages have no words of their day, so they are said as today."""
    new = corrected(w, base)
    w.sql(f"UPDATE {TABLES[base]} SET snapshot_json = json_remove(snapshot_json, '$.notes[0].text_in') WHERE id = ?", new["id"])
    monkeypatch.setattr(bill_ledger, "settles_in", lambda _difference: dict(LATER))
    w.sign_in(DANA, PHONE_A)
    assert page(w, base, new)["corrected"]["settles"] == {**LATER, "he": SAID["he"]}


# ---------------------------------------------------------------- the backup

def _backup(w) -> Path:
    with w.g.db.connection() as conn:
        return backup.backups_dir(w.g.settings) / backup.create(w.g.settings, conn)["name"]


def _restore(w, path: Path, mode: str = "replace") -> None:
    with w.g.db.connection() as conn:
        backup.restore(w.g.settings, conn, path, mode=mode)


def _is_on(w) -> bool:
    return w.api("GET", SETTINGS)["paid_correction_to_pay"]


@pytest.mark.parametrize("then", [True, False], ids=["on", "off"])
def test_a_restore_brings_the_setting_back(w, then):
    to_pay(w, then)
    path = _backup(w)
    to_pay(w, not then)
    _restore(w, path)
    assert _is_on(w) is then


def test_a_merge_keeps_the_setting_that_is_here(w):
    to_pay(w, True)
    path = _backup(w)
    to_pay(w, False)
    _restore(w, path, "merge")
    assert _is_on(w) is False


def test_a_backup_of_before_the_setting_leaves_it_off(w, tmp_path):
    to_pay(w, True)
    path, older = _backup(w), tmp_path / "older.zip"
    with zipfile.ZipFile(path) as src, zipfile.ZipFile(older, "w") as dst:
        for n in src.namelist():
            text = src.read(n)
            if n == "data/settings.json":
                rows = json.loads(text)
                [row] = [r for r in rows if r["key"] == "energy.billing"]
                kept = json.loads(row["value"])
                assert kept.pop("paid_correction_to_pay") is True
                row["value"] = json.dumps(kept)
                text = json.dumps(rows).encode()
            dst.writestr(n, text)
    _restore(w, older)
    assert _is_on(w) is False


@BOTH
def test_an_issued_bill_keeps_its_form_through_a_restore(w, base):
    new = corrected(w, base)
    path = _backup(w)
    to_pay(w, False)
    _restore(w, path)
    to_pay(w, False)
    sealed = w.api("GET", f"{base}/bills/{new['id']}")["snapshot"]
    assert sealed["paid_before"]["to_pay"] is True and sealed["paid_before"]["difference"] == "-283.20"
    assert [n["text_he"] for n in sealed["notes"] if n["code"] == "paid_before"] == [SAID["he"]]
