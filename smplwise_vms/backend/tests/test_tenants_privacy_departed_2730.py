"""TENANTS-ERASE-SURVIVES-DEPARTURE-2730, TENANTS-FORMER-RESIDENT-REQUESTS-2730 and TENANTS-RESTORE-REPLAYS-REMOVAL-2730
(docs/changes/TENANTS-PRIVACY-DEPARTED-2730.md): the review of a resident who left (F6, 18.12: findings M1, M2, L3, M4 and question 5).
The owner did not answer the review's questions, so its recommendations hold (1a, 2a, 5a).

* ERASE-SURVIVES (M1, 1a, 5a): an erasure the resident asked for in the app and nobody handled before they left is carried out by the
  hourly pass once the card is purged (the same steps as the management's erasure; the request closes `done`, logged and audited with
  the pass as the actor) - it is no longer dropped as "withdrawn". An erasure that needs a second person (recorded on the resident's
  behalf, or asked inside the watch week of a number change) is never carried out by the system: it stays open on the purged card for
  another manager, after its wait. A copy is still withdrawn by the purge (nothing is left to copy). An open inquiry of a purged card is
  closed as "resident left" and then follows the normal clock.
* FORMER-RESIDENT (M2, L3, 2a): the management may record a copy or erasure request for a former resident (a removed card, or one of a
  deleted apartment, floor or building) until the purge - a manager of the card's building only, another manager carries it out, no
  wait (the person has no page to cancel on) and no notice; after the purge an erasure of what is left can still be recorded, a copy
  cannot. A request recorded on the resident's behalf whose card is removed during its wait is held for another manager.
* RESTORE-REPLAYS-REMOVAL (M4): a restore removes again every live card the merged log says was removed, at the time of the real
  removal (the phones stay ended, the purge clock runs from the real removal), and the restore's answer and audit row count it; the
  hourly pass does the same for a card whose re-removal did not happen.

Time: the module's clock for a request's wait is `privacy._now` (set by the test); the retention pass takes its own `now`. Every name
and number here is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
import json

from tenants_gate_world import API, PHONE_A, PHONE_B, crid
from test_tenants_privacy_2690 import _seed_person_data
from test_tenants_privacy_on_behalf_2710 import DANA, ELI, _custom_role, _fulfil, _listed, _logged, _manager, _record, _signed_in
import test_tenants_privacy_on_behalf_2710 as behalf

g = behalf.g  # the gate world with the privacy routes (a fixture)

UTC = dt.timezone.utc
PHONE_D = "050-000-0104"
MINE = "050-000-0179"  # a number a manager writes on a card (invented)
NOAM = "נועם חדש"


def _iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse(s: str) -> dt.datetime:
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def _later(monkeypatch, days: float) -> None:
    """The module's clock for a request's wait (`privacy._now`): `days` from now."""
    from smplwise.services.tenants import privacy

    when = dt.datetime.now(UTC) + dt.timedelta(days=days)
    monkeypatch.setattr(privacy, "_now", lambda: when)


def _card(g, who: str) -> dict:
    return g.rows("SELECT * FROM tenant_cards WHERE id = ?", g.cards[who]["id"])[0]


def _request(g, request_id: str) -> dict:
    return g.rows("SELECT * FROM tenant_privacy_requests WHERE id = ?", request_id)[0]


def _row(g, request_id: str, headers: dict | None = None) -> dict:
    rows = [x for x in _listed(g, headers) if x["id"] == request_id]
    assert len(rows) == 1, rows
    return rows[0]


def _remove(g, who: str, headers: dict | None = None) -> None:
    c = g.card_now(who)
    r = g.c.delete(f"{API}/tenants/cards/{c['id']}?revision={c['revision']}", headers=headers)
    assert r.status_code == 200, r.text


def _pass(g, at: dt.datetime) -> dict:
    from smplwise.services.tenants import retention

    with g.db.connection() as conn:
        return retention.run(conn, g.settings.data_dir, at)


def _after_the_period(g, who: str, days: int = 30) -> dt.datetime:
    return _parse(_card(g, who)["removed_at"]) + dt.timedelta(days=days, seconds=1)


def _ask(g, phone: str, kind: str) -> dict:
    """The resident asks in the app; the management's row of that request."""
    p = _signed_in(g, phone)
    r = g.post(p, "/api/privacy", {"kind": kind, "client_request_id": crid()})
    assert r.status_code == 200, r.text
    who = {PHONE_A: DANA, PHONE_B: ELI}[phone]
    rows = [x for x in _listed(g) if x["card"]["id"] == g.cards[who]["id"] and x["kind"] == kind and x["state"] == "open"]
    assert len(rows) == 1, rows
    return rows[0]


def _stored(g, who: str) -> dict[str, int]:
    """What an erasure deletes about `who` that is still stored: {table: rows}."""
    cid = g.cards[who]["id"]
    return {t: g.rows(f"SELECT COUNT(*) AS n FROM {t} WHERE card_id = ?", cid)[0]["n"]
            for t in ("tenant_inquiries", "tenant_message_recipients", "tenant_link_sends")}


def _code(r) -> tuple[str, dict]:
    assert r.status_code == 409, r.text
    body = r.json()
    return body["code"], body.get("details") or {}


def _restore(g, e: dict, mode: str = "replace"):
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": mode, "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    return r


def _restore_audit(g) -> dict:
    trace = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after' ORDER BY rowid")
    return json.loads(trace[-1]["details_json"])


NOTHING = {"tenant_inquiries": 0, "tenant_message_recipients": 0, "tenant_link_sends": 0}
EVERYTHING = {"tenant_inquiries": 1, "tenant_message_recipients": 1, "tenant_link_sends": 1}


# ================================================================ ERASE-SURVIVES-DEPARTURE (M1, owner rule 1a)

def test_an_erasure_asked_in_the_app_before_leaving_is_carried_out_when_the_card_is_purged(g):
    """The review's scenario: Dana asks for erasure in the app, nobody handles it, her card is removed. When the hourly pass purges the
    card, it also carries the erasure out - the inquiry with its conversation, the delivery rows, the link sends - and closes the
    request `done`, with the pass as the actor (logged and audited). Before: `withdrawn / card_purged`, and all of it stayed."""
    ids = _seed_person_data(g)
    req = _ask(g, PHONE_A, "erase")
    _remove(g, DANA)
    assert _stored(g, DANA) == EVERYTHING, "the removal alone erases nothing"
    out = _pass(g, _after_the_period(g, DANA))
    assert out["purged"] == 1 and out["erased_owed"] == 1, out
    r = _request(g, req["id"])
    assert (r["state"], r["withdrawn_why"], r["handled_by"]) == ("done", None, "retention")
    assert _stored(g, DANA) == NOTHING
    assert g.rows("SELECT * FROM tenant_inquiry_messages WHERE inquiry_id = ?", ids[DANA]["inquiry"]) == []
    erased = [(x["actor_ref"], json.loads(x["detail_json"])) for x in _logged(g, "privacy.erase")]
    assert len(erased) == 1 and erased[0][0] == "retention", erased
    assert erased[0][1]["request"] == req["id"] and erased[0][1]["inquiries"] == 1 and erased[0][1]["deliveries"] == 1, erased
    assert g.rows("SELECT 1 FROM audit_log WHERE action = 'tenants.privacy.erase'"), "audited like any erasure"
    # only that person: Eli's data stays, his card lives on
    assert _stored(g, ELI) == EVERYTHING and _card(g, ELI)["purged_at"] is None
    listed = _row(g, req["id"])
    assert (listed["state"], listed["card"]["purged"]) == ("done", True)
    # nothing left to do: the next pass finds nothing owed
    assert _pass(g, _after_the_period(g, DANA) + dt.timedelta(hours=1))["erased_owed"] == 0


def test_the_purge_still_withdraws_a_copy_and_touches_no_live_card(g):
    """A copy has nothing left to copy after the purge: still `withdrawn / card_purged`. The erasure beside it is carried out. Eli, still a
    resident, keeps his own open erasure for the management (the pass acts on purged cards only)."""
    _seed_person_data(g)
    _ask(g, PHONE_A, "copy")
    _ask(g, PHONE_A, "erase")
    eli = _ask(g, PHONE_B, "erase")
    _remove(g, DANA)
    _pass(g, _after_the_period(g, DANA))
    got = {x["kind"]: (x["state"], x["withdrawn_why"]) for x in
           g.rows("SELECT kind, state, withdrawn_why FROM tenant_privacy_requests WHERE card_id = ?", g.cards[DANA]["id"])}
    assert got == {"copy": ("withdrawn", "card_purged"), "erase": ("done", None)}
    assert _request(g, eli["id"])["state"] == "open" and _stored(g, ELI) == EVERYTHING


def test_an_erasure_recorded_on_the_residents_behalf_is_kept_for_another_manager_after_the_purge(g, monkeypatch):
    """A request recorded on the resident's behalf needs a second person: the system never carries it out. Here its wait (30 days) is
    still running when the card is purged (7 days after the removal): the purge keeps it open - neither withdrawn nor carried out -
    nobody may carry it out inside the wait, the recorder never, and another manager does once the wait ends (review L3: a pending
    erasure of a card removed during its wait is held for a second manager)."""
    g.put_settings(values={"privacy.behalf_erase_wait_days": 30, "retention.former_resident_days": 7})
    _seed_person_data(g)
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    assert req["on_hold"] is True
    _remove(g, DANA)
    _later(monkeypatch, 8)
    out = _pass(g, _after_the_period(g, DANA, days=7))
    assert out["purged"] == 1 and out["erased_owed"] == 0, out
    assert _request(g, req["id"])["state"] == "open", "the purge neither withdraws nor carries out a request needing a second person"
    row = _row(g, req["id"])
    assert (row["on_hold"], row["card"]["purged"], row["second_needed"]) == (True, True, False)
    assert _code(_fulfil(g, row, confirm="ERASE"))[0] == "tenants_privacy_on_hold"
    assert _stored(g, DANA)["tenant_inquiries"] == 1, "what is left waits for the erasure"
    _later(monkeypatch, 31)
    assert _pass(g, _after_the_period(g, DANA, days=31))["erased_owed"] == 0, "the wait ended: still not the system's to carry out"
    row = _row(g, req["id"], noa)
    assert _code(_fulfil(g, row, noa, confirm="ERASE"))[0] == "tenants_privacy_second_manager"
    r = _fulfil(g, row, confirm="ERASE")  # the system administrator, another person
    assert r.status_code == 200, r.text
    assert _request(g, req["id"])["state"] == "done" and _stored(g, DANA) == NOTHING and _stored(g, ELI) == EVERYTHING


def test_an_erasure_asked_inside_the_watch_week_of_a_number_change_is_kept_for_another_manager_after_the_purge(g, monkeypatch):
    """TENANTS-PRIVACY-PHONE-SWAP-2730 still holds after the purge: Noa writes her own number on Dana's card, asks for the erasure from
    the app and removes the card. When the card is purged - the week and the wait long over - the request stays open (the system is
    never the second person), Noa may still not carry it out (`number_changed`: the purge kept who changed the number while the request
    is open), another manager does; the erasure then clears the watch columns."""
    _seed_person_data(g)
    noa = _manager(g)
    dana = g.card_now(DANA)
    r = g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "phone": MINE}, headers=noa)
    assert r.status_code == 200, r.text
    mine = _signed_in(g, MINE)
    assert g.post(mine, "/api/privacy", {"kind": "erase", "client_request_id": crid()}).status_code == 200
    req = [x for x in _listed(g, noa) if x["card"]["id"] == dana["id"] and x["kind"] == "erase"][0]
    assert (req["via"], req["second_why"]) == ("app", "number_changed")
    _remove(g, DANA, noa)
    _later(monkeypatch, 31)
    out = _pass(g, _after_the_period(g, DANA))
    assert out["purged"] == 1 and out["erased_owed"] == 0, out
    assert _request(g, req["id"])["state"] == "open"
    row = _row(g, req["id"], noa)
    assert (row["second_why"], row["card"]["purged"], row["on_hold"]) == ("number_changed", True, False)
    code, details = _code(_fulfil(g, row, noa, confirm="ERASE"))
    assert code == "tenants_privacy_second_manager" and details.get("why") == "number_changed"
    assert _fulfil(g, row, confirm="ERASE").status_code == 200
    c = _card(g, DANA)
    assert (c["phone_changed_at"], c["phone_changed_by"], c["same_person_at"]) == (None, "", None), "the erasure clears the watch"
    assert _stored(g, DANA) == NOTHING


def test_a_purge_without_an_open_request_clears_the_watch_columns(g):
    """The watch columns are kept on a purged card only while a request that needs them is open."""
    noa = _manager(g)
    dana = g.card_now(DANA)
    assert g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "phone": MINE}, headers=noa).status_code == 200
    assert _card(g, DANA)["phone_changed_at"]
    _remove(g, DANA)
    _pass(g, _after_the_period(g, DANA))
    c = _card(g, DANA)
    assert c["purged_at"] and (c["phone_changed_at"], c["phone_changed_by"]) == (None, "")


def test_open_inquiries_of_a_purged_card_are_closed_as_resident_left_and_then_follow_the_clock(g):
    """Owner rule 5a: an inquiry of a resident who left no longer lives for ever. At the purge each open inquiry of the card is closed
    (`closed_by` system, an `inquiry.closed` row with `why: resident_left`), then the normal clock (`retention.inquiries_months` after
    closing) deletes it. A card purged by an earlier version is caught by the next pass. Eli's open inquiry stays open."""
    ids = _seed_person_data(g)
    _remove(g, DANA)
    out = _pass(g, _after_the_period(g, DANA))
    assert out["purged"] == 1, out
    q = g.rows("SELECT state, closed_at, closed_by FROM tenant_inquiries WHERE id = ?", ids[DANA]["inquiry"])[0]
    assert (q["state"], q["closed_by"]) == ("closed", "system") and q["closed_at"]
    closed = [(x["actor_ref"], json.loads(x["detail_json"])) for x in _logged(g, "inquiry.closed")]
    assert closed == [("privacy", {"inquiry": ids[DANA]["inquiry"], "why": "resident_left"})], closed
    assert g.rows("SELECT state FROM tenant_inquiries WHERE id = ?", ids[ELI]["inquiry"])[0]["state"] != "closed"
    # a card purged by an earlier version (its open inquiry was never closed): the next pass closes it
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET removed_at = '2026-01-01T00:00:00Z', purged_at = '2026-02-01T00:00:00Z', name = '', phone = '', "
                     "phone_key = '' WHERE id = ?", (g.cards[ELI]["id"],))
    assert _pass(g, dt.datetime.now(UTC))["inquiries_left"] == 1
    assert g.rows("SELECT state FROM tenant_inquiries WHERE id = ?", ids[ELI]["inquiry"])[0]["state"] == "closed"
    # then the normal clock: 24 months after the closing (the default) both are deleted
    later = _parse(q["closed_at"]) + dt.timedelta(days=25 * 31)
    _pass(g, later)
    assert g.rows("SELECT id FROM tenant_inquiries WHERE id IN (?, ?)", ids[DANA]["inquiry"], ids[ELI]["inquiry"]) == []


# ================================================================ FORMER-RESIDENT-REQUESTS (M2, L3, owner rule 2a)

def test_the_management_records_a_copy_for_a_removed_card_and_another_manager_makes_it_ready(g):
    """The review's scenario: Dana left a week ago and asks the management for her data. The management records the copy on her behalf
    (before: 404); no notice (she has no page and the module does not message a former resident); another manager makes it ready and
    the management hands it over - only her data."""
    _seed_person_data(g)
    _remove(g, DANA)
    r = _record(g, DANA, "copy")
    assert r.status_code == 200, r.text
    req = r.json()["request"]
    assert (req["state"], req["via"], req["notice"], req["hold_until"], req["card"]["removed"]) == ("open", "management", "none", None, True)
    detail = json.loads(_logged(g)[-1]["detail_json"])
    assert detail == {"kind": "copy", "via": "management", "on_behalf": True, "attested": True, "channel": "phone", "former": True}, detail
    assert _code(_fulfil(g, req))[0] == "tenants_privacy_second_manager", "the recorder does not carry it out"
    noa = _manager(g)
    ready = _fulfil(g, req, noa)
    assert ready.status_code == 200 and ready.json()["request"]["state"] == "ready", ready.text
    h = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert h.status_code == 200 and DANA in h.text and ELI not in h.text
    assert g.wa.messages == []


def test_an_erasure_for_a_removed_card_has_no_wait_and_another_manager_carries_it_out(g, monkeypatch):
    """Owner rule 2a: the 7-day wait protects a resident who can cancel on their page - a former resident has none, so an erasure recorded
    for a card removed longer ago than the wait does not wait (the default wait setting stays 7 days) and no notice is sent; another
    manager carries it out. TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (review of 19.12, finding 4): a card removed less than the wait ago
    keeps the wait from the removal (test_tenants_privacy_departed_followups_2730.py), so this card left 8 days ago."""
    _seed_person_data(g)
    _remove_at(g, monkeypatch, DANA, _iso(dt.datetime.now(UTC) - dt.timedelta(days=8)))
    req = _record(g, DANA, "erase").json()["request"]
    assert (req["hold_until"], req["on_hold"], req["notice"], req["second_needed"]) == (None, False, "none", True)
    noa = _manager(g)
    r = _fulfil(g, req, noa, confirm="ERASE")
    assert r.status_code == 200, r.text
    assert _card(g, DANA)["purged_at"] and _stored(g, DANA) == NOTHING and _stored(g, ELI) == EVERYTHING
    assert g.wa.messages == []


def test_after_the_purge_a_copy_is_refused_and_an_erasure_of_what_is_left_can_be_recorded(g):
    """Once the card is purged there is nothing to copy (409 `tenants_privacy_card_purged`, nothing recorded); an erasure of what is
    left - the inquiries, the delivery rows, the link sends - can still be recorded and is carried out by another manager."""
    _seed_person_data(g)
    _remove(g, DANA)
    _pass(g, _after_the_period(g, DANA))
    assert _card(g, DANA)["purged_at"] and _stored(g, DANA) == EVERYTHING
    copy = _record(g, DANA, "copy")
    assert _code(copy)[0] == "tenants_privacy_card_purged"
    assert g.rows("SELECT 1 FROM tenant_privacy_requests WHERE card_id = ?", g.cards[DANA]["id"]) == []
    erase = _record(g, DANA, "erase")
    assert erase.status_code == 200, erase.text
    req = erase.json()["request"]
    assert (req["card"]["purged"], req["hold_until"], req["notice"]) == (True, None, "none")
    assert _fulfil(g, req, _manager(g), confirm="ERASE").status_code == 200
    assert _stored(g, DANA) == NOTHING and _stored(g, ELI) == EVERYTHING


def test_a_card_of_a_deleted_apartment_or_building_is_a_former_resident_too(g):
    """A card whose apartment, floor or building was deleted counts as removed (the retention pass's rule): the management may record for
    it like for a removed card (deleted 8 days ago: longer than the wait - TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730). A card that does
    not exist answers the uniform 404."""
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET deleted_at = ? WHERE id = ?", (_iso(dt.datetime.now(UTC) - dt.timedelta(days=8)), g.ids["a9"]))
    r = _record(g, ELI, "erase")
    assert r.status_code == 200 and r.json()["request"]["hold_until"] is None, r.text
    assert g.c.post(f"{API}/tenants/privacy/requests", json={"card_id": "0" * 16, "kind": "copy", "attested": True,
                                                             "channel": "phone"}).status_code == 404


def test_only_a_manager_of_the_cards_building_records_for_a_former_resident(g):
    """Former residents are the management's (CR 7.1): a viewer and a committee member of the building, and a manager of another
    building, get the uniform 404 - the same as a card that does not exist - and nothing is written."""
    _remove(g, DANA)
    _custom_role(g, "tenants_viewer_only", ["tenants.view"])
    viewer = g.bind("vered", "tenants_viewer_only", "building", g.ids["building"])
    committee = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    other = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    for who in (viewer, committee, other):
        assert _record(g, DANA, "erase", who).status_code == 404
    assert g.rows("SELECT 1 FROM tenant_privacy_requests") == [] and _logged(g) == []
    assert _record(g, DANA, "erase", _manager(g)).status_code == 200


def test_a_request_asked_in_the_app_before_leaving_is_the_answer_to_a_record_after(g):
    """One open request per card and kind also for a former resident: the erasure Dana asked in the app before she left is the answer
    (`existing`), nothing new is recorded."""
    req = _ask(g, PHONE_A, "erase")
    _remove(g, DANA)
    r = _record(g, DANA, "erase")
    assert r.status_code == 200 and r.json()["existing"] is True and r.json()["request"]["id"] == req["id"], r.text


# ================================================================ RESTORE-REPLAYS-REMOVAL (M4)

LEFT = "2026-12-01T10:00:00Z"  # when Dana left (written by the test's clock)


def _remove_at(g, monkeypatch, who: str, at: str) -> None:
    """Remove the card with the database clock of the card and the log set to `at`."""
    from smplwise.services.tenants import activity, store

    with monkeypatch.context() as m:
        m.setattr(activity, "now_iso", lambda: at)
        m.setattr(store, "now_iso", lambda: at)
        _remove(g, who)


def test_a_replace_restore_removes_again_a_resident_who_left_after_the_archive(g, monkeypatch):
    """The review's scenario: the archive was made while Dana lived there; she left and Noam got a card in her apartment; the archive is
    restored (replace). Dana's card is removed again at the time she left - not live again - so her number gets no code, the purge
    clock runs from her real removal, and the restore's answer and audit row say `removed: 1`."""
    _seed_person_data(g)
    e = g.c.post(f"{API}/backups", json={"note": "before"}).json()
    old = _signed_in(g, PHONE_A)
    _remove_at(g, monkeypatch, DANA, LEFT)
    g.card("a5", NOAM, PHONE_D)
    r = _restore(g, e)
    assert r.json()["tenants"]["removed"] == 1, r.json()["tenants"]
    assert _restore_audit(g)["removed"] == 1
    c = _card(g, DANA)
    assert (c["removed_at"], c["purged_at"], c["name"]) == (LEFT, None, DANA), "removed again at the real time, kept until the purge"
    again = [(x["actor_ref"], json.loads(x["detail_json"])) for x in _logged(g, "card.removed") if x["card_id"] == g.cards[DANA]["id"]]
    assert again[-1] == ("restore", {"why": "restore"}), again
    assert g.exchange(old).status_code == 401, "the old phone stays ended"
    g.rebuild()
    sent = len(g.wa.codes)
    g.clock.advance(61)
    assert g.start(PHONE_A).status_code == 200  # the gate's answer is the same for any number
    g.code_for(PHONE_A)
    assert len(g.wa.codes) == sent, "no code to the number of a resident who left"
    out = _pass(g, _parse(LEFT) + dt.timedelta(days=30, seconds=1))
    assert out["purged"] == 1 and _card(g, DANA)["purged_at"], "the purge clock ran from the real removal"


def test_a_merge_restore_keeps_the_removal_and_counts_nothing(g, monkeypatch):
    e = g.c.post(f"{API}/backups", json={"note": "before"}).json()
    _remove_at(g, monkeypatch, DANA, LEFT)
    r = _restore(g, e, mode="merge")
    assert r.json()["tenants"]["removed"] == 0
    assert _card(g, DANA)["removed_at"] == LEFT


def test_the_restores_answer_carries_the_removed_count(g):
    """The restore's answer (`tenants`) gains `removed` beside the earlier counts (wire BackupRestoreBackupTenants)."""
    e = g.c.post(f"{API}/backups", json={"note": "nothing changed"}).json()
    r = _restore(g, e)
    assert r.json()["tenants"] == {"phones_ended": 0, "erased": 0, "purged": 0, "removed": 0, "failed": 0}


def test_the_hourly_pass_removes_again_a_live_card_the_log_says_was_removed(g, monkeypatch):
    """The same reconciliation runs in every hourly pass (like `erased_again`): a live card with a `card.removed` row in the log - a
    restore whose re-removal did not happen - is removed again at the logged time; once, then nothing is left to do."""
    _remove_at(g, monkeypatch, ELI, LEFT)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET removed_at = NULL WHERE id = ?", (g.cards[ELI]["id"],))
    out = _pass(g, dt.datetime.now(UTC))
    assert out["removed_again"] == 1, out
    assert _card(g, ELI)["removed_at"] == LEFT
    assert _pass(g, dt.datetime.now(UTC))["removed_again"] == 0
    assert _card(g, DANA)["removed_at"] is None, "a card the log never removed stays"
