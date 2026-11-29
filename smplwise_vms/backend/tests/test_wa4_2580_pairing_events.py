# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-02 and WA4-10).

- WA4-02: "Arx to WisKey connection" trusts the last probe only for the key it signed with and only for PROBE_MAX_AGE_S: after the
  pairing code changes outside the repair route (the bridge-key screen's regenerate, an emergency revoke and re-pair, a restored backup)
  or after the age limit, the verdict is "unknown" (not checked), never "paired / talk ready" for a key WisKey never saw.
- WA4-10: the texts no longer claim that a door event "is not lost while WisKey keeps it", and the module says what a resume without a
  cursor really gets from WisKey (its head, behind a gap) - against WisKey's own `event_resume.resume`.
Synthetic keys only; nothing contacts WisKey, Home Assistant or a station."""
from __future__ import annotations

import time

from test_wiskey_pairing_2382 import _lines, _pair, _probe, _server, world  # noqa: F401 - world is a fixture

from smplwise.db import Database
from smplwise.services import ha_bridge
from smplwise.services import intercom_sync
from smplwise.services import wiskey_event_resume as wer
from smplwise.services import wiskey_pairing as wp

API = "/api/v1/system/wiskey-pairing"


def _accepted(world) -> None:
    _pair(world)
    intercom_sync.STATE.wiskey_version = "2.0.1-rc.10"
    _server()
    body = _probe(world)
    assert body["verdict"] == "paired" and _lines(body)["acceptance"]["reason"] == "accepted"


def test_wa4_02_a_new_pairing_code_outside_the_repair_is_not_paired_any_more(world):
    _accepted(world)
    _pair(world, "another-pairing-code-the-bridge-took-0123")  # the code changed (e.g. restored backup): WisKey never checked this key
    body = world["c"].get(API).json()
    ln = _lines(body)
    assert body["verdict"] == "unknown" and body["paired"] is None and body["talk_ready"] is False
    assert ln["acceptance"]["reason"] == "probe_not_run" and ln["acceptance"]["state"] == "unknown"
    assert body["probe"] is None


def test_wa4_02_the_regenerate_of_the_bridge_key_screen_forgets_the_probe(world):
    _accepted(world)
    with Database(world["settings"].db_path).connection() as conn:
        ha_bridge.ensure_pairing(conn, regenerate=True)  # GET /ha/bridge/pairing?regenerate=true and the emergency re-pair call this
    assert wp.PROBE["last"] is None
    assert world["c"].get(API).json()["verdict"] in ("unknown", "not_paired")


def test_wa4_02_an_old_probe_is_not_a_verdict(world):
    _accepted(world)
    wp.PROBE["mono"] = time.monotonic() - wp.PROBE_MAX_AGE_S - 1
    body = world["c"].get(API).json()
    assert body["verdict"] == "unknown" and _lines(body)["acceptance"]["reason"] == "probe_not_run"
    # the next probe (same key) is a verdict again
    wp.PROBE["mono"] = 0.0
    assert _probe(world)["verdict"] == "paired"


def test_wa4_02_the_probe_is_bound_to_the_fingerprint_not_the_material(world):
    _accepted(world)
    k = {"fingerprint": wp.PROBE["fingerprint"]}
    assert wp.current_probe(k) is wp.PROBE["last"]
    assert wp.current_probe({"fingerprint": "0000-0000"}) is None
    assert len(str(wp.PROBE["fingerprint"])) == 9, "the short HMAC fingerprint, never the key"


def test_wa4_10_the_texts_do_not_promise_a_re_read():
    assert "לא הולך לאיבוד" not in wp.TEXT["events_failed"]
    assert "מאותה נקודה" in wp.TEXT["events_failed"]
    note = wer.__doc__ or ""
    assert "re-reads the source from its beginning" not in note
    assert "HEAD as the reset point" in note


def test_wa4_10_wiskeys_own_resume_answers_a_missing_cursor_with_its_head_once_it_pruned():
    """The other side, as shipped: a missing cursor is position 0; with sequence 1 no longer retained WisKey answers `retention_gap` and
    its head - so Arx's "ask again without a cursor" is a jump behind a gap, which is what the module now says."""
    import pathlib

    path = next(p for p in pathlib.Path(__file__).resolve().parents if (p / "integration").is_dir()) / "integration" / "hikvision_intercom" / "event_resume.py"
    src = path.read_text(encoding="utf-8")
    assert '"retention_gap"' in src and "position = 0 if value is None else decode(manager, value)" in src
    assert '"reset_cursor": cursor(manager, high)' in src  # read only: the WisKey module is not imported into Arx's process
