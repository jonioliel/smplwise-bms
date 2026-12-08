"""CAMWALL-SCALE-2590 (owner 08.12, a site with 62 cameras growing to 120+): the camera-wall settings of הגדרות › וידאו ומדיה.

media.wall_fit          cover (default: the picture fills the wall / kiosk tile, edges cropped) | contain (the whole frame, bands)
media.wall_mse_fallback true (default: an explicit WebRTC choice still moves to MSE on the wall / kiosk when WebRTC gives nothing) | false

Installation-wide: read by any signed-in user (every wall follows them), written only with system.configure, only the listed values."""
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.routers.settings import DEFAULTS, SettingsPatch

URL = "/api/v1/settings"
KEYS = {
    "media.wall_fit": ("cover", ["contain", "cover"], ["", "fill", "Cover", "stretch", "cover "]),
    "media.wall_mse_fallback": ("true", ["false", "true"], ["", "on", "off", "TRUE", "1", "yes"]),
}


def test_defaults_and_patch_aliases():
    for key, (default, _ok, _bad) in KEYS.items():
        assert DEFAULTS[key] == default
        field = key.replace(".", "_")
        assert SettingsPatch.model_fields[field].alias == key


def test_fresh_installation_reads_the_defaults(settings):
    with TestClient(create_app(settings)) as c:
        s = c.get(URL).json()["settings"]
        for key, (default, _ok, _bad) in KEYS.items():
            assert s[key] == default, key


def test_round_trip_and_refusals(settings):
    with TestClient(create_app(settings)) as c:
        for key, (_default, ok, bad) in KEYS.items():
            for value in ok:
                r = c.patch(URL, json={key: value})
                assert r.status_code == 200, r.text
                assert c.get(URL).json()["settings"][key] == value
            for value in bad:
                assert c.patch(URL, json={key: value}).status_code == 422, (key, value)
            for value in (1, True, [ok[0]]):
                assert c.patch(URL, json={key: value}).status_code == 422, (key, value)
            assert c.get(URL).json()["settings"][key] == ok[-1]


def test_read_by_a_viewer_written_only_with_system_configure(settings):
    with TestClient(create_app(settings)) as c:
        assert c.patch(URL, json={"media.wall_fit": "contain", "media.wall_mse_fallback": "false"}).status_code == 200
        bind(c, settings, "dana", "viewer", "installation", "*")
        s = c.get(URL, headers=as_user("dana")).json()["settings"]
        assert s["media.wall_fit"] == "contain" and s["media.wall_mse_fallback"] == "false"
        assert c.patch(URL, json={"media.wall_fit": "cover"}, headers=as_user("dana")).status_code == 403
        assert c.get(URL).json()["settings"]["media.wall_fit"] == "contain"


# ---------- part 2: the page maximum, the per-page budget, the stills rule, the kiosk rotation; views and the area filter ----------

INTS = {  # key: (default, accepted, refused)
    "ui.wall_layout_max": (48, [4, 100, 48], [3, 101, 0]),
    "media.wall_live_per_page": (16, [1, 64, 16], [0, 65]),
    "media.wall_stills_above": (48, [0, 100, 48], [-1, 101]),
    "ui.kiosk_rotate_s": (0, [3600, 20, 0], [-1, 3601]),
    "ui.wall_count": (4, [100, 48, 4], [0, 101]),
    "ui.kiosk_cols": (3, [8, 3], [0, 9]),
    "ui.kiosk_rows": (2, [6, 2], [0, 7]),
}


def test_part2_numeric_settings_defaults_bounds_round_trip(settings):
    with TestClient(create_app(settings)) as c:
        s = c.get(URL).json()["settings"]
        for key, (default, ok, bad) in INTS.items():
            assert int(s[key]) == default, key
            for value in ok:
                r = c.patch(URL, json={key: value})
                assert r.status_code == 200, (key, value, r.text)
                assert int(c.get(URL).json()["settings"][key]) == value
            for value in bad:
                assert c.patch(URL, json={key: value}).status_code == 422, (key, value)
            assert int(c.get(URL).json()["settings"][key]) == ok[-1]


def _cams(c: TestClient, n: int) -> list[str]:
    return [c.post("/api/v1/cameras", json={"channel": i + 1, "alias": f"מצלמה {i + 1}"}).json()["id"] for i in range(n)]


def test_a_saved_view_holds_many_cameras_and_an_8x6_page(settings):
    with TestClient(create_app(settings)) as c:
        cams = _cams(c, 60)
        r = c.post("/api/v1/views", json={"name": "כל האתר", "cameras": cams, "cols": 8, "rows": 6, "kiosk": True})
        assert r.status_code == 201, r.text
        v = r.json()
        assert len(v["cameras"]) == 60 and v["cols"] == 8 and v["rows"] == 6
        # listed whole (the kiosk opens it by id and reads the cameras from here)
        listed = next(x for x in c.get("/api/v1/views").json()["views"] if x["id"] == v["id"])
        assert listed["cameras"] == cams
        for body in ({"cols": 9}, {"rows": 7}, {"cameras": [f"x{i}" for i in range(201)]}):
            assert c.post("/api/v1/views", json={"name": "x", "cameras": cams[:1], **body}).status_code == 422, body


def _anchor(c: TestClient, floor_id: str, cam: str) -> None:
    asset = c.post(f"/api/v1/floors/{floor_id}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    versions = c.get(f"/api/v1/floors/{floor_id}/plan-versions").json()["versions"]
    if not any(x.get("status") == "published" for x in versions):
        ver = c.post(f"/api/v1/floors/{floor_id}/plan-versions", json={"asset_id": asset["id"]}).json()
        assert c.post(f"/api/v1/plan-versions/{ver['id']}/publish").status_code == 200
    assert c.post(f"/api/v1/floors/{floor_id}/anchors", json={"resource_type": "camera", "resource_id": cam, "x": 0.3, "y": 0.3}).status_code == 201


def test_camera_list_names_the_floors_for_the_area_filter(settings):
    with TestClient(create_app(settings)) as c:
        ids = seed_tree(c)
        cams = _cams(c, 3)
        assert "floors" not in c.get("/api/v1/cameras").json()  # nothing placed yet: no area filter
        _anchor(c, ids["floor2"], cams[0])
        _anchor(c, ids["floor3"], cams[1])
        # a viewer of floor 2 only: the floor he reads, never the name of floor 3 (none of his cameras is there)
        bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
        mine = c.get("/api/v1/cameras", headers=as_user("ron")).json()
        assert [f["id"] for f in mine["floors"]] == [ids["floor2"]]
        assert [x["id"] for x in mine["cameras"]] == [cams[0]] and mine["cameras"][0]["floor_ids"] == [ids["floor2"]]
        # the installation reader: every floor, the upper one first; a camera on two floors names both, an unplaced one none
        _anchor(c, ids["floor2"], cams[1])
        body = c.get("/api/v1/cameras").json()
        assert [(f["id"], f["name"]) for f in body["floors"]] == [(ids["floor3"], "קומה 3"), (ids["floor2"], "קומה 2")]
        by_id = {x["id"]: x for x in body["cameras"]}
        assert by_id[cams[0]]["floor_ids"] == [ids["floor2"]]
        assert sorted(by_id[cams[1]]["floor_ids"]) == sorted([ids["floor2"], ids["floor3"]])
        assert "floor_ids" not in by_id[cams[2]]
