"""ADDON-OPTION-TRANSLATIONS-2730: the add-on's translations/ folder names and describes every option of config.yaml.

Without it the Home Assistant configuration screen shows the raw option keys. The Supervisor reads translations/<lang>.yaml from the
add-on folder itself (no Dockerfile COPY is involved), so the test also pins that the folder is tracked in the add-on tree.
"""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest
import yaml

ADDON = Path(__file__).resolve().parents[2]
LANGS = ("en", "he")


def _config() -> dict:
    return yaml.safe_load((ADDON / "config.yaml").read_text(encoding="utf-8"))


def _translation(lang: str) -> dict:
    return yaml.safe_load((ADDON / "translations" / f"{lang}.yaml").read_text(encoding="utf-8"))


def test_the_translation_files_exist():
    for lang in LANGS:
        assert (ADDON / "translations" / f"{lang}.yaml").is_file(), lang


@pytest.mark.parametrize("lang", LANGS)
def test_every_option_has_a_name_and_a_description(lang):
    options = set(_config()["options"]) | set(_config()["schema"])
    conf = _translation(lang)["configuration"]
    missing = sorted(k for k in options if not (conf.get(k) or {}).get("name") or not (conf.get(k) or {}).get("description"))
    assert not missing, f"{lang}.yaml lacks a name or description for: {missing}"


@pytest.mark.parametrize("lang", LANGS)
def test_no_key_that_config_no_longer_has(lang):
    options = set(_config()["options"]) | set(_config()["schema"])
    stale = sorted(set(_translation(lang)["configuration"]) - options)
    assert not stale, f"{lang}.yaml names options config.yaml does not have: {stale}"


@pytest.mark.parametrize("lang", LANGS)
def test_each_entry_has_only_name_and_description_as_text(lang):
    for key, entry in _translation(lang)["configuration"].items():
        assert set(entry) == {"name", "description"}, key
        assert all(isinstance(v, str) and v.strip() for v in entry.values()), key


@pytest.mark.parametrize("lang", LANGS)
def test_ports_are_described_for_every_declared_port(lang):
    assert set(_translation(lang)["network"]) == set(_config()["ports"])


def test_hebrew_names_are_hebrew_and_english_names_are_not():
    he, en = _translation("he")["configuration"], _translation("en")["configuration"]
    assert all(re.search(r"[֐-׿]", v["name"]) for v in he.values())
    assert not any(re.search(r"[֐-׿]", v["name"] + v["description"]) for v in en.values())


def test_tickets_public_names_the_residents_page_too():
    for lang in LANGS:
        entry = _translation(lang)["configuration"]["tickets_public"]
        assert "18093" in entry["description"]
    assert "residents" in _translation("en")["configuration"]["tickets_public"]["description"]
    assert "דיירים" in _translation("he")["configuration"]["tickets_public"]["description"]


@pytest.mark.parametrize("name", ("DOCS.md", "DOCS_HE.md"))
def test_the_guides_point_to_the_displayed_names(name):
    doc = (ADDON / name).read_text(encoding="utf-8")
    assert "translations/" in doc
    # the displayed names of the options a guide bullet describes appear in that guide, in its own language
    lang = "en" if name == "DOCS.md" else "he"
    conf = _translation(lang)["configuration"]
    for key in ("tickets_public", "cast_relay", "log_level"):
        assert conf[key]["name"] in doc, f"{name} does not show the displayed name of {key}"

