"""SMALL-FINDINGS-2790 item 1: a save answers a person whose fields are withheld.

The editor projection shows a withheld field as null ("not shown", never the blank that stands in its place), and it is the same projection
in the read of the editor and in the answer of every save. Two things withhold a field: the access system (`redacted_fields`, or a marker that
cannot be read) and the caller's own level (a people manager without the sensitive fields; the employee number, when the administrator made it
sensitive). Every declared answer that carries a person allows what the projection can hold.

Nothing here contacts a device, a station, Home Assistant or WisKey: the stateful fake (tests/fake_wiskey.py) answers."""
from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user
from intercom_station_scope import station_scope  # noqa: F401 - a fixture used by `wx`
from test_intercom_writes_s11 import API, env, person, post, rev, wx  # noqa: F401 - `wx`: the app against the stateful fake WisKey

from smplwise.services import intercom_authority as ia
from smplwise.services import intercom_writes as iw
from smplwise.wire import access_control_capture as C
from smplwise.wire import access_control_people as P
from smplwise.wire import access_control_writes as Wr

RECORD = json.loads((Path(__file__).resolve().parent / "fixtures" / "wiskey_rc37" / "people_directory.json").read_text(encoding="utf-8"))[0]

MODELS = (
    P.AccessControlPeoplePersonEditorPerson,  # GET /intercom/people/{id}/editor
    P.AccessControlPeoplePersonCreatePerson,  # POST /intercom/people
    P.AccessControlPeoplePersonUpdatePerson,  # PUT /intercom/people/{id}
    Wr.AccessControlWritesPersonArchivePerson,  # archive, active, cards add
    Wr.AccessControlWritesPersonUnarchivePerson,  # unarchive, temporary cancel, cards remove
    Wr.AccessControlWritesPersonPhotoSetPerson,  # PUT photo
    C.AccessControlCaptureCardCaptureConfirmPerson,  # a card read at a station, confirmed
)


@pytest.fixture(autouse=True)
def _strict(monkeypatch):
    monkeypatch.setenv("SW_WIRE_STRICT", "1")  # a drift raises (conftest sets it too; explicit here because the test is about it)


class _Caller:
    """A writer on every station, at the sensitive level or below it."""

    def __init__(self, sensitive: bool, employee_no: bool = True) -> None:
        self.sensitive, self.employee_no = sensitive, employee_no

    def unrestricted(self, permission: str) -> bool:
        return self.sensitive or permission != ia.PEOPLE_SENSITIVE

    def station(self, permission: str, station_id: Any) -> bool:
        return self.sensitive or permission != ia.PEOPLE_SENSITIVE

    def employee_no_for(self, level: str) -> bool:
        return self.employee_no


def _shown(caller: _Caller, **patch: Any) -> dict[str, Any]:
    raw = {**copy.deepcopy(RECORD), "phone": "050-0000000", "photo_configured": True, **patch}
    view = iw.view_editor_person(caller, iw.project_editor(raw))  # type: ignore[arg-type]
    assert view is not None
    return view


ALL = _Caller(sensitive=True)
CASES: dict[str, tuple[dict[str, Any], tuple[str, ...]]] = {
    "the phone is withheld": (_shown(ALL, redacted_fields=["phone"], operator_editable=True), ("phone",)),
    "the credentials are withheld": (_shown(ALL, redacted_fields=["credentials"], operator_editable=True), ("pin_configured",)),
    "the photo is withheld": (_shown(ALL, redacted_fields=["photo"], operator_editable=True), ("photo_configured",)),
    "the marker cannot be read": (_shown(ALL, redacted_fields="phone"), ("phone", "pin_configured", "photo_configured", "redacted_fields")),
    "a caller without the sensitive fields": (_shown(_Caller(sensitive=False)), iw.EDITOR_SENSITIVE_KEYS),
    "and the employee number is sensitive": (_shown(_Caller(sensitive=False, employee_no=False)), (*iw.EDITOR_SENSITIVE_KEYS, "employee_no")),
}


@pytest.mark.parametrize("case", CASES)
@pytest.mark.parametrize("model", MODELS, ids=lambda m: m.__name__)
def test_a_person_with_withheld_fields_fits_every_declared_answer(model, case):
    view, withheld = CASES[case]
    assert [k for k in withheld if view[k] is not None] == [], "the projection shows a withheld field as null"
    model.model_validate(view)


@pytest.mark.parametrize("model", MODELS, ids=lambda m: m.__name__)
def test_a_person_shown_in_full_still_fits(model):
    view = _shown(ALL)
    assert view["phone"] == "050-0000000" and view["photo_configured"] is True and isinstance(view["cards"], list)
    model.model_validate(view)


@pytest.mark.parametrize("hide_number", [False, True], ids=["employee number shown", "employee number sensitive"])
def test_a_manager_without_the_sensitive_fields_saves_and_is_answered(wx, hide_number):  # noqa: F811
    """End to end: nina manages the people of one station and does not see their sensitive fields. Each save is carried out and answered."""
    fake, c, _s = wx
    if hide_number:
        r = c.patch("/api/v1/settings", json={ia.EMPLOYEE_NO_SENSITIVE: "true"}, headers=as_user("root"))
        assert r.status_code == 200, r.text
    calls: list[tuple[str, str, dict[str, Any]]] = [
        ("u6", "active", {"active": False}),
        ("u6", "archive", {"confirmed": True}),
        ("u6", "unarchive", {"confirmed": True}),
        ("u7", "temporary-cancel", {"confirmed": True, "reason_code": "visit_completed"}),
    ]
    answers = {f"{user} {path}": post(c, f"/people/{user}/{path}", "nina", revision=rev(fake, user), **body) for user, path, body in calls}
    answers["u6 save"] = c.put(f"{API}/people/u6", json=env(data={"display_name": "Gal B"}, revision=rev(fake, "u6")), headers=as_user("nina"))
    assert {k: r.status_code for k, r in answers.items()} == dict.fromkeys(answers, 200)
    for name, r in answers.items():
        shown = r.json()["person"]
        assert {k: shown[k] for k in iw.EDITOR_SENSITIVE_KEYS} == dict.fromkeys(iw.EDITOR_SENSITIVE_KEYS), name
        assert (shown["employee_no"] is None) is hide_number, name


def test_a_save_on_a_person_the_access_system_withholds_fields_of_is_answered(wx):  # noqa: F811
    fake, c, _s = wx
    record = person(fake, "u6")
    assert record is not None
    record["redacted_fields"] = ["credentials", "phone", "photo"]
    r = post(c, "/people/u6/active", "root", revision=rev(fake, "u6"), active=False)
    assert r.status_code == 200, r.text
    shown = r.json()["person"]
    assert (shown["phone"], shown["pin_configured"], shown["photo_configured"]) == (None, None, None) and shown["active"] is False
