"""PEOPLE-WRITES-OPEN-2830: the health report says how many writes to people have no clear answer, per channel, and since when; the
start-up line of the direct join names the refusal's code.

Real SQLite (the app's database, a lineage file in a temporary folder); nothing contacts WisKey. Every id and code is invented."""
from __future__ import annotations

import asyncio
import json
import logging
import re
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from smplwise.i18n import CATALOGUE, localize
from smplwise.services import health_report, module_health, people_writes_open
from smplwise.services import wiskey_direct_join as wdj
from smplwise.services import wiskey_native_write as nw
from smplwise.services import wiskey_write_lineage as wl

NOW = 1_798_200_000.0
HEB = "\u0590-\u05ff"


def _regular(client: Any, op_id: str, target: str, state: str, age_s: float) -> None:
    with client.app.state.db.connection() as conn:
        conn.execute("INSERT INTO intercom_write_ops(id, target, op, lane, boot_id, state, started_ts, created_at) VALUES (?, ?, 'person', 'config', 'b', ?, ?, 'x')",
                     (op_id, target, state, NOW - age_s))


def _view(client: Any) -> dict[str, Any]:
    with client.app.state.db.connection(mode="read") as conn:
        return people_writes_open.view(conn, NOW)


def _check(client: Any) -> dict[str, Any] | None:
    with client.app.state.db.connection(mode="read") as conn:
        return health_report.people_writes_check(conn, NOW)


@pytest.fixture()
def no_join(monkeypatch):
    monkeypatch.setattr(wdj, "installed", lambda: None)


@pytest.fixture()
def lineage(tmp_path: Path, monkeypatch):
    """A real lineage whose clock stands an hour before NOW, installed as the join's own."""
    folder = tmp_path / "lineage"
    folder.mkdir()
    main = folder / "smplwise.db"
    c = sqlite3.connect(main)
    c.execute("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT)")
    c.commit()
    c.close()
    lin = wl.open_lineage(folder, wl.SettingsAnchor(main), holder="h", clock=lambda: datetime.fromtimestamp(NOW - 3600, timezone.utc))
    monkeypatch.setattr(wdj, "installed", lambda: SimpleNamespace(lineage=lin))
    yield lin
    lin.close()


def _signed_unknown(lin: Any, op_id: str, person: str) -> None:
    lin.acquire_writer("repo|svc")
    lin.admit(scope="repo|svc", operation_id=op_id, request_id=f"req-{op_id}", kind="peer_write", command="users/update", target_ref=person,
              create_origin_ref=None, revision_sent=1, sealed_field="original", sealed_value={"x": 1})
    lin.begin_send(op_id)
    lin.mark_unknown(op_id, "timeout")


def test_nothing_open_says_nothing(client, no_join):
    client.get("/api/v1/me")
    for n, state in enumerate(("ok", "refused", "not_sent", "reconciled", "intent")):
        _regular(client, f"op-{n}", f"person:u-{n}", state, 3600)
    assert _view(client) == {"regular": 0, "direct": 0, "since_ts": None}
    assert _check(client) is None


def test_open_writes_are_counted_from_the_oldest_and_one_on_its_way_is_not_open(client, no_join):
    client.get("/api/v1/me")
    _regular(client, "op-1", "person:u-1", "unknown", 7200)
    _regular(client, "op-2", "create:grant:g-1", "dispatched", 600)
    _regular(client, "op-3", "person:u-3", "dispatched", 5)
    assert _view(client) == {"regular": 2, "direct": 0, "since_ts": NOW - 7200}


def test_a_direct_write_that_is_in_both_records_is_one_write(client, lineage):
    client.get("/api/v1/me")
    _signed_unknown(lineage, "11111111-1111-4111-8111-111111111111", "u-1")
    _regular(client, "op-1", "person:u-1", "unknown", 3601)
    _regular(client, "op-2", "person:u-2", "unknown", 3601)  # another person at the same second
    _regular(client, "op-3", "person:u-1", "unknown", 9000)  # the same person, another time
    assert _view(client) == {"regular": 2, "direct": 1, "since_ts": NOW - 9000}


def test_a_closed_direct_write_is_not_open(client, lineage):
    client.get("/api/v1/me")
    op = "11111111-1111-4111-8111-111111111111"
    _signed_unknown(lineage, op, "u-1")
    assert _view(client)["direct"] == 1
    lineage.close_unknown(op, actor_ref="arx-user:1", code="checked")
    assert _view(client)["direct"] == 0


def test_a_record_that_was_not_read_is_said_and_never_a_zero(client, monkeypatch):
    client.get("/api/v1/me")

    def broken() -> list[Any]:
        raise sqlite3.ProgrammingError("closed")

    monkeypatch.setattr(wdj, "installed", lambda: SimpleNamespace(lineage=SimpleNamespace(open_intents=broken)))
    assert _view(client)["direct"] is None
    check = _check(client)
    assert check is not None and check["status"] == "warn" and "לא נקרא" in str(check["detail"])


def test_the_line_is_a_warning_in_two_languages_without_a_person(client, no_join):
    client.get("/api/v1/me")
    _regular(client, "op-secret", "person:u-secret", "unknown", 7200)
    check = _check(client)
    assert check is not None and (check["id"], check["status"]) == ("people_writes", "warn")
    he, en = str(check["detail"]), localize(check["detail"], "en")
    assert "שמירה אחת" in he and "One save" in en and not re.search(f"[{HEB}]", en), en
    assert re.search(r"\d\d\.\d\d \d\d:\d\d", he)
    assert "secret" not in json.dumps(check, default=str)
    assert check["meta"] == {"since": "2026-12-25T10:00:00Z", "regular": 1, "direct": 0}


def test_the_report_carries_the_line_and_the_top_bar_does_not(client, no_join, monkeypatch):
    client.get("/api/v1/me")
    _regular(client, "op-1", "person:u-1", "unknown", 7200)
    monkeypatch.setattr(people_writes_open.time, "time", lambda: NOW)
    check = next(c for c in client.get("/api/v1/health/report").json()["checks"] if c["id"] == "people_writes")
    assert (check["status"], check["level"]) == ("warn", "warning")
    assert "people_writes" not in json.dumps(client.get("/api/v1/health/summary").json())
    assert module_health.module_of("people_writes") == "access"
    assert "people_writes" in health_report.LOCAL_ONLY_CHECKS, "the fleet report does not show the line, so it may not count it"


def test_counting_changes_nothing(client, lineage):
    client.get("/api/v1/me")
    op = "11111111-1111-4111-8111-111111111111"
    _signed_unknown(lineage, op, "u-1")
    _regular(client, "op-1", "person:u-9", "dispatched", 7200)
    before = lineage.get(op)
    _check(client)
    assert lineage.get(op) == before
    with client.app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT state FROM intercom_write_ops WHERE id = 'op-1'").fetchone()[0] == "dispatched"


def test_every_text_has_both_languages_with_the_same_slots():
    keys = [k for k in CATALOGUE if k.startswith("health.people_writes.")]
    assert len(keys) == 7, keys
    for k in keys:
        he, en = CATALOGUE[k]["he"], CATALOGUE[k]["en"]
        assert sorted(re.findall(r"{(\w+)}", he)) == sorted(re.findall(r"{(\w+)}", en)), k


@pytest.mark.parametrize(("code", "said"), [("source_unavailable:not_ready", "source_unavailable:not_ready"), ("lineage_stale", "lineage_stale"),
                                            ("Dana Levi 192.0.2.7", "no code"), ("", "no code"), (None, "no code")])
def test_the_start_up_line_names_the_code_and_nothing_else(monkeypatch, caplog, code, said):
    class Refusing:
        def __init__(self, *_a: Any, **_k: Any) -> None:
            pass

        async def observe_source(self) -> Any:
            raise nw.NativeWriteError(code)

    monkeypatch.setattr(nw, "NativePeopleWriter", Refusing)
    fake = SimpleNamespace(lineage=object(), selected=lambda *_a: True, command_port=object(), _recover_lock=threading.Lock(), _recovered=set(),
                           session=SimpleNamespace(run_sync=lambda coro, _t: asyncio.run(coro)))
    with caplog.at_level(logging.INFO):
        assert wdj.DirectJoin.recover_now(fake) is None
    line = next(r.getMessage() for r in caplog.records if "startup recovery deferred" in r.getMessage())
    assert line == f"wiskey people write: startup recovery deferred (NativeWriteError, {said})"
