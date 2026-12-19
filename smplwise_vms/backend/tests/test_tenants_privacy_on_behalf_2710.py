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

Round 2 (review REVIEW_TENANTS_PRIVACY_ON_BEHALF_2710, lead decisions):
* M2 - the manager's word that the resident asked (`attested: true`) and how (`channel`: in_person / phone / written) are required and
  kept in the activity row and the audit row; anything else is 422 and nothing is written;
* L1 is pinned in the residents' page evidence; L2 - two records at once: the one that did not write says `existing`; L3 - an empty
  user id never records and never passes the "another manager" rule; L4 - the recorder reads "display name (username)" and a purged
  account is no longer named; L6 - the exact answer per role; note 8 - the recorder may decline what they recorded;
* the review's missing cases: a removed card, a card of a deleted unit or building, extra fields, the system administrator and an
  installation manager as recorders, the resident's copy, another building's list, a card that moved, a new number (P7 withdraws the
  request - the review expected it to go on; recorded in the change note), and the module off.

Round 2, the owner's decision on M1 (17.12, option a, with settings): an erasure recorded on the resident's behalf waits
`privacy.behalf_erase_wait_days` (default 7, 0-30) before any manager may carry it out - 409 `tenants_privacy_on_hold` before, never
by itself after; a copy never waits. The resident gets a notice through the module's existing ways (WhatsApp when it may reach them,
the residents' page when a phone is paired) - never a staff name; no way at all is logged and shown to the management. The resident
may answer "I did not ask for it" while it is open (the gate: only their own request); the management sees "the resident cancelled".
Both settings are the system administrator's and every change is audited. Time is set by the test (`privacy._now`), never slept.

Round 3 (re-review REVIEW_TENANTS_PRIVACY_ON_BEHALF_2710_R2, lead decisions):
* M1 - an open erasure recorded on the resident's behalf before 0253 (an upgrade, or a restored archive made before it) waits 7 days from
  then, `notice: none`; a copy and the resident's own request are left as they were;
* M2 - fixed limits (code, not settings): at most 3 records on the resident's behalf per card and kind in 30 days (409
  `tenants_privacy_behalf_limit`); none of that kind for 30 days after the resident said "I did not ask for it" (409
  `tenants_privacy_resident_cancelled`; the resident may still ask in the app); at most one WhatsApp notice on the resident's behalf per
  card in 24 hours - a held one is logged (`..._limited`);
* L1 the page notice is "posted on the page" (`page`), never "read"; L2 a WhatsApp notice is `..._queued` until its sending is confirmed
  (`..._sent` / `..._failed`; an unknown outcome stays queued); L3 an early attempt to carry it out is logged and audited
  (`privacy.erase_held`); L6 a wait shortened after the request was recorded does not shorten it;
* the re-review's 13 missing cases (marked "re-review case N").

Every name, number and address here is invented (the 050-000-0xxx block and example.test hosts)."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, PREFIX, build_gate, crid, set_switch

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


def _body(g, who: str, kind: str, channel: str = "phone", **extra) -> dict:
    """The record's body: the card, the kind, the manager's word that the resident asked (M2) and how it reached the management."""
    return {"card_id": g.cards[who]["id"], "kind": kind, "attested": True, "channel": channel, **extra}


def _record(g, who: str, kind: str, headers: dict | None = None, channel: str = "phone"):
    return g.c.post(f"{API}/tenants/privacy/requests", json=_body(g, who, kind, channel), headers=headers)


def _decline(g, req: dict, headers: dict | None = None, reason: str = "not_verified"):
    return g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/decline", json={"revision": req["revision"], "reason": reason}, headers=headers)


def _requests(g) -> list[dict]:
    return g.rows("SELECT id, card_id, kind, state, via, asked_by FROM tenant_privacy_requests ORDER BY created_at, id")


def _logged(g, action: str = "privacy.requested") -> list[dict]:
    return g.rows("SELECT actor_ref, card_id, detail_json FROM tenant_activity WHERE action = ? ORDER BY id", action)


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


T0 = dt.datetime(2026, 12, 17, 8, 0, tzinfo=UTC)


def _at(monkeypatch, when: dt.datetime) -> None:
    """The module's clock for the resident's wait (privacy._now): set by the test, never slept."""
    from smplwise.services.tenants import privacy

    monkeypatch.setattr(privacy, "_now", lambda: when)


def _wait_days(g, days: int) -> None:
    g.put_settings(values={"privacy.behalf_erase_wait_days": days})


def _whatsapp_reaches(g, monkeypatch, who: str) -> None:
    """The card agreed to WhatsApp and a number is mapped to the residents' messages (the fake sends it)."""
    from smplwise.services.tenants import wa

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id = ?", (g.cards[who]["id"],))
    monkeypatch.setattr(wa, "estimate", lambda conn, count, **kw: {"count": int(count), "mapped": True, "minutes": int(count)})


def _not_requested(g, p: dict, req: dict):
    return g.post(p, "/api/privacy/not-requested", {"request_id": req["id"], "client_request_id": crid()})


def _user_id(username: str) -> str:
    """The developer identity of the tests: `dev-<username>` (support/apps.as_user)."""
    return f"dev-{username}"


# ================================================================ permission

def test_only_a_manager_of_the_cards_building_records_on_behalf_and_a_refusal_is_audited(g):
    _custom_role(g, "tenants_viewer_only", ["tenants.view"])
    viewer = g.bind("vered", "tenants_viewer_only", "building", g.ids["building"])
    committee = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    other = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    # review L6: the exact answer per role - a viewer and a committee member of the building see the card and get the audited 403;
    # a manager of another building gets the uniform 404, the very answer of a card that does not exist (no card is confirmed to exist)
    for who, headers, status in (("vered", viewer, 403), ("kobi", committee, 403), ("mara", other, 404)):
        r = _record(g, DANA, "copy", headers)
        assert r.status_code == status, (who, r.status_code, r.text)
    assert _record(g, DANA, "erase", viewer).status_code == 403
    denied = g.rows("SELECT actor_username, action, resource_type, resource_id FROM audit_log WHERE decision = 'denied' AND action = 'tenants.manage'")
    for who in ("vered", "kobi"):
        assert {"actor_username": who, "action": "tenants.manage", "resource_type": "building", "resource_id": g.ids["building"]} in denied, who
    assert not [d for d in denied if d["actor_username"] == "mara"], "the uniform 404 is not a refusal: it says nothing"
    foreign = _record(g, DANA, "copy", other).json()
    missing = g.c.post(f"{API}/tenants/privacy/requests", json={**_body(g, DANA, "copy"), "card_id": "0123456789abcdef"}, headers=other).json()
    assert {k: v for k, v in foreign.items() if k != "correlation_id"} == {k: v for k, v in missing.items() if k != "correlation_id"}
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
    # M2: the manager's word that the resident asked, and how it reached the management, are kept with the row
    assert json.loads(row["detail_json"]) == {"kind": "erase", "via": "management", "on_behalf": True, "attested": True, "channel": "phone"}
    at = dt.datetime.strptime(row["at"][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=UTC)
    assert before <= at <= after
    audit = g.rows("SELECT actor_user_id, resource_type, resource_id, details_json FROM audit_log WHERE action = 'tenants.privacy.requested'")
    assert len(audit) == 1 and (audit[0]["actor_user_id"], audit[0]["resource_type"], audit[0]["resource_id"]) == (noa_id, "tenant_card", g.cards[DANA]["id"])
    details = json.loads(audit[0]["details_json"])
    assert (details["on_behalf"], details["attested"], details["channel"]) == (True, True, "phone")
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
    _wait_days(g, 0)  # the resident's wait is pinned below; here only the second manager and the typed word
    noa = _manager(g)
    req = _record(g, ELI, "erase", noa).json()["request"]
    assert _fulfil(g, req, noa, confirm="ERASE").status_code == 409
    assert _fulfil(g, req).status_code == 422, "the typed word is still needed"
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"] is None
    assert _fulfil(g, req, confirm="ERASE").status_code == 200
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"]
    # the erased person has nothing left to copy (TENANTS-FORMER-RESIDENT-REQUESTS-2730: a former resident, so not the uniform
    # not-found for a manager of the building - a purged card refuses a copy)
    r = _record(g, ELI, "copy", noa)
    assert r.status_code == 409 and r.json()["code"] == "tenants_privacy_card_purged", r.text


# ================================================================ round 2: the manager's word (review M2)

def test_the_record_needs_the_managers_word_that_the_resident_asked_and_how(g):
    """M2: `attested: true` and a `channel` of the closed list are required; anything else is 422 and nothing is written."""
    noa = _manager(g)
    card = g.cards[DANA]["id"]
    base = {"card_id": card, "kind": "copy"}
    bad = [
        ({**base, "channel": "phone"}, "attested"),
        ({**base, "attested": False, "channel": "phone"}, "attested"),
        ({**base, "attested": "true", "channel": "phone"}, "attested"),
        ({**base, "attested": 1, "channel": "phone"}, "attested"),
        ({**base, "attested": None, "channel": "phone"}, "attested"),
        ({**base, "attested": True}, "channel"),
        ({**base, "attested": True, "channel": "office"}, "channel"),
        ({**base, "attested": True, "channel": ""}, "channel"),
        ({**base, "attested": True, "channel": "PHONE"}, "channel"),
        ({**base, "attested": True, "channel": ["phone"]}, "channel"),
    ]
    for body, field_name in bad:
        r = g.c.post(f"{API}/tenants/privacy/requests", json=body, headers=noa)
        assert r.status_code == 422, (body, r.status_code, r.text)
        assert field_name in json.dumps(r.json().get("details", {})), (body, r.text)
    assert _requests(g) == [] and _logged(g) == []
    # each channel of the list is kept as it was given, in the activity row and in the audit row
    for who, kind, channel in ((DANA, "copy", "in_person"), (DANA, "erase", "written"), (ELI, "copy", "phone")):
        r = _record(g, who, kind, noa, channel=channel)
        assert r.status_code == 200 and r.json()["existing"] is False, r.text
    kept = [(x["card_id"], json.loads(x["detail_json"])["kind"], json.loads(x["detail_json"])["channel"], json.loads(x["detail_json"])["attested"])
            for x in _logged(g)]
    assert kept == [(card, "copy", "in_person", True), (card, "erase", "written", True), (g.cards[ELI]["id"], "copy", "phone", True)]
    audit = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.privacy.requested' ORDER BY rowid")
    assert [(json.loads(a["details_json"])["channel"], json.loads(a["details_json"])["attested"]) for a in audit] == [
        ("in_person", True), ("written", True), ("phone", True)]


def test_extra_fields_never_say_who_asked_or_on_whose_behalf(g):
    """Review case 3: `on_behalf`, `via` and `asked_by` are the server's to say - a body that carries one is 422 and writes nothing."""
    noa = _manager(g)
    for extra in ({"on_behalf": False}, {"via": "app"}, {"asked_by": "dev-kobi"}, {"via": "management"}):
        r = g.c.post(f"{API}/tenants/privacy/requests", json=_body(g, DANA, "copy", **extra), headers=noa)
        assert r.status_code == 422, (extra, r.status_code, r.text)
    assert _requests(g) == [] and _logged(g) == []


# ================================================================ round 2: which card (review cases 2 and 10)

def test_a_removed_card_or_one_of_a_deleted_unit_or_building_is_a_former_resident(g):
    """TENANTS-FORMER-RESIDENT-REQUESTS-2730 (review F6 M2, owner rule 2a) changed this case: it answered the uniform 404 - a former
    resident had no way at all to ask while their data was kept. Now the management of the card's building records the request (no
    wait, no notice; another manager carries it out - test_tenants_privacy_departed_2730.py); a card that does not exist is still 404.
    TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 4): a card removed - or of a place deleted - less than the wait ago
    keeps the wait from that moment; the building below was deleted just now."""
    dana = g.card_now(DANA)
    assert g.c.delete(f"{API}/tenants/cards/{dana['id']}?revision={dana['revision']}").status_code == 200
    assert _record(g, DANA, "copy").status_code == 200, "a former resident: recorded"
    # an apartment deleted under the card (the catalogue; the units screen refuses an apartment with residents)
    from smplwise.db import now_iso

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET deleted_at = ? WHERE id = ?", (now_iso(), g.ids["a9"]))
    assert _record(g, ELI, "copy").status_code == 200
    # the building deleted (its floor first)
    assert g.c.delete(f"{API}/floors/{g.ids['floor_b1']}").status_code == 204
    assert g.c.delete(f"{API}/buildings/{g.ids['building_b']}").status_code == 204
    r = _record(g, "בינה כץ", "erase")
    gone = min(g.rows("SELECT deleted_at FROM floors WHERE id = ?", g.ids["floor_b1"])[0]["deleted_at"],
               g.rows("SELECT deleted_at FROM buildings WHERE id = ?", g.ids["building_b"])[0]["deleted_at"])
    held = dt.datetime.strptime(gone, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC) + dt.timedelta(days=7)
    assert r.status_code == 200 and r.json()["request"]["hold_until"] == held.strftime("%Y-%m-%dT%H:%M:%SZ"), r.text
    assert len(_requests(g)) == 3
    missing = g.c.post(f"{API}/tenants/privacy/requests", json={"card_id": "f" * 16, "kind": "copy", "attested": True, "channel": "phone"})
    assert missing.status_code == 404


def test_the_record_route_answers_the_uniform_not_found_while_the_module_is_off(g):
    noa = _manager(g)
    set_switch(g.db, "tenants.enabled", False)
    for headers in (noa, None):
        r = _record(g, DANA, "erase", headers)
        assert r.status_code == 404, (r.status_code, r.text)
    assert _requests(g) == [] and _logged(g) == []


# ================================================================ round 2: who carries it out (review cases 4, 5, 8, L3)

def test_the_system_administrator_or_an_installation_manager_who_recorded_it_does_not_carry_it_out(g):
    _wait_days(g, 0)  # the resident's wait is pinned below
    ira = g.bind("ira", "tenants_manager")  # the whole installation
    mine = _record(g, DANA, "erase").json()["request"]  # the system administrator recorded it
    refused = _fulfil(g, mine, confirm="ERASE")
    assert refused.status_code == 409 and refused.json()["code"] == "tenants_privacy_second_manager"
    theirs = _record(g, ELI, "copy", ira).json()["request"]
    refused = _fulfil(g, theirs, ira)
    assert refused.status_code == 409 and refused.json()["code"] == "tenants_privacy_second_manager"
    # each carries out the other's
    assert _fulfil(g, theirs).status_code == 200
    assert _fulfil(g, mine, ira, confirm="ERASE").status_code == 200


def test_the_recorder_may_decline_the_request_they_recorded(g):
    """Review note 8 (lead decision: kept): declining carries nothing out - the recorder may close what they recorded by mistake; the
    decline is logged under their name like any other."""
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    r = _decline(g, req, noa, reason="duplicate")
    assert r.status_code == 200, r.text
    assert (r.json()["request"]["state"], r.json()["request"]["reason"]) == ("declined", "duplicate")
    assert [x["actor_ref"] for x in _logged(g, "privacy.declined")] == [_user_id("noa")]
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[DANA]["id"])[0]["purged_at"] is None


def test_an_empty_user_id_never_records_and_never_passes_the_another_manager_rule(g):
    """Review L3 (hardening - no route makes such an identity today): the rule fails closed. A recorder without an id records nothing;
    a request of the management whose recorder is unknown, or a caller without an id, never counts as "another manager"."""
    from smplwise.db import new_id, now_iso
    from smplwise.services.tenants import activity, privacy, store

    with g.db.connection() as conn:
        card = store.get_card(conn, g.cards[DANA]["id"])
        with pytest.raises(privacy.PrivacyError) as refused:
            privacy.record(conn, card, "copy", activity.Actor("user", ""), attested=True, channel="phone")
        assert refused.value.status == 403
    assert _requests(g) == [] and _logged(g) == []
    # a request of the management with no recorder on it (an old or a restored row): nobody can be shown to be "another" manager
    rid = new_id()
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, asked_by, device_id, client_request_id, created_at) "
                     "VALUES (?, ?, ?, 'copy', 'management', '', '', '', ?)", (rid, g.cards[ELI]["id"], g.ids["building"], now_iso()))
    req = [x for x in _listed(g) if x["id"] == rid][0]
    assert req["second_needed"] is True
    r = _fulfil(g, req)
    assert r.status_code == 409 and r.json()["code"] == "tenants_privacy_second_manager"
    assert _decline(g, req).status_code == 200, "it can still be declined and recorded again"
    # a caller without an id never carries out a request of the management
    noa_req = _record(g, DANA, "copy", _manager(g)).json()["request"]
    with g.db.connection() as conn:
        row = privacy.get_request(conn, noa_req["id"])
        with pytest.raises(privacy.PrivacyError) as blocked:
            privacy.fulfil(conn, g.settings.data_dir, row, row["revision"], activity.Actor("user", ""))
        assert blocked.value.code == "tenants_privacy_second_manager"


def test_a_card_that_moved_goes_with_its_request_to_the_manager_of_its_new_building(g):
    """Review case 8: the card's building NOW decides (review P6) - the old building's manager no longer sees or handles it; the new
    one sees who recorded it and carries it out (they are not the recorder)."""
    noa = _manager(g)
    req = _record(g, DANA, "copy", noa).json()["request"]
    dana = g.card_now(DANA)
    assert g.c.post(f"{API}/tenants/cards/{dana['id']}/move", json={"revision": dana["revision"], "unit_id": g.ids["b1"]}).status_code == 200
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    assert [x for x in _listed(g, noa) if x["id"] == req["id"]] == []
    assert _fulfil(g, req, noa).status_code == 404
    assert _decline(g, req, noa).status_code == 404
    theirs = [x for x in _listed(g, mara) if x["id"] == req["id"]]
    assert len(theirs) == 1 and (theirs[0]["asked_by_name"], theirs[0]["second_needed"], theirs[0]["building_id"]) == ("noa", False, g.ids["building_b"])
    assert _fulfil(g, req, mara).status_code == 200


def test_a_new_number_on_the_card_withdraws_a_request_recorded_on_behalf_too(g):
    """Review case 9. The review expected the request to go on; the security review's P7 (TENANTS_RESIDENT_GATE.md section 11) decides
    otherwise for every request - a new number may mean another person on the card, and a ready copy of the previous one must never
    reach it. A request recorded on the resident's behalf follows the same rule; the management records it again if it still stands."""
    noa = _manager(g)
    req = _record(g, DANA, "copy", noa).json()["request"]
    dana = g.card_now(DANA)
    assert g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "phone": "050-000-0199"}).status_code == 200
    assert g.rows("SELECT state, handled_by, withdrawn_why FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [
        {"state": "withdrawn", "handled_by": "system", "withdrawn_why": "number_changed"}]  # the management's list says why (0253)
    assert [json.loads(x["detail_json"]) for x in _logged(g, "privacy.withdrawn")] == [{"kind": "copy", "why": "number_changed"}]
    again = _record(g, DANA, "copy", noa)
    assert again.status_code == 200 and again.json()["existing"] is False


# ================================================================ round 2: who sees what (review cases 6, 7, 13, L4)

def test_the_residents_copy_names_no_staff_member_after_a_request_on_their_behalf(g):
    noa = _manager(g)
    req = _record(g, DANA, "copy", noa).json()["request"]
    assert _fulfil(g, req).status_code == 200  # the system administrator (joni) made it ready
    p = _signed_in(g)
    r = g.get(p, "/api/privacy/copy")
    assert r.status_code == 200, r.text
    for staff in ("noa", _user_id("noa"), "joni", _user_id("joni")):
        assert staff not in r.text, staff
    assert [x["via"] for x in r.json()["sections"]["privacy_requests"]] == ["management"]


def test_another_buildings_manager_never_sees_the_request_or_who_recorded_it(g):
    noa = _manager(g)
    _record(g, DANA, "erase", noa)
    _record(g, "בינה כץ", "copy")  # building B has its own request (the system administrator recorded it)
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    r = g.c.get(f"{API}/tenants/privacy/requests", headers=mara)
    assert r.status_code == 200
    assert [x["card"]["name"] for x in r.json()["requests"]] == ["בינה כץ"]
    assert "noa" not in r.text and DANA not in r.text


def test_the_recorder_reads_display_name_and_username_and_a_purged_account_is_no_longer_named(g):
    """Review L4: a display name can change or repeat - the list adds the username (unique) when it differs. Review case 13: an
    account purged since (or unknown here) is no longer named - the screen reads "by the management"; a deleted account keeps its
    name until its purge, like every other log of the installation."""
    from smplwise.db import new_id, now_iso

    noa = _manager(g)
    first = _record(g, DANA, "copy", noa).json()["request"]
    assert first["asked_by_name"] == "noa", "display name = username: said once"
    with g.db.connection() as conn:
        conn.execute("UPDATE users SET display_name = ? WHERE id = ?", ("נועה כהן", _user_id("noa")))
    named = {x["id"]: x["asked_by_name"] for x in _listed(g)}
    assert named[first["id"]] == "נועה כהן (noa)"
    with g.db.connection() as conn:
        conn.execute("UPDATE users SET deleted_at = ?, active = 0 WHERE id = ?", (now_iso(), _user_id("noa")))
    assert {x["id"]: x["asked_by_name"] for x in _listed(g)}[first["id"]] == "נועה כהן (noa)", "deleted, not purged: still named"
    with g.db.connection() as conn:  # the purge's tombstone (services/local_privacy.purge_user)
        conn.execute("UPDATE users SET username = 'purged-0000noa', display_name = 'Deleted user', purged_at = ? WHERE id = ?", (now_iso(), _user_id("noa")))
        gone = new_id()
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, asked_by, device_id, client_request_id, created_at) "
                     "VALUES (?, ?, ?, 'erase', 'management', 'dev-unknown-here', '', '', ?)", (gone, g.cards[ELI]["id"], g.ids["building"], now_iso()))
    named = {x["id"]: x["asked_by_name"] for x in _listed(g)}
    assert (named[first["id"]], named[gone]) == ("", "")


# ================================================================ round 2: two records at once (review L2, case 11)

def test_two_records_at_once_the_one_that_did_not_write_says_the_open_request_is_the_answer(g, monkeypatch):
    """Review L2: `existing` is decided by the write itself, not by a look before it. Another record (or the resident's ask) commits
    between this record's look and its insert: the unique open index refuses the insert, and the answer is the other request with
    `existing: true` - never "recorded" for a request this manager did not record."""
    from smplwise.db import new_id, now_iso
    from smplwise.services.tenants import gate_privacy_data as pd

    noa = _manager(g)
    real = pd.open_request
    other = new_id()
    raced: list[str] = []

    def racing(conn, card_id, kind):
        if not raced:
            raced.append(card_id)
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, asked_by, device_id, client_request_id, created_at) "
                         "VALUES (?, ?, ?, ?, 'management', ?, '', '', ?)", (other, card_id, g.ids["building"], kind, _user_id("kobi"), now_iso()))
            return None
        return real(conn, card_id, kind)

    monkeypatch.setattr(pd, "open_request", racing)
    r = _record(g, DANA, "copy", noa)
    assert raced, "the race was staged"
    assert r.status_code == 200, r.text
    assert (r.json()["existing"], r.json()["request"]["id"]) == (True, other)
    assert [x["id"] for x in _requests(g)] == [other]
    assert _logged(g) == [], "this manager recorded nothing"


# ================================================================ round 2: the owner's M1 decision - the resident's wait

def test_an_erasure_recorded_on_behalf_waits_seven_days_and_is_never_carried_out_by_itself(g, monkeypatch):
    _at(monkeypatch, T0)
    noa = _manager(g)
    req = _record(g, ELI, "erase", noa).json()["request"]
    assert (req["hold_until"], req["on_hold"]) == ("2026-12-24T08:00:00Z", True)
    refused = _fulfil(g, req, confirm="ERASE")
    assert refused.status_code == 409 and refused.json()["code"] == "tenants_privacy_on_hold", refused.text
    assert "ממתינה" in refused.json()["user_message"]
    _at(monkeypatch, T0 + dt.timedelta(days=7) - dt.timedelta(minutes=1))
    assert _fulfil(g, req, confirm="ERASE").status_code == 409, "a minute early is still early"
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"] is None
    # the wait is over: nothing happened by itself - another manager carries it out, as before
    _at(monkeypatch, T0 + dt.timedelta(days=7, minutes=1))
    listed = [x for x in _listed(g) if x["id"] == req["id"]][0]
    assert (listed["state"], listed["on_hold"], listed["hold_until"]) == ("open", False, "2026-12-24T08:00:00Z")
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"] is None
    assert _fulfil(g, req, noa, confirm="ERASE").json()["code"] == "tenants_privacy_second_manager"
    assert _fulfil(g, req, confirm="ERASE").status_code == 200
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"]


def test_a_copy_and_the_residents_own_erasure_never_wait(g, monkeypatch):
    _at(monkeypatch, T0)
    copy = _record(g, DANA, "copy", _manager(g)).json()["request"]
    assert (copy["hold_until"], copy["on_hold"]) == (None, False)
    assert _fulfil(g, copy).status_code == 200
    eli = _signed_in(g, PHONE_B)
    assert g.post(eli, "/api/privacy", {"kind": "erase", "client_request_id": crid()}).status_code == 200
    own = [x for x in _listed(g) if x["card"]["id"] == g.cards[ELI]["id"]][0]
    assert (own["via"], own["hold_until"], own["on_hold"]) == ("app", None, False)
    assert _fulfil(g, own, confirm="ERASE").status_code == 200


def test_zero_days_carries_an_erasure_out_at_once_and_the_wait_stays_inside_its_range(g, monkeypatch):
    _at(monkeypatch, T0)
    rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
    for bad in (31, -1, "7", True):
        r = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "values": {"privacy.behalf_erase_wait_days": bad}})
        assert r.status_code == 422, (bad, r.status_code, r.text)
    _wait_days(g, 0)
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert (req["hold_until"], req["on_hold"]) == (None, False)
    assert _fulfil(g, req, confirm="ERASE").status_code == 200
    # re-review L6: this part checks only that a new wait applies to a request recorded after the change (30 days from now); that a
    # request recorded BEFORE a change keeps its date is test_a_wait_shortened_after_the_request_was_recorded_does_not_shorten_it
    _wait_days(g, 30)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert req["hold_until"] == "2027-01-16T08:00:00Z"


# ================================================================ round 2: M1 - the notice to the resident

def test_without_any_way_to_reach_the_resident_no_notice_is_sent_and_the_log_says_so(g, monkeypatch):
    _at(monkeypatch, T0)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]  # not paired, no WhatsApp consent
    assert req["notice"] == "none"
    assert [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")] == [{"kind": "erase", "notice": "none"}]
    audit = g.rows("SELECT resource_id, details_json FROM audit_log WHERE action = 'tenants.privacy.notice'")
    assert len(audit) == 1 and audit[0]["resource_id"] == g.cards[DANA]["id"]
    assert g.wa.messages == []
    assert [x["notice"] for x in _listed(g) if x["id"] == req["id"]] == ["none"]


def test_the_notice_goes_by_whatsapp_when_it_may_reach_the_resident_and_names_no_staff_member(g, monkeypatch):
    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    with g.db.connection() as conn:
        conn.execute("UPDATE users SET display_name = ? WHERE id = ?", ("נועה כהן", _user_id("noa")))
    noa = _manager(g)
    req = _record(g, ELI, "erase", noa).json()["request"]
    assert req["notice"] == "whatsapp_queued", "queued until its sending is confirmed (re-review L2)"
    assert [x["notice"] for x in _listed(g) if x["id"] == req["id"]] == ["whatsapp_sent"]
    sent = [m for m in g.wa.messages if m.card_id == g.cards[ELI]["id"]]
    assert len(sent) == 1
    text = sent[0].text
    for staff in ("noa", "נועה", "כהן", _user_id("noa"), "joni"):
        assert staff not in text, staff
    assert "24.12.2026" in text and "http" not in text
    logged = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")]
    assert logged[0] == {"kind": "erase", "notice": "whatsapp_queued"}
    assert {"kind": "erase", "notice": "whatsapp", "outcome": "sent"} in logged, "the WhatsApp outcome is logged too"
    # a copy recorded on behalf the same day: one WhatsApp notice per card in 24 hours (re-review M2) - held, and logged as held
    copy = _record(g, ELI, "copy", noa).json()["request"]
    assert copy["notice"] == "whatsapp_limited"
    assert len([m for m in g.wa.messages if m.card_id == g.cards[ELI]["id"]]) == 1
    assert [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")][-1] == {"kind": "copy", "notice": "whatsapp_limited"}
    # asking again answers the open request: no second notice
    _record(g, ELI, "erase", noa)
    assert len([m for m in g.wa.messages if m.card_id == g.cards[ELI]["id"]]) == 1


def test_a_copy_notice_does_not_silence_the_erase_notice_recorded_after_it(g, monkeypatch):
    """Round 3 review M1: the 24-hour WhatsApp cap must not let a copy recorded first hold back the notice of an erase recorded after
    it - the resident would never hear of the erase. An erase notice is held only by an earlier erase notice; a copy by any notice."""
    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    noa = _manager(g)
    copy = _record(g, ELI, "copy", noa).json()["request"]
    assert copy["notice"] == "whatsapp_queued"
    erase = _record(g, ELI, "erase", noa).json()["request"]
    assert erase["notice"] == "whatsapp_queued", "the erase notice is not held by the copy's"
    sent = [m for m in g.wa.messages if m.card_id == g.cards[ELI]["id"]]
    assert len(sent) == 2
    assert [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice") if "outcome" not in json.loads(x["detail_json"])] == [
        {"kind": "copy", "notice": "whatsapp_queued"}, {"kind": "erase", "notice": "whatsapp_queued"}]


def test_a_whatsapp_notice_that_did_not_leave_says_so_to_the_management(g, monkeypatch):
    from smplwise.services.tenants import wa

    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    g.wa.default, g.wa.reason = wa.NOT_SENT, sorted(wa.REASONS)[0]
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert [x["notice"] for x in _listed(g) if x["id"] == req["id"]] == ["whatsapp_failed"]


def test_a_paired_resident_is_told_on_the_residents_page(g, monkeypatch):
    _at(monkeypatch, T0)
    p = _signed_in(g)
    assert g.get(p, "/api/me").json()["privacy_behalf"] == 0
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert req["notice"] == "page", "posted on the residents' page - not that the resident read it (re-review L1)"
    assert g.get(p, "/api/me").json()["privacy_behalf"] == 1
    mine = g.get(p, "/api/privacy").json()["requests"]
    assert [(x["kind"], x["via"], x["hold_until"]) for x in mine] == [("erase", "management", "2026-12-24T08:00:00Z")]


def test_the_notice_switched_off_sends_nothing_and_says_so(g, monkeypatch):
    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    g.put_settings(values={"privacy.behalf_notice": False})
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert req["notice"] == "off" and g.wa.messages == []
    assert [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")] == [{"kind": "erase", "notice": "off"}]


# ================================================================ round 2: M1 - "I did not ask for it"

def test_only_the_resident_cancels_a_request_made_on_their_behalf_and_the_management_sees_why(g, monkeypatch):
    _at(monkeypatch, T0)
    dana = _signed_in(g)
    eli = _signed_in(g, PHONE_B)
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    # another resident: exactly like a request that does not exist
    assert _not_requested(g, eli, req).status_code == 404
    # staff: the gate answers only a resident's session; the operator side has no such route
    no_session = g.public().post(f"/{PREFIX}/api/privacy/not-requested", json={"request_id": req["id"], "client_request_id": crid()})
    assert no_session.status_code == 401, no_session.text
    assert g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/not-requested", json={}, headers=noa).status_code in (404, 405)
    assert g.rows("SELECT state FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [{"state": "open"}]
    # the resident herself
    r = _not_requested(g, dana, req)
    assert r.status_code == 200, r.text
    assert [(x["id"], x["state"]) for x in r.json()["requests"]] == [(req["id"], "withdrawn")]
    row = g.rows("SELECT state, withdrawn_why, handled_by FROM tenant_privacy_requests WHERE id = ?", req["id"])[0]
    assert (row["state"], row["withdrawn_why"]) == ("withdrawn", "not_requested") and row["handled_by"] == dana["device_id"]
    log = g.rows("SELECT actor_kind, detail_json FROM tenant_activity WHERE action = 'privacy.withdrawn'")
    assert [(x["actor_kind"], json.loads(x["detail_json"])) for x in log] == [("resident", {"kind": "erase", "why": "not_requested"})]
    audit = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.privacy.withdrawn'")
    assert len(audit) == 1 and json.loads(audit[0]["details_json"])["why"] == "not_requested"
    seen = [x for x in _listed(g) if x["id"] == req["id"]][0]
    assert (seen["state"], seen["withdrawn_why"]) == ("withdrawn", "not_requested")
    assert _fulfil(g, seen, confirm="ERASE").status_code == 409
    assert g.get(dana, "/api/me").json()["privacy_behalf"] == 0
    # her own request from the app is not "made on her behalf": the button is not for it
    own = g.post(dana, "/api/privacy", {"kind": "copy", "client_request_id": crid()}).json()["requests"][0]
    assert _not_requested(g, dana, own).status_code == 404


def test_i_did_not_ask_does_nothing_once_the_request_was_handled(g, monkeypatch):
    _at(monkeypatch, T0)
    _wait_days(g, 0)
    dana = _signed_in(g)
    copy = _record(g, DANA, "copy", _manager(g)).json()["request"]
    assert _fulfil(g, copy).status_code == 200  # ready: carried out
    assert _not_requested(g, dana, copy).status_code == 404
    assert g.rows("SELECT state FROM tenant_privacy_requests WHERE id = ?", copy["id"]) == [{"state": "ready"}]
    erase = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert _fulfil(g, erase, confirm="ERASE").status_code == 200  # erased: the resident's phone is signed out with the card
    assert _not_requested(g, dana, erase).status_code in (401, 404)
    assert g.rows("SELECT state FROM tenant_privacy_requests WHERE id = ?", erase["id"]) == [{"state": "done"}]


# ================================================================ round 2: M1 - the settings

def test_the_wait_and_the_notice_are_the_system_administrators_settings_and_every_change_is_audited(g):
    settings = g.c.get(f"{API}/tenants/settings").json()
    assert (settings["values"]["privacy.behalf_erase_wait_days"], settings["values"]["privacy.behalf_notice"]) == (7, True)
    specs = {x["key"]: x for x in settings["schema"]}
    assert specs["privacy.behalf_erase_wait_days"]["who"] == "sys" and specs["privacy.behalf_notice"]["who"] == "sys"
    # a manager of the module cannot weaken the resident's protection against the management itself
    _custom_role(g, "tenants_configurer", ["tenants.view", "tenants.configure"])
    ron = g.bind("ron", "tenants_configurer")
    r = g.c.put(f"{API}/tenants/settings", json={"revision": settings["revision"], "values": {"privacy.behalf_erase_wait_days": 0}}, headers=ron)
    assert r.status_code == 403
    g.put_settings(values={"privacy.behalf_erase_wait_days": 0, "privacy.behalf_notice": False})
    audit = g.rows("SELECT actor_username, details_json FROM audit_log WHERE action = 'tenants.settings' AND decision = 'allowed' ORDER BY rowid")
    changes = json.loads(audit[-1]["details_json"])["changes"]
    assert changes["privacy.behalf_erase_wait_days"] == {"from": 7, "to": 0}
    assert changes["privacy.behalf_notice"] == {"from": True, "to": False}
    assert audit[-1]["actor_username"] == "joni"


# ================================================================ round 3: requests from before 0253 (re-review M1, cases 1 and 11)

def test_an_erasure_recorded_on_behalf_before_the_upgrade_waits_seven_days_from_the_upgrade(settings, tmp_path, monkeypatch):
    """Re-review M1 / case 1: 2.69 and 2.70 already let the management record an erasure on a resident's behalf. 0253 gives such an open
    request the default wait from the upgrade and `notice: none` (nobody told the resident); a copy, the resident's own request and a
    handled one are left as they were. The server's hold refuses it until then."""
    import shutil

    from smplwise import db as dbmod
    from smplwise.services.tenants import activity, privacy

    real = dbmod.MIGRATIONS_DIR
    older = tmp_path / "before-0253"
    older.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < 253:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    old_rows = (("r-erase", "erase", "management", "open"), ("r-copy", "copy", "management", "open"), ("r-own", "erase", "app", "open"),
                ("r-declined", "erase", "management", "declined"))
    with database.connection() as conn:
        for rid, kind, via, state in old_rows:
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, asked_by, created_at) "
                         "VALUES (?, ?, 'b', ?, ?, ?, ?, '2026-12-10T08:00:00Z')", (rid, f"c-{rid}", kind, state, via, "dev-noa" if via == "management" else ""))
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    before = dt.datetime.now(UTC).replace(microsecond=0)
    assert 253 in database.migrate()
    after = dt.datetime.now(UTC)
    with database.connection(mode="read") as conn:
        got = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM tenant_privacy_requests")}
    hold = dt.datetime.strptime(got["r-erase"]["hold_until"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
    assert before + dt.timedelta(days=7) <= hold <= after + dt.timedelta(days=7)
    assert got["r-erase"]["notice"] == "none"
    for rid in ("r-copy", "r-own", "r-declined"):
        assert (got[rid]["hold_until"], got[rid]["notice"]) == (None, ""), rid
    with database.connection() as conn:
        with pytest.raises(privacy.PrivacyError) as refused:
            privacy.before_erase(conn, got["r-erase"], activity.Actor("user", "dev-joni"))
    assert (refused.value.status, refused.value.code) == (409, "tenants_privacy_on_hold")
    _at(monkeypatch, hold + dt.timedelta(minutes=1))
    with database.connection() as conn:
        privacy.before_erase(conn, got["r-erase"], activity.Actor("user", "dev-joni"))  # the wait is over: it passes


def test_a_restored_archive_from_before_0253_does_not_bring_back_an_erasure_without_its_wait(g, monkeypatch):
    """Re-review case 11: an archive made before 0253 carries an open erasure recorded on the resident's behalf without `hold_until`. The
    restore gives it the default wait from the restore and `notice: none`, like the upgrade."""
    _at(monkeypatch, T0)
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    with g.db.connection() as conn:  # the row as a 2.70 archive holds it
        conn.execute("UPDATE tenant_privacy_requests SET hold_until = NULL, notice = '' WHERE id = ?", (req["id"],))
    e = g.c.post(f"{API}/backups", json={"note": "before 0253"}).json()
    _at(monkeypatch, T0 + dt.timedelta(days=2))
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    row = g.rows("SELECT state, hold_until, notice FROM tenant_privacy_requests WHERE id = ?", req["id"])[0]
    assert row == {"state": "open", "hold_until": "2026-12-26T08:00:00Z", "notice": "none"}
    listed = [x for x in _listed(g) if x["id"] == req["id"]][0]
    assert _fulfil(g, listed, confirm="ERASE").json()["code"] == "tenants_privacy_on_hold"
    _at(monkeypatch, T0 + dt.timedelta(days=9, minutes=1))
    assert _fulfil(g, listed, confirm="ERASE").status_code == 200


# ================================================================ round 3: repeated records and notices (re-review M2, cases 3 and 4)

def test_records_on_behalf_are_capped_and_one_whatsapp_notice_a_day_reaches_the_resident(g, monkeypatch):
    """Re-review M2 / case 3: one manager recording, declining and recording again. At most 3 records on the resident's behalf per card and
    kind in 30 days (the fourth: 409, nothing written); at most one WhatsApp notice on the resident's behalf per card in 24 hours - the
    held ones are logged."""
    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    noa = _manager(g)
    notices = []
    for _ in range(3):
        r = _record(g, ELI, "erase", noa)
        assert r.status_code == 200 and r.json()["existing"] is False, r.text
        req = r.json()["request"]
        notices.append(req["notice"])
        assert _decline(g, req, noa, reason="duplicate").status_code == 200
    assert notices == ["whatsapp_queued", "whatsapp_limited", "whatsapp_limited"]
    assert len([m for m in g.wa.messages if m.card_id == g.cards[ELI]["id"]]) == 1
    held = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice") if "outcome" not in json.loads(x["detail_json"])]
    assert [x["notice"] for x in held] == notices
    before = len(_requests(g))
    fourth = _record(g, ELI, "erase", noa)
    assert fourth.status_code == 409 and fourth.json()["code"] == "tenants_privacy_behalf_limit", fourth.text
    assert "3" in fourth.json()["user_message"] and "30" in fourth.json()["user_message"]
    assert len(_requests(g)) == before and len(g.wa.messages) == 1
    assert _record(g, ELI, "erase").json()["code"] == "tenants_privacy_behalf_limit", "the limit is the card's, not the manager's"
    # a day later another kind is told again
    _at(monkeypatch, T0 + dt.timedelta(hours=25))
    assert _record(g, ELI, "copy", noa).json()["request"]["notice"] == "whatsapp_queued"
    assert len(g.wa.messages) == 2
    # the resident's own request is never capped
    eli = _signed_in(g, PHONE_B)
    assert g.post(eli, "/api/privacy", {"kind": "erase", "client_request_id": crid()}).status_code == 200


def test_after_i_did_not_ask_the_management_cannot_record_that_kind_for_thirty_days(g, monkeypatch):
    """Re-review M2 / case 4: the resident said "I did not ask for it". For 30 days no manager records that kind on their behalf (409); the
    other kind may be recorded, and the resident may still ask in the app themself."""
    _at(monkeypatch, T0)
    dana = _signed_in(g)
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    assert _not_requested(g, dana, req).status_code == 200
    before = len(_requests(g))
    for who in (noa, None):
        again = _record(g, DANA, "erase", who)
        assert again.status_code == 409 and again.json()["code"] == "tenants_privacy_resident_cancelled", again.text
        assert "30" in again.json()["user_message"]
    assert len(_requests(g)) == before
    assert _record(g, DANA, "copy", noa).status_code == 200, "the other kind"
    own = g.post(dana, "/api/privacy", {"kind": "erase", "client_request_id": crid()})
    assert own.status_code == 200 and [x["via"] for x in own.json()["requests"] if x["kind"] == "erase" and x["state"] == "open"] == ["app"]
    # 30 days on, the management may record it again (Eli, the same way)
    eli = _signed_in(g, PHONE_B)
    first = _record(g, ELI, "erase", noa).json()["request"]
    assert _not_requested(g, eli, first).status_code == 200
    assert _record(g, ELI, "erase", noa).status_code == 409
    _at(monkeypatch, dt.datetime.now(UTC) + dt.timedelta(days=31))
    later = _record(g, ELI, "erase", noa)
    assert later.status_code == 200 and later.json()["existing"] is False, later.text


# ================================================================ round 3: the wait holds (re-review L3, L6, cases 2, 5, 9, 10)

def test_an_early_attempt_to_carry_it_out_is_logged_and_audited(g, monkeypatch):
    """Re-review L3 / case 9: trying to carry out an erasure before its wait ended is refused (409) and leaves a trace - an activity row and
    an audit row with the request's `hold_until`; nothing is erased."""
    _at(monkeypatch, T0)
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert _fulfil(g, req, confirm="ERASE").status_code == 409
    log = g.rows("SELECT actor_ref, card_id, detail_json FROM tenant_activity WHERE action = 'privacy.erase_held'")
    assert [(x["actor_ref"], x["card_id"], json.loads(x["detail_json"])) for x in log] == [
        (_user_id("joni"), g.cards[ELI]["id"], {"kind": "erase", "hold_until": "2026-12-24T08:00:00Z"})]
    audit = g.rows("SELECT actor_username, resource_id, details_json FROM audit_log WHERE action = 'tenants.privacy.erase_held'")
    assert len(audit) == 1 and (audit[0]["actor_username"], audit[0]["resource_id"]) == ("joni", g.cards[ELI]["id"])
    assert json.loads(audit[0]["details_json"])["hold_until"] == "2026-12-24T08:00:00Z"
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"] is None


def test_a_wait_shortened_after_the_request_was_recorded_does_not_shorten_it(g, monkeypatch):
    """Re-review L6 / case 2: the wait is fixed when the request is recorded - the resident was told that date. Setting 0 days afterwards
    does not let it run, and 30 days does not move it."""
    _at(monkeypatch, T0)
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    _wait_days(g, 0)
    assert _fulfil(g, req, confirm="ERASE").json()["code"] == "tenants_privacy_on_hold"
    _wait_days(g, 30)
    listed = [x for x in _listed(g) if x["id"] == req["id"]][0]
    assert (listed["hold_until"], listed["on_hold"]) == ("2026-12-24T08:00:00Z", True)


def test_the_residents_own_erasure_asked_during_the_wait_is_the_same_request_and_waits(g, monkeypatch):
    """Re-review case 5: the resident asks the same erasure in the app while it waits - the open request is the answer (one per card and
    kind); its wait and its source stay."""
    _at(monkeypatch, T0)
    dana = _signed_in(g)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    r = g.post(dana, "/api/privacy", {"kind": "erase", "client_request_id": crid()})
    assert r.status_code == 200
    assert [(x["id"], x["via"], x["hold_until"]) for x in r.json()["requests"]] == [(req["id"], "management", "2026-12-24T08:00:00Z")]
    assert len(_requests(g)) == 1
    assert _fulfil(g, req, confirm="ERASE").json()["code"] == "tenants_privacy_on_hold"


def test_a_card_that_moves_or_is_removed_during_the_wait_keeps_it(g, monkeypatch):
    """Re-review case 10: moving the card to another building, or removing it, does not end the wait."""
    _at(monkeypatch, T0)
    noa = _manager(g)
    moved = _record(g, DANA, "erase", noa).json()["request"]
    dana = g.card_now(DANA)
    assert g.c.post(f"{API}/tenants/cards/{dana['id']}/move", json={"revision": dana["revision"], "unit_id": g.ids["b1"]}).status_code == 200
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    theirs = [x for x in _listed(g, mara) if x["id"] == moved["id"]][0]
    assert (theirs["on_hold"], theirs["hold_until"]) == (True, "2026-12-24T08:00:00Z")
    assert _fulfil(g, theirs, mara, confirm="ERASE").json()["code"] == "tenants_privacy_on_hold"
    removed = _record(g, ELI, "erase", noa).json()["request"]
    eli = g.card_now(ELI)
    assert g.c.delete(f"{API}/tenants/cards/{eli['id']}?revision={eli['revision']}").status_code == 200
    left = [x for x in _listed(g) if x["id"] == removed["id"]]
    if left:  # still listed for the former resident: still waiting
        assert left[0]["on_hold"] is True
        assert _fulfil(g, left[0], confirm="ERASE").status_code != 200
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[ELI]["id"])[0]["purged_at"] is None


# ================================================================ round 3: the notice (re-review L2, cases 6, 13)

def test_a_resident_who_said_no_to_whatsapp_gets_no_notice_there(g, monkeypatch):
    """Re-review case 6: `wa_consent = no` (not only no answer) - `none`, no message; the wait still applies."""
    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'no' WHERE id = ?", (g.cards[ELI]["id"],))
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert (req["notice"], req["on_hold"]) == ("none", True)
    assert g.wa.messages == []


def test_a_whatsapp_notice_stays_queued_until_its_sending_is_confirmed(g, monkeypatch):
    """Re-review L2 / case 13: an unknown outcome leaves the notice queued (never "sent"); a stop between the commit and the send (nothing
    dispatched) leaves it queued too."""
    from smplwise.services.tenants import activity, privacy, store, wa

    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    g.wa.default = wa.UNKNOWN
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert [x["notice"] for x in _listed(g) if x["id"] == req["id"]] == ["whatsapp_queued"]
    assert {"kind": "erase", "notice": "whatsapp", "outcome": "unknown"} in [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")]
    # the process stops after the commit, before the send: nothing was dispatched - the row still says queued, not sent
    _whatsapp_reaches(g, monkeypatch, DANA)
    with g.db.connection() as conn:
        card = store.get_card(conn, g.cards[DANA]["id"])
        one, existing, job = privacy.record(conn, card, "erase", activity.Actor("user", _user_id("noa")), attested=True, channel="phone")
    assert (one["notice"], existing, job is not None) == ("whatsapp_queued", False, True)
    assert [x["notice"] for x in _listed(g) if x["id"] == one["id"]] == ["whatsapp_queued"]


# ================================================================ round 3: "I did not ask for it" (re-review L5, cases 7, 12)

def test_i_did_not_ask_refuses_a_declined_request_replays_the_same_answer_and_checks_its_body(g, monkeypatch):
    """Re-review case 7: a declined request is not open (404); the same client id answers the same way without a second log row; a body
    that is not exactly {request_id, client_request_id} is 422."""
    _at(monkeypatch, T0)
    dana = _signed_in(g)
    noa = _manager(g)
    declined = _record(g, DANA, "copy", noa).json()["request"]
    assert _decline(g, declined, noa).status_code == 200
    assert _not_requested(g, dana, declined).status_code == 404
    req = _record(g, DANA, "erase", noa).json()["request"]
    body = {"request_id": req["id"], "client_request_id": crid()}
    first = g.post(dana, "/api/privacy/not-requested", body)
    again = g.post(dana, "/api/privacy/not-requested", body)
    assert first.status_code == again.status_code == 200 and first.json() == again.json()
    assert len(g.rows("SELECT 1 FROM tenant_activity WHERE action = 'privacy.withdrawn'")) == 1
    for bad in ({"request_id": req["id"]}, {**body, "client_request_id": crid(), "extra": 1}, {"request_id": "x", "client_request_id": crid()},
                {"request_id": 5, "client_request_id": crid()}):
        assert g.post(dana, "/api/privacy/not-requested", bad).status_code == 422, bad


def test_two_cards_of_one_number_both_reach_its_phone(g, monkeypatch):
    """Re-review case 12: a second card on Dana's number (another apartment). Her phone's page counts the request recorded for either card
    and may cancel it; another number's phone may not."""
    _at(monkeypatch, T0)
    g.card("a9", "דנה לוי ב", PHONE_A)
    dana = _signed_in(g)
    eli = _signed_in(g, PHONE_B)
    req = _record(g, "דנה לוי ב", "erase", _manager(g)).json()["request"]
    assert req["notice"] == "page"
    assert g.get(dana, "/api/me").json()["privacy_behalf"] == 1
    assert g.get(eli, "/api/me").json()["privacy_behalf"] == 0
    assert _not_requested(g, eli, req).status_code == 404
    assert _not_requested(g, dana, req).status_code == 200
    assert g.rows("SELECT withdrawn_why FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [{"withdrawn_why": "not_requested"}]


# ================================================================ round 3: the settings (re-review case 8)

def test_the_two_settings_take_no_building_override_no_other_type_and_no_mixed_change_from_a_module_manager(g):
    """Re-review case 8: neither key may be set per building (422), the notice takes a boolean only (422), and a change that mixes a
    system key with a management key from a role without `system.configure` is refused whole (403) - nothing changes."""
    for buildings in ({g.ids["building"]: {"privacy.behalf_notice": False}}, {g.ids["building"]: {"privacy.behalf_erase_wait_days": 0}}):
        rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
        assert g.c.put(f"{API}/tenants/settings", json={"revision": rev, "buildings": buildings}).status_code == 422, buildings
    for bad in ("no", 0, None, "false"):
        rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
        assert g.c.put(f"{API}/tenants/settings", json={"revision": rev, "values": {"privacy.behalf_notice": bad}}).status_code == 422, bad
    _custom_role(g, "tenants_configurer", ["tenants.view", "tenants.configure"])
    ron = g.bind("ron", "tenants_configurer")
    rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
    mixed = {"privacy.phones_masked": "shown", "privacy.behalf_erase_wait_days": 0}
    assert g.c.put(f"{API}/tenants/settings", json={"revision": rev, "values": mixed}, headers=ron).status_code == 403
    values = g.c.get(f"{API}/tenants/settings").json()["values"]
    assert (values["privacy.phones_masked"], values["privacy.behalf_erase_wait_days"]) == ("masked", 7)



def test_i_did_not_ask_logs_nothing_when_its_update_changed_no_row(g, monkeypatch):
    """Re-review L5: the withdrawal checks that its update changed the row before it writes the log row. A request closed between the read
    and the update (unreachable under today's write lock - simulated here) answers like none, and nothing is logged."""
    from smplwise.services.tenants import activity
    from smplwise.services.tenants import gate_privacy_data as pd

    _at(monkeypatch, T0)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]

    class Racing:
        """The real connection; just before the withdrawal's update, another writer declines the request."""

        def __init__(self, conn):
            self.conn = conn

        def execute(self, sql, args=()):
            if sql.startswith("UPDATE tenant_privacy_requests SET state = 'withdrawn'"):
                self.conn.execute("UPDATE tenant_privacy_requests SET state = 'declined', reason = 'duplicate' WHERE id = ?", (req["id"],))
            return self.conn.execute(sql, args)

        def __getattr__(self, name):
            return getattr(self.conn, name)

    with g.db.connection() as conn:
        card = dict(conn.execute("SELECT id, unit_id FROM tenant_cards WHERE id = ?", (g.cards[DANA]["id"],)).fetchone())
        assert pd.not_requested(Racing(conn), cards=[card], request_id=req["id"], actor=activity.Actor("resident", "d-1")) is False
    assert g.rows("SELECT state, withdrawn_why FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [{"state": "declined", "withdrawn_why": None}]
    assert g.rows("SELECT 1 FROM tenant_activity WHERE action = 'privacy.withdrawn'") == []
