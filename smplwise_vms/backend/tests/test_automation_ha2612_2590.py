"""AUTOMATION-HA2612-2590 (Home Assistant 2026.12 capabilities plan, items 2 and 3).

Item 3 - new press kinds of a wall button: triple, quadruple and "release after hold" (ZHA / Zigbee buttons report them since Home Assistant
2026.12), and every other press trigger a device reports (`device_automation/trigger/list`) even when its words are in no known family: the
press is `other` and keeps the integration's own word, a button that is not numbered (`turn_on`, `dim_up`) keeps its own subtype. Stored
automations round-trip byte for byte. The bridge's closed schema accepts exactly what the add-on types (the drift rule of KAV079-295); while
the paired bridge is older than the one that knows the new words, a NEW such press is refused before anything is sent and an UNCHANGED stored
one rides in the `preserved` list, so an older bridge keeps accepting its save.

Item 2 - bulk delete of automations (`POST /automations/bulk-delete`) and "restore all" in the trash (`POST /automations/trash/restore-all`):
per item the single route's own rules (permission, audit, confirmation, rate) and one result per item; a refused item is reported, never
dropped silently."""
from __future__ import annotations

import copy

from automations_fixture import *  # noqa: F401,F403
from automations_fixture import autos_app  # noqa: F401
from automations_fixture import API, OMER, create_item, draft_of, get_item, item_by_name, rid
from bridge_loader import load

from smplwise.services import automation_ext as ext
from smplwise.services import automation_model as model
from smplwise.services import ha_bridge, ha_sync
from smplwise.services import wall_buttons as wb
from smplwise.services.automation_text import ModelContext

ON = ModelContext(wall_buttons=True)
NAMED = ModelContext(wall_buttons=True, device_name=lambda d: "מפסק סלון")
DEV = "dev_living_switch"


def zha(press: str = "remote_button_triple_press", sub: str = "button_1", **extra) -> dict:
    return {"trigger": "device", "device_id": DEV, "domain": "zha", "type": press, "subtype": sub, **extra}


def cfg_with(trigger: dict) -> dict:
    return {"id": "1", "alias": "מפסק סלון", "description": "", "mode": "single", "triggers": [trigger], "conditions": [],
            "actions": [{"action": "light.turn_on", "target": {"entity_id": ["light.living"]}}]}


# ================================================================ item 3: the press vocabulary (pure)

def test_triple_quadruple_and_release_are_known_presses_of_the_zha_family():
    assert wb.PRESSES == ("short", "double", "triple", "quadruple", "long", "release")
    for word, press in (("remote_button_triple_press", "triple"), ("remote_button_quadruple_press", "quadruple"), ("remote_button_long_release", "release")):
        b = model.parse_trigger(zha(word), NAMED)
        assert (b["kind"], b["type"], b["press"], b["button"]) == ("typed", "button", press, 1), word
    assert model.parse_trigger(zha("remote_button_triple_press"), NAMED)["sentence"] == "לחיצה משולשת על כפתור 1 · מפסק סלון"
    assert model.parse_trigger(zha("remote_button_quadruple_press"), NAMED)["sentence"] == "לחיצה מרובעת על כפתור 1 · מפסק סלון"
    assert model.parse_trigger(zha("remote_button_long_release"), NAMED)["sentence"] == "שחרור אחרי החזקה על כפתור 1 · מפסק סלון"
    b = model.parse_trigger(zha("remote_button_short_press", discovery_id="0x1_button_1"), ON)
    b["press"], b["button"] = "quadruple", 2
    out = model.emit_block(b, "trigger", ON)
    assert out["type"] == "remote_button_quadruple_press" and out["subtype"] == "button_2" and out["discovery_id"] == "0x1_button_1"
    b["press"] = "release"
    assert model.emit_block(b, "trigger", ON)["type"] == "remote_button_long_release"
    shelly = model.parse_trigger({"trigger": "device", "device_id": "s1", "domain": "shelly", "type": "single_push", "subtype": "button1"}, ON)
    shelly["press"] = "triple"
    assert model.emit_block(shelly, "trigger", ON)["type"] == "triple_push"


def test_a_press_the_family_does_not_have_is_refused():
    shelly = model.parse_trigger({"trigger": "device", "device_id": "s1", "domain": "shelly", "type": "single", "subtype": "button1"}, ON)
    d = {"alias": "x", "description": "", "mode": "single", "max": None, "triggers": [{**shelly, "press": "quadruple", "raw": None}], "conditions": [],
         "actions": [{"uid": "a", "kind": "typed", "type": "delay", "delay": {"minutes": 1}, "raw": None}]}
    assert "press_invalid" in {i["code"] for i in model.validate_draft("automation", d, wall_buttons=True)}


def test_any_other_press_the_device_reports_is_typed_with_its_own_word():
    for word, label in (("remote_button_short_release", "שחרור אחרי לחיצה קצרה"), ("initial_press", "תחילת לחיצה"), ("remote_button_quintuple_press", "לחיצה חמש פעמים"),
                        ("triple_tap_press", "triple_tap_press")):  # no label known: the raw word
        b = model.parse_trigger(zha(word), NAMED)
        assert (b["kind"], b["press"], b["ha_type"], b["button"]) == ("typed", "other", word, 1), word
        assert b["sentence"] == f"{label} על כפתור 1 · מפסק סלון", word
    cfg = cfg_with(zha("remote_button_short_release", id="rel", metadata={}))
    rd = model.config_to_draft("automation", copy.deepcopy(cfg), ON)
    assert model.dumps_exact(model.draft_to_config("automation", rd.draft, cfg, ON, item_id="1")) == model.dumps_exact(cfg), "unchanged: byte for byte"
    t = rd.draft["triggers"][0]
    t["button"] = 3
    out = model.draft_to_config("automation", rd.draft, cfg, ON, item_id="1")["triggers"][0]
    assert out["type"] == "remote_button_short_release" and out["subtype"] == "button_3" and out["id"] == "rel"


def test_a_named_button_keeps_its_own_subtype():
    b = model.parse_trigger(zha("remote_button_short_press", "turn_on"), NAMED)
    assert (b["kind"], b["press"], b["button"], b["ha_subtype"]) == ("typed", "short", None, "turn_on")
    assert b["sentence"] == "לחיצה קצרה על ״הדלקה״ · מפסק סלון"
    assert model.parse_trigger(zha("remote_button_short_press", "left_hand_key"), NAMED)["sentence"] == "לחיצה קצרה על ״left_hand_key״ · מפסק סלון"
    b["press"] = "long"
    out = model.emit_block(b, "trigger", ON)
    assert out["type"] == "remote_button_long_press" and out["subtype"] == "turn_on"
    cfg = cfg_with(zha("remote_button_double_press", "dim_up"))
    rd = model.config_to_draft("automation", copy.deepcopy(cfg), ON)
    assert model.dumps_exact(model.draft_to_config("automation", rd.draft, cfg, ON, item_id="1")) == model.dumps_exact(cfg)


def test_what_is_no_press_stays_locked():
    for raw in (zha("device_offline", "device_offline"),  # a device trigger, not a press
                zha(sub="button_99"),  # numbered, out of range
                zha(entity_id="sensor.x"),  # a key the typed block cannot hold
                zha(sub="{{ x }}"), zha(press="remote button"),  # not a word
                {"trigger": "device", "domain": "wall_switch", "device_id": "2f1c9a07", "type": "button_1_short", "id": "short"}):  # no subtype (the seed)
        assert model.parse_trigger(copy.deepcopy(raw), ON)["kind"] == "locked", raw
    assert model.parse_trigger(zha(), ModelContext())["kind"] == "locked", "the switch off: locked as before"


def test_buttons_from_the_trigger_list_offer_every_press_the_device_reports():
    triggers = [
        {"device_id": "d", "domain": "zha", "type": "remote_button_long_release", "subtype": "button_1", "platform": "device"},
        {"device_id": "d", "domain": "zha", "type": "remote_button_triple_press", "subtype": "button_1", "platform": "device"},
        {"device_id": "d", "domain": "zha", "type": "remote_button_short_press", "subtype": "button_1", "platform": "device"},
        {"device_id": "d", "domain": "zha", "type": "remote_button_short_release", "subtype": "button_1", "platform": "device"},
        {"device_id": "d", "domain": "zha", "type": "remote_button_quadruple_press", "subtype": "button_1", "platform": "device"},
        {"device_id": "d", "domain": "zha", "type": "remote_button_short_press", "subtype": "turn_on", "platform": "device"},
        {"device_id": "d", "domain": "zha", "type": "device_offline", "subtype": "device_offline", "platform": "device"},
    ]
    out = wb.buttons_from_triggers(triggers)
    assert [(b["button"], b["key"]) for b in out] == [(1, "1"), (None, "turn_on")]
    assert [(p["press"], p["ha_type"]) for p in out[0]["presses"]] == [
        ("short", "remote_button_short_press"), ("triple", "remote_button_triple_press"), ("quadruple", "remote_button_quadruple_press"),
        ("release", "remote_button_long_release"), ("other", "remote_button_short_release")]
    assert out[1]["presses"][0]["ha_subtype"] == "turn_on"


def test_the_bridge_accepts_exactly_what_the_add_on_types():
    bp = load("config_policy")
    assert bp.BUTTON_FAMILIES == wb.FAMILIES
    assert bp.LEGACY_BUTTON_FAMILIES == wb.LEGACY_FAMILIES
    for raw in (zha(), zha("remote_button_quadruple_press"), zha("remote_button_long_release"), zha("remote_button_short_release"), zha("initial_press", "1"),
                zha("remote_button_short_press", "turn_on"), zha("device_offline", "device_offline"), zha(sub="button_99"), zha(entity_id="x"), zha(sub="{{ x }}"),
                zha(press="remote button"), zha(id=3), zha(discovery_id="0x1"), zha(device_id=""), zha("btn_down", "button_1")):
        typed = model.parse_trigger(copy.deepcopy(raw), ON)["kind"] == "typed"
        assert bp.trigger_authorable(raw) is typed, raw


def test_an_unchanged_new_kind_press_rides_in_the_preserved_list_for_an_older_bridge():
    cfg = cfg_with(zha("remote_button_triple_press"))
    rd = model.config_to_draft("automation", copy.deepcopy(cfg), ON)
    assert rd.draft["triggers"][0]["kind"] == "typed"
    assert model.preserved_fingerprints(rd.draft) == [model.fingerprint_of(cfg["triggers"][0])], "bridge 0.10.11 does not know the word: kept as preserved"
    legacy = model.config_to_draft("automation", copy.deepcopy(cfg_with(zha("remote_button_double_press"))), ON)
    assert model.preserved_fingerprints(legacy.draft) == [], "a press the older bridge types is never in the list"
    assert wb.legacy_authorable(zha("remote_button_double_press")) and not wb.legacy_authorable(zha("remote_button_triple_press"))


# ================================================================ item 3 over the API

TRIGGERS = [
    {"platform": "device", "device_id": DEV, "domain": "zha", "type": "remote_button_short_press", "subtype": "button_1"},
    {"platform": "device", "device_id": DEV, "domain": "zha", "type": "remote_button_triple_press", "subtype": "button_1"},
    {"platform": "device", "device_id": DEV, "domain": "zha", "type": "remote_button_long_release", "subtype": "button_1"},
    {"platform": "device", "device_id": DEV, "domain": "zha", "type": "remote_button_short_release", "subtype": "button_1"},
]


def _switch(app, tr) -> None:
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO ha_devices(device_id, name, updated_at) VALUES (?, 'מפסק סלון', 't')", (DEV,))
        ha_sync.upsert_state(conn, {"entity_id": "event.living_switch_button_1", "state": "unknown", "attributes": {"device_class": "button", "friendly_name": "כפתור 1"}})
        conn.execute("UPDATE ha_entities SET device_id = ? WHERE entity_id = 'event.living_switch_button_1'", (DEV,))
    orig = tr.ws
    tr.ws = lambda t, **kw: {"success": True, "result": TRIGGERS} if t == "device_automation/trigger/list" else orig(t, **kw)


def _bridge_at(c, version: str) -> None:
    secret = c.get(f"{API}/ha/bridge/pairing").json()["pairing_code"]
    assert c.post(f"{API}/ha/bridge/ping", json=ha_bridge.sign(secret, {"version": version})).status_code == 200


def _button(press: str, ha_type: str, button: int | None = 1, sub: str = "button_1") -> dict:
    return {"uid": "b1", "kind": "typed", "type": "button", "device_id": DEV, "domain": "zha", "ha_type": ha_type, "ha_subtype": sub, "button": button, "press": press,
            "extra": {}, "raw": None, "sentence": ""}


def test_the_picker_offers_the_new_presses_and_a_new_one_needs_the_new_bridge(autos_app):
    app, s, c, fake, tr = autos_app
    _switch(app, tr)
    assert c.patch(f"{API}/settings", json={"automations.wall_buttons_editable": "true"}).status_code == 200
    btn = c.get(f"{API}/automations-ext/wall-buttons/{DEV}").json()
    assert [p["press"] for p in btn["buttons"][0]["presses"]] == ["short", "triple", "release", "other"]
    assert btn["buttons"][0]["key"] == "1"
    _bridge_at(c, "0.10.11")
    r = create_item(c, "automation", draft_of("משולשת", triggers=[_button("triple", "remote_button_triple_press")]))
    assert r.status_code == 422 and "bridge_too_old" in r.text, "bridge 0.10.11 would refuse the new word: said before anything is sent"
    r = create_item(c, "automation", draft_of("קצרה", triggers=[_button("short", "remote_button_short_press")]))
    assert r.status_code in (200, 201), "a press the older bridge knows still saves"
    _bridge_at(c, ext.BRIDGE_PRESS_REQUIRED)
    for name, blk, word in (("משולשת", _button("triple", "remote_button_triple_press"), "remote_button_triple_press"),
                            ("שחרור", _button("release", "remote_button_long_release"), "remote_button_long_release"),
                            ("אחרת", _button("other", "remote_button_short_release"), "remote_button_short_release")):
        r = create_item(c, "automation", draft_of(name, triggers=[blk]))
        assert r.status_code in (200, 201), r.text
        cfg = fake.automations[[a.get("alias") for a in fake.automations].index(name)]
        assert cfg["triggers"][0] == {"trigger": "device", "device_id": DEV, "domain": "zha", "type": word, "subtype": "button_1"}
        assert get_item(c, "automation", r.json()["item"]["id"]).json()["draft"]["triggers"][0]["press"] == blk["press"]

    class Fake(ext.Listener):
        def listen(self, triggers, timeout_s):
            return triggers[3]

    ext.set_listener(Fake())
    try:
        hit = c.post(f"{API}/automations-ext/wall-buttons/{DEV}/detect", json={}).json()
    finally:
        ext.set_listener(None)
    assert (hit["detected"], hit["button"], hit["press"], hit["ha_type"]) == (True, 1, "other", "remote_button_short_release")


# ================================================================ item 2: bulk delete and restore all

def _rows(c, *names: str) -> list[dict]:
    out = []
    for n in names:
        it = item_by_name(c, n)
        out.append({"kind": it["kind"], "id": it["id"], "base_revision": get_item(c, it["kind"], it["id"]).json()["revision"]})
    return out


def test_bulk_delete_moves_each_item_to_the_trash_and_reports_every_skip(autos_app):
    app, s, c, fake, tr = autos_app
    a = create_item(c, "automation", draft_of("ראשונה")).json()["item"]
    b = create_item(c, "automation", draft_of("שנייה")).json()["item"]
    yaml = item_by_name(c, "אוטומציה מקובץ תצורה")
    items = _rows(c, "ראשונה", "שנייה") + [{"kind": "automation", "id": yaml["id"], "base_revision": "x"}, {"kind": "automation", "id": "nope", "base_revision": "x"}]
    r = c.post(f"{API}/automations/bulk-delete", json={"items": items, "client_request_id": rid()})
    assert r.status_code == 409 and r.json()["code"] == "confirmation_required", "nothing happens without the explicit confirmation"
    assert item_by_name(c, "ראשונה")["id"] == a["id"]
    r = c.post(f"{API}/automations/bulk-delete", json={"items": items, "confirm": True, "client_request_id": rid()})
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["deleted"], body["skipped"]) == (2, 2)
    res = {x["id"]: x for x in body["results"]}
    assert res[a["id"]]["ok"] is True and res[a["id"]]["trash_id"].startswith("tr") and res[b["id"]]["ok"] is True
    assert res[yaml["id"]] == {"kind": "automation", "id": yaml["id"], "ok": False, "error": "not_editable", "message": res[yaml["id"]]["message"]} and res[yaml["id"]]["message"]
    assert res["nope"]["ok"] is False and res["nope"]["error"] == "item_not_found"
    trash = c.get(f"{API}/automations/trash").json()["items"]
    assert {t["name"] for t in trash} >= {"ראשונה", "שנייה"}
    with app.state.db.connection() as conn:
        rows = conn.execute("SELECT action, decision, reason, resource_id FROM audit_log WHERE action = 'automation.delete' ORDER BY rowid").fetchall()
    got = {(x["resource_id"], x["decision"]) for x in rows}
    assert {(f"automation:{a['id']}", "allowed"), (f"automation:{b['id']}", "allowed"), (f"automation:{yaml['id']}", "denied")} <= got, "each item audited like the single delete"
    assert [m["op"] for m in tr.bridge_calls if m["op"] == "delete"] == ["delete", "delete"]


def test_bulk_delete_is_refused_whole_without_the_manage_permission_and_is_capped(autos_app):
    app, s, c, fake, tr = autos_app
    items = _rows(c, "מזגן סלון בבוקר")
    r = c.post(f"{API}/automations/bulk-delete", json={"items": items, "confirm": True, "client_request_id": rid()}, headers=OMER)
    assert r.status_code == 403
    many = [{"kind": "automation", "id": f"i{n}", "base_revision": "x"} for n in range(26)]
    assert c.post(f"{API}/automations/bulk-delete", json={"items": many, "confirm": True, "client_request_id": rid()}).status_code == 422
    assert c.post(f"{API}/automations/bulk-delete", json={"items": [], "confirm": True, "client_request_id": rid()}).status_code == 422
    assert c.post(f"{API}/automations/bulk-delete", json={"items": items, "confirm": True, "client_request_id": rid(), "extra": 1}).status_code == 422


def test_bulk_delete_replays_and_restore_all_brings_them_back_switched_off(autos_app):
    app, s, c, fake, tr = autos_app
    create_item(c, "automation", draft_of("ראשונה"))
    create_item(c, "automation", draft_of("שנייה"))
    items = _rows(c, "ראשונה", "שנייה")
    crid = rid()
    first = c.post(f"{API}/automations/bulk-delete", json={"items": items, "confirm": True, "client_request_id": crid}).json()
    again = c.post(f"{API}/automations/bulk-delete", json={"items": items, "confirm": True, "client_request_id": crid}).json()
    assert [x["trash_id"] for x in again["results"]] == [x["trash_id"] for x in first["results"]], "a repeated request answers as the first"
    assert [m["op"] for m in tr.bridge_calls].count("delete") == 2
    ids = [x["trash_id"] for x in first["results"]] + ["trnope"]
    r = c.post(f"{API}/automations/trash/restore-all", json={"trash_ids": ids, "client_request_id": rid()})
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["restored"], body["skipped"]) == (2, 1)
    res = {x["trash_id"]: x for x in body["results"]}
    assert res["trnope"]["ok"] is False and res["trnope"]["error"] == "trash_not_found"
    for t in first["results"]:
        assert res[t["trash_id"]]["ok"] is True and res[t["trash_id"]]["restored_id"]
    assert item_by_name(c, "ראשונה")["state"] == "off" and item_by_name(c, "שנייה")["state"] == "off", "a restored automation comes back switched off"
    assert not [t for t in c.get(f"{API}/automations/trash").json()["items"] if t["name"] in ("ראשונה", "שנייה")]
    assert c.post(f"{API}/automations/trash/restore-all", json={"trash_ids": ids, "client_request_id": rid()}, headers=OMER).status_code == 403
    assert c.post(f"{API}/automations/trash/restore-all", json={"trash_ids": [], "client_request_id": rid()}).status_code == 422
