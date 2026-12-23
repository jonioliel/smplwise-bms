"""METER-TOTALS-2790: a file that is not a database is not left open by the attempt to open it (Windows cannot rename an open file)."""
import sqlite3

import pytest

from smplwise import db as dbm


def test_a_connection_that_failed_to_open_is_closed_at_once(tmp_path, monkeypatch):
    path = tmp_path / "x.db"
    path.write_bytes(b"this is not a database" * 400)
    made = []

    def connect(*a, _real=sqlite3.connect, **k):
        made.append(_real(*a, **k))
        return made[-1]

    monkeypatch.setattr(dbm.sqlite3, "connect", connect)
    with pytest.raises(sqlite3.DatabaseError) as raised:  # `raised` keeps the traceback, and with it every local of the attempt
        dbm.Database(path).migrate()
    assert raised.value and len(made) == 1
    with pytest.raises(sqlite3.ProgrammingError, match="closed"):
        made[0].execute("SELECT 1")
    path.rename(tmp_path / "aside.db")
