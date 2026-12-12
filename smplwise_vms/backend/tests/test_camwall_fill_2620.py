"""CAMWALL-FILL-2620 (owner 10.12, the wall "כל המצלמות" on a ~2000 px screen: "a lot of wasted space at the sides"; "cannot choose more
than 48 cameras on the screen").

ui.wall_fill_screen     true (default: "מילוי המסך באריחים" - the desktop wall's tiles take their whole grid cell, 4:3 to 21:9) | false
                        ("הצג את כל התמונה" - the 16:9 tiles of before)
media.wall_stills_above default 64 (was 48): the wall offers pages of 56 and 64 within the live budget; a stored value is kept as it is

Installation-wide like every wall setting: read by any signed-in user, written only with system.configure, audited as settings.update."""
from conftest import as_user, bind
from fastapi.testclient import TestClient
from support.audit import audit_details

from smplwise.main import create_app
from smplwise.routers.settings import DEFAULTS, SettingsPatch

URL = "/api/v1/settings"
KEY = "ui.wall_fill_screen"


def test_default_on_and_the_patch_alias():
    assert DEFAULTS[KEY] == "true"
    assert SettingsPatch.model_fields["ui_wall_fill_screen"].alias == KEY
    assert DEFAULTS["media.wall_stills_above"] == "0"  # CAMWALL-REDESIGN-2630 (owner decision 6): never (was 64)


def test_round_trip_refusals_and_audit(settings):
    with TestClient(create_app(settings)) as c:
        assert c.get(URL).json()["settings"][KEY] == "true"
        for value in ("false", "true", "false"):
            r = c.patch(URL, json={KEY: value})
            assert r.status_code == 200, r.text
            assert c.get(URL).json()["settings"][KEY] == value
        for value in ("", "on", "off", "TRUE", "1", "yes", "true ", 1, True, ["true"]):
            assert c.patch(URL, json={KEY: value}).status_code == 422, value
        assert c.get(URL).json()["settings"][KEY] == "false"
        rows = [d for d in audit_details(settings, "settings.update") if KEY in d]
        assert len(rows) == 3, rows


def test_read_by_a_viewer_written_only_with_system_configure(settings):
    with TestClient(create_app(settings)) as c:
        assert c.patch(URL, json={KEY: "false"}).status_code == 200
        bind(c, settings, "dana", "viewer", "installation", "*")
        assert c.get(URL, headers=as_user("dana")).json()["settings"][KEY] == "false"
        assert c.patch(URL, json={KEY: "true"}, headers=as_user("dana")).status_code == 403
        assert c.get(URL).json()["settings"][KEY] == "false"


def test_a_stored_stills_threshold_is_kept(settings):
    """The new default does not rewrite a value an administrator chose (48 stays 48)."""
    with TestClient(create_app(settings)) as c:
        assert int(c.get(URL).json()["settings"]["media.wall_stills_above"]) == 0  # CAMWALL-REDESIGN-2630
        assert c.patch(URL, json={"media.wall_stills_above": 48}).status_code == 200
        assert int(c.get(URL).json()["settings"]["media.wall_stills_above"]) == 48
