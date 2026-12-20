"""TENANTS-LOBBY-QR-2750: the lobby poster - a printable A4 poster per building (a PDF and the print view of the management screen) with
the building's join QR code (services/tenants/lobby_poster.py, services/lobby_poster_pdf.py, services/lobby_poster_engine.py,
routers/tenants_link.py).

* The QR carries the building's public join link and nothing else: the same page address the link screen copies, sends and prints.
* Replacing the building link changes the poster code; the old poster's link opens nothing on the gate, and the link screen says that
  the posters made before no longer work.
* Only the building's managers make a poster (`tenants.manage` on the building); a building the caller cannot see is the uniform 404.

The PDF routes use a fake renderer (the PDF engines are not installed on the development workstation); the real render is read back
with PyMuPDF where fpdf2 is installed (the runner). Every name and address is invented (example.test)."""
from __future__ import annotations

import json
import re
from typing import Any

import pytest
from tenants_gate_world import API, BASE, PREFIX, build_gate, net, set_switch

POSTER_CODE = re.compile(r"^[A-Z]{3}-[A-Z]{3}$")


def set_base_url(g, value: str) -> None:
    """The site's public address (the public pages' setting, stored directly: the tickets module is off in this world)."""
    from smplwise.services.tickets import settings_doc as tickets_settings

    with g.db.connection() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (tickets_settings.SETTING_KEY,)).fetchone()
        doc = json.loads(row[0]) if row else {}
        doc.setdefault("public", {})["base_url"] = value
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (tickets_settings.SETTING_KEY, json.dumps(doc)))


@pytest.fixture()
def g(settings, monkeypatch):
    from smplwise.services import lobby_poster_pdf

    world = build_gate(settings, monkeypatch)
    set_base_url(world, BASE)
    world.rendered = []

    def fake(model: dict[str, Any]) -> bytes:
        world.rendered.append(model)
        return b"%PDF-1.7\n% a fake poster\n"

    lobby_poster_pdf.set_renderer(fake)
    yield world
    lobby_poster_pdf.set_renderer(None)


def bid(g, building: str = "building") -> str:
    return g.ids[building]


def link_view(g, building: str = "building", headers: dict[str, str] | None = None) -> dict[str, Any]:
    r = g.c.get(f"{API}/tenants/buildings/{bid(g, building)}/link", headers=headers or {})
    assert r.status_code == 200, r.text
    return r.json()


def poster(g, building: str = "building", headers: dict[str, str] | None = None, expect: int = 200):
    r = g.c.get(f"{API}/tenants/buildings/{bid(g, building)}/link/poster", headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def poster_pdf(g, building: str = "building", headers: dict[str, str] | None = None, expect: int = 200):
    r = g.c.get(f"{API}/tenants/buildings/{bid(g, building)}/link/poster.pdf", headers=headers or {})
    assert r.status_code == expect, r.text
    return r


def poster_rows(g) -> list[dict[str, Any]]:
    return g.rows("SELECT building_id, actor_kind, detail_json FROM tenant_activity WHERE action = 'link.poster' ORDER BY id")


# ================================================================ the QR: the public join link and nothing else

def test_the_poster_carries_the_public_join_link_and_nothing_else(g):
    view = link_view(g)
    p = poster(g)
    value = g.link()
    assert p["url"] == view["url"] == f"{BASE}/{PREFIX}/d#{value}", "the QR text is the link screen's own address"
    assert p["site"] == "arx.example.test", "the site's host under the code, never the path or the link"
    assert p["building"] == {"id": bid(g), "name": view["building"]["name"]}
    assert POSTER_CODE.match(p["code"]) and p["code"] == view["poster"]["code"]
    assert set(p) == {"building", "url", "site", "code", "since", "made_at", "day", "privacy_notice_url", "he", "en"}
    for lang in ("he", "en"):
        t = p[lang]
        assert set(t) == {"title", "lead", "how", "steps", "note", "foot", "privacy"}
        assert len(t["steps"]) == 3 and all(s.strip() for s in t["steps"])
        assert p["code"] in t["foot"] and p["day"] in t["foot"]
    assert "הצטרפו" in p["he"]["title"] and p["en"]["title"].startswith("Join")
    text = json.dumps(p, ensure_ascii=False)
    assert text.count(value) == 1, "the link appears once: inside the QR text"
    for card in g.cards.values():  # no resident anywhere: no name, no number, no card or unit id
        assert card["name"] not in text and card["id"] not in text and card["unit_id"] not in text
    for digits in ("0000101", "0000102", "0000103"):
        assert digits not in text.replace("-", "")
    stored = g.rows("SELECT link_hash, key_id FROM tenant_building_links WHERE building_id = ?", bid(g))[0]
    assert stored["link_hash"] not in text and stored["key_id"] not in text


def test_the_pdf_is_drawn_from_the_same_poster(g):
    p = poster(g)
    r = poster_pdf(g)
    assert r.headers["content-type"] == "application/pdf" and r.content.startswith(b"%PDF-")
    assert r.headers["content-disposition"] == f'attachment; filename="lobby-poster-{p["code"]}.pdf"'
    assert "no-store" in r.headers["cache-control"]
    job = g.rendered[-1]
    assert {k: v for k, v in job.items() if k not in ("made_at",)} == {k: v for k, v in p.items() if k not in ("made_at",)}


def test_the_qr_matrix_is_the_link_screen_address(g):
    from smplwise.services import lobby_poster_engine as engine
    from smplwise.services import qr_code

    p = poster(g)
    assert engine.qr_matrix(p) == qr_code.matrix(link_view(g)["url"])


def test_the_privacy_notice_is_printed_in_words_when_set(g):
    g.put_settings({"page.privacy_notice_url": "https://notice.example.test/privacy"})
    p = poster(g)
    assert p["privacy_notice_url"] == "https://notice.example.test/privacy"
    assert p["he"]["privacy"] and p["en"]["privacy"]


# ================================================================ replacing the link: old posters stop, the screen says so

def test_replacing_the_link_stops_the_old_posters_and_the_screen_says_so(g):
    before = link_view(g)["poster"]
    assert before["stale"] is False and before["last_made_at"] is None, "no poster made yet: nothing to warn about"
    old = poster(g)
    poster_pdf(g)
    made = link_view(g)["poster"]
    assert made["code"] == old["code"] and made["stale"] is False and made["last_made_at"]
    old_link = old["url"].split("#", 1)[1]

    r = g.c.post(f"{API}/tenants/buildings/{bid(g)}/link/replace")
    assert r.status_code == 200, r.text
    after = r.json()["poster"]
    assert after["code"] != old["code"] and POSTER_CODE.match(after["code"]), "a new link, a new poster code"
    assert after["stale"] is True, "the last poster was made with the old link: the screen says it no longer works"
    assert link_view(g)["poster"]["stale"] is True, "and keeps saying it on the next visit"
    cl = g.public(net(40))
    assert cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": old_link}).status_code == 404, "the old poster opens nothing"
    new = poster(g)
    assert new["code"] == after["code"] and new["url"] != old["url"]
    assert cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": new["url"].split("#", 1)[1]}).status_code == 200
    assert link_view(g)["poster"]["stale"] is False, "a new poster was made: the warning is gone"


def test_a_new_module_key_changes_the_poster_code_too(g):
    from smplwise.services.tenants import gate_crypto

    first = link_view(g)["poster"]["code"]
    old = poster(g)
    gate_crypto.replace_key(g.db, g.settings.data_dir)
    second = link_view(g)["poster"]
    assert second["code"] != first and second["stale"] is True, "every link changed: so did the poster code, and the screen says so"
    assert poster(g)["url"] != old["url"]


# ================================================================ who may make it

def test_only_the_building_managers_make_a_poster(g):
    manager = g.bind("mara", "tenants_manager", "building", bid(g))
    committee = g.bind("ruth", "tenants_committee", "building", bid(g))
    other = g.bind("omer", "tenants_manager", "building", bid(g, "building_b"))
    assert poster(g, headers=manager)["code"]
    poster_pdf(g, headers=manager)
    for route in ("poster", "poster.pdf"):
        path = f"{API}/tenants/buildings/{bid(g)}/link/{route}"
        assert g.c.get(path, headers=committee).status_code == 403, route
        assert g.c.get(path, headers=other).status_code == 404, route
        assert g.c.get(f"{API}/tenants/buildings/no-such-building/link/{route}").status_code == 404, route
    assert [json.loads(r["detail_json"])["kind"] for r in poster_rows(g)] == ["print", "pdf"], "refusals write nothing"
    set_switch(g.db, "tenants.enabled", False)
    for route in ("poster", "poster.pdf"):
        assert g.c.get(f"{API}/tenants/buildings/{bid(g)}/link/{route}").status_code == 404, "module off: the uniform 404"


def test_without_a_public_address_there_is_no_poster(g):
    set_base_url(g, "")
    for route in ("poster", "poster.pdf"):
        r = g.c.get(f"{API}/tenants/buildings/{bid(g)}/link/{route}")
        assert r.status_code == 409 and r.json()["code"] == "tenants_poster_no_address", r.text
    assert g.rendered == [] and poster_rows(g) == []


def test_a_failed_render_answers_503_and_records_nothing(g):
    from smplwise.services import lobby_poster_pdf

    def broken(model: dict[str, Any]) -> bytes:
        raise lobby_poster_pdf.PdfError("pdf_unavailable")

    lobby_poster_pdf.set_renderer(broken)
    r = poster_pdf(g, expect=503)
    assert r.json()["code"] == "pdf_unavailable" and r.json()["retryable"] is True
    assert poster_rows(g) == []


def test_the_activity_row_is_content_free(g):
    p = poster(g)
    poster_pdf(g)
    rows = poster_rows(g)
    assert [json.loads(r["detail_json"]) for r in rows] == [{"poster": p["code"], "kind": "print"}, {"poster": p["code"], "kind": "pdf"}]
    assert all(r["building_id"] == bid(g) and r["actor_kind"] == "user" for r in rows)
    assert p["url"].split("#", 1)[1] not in json.dumps(rows)


# ================================================================ the pure rules

def test_the_poster_code():
    from smplwise.services.tenants import lobby_poster

    a, b = lobby_poster.code("0123456789abcdef"), lobby_poster.code("0123456789abcdee")
    assert POSTER_CODE.match(a) and POSTER_CODE.match(b) and a != b
    assert lobby_poster.code("0123456789abcdef") == a, "the same link, the same code"
    assert lobby_poster.code("") == ""
    assert lobby_poster.filename(a) == f"lobby-poster-{a}.pdf" and lobby_poster.filename('x"; y') == "lobby-poster-building.pdf"


# ================================================================ the real document (fpdf2), read back - on the runner

def test_the_real_poster_is_one_a4_page_with_both_languages(g):
    pytest.importorskip("fpdf")
    pymupdf = pytest.importorskip("pymupdf")
    from smplwise.services import lobby_poster_engine as engine

    p = poster(g)
    data = engine.render_fpdf2(p)
    assert data.startswith(b"%PDF-") and len(data) < 400_000
    doc = pymupdf.open(stream=data, filetype="pdf")
    assert doc.page_count == 1
    page = doc[0]
    assert abs(page.rect.width - 595.28) < 1 and abs(page.rect.height - 841.89) < 1, "A4 portrait"
    flat = " ".join(page.get_text().replace("‎", "").split())
    assert p["code"] in flat and p["day"] in flat and p["site"] in flat
    assert "How to join" in flat and p["en"]["steps"][2] in flat
    for word in ("הצטרפו", "מצטרפים", "בוואטסאפ"):
        assert word in flat, word
    assert p["url"].split("#", 1)[1] not in flat, "the link is in the QR code only, never in words"
    assert engine.render_fpdf2(p) == data, "the same poster, the same bytes"
