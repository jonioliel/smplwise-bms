"""HA-2701-READY-2640: getting ready for Home Assistant 2027.1 (docs/changes/HA-2701-READY-2640.md).

1. Health: an orange warning when the installed WisKey integration's declared requirements cannot be met by the running Home Assistant
   (core#197485: Core pins cryptography 51.0.1 from 2027.1, WisKey 2.0.1-rc.10 declares `cryptography>=48.0.1,<51`).
2. The automation compatibility scan flags entity triggers that still use the legacy `behavior` values `any` / `last` (core#197530).
Synthetic data only; nothing talks to Home Assistant."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401
from smplwise.i18n import CATALOGUE, localize
from smplwise.services import ha_compat, ha_requirements, ha_sync, health_report, module_health, notify_sources, wiskey_package

HEB = "֐-׿"
WISKEY_REQS = ["cryptography>=48.0.1,<51", "aiohttp>=3.9"]


# ------------------------------------------------------------------------------------------------ the requirement rule

@pytest.mark.parametrize("req, ha, hit", [
    ("cryptography>=48.0.1,<51", "2027.1.0", True),           # row 1 of the early scan
    ("cryptography>=48.0.1,<51", "2027.1.0b0", True),         # a beta names the same pin
    ("cryptography>=48.0.1,<51", "2027.1.0.dev0", True),
    ("cryptography>=48.0.1,<51", "2027.3.2", True),           # later versions keep (at least) the 2027.1 pin
    ("cryptography>=48.0.1,<51", "2026.12.2", False),         # core 2026.12.2 pins 50.0.2
    ("cryptography>=48.0.1,<51", "2026.12.4", False),
    ("cryptography>=48.0.1,<51", "2026.11.3", False),         # no pin known for it: nothing is claimed
    ("cryptography>=48.0.1,<51", None, False),                # Home Assistant version not known yet
    ("cryptography>=48.0.1,<51", "weird", False),
    ("cryptography>=48.0.1,<52", "2027.1.0", False),
    ("cryptography>=48.0.1", "2027.1.0", False),              # no ceiling
    ("cryptography<=51.0.0", "2027.1.0", True),
    ("cryptography<=51.0.1", "2027.1.0", False),
    ("cryptography==50.0.2", "2027.1.0", True),
    ("cryptography==51.0.1", "2027.1.0", False),
    ("cryptography==50.*", "2027.1.0", False),                # a wildcard is not judged
    ("Cryptography >= 48.0.1 , < 51", "2027.1.0", True),      # spaces and case
    ("cryptography[extra]<51", "2027.1.0", True),
    ("cryptography<51; python_version >= '3.12'", "2027.1.0", False),  # a marker is not evaluated: not judged
    ("aiohttp<3", "2027.1.0", False),                         # a package whose core pin is not known: not judged
    ("not a requirement", "2027.1.0", False),
    ("", "2027.1.0", False),
])
def test_conflict_rule(req, ha, hit):
    found = ha_requirements.conflicts([req], ha)
    assert bool(found) is hit, found
    if hit:
        assert found[0]["package"] == "cryptography" and found[0]["pin"] in ("50.0.2", "51.0.1")


def test_conflict_shape_carries_no_free_text_from_the_manifest():
    (c,) = ha_requirements.conflicts(WISKEY_REQS, "2027.1.0")
    assert c == {"package": "cryptography", "requirement": "cryptography>=48.0.1,<51", "pin": "51.0.1"}
    assert ha_requirements.conflicts(["cryptography<51", "cryptography<=50"], "2027.1.0")[1]["requirement"] == "cryptography<=50"
    assert ha_requirements.conflicts("cryptography<51", "2027.1.0") == [], "not a list: nothing"
    assert ha_requirements.conflicts([None, 5, {"x": 1}], "2027.1.0") == []


# ------------------------------------------------------------------------------------------------ reading the installed manifest

def _install(cfg: Path, manifest: dict | str, name: str = "manifest.json") -> Path:
    target = cfg / "custom_components" / wiskey_package.DOMAIN
    target.mkdir(parents=True)
    (target / name).write_text(manifest if isinstance(manifest, str) else json.dumps(manifest), encoding="utf-8")
    return target


def test_installed_requirements_read_the_integration_manifest(tmp_path):
    target = _install(tmp_path, {"domain": "hikvision_intercom", "version": "2.0.1-rc.10", "requirements": WISKEY_REQS})
    assert wiskey_package.read_installed_requirements(target) == WISKEY_REQS


@pytest.mark.parametrize("manifest", [
    "{not json", json.dumps({"version": "1"}), json.dumps({"requirements": "cryptography<51"}), json.dumps({"requirements": [1, None]}),
    pytest.param(json.dumps({"requirements": ["x" * 300]}), id="long_entry"), json.dumps({"requirements": ["a"] * 100}), pytest.param("x" * 200_000, id="huge"),
])
def test_installed_requirements_unreadable_is_none_or_empty(tmp_path, manifest):
    target = _install(tmp_path, manifest)
    assert not wiskey_package.read_installed_requirements(target)


def test_installed_requirements_not_installed(tmp_path):
    assert wiskey_package.read_installed_requirements(tmp_path / "custom_components" / "hikvision_intercom") is None


# ------------------------------------------------------------------------------------------------ the health item

@pytest.fixture()
def wiskey_at(tmp_path, monkeypatch):
    """The installed integration's manifest under a fake config folder, and the Home Assistant version the sync reports."""
    def go(manifest: dict | None, ha: str | None):
        if manifest is not None:
            _install(tmp_path, manifest)
        monkeypatch.setattr(wiskey_package, "ha_config_dir", lambda: tmp_path)
        monkeypatch.setattr(ha_sync.STATE, "ha_version", ha, raising=False)
    return go


def test_no_item_when_everything_fits(settings, wiskey_at):
    wiskey_at({"version": "2.0.2", "requirements": ["cryptography>=48.0.1,<52", "aiohttp>=3.9"]}, "2026.12.2")  # a fixed manifest
    assert health_report._wiskey_requirements_check(settings) is None
    wiskey_at(None, "2027.1.0")
    assert health_report._wiskey_requirements_check(settings) is None


def test_no_item_without_the_facts(settings, tmp_path, monkeypatch):
    monkeypatch.setattr(ha_sync.STATE, "ha_version", "2027.1.0", raising=False)
    monkeypatch.setattr(wiskey_package, "ha_config_dir", lambda: None)  # the config folder is not mapped: nothing to read
    assert health_report._wiskey_requirements_check(settings) is None
    monkeypatch.setattr(wiskey_package, "ha_config_dir", lambda: tmp_path)  # mapped, WisKey not installed
    assert health_report._wiskey_requirements_check(settings) is None
    _install(tmp_path, {"version": "2.0.1", "requirements": WISKEY_REQS})
    monkeypatch.setattr(ha_sync.STATE, "ha_version", None, raising=False)  # Home Assistant version not known yet
    assert health_report._wiskey_requirements_check(settings) is None


def test_orange_warning_in_both_languages_when_the_ceiling_is_below_the_core_pin(settings, wiskey_at):
    wiskey_at({"version": "2.0.1-rc.10", "requirements": WISKEY_REQS}, "2027.1.0")
    check = health_report._wiskey_requirements_check(settings)
    assert check is not None and check["id"] == "wiskey_requirements" and check["status"] == "warn"
    from smplwise.services import health_levels

    health_levels.add_levels([check])
    assert check["level"] == "warning", "orange, never red: nothing is broken until the upgrade"
    assert check["meta"]["conflicts"] == [{"package": "cryptography", "requirement": "cryptography>=48.0.1,<51", "pin": "51.0.1"}]
    assert check["meta"]["ha_version"] == "2027.1.0" and check["meta"]["wiskey_version"] == "2.0.1-rc.10" and check["meta"]["when"] == "now"
    he, en = str(check["detail"]), localize(check["detail"], "en")
    assert "WisKey" in he and "cryptography" in he and "51.0.1" in he and "חבילת WisKey חדשה" in he
    assert "WisKey" in en and "cryptography" in en and "51.0.1" in en and "newer WisKey package" in en
    assert not re.search(f"[{HEB}]", en) and not re.search(f"[{HEB}]", localize(check["label"], "en")), en
    assert "Home Assistant" not in en and "Home Assistant" not in he, "the platform is never named (no HA branding in the UI)"


def test_the_item_belongs_to_the_access_module_and_is_never_a_bell_notice():
    assert module_health.module_of("wiskey_requirements") == "access"
    assert "wiskey_requirements" not in notify_sources.HEALTH_ITEMS


def test_the_report_carries_the_item(client, settings, wiskey_at):
    client.get("/api/v1/me")
    assert not any(c["id"] == "wiskey_requirements" for c in client.get("/api/v1/health/report").json()["checks"])
    wiskey_at({"version": "2.0.1-rc.10", "requirements": WISKEY_REQS}, "2027.1.0")
    report = client.get("/api/v1/health/report").json()
    check = next(c for c in report["checks"] if c["id"] == "wiskey_requirements")
    assert (check["status"], check["level"]) == ("warn", "warning")
    summ = client.get("/api/v1/health/summary").json()
    assert not any(i["id"] == "wiskey_requirements" for i in summ["items"]), "an administrator's matter: not in the top-bar summary"
    assert summ["banner_warnings"] is False


def test_every_new_text_has_both_languages_with_the_same_slots():
    keys = [k for k in CATALOGUE if k.startswith("health.wiskey_req.")]
    assert len(keys) == 5, keys  # label, meaning, item, action, next_meaning
    for k in keys:
        he, en = CATALOGUE[k]["he"], CATALOGUE[k]["en"]
        assert re.search(f"[{HEB}]", he), k
        assert en and not re.search(f"[{HEB}]", en), k
        assert sorted(re.findall(r"\{(\w+)\}", he)) == sorted(re.findall(r"\{(\w+)\}", en)), k


# ------------------------------------------------------------------------------------------------ item 2: trigger behaviour

def _trig(behavior, key="trigger", **extra):
    return {key: "light.turned_on", "target": {"entity_id": "light.hall"}, "options": {"behavior": behavior, **extra}}


@pytest.mark.parametrize("value, hit", [("any", True), ("last", True), ("each", False), ("all", False), ("first", False), ("{{ x }}", False), (None, False)])
def test_legacy_behavior_values_are_flagged(value, hit):
    found = ha_compat.scan_config("automation", {"alias": "x", "triggers": [_trig(value)], "actions": []})
    assert found == ([{"code": "trigger_behavior_legacy", "path": "triggers[0]", "behavior": value}] if hit else [])


def test_only_triggers_count_and_every_nesting_style_is_walked():
    cfg = {"alias": "x",
           "trigger": [_trig("any", key="platform")],  # the old key spelling is read too
           "triggers": [{"trigger": "state", "entity_id": "a.b", "to": "on"}, _trig("last", **{"for": {"minutes": 1}})],
           "actions": [{"action": "notify.x", "data": {"options": {"behavior": "any"}}},  # not a trigger: never flagged
                       {"choose": [{"conditions": [], "sequence": [{"wait_for_trigger": [_trig("any")]}]}]}]}
    found = ha_compat.scan_config("script", cfg)
    assert [(f["code"], f["path"], f["behavior"]) for f in found] == [
        ("trigger_behavior_legacy", "trigger[0]", "any"), ("trigger_behavior_legacy", "triggers[1]", "last"),
        ("trigger_behavior_legacy", "actions[1].choose[0].sequence[0].wait_for_trigger[0]", "any")]
    assert "light.hall" not in json.dumps(found), "no configuration value in a finding"


def test_code_is_registered_and_counted(autos_app):
    from automations_fixture import API

    app, s, c, fake, tr = autos_app
    assert "trigger_behavior_legacy" in ha_compat.CODES and "trigger_behavior_legacy" not in ha_compat.STATE_FOR_CODES
    assert c.get(f"{API}/automations").status_code == 200
    before = c.get(f"{API}/automations/compat").json()["counts"]["trigger_behavior_legacy"]
    item = next(i for i in fake.automations if str(i.get("id")) == "1727000000002")
    item["triggers"] = [*(item.get("triggers") or []), _trig("any")]
    from smplwise.services import automations

    automations.MIRROR.pull(None, "test")
    body = c.get(f"{API}/automations/compat").json()
    assert body["counts"]["trigger_behavior_legacy"] == before + 1
    hit = next(i for i in body["items"] if i["id"] == "1727000000002")
    assert hit["name"] and any(x["code"] == "trigger_behavior_legacy" and x["behavior"] == "any" for x in hit["issues"])


# ------------------------------------------------------------------------------------------------ the advance warning (before the upgrade)

def test_core_pins_record_their_source_and_the_day_they_were_read():
    assert ha_requirements.CORE_PINS and all(p.source and re.fullmatch(r"\d{4}-\d{2}-\d{2}", p.read_on) for p in ha_requirements.CORE_PINS)
    new = next(p for p in ha_requirements.CORE_PINS if p.floor == (2027, 1, 0))
    assert new.pins == {"cryptography": "51.0.1"} and "dev" in new.source and new.read_on == "2026-12-11"


@pytest.mark.parametrize("ha, expect", [
    ("2026.12.2", "2027.1"), ("2026.12.0", "2027.1"), ("2026.11.3", "2027.1"),   # older than the first pin: the next one still breaks
    ("2027.1.0", None), ("2027.1.0b0", None), ("2027.2.1", None),               # already there (the running rule speaks) or past the known pins
    (None, None), ("weird", None)])
def test_advance_conflicts_name_the_next_breaking_version(ha, expect):
    got = ha_requirements.advance_conflicts(WISKEY_REQS, ha)
    assert (got["version"] if got else None) == expect, got
    if got:
        assert got["conflicts"] == [{"package": "cryptography", "requirement": "cryptography>=48.0.1,<51", "pin": "51.0.1"}]


def test_advance_is_silent_for_a_fixed_manifest():
    assert ha_requirements.advance_conflicts(["cryptography>=48.0.1,<52"], "2026.12.2") is None
    assert ha_requirements.advance_conflicts(["cryptography>=48.0.1"], "2026.12.2") is None
    assert ha_requirements.advance_conflicts(None, "2026.12.2") is None


def test_health_advance_warning_before_the_upgrade(settings, wiskey_at):
    wiskey_at({"version": "2.0.1-rc.10", "requirements": WISKEY_REQS}, "2026.12.2")
    check = health_report._wiskey_requirements_check(settings)
    assert check is not None and check["id"] == "wiskey_requirements" and check["status"] == "warn"
    assert check["meta"]["when"] == "next" and check["meta"]["next_version"] == "2027.1" and check["meta"]["ha_version"] == "2026.12.2"
    assert check["meta"]["conflicts"] == [{"package": "cryptography", "requirement": "cryptography>=48.0.1,<51", "pin": "51.0.1"}]
    he, en = str(check["detail"]), localize(check["detail"], "en")
    assert "גרסת הפלטפורמה הבאה (2027.1) לא תטען את רכיב WisKey המותקן. לא לשדרג עד שתותקן גרסת WisKey מעודכנת." in he
    assert "The next platform version (2027.1) will not load the installed WisKey component. Do not upgrade until an updated WisKey version is installed." in en
    assert not re.search(f"[{HEB}]", en), en
    assert "Home Assistant" not in he + en, "the platform is never named (no HA branding in the UI)"


def test_running_version_item_wins_when_both_apply(settings, wiskey_at):
    wiskey_at({"version": "2.0.1-rc.10", "requirements": WISKEY_REQS}, "2027.1.0")
    check = health_report._wiskey_requirements_check(settings)
    assert check["meta"]["when"] == "now" and "next_version" not in check["meta"]
    assert "הבאה" not in str(check["detail"])


def test_advance_item_is_report_only_in_the_access_module(client, settings, wiskey_at):
    client.get("/api/v1/me")
    wiskey_at({"version": "2.0.1-rc.10", "requirements": WISKEY_REQS}, "2026.12.2")
    report = client.get("/api/v1/health/report").json()
    check = next(c for c in report["checks"] if c["id"] == "wiskey_requirements")
    assert (check["status"], check["level"], check["meta"]["when"]) == ("warn", "warning", "next")
    summ = client.get("/api/v1/health/summary").json()
    assert not any(i["id"] == "wiskey_requirements" for i in summ["items"]) and summ["banner_warnings"] is False
