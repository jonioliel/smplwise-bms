"""AKUVOX-OPEN-2620 (docs/changes/AKUVOX-OPEN-2620.md): the remaining open questions of the Akuvox read-only work.

- item 1: a station whose capabilities were not read yet never gets a relay pulse - the onboarding wizard's relay test of a NEW device
  (`kind=add`, no station id yet) once this WisKey offered the capabilities read, the acceptance page (no pulse offered, refused, audited
  with its own reason); a site whose WisKey never offered the read is unchanged;
- item 2: a preview made before a restart and applied after it is judged at the apply against the stations known NOW (the durable set
  loaded at the start), never from the preview's own check - the fleet configuration and the station replacement;
- item 3: the emergency engine at a station not read yet - the CURRENT behaviour pinned (an OPEN, a lock-secure and their release reach
  the engine; a known read-only station is refused). An owner question in the change note; not changed here.

Fakes only; synthetic station ids; nothing reaches a real WisKey or station. Run with SW_WIRE_STRICT=1. (Item 4 and the bulk restart:
tests/test_akuvox_open_bulk_2620.py; the profiles apply: tests/test_akuvox_open_profiles_2620.py; Arx's door automations and the
devices tile: tests/test_akuvox_open_doors_2620.py.)
"""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user
from test_akuvox_readonly_round2_2610 import _akuvox, _audit, _post, clean  # noqa: F401 - clean is a fixture
from test_wiskey_installer_clock import API, frames, wx  # noqa: F401 - wx is a fixture
from test_wiskey_installer_lifecycle import CREDS, flows  # noqa: F401 - flows is a fixture
from test_wiskey_installer_platform import px  # noqa: F401 - a fixture
from test_wiskey_live_validation_2390 import _pulse, env as lv_env  # noqa: F401 - lv_env is a fixture

from smplwise.db import Database
from smplwise.routers import wiskey_installer_platform as platform_router
from smplwise.services import akuvox_readonly as ro
from smplwise.services import door_windows_engine as dwe
from smplwise.services import wiskey_installer_lifecycle as wl
from smplwise.services import wiskey_station_caps as sc

VAPI = "/api/v1"


def _offered(settings: Any) -> None:
    """This WisKey answered the capabilities read once (one Hikvision station named): `offered` is set, durably."""
    Database(settings.db_path).migrate()
    ro.remember(settings, {"entry-a": "hikvision"})
    ro.flush()
    assert ro.offered(settings)


def _restart(settings: Any, monkeypatch: pytest.MonkeyPatch, learned: dict[str, str]) -> None:
    """Arx learned `learned` (station -> provider) from a capabilities read, then restarts: memory is empty (the capabilities cache, the
    durable set's mirror, the fleet review map), the start-up loads the durable set (main.py), and the first read after the start fails."""
    Database(settings.db_path).migrate()
    ro.remember(settings, learned)
    ro.flush()
    sc._reset_for_tests()
    ro._reset_for_tests()
    platform_router.reset()
    with Database(settings.db_path).connection(mode="read") as conn:
        ro.load_known(conn)  # what main.py does at the start
    failed = sc.Snapshot(sc.UNAVAILABLE, "timeout", {}, ok=False)
    monkeypatch.setattr(sc, "snapshot", lambda settings, who="": failed)
    monkeypatch.setattr(sc, "cached_providers", lambda: {})
    monkeypatch.setattr(sc, "due", lambda settings: False, raising=False)


# ---------------------------------------------------------------- item 1: the add wizard never pulses a new device's relay


def _to_locks(c: Any) -> str:
    r = _post(c, "/onboarding", kind="add")
    assert r.status_code == 200, r.text
    fid = r.json()["data"]["flow_id"]
    assert _post(c, f"/onboarding/{fid}/steps/user", input=CREDS).status_code == 200
    assert _post(c, f"/onboarding/{fid}/steps/confirm_device", input={}).status_code == 200
    return fid


def test_item1_the_add_wizard_refuses_the_relay_test_of_a_new_device_once_the_read_was_offered(wx, flows, clean):  # noqa: F811
    _fake, c, s = wx
    _offered(s)
    fid = _to_locks(c)
    r = _post(c, f"/onboarding/{fid}/steps/locks", input={"mode": "map_active_relay"})
    assert r.status_code == 409 and r.json()["code"] == ro.NEW_DEVICE_CODE, r.text
    assert r.json()["details"]["outcome"] == "not_sent" and r.json()["details"]["reason"] == "new_device_not_read"
    r = _post(c, f"/onboarding/{fid}/steps/mapping", input={"api_id": 1, "test_unlock": True}, typed_confirmation=wl.PULSE_PHRASE)
    assert r.status_code == 409, r.text
    assert flows.pulses == 0, "the relay of a device whose maker Arx cannot tell was never pulsed"
    refused = [a for a in _audit(s, "intercom.installer.onboarding_step") if a["decision"] == "denied"]
    assert refused and refused[0]["reason"] == ro.NEW_DEVICE_CODE, refused
    done = _post(c, f"/onboarding/{fid}/steps/locks", input={"mode": "camera_only", "lock_name": ""})
    assert done.status_code == 200 and done.json()["data"]["type"] == "create_entry", "camera only still adds the station"


def test_item1_the_mapping_step_itself_is_refused_for_a_new_device(wx, flows, clean, monkeypatch):  # noqa: F811
    """A flow that reached `mapping` (the read was offered only after the `locks` step): the pulse step itself is refused, nothing sent."""
    _fake, c, s = wx
    fid = _to_locks(c)
    r = _post(c, f"/onboarding/{fid}/steps/locks", input={"mode": "map_active_relay"})
    assert r.status_code == 200 and r.json()["data"]["step_id"] == "mapping", r.text
    _offered(s)
    r = _post(c, f"/onboarding/{fid}/steps/mapping", input={"api_id": 1, "test_unlock": True}, typed_confirmation=wl.PULSE_PHRASE)
    assert r.status_code == 409 and r.json()["code"] == ro.NEW_DEVICE_CODE, r.text
    assert flows.pulses == 0


def test_item1_a_wiskey_that_never_offered_the_read_keeps_the_add_wizards_relay_test(wx, flows, clean):  # noqa: F811
    _fake, c, s = wx
    Database(s.db_path).migrate()
    assert not ro.offered(s)
    fid = _to_locks(c)
    assert _post(c, f"/onboarding/{fid}/steps/locks", input={"mode": "map_active_relay"}).json()["data"]["step_id"] == "mapping"
    r = _post(c, f"/onboarding/{fid}/steps/mapping", input={"api_id": 1, "test_unlock": True}, typed_confirmation=wl.PULSE_PHRASE)
    assert r.status_code == 200 and flows.pulses == 1, r.text


def test_item1_new_device_refusal_is_none_without_the_offer_and_a_409_with_it(settings, clean):
    Database(settings.db_path).migrate()
    assert ro.new_device_refusal(settings) is None and ro.new_device_refusal(None) is None
    _offered(settings)
    refusal = ro.new_device_refusal(settings)
    assert refusal is not None and (refusal.status, refusal.code) == (409, ro.NEW_DEVICE_CODE)


def test_item1_the_new_device_refusal_has_its_english_text():
    import json
    from pathlib import Path

    en = json.loads((Path(ro.__file__).resolve().parents[1] / "error_text_en.json").read_text(encoding="utf-8"))
    assert en.get(ro.NEW_DEVICE_TEXT), "the refusal has its English text"


# ---------------------------------------------------------------- item 1: the acceptance page at a station not read yet


def test_item1_the_acceptance_page_offers_no_pulse_at_a_station_not_read_and_says_why(lv_env, monkeypatch, clean):  # noqa: F811
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: frozenset({"st-a"}))
    body = lv_env.c.get(f"{VAPI}/wiskey-validation").json()
    st = {s["id"]: s for s in body["stations"]}
    assert st["st-a"]["capabilities_not_read"] is True and st["st-a"]["can_pulse"] is False and st["st-a"]["read_only"] is False
    assert all(s["capabilities_not_read"] is False for sid, s in st.items() if sid != "st-a")


def test_item1_the_acceptance_pulse_at_a_station_not_read_is_refused_unsent_and_audited_as_not_read(lv_env, monkeypatch, clean):  # noqa: F811
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: frozenset({"st-a"}))
    monkeypatch.setattr(ro, "read_only_ids", lambda settings=None, **kw: frozenset())
    r = _pulse(lv_env)
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, r.text
    assert r.json()["details"]["outcome"] == "not_sent" and r.json()["details"]["stations"] == ["st-a"]
    assert lv_env.port.pulses == [], "no pulse was sent"
    assert lv_env.audit("wiskey.validation.pulse")[-1]["reason"] == "capabilities_not_read"


def test_item1_the_acceptance_pulse_at_a_read_only_station_keeps_its_reason(lv_env, monkeypatch, clean):  # noqa: F811
    _akuvox(monkeypatch, **{"st-a": "akuvox"})
    r = _pulse(lv_env)
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert lv_env.audit("wiskey.validation.pulse")[-1]["reason"] == "station_read_only" and lv_env.port.pulses == []


def test_item1_without_an_offered_read_the_acceptance_page_is_unchanged(lv_env, clean):  # noqa: F811
    body = lv_env.c.get(f"{VAPI}/wiskey-validation").json()
    assert body["stations"] and not any(s["capabilities_not_read"] for s in body["stations"])
    assert {s["id"]: s["can_pulse"] for s in body["stations"]}["st-a"] is True


# ---------------------------------------------------------------- item 2: a preview before a restart, applied after it


def test_item2_a_fleet_review_previewed_before_a_restart_is_refused_after_it_when_a_station_is_read_only_now(px, monkeypatch, clean):  # noqa: F811
    fake, c, s = px
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    prev = c.post(f"{API}/platform/config/preview", json={"station_ids": ["entry-a", "entry-c"], "door": 1, "changes": {"openDuration": 7}},
                  headers=as_user("root"))
    assert prev.status_code == 200, prev.text
    review_id = prev.json()["data"]["review_id"]
    _restart(s, monkeypatch, {"entry-c": "akuvox"})  # entry-c was learned Akuvox (durably) before the restart
    r = _post(c, "/platform/config/apply", review_id=review_id, typed_confirmation="החלה על העמדות")
    assert r.status_code == 409 and r.json()["code"] == "installer_review_unknown", r.text
    assert "platform/config_apply" not in [e[0] for e in fake.effects], "nothing was sent"


def test_item2_a_replacement_prepared_before_a_restart_is_refused_at_the_apply_when_the_target_is_read_only_now(wx, monkeypatch, clean):  # noqa: F811
    fake, c, s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    r = _post(c, "/lifecycle/prepare", source_id="entry-a", target_id="entry-c")
    assert r.status_code == 200, r.text
    job = r.json()["data"]["job"]
    _restart(s, monkeypatch, {"entry-c": "akuvox"})
    r = _post(c, f"/lifecycle/jobs/{job['id']}/apply", fingerprint=job["fingerprint"], typed_confirmation=job["source_name"])
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert "platform/lifecycle_apply" not in [e[0] for e in fake.effects], "the people move was NOT sent"


def test_item2_after_a_restart_the_durable_set_is_what_the_guards_see(settings, monkeypatch, clean):
    _restart(settings, monkeypatch, {"st-k": "akuvox", "st-h": "hikvision"})
    assert ro.read_only_ids(settings) == frozenset({"st-k"})
    assert ro.read_only_refusal(settings, "st-k") is not None
    assert ro.provisioning_verdict(settings, ["st-k"]) == (ro.DENY, ["st-k"])


# ---------------------------------------------------------------- item 3: the emergency engine at a station not read yet (PINNED, owner question)


class _Engine:
    simulated = False
    open_supported = True
    lock_supported = True

    def __init__(self) -> None:
        self.calls: list[tuple[str, str, str]] = []

    def apply(self, kind: str, station_id: str, relay: int, request_id: str, reason: str) -> dwe.DoorOutcome:
        self.calls.append(("apply", kind, station_id))
        return dwe.DoorOutcome("acknowledged", "fake")

    def release(self, kind: str, station_id: str, relay: int, request_id: str) -> dwe.DoorOutcome:
        self.calls.append(("release", kind, station_id))
        return dwe.DoorOutcome("acknowledged", "fake")


def _not_read_site(monkeypatch: pytest.MonkeyPatch, settings: Any) -> None:
    """Round 3's real set-up: WisKey offered the read and named one Hikvision station; `st-new` is in the copy and the next read fails."""
    from test_akuvox_readonly_2610 import _marks
    from test_akuvox_readonly_round3_2610 import _offering_site

    fake, sid = _offering_site(monkeypatch, settings)
    fake.copy = _marks({sid: ("m", "f1"), "st-new": ("akuvox-r29", "1.0")})
    fake.refuse = "timeout"
    assert ro.unread_ids(settings) == frozenset({"st-new"}) and ro.read_only_ids(settings) == frozenset()


def test_item3_pinned_an_emergency_open_at_a_station_not_read_yet_reaches_the_engine(monkeypatch, settings, clean):
    """CURRENT behaviour, pinned on purpose (owner question 1 of the change note): the emergency guard refuses only a station Arx KNOWS to
    be read only. A station whose capabilities were not read yet is not refused: an emergency OPEN (and a lock-secure) of a confirmed
    incident reaches the engine, and so does its release. Changing this is the owner's decision - this test must change with it."""
    _not_read_site(monkeypatch, settings)
    inner = _Engine()
    guard = dwe.ReadOnlyEmergency(inner, settings)
    assert guard.apply("open", "st-new", 1, "r1", "fire").state == "acknowledged"
    assert guard.apply("lock_secure", "st-new", 1, "r2", "intruder").state == "acknowledged"
    assert guard.release("open", "st-new", 1, "r3").state == "acknowledged"
    assert guard.release("lock_secure", "st-new", 1, "r4").state == "acknowledged"
    assert inner.calls == [("apply", "open", "st-new"), ("apply", "lock_secure", "st-new"), ("release", "open", "st-new"),
                           ("release", "lock_secure", "st-new")]


def test_item3_pinned_the_emergency_factory_hands_out_the_same_guard(monkeypatch, settings, clean):
    _not_read_site(monkeypatch, settings)
    inner = _Engine()
    monkeypatch.setattr(dwe, "EMERGENCY_ENGINE_FACTORY", lambda s: inner)
    eng = dwe.emergency_engine(settings)
    assert isinstance(eng, dwe.ReadOnlyEmergency) and eng.open_supported is True
    assert eng.apply("open", "st-new", 1, "r1", "fire").state == "acknowledged" and inner.calls == [("apply", "open", "st-new")]


def test_item3_a_station_known_read_only_stays_refused_by_the_emergency_guard(monkeypatch, settings, clean):
    _akuvox(monkeypatch, **{"st-k": "akuvox"})
    inner = _Engine()
    guard = dwe.ReadOnlyEmergency(inner, settings)
    assert guard.apply("open", "st-k", 1, "r1", "fire") == dwe.DoorOutcome("refused", "station_read_only")
    assert guard.release("lock_secure", "st-k", 1, "r2") == dwe.DoorOutcome("refused", "station_read_only")
    assert guard.release("open", "st-k", 1, "r3").state == "acknowledged", "ending a hold-open is a removal"
    assert inner.calls == [("release", "open", "st-k")]
