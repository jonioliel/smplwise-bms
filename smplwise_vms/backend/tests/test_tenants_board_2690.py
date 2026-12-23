"""TENANTS-BOARD-2690 (docs/changes/TENANTS-BOARD-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.10, 6, 11, 13):
the notice board as a tab of Tenant Relations, notice-board-only mode, and the site kind with its vocabulary.

Negative first: the module switch changes nothing of the notice board on the server - the same routes answer the same bodies with the
same permissions whether Tenant Relations is off or on; no notice route asks for a `tenants.*` permission; the notification links keep
the board's old address (the interface opens it as the tab). A building without units keeps its boards while the module is on. Then the
site kind: one reader (`services/tenants/vocabulary.site_kind`) that `/me` and the summary both use, a system-administrator setting with
a per-building override, and the vocabulary in Hebrew and English - the server's table is the interface's catalogue word for word.
Fakes only: no Home Assistant, device, phone or network."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"
ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
FRONT = ROOT / "frontend" / "src" / "i18n"


# ---------------------------------------------------------------- fixtures and helpers

@pytest.fixture()
def w(settings):
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    ids = seed_tree(c)
    other = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מבנה ב"}).json()
    f1 = c.post(f"{API}/buildings/{other['id']}/floors", json={"name": "קומה 1", "level": 1}).json()
    ids.update(building_b=other["id"], floor_b1=f1["id"])
    world = {"c": c, "db": Database(settings.db_path), "settings": settings, "ids": ids}
    # building A has apartments; building B has none (a notice-board-only building)
    world["u_a2"] = unit(world, ids["floor2"], "5")
    return world


def setting(w, key: str, value: str) -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))


def turn_on(w, on: bool = True, key: str = "tenants.enabled") -> None:
    setting(w, key, "true" if on else "false")


def unit(w, floor_id: str, label: str, kind: str = "apartment") -> str:
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with w["db"].connection() as conn:
        return store.create_unit(conn, floor_id=floor_id, label=label, kind=kind, actor=SYSTEM)["id"]


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def put_settings(w, body: dict, user: str | None = None, expect: int = 200) -> dict:
    if "revision" not in body:
        body = {"revision": w["c"].get(f"{API}/tenants/settings").json()["revision"], **body}
    r = w["c"].put(f"{API}/tenants/settings", json=body, headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def strip(value: Any) -> Any:
    """A response without its clock (`now`) - everything else must be equal between the two states of the switch."""
    if isinstance(value, dict):
        return {k: strip(v) for k, v in value.items() if k not in ("now", "correlation_id")}
    if isinstance(value, list):
        return [strip(v) for v in value]
    return value


def board(w, slug: str, building_id: str | None = None) -> tuple[dict, str]:
    r = w["c"].post(f"{API}/notices/boards", json={"name": f"לוח {slug}", "slug": slug})
    assert r.status_code == 200, r.text
    b, token = r.json()["board"], r.json()["token"]
    if building_id:
        r = w["c"].patch(f"{API}/notices/boards/{b['id']}", json={"building_id": building_id})
        assert r.status_code == 200, r.text
    return b, token


def feed(w, slug: str, token: str) -> dict:
    r = w["c"].get(f"{API}/notices/display/{slug}", headers={"X-Board-Token": token})
    assert r.status_code == 200, r.text
    return r.json()


# ---------------------------------------------------------------- module off / on: the notice board is the same board

READS = ("/notices/module", "/notices?scope=mine", "/notices?scope=all", "/notices/boards", "/notices/audience/options", "/notices/tv-defaults")


def snapshot(w, users: tuple[str, ...]) -> dict[tuple[str, str], tuple[int, Any]]:
    out = {}
    for user in users:
        for path in READS:
            r = w["c"].get(API + path, headers=h(user))
            out[(user, path)] = (r.status_code, strip(r.json()))
    return out


def test_the_module_switch_changes_nothing_of_the_notice_board_routes(w):
    """Same addresses, same permissions, same answers: a notices-only manager, a board keeper, a reader without any notices right and
    the system administrator read the notice board identically with Tenant Relations off and on."""
    turn_on(w, key="notices.enabled")
    bind(w["c"], w["settings"], "nora", "notices_manage", "installation", "*")
    bind(w["c"], w["settings"], "bob", "notices_boards", "installation", "*")
    bind(w["c"], w["settings"], "vic", "viewer", "building", w["ids"]["building"])
    b, _ = board(w, "lobby")
    r = w["c"].post(f"{API}/notices", json={"title": "ניקיון חדר מדרגות", "audience": {"everyone": True}, "publish": True, "boards": [b["id"]]},
                    headers=h("nora"))
    assert r.status_code == 200, r.text
    users = ("nora", "bob", "vic", "joni")
    turn_on(w, False)
    off = snapshot(w, users)
    turn_on(w, True)
    on = snapshot(w, users)
    assert on == off
    # and the write paths keep their permissions: a reader is refused, a notices-only manager publishes, in both states
    for state in (False, True):
        turn_on(w, state)
        assert w["c"].post(f"{API}/notices", json={"title": "x", "publish": True}, headers=h("vic")).status_code == 403
        r = w["c"].post(f"{API}/notices", json={"title": f"מעלית {state}", "audience": {"everyone": True}, "publish": True}, headers=h("nora"))
        assert r.status_code == 200, r.text
    me = w["c"].get(f"{API}/me", headers=h("nora")).json()
    assert me["modules"]["notices"] is True and me["modules"]["tenants"] is True
    assert not any(p.startswith("tenants.") for p in me.get("permissions", [])), "a notices-only user gains no tenants right"


def test_no_notice_route_asks_for_a_tenants_permission_and_the_links_keep_the_old_address():
    """The notice board's permissions are `notices.*` only; the server's links to it stay `#/devices/notices` (old notifications, the
    phone's pushes) - the interface opens that address as the category's tab while the module is on."""
    source = (PKG / "routers" / "notices.py").read_text(encoding="utf-8")
    assert "tenants" not in source
    for path in (PKG / "services" / "notices").glob("*.py"):
        assert "tenants" not in path.read_text(encoding="utf-8"), path.name
    assert 'link="#/devices/notices"' in (PKG / "services" / "notices" / "push.py").read_text(encoding="utf-8")
    assert '"notice": "#/devices/notices"' in (PKG / "services" / "notify.py").read_text(encoding="utf-8")


def test_a_building_without_units_keeps_its_boards_while_the_module_is_on(w):
    """Owner 15.12: a site may have residents in one building and boards only in another - building B has no apartment and its TV board
    keeps showing the notices addressed to it, with the module on."""
    turn_on(w)
    turn_on(w, key="notices.enabled")
    b, token = board(w, "lobby-b", w["ids"]["building_b"])
    r = w["c"].post(f"{API}/notices", json={"title": "הפסקת חשמל בבניין ב", "audience": {"floors": [w["ids"]["floor_b1"]]}, "publish": True,
                                            "boards": [b["id"]]})
    assert r.status_code == 200, r.text
    titles = [n["title"] for n in feed(w, "lobby-b", token)["notices"]]
    assert titles == ["הפסקת חשמל בבניין ב"]
    summary = w["c"].get(f"{API}/tenants/summary").json()
    units = {x["id"]: x["units"] for x in summary["buildings"]}
    assert units == {w["ids"]["building"]: 1, w["ids"]["building_b"]: 0}
    structure = w["c"].get(f"{API}/tenants/buildings/{w['ids']['building_b']}/structure").json()
    assert all(f["units"] == [] for f in structure["floors"])
    # the module off again: the same board, the same feed
    turn_on(w, False)
    assert [n["title"] for n in feed(w, "lobby-b", token)["notices"]] == titles


def test_module_off_me_still_names_the_kind_and_nothing_of_the_module_answers(w):
    me = w["c"].get(f"{API}/me").json()
    assert me["modules"]["tenants"] is False and me["modules"]["tenants_kind"] == "residential"
    assert w["c"].get(f"{API}/tenants/summary").status_code == 404


# ---------------------------------------------------------------- the site kind: one reader

def test_site_kind_is_one_reader_for_me_and_the_summary(w, monkeypatch):
    from smplwise.services.tenants import vocabulary

    turn_on(w)
    bid, bid_b = w["ids"]["building"], w["ids"]["building_b"]
    put_settings(w, {"values": {"site.kind": "commercial"}, "buildings": {bid_b: {"site.kind": "mixed"}}})
    with w["db"].connection(mode="read") as conn:
        assert vocabulary.site_kind(conn) == "commercial"
        assert vocabulary.site_kind(conn, bid) == "commercial"
        assert vocabulary.site_kind(conn, bid_b) == "mixed"
        assert vocabulary.site_kind(conn, "no-such-building") == "commercial"
    assert w["c"].get(f"{API}/me").json()["modules"]["tenants_kind"] == "commercial"
    summary = w["c"].get(f"{API}/tenants/summary").json()
    assert summary["kind"] == "commercial"
    assert {b["id"]: b["kind"] for b in summary["buildings"]} == {bid: "commercial", bid_b: "mixed"}
    # both read through the one reader (a later change of where the kind lives changes one function)
    seen: list[str | None] = []

    def fake(conn, building_id=None, *, doc=None):
        seen.append(building_id)
        return "mixed" if building_id else "residential"

    monkeypatch.setattr(vocabulary, "site_kind", fake)
    assert w["c"].get(f"{API}/me").json()["modules"]["tenants_kind"] == "residential"
    summary = w["c"].get(f"{API}/tenants/summary").json()
    assert summary["kind"] == "residential" and {b["kind"] for b in summary["buildings"]} == {"mixed"}
    assert None in seen and bid in seen and bid_b in seen


def test_no_other_server_module_reads_the_site_kind():
    """THE one source: outside the setting's own definition only `services/tenants/vocabulary.py` names `site.kind`; every other row
    calls `vocabulary.site_kind(conn, building_id)` (docs/changes/TENANTS-BOARD-2690.md, merge notes, lists the lines of the rows
    that were built beside this one). One text is left out: the condition of migration 0264, which a restore of an older backup repeats
    word for word on the settings it brings (`unit_types.WAS_A_UNIT`, TENANTS-UNIT-TYPES-2790)."""
    from smplwise.services.tenants.unit_types import WAS_A_UNIT

    allowed = {PKG / "services" / "tenants" / "settings_doc.py", PKG / "services" / "tenants" / "vocabulary.py"}
    readers = sorted(str(p.relative_to(PKG)).replace("\\", "/") for p in PKG.rglob("*.py")
                     if p not in allowed and re.search(r"[\"']site\.kind[\"']", p.read_text(encoding="utf-8").replace(WAS_A_UNIT, "")))
    assert readers == []


def test_site_kind_is_a_system_setting_with_a_per_building_override(w):
    bind(w["c"], w["settings"], "mgmt", "tenants_manager", "installation", "*")
    schema = {s["key"]: s for s in w["c"].get(f"{API}/tenants/settings").json()["schema"]}
    assert schema["site.kind"]["choices"] == ["residential", "commercial", "mixed"]
    assert schema["site.kind"]["default"] == "residential" and schema["site.kind"]["who"] == "sys" and schema["site.kind"]["per_building"] is True
    for bad in ("castle", "", None, 1):
        put_settings(w, {"values": {"site.kind": bad}}, expect=422)
    put_settings(w, {"values": {"site.kind": "commercial"}}, user="mgmt", expect=403)
    put_settings(w, {"buildings": {w["ids"]["building"]: {"site.kind": "commercial"}}}, user="mgmt", expect=403)
    doc = put_settings(w, {"buildings": {w["ids"]["building"]: {"site.kind": "commercial"}}})
    assert doc["buildings"] == {w["ids"]["building"]: {"site.kind": "commercial"}}
    assert doc["values"]["site.kind"] == "residential"


# ---------------------------------------------------------------- the vocabulary

def test_the_vocabulary_swaps_the_words_by_kind_in_both_languages():
    from smplwise.services.tenants import vocabulary as v

    assert v.KINDS == ("residential", "commercial", "mixed")
    # the module's name: residential (and mixed) "קשרי דיירים", commercial "פרסום" (owner decision)
    assert v.word("area", "residential") == "קשרי דיירים"
    assert v.word("area", "commercial") == "פרסום"
    assert v.word("area", "mixed") == "קשרי דיירים"
    assert v.word("area", "commercial", "en") == "Publishing"
    # resident / residents follow the kind too (owner 15.12), not only the unit word
    assert (v.word("resident", "residential"), v.word("resident", "commercial")) == ("דייר", "עסק")
    assert (v.word("residents", "residential"), v.word("residents", "commercial"), v.word("residents", "mixed")) == ("דיירים", "עסקים", "דיירים ועסקים")
    assert (v.word("residents", "commercial", "en"), v.word("residents", "mixed", "en")) == ("Businesses", "Residents and businesses")
    assert (v.word("unit", "residential"), v.word("unit", "commercial"), v.word("unit", "mixed")) == ("דירה", "יחידה", "יחידה")
    assert v.word("committee", "commercial") == "נציגות" and v.word("committee", "mixed") == "ועד הבית"
    assert v.word("residentsCount", "commercial", n=3) == "3 עסקים"
    assert v.word("residentsCount", "residential", "en", n=2) == "2 residents"
    assert v.word("residentsCount", "mixed", n=4) == "דיירים ועסקים: 4"  # RELEASE-2690-TRAIN: a total of both (count forms)
    # an unknown kind reads as residential; an unknown word is refused (a typo must not reach a message)
    assert v.word("unit", "castle") == "דירה"
    with pytest.raises(KeyError):
        v.word("nope", "residential")
    # every word has the residential and the commercial column in both languages; a mixed column only next to them
    for table in (v.HE, v.EN):
        words = {k.rsplit(".", 1)[0] for k in table}
        for word in words:
            assert f"{word}.r" in table and f"{word}.c" in table, word
        assert all(k.rsplit(".", 1)[1] in ("r", "c", "m") for k in table)
    assert set(v.HE) == set(v.EN)
    for word in ("resident", "residents", "residentsCount", "noResidents", "currentResidents", "formerResident", "formerResidents",
                 "residentCard", "newResidentCard", "residentsApp", "committeeMember"):
        assert v.word(word, "residential") != v.word(word, "commercial"), word


def _ts_table(path: Path, name: str) -> dict[str, str]:
    text = path.read_text(encoding="utf-8")
    m = re.search(r"const " + name + r"\b[^=]*= \{(.*?)\n\}", text, re.S)
    assert m, f"{name} table not found in {path.name}"
    return {k: v.replace("\\'", "'") for k, v in re.findall(r"'([A-Za-z]+\.[rcm])': '((?:[^'\\]|\\.)*)'", m.group(1))}


def test_the_server_vocabulary_is_the_interface_catalogue_word_for_word():
    """One vocabulary: the operator interface's catalogue (frontend/src/i18n/tenants.ts and its English pack) and the server's table
    (services/tenants/vocabulary.py, for the server's own texts) are the same words - a change in one without the other fails here."""
    from smplwise.services.tenants import vocabulary as v

    he = _ts_table(FRONT / "tenants.ts", "he")
    en = _ts_table(FRONT / "lang" / "en" / "i18n" / "tenants.ts", "en")
    assert he == v.HE
    assert en == v.EN
