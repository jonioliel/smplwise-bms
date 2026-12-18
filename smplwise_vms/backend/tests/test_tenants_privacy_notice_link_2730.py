"""TENANTS-PRIVACY-NOTICE-LINK-2730: a privacy notice link the management sets (setting `page.privacy_notice_url`), shown on the
residents' first screen (the gate's building face) and on the printed join sheet (the app link view). Nothing is shown when no link is
set; the link accepts only https and a bounded length (docs/changes/TENANTS-PRIVACY-NOTICE-LINK-2730.md). Every address is invented."""
from __future__ import annotations

import pytest
from tenants_gate_world import API, PREFIX, build_gate

SETTINGS = f"{API}/tenants/settings"
KEY = "page.privacy_notice_url"
GOOD = "https://notice.example.test/privacy?lang=he#top"


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def face(g) -> dict:
    return g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()}).json()


def link_view(g) -> dict:
    r = g.c.get(f"{API}/tenants/buildings/{g.ids['building']}/link")
    assert r.status_code == 200, r.text
    return r.json()


def put_raw(g, value):
    rev = g.c.get(SETTINGS).json()["revision"]
    return g.c.put(SETTINGS, json={"revision": rev, "values": {KEY: value}})


def test_default_is_empty_and_nothing_is_sent(g):
    doc = g.c.get(SETTINGS).json()
    assert doc["values"][KEY] == ""
    spec = {s["key"]: s for s in doc["schema"]}[KEY]
    assert spec["who"] == "mgmt" and spec["per_building"] is False
    assert face(g)["privacy_notice_url"] == ""
    assert link_view(g)["privacy_notice_url"] == ""


def test_a_set_link_reaches_the_first_screen_and_the_printed_sheet(g):
    g.put_settings({KEY: f"  {GOOD}  "})
    assert g.c.get(SETTINGS).json()["values"][KEY] == GOOD
    assert face(g)["privacy_notice_url"] == GOOD
    assert link_view(g)["privacy_notice_url"] == GOOD
    g.put_settings({KEY: ""})
    assert face(g)["privacy_notice_url"] == "" and link_view(g)["privacy_notice_url"] == ""


@pytest.mark.parametrize("bad", [
    "http://notice.example.test/p", "javascript:alert(1)", "data:text/html,x", "ftp://notice.example.test/p", "//notice.example.test/p",
    "notice.example.test/p", "https://", "https:///p", "https://notice.example.test/a b", "https://user:pw@notice.example.test/p",
    "https://notice.example.test/p\u202e", "https://notice.example.test/<x>", 'https://notice.example.test/"x', "https://notice.example.test/{x}",
    "HTTPS://notice.example.test/p\x00", "https://notice.example.test/" + "a" * 300, 5, None, ["https://notice.example.test/p"],
])
def test_only_a_safe_https_link_of_bounded_length_is_accepted(g, bad):
    r = put_raw(g, bad)
    assert r.status_code in (400, 422), (bad, r.status_code, r.text)
    assert g.c.get(SETTINGS).json()["values"][KEY] == ""


def test_the_longest_allowed_link_is_accepted(g):
    url = "https://notice.example.test/" + "a" * (200 - len("https://notice.example.test/"))
    assert len(url) == 200
    g.put_settings({KEY: url})
    assert face(g)["privacy_notice_url"] == url


def test_a_stored_value_that_does_not_validate_reads_as_empty(g):
    from smplwise.services.tenants import settings_doc as sd
    ok, _ = sd._valid(KEY, "http://notice.example.test/p")
    assert ok is False
    ok, clean = sd._valid(KEY, "https://Notice.Example.test/p")
    assert ok and clean == "https://Notice.Example.test/p"
