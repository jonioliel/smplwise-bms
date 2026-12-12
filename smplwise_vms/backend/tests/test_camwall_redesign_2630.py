"""CAMWALL-REDESIGN-2630 (owner approved the round-2 camera-wall mockup on 10.12; private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md).

ui.wall_mode            grid (default) | focus ("מוקד") | floors (the operator wall, a band per floor) - the mode a device opens with
ui.wall_tree            true (default: the area tree is a side panel on a wide screen) | false (the area dropdown only)
ui.wall_event_marks     minutes a camera event marks its tile: 0 (off) | 5 | 15 (default) | 30 | 60
ui.wall_arrival_badge   issue (default: the "how the video arrives" badge only on a problem) | always
ui.wall_count           0 (new default: by the screen, 42 / 30 / 12) | 1-100
ui.wall_layout_max      100 (was 48)
media.wall_stills_above 0 (was 64: a large page is no longer stills only)

Installation-wide like every wall setting: read by any signed-in user, written only with system.configure, audited as settings.update."""
from conftest import as_user, bind
from fastapi.testclient import TestClient
from support.audit import audit_details

from smplwise.main import create_app
from smplwise.routers.settings import DEFAULTS, SettingsPatch

URL = "/api/v1/settings"

TEXT = {  # key: (default, accepted, refused)
    "ui.wall_mode": ("grid", ["focus", "floors", "grid"], ["", "list", "Grid", "focus ", 1, True, ["grid"]]),
    "ui.wall_tree": ("true", ["false", "true"], ["", "on", "1", "TRUE", True, 1]),
    "ui.wall_arrival_badge": ("issue", ["always", "issue"], ["", "never", "ISSUE", 0, False]),
}


def test_defaults_and_aliases():
    for key, (default, _, _) in TEXT.items():
        assert DEFAULTS[key] == default, key
        assert SettingsPatch.model_fields[key.replace(".", "_")].alias == key
    assert DEFAULTS["ui.wall_event_marks"] == "15"
    assert SettingsPatch.model_fields["ui_wall_event_marks"].alias == "ui.wall_event_marks"
    assert DEFAULTS["ui.wall_count"] == "0"
    assert DEFAULTS["ui.wall_layout_max"] == "100"
    assert DEFAULTS["media.wall_stills_above"] == "0"


def test_text_settings_round_trip_refusals_and_audit(settings):
    with TestClient(create_app(settings)) as c:
        for key, (default, ok, bad) in TEXT.items():
            assert c.get(URL).json()["settings"][key] == default, key
            for value in ok:
                r = c.patch(URL, json={key: value})
                assert r.status_code == 200, (key, value, r.text)
                assert c.get(URL).json()["settings"][key] == value
            for value in bad:
                assert c.patch(URL, json={key: value}).status_code == 422, (key, value)
            assert c.get(URL).json()["settings"][key] == ok[-1]
            assert len([d for d in audit_details(settings, "settings.update") if key in d]) == len(ok), key


def test_event_marks_minutes(settings):
    with TestClient(create_app(settings)) as c:
        assert int(c.get(URL).json()["settings"]["ui.wall_event_marks"]) == 15
        for value in (0, 5, 30, 60, 15):
            assert c.patch(URL, json={"ui.wall_event_marks": value}).status_code == 200, value
            assert int(c.get(URL).json()["settings"]["ui.wall_event_marks"]) == value
        for value in (-1, 1, 10, 61, 120, "x"):
            assert c.patch(URL, json={"ui.wall_event_marks": value}).status_code == 422, value
        assert int(c.get(URL).json()["settings"]["ui.wall_event_marks"]) == 15


def test_read_by_a_viewer_written_only_with_system_configure(settings):
    with TestClient(create_app(settings)) as c:
        assert c.patch(URL, json={"ui.wall_mode": "focus", "ui.wall_tree": "false", "ui.wall_event_marks": 0}).status_code == 200
        bind(c, settings, "dana", "viewer", "installation", "*")
        s = c.get(URL, headers=as_user("dana")).json()["settings"]
        assert s["ui.wall_mode"] == "focus" and s["ui.wall_tree"] == "false" and int(s["ui.wall_event_marks"]) == 0
        assert c.patch(URL, json={"ui.wall_mode": "grid"}, headers=as_user("dana")).status_code == 403
        assert c.get(URL).json()["settings"]["ui.wall_mode"] == "focus"


def test_a_stored_count_and_maximum_are_kept(settings):
    """The new defaults do not rewrite a value an administrator chose."""
    with TestClient(create_app(settings)) as c:
        assert c.patch(URL, json={"ui.wall_count": 16, "ui.wall_layout_max": 48, "media.wall_stills_above": 64}).status_code == 200
        s = c.get(URL).json()["settings"]
        assert int(s["ui.wall_count"]) == 16 and int(s["ui.wall_layout_max"]) == 48 and int(s["media.wall_stills_above"]) == 64
