"""FIX-UTIL3-2571 (third deep review, COMMS-UTILITIES): CU3-09 - a restart between the delivery claim and the send is retried (provably not sent), never lost; an unknown outcome is counted. Fakes only; no device."""
from __future__ import annotations

import pytest
from test_insight215_slice3 import _fake_enabled_at, enable, mail, ts, w  # noqa: F401

from smplwise.services import insights_delivery as dl

# ---------------------------------------------------------------- CU3-09: a restart between the claim and the send


def test_a_restart_before_the_send_is_retried_and_the_report_arrives_once(w, mail, monkeypatch):  # noqa: F811
    enable(w)
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    real = dl.build_model
    calls = {"n": 0}

    def die_once(*a, **kw):
        calls["n"] += 1
        if calls["n"] == 1:
            raise KeyboardInterrupt  # the process is gone after the claim, before anything left
        return real(*a, **kw)

    monkeypatch.setattr(dl, "build_model", die_once)
    now = ts(2026, 10, 1, 6, 0)
    with pytest.raises(KeyboardInterrupt):
        dl.process(w["db"], now)
    assert mail == []
    with w["db"].connection(mode="read") as conn:
        rows = [dict(r) for r in conn.execute("SELECT status, reason FROM insights_report_sends").fetchall()]
    assert ("failed", "claimed") in {(r["status"], r["reason"]) for r in rows}, rows
    dl.process(w["db"], now + 60)  # "after the restart", still inside the claim's grace: the claimed row waits
    assert len(mail) == 1, "the other address goes out"
    dl.process(w["db"], now + 3600)  # the claim is stale: provably not sent, so it is sent now
    dl.process(w["db"], now + 7200)
    assert len(mail) == 2 and len({m[0] for m in mail}) == 2, "each address exactly once"
    with w["db"].connection(mode="read") as conn:
        assert {r["status"] for r in conn.execute("SELECT status FROM insights_report_sends").fetchall()} == {"sent"}


def test_an_unknown_outcome_is_counted_for_a_manual_check(w, mail, monkeypatch):  # noqa: F811
    from smplwise.services import notify_email as ne

    enable(w)
    _fake_enabled_at(w, "2026-09-15T00:00:00Z")
    monkeypatch.setattr(ne, "smtp_send", lambda c, to, r, deadline=None: (_ for _ in ()).throw(RuntimeError("after the bytes left")))
    dl.process(w["db"], ts(2026, 10, 1, 6, 0))
    with w["db"].connection(mode="read") as conn:
        v = dl.view(conn)
    assert v["last"]["unknown"] == 2 and v["last"]["counts"]["failed"] == 2
