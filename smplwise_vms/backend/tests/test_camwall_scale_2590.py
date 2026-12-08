"""CAMWALL-SCALE-2590 (owner 08.12, a site with 62 cameras growing to 120+): the camera-wall settings of הגדרות › וידאו ומדיה.

media.wall_fit          cover (default: the picture fills the wall / kiosk tile, edges cropped) | contain (the whole frame, bands)
media.wall_mse_fallback true (default: an explicit WebRTC choice still moves to MSE on the wall / kiosk when WebRTC gives nothing) | false

Installation-wide: read by any signed-in user (every wall follows them), written only with system.configure, only the listed values."""
from conftest import as_user, bind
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
