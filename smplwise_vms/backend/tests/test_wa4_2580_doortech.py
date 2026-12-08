# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-11): a public door code write that WisKey answers with success but whose
read-back contradicts it (not acknowledged, or the slot's presence is not what the action asked for) is `unverified` with the reason
`readback_mismatch` and the audit outcome `unknown` - never "acknowledged" / `ok`; nothing is sent again. Fake WisKey only; the code
values never appear in an answer or an audit row."""
from __future__ import annotations

import json
from typing import Any

from conftest import as_user
from fake_wiskey import ok
from intercom_station_scope import station_scope  # noqa: F401 - a fixture
from test_wiskey_door_tech import API, CUR_CODE, NEW_CODE, code_body, post, rows, sent, wx  # noqa: F401 - wx is a fixture

from smplwise.services import wiskey_door_tech as dt


def _answer_with(fake: Any, **over: Any) -> None:
    orig = fake._answer

    def answer(command: str, msg: dict[str, Any], auth: dict[str, Any]) -> list[Any]:
        out = orig(command, msg, auth)
        if command == "stations/technical_codes_write" and out and out[0].get("success") is True:
            result = dict(out[0]["result"])
            if "configured" in over:  # WisKey's read-back says the slot is (not) configured
                result["status"] = {**result["status"], "states": {k: over["configured"] for k in result["status"]["states"]}}
            if "acknowledged" in over:
                result["acknowledged"] = over["acknowledged"]
            return [ok(msg, result)]
        return out

    fake._answer = answer  # type: ignore[method-assign]


def test_wa4_11_a_set_whose_read_back_says_not_configured_is_unverified(wx):
    fake, c, s, *_ = wx
    _answer_with(fake, configured=False)
    r = post(c, "entry-c/codes/2", **code_body(door=2))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "unverified" and body["partial"] == "readback_mismatch", body
    assert len(sent(fake, "stations/technical_codes_write")) == 1, "sent once, never again"
    outcome = rows(s, "intercom.door_code_write")[-1]
    assert outcome["details"]["phase"] == "outcome" and outcome["details"]["outcome"] == "unknown" and outcome["reason"] == "readback_mismatch"
    hist = c.get(f"{API}/entry-c/door-tech", headers=as_user("root")).json()["history"]
    assert hist[0]["kind"] == "code_write" and hist[0]["status"] == "unknown"
    for text in (r.text, json.dumps(outcome, default=str)):
        assert NEW_CODE not in text and CUR_CODE not in text


def test_wa4_11_an_unacknowledged_success_is_unverified(wx):
    fake, c, _s, *_ = wx
    _answer_with(fake, acknowledged=False)
    body = post(c, "entry-c/codes/2", **code_body(door=2)).json()
    assert body["status"] == "unverified" and body["partial"] == "readback_mismatch"


def test_wa4_11_a_write_that_proves_itself_is_still_acknowledged(wx):
    fake, c, _s, *_ = wx
    body = post(c, "entry-c/codes/2", **code_body(door=2)).json()
    assert body["status"] == "acknowledged" and body["partial"] is None


def test_wa4_11_the_rule():
    assert dt.code_write_mismatch("set", {"acknowledged": True, "configured": True}) is None
    assert dt.code_write_mismatch("clear", {"acknowledged": True, "configured": False}) is None
    assert dt.code_write_mismatch("set", {"acknowledged": True, "configured": None}) == "readback_mismatch"
    assert dt.code_write_mismatch("clear", {"acknowledged": True, "configured": True}) == "readback_mismatch"
    assert dt.code_write_mismatch("set", {"acknowledged": False, "configured": True}) == "readback_mismatch"
