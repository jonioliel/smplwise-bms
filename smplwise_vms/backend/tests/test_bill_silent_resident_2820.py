"""BILL-SUBTRACTED-SILENT-2820: what a resident receives of a bill that may be too high because a meter it subtracts did not report: the answers of the application and
the file, with both choices. The world of test_resident_bills_2790. The storeroom's meter uses half a kWh an hour and reports until November 20th."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from energy_billing_world import utc
from resident_bills_world import DANA, NOV, PHONE_A, build, close
from tenants_gate_world import crid
from test_meter_catch_up_setting_2820 import printed

ROOM = "מחסן"
SAID = {"he": ("גבוה מדי", "לא דיווח", "לא מדווח", "הדיווח האחרון", "20.11.2026"), "en": ("too high", "report", "20.11.2026")}


@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    world.readings.add_meter("m3", ROOM)
    world.readings.linear("m3", utc(2026, 6, 30, 21), utc(2026, 11, 20, 9), 1_000_000, 500, dt.timedelta(hours=6))
    account = world.accounts[DANA]["id"]
    world.sql("UPDATE energy_accounts SET formula_json = ? WHERE id = ?", json.dumps({"op": "-", "args": [{"m": "m1"}, {"m": "m3"}]}), account)
    world.sql("INSERT OR IGNORE INTO energy_account_meters(account_id, meter_id) VALUES (?, ?)", account, "m3")
    yield world
    close()


@pytest.mark.parametrize("tell", [None, True], ids=["as it comes", "on the bill"])
def test_what_a_resident_receives(w, tell):
    if tell:
        w.api("PUT", "/energy/billing-settings", {"silent": {"tell": True}})
    bill = w.bill(DANA, NOV, issue=False)
    said = w.api("GET", f"/energy/bills/{bill['id']}/before-issue")
    assert (bill["waits_for"], said["reason_required"]) == ("meter_silent", True)
    bill = w.api("POST", f"/energy/bills/{bill['id']}/issue", {"row_version": bill["row_version"], "client_request_id": crid(), "seen": said["revision"], "reason": "החדר ריק"})
    [note] = [n for n in bill["notes"] if n["code"] == "meter_not_reporting"]
    assert "גבוה מדי" in note["text_he"] and note.get("staff_only") == (None if tell else True), "the office reads it in any case"
    w.sign_in(DANA, PHONE_A)
    answers = "".join(json.dumps(w.get(DANA, p), ensure_ascii=False) for p in ("", f"/electricity/{bill['id']}", "/usage"))
    for word in (*SAID["he"], ROOM, "2026-11-20", "החדר ריק", "last_report", "staff_only", "meter_silent"):
        assert word not in answers, word
    for path, lang in (("file", "he"), ("file/en", "en")):
        w.get(DANA, f"/electricity/{bill['id']}/{path}")
        drawn = w.drawn[-1]
        paper = printed(drawn, lang)
        assert ROOM in paper and drawn["totals"] == bill["snapshot"]["totals"]
        if tell:
            assert SAID[lang][0] in paper and "20.11.2026" in paper
        else:
            for word in SAID[lang]:
                assert word not in paper, word
            assert "last_report_at" not in next(m for m in drawn["meters"] if m["meter_id"] == "m3") and not [n for n in drawn["notes"] if n.get("staff_only")]
