"""TENANTS-ANSWERS-B-2690 (docs/changes/TENANTS-ANSWERS-B-2690.md): the owner's answers of 16.12 on the structure editor and the import.

* Q23 (answer b): only the management and the system administrator edit the structure; the committee chairperson no longer does, and
  the setting that made the chairperson an editor is gone (a stored old value grants nothing).
* Q24 (answer b): the import also brings the WhatsApp consent, the marketing consent and the card's note. An imported consent passes
  the same check as one the management sets by hand and is recorded with the source "import" and the time of the import. A caller
  without card rights still imports floors and units only.
* Q25 (answer b): merging two units where both hold a card with the same phone number merges the duplicate card automatically - a
  setting, on by default, logged with both card ids; with the setting off the merge is refused as before.

Fakes only."""
from __future__ import annotations

import json

from test_tenants_import_2690 import API, HEADER, apply, by_row, csv_bytes, h, preview, put_settings, rows, turn_on, w  # noqa: F401

from smplwise.services.tenants import settings_doc as sd


def call(w, method: str, path: str, body=None, user: str | None = None):
    return getattr(w["c"], method)(f"{API}{path}", headers=h(user), **({"json": body} if body is not None else {}))


def ok(r, status: int = 200) -> dict:
    assert r.status_code == status, r.text
    return r.json()


def editor(w, user: str | None = None) -> dict:
    return ok(call(w, "get", f"/tenants/buildings/{w['ids']['building']}/structure/editor", user=user))


def add_unit(w, label: str, user: str | None = None, expect: int = 201) -> dict:
    r = call(w, "post", "/tenants/units", {"floor_id": w["ids"]["floor2"], "label": label}, user)
    assert r.status_code == expect, r.text
    return r.json()


def card(w, unit_id: str, name: str, phone: str | None = None, **extra) -> dict:
    body = {"unit_id": unit_id, "name": name, "role": "tenant", **({"phone": phone} if phone else {}), **extra}
    return ok(call(w, "post", "/tenants/cards", body), 201)["card"]


def store_old_chair_setting(w) -> None:
    """The settings document as an older version saved it, with the chairperson as a structure editor."""
    with w["db"].connection() as conn:
        raw = conn.execute("SELECT value FROM settings WHERE key = 'tenants.settings'").fetchone()
        doc = json.loads(raw[0]) if raw and raw[0] else {"revision": 0, "values": {}, "buildings": {}}
        doc.setdefault("values", {})["structure.editors"] = "management_and_chair"
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                     (json.dumps(doc),))


def merge(w, a: dict, b: dict, user: str | None = None, expect: int = 200) -> dict:
    r = call(w, "post", f"/tenants/units/{a['id']}/merge", {"revision": a["revision"], "into": b["id"], "into_revision": b["revision"]}, user)
    assert r.status_code == expect, r.text
    return r.json()


# ================================================================ Q23: the chairperson is no longer a structure editor

def test_the_chairperson_is_refused_even_with_the_old_setting_stored(w):
    turn_on(w)
    store_old_chair_setting(w)
    assert editor(w, "tali")["can_edit"] is False
    r = call(w, "post", "/tenants/units", {"floor_id": w["ids"]["floor2"], "label": "5"}, "tali")
    assert r.status_code == 403, r.text
    denied = rows(w, "SELECT decision FROM audit_log WHERE action = 'tenants.structure' AND decision = 'denied'")
    assert denied, "the refusal is the audited 403"
    assert rows(w, "SELECT id FROM tenant_units") == []
    assert editor(w, "mara")["can_edit"] is True and editor(w)["can_edit"] is True  # the management company and the system admin


def test_the_structure_editors_setting_no_longer_exists(w):
    turn_on(w)
    assert "structure.editors" not in sd.SCHEMA
    doc = ok(call(w, "get", "/tenants/settings"))
    assert "structure.editors" not in doc["values"] and all(r["key"] != "structure.editors" for r in doc["schema"])
    r = call(w, "put", "/tenants/settings", {"revision": doc["revision"], "values": {"structure.editors": "management_and_chair"}})
    assert r.status_code == 422, r.text


def test_the_chairperson_may_not_import_into_the_structure(w):
    turn_on(w)
    store_old_chair_setting(w)
    preview(w, csv_bytes([HEADER, "מבנה א,2,8,,,"]), user="tali", expect=403)


# ================================================================ Q24: the import brings consents and notes

CONSENT_HEADER = "קומה,דירה,שם,טלפון,הסכמה לוואטסאפ,הסכמה לשיווק,הערה"


def test_an_imported_consent_carries_the_source_import_and_the_import_time(w):
    turn_on(w)
    p = preview(w, csv_bytes([CONSENT_HEADER, "2,5,דנה כהן,050-1234567,כן,לא,מפתח אצל השכנה", "2,6,רון לוי,052-7654321,,,"]))
    fields = {c["header"]: c["field"] for c in p["columns"]}
    assert fields["הסכמה לוואטסאפ"] == "wa_consent" and fields["הסכמה לשיווק"] == "marketing_consent" and fields["הערה"] == "note"
    first = by_row(p)[2]
    assert first["errors"] == [] and sorted(first["sets"]) == ["marketing_consent", "note", "wa_consent"]
    assert p["totals"]["consents"] == 1 and p["totals"]["notes"] == 1
    before = rows(w, "SELECT strftime('%Y-%m-%dT%H:%M:%S', 'now') AS t")[0]["t"]
    apply(w, p["plan_id"])
    dana = rows(w, "SELECT * FROM tenant_cards WHERE name = 'דנה כהן'")[0]
    assert (dana["wa_consent"], dana["wa_consent_via"], dana["marketing_consent"]) == ("yes", "import", "no")
    assert dana["wa_consent_at"] and dana["wa_consent_at"][:19] >= before and dana["marketing_consent_at"]
    assert dana["wa_consent_notice"] is None, "the manual path records no notice version, so neither does the import"
    assert dana["note"] == "מפתח אצל השכנה"
    ron = rows(w, "SELECT * FROM tenant_cards WHERE name = 'רון לוי'")[0]
    assert (ron["wa_consent"], ron["wa_consent_via"], ron["wa_consent_at"]) == ("unknown", None, None)
    act = rows(w, "SELECT detail_json FROM tenant_activity WHERE action = 'consent.changed' AND card_id = ?", dana["id"])
    assert len(act) == 1 and json.loads(act[0]["detail_json"]) == {"from": "unknown", "to": "yes", "via": "import"}


def test_an_imported_consent_passes_the_same_check_as_a_manual_one(w):
    turn_on(w)
    p = preview(w, csv_bytes([CONSENT_HEADER, "2,5,דנה כהן,050-1234567,אולי,,", "2,6,רון לוי,052-7654321,,בטח,", "2,7,,,כן,,",
                              "2,8,נועה,054-1111111,,," + "א" * 201]))
    assert by_row(p)[2]["errors"] == ["consent_invalid"]
    assert by_row(p)[3]["errors"] == ["consent_invalid"]
    assert by_row(p)[4]["errors"] == ["name_missing"], "a consent belongs to a card"
    assert by_row(p)[5]["errors"] == ["cell_too_long"]


def test_a_reimport_updates_the_consent_and_the_note_and_an_empty_cell_changes_nothing(w):
    turn_on(w)
    apply(w, preview(w, csv_bytes([CONSENT_HEADER, "2,5,דנה כהן,050-1234567,כן,,ערב בלבד"]))["plan_id"])
    p = preview(w, csv_bytes([CONSENT_HEADER, "2,5,דנה כהן,050-1234567,לא,,"]))
    assert by_row(p)[2]["action"] == "update" and by_row(p)[2]["sets"] == ["wa_consent"]
    apply(w, p["plan_id"])
    dana = rows(w, "SELECT * FROM tenant_cards WHERE name = 'דנה כהן'")[0]
    assert (dana["wa_consent"], dana["wa_consent_via"], dana["note"]) == ("no", "import", "ערב בלבד")


def test_without_card_rights_the_import_still_brings_floors_and_units_only(w, monkeypatch):
    """A structure editor without `tenants.manage` (a narrower role than the built-in ones): a row with a consent or a note is refused
    like a row with a name, and a row with a floor and a unit only is imported."""
    from smplwise.services.tenants.access import Viewer
    from smplwise.services.tenants.model import MANAGE

    turn_on(w)
    real = Viewer.holds

    def holds(self, permission, building_id):
        if permission == MANAGE and str(self.principal.user_id).endswith("mara"):
            return False
        return real(self, permission, building_id)

    monkeypatch.setattr(Viewer, "holds", holds)
    p = preview(w, csv_bytes(["קומה,דירה,הסכמה לוואטסאפ,הערה", "2,5,כן,", "2,6,,הערה", "2,7,,"]), user="mara")
    assert by_row(p)[2]["errors"] == ["cards_not_allowed"] and by_row(p)[3]["errors"] == ["cards_not_allowed"]
    assert by_row(p)[4]["action"] == "create" and p["can_apply"] is True
    done = apply(w, p["plan_id"], user="mara")
    assert done["totals"]["units_new"] == 1 and rows(w, "SELECT id FROM tenant_cards") == []


# ================================================================ Q25: merging two units with the same phone number on both

def test_the_merge_setting_is_on_by_default_and_merges_the_duplicate_card(w):
    turn_on(w)
    assert sd.SCHEMA["structure.merge_duplicates"].default is True
    a = add_unit(w, "5")["unit"]
    b = add_unit(w, "6")["unit"]
    dup = card(w, a["id"], "דנה כהן", "050-1234567", note="מפתח אצל השכנה")
    other = card(w, a["id"], "רון לוי", "052-7654321")
    keep = card(w, b["id"], "דנה כהן-לוי", "050-1234567")
    a, b = (ok(call(w, "get", f"/tenants/units/{x['id']}/cards"))["unit"] for x in (a, b))
    out = merge(w, a, b)
    assert out["moved"] == 1 and out["merged"] == 1
    live = rows(w, "SELECT id, unit_id, note FROM tenant_cards WHERE removed_at IS NULL ORDER BY name")
    assert {r["id"] for r in live} == {keep["id"], other["id"]} and all(r["unit_id"] == b["id"] for r in live)
    assert rows(w, "SELECT note FROM tenant_cards WHERE id = ?", keep["id"])[0]["note"] == "מפתח אצל השכנה", "a blank field is filled"
    assert rows(w, "SELECT removed_at FROM tenant_cards WHERE id = ?", dup["id"])[0]["removed_at"]
    act = rows(w, "SELECT card_id, detail_json FROM tenant_activity WHERE action = 'card.merged'")
    assert len(act) == 1 and act[0]["card_id"] == dup["id"] and json.loads(act[0]["detail_json"])["into"] == keep["id"]
    logged = rows(w, "SELECT details_json FROM audit_log WHERE action = 'tenants.card.merged'")
    assert len(logged) == 1 and json.loads(logged[0]["details_json"]) == {"from_card": dup["id"], "into_card": keep["id"], "unit": b["id"]}
    assert "050" not in logged[0]["details_json"]


def test_with_the_setting_off_the_merge_is_refused_as_before(w):
    turn_on(w)
    put_settings(w, {"structure.merge_duplicates": False})
    a = add_unit(w, "5")["unit"]
    b = add_unit(w, "6")["unit"]
    dup = card(w, a["id"], "דנה כהן", "050-1234567")
    card(w, b["id"], "דנה כהן-לוי", "050-1234567")
    a, b = (ok(call(w, "get", f"/tenants/units/{x['id']}/cards"))["unit"] for x in (a, b))
    out = merge(w, a, b, expect=409)
    assert out["code"] == "tenants_move_phone_taken" and out["details"]["card"] == dup["id"]
    assert rows(w, "SELECT unit_id, removed_at FROM tenant_cards WHERE id = ?", dup["id"])[0] == {"unit_id": a["id"], "removed_at": None}
    assert rows(w, "SELECT deleted_at FROM tenant_units WHERE id = ?", a["id"])[0]["deleted_at"] is None
    assert rows(w, "SELECT id FROM tenant_activity WHERE action = 'card.merged'") == []
