"""FIX-UTIL3-2571 (third deep review, COMMS-UTILITIES): CU3-10 - E02b says the load state is unknown when no load role was read; CU3-14 - an event told late after a mute carries its time. Fakes only; no device."""
from __future__ import annotations

import json
import types

from test_comms_utilities_fix_2570 import T0, _fail_the_test, _gen as _gen_dev, _mute, app, evaluate, rows  # noqa: F401

from smplwise.services.emergency import engine

# ---------------------------------------------------------------- CU3-10: E02b with no load role read

def _gen(mains, *, on_load=None, ats=None):
    def v(x):
        return {"value": x, "available": x is not None}

    return {"id": "g1", "name": "גנרטור", "values": {"mains_available": v(mains), "on_load": v(on_load), "ats_position": v(ats)}, "avail": "online",
            "alerts": [], "ledger_done": None, "ledger_on": None, "age_s": 10.0, "stale_s": 300}


def test_e02b_no_mains_with_an_unread_load_state_says_unknown_not_not_carrying(monkeypatch):
    box = {"gens": [_gen(False)]}
    monkeypatch.setattr(engine, "_generators", lambda ctx: box["gens"])
    ctx = types.SimpleNamespace(conn=None, settings=None)
    r = engine.e02b(ctx)
    assert (r["status"], r["code"]) == ("red", "no_mains_load_unknown") and "אינו נושא" not in r["summary"]
    assert [b["code"] for b in engine.banners(ctx)] == ["no_mains_load_unknown"]
    box["gens"] = [_gen(False, on_load=False)]  # a fresh "not on load": the old wording stays right
    assert engine.e02b(ctx)["code"] == "no_mains"
    box["gens"] = [_gen(False, ats="mains")]
    assert engine.e02b(ctx)["code"] == "no_mains"


# ---------------------------------------------------------------- CU3-14: a late event carries its time



def test_an_event_told_after_a_mute_carries_the_time_it_happened(app):  # noqa: F811
    from smplwise.services import notify_policy

    c, db = app
    g = _gen_dev(db)
    evaluate(db, T0)
    _mute(db, g, "test_failed")
    _fail_the_test(db, T0 + 40)  # 05.10 09:00:40 UTC = 12:00 in Asia/Jerusalem
    evaluate(db, T0 + 3700)  # the mute ended at T0 + 3600
    told = rows(db, "SELECT notification_id FROM generator_alerts WHERE alert_key = 'test_failed'")[0]["notification_id"]
    assert told
    n = rows(db, "SELECT * FROM notifications WHERE id = ?", told)[0]
    assert "05.10 12:00" in n["body"] and "באיחור" in n["body"], n["body"]
    params = json.loads(n["params_json"]) if "params_json" in n.keys() else None
    if params is not None:
        _t, en_body = notify_policy.render(n["source"], params, "en")
        assert "05.10 12:00" in en_body and "delayed by a mute" in en_body, en_body
