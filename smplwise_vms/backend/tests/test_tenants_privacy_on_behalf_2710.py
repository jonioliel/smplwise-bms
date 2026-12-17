"""TENANTS-PRIVACY-ON-BEHALF (docs/changes/TENANTS-PRIVACY-ON-BEHALF.md; design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9,
docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11): a manager records a privacy request (a copy or erasure) ON BEHALF of a resident
who has no access to the app or asked for help.

What is pinned here:
* permission - only a holder of `tenants.manage` on the card's building records one; a viewer, a committee member and a manager of
  another building are refused, the refusal is audited and nothing is written;
* transparency - the activity log (and the installation's audit log) says who recorded it, for whom and when, and that it was on the
  resident's behalf; the management's list names who recorded it; the resident's own page sees that it was recorded on their behalf by
  the management - never the staff member's name or id (the gate never names staff);
* no bypass - the request takes exactly the path of a request asked in the app: it opens and stays open (no pass closes it), the
  resident sees it in the app, the app's own ask returns the same request (one open request per card and kind), and it is carried out
  only by another manager;
* asking twice answers the open request and says so.

Every name, number and address here is invented (the 050-000-0xxx block and example.test hosts)."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import as_user
from tenants_gate_world import API, PHONE_A, build_gate, crid

UTC = dt.timezone.utc
DANA, ELI = "דנה לוי", "אלי מזרחי"


@pytest.fixture()
def g(settings, monkeypatch):
    from smplwise.services.tenants import privacy, retention

    world = build_gate(settings, monkeypatch)
    yield world
    privacy.INBOUND.reset()
    retention.EVERY.reset()


def _custom_role(g, role_id: str, permissions: list[str]) -> None:
    from smplwise.db import bump_permission_revision, now_iso

    with g.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                     (role_id, role_id, json.dumps(permissions), now_iso(), now_iso()))
        bump_permission_revision(conn)


def _record(g, who: str, kind: str, headers: dict | None = None):
    return g.c.post(f"{API}/tenants/privacy/requests", json={"card_id": g.cards[who]["id"], "kind": kind}, headers=headers)


def _listed(g, headers: dict | None = None) -> list[dict]:
    r = g.c.get(f"{API}/tenants/privacy/requests", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["requests"]


def _fulfil(g, req: dict, headers: dict | None = None, confirm: str | None = None):
    body = {"revision": req["revision"], **({"confirm": confirm} if confirm else {})}
    return g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json=body, headers=headers)


def _signed_in(g, phone: str = PHONE_A) -> dict:
    p = g.pair(phone)
    g.session(p)
    return p


def _manager(g, user: str = "noa") -> dict:
    """A manager of building A (the default user is the system administrator)."""
    return g.bind(user, "tenants_manager", "building", g.ids["building"])


def _user_id(username: str) -> str:
    """The developer identity of the tests: `dev-<username>` (support/apps.as_user)."""
    return f"dev-{username}"


# ================================================================ permission

def test_only_a_manager_of_the_cards_building_records_on_behalf_and_a_refusal_is_audited(g):
    _custom_role(g, "tenants_viewer_only", ["tenants.view"])
    viewer = g.bind("vered", "tenants_viewer_only", "building", g.ids["building"])
    committee = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    other = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    for who, headers in (("vered", viewer), ("kobi", committee), ("mara", other)):
        r = _record(g, DANA, "copy", headers)
        assert r.status_code in (403, 404), (who, r.status_code, r.text)
    # a viewer of the building is refused with the audited 403 (it may see the card, never act for the resident)
    assert _record(g, DANA, "erase", viewer).status_code == 403
    denied = g.rows("SELECT actor_username, action, resource_type, resource_id FROM audit_log WHERE decision = 'denied' AND action = 'tenants.manage'")
    assert {"actor_username": "vered", "action": "tenants.manage", "resource_type": "building", "resource_id": g.ids["building"]} in denied
    # nothing was written: no request, no activity row
    assert g.rows("SELECT id FROM tenant_privacy_requests") == []
    assert g.rows("SELECT id FROM tenant_activity WHERE action = 'privacy.requested'") == []
    # a manager of the card's building may
    assert _record(g, DANA, "copy", _manager(g)).status_code == 200


# ================================================================ transparency

def test_recording_on_behalf_is_logged_who_for_whom_and_when(g):
    noa = _manager(g)
    noa_id = _user_id("noa")
    before = dt.datetime.now(UTC).replace(microsecond=0) - dt.timedelta(seconds=1)
    r = _record(g, DANA, "erase", noa)
    after = dt.datetime.now(UTC) + dt.timedelta(seconds=1)
    assert r.status_code == 200, r.text
    log = g.rows("SELECT at, card_id, building_id, actor_kind, actor_ref, detail_json FROM tenant_activity WHERE action = 'privacy.requested'")
    assert len(log) == 1
    row = log[0]
    assert (row["card_id"], row["building_id"], row["actor_kind"], row["actor_ref"]) == (g.cards[DANA]["id"], g.ids["building"], "user", noa_id)
    assert json.loads(row["detail_json"]) == {"kind": "erase", "via": "management", "on_behalf": True}
    at = dt.datetime.strptime(row["at"][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=UTC)
    assert before <= at <= after
    audit = g.rows("SELECT actor_user_id, resource_type, resource_id, details_json FROM audit_log WHERE action = 'tenants.privacy.requested'")
    assert len(audit) == 1 and (audit[0]["actor_user_id"], audit[0]["resource_type"], audit[0]["resource_id"]) == (noa_id, "tenant_card", g.cards[DANA]["id"])
    assert json.loads(audit[0]["details_json"])["on_behalf"] is True
    # a request the resident asked in the app is not "on behalf"
    eli = _signed_in(g, "050-000-0102")
    assert g.post(eli, "/api/privacy", {"kind": "copy", "client_request_id": crid()}).status_code == 200
    mine = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'privacy.requested' AND card_id = ?", g.cards[ELI]["id"])
    assert json.loads(mine[0]["detail_json"]) == {"kind": "copy", "via": "app"}


def test_the_request_names_who_recorded_it_and_the_resident_sees_it_was_on_their_behalf(g):
    noa = _manager(g)
    req = _record(g, DANA, "copy", noa).json()["request"]
    assert req["via"] == "management" and req["asked_by_name"] == "noa"
    listed = {x["id"]: x for x in _listed(g)}
    assert listed[req["id"]]["asked_by_name"] == "noa", "another manager sees who recorded it"
    # the resident's own page: the request is marked as recorded on their behalf by the management - never the staff member
    p = _signed_in(g)
    answer = g.get(p, "/api/privacy")
    assert answer.status_code == 200, answer.text
    mine = answer.json()["requests"]
    assert [(x["kind"], x["state"], x["via"]) for x in mine] == [("copy", "open", "management")]
    assert "noa" not in answer.text and _user_id("noa") not in answer.text
    # a request asked in the app carries no recorder's name
    eli = _signed_in(g, "050-000-0102")
    g.post(eli, "/api/privacy", {"kind": "copy", "client_request_id": crid()})
    from_app = [x for x in _listed(g) if x["card"]["id"] == g.cards[ELI]["id"]][0]
    assert (from_app["via"], from_app["asked_by_name"]) == ("app", "")
    assert [x["via"] for x in g.get(eli, "/api/privacy").json()["requests"]] == ["app"]


def test_recording_again_answers_the_open_request_and_says_so(g):
    noa = _manager(g)
    first = _record(g, DANA, "copy", noa)
    assert first.status_code == 200 and first.json()["existing"] is False
    again = _record(g, DANA, "copy")
    assert again.status_code == 200 and again.json()["existing"] is True
    assert again.json()["request"]["id"] == first.json()["request"]["id"]
    assert again.json()["request"]["asked_by_name"] == "noa", "the open request keeps its recorder"
    assert len(g.rows("SELECT id FROM tenant_activity WHERE action = 'privacy.requested'")) == 1
    # the resident asked in the app first: the management's record answers that one, never a second
    p = _signed_in(g, "050-000-0102")
    g.post(p, "/api/privacy", {"kind": "erase", "client_request_id": crid()})
    over = _record(g, ELI, "erase", noa)
    assert over.status_code == 200 and over.json()["existing"] is True and over.json()["request"]["via"] == "app"


# ================================================================ no bypass: the same path as the app's own request

def test_a_request_recorded_on_behalf_takes_the_apps_path_and_never_closes_by_itself(g):
    from smplwise.services.tenants import retention

    noa = _manager(g)
    req = _record(g, DANA, "copy", noa).json()["request"]
    assert (req["state"], req["handled_at"], req["ready_until"]) == ("open", None, None)
    # no pass closes or deletes it, however late
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, dt.datetime.now(UTC) + dt.timedelta(days=3 * 365))
    assert g.rows("SELECT state, handled_at FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [{"state": "open", "handled_at": None}]
    # the resident sees it in the app; the app's own ask is the same request
    p = _signed_in(g)
    assert g.get(p, "/api/privacy/copy").status_code == 404, "not ready until another manager handles it"
    asked = g.post(p, "/api/privacy", {"kind": "copy", "client_request_id": crid()})
    assert asked.status_code == 200 and [x["id"] for x in asked.json()["requests"]] == [req["id"]]
    # the recorder cannot carry it out; another manager does, exactly as for a request from the app
    refused = _fulfil(g, req, noa)
    assert refused.status_code == 409 and refused.json()["code"] == "tenants_privacy_second_manager"
    done = _fulfil(g, req)
    assert done.status_code == 200 and done.json()["request"]["state"] == "ready"
    assert g.get(p, "/api/privacy").json()["copy_ready"] is True
    assert g.get(p, "/api/privacy/copy").status_code == 200


def test_an_erasure_recorded_on_behalf_waits_for_another_manager_and_its_typed_word(g):
    noa = _manager(g)
    req = _record(g, ELI, "erase", noa).json()["request"]
    assert _fulfil(g, req, noa, confirm="ERASE").status_code == 409
    assert _fulfil(g, req).status_code == 422, "the typed word is still needed"
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"] is None
    assert _fulfil(g, req, confirm="ERASE").status_code == 200
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"]
    # the erased person can no longer get a request recorded (the card is gone: the uniform not-found)
    assert _record(g, ELI, "copy", noa).status_code == 404
