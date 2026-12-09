"""AREA-CAMS-PAGING-2600 (owner 09.12: up to 128 camera cards in one area). The lead raises MAX_CAMERA_CARDS to 128 on its own
branch; this file checks every OTHER limit of the area layout that 128 camera cards meet, so a layout the editor builds is saved:
- the route's body cap (MAX_BODY): a worst-case 128-camera layout (60-character Hebrew titles, long Home Assistant camera ids,
  built-in cards with device tiles) is far above the old 64 KiB and must fit;
- the row cap (MAX_ROW): the phone layout stacks every card in one column - 128 cards of the default height reach row 4608;
- MAX_ITEMS (300) with 128 cameras, every built-in card and the most custom cards;
- the validation stays: one camera card more than MAX_CAMERA_CARDS, a body over MAX_BODY, a row over MAX_ROW are refused.

The camera cap is read from the module, at least 128 (monkeypatched until the lead's change is merged), so the file holds on both
sides of that merge."""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient
from test_devices import dev_app  # noqa: F401 - the HA structure fixture (floors, areas, entities)

from smplwise.routers import device_layouts as mod
from smplwise.services import devices as svc

URL = "/api/v1/devices/layouts"
CAMS = 128
TITLE = ("מצלמת כניסה ראשית לחניון התת קרקעי של הבניין המזרחי " * 2)[:60]
assert len(TITLE) == 60


@pytest.fixture()
def cap128(monkeypatch):
    monkeypatch.setattr(mod, "MAX_CAMERA_CARDS", max(CAMS, mod.MAX_CAMERA_CARDS))


def _put(c, variant, layout, revision=0):
    return c.put(f"{URL}/area/lobby", json={"variant": variant, "revision": revision, "layout": layout})


def _camera(i: int, x: int, y: int, w: int, h: int) -> dict:
    # every field the editor sends (screens/devices-camera-card.ts toLayoutItem) and the longest values the schema allows
    source = {"kind": "ha", "entity_id": "camera." + f"c{i:03d}_" + "x" * 190} if i % 2 else {"kind": "nvr", "recorder_id": "nvr-1", "channel": i % 256 + 1}
    return {"x": x, "y": y, "w": w, "h": h, "text": "md", "bg": None, "border": None, "title": f"{TITLE[:-3]}{i:03d}", "icon": None, "hidden": False,
            "hidden_entities": [], "camera": source, "profile": "auto"}


def _worst_desktop() -> dict:
    """Every built-in card with 60 tiles, then 128 camera cards four to a row (the editor's batch size, w 3 x h 24)."""
    items: dict[str, dict] = {}
    y = 0
    for cid in svc.CARD_IDS:
        tiles = {f"light.{cid}_tile_{n:03d}_{'y' * 40}": {"order": n, "span": 1, "size": "m", "hidden": False, "title": None} for n in range(60)}
        items[f"card:{cid}"] = {"x": 0, "y": y, "w": 12, "h": 30, "tiles": tiles}
        y += 32
    for i in range(CAMS):
        items[f"camera:c{i + 1}"] = _camera(i, (i % 4) * 3, y + (i // 4) * 26, 3, 24)
    return {"v": 3, "cols": 12, "items": items}


def _phone_of(desktop: dict) -> dict:
    """The derived phone layout (screens/devices-layout.ts derivePhone): one column, in reading order, at the desktop height."""
    items: dict[str, dict] = {}
    y = 0
    for k, it in sorted(desktop["items"].items(), key=lambda kv: (kv[1]["y"], kv[1]["x"])):
        items[k] = {**it, "x": 0, "w": 4, "y": y}
        if "tiles" in it:
            items[k]["tiles"] = {e: {**t, "span": 1} for e, t in it["tiles"].items()}
        y += it["h"] + 2
    return {"v": desktop["v"], "cols": 4, "items": items}


def test_a_worst_case_128_camera_layout_was_over_the_old_body_cap_and_now_saves_on_both_variants(dev_app, cap128):  # noqa: F811
    app, _ = dev_app
    c = TestClient(app)
    desk = _worst_desktop()
    body = json.dumps({"variant": "desktop", "revision": 0, "layout": desk}, ensure_ascii=False).encode()
    cams_only = json.dumps({k: v for k, v in desk["items"].items() if k.startswith("camera:")}, ensure_ascii=False).encode()
    assert len(cams_only) > 64 * 1024 * 0.8, len(cams_only)  # the cameras alone come close to the old cap
    assert len(body) > 64 * 1024, len(body)  # the whole layout was refused with 413 before
    assert len(body) < mod.MAX_BODY, (len(body), mod.MAX_BODY)
    r = _put(c, "desktop", desk)
    assert r.status_code == 200, r.text[:400]
    got = r.json()["desktop"]["layout"]["items"]
    assert sum(1 for k in got if k.startswith("camera:")) == CAMS
    # the phone layout: one column of every card (the default-height stack past the old MAX_ROW is the next test)
    phone = _phone_of(desk)
    r = _put(c, "phone", phone)
    assert r.status_code == 200, r.text[:400]
    assert r.json()["phone"]["layout"]["cols"] == 4


def test_128_cameras_of_the_default_size_stack_on_the_phone_inside_max_row(dev_app, cap128):  # noqa: F811
    """One at a time the editor adds a camera at w 6 x h 34 (screens/devices-camera-card.ts defaultSize): the phone stacks them."""
    app, _ = dev_app
    c = TestClient(app)
    items = {f"camera:c{i + 1}": _camera(i, 0, i * 36, 4, 34) for i in range(CAMS)}
    layout = {"v": 3, "cols": 4, "items": items}
    assert max(it["y"] for it in items.values()) == (CAMS - 1) * 36 > 4000
    r = _put(c, "phone", layout)
    assert r.status_code == 200, r.text[:400]


def test_max_items_holds_128_cameras_with_every_built_in_and_custom_card(dev_app, cap128):  # noqa: F811
    app, _ = dev_app
    c = TestClient(app)
    items: dict[str, dict] = {f"card:{cid}": {"x": 0, "y": n * 12, "w": 12, "h": 10} for n, cid in enumerate(svc.CARD_IDS)}
    y = len(svc.CARD_IDS) * 12
    for n in range(mod.MAX_CUSTOM_CARDS):
        items[f"card:c-{n:08d}"[:15]] = {"x": (n % 4) * 3, "y": y + (n // 4) * 12, "w": 3, "h": 10, "custom": {"type": "free", "entities": []}}
    y += (mod.MAX_CUSTOM_CARDS // 4 + 1) * 12
    for i in range(CAMS):
        items[f"camera:c{i + 1}"] = {"x": (i % 4) * 3, "y": y + (i // 4) * 26, "w": 3, "h": 24, "camera": {"kind": "nvr", "recorder_id": "nvr-1", "channel": i + 1}}
    assert len(items) <= mod.MAX_ITEMS
    r = _put(c, "desktop", {"v": 3, "cols": 12, "items": items})
    assert r.status_code == 200, r.text[:400]


def test_the_validation_stays(dev_app, cap128):  # noqa: F811
    app, _ = dev_app
    c = TestClient(app)
    cap = mod.MAX_CAMERA_CARDS
    over = {f"camera:c{i + 1}": {"x": (i % 4) * 3, "y": (i // 4) * 26, "w": 3, "h": 24, "camera": {"kind": "nvr", "recorder_id": "nvr-1", "channel": i % 256 + 1}} for i in range(cap + 1)}
    r = _put(c, "desktop", {"v": 3, "cols": 12, "items": over})
    assert r.status_code == 422 and f"at most {cap} camera cards" in r.text
    # a row past MAX_ROW and a body past MAX_BODY are still refused, and nothing was written
    far = {"camera:c1": {"x": 0, "y": mod.MAX_ROW + 1, "w": 3, "h": 24, "camera": {"kind": "nvr", "recorder_id": "nvr-1", "channel": 1}}}
    assert _put(c, "desktop", {"v": 3, "cols": 12, "items": far}).status_code == 422
    big = {"variant": "desktop", "revision": 0, "layout": {"v": 3, "cols": 12, "items": {}}, "pad": "x" * (mod.MAX_BODY + 1)}
    assert c.put(f"{URL}/area/lobby", content=json.dumps(big), headers={"Content-Type": "application/json"}).status_code == 413
    assert c.get(f"{URL}/area/lobby").json()["desktop"] is None


def test_the_limits_the_editor_relies_on():
    """The frontend's own row clamp is the server's MAX_ROW; MAX_ROW + MAX_SPAN_ROWS stays inside a browser's 10 000 grid lines."""
    from pathlib import Path

    src = (Path(__file__).resolve().parents[3] / "frontend/src/screens/devices-layout.ts").read_text(encoding="utf-8")
    assert f"const MAX_ROW = {mod.MAX_ROW};" in src
    assert mod.MAX_ROW + mod.MAX_SPAN_ROWS < 10_000
    assert mod.MAX_BODY >= 256 * 1024
