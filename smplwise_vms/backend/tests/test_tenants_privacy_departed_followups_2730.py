"""TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730 (docs/changes/TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730.md): the remaining findings of the
security review of 19.12 of the number swap and the resident who left - findings 4, 7, 9 (second half), 10, 11 and 12.

* Finding 4 - a manager removed a live card and at once recorded an erasure "for a former resident": no wait and no notice, so both of
  the resident's own protections were gone (a second manager was still needed). Now a card removed (or of a place deleted) less than
  the resident's wait ago and not purged yet keeps the wait from the removal (`hold_until` = the removal + the wait days, while that
  date has not passed), and the resident is told as a live card would be, where there is a way: a WhatsApp notice to the number still
  on the card when its consent allows (the page is gone with the card). A card removed longer ago is not affected.
* Finding 7 - a number changed before the upgrade (or kept in an archive made before migration 0254) opened no watch week. The start
  and the restore now fill the week's columns from the activity log: a `card.updated` row of the last 7 days that wrote the card's
  current number sets when and by whom.
* Finding 9, second half - the notice to the previous number goes out through the route's background task: proven here through the
  HTTP route and the module's real queue that it leaves after the change committed (the sender's own check would cancel it otherwise).
* Finding 10 - closing a request (`_settle`) no longer passes silently when its row did not change: it raises, and the erasure beside
  it is rolled back (the hourly pass counts it and tries again; a manager gets the uniform "changed meanwhile").
* Finding 11 - an erasure open for more than 30 days is an orange warning on the health screen (a count only).
* Finding 12 - the operator guides say that a restore does not bring back a removed resident card.

Time: a request's wait reads `privacy._now` (set by the test); the database's clock is moved only where a test writes a row in the past
(`_remove_at`, `_back_in_time`). Every name and number here is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, crid
from test_tenants_privacy_2690 import _seed_person_data
from test_tenants_privacy_departed_2730 import (EVERYTHING, NOTHING, _after_the_period, _ask, _card, _code, _iso, _later, _parse, _pass,
                                                _remove, _remove_at, _request, _restore, _restore_audit, _row, _stored)
from test_tenants_privacy_on_behalf_2710 import DANA, ELI, _fulfil, _listed, _logged, _manager, _record, _signed_in, _user_id, _whatsapp_reaches
import test_tenants_privacy_on_behalf_2710 as behalf
from test_tenants_privacy_phone_swap_2730 import MINE, OTHER, _swap
import test_tenants_wa_2690 as wa_world  # the real queue's world (its fixtures are not imported here: none of them is autouse here)

g = behalf.g  # the gate world with the privacy routes (a fixture)

UTC = dt.timezone.utc
WAIT = dt.timedelta(days=7)  # privacy.behalf_erase_wait_days, the default


def _days_ago(days: float) -> str:
    return _iso(dt.datetime.now(UTC) - dt.timedelta(days=days))


def _notices(g, kind: str) -> list[dict]:
    return [d for d in (json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice")) if d.get("kind") == kind]


def _day(at: str) -> str:
    """How a notice writes the date of a wait (notice_text)."""
    return f"{at[8:10]}.{at[5:7]}.{at[:4]}"


# ================================================================ finding 4: a removal, then a record "for a former resident"

def test_an_erasure_recorded_right_after_a_removal_waits_from_the_removal_and_the_resident_is_told(g, monkeypatch):
    """The review's scenario: Noa removes Dana's live card (a single manager may) and records an erasure for her at once. Before: the card
    counted as a former resident's - no wait, no notice. Now the wait runs from the removal (7 days by default), nobody carries it out
    inside it, and Dana's number - she agreed to WhatsApp - is told, without the "cancel on your page" line (the page went with the card).
    Another manager carries it out once the wait ends."""
    _seed_person_data(g)
    _whatsapp_reaches(g, monkeypatch, DANA)
    noa, ron = _manager(g), _manager(g, "ron")
    _remove(g, DANA, noa)
    removed_at = _card(g, DANA)["removed_at"]
    r = _record(g, DANA, "erase", noa)
    assert r.status_code == 200, r.text
    req = r.json()["request"]
    hold = _iso(_parse(removed_at) + WAIT)
    assert (req["hold_until"], req["on_hold"], req["notice"], req["card"]["removed"]) == (hold, True, "whatsapp_queued", True), req
    detail = json.loads(_logged(g)[-1]["detail_json"])
    assert detail["former"] is True and detail["via"] == "management", detail
    # the notice: to the card's own number, the left text (the date; no page to cancel on), its outcome logged
    assert [x.card_id for x in g.wa.left] == [g.cards[DANA]["id"]] and g.wa.messages == []
    text = g.wa.left[0].text
    assert _day(hold) in text and "חברת הניהול" in text and "בדף שלך" not in text, text
    assert _notices(g, "erase") == [{"kind": "erase", "notice": "whatsapp_queued"}, {"kind": "erase", "notice": "whatsapp", "outcome": "sent"}]
    assert _request(g, req["id"])["notice"] == "whatsapp_sent"
    # nobody carries it out inside the wait; another manager does after it
    assert _code(_fulfil(g, req, ron, confirm="ERASE"))[0] == "tenants_privacy_on_hold"
    assert _stored(g, DANA) == EVERYTHING
    _later(monkeypatch, 8)
    row = _row(g, req["id"], ron)
    assert row["on_hold"] is False
    assert _code(_fulfil(g, row, noa, confirm="ERASE"))[0] == "tenants_privacy_second_manager", "the recorder still never carries it out"
    assert _fulfil(g, row, ron, confirm="ERASE").status_code == 200
    assert _stored(g, DANA) == NOTHING and _stored(g, ELI) == EVERYTHING


def test_the_wait_counts_from_the_removal_not_from_the_record(g, monkeypatch):
    """A card removed 3 days ago: the erasure recorded now waits until 7 days after the removal (4 more days), not 7 from now. Dana
    never agreed to WhatsApp and has no page any more: nobody can be told (`none`), logged."""
    removed = _days_ago(3)
    _remove_at(g, monkeypatch, DANA, removed)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert (req["hold_until"], req["on_hold"], req["notice"]) == (_iso(_parse(removed) + WAIT), True, "none"), req
    assert g.wa.left == [] and g.wa.messages == []
    assert _notices(g, "erase") == [{"kind": "erase", "notice": "none"}]


def test_a_card_removed_longer_ago_than_the_wait_has_no_wait_and_no_notice(g, monkeypatch):
    """Not affected: a resident who left 8 days ago (the wait is 7) - the erasure has no wait and nobody is told, as before, even when the
    number agreed to WhatsApp."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    _remove_at(g, monkeypatch, DANA, _days_ago(8))
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert (req["hold_until"], req["on_hold"], req["notice"]) == (None, False, "none"), req
    assert g.wa.left == [] and g.wa.messages == []


def test_a_copy_recorded_right_after_a_removal_tells_the_resident_like_a_live_card(g, monkeypatch):
    """A copy never waits (as for a live card), but the resident is told the same way: a copy of their data handed to whoever asked in
    their name is what the notice is for."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    _remove(g, DANA)
    req = _record(g, DANA, "copy", _manager(g)).json()["request"]
    assert (req["hold_until"], req["notice"]) == (None, "whatsapp_queued"), req
    assert len(g.wa.left) == 1
    text = g.wa.left[0].text
    assert "עותק" in text and "בדף שלך" not in text, text


def test_a_card_of_an_apartment_deleted_right_now_waits_from_the_deletion(g):
    """The same for a card that is a former resident's because its apartment was deleted: the wait runs from the deletion."""
    from smplwise.db import now_iso

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET deleted_at = ? WHERE id = ?", (now_iso(), g.ids["a9"]))
    deleted = g.rows("SELECT deleted_at FROM tenant_units WHERE id = ?", g.ids["a9"])[0]["deleted_at"]
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    assert (req["hold_until"], req["on_hold"]) == (_iso(_parse(deleted) + WAIT), True), req


def test_no_notice_goes_to_a_removed_cards_number_that_said_no_on_a_live_card(g, monkeypatch):
    """The removed card still says "yes", but the same number said no to WhatsApp on a live card (the opt-out word only reaches live
    cards): nothing is sent."""
    _whatsapp_reaches(g, monkeypatch, DANA)
    _remove(g, DANA)
    again = g.card("b1", "דנה לוי בבניין אחר", PHONE_A)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'no' WHERE id = ?", (again["id"],))
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert req["on_hold"] is True and req["notice"] == "none", req
    assert g.wa.left == []


@pytest.fixture()
def w(settings, monkeypatch):
    monkeypatch.setattr(wa_world.mr, "ws_connected", lambda: True)
    monkeypatch.setitem(wa_world.ma.PACING_RANGES, "min_gap_s", (0, 600))
    yield wa_world.World(settings, monkeypatch)
    from smplwise.services.tenants import wa

    wa._reset()


def test_the_real_queue_sends_the_notice_to_a_removed_cards_number_until_it_is_purged(w):
    """`wa.send_left` through the module's real queue: the removed card's own number gets it; once the card is purged, or when a live card
    of the number said no, nothing leaves. A card's ordinary message still never reaches a removed card."""
    from smplwise.db import new_id
    from smplwise.services.tenants import privacy, store, wa
    from smplwise.services.tenants.activity import SYSTEM

    card, other = w.card(consent="yes"), w.card(consent="yes")
    with w.db.connection() as conn:
        store.remove_card(conn, card["id"], card["revision"], actor=SYSTEM)
        store.remove_card(conn, other["id"], other["revision"], actor=SYSTEM)
    sent = wa.send_left(w.db, card_id=card["id"], text="a notice", ref=new_id())
    plain = w.message(card)
    w.settle()
    assert wa_world.state(sent) == (wa.SENT, None) and wa_world.state(plain) == (wa.NOT_SENT, "no_card")
    assert [c["data"]["target"] for c in w.fake.calls] == [card["phone"]]
    with w.db.connection() as conn:
        assert privacy.purge_card(conn, card["id"], why="left") == 1
        live = store.create_card(conn, unit_id=w.unit2, fields={"name": "אחר", "phone": other["phone"], "wa_consent": "no"}, actor=SYSTEM)
    assert live["phone_key"] == other["phone_key"]
    purged = wa.send_left(w.db, card_id=card["id"], text="a notice", ref=new_id())
    said_no = wa.send_left(w.db, card_id=other["id"], text="a notice", ref=new_id())
    w.settle()
    assert wa_world.state(purged) == (wa.NOT_SENT, "no_card") and wa_world.state(said_no) == (wa.NOT_SENT, "no_consent")
    assert len(w.fake.calls) == 1


# ================================================================ finding 7: a number change before the upgrade

def _back_in_time(g, monkeypatch, at: str, fn) -> None:
    """Run `fn` with the database clock of the card and the log set to `at` (the log is append-only: its rows are written in the past)."""
    from smplwise.services.tenants import activity, store

    with monkeypatch.context() as m:
        m.setattr(activity, "now_iso", lambda: at)
        m.setattr(store, "now_iso", lambda: at)
        fn()


def _as_before_0254(g, *who: str) -> None:
    """The cards as a database (or an archive) from before migration 0254 holds them: no watch columns."""
    with g.db.connection() as conn:
        for name in who:
            conn.execute("UPDATE tenant_cards SET phone_changed_at = NULL, phone_changed_by = '', same_person_at = NULL, same_person_by = '' "
                         "WHERE id = ?", (g.cards[name]["id"],))


def _changed_at(g, who: str) -> str:
    rows = [x for x in g.rows("SELECT card_id, at, detail_json FROM tenant_activity WHERE action = 'card.updated' ORDER BY id")
            if x["card_id"] == g.cards[who]["id"] and "phone" in json.loads(x["detail_json"])]
    return rows[-1]["at"]


def test_a_number_change_made_before_the_upgrade_opens_the_watch_week_at_the_next_start(g, monkeypatch):
    """The review's case: Noa changed Dana's number an hour before the upgrade; the new columns came empty, so no week ran. At the start
    the log decides: the change of the last 7 days that wrote the card's current number sets when and who - the request from the new
    number waits and Noa does not carry it out. A change 8 days old opens nothing; a second start changes nothing."""
    from smplwise.main import create_app

    noa = _manager(g)
    _swap(g, noa, DANA, MINE)
    _back_in_time(g, monkeypatch, _days_ago(8), lambda: _swap(g, noa, ELI, OTHER))
    _as_before_0254(g, DANA, ELI)
    create_app(g.settings)  # a start of the new version
    dana, eli = _card(g, DANA), _card(g, ELI)
    assert (dana["phone_changed_at"], dana["phone_changed_by"]) == (_changed_at(g, DANA), _user_id("noa")), dana
    assert (eli["phone_changed_at"], eli["phone_changed_by"]) == (None, ""), "a change older than the week opens nothing"
    mine = _signed_in(g, MINE)
    assert g.post(mine, "/api/privacy", {"kind": "erase", "client_request_id": crid()}).status_code == 200
    row = [x for x in _listed(g, noa) if x["card"]["id"] == g.cards[DANA]["id"] and x["kind"] == "erase"][0]
    assert (row["second_why"], row["on_hold"]) == ("number_changed", True), row
    create_app(g.settings)
    assert _card(g, DANA)["phone_changed_at"] == dana["phone_changed_at"], "a second start moves nothing"


def test_a_removed_number_or_a_card_whose_watch_is_set_is_left_alone(g, monkeypatch):
    """A removed number opens no week (nothing can pair to it), so the log's removal fills nothing; a watch that is already set is never
    overwritten from the log."""
    from smplwise.services.tenants import privacy
    from test_tenants_privacy_phone_swap_2730 import _set_phone

    noa = _manager(g)
    assert _set_phone(g, ELI, "", noa).status_code == 200
    _swap(g, noa, DANA, MINE)
    set_at = _days_ago(1)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET phone_changed_at = ?, phone_changed_by = 'dev-other' WHERE id = ?", (set_at, g.cards[DANA]["id"]))
        assert privacy.fill_watch_from_log(conn) == 0
    assert (_card(g, DANA)["phone_changed_at"], _card(g, DANA)["phone_changed_by"]) == (set_at, "dev-other")
    assert _card(g, ELI)["phone_changed_at"] is None


def test_a_restore_of_an_archive_without_the_watch_columns_opens_the_watch_week(g):
    """An archive made before migration 0254 restores the card without the week. The restore fills it from the merged log - for the
    change that wrote the number the restored card holds (the audit row counts it); an archive from before the change brings back the
    earlier number, which that change did not write: no week."""
    noa = _manager(g)
    first = _card(g, DANA)["phone"]
    before = g.c.post(f"{API}/backups", json={"note": "before the change"}).json()
    _swap(g, noa, DANA, MINE)
    _as_before_0254(g, DANA)
    after = g.c.post(f"{API}/backups", json={"note": "after the change, no watch columns"}).json()
    _restore(g, after)
    dana = _card(g, DANA)
    assert (dana["phone_changed_at"], dana["phone_changed_by"]) == (_changed_at(g, DANA), _user_id("noa")), dana
    assert _restore_audit(g)["watched"] == 1
    _restore(g, before)
    dana = _card(g, DANA)
    assert dana["phone_changed_at"] is None and dana["phone"] == first, dana
    assert _restore_audit(g)["watched"] == 0


# ================================================================ finding 9: the notice through the HTTP route and the real queue

def test_the_notice_to_the_previous_number_leaves_after_the_commit_through_the_http_route_and_the_real_queue(w, monkeypatch):
    """Review missing test 10: the notice is handed to the queue by the route's background task, and the sender checks again just before
    the send that the card no longer holds the previous number - a task that ran before the change committed would be cancelled there
    (`withdrawn`) without a trace. Through the real route and the real queue: when the task runs, another connection already reads the
    new number; the previous number gets the notice; its outcome is logged."""
    from smplwise.services.tenants import privacy, wa

    card = w.card(consent="yes")
    seen: list[str] = []
    real = wa.send_previous

    def spy(db, **kw):
        with w.db.connection(mode="read") as conn:
            seen.append(conn.execute("SELECT phone FROM tenant_cards WHERE id = ?", (kw["card_id"],)).fetchone()[0])
        return real(db, **kw)

    monkeypatch.setattr(wa, "send_previous", spy)
    r = w.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "phone": "050-000-0177"})
    assert r.status_code == 200, r.text
    w.settle()
    with w.db.connection(mode="read") as conn:
        now_phone = conn.execute("SELECT phone FROM tenant_cards WHERE id = ?", (card["id"],)).fetchone()[0]
    assert now_phone != card["phone"] and seen == [now_phone], "the background task ran after the commit"
    assert [c["data"]["target"] for c in w.fake.calls] == [card["phone"]] and w.texts() == [privacy.number_notice_text("he")]
    rows = [json.loads(x["detail_json"]) for x in w.activity(card["id"], "privacy.notice")]
    assert rows == [{"kind": "number", "notice": "whatsapp_queued"}, {"kind": "number", "notice": "whatsapp", "outcome": "sent"}], rows
    assert [json.loads(a["details_json"])["state"] for a in w.audits()] == [wa.SENT]


# ================================================================ finding 10: closing a request checks that its row changed

def test_closing_a_request_that_changed_meanwhile_raises_and_changes_nothing(g):
    from smplwise.services.tenants import activity, privacy

    req = _ask(g, PHONE_A, "erase")
    stored = _request(g, req["id"])
    with pytest.raises(privacy.PrivacyError) as e:
        with g.db.connection() as conn:
            privacy._settle(conn, {**stored, "revision": int(stored["revision"]) + 5}, "done", activity.Actor("system", "retention"))
    assert (e.value.status, e.value.code) == (409, "tenants_privacy_moved")
    assert _request(g, req["id"])["state"] == "open"


def _raced(monkeypatch) -> None:
    """The request's row changes between the erasure and its closing (another writer's revision)."""
    from smplwise.services.tenants import privacy

    real = privacy.erase_card

    def erase_then_move(conn, data_dir, card_id, actor, *, request_id=None):
        out = real(conn, data_dir, card_id, actor, request_id=request_id)
        conn.execute("UPDATE tenant_privacy_requests SET revision = revision + 1 WHERE id = ?", (request_id,))
        return out

    monkeypatch.setattr(privacy, "erase_card", erase_then_move)


def test_an_owed_erasure_whose_request_changed_meanwhile_is_rolled_back_and_tried_again(g, monkeypatch):
    """The review's case in the hourly pass: the erasure ran but its request could not be closed - before, it was counted as done, the
    request stayed open and the next pass erased again (another `privacy.erase` row every hour). Now the erasure is rolled back with it,
    counted as failed, and the next pass carries it out once."""
    _seed_person_data(g)
    req = _ask(g, PHONE_A, "erase")
    _remove(g, DANA)
    with monkeypatch.context() as m:
        _raced(m)
        out = _pass(g, _after_the_period(g, DANA))
    assert (out["purged"], out["erased_owed"]) == (1, 0) and out["failed"] >= 1, out
    assert _request(g, req["id"])["state"] == "open" and _stored(g, DANA)["tenant_inquiries"] == 1, "nothing of the erasure is kept"
    assert _logged(g, "privacy.erase") == []
    out = _pass(g, _after_the_period(g, DANA) + dt.timedelta(hours=1))
    assert out["erased_owed"] == 1, out
    assert _request(g, req["id"])["state"] == "done" and _stored(g, DANA) == NOTHING and len(_logged(g, "privacy.erase")) == 1


def test_a_managers_erasure_whose_request_changed_meanwhile_erases_nothing(g, monkeypatch):
    """The same in the management's route: the uniform "changed meanwhile" (409), and nothing of the erasure is kept - before, the erasure
    was committed while the request stayed open."""
    _seed_person_data(g)
    req = _ask(g, PHONE_A, "erase")
    _raced(monkeypatch)
    assert _code(_fulfil(g, req, confirm="ERASE"))[0] == "tenants_privacy_moved"
    assert _request(g, req["id"])["state"] == "open" and _stored(g, DANA) == EVERYTHING
    assert _card(g, DANA)["removed_at"] is None and _card(g, DANA)["name"] == DANA


# ================================================================ finding 11: an erasure open for too long

def _open_since(g, request_id: str, days: float) -> None:
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_privacy_requests SET created_at = ? WHERE id = ?", (_days_ago(days), request_id))


def test_an_erasure_open_for_more_than_30_days_is_an_orange_warning_on_the_health_screen(g):
    """An erasure nobody carried out - typically one that needs another manager on a site with one - no longer waits unseen: the health
    screen shows an orange line with the count (never a name or a building). A copy open as long does not count."""
    from smplwise.i18n import localize
    from smplwise.services import health_report

    erase, copy = _ask(g, PHONE_A, "erase"), _ask(g, PHONE_B, "copy")
    _open_since(g, erase["id"], 31)
    _open_since(g, copy["id"], 40)
    with g.db.connection(mode="read") as conn:
        check = health_report.tenants_privacy_check(conn)
    with g.db.connection() as conn:
        report = health_report.build(g.settings, conn, probe=False)
    assert check is not None and check["status"] == "warn" and check["meta"] == {"erasures": 1, "days": 30}, check
    he, en = (json.dumps(localize(check, lang), ensure_ascii=False) for lang in ("he", "en"))
    assert "יותר מ־30 יום: 1" in he and "more than 30 days: 1" in en, (he, en)
    for name in (DANA, ELI):
        assert name not in he and name not in en
    line = [c for c in report["checks"] if c["id"] == "tenants_privacy"]
    assert len(line) == 1 and line[0]["level"] == "warning", line


def test_no_health_line_without_an_overdue_erasure_or_while_the_module_is_off(g):
    from smplwise.services import health_report
    from tenants_gate_world import set_switch

    erase = _ask(g, PHONE_A, "erase")
    _open_since(g, erase["id"], 29)
    with g.db.connection(mode="read") as conn:
        assert health_report.tenants_privacy_check(conn) is None, "29 days: not yet"
    done = _ask(g, PHONE_B, "erase")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_privacy_requests SET state = 'declined', reason = 'not_verified', handled_at = ? WHERE id = ?",
                     (_days_ago(1), done["id"]))
    _open_since(g, done["id"], 40)
    _open_since(g, erase["id"], 31)
    set_switch(g.db, "tenants.enabled", False)
    with g.db.connection(mode="read") as conn:
        assert health_report.tenants_privacy_check(conn) is None, "the module is off: nothing to say"
    set_switch(g.db, "tenants.enabled", True)
    with g.db.connection(mode="read") as conn:
        assert health_report.tenants_privacy_check(conn)["meta"]["erasures"] == 1, "a handled request never counts"


# ================================================================ finding 12: the operator guides

ROOT = Path(__file__).resolve().parents[3]


def test_the_operator_guides_say_a_restore_does_not_bring_back_a_removed_card():
    """Since TENANTS-RESTORE-REPLAYS-REMOVAL-2730 a restore removes again every card the log says was removed - also one removed by
    mistake. The guides say so, and what to do instead (a new card)."""
    en = (ROOT / "smplwise_vms" / "DOCS.md").read_text(encoding="utf-8")
    he = (ROOT / "smplwise_vms" / "DOCS_HE.md").read_text(encoding="utf-8")
    guide = (ROOT / "docs" / "user-guide" / "he" / "60-backup_HE.md").read_text(encoding="utf-8")
    assert "A restore does not bring back a resident card that was removed" in en and "create a new card" in en
    for text in (he, guide):
        assert "שחזור גיבוי לא מחזיר כרטיס דייר שהוסר" in text and "כרטיס חדש" in text


# ================================================================ the train's addition (2.73): the demo guard of the privacy notices

def test_no_privacy_notice_leaves_while_a_demo_runs_and_its_outcome_is_recorded_like_the_other_senders(g, monkeypatch):
    """TENANTS-DEMO-2730 keeps every resident's message and pairing code inside while a demo runs (`wa._demo`, checked before any sender,
    the real one or a test's fake). The two privacy notices are senders too: to the previous number after a number change
    (`send_previous`) and to a card that left within the wait (`send_left`). In a demo neither reaches the sending side; the outcome is
    final at once - `not_sent` with the closed reason `channel_unavailable`, as for a message or a code - and the caller records it as
    usual (the `privacy.notice` outcome row; the request's notice `whatsapp_failed`)."""
    from smplwise.services.tenants import activity, privacy, store, wa

    _whatsapp_reaches(g, monkeypatch, DANA)
    _whatsapp_reaches(g, monkeypatch, ELI)
    with g.db.connection() as conn:  # the management changes Eli's number (outside the demo); the notice's job for his previous number
        before = store.get_card(conn, g.cards[ELI]["id"])
        after = store.update_card(conn, before["id"], before["revision"], {"phone": MINE}, actor=activity.Actor("user", "dev-noa"))
        job = privacy.number_notice(conn, before, after, activity.Actor("user", "dev-noa"))
    assert job is not None
    _remove(g, DANA)
    monkeypatch.setattr(g.db, "demo", True, raising=False)
    monkeypatch.setattr(g.c.app.state.db, "demo", True, raising=False)  # the operator app's handle (the record route's notice)
    # the interface itself: final at once, the sending side never reached
    handles = [wa.send_previous(g.db, card_id=job["card_id"], phone=job["phone"], phone_key=job["phone_key"], text=job["text"], ref="p-1"),
               wa.send_left(g.db, card_id=g.cards[DANA]["id"], text="a notice", ref="l-1")]
    assert [(h.wait(1).state, h.wait(1).reason) for h in handles] == [(wa.NOT_SENT, "channel_unavailable")] * 2
    # through the callers: the number notice, and the notice of an erasure recorded for Dana right after her removal
    privacy.dispatch_number_notice(g.db, job)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    assert req["notice"] == "whatsapp_queued" and req["on_hold"] is True, req
    assert g.wa.previous == [] and g.wa.left == [] and g.wa.messages == [], "nothing reached the (faked) sending side"
    eli = [json.loads(x["detail_json"]) for x in _logged(g, "privacy.notice") if x["card_id"] == g.cards[ELI]["id"]]
    assert eli == [{"kind": "number", "notice": "whatsapp_queued"}, {"kind": "number", "notice": "whatsapp", "outcome": "not_sent"}], eli
    assert _notices(g, "erase") == [{"kind": "erase", "notice": "whatsapp_queued"}, {"kind": "erase", "notice": "whatsapp", "outcome": "not_sent"}]
    assert _request(g, req["id"])["notice"] == "whatsapp_failed"
