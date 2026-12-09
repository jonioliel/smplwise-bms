"""I18N-NAMES-KEYWORDS-2600: the re-check of I18N-DEFAULT-NAMES-2490 at 2.59 (owner Q15 = translate at creation). The one server-made
default name that came after the 2.49 inventory: a camera added from an ONVIF discovery scan (ONVIF-CLIENT-2500,
`POST /cameras/discovery/scans/{id}/add`) with no typed name and a device that told neither its manufacturer nor its model is named
`<"Camera"> - <last octet>` in the adding person's interface language (`ui.lang`). Hebrew stays byte-identical, a name the person typed
or the device's own manufacturer / model is kept as it is, and a camera already stored keeps its name when the language changes.

Reuses the fake ONVIF network and the go2rtc fake of tests/test_onvif_client_2500.py (no real network)."""
from __future__ import annotations

from types import SimpleNamespace

import test_onvif_client_2500 as onvif

from smplwise.services import default_names as dn
from smplwise.services.camera_discovery import service as svc

env = onvif.env  # the shared fixture (fake ONVIF network, fake go2rtc)
add, scan_and_identify, DISCOVERY = onvif.add, onvif.scan_and_identify, onvif.API

HEBREW = range(0x0590, 0x0600)


def _has_hebrew(text: str) -> bool:
    return any(ord(ch) in HEBREW for ch in text)


def _lang(c, lang: str) -> None:
    r = c.put("/api/v1/me/prefs", json={"ui.lang": lang})
    assert r.status_code == 200 and r.json()["prefs"]["ui.lang"] == lang, r.text


def _aliases(env) -> dict[str, str]:
    with env.db.connection(mode="read") as conn:
        return {r["id"]: r["alias"] for r in conn.execute("SELECT id, alias FROM cameras").fetchall()}


def _anonymous(env, job: dict, did: str) -> None:
    """The device told neither its manufacturer nor its model (some cameras answer GetDeviceInformation with empty fields)."""
    dev = env.m._jobs[job["id"]].devices[did]
    dev.manufacturer, dev.model = None, None


# ---------------------------------------------------------------- the catalogue and the name rule

def test_the_catalogue_entry_keeps_the_old_hebrew_word_and_has_english():
    assert dn.TEXTS["camera.discovered"] == {"he": "מצלמה", "en": "Camera"}
    assert not _has_hebrew(dn.name("camera.discovered", "en"))
    assert dn.name("camera.discovered", "fr") == "מצלמה"  # a language that is not offered: Hebrew


def test_the_default_name_is_made_in_the_given_language():
    bare = SimpleNamespace(address="10.77.0.73", manufacturer=None, model=None)
    assert svc.Manager._name(bare, None) == "מצלמה - 73"  # no language given: Hebrew, as before
    assert svc.Manager._name(bare, "", "he") == "מצלמה - 73"
    assert svc.Manager._name(bare, "  ", "en") == "Camera - 73"
    # the device's own words and a typed name are data, never translated
    told = SimpleNamespace(address="10.77.0.73", manufacturer="Dahua", model="IPC-HDW2431T")
    assert svc.Manager._name(told, None, "en") == "Dahua IPC-HDW2431T - 73"
    assert svc.Manager._name(bare, " חניה ", "en") == "חניה"


# ---------------------------------------------------------------- through the add route

def test_an_english_user_adds_an_unnamed_camera_named_in_english(env):
    _lang(env.c, "en")
    job, got = scan_and_identify(env)
    did = got["10.77.0.72"]["id"]
    _anonymous(env, job, did)
    r = add(env, job, [{"device_id": did}])
    assert r.status_code == 200, r.text
    cam = r.json()["added"][0]["camera_id"]
    assert _aliases(env)[cam] == "Camera - 72"


def test_a_hebrew_user_keeps_the_hebrew_default_and_a_stored_name_is_never_rewritten(env):
    job, got = scan_and_identify(env)  # no stored ui.lang: Hebrew
    he_did, en_did = got["10.77.0.72"]["id"], got["10.77.0.71"]["id"]
    _anonymous(env, job, he_did)
    he_cam = add(env, job, [{"device_id": he_did}]).json()["added"][0]["camera_id"]
    assert _aliases(env)[he_cam] == "מצלמה - 72"
    _lang(env.c, "en")
    _anonymous(env, job, en_did)
    en_cam = add(env, job, [{"device_id": en_did}]).json()["added"][0]["camera_id"]
    names = _aliases(env)
    assert names[en_cam] == "Camera - 71"
    assert names[he_cam] == "מצלמה - 72"  # made once, at creation: the language switch does not touch it
    assert env.c.get(f"{DISCOVERY}/scans/{job['id']}").status_code == 200
