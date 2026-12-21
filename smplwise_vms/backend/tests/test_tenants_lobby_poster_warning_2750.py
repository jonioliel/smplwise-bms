"""TENANTS-LOBBY-POSTER-WARNING-2750: the warning "the posters printed before open nothing" stays until a manager marks that the posters
were replaced at every entrance (docs/changes/TENANTS-LOBBY-POSTER-WARNING-2750.md; the independent review of TENANTS-LOBBY-QR-2750,
finding L1-3, owner answer 2a).

Before this row the warning went as soon as any poster was made - opening the print view records one, even when the print dialog is
cancelled - while the old posters still hung in the entrances. Now:

* the warning is up while a poster made since the last mark carries another code than the live link's, or the last mark itself was
  made for another code (the link was replaced after it); making a new poster does not clear it;
* `POST /tenants/buildings/{id}/link/posters-replaced` with the poster code the manager sees marks the posters replaced: the building's
  managers only (`tenants.manage` on that building; another building or an unknown one is the uniform 404, the committee the audited
  403, the module off 404); a code that is not the live one (the link was replaced again meanwhile) is 409 and nothing is written;
  without a warning nothing is written; the mark is one activity row `link.posters_replaced` (the code only, content-free) mirrored
  to the installation's audit log;
* no migration: the mark lives in the existing activity log beside `link.poster`.

The PDF route uses the fake renderer of the poster tests. Every name and address is invented (example.test)."""
from __future__ import annotations

import json
from typing import Any

import test_tenants_lobby_poster_2750 as lobby_qr
from tenants_gate_world import API, set_switch
from test_tenants_lobby_poster_2750 import bid, link_view, poster, poster_pdf

g = lobby_qr.g  # the poster world fixture (a fake PDF renderer, two buildings, a public address)

MARK = "link.posters_replaced"


def mark(g, building: str = "building", code: str | None = None, headers: dict[str, str] | None = None):
    c = code if code is not None else link_view(g, building)["poster"]["code"]
    return g.c.post(f"{API}/tenants/buildings/{bid(g, building)}/link/posters-replaced", json={"code": c}, headers=headers or {})


def mark_rows(g) -> list[dict[str, Any]]:
    return g.rows("SELECT building_id, actor_kind, detail_json FROM tenant_activity WHERE action = ? ORDER BY id", MARK)


def replace(g, building: str = "building") -> dict[str, Any]:
    r = g.c.post(f"{API}/tenants/buildings/{bid(g, building)}/link/replace")
    assert r.status_code == 200, r.text
    return r.json()["poster"]


def stale(g, building: str = "building") -> bool:
    return bool(link_view(g, building)["poster"]["stale"])


# ================================================================ the warning stays until the mark

def test_a_new_poster_does_not_clear_the_warning_until_a_manager_marks_the_posters_replaced(g):
    poster(g)
    after = replace(g)
    assert after["stale"] is True, "the posters made before carry the old code"
    new = poster(g)
    assert new["code"] == after["code"]
    assert stale(g) is True, "a new poster was made, but the old ones may still hang: the warning stays"
    poster_pdf(g)
    assert stale(g) is True, "nor does a PDF clear it"
    r = mark(g)
    assert r.status_code == 200, r.text
    assert r.json()["stale"] is False and r.json()["code"] == after["code"], "the answer is the poster line, without the warning"
    assert stale(g) is False, "marked: the warning is gone for every manager"
    poster(g)
    assert stale(g) is False, "a poster with the live code after the mark keeps it clear"


def test_a_cancelled_print_view_no_longer_clears_the_warning(g):
    """The review's case: the print route records a poster when the view opens, printed or not - the warning must not go with it."""
    poster(g)
    replace(g)
    for _ in range(3):
        poster(g)
    assert stale(g) is True


def test_a_replacement_after_the_mark_raises_the_warning_again(g):
    poster(g)
    replace(g)
    poster(g)
    assert mark(g).status_code == 200
    assert stale(g) is False
    replace(g)
    assert stale(g) is True, "the marked posters carry the code before this replacement"


def test_a_new_module_key_after_the_mark_raises_the_warning_again(g):
    from smplwise.services.tenants import gate_crypto

    poster(g)
    replace(g)
    assert mark(g).status_code == 200
    gate_crypto.replace_key(g.db, g.settings.data_dir)
    assert stale(g) is True, "every link changed, so did the poster code: the marked posters open nothing"


def test_no_poster_ever_made_means_no_warning(g):
    replace(g)
    assert stale(g) is False, "as before: nothing printed, nothing to warn about"


# ================================================================ the mark itself

def test_the_mark_carries_the_code_the_manager_saw(g):
    poster(g)
    old = link_view(g)["poster"]["code"]
    replace(g)
    r = mark(g, code=old)
    assert r.status_code == 409 and r.json()["code"] == "tenants_poster_code_changed", r.text
    assert mark_rows(g) == [] and stale(g) is True, "refused: nothing written, the warning stays"
    for bad in ("", "x" * 40):
        r = g.c.post(f"{API}/tenants/buildings/{bid(g)}/link/posters-replaced", json={"code": bad})
        assert r.status_code == 422, r.text
    r = g.c.post(f"{API}/tenants/buildings/{bid(g)}/link/posters-replaced", json={"code": link_view(g)["poster"]["code"], "extra": 1})
    assert r.status_code == 422, "an unknown field is refused"
    assert mark_rows(g) == []


def test_without_a_warning_a_mark_writes_nothing(g):
    poster(g)
    r = mark(g)
    assert r.status_code == 200 and r.json()["stale"] is False, r.text
    assert mark_rows(g) == [], "nothing to mark: no activity row, no audit row"
    assert g.rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'tenants.link.posters_replaced'")[0]["n"] == 0


def test_the_mark_is_logged_content_free_and_audited(g):
    first = poster(g)
    replace(g)
    live = link_view(g)["poster"]["code"]
    assert mark(g).status_code == 200
    rows = mark_rows(g)
    assert [json.loads(r["detail_json"]) for r in rows] == [{"poster": live}]
    assert rows[0]["building_id"] == bid(g) and rows[0]["actor_kind"] == "user"
    audits = g.rows("SELECT * FROM audit_log WHERE action = 'tenants.link.posters_replaced'")
    assert len(audits) == 1, "the mark goes to the installation's audit log too"
    for link in (first["url"].split("#", 1)[1], link_view(g)["url"].split("#", 1)[1]):
        assert link not in json.dumps(rows) and link not in json.dumps(audits)


def test_only_the_building_managers_mark(g):
    poster(g)
    replace(g)
    live = link_view(g)["poster"]["code"]
    committee = g.bind("ruth", "tenants_committee", "building", bid(g))
    other = g.bind("omer", "tenants_manager", "building", bid(g, "building_b"))
    assert mark(g, code=live, headers=committee).status_code == 403
    assert mark(g, code=live, headers=other).status_code == 404
    r = g.c.post(f"{API}/tenants/buildings/no-such-building/link/posters-replaced", json={"code": live})
    assert r.status_code == 404
    assert mark_rows(g) == [] and stale(g) is True, "refusals write nothing"
    manager = g.bind("mara", "tenants_manager", "building", bid(g))
    assert mark(g, code=live, headers=manager).status_code == 200
    assert stale(g) is False
    set_switch(g.db, "tenants.enabled", False)
    assert mark(g, code=live).status_code == 404, "module off: the uniform 404"


def test_another_buildings_mark_does_not_touch_the_warning(g):
    poster(g)
    replace(g)
    poster(g, "building_b")
    replace(g, "building_b")
    assert stale(g) is True and stale(g, "building_b") is True
    assert mark(g, "building_b").status_code == 200
    assert stale(g, "building_b") is False
    assert stale(g) is True, "B's mark is not A's"
    assert mark(g).status_code == 200
    replace(g, "building_b")
    assert stale(g) is False, "nor does B's new replacement raise A's"
