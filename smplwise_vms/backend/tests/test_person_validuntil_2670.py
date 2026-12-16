"""PERSON-VALIDUNTIL-2670: the lab (2.64.1, 15.12) logged `response contract drift in AccessControlPeoplePersonEditorPerson:
valid_until: string_type` - the access-control people editor answered a person whose `valid_until` is null, and the response model said
"always a string". The answer went out unchanged (production falls back to the route's dict); under SW_WIRE_STRICT=1 (the backend tests)
each payload below was refused before the fix.

Null is a legitimate value, not a missing one: WisKey keeps no end date for a permanent person (a staff member: only a visitor or a
contractor needs one - `guest_responsible_required` / `invalid_validity`), the add-on's own draft says "valid_from / valid_until both null
= permanent" (services/access_control_core.PersonData, frontend api/intercom.ts), and the projection blanks the validity when WisKey
withholds the access fields (`project_person`, R3-03). The models were written from recorded test answers where every person had an end
date (tests/fixtures/wiskey_rc37/people_directory.json: all five 2027-01-01), so `valid_until` came out as a required string - while
`valid_from`, null in the same samples, came out as `Any`. WIRE-DRIFT-2550 fixed the same field in the read models; the editor and the
write answers carry the same projection and were missed.

The same pattern (a person's validity date that WisKey may leave empty, declared a required string) was searched for in every wire model;
what the real projections prove nullable is covered here:
1. the editor projection (GET .../editor, PUT update, archive / unarchive / active / temporary cancel / cards / photo) - `valid_until`;
2. the access diagnostics: the scenario's person label and its observed timing readback, the compare label, the lifecycle row of a
   person without a credential - `valid_until` (and the readback's other empty fields, the same "no readback" payload)."""
from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user
from intercom_station_scope import station_scope  # noqa: F401 - a fixture used by `wx`
from test_intercom_writes_s11 import env, rev, wx  # noqa: F401 - `wx`: the app against the stateful fake WisKey

from smplwise.services import intercom_authority as ia
from smplwise.services import intercom_writes as iw
from smplwise.services import wiskey_access_diag as diag
from smplwise.wire import access_control_diag as D
from smplwise.wire import access_control_people as P
from smplwise.wire import access_control_writes as Wr

HERE = Path(__file__).resolve().parent
RC37 = HERE / "fixtures" / "wiskey_rc37"
API = "/api/v1/intercom"


@pytest.fixture(autouse=True)
def _strict(monkeypatch):
    monkeypatch.setenv("SW_WIRE_STRICT", "1")  # drift raises (conftest sets it too; explicit here because the test is about it)


def _fixture(name: str) -> Any:
    return json.loads((RC37 / name).read_text(encoding="utf-8"))


class _Admin:
    """A writer who holds everything at the sensitive level (the editor view's field rules, no database)."""

    def unrestricted(self, permission: str) -> bool:
        return True

    def station(self, permission: str, station_id: Any) -> bool:
        return True

    def employee_no_for(self, level: str) -> bool:
        return True


EDITOR_PERSON_MODELS = (
    P.AccessControlPeoplePersonEditorPerson,  # GET /intercom/people/{id}/editor (the lab's model)
    P.AccessControlPeoplePersonCreatePerson,  # POST /intercom/people (already nullable: the guard)
    P.AccessControlPeoplePersonUpdatePerson,  # PUT /intercom/people/{id}
    Wr.AccessControlWritesPersonArchivePerson,  # archive, active, cards add
    Wr.AccessControlWritesPersonUnarchivePerson,  # unarchive, temporary cancel, cards remove
    Wr.AccessControlWritesPersonPhotoSetPerson,  # PUT photo
)


def _editor(raw_patch: dict[str, Any]) -> dict[str, Any]:
    """A WisKey person record (rc37, with the S11 keys: category, responsible person, purpose - the record the stateful fake answers
    `users/get` with) through the editor projection and the sensitive-level view, as every route above builds it."""
    raw = {**copy.deepcopy(_fixture("people_directory.json")[0]), **raw_patch}
    view = iw.view_editor_person(_Admin(), iw.project_editor(raw), ia.SENSITIVE)  # type: ignore[arg-type]
    assert view is not None
    return view


# ---------------------------------------------------------------- 1. the editor projection


@pytest.mark.parametrize("model", EDITOR_PERSON_MODELS, ids=lambda m: m.__name__)
def test_a_permanent_person_without_an_end_date_validates(model):
    """The lab case: a staff member WisKey keeps without an end date (`valid_from` and `valid_until` both null = permanent)."""
    view = _editor({"valid_from": None, "valid_until": None})
    assert view["valid_until"] is None and view["valid_from"] is None
    model.model_validate(view)


@pytest.mark.parametrize("model", EDITOR_PERSON_MODELS, ids=lambda m: m.__name__)
def test_a_person_whose_access_fields_are_withheld_validates(model):
    """R3-03: WisKey marks the access fields withheld for a restricted caller - the projection shows the validity as null ("not shown")."""
    view = _editor({"redacted_fields": ["access"], "operator_editable": True})
    assert view["valid_until"] is None and view["access_known"] is False
    model.model_validate(view)


@pytest.mark.parametrize("model", EDITOR_PERSON_MODELS, ids=lambda m: m.__name__)
def test_a_person_with_an_end_date_still_validates(model):
    view = _editor({})
    assert view["valid_until"] == "2027-01-01T00:00:00+00:00"
    model.model_validate(view)


def _permanent(fake: Any, user_id: str) -> None:
    assert fake.directory is not None
    person = next(p for p in fake.directory if p["id"] == user_id)
    person["valid_from"] = None
    person["valid_until"] = None


def test_the_editor_route_answers_a_permanent_person(wx):  # noqa: F811
    """End to end against the stateful fake WisKey: the editor read and the update of a person without an end date answer 200 under the
    strict contract (before the fix: the response model refused `valid_until: null`)."""
    fake, c, _s = wx
    _permanent(fake, "u4")
    r = c.get(f"{API}/people/u4/editor", headers=as_user("root"))
    assert r.status_code == 200, r.text
    assert r.json()["person"]["valid_until"] is None and r.json()["person"]["valid_from"] is None
    r = c.put(f"{API}/people/u4", json=env(data={"display_name": "Noa"}, revision=rev(fake, "u4")), headers=as_user("root"))
    assert r.status_code == 200, r.text
    assert r.json()["person"]["display_name"] == "Noa" and r.json()["person"]["valid_until"] is None


def test_the_write_routes_answer_a_permanent_person(wx):  # noqa: F811
    """Archive, restore and switch on carry the same projection: each answers 200 for a person without an end date."""
    fake, c, _s = wx
    _permanent(fake, "u4")
    root = as_user("root")
    for path, body in (("archive", {"confirmed": True}), ("unarchive", {"confirmed": True}), ("active", {"active": True})):
        r = c.post(f"{API}/people/u4/{path}", json=env(revision=rev(fake, "u4"), **body), headers=root)
        assert r.status_code == 200, (path, r.text)
        assert r.json()["person"]["valid_until"] is None, path


# ---------------------------------------------------------------- 2. the access diagnostics


def _label(valid_until: Any) -> dict[str, Any]:
    return {"kind": "person", "id": "u1", "name": "Dana", "active": True, "archived": False, "valid_from": None, "valid_until": valid_until, "timing_mode": "ha"}


def _side() -> dict[str, Any]:
    return {"granted": True, "configured": True, "source": "inherited", "groups": [{"id": "staff", "name": "Staff"}], "override": None, "sources_known": True}


def _compare(valid_until: Any) -> dict[str, Any]:
    """rc.10's `users/access_compare` answer, the person compared with themselves (as tests/test_wiskey_access_diag.py's fake)."""
    return {"left": _label(valid_until), "right": _label(valid_until), "summary": {"shared": 1, "left_only": 0, "right_only": 0, "neither": 0},
            "rows": [{"station_id": "entry-a", "station_name": "Main gate", "lock_id": 1, "relation": "shared", "left": _side(), "right": _side()}],
            "read_only": True, "scope": "caller_projected", "physical_result": "not_verified"}


def _scenario(timing: dict[str, Any], last_sync_at: Any) -> dict[str, Any]:
    return {"read_only": True, "person_revision": 4, "station_id": "entry-a", "lock_id": 1, "at": "2026-12-15T12:00:00+00:00",
            "desired": {"allowed": True, "reason": "allowed", "timing_mode": "ha", "draft_ignored": False},
            "observed": {"source": "cached_sync_metadata", "sync_state": "pending", "last_sync_at": last_sync_at, "revision_matches": False, "timing": timing},
            "station_status": "online", "physical_result": "not_verified"}


NO_READBACK = {"status": "unavailable", "mode": None, "checked_at": None, "valid_from": None, "valid_until": None, "interval_contains_target": None}
PERMANENT_READBACK = {"status": "historical", "mode": "ha", "checked_at": "2026-12-15T11:00:00+00:00", "valid_from": None, "valid_until": None,
                      "interval_contains_target": True}


def test_the_compare_label_of_a_permanent_person_validates():
    out = diag.project_compare(_compare(None))
    assert out["left"]["valid_until"] is None
    D.AccessControlDiagDiagCompareCompareLeft.model_validate(out["left"])
    D.AccessControlDiagDiagCompareCompareLeft.model_validate(diag.project_compare(_compare("2027-01-01T00:00:00+00:00"))["left"])


@pytest.mark.parametrize("timing", [NO_READBACK, PERMANENT_READBACK], ids=["no-readback", "permanent-readback"])
def test_the_scenario_of_a_permanent_person_validates(timing):
    """The person label (no end date) and the observed readback: a station never synced (`last_sync_at` null) has no readback at all
    (`unavailable`: no mode, no time, no window); a permanent person's readback has no window either (rc37 `timing_readbacks`)."""
    out = diag.project_scenario_pair({"scenario": _scenario(timing, None), "source": _compare(None)})
    assert out["person"]["valid_until"] is None and out["observed"]["timing"]["valid_until"] is None and out["observed"]["last_sync_at"] is None
    D.AccessControlDiagDiagScenarioScenario.model_validate(out)


def test_the_scenario_with_a_full_readback_still_validates():
    timing = {"status": "historical", "mode": "ha", "checked_at": "2026-12-15T11:00:00+00:00", "valid_from": "2026-12-15T06:00:00+02:00",
              "valid_until": "2026-12-15T17:00:00+02:00", "interval_contains_target": True}
    out = diag.project_scenario_pair({"scenario": _scenario(timing, "2026-12-15T11:00:00+00:00"), "source": _compare("2027-01-01T00:00:00+00:00")})
    D.AccessControlDiagDiagScenarioScenario.model_validate(out)


def _lifecycle(without: list[dict[str, Any]]) -> dict[str, Any]:
    return {"format": "hikvision_intercom.identity_lifecycle", "generated_at": "2026-12-15T09:00:00+00:00", "warning_days": 14,
            "summary": {"total": 1, "active": 1, "scheduled": 0, "expired": 0, "expiring": 0, "without_credentials": len(without), "duplicate_groups": 0,
                        "duplicate_users": 0},
            "expirations": [], "duplicates": [], "without_credentials": without,
            "temporary_access": {"summary": {"total": 0, "active": 0, "upcoming": 0, "expired": 0, "inactive": 0, "expiring": 0}, "users": []},
            "truncated": {"expirations": False, "duplicates": False, "without_credentials": False, "temporary_access": False}}


def test_the_lifecycle_row_of_a_permanent_person_without_a_credential_validates():
    """`without_credentials` lists ACTIVE people of every category: a staff member there has no end date."""
    row = {"id": "u2", "display_name": "Yossi", "employee_no": "1002", "access_category": "staff", "active": True, "valid_from": None, "valid_until": None,
           "assignment_count": 1}
    out = diag.project_lifecycle(_lifecycle([row]), employee_no=True, credentials=True)
    [projected] = out["without_credentials"]
    assert projected["valid_until"] is None
    D.AccessControlDiagDiagLifecycleLifecycleWithoutCredential.model_validate(projected)


def test_the_diagnostic_client_reads_the_same_nullability():
    """The screens already read these as nullable (frontend api/access-diag.ts, api/intercom.ts): the fix aligns the server's models with
    them, so the compile-time comparison (api/wire-fit.ts) has nothing new to report."""
    root = HERE.parents[2] / "frontend" / "src" / "api"
    diag_ts = (root / "access-diag.ts").read_text(encoding="utf-8")
    assert "valid_until: string | null" in diag_ts and "last_sync_at: string | null" in diag_ts
    assert "checked_at: string | null; valid_from: string | null; valid_until: string | null" in diag_ts
    assert "valid_until: string | null" in (root / "intercom.ts").read_text(encoding="utf-8")
