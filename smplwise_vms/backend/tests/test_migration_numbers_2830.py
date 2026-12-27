"""RELEASE-2830-TRAIN: the migrations of 2.83 follow the last one of 2.82 (0275) without a gap: the stickers are 0276 to 0279, the payments of the
bills 0280 and 0281, the rings of the stickers 0282. A database of 2.82 gets all of them in one start, and no bill of it changes."""

from __future__ import annotations

import re
import shutil

from fastapi.testclient import TestClient

from smplwise import db as dbmod
from smplwise.main import create_app

REAL_MIGRATIONS = dbmod.MIGRATIONS_DIR
LAST_2820 = 275
ORDER = ["report_stickers", "intake_draft_stickers", "report_sticker_reports", "sticker_danger_answer", "bill_payments", "bill_credit_uses", "sticker_rings"]
FILES = sorted(f for f in REAL_MIGRATIONS.glob("*.sql") if LAST_2820 < int(f.name[:4]) <= LAST_2820 + len(ORDER))
TEXT = {f.name[5:-4]: f.read_text(encoding="utf-8") for f in FILES}
CREATED = {k: set(re.findall(r"^CREATE TABLE (?:IF NOT EXISTS )?(\w+)", v, flags=re.M)) for k, v in TEXT.items()}


def _names(database, kind: str) -> set[str]:
    with database.connection(mode="read") as conn:
        return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = ?", (kind,))}


def test_the_numbers_of_2_83_and_the_guard_of_the_payments():
    assert [f.name for f in FILES] == [f"{LAST_2820 + 1 + i:04d}_{name}.sql" for i, name in enumerate(ORDER)]
    assert {"0280", "0281"} <= set(dbmod.GUARDED_MIGRATIONS)


def test_the_stickers_and_the_payments_do_not_read_each_other():
    stickers, payments = "".join(TEXT[n] for n in ORDER[:4]), "".join(TEXT[n] for n in ORDER[4:6])
    assert "bill_payments" not in stickers and "sticker" not in payments and "ticket_intake" not in payments


def test_a_database_of_2_82_gets_every_table_in_one_start(settings, tmp_path, monkeypatch):
    older = tmp_path / "older"
    older.mkdir()
    for f in REAL_MIGRATIONS.glob("*.sql"):
        if int(f.name[:4]) <= LAST_2820:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == LAST_2820
    before = _names(database, "table")
    assert not {"report_stickers", "bill_payments"} & before
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL_MIGRATIONS)
    assert database.migrate()[: len(ORDER)] == list(range(LAST_2820 + 1, LAST_2820 + 1 + len(ORDER)))
    TestClient(create_app(settings))
    now = _names(database, "table")
    assert before <= now and set().union(*CREATED.values()) - {"ticket_intake_drafts_new"} <= now
    assert {"ix_bill_payments_bill", "ux_bill_payments_request", "ix_bill_payments_credit"} <= _names(database, "index")
    with database.connection(mode="read") as conn:
        assert {"credit_use", "credit_bill_id", "credit_number"} <= {r[1] for r in conn.execute("PRAGMA table_info(bill_payments)")}
        assert conn.execute("SELECT COUNT(*) FROM bill_payments").fetchone()[0] == 0
    assert database.migrate() == [] and database.ensure_migration_objects() == []
