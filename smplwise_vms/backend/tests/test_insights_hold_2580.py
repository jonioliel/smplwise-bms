"""CU2-20 (docs/review/DEEP-REVIEW-2570-COMMS-UTILITIES.md; SCHED-NESTED-2580): the monthly report's WhatsApp delivery counted `channel_down`
and `rate_limited` as attempts, so about 30 minutes of channel downtime (or the shared account's pacing during an alert storm) failed the month
for good. Now nothing-was-tried states are HELD: no attempt is counted, the back-off is bounded (5 to 60 minutes), and a row held for
HOLD_MAX_S after it was planned is settled `failed` with the hold's reason (honest: nothing left). Real attempts still count (MAX_ATTEMPTS).
Fakes only: the account service and the pacing gate are stand-ins; no message is sent anywhere."""
from __future__ import annotations

import datetime as dt
import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from insight215_fixtures import API, NOW, switch

from smplwise.db import Database
from smplwise.services import insights_common as ic
from smplwise.services import insights_delivery as dl
from smplwise.services.timeutil import parse_utc

UTC = dt.timezone.utc


def ts(y, mo, d, h=0, mi=0) -> float:
    return dt.datetime(y, mo, d, h, mi, tzinfo=UTC).timestamp()


T0 = ts(2026, 10, 1, 6, 0)  # 09:00 local: after the send time, inside the send hours


@pytest.fixture()
def w(settings, monkeypatch):
    from smplwise.main import create_app
    from smplwise.routers import insights as ir
    from smplwise.services import notify_whatsapp as nw

    monkeypatch.setattr(ir, "now_ts", lambda: NOW)
    dl.reset()
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    db = Database(settings.db_path)
    switch(db, ic.SW_REPORT)
    with db.connection(mode="read") as conn:
        uid = conn.execute("SELECT id FROM users LIMIT 1").fetchone()["id"]
    monkeypatch.setattr(nw, "raw_number", lambda conn, u: SimpleNamespace(digits="972500000000"))
    monkeypatch.setattr(nw, "resolve_number", lambda conn, u: SimpleNamespace(digits="972500000000", consent="granted"))
    r = c.put(f"{API}/reports/building/delivery", json={"config": {"whatsapp": True, "users": [uid], "at": "04:00"}, "enabled": True})
    assert r.status_code == 200, r.text
    with db.connection() as conn:
        cfg = dl.load(conn)
        cfg["enabled_at"] = "2026-09-15T00:00:00Z"
        ic.set_setting(conn, dl.CONFIG_KEY, json.dumps(cfg))
    return {"c": c, "db": db}


class _Svc:
    def __init__(self, sendable: bool) -> None:
        self.sendable = sendable

    def resolve(self, key):
        return SimpleNamespace(key="acc-1", value="configured")

    def status(self, key):
        return SimpleNamespace(sendable=self.sendable)

    def pacing(self, key):
        return None


class _Closed:
    def __init__(self, ledger) -> None:
        pass

    def check(self, **kw):
        return SimpleNamespace(allowed=False)

    def reserve(self, **kw):  # RELEASE-2580-TRAIN: CAL-BILL-2580 (CU4-16) senders reserve (check + ledger row) - refused: no reservation
        return SimpleNamespace(allowed=False), None


def _row(w) -> dict:
    with w["db"].connection(mode="read") as conn:
        return dict(conn.execute("SELECT status, reason, attempts, not_before, finished_at FROM insights_report_sends").fetchone())


def _channel_down(monkeypatch) -> None:
    monkeypatch.setattr(dl.mr, "accounts_service", lambda db, **kw: _Svc(False))


def test_channel_downtime_is_a_hold_that_never_burns_the_attempts(w, monkeypatch):
    _channel_down(monkeypatch)
    out = dl.process(w["db"], T0)
    assert out["planned"] == 1 and out["held"] == 1 and out["retry"] == 0, out
    row = _row(w)
    assert (row["status"], row["reason"], row["attempts"]) == ("held", "channel_down", 0)
    for i in range(1, 13):  # an hour of downtime, a pass every 5 minutes (about twice what burned all four attempts before)
        dl.process(w["db"], T0 + i * 300)
    row = _row(w)
    assert (row["status"], row["reason"], row["attempts"]) == ("held", "channel_down", 0), "nothing was tried, so no attempt was counted"
    assert row["finished_at"] is None


def test_the_hold_backs_off_within_bounds(w, monkeypatch):
    _channel_down(monkeypatch)
    dl.process(w["db"], T0)
    wait = parse_utc(_row(w)["not_before"]).timestamp() - T0
    assert dl.HOLD_STEP_MIN_S <= wait <= dl.HOLD_STEP_MIN_S + 1
    later = T0 + 6 * 3600  # 15:00 local, still inside the send hours
    dl.process(w["db"], later)
    wait = parse_utc(_row(w)["not_before"]).timestamp() - later
    assert wait <= dl.HOLD_STEP_MAX_S + 1 and wait >= dl.HOLD_STEP_MIN_S, wait


def test_the_month_goes_out_once_the_channel_is_back_with_one_attempt(w, monkeypatch):
    _channel_down(monkeypatch)
    for i in range(0, 13):
        dl.process(w["db"], T0 + i * 300)
    sent: list[str] = []
    monkeypatch.setattr(dl, "_send_whatsapp", lambda db, row, digits, text, now: (sent.append(text) or ("sent", None)))
    dl.process(w["db"], T0 + 3 * 3600)
    row = _row(w)
    assert len(sent) == 1 and (row["status"], row["attempts"]) == ("sent", 1)


def test_a_hold_is_bounded_and_ends_honestly_failed_with_its_reason(w, monkeypatch):
    _channel_down(monkeypatch)
    dl.process(w["db"], T0)
    out = dl.process(w["db"], T0 + dl.HOLD_MAX_S + 60)  # three days later, inside the send hours
    row = _row(w)
    assert out["failed"] == 1, out
    assert (row["status"], row["reason"], row["attempts"]) == ("failed", "channel_down", 0), "the report did not leave: failed, not unknown, not retried for ever"
    assert row["finished_at"] is not None
    assert dl.process(w["db"], T0 + dl.HOLD_MAX_S + 3600)["failed"] == 0, "settled: not taken again"


def test_account_pacing_is_a_hold_too(w, monkeypatch):
    monkeypatch.setattr(dl.mr, "accounts_service", lambda db, **kw: _Svc(True))
    monkeypatch.setattr(dl.ma, "PacingGate", _Closed)
    for i in range(0, 13):
        dl.process(w["db"], T0 + i * 300)
    row = _row(w)
    assert (row["status"], row["reason"], row["attempts"]) == ("held", "rate_limited", 0)
