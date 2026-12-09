"""LOGO-INSTALLER-2590 (owner 2026-12-08): the installer (white-label) logo has its own placement and its own screens.

`brand.wl.placement` = with_company (default, the behaviour before 2.59) | with_product, `brand.wl.screens` = all (default) | signin_home.
Covers: defaults for an existing installation, validation, audit, the public view (`/brand/public`, `/me.brand`) carrying both only while
the profile is on, a corrupt stored value reading as the default, and the customer pack (version 2 carries both, a version 1 pack is still
accepted and leaves them as they are, a bad value refuses the whole pack)."""
from __future__ import annotations

import dataclasses
import io
import json
import zipfile

from conftest import as_user, bind
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.services import white_label as wl


def _zip(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for n, d in files.items():
            z.writestr(n, d)
    return buf.getvalue()


def _pack(c, doc: dict) -> object:
    raw = _zip({wl.PROFILE_NAME: json.dumps(doc, ensure_ascii=False).encode("utf-8")})
    return c.post("/api/v1/brand/white-label/pack", files={"file": ("pack.zip", raw, "application/zip")})


def _doc(**over) -> dict:
    doc = {"schema": wl.SCHEMA, "version": 2, "name": "מתקין", "contact": "03-1", "accent": "teal", "logos": {}}
    doc.update(over)
    return doc


def _audit(app, action: str) -> list[dict]:
    with app.state.db.connection() as conn:
        rows = conn.execute("SELECT details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,)).fetchall()
    return [json.loads(r[0] or "{}") for r in rows]


def test_defaults_keep_the_behaviour_before_2590(settings):
    with TestClient(create_app(settings)) as c:
        full = c.get("/api/v1/brand/white-label").json()
        assert (full["placement"], full["screens"]) == ("with_company", "all")
        assert c.get("/api/v1/brand/public").json()["installer"] == {"enabled": False}
        c.put("/api/v1/brand/white-label", json={"enabled": True, "name": "מתקין"})
        pub = c.get("/api/v1/brand/public").json()["installer"]
        assert (pub["placement"], pub["screens"]) == ("with_company", "all")


def test_put_validates_and_stores_both_choices(settings):
    with TestClient(create_app(settings)) as c:
        for bad in ({"placement": "left"}, {"placement": ""}, {"placement": 1}, {"placement": "WITH_PRODUCT"}, {"screens": "home"},
                    {"screens": "signin"}, {"screens": True}, {"screens": "x" * 41}):
            r = c.put("/api/v1/brand/white-label", json=bad)
            assert r.status_code == 422, bad
        assert c.get("/api/v1/brand/white-label").json()["placement"] == "with_company", "a refused value writes nothing"
        ok = c.put("/api/v1/brand/white-label", json={"placement": "with_product", "screens": "signin_home"})
        assert ok.status_code == 200, ok.text
        assert (ok.json()["placement"], ok.json()["screens"]) == ("with_product", "signin_home")
        back = c.put("/api/v1/brand/white-label", json={"placement": "with_company", "screens": "all"}).json()
        assert (back["placement"], back["screens"]) == ("with_company", "all")


def test_the_error_names_the_field_in_hebrew(settings):
    with TestClient(create_app(settings)) as c:
        r = c.put("/api/v1/brand/white-label", json={"screens": "nope"})
        assert r.status_code == 422
        assert "מסכים שבהם הלוגו מוצג" in r.text
        r = c.put("/api/v1/brand/white-label", json={"placement": "nope"})
        assert "מיקום הלוגו" in r.text


def test_change_is_audited_with_the_new_value(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        c.put("/api/v1/brand/white-label", json={"placement": "with_product"})
        c.put("/api/v1/brand/white-label", json={"screens": "signin_home", "name": "מתקין"})
        rows = _audit(app, "brand.installer.update")
        assert rows[-2] == {"keys": ["brand.wl.placement"], "placement": "with_product"}
        assert rows[-1] == {"keys": ["brand.wl.name", "brand.wl.screens"], "screens": "signin_home"}


def test_only_system_configure_may_change_them(settings):
    with TestClient(create_app(settings)) as c:
        bind(c, settings, "sami", "site_admin", "installation", "*")
        r = c.put("/api/v1/brand/white-label", json={"placement": "with_product"}, headers=as_user("sami"))
        assert r.status_code == 403
        assert c.get("/api/v1/brand/white-label").json()["placement"] == "with_company"


def test_public_view_and_me_carry_both_only_while_on(settings):
    with TestClient(create_app(settings)) as c:
        c.put("/api/v1/brand/white-label", json={"name": "מתקין", "placement": "with_product", "screens": "signin_home"})
        assert c.get("/api/v1/brand/public").json()["installer"] == {"enabled": False}, "switched off: nothing of the profile leaves Settings"
        assert c.get("/api/v1/me").json()["brand"]["installer"] == {"enabled": False}
        c.put("/api/v1/brand/white-label", json={"enabled": True})
        for inst in (c.get("/api/v1/brand/public").json()["installer"], c.get("/api/v1/me").json()["brand"]["installer"],
                     c.get("/api/v1/brand").json()["installer"]):
            assert (inst["placement"], inst["screens"]) == ("with_product", "signin_home")


def test_a_corrupt_stored_value_reads_as_the_default(settings):
    app = create_app(settings)
    with TestClient(app) as c:
        with app.state.db.connection() as conn:
            for key, value in (("brand.wl.placement", "sideways"), ("brand.wl.screens", "<b>")):
                conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))
        full = c.get("/api/v1/brand/white-label").json()
        assert (full["placement"], full["screens"]) == ("with_company", "all")


def test_pack_round_trip_carries_both(settings, tmp_path):
    with TestClient(create_app(settings)) as c:
        c.put("/api/v1/brand/white-label", json={"name": "מתקין", "placement": "with_product", "screens": "signin_home", "enabled": True})
        raw = c.get("/api/v1/brand/white-label/pack").content
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        doc = json.loads(z.read(wl.PROFILE_NAME))
        readme = z.read(wl.README_NAME).decode("utf-8")
    assert doc["version"] == 2 and doc["placement"] == "with_product" and doc["screens"] == "signin_home"
    assert "באילו מסכים" in readme
    other = dataclasses.replace(settings, data_dir=tmp_path / "other")
    app2 = create_app(other)
    with TestClient(app2) as c2:
        r = c2.post("/api/v1/brand/white-label/pack", files={"file": ("p.zip", raw, "application/zip")})
        assert r.status_code == 200, r.text
        v = r.json()
        assert (v["placement"], v["screens"], v["enabled"]) == ("with_product", "signin_home", False)
        imp = _audit(app2, "brand.installer.pack.import")[-1]
        assert (imp["placement"], imp["screens"]) == ("with_product", "signin_home")


def test_a_version_1_pack_is_accepted_and_leaves_both_as_they_are(settings):
    with TestClient(create_app(settings)) as c:
        c.put("/api/v1/brand/white-label", json={"placement": "with_product", "screens": "signin_home"})
        # a pack exported before 2.59: version 1, no placement, no screens
        r = _pack(c, {"schema": wl.SCHEMA, "version": 1, "name": "ישן", "contact": "", "accent": "default", "logos": {}})
        assert r.status_code == 200, r.text
        v = r.json()
        assert v["name"] == "ישן" and (v["placement"], v["screens"]) == ("with_product", "signin_home")
        # a version 1 pack never applies them, even when it carries them
        r = _pack(c, _doc(version=1, placement="with_company", screens="all"))
        assert r.status_code == 200 and (r.json()["placement"], r.json()["screens"]) == ("with_product", "signin_home")


def test_a_version_2_pack_without_them_keeps_the_installation_values(settings):
    with TestClient(create_app(settings)) as c:
        c.put("/api/v1/brand/white-label", json={"screens": "signin_home"})
        r = _pack(c, _doc(placement="with_product"))
        assert r.status_code == 200, r.text
        assert (r.json()["placement"], r.json()["screens"]) == ("with_product", "signin_home")


def test_a_bad_value_refuses_the_whole_pack(settings):
    with TestClient(create_app(settings)) as c:
        for bad in (_doc(placement="left"), _doc(screens="every"), _doc(screens=None), _doc(placement=["with_product"]), _doc(version=True),
                    _doc(version="2"), _doc(version=0)):
            r = _pack(c, bad)
            assert r.status_code == 422 and "brand_pack_invalid" in r.text, bad
        v = c.get("/api/v1/brand/white-label").json()
        assert v["name"] == "" and (v["placement"], v["screens"]) == ("with_company", "all"), "a refused pack writes nothing"


def test_parse_pack_reports_what_it_would_apply():
    v2 = wl.parse_pack(_zip({wl.PROFILE_NAME: json.dumps(_doc(placement="with_product", screens="all")).encode()}))
    assert (v2.placement, v2.screens) == ("with_product", "all")
    v1 = wl.parse_pack(_zip({wl.PROFILE_NAME: json.dumps(_doc(version=1)).encode()}))
    assert (v1.placement, v1.screens) == (None, None)
