"""TENANTS-PRIVACY-BEHALF-HARDEN-2720 (docs/changes/TENANTS-PRIVACY-BEHALF-HARDEN-2720.md): the remaining findings of the third review of
a privacy request recorded on a resident's behalf (row TENANTS-PRIVACY-ON-BEHALF, 2.71; its tests: test_tenants_privacy_on_behalf_2710.py,
whose helpers and world are reused here).

What is pinned here:
* M2 - the block after "I did not ask for this", the cap of records on the resident's behalf and the one-a-day WhatsApp notice belong to
  the person, not to one card: every card that holds the number counts (a removed card too, until it is purged and its number cleared),
  so removing the card and adding it again starts nothing afresh; a card without a number counts alone;
* M3 - a restore (replace) does not bring back a request the resident said they did not ask for, and does not reset the block or the
  cap: the activity log, which every restore merges and never replaces, decides;
* L1 - a refusal by one of the protections (the cap, the block, "another manager carries it out") leaves an activity row and an audit
  row; so does the recorder's own early attempt;
* L2 - the restore's audit row counts the requests it gave the legacy wait (`held`) and the ones it withdrew again (`withdrawn`); the
  restore's answer keeps its four counts;
* L3 - a database that ran an earlier text of migration 0253 (a pilot build) gets the current table at start-up: the new notice words,
  `whatsapp_at`, the indexes and the legacy wait;
* L5 - an early attempt (and every refusal above) is logged once per person, card and refusal a day (UTC).

Time is set by the test (`privacy._now`, and the log's own clock where a day boundary matters), never slept. Every name, number and
address here is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B
from test_tenants_privacy_on_behalf_2710 import (DANA, ELI, T0, _at, _decline, _fulfil, _listed, _logged, _manager, _not_requested, _record,
                                                 _requests, _signed_in, _user_id, _whatsapp_reaches)
from test_tenants_privacy_on_behalf_2710 import g  # noqa: F401 - a fixture

UTC = dt.timezone.utc
UNIT = {DANA: "a5", ELI: "a9"}
# migration 0253 as a pilot build of round 2 ran it (before `whatsapp_at`, the new notice words and the backfill) - the review's L3
ROUND2_0253 = """ALTER TABLE tenant_privacy_requests ADD COLUMN hold_until TEXT;
ALTER TABLE tenant_privacy_requests ADD COLUMN notice TEXT NOT NULL DEFAULT ''
  CHECK (notice IN ('', 'app', 'whatsapp', 'app_whatsapp', 'none', 'off', 'failed'));
ALTER TABLE tenant_privacy_requests ADD COLUMN withdrawn_why TEXT
  CHECK (withdrawn_why IS NULL OR withdrawn_why IN ('number_changed', 'card_purged', 'not_requested'));
"""


def _again(g, who: str) -> str:
    """The management removes the card and adds a new one for the same apartment and number (a new card id). Returns the old id."""
    card = g.card_now(who)
    r = g.c.delete(f"{API}/tenants/cards/{card['id']}?revision={card['revision']}")
    assert r.status_code == 200, r.text
    fresh = g.card(UNIT[who], who, {DANA: PHONE_A, ELI: PHONE_B}[who])
    assert fresh["id"] != card["id"]
    return card["id"]


def _code(r) -> str:
    assert r.status_code == 409, r.text
    return r.json()["code"]


def _traces(g, action: str = "privacy.refused") -> list[tuple[str, str, dict]]:
    return [(x["actor_ref"], x["card_id"], json.loads(x["detail_json"])) for x in _logged(g, action)]


def _audited(g, action: str = "tenants.privacy.refused") -> list[tuple[str, dict]]:
    return [(x["actor_username"], json.loads(x["details_json"])) for x in
            g.rows("SELECT actor_username, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)]


def _log_clock(monkeypatch, at: str) -> None:
    """The log's clock (the row's `at`) and the module's day of a trace: one fixed instant, so a test never straddles midnight UTC."""
    from smplwise.services.tenants import activity, privacy

    monkeypatch.setattr(activity, "now_iso", lambda: at)
    monkeypatch.setattr(privacy, "now_iso", lambda: at)


def _restore(g, e: dict, mode: str = "replace"):
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": mode, "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    return r


def _restore_audit(g) -> dict:
    trace = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after' ORDER BY rowid")
    return json.loads(trace[-1]["details_json"])


# ================================================================ M2: the person, not the card

def test_removing_the_card_and_adding_it_again_keeps_the_block_and_the_whatsapp_limit(g, monkeypatch):
    """R3 M2, the review's scenario: the resident said "I did not ask for this"; the manager removes the card, adds a new card for the
    same apartment and number, and records the erasure again. The block holds (409, nothing written, no WhatsApp); the other kind may
    be recorded, but the number had a WhatsApp notice in the last 24 hours, so this one is held."""
    _at(monkeypatch, T0)
    _whatsapp_reaches(g, monkeypatch, ELI)
    eli = _signed_in(g, PHONE_B)
    noa = _manager(g)
    req = _record(g, ELI, "erase", noa).json()["request"]
    assert req["notice"] == "page_whatsapp_queued"
    assert _not_requested(g, eli, req).status_code == 200
    assert _code(_record(g, ELI, "erase", noa)) == "tenants_privacy_resident_cancelled"
    _again(g, ELI)
    _whatsapp_reaches(g, monkeypatch, ELI)  # the new card agreed to WhatsApp too
    before = len(_requests(g))
    assert _code(_record(g, ELI, "erase", noa)) == "tenants_privacy_resident_cancelled"
    assert len(_requests(g)) == before and len(g.wa.messages) == 1
    copy = _record(g, ELI, "copy", noa)
    assert copy.status_code == 200, copy.text
    assert copy.json()["request"]["notice"].endswith("whatsapp_limited"), copy.json()["request"]["notice"]
    assert len(g.wa.messages) == 1


def test_removing_the_card_and_adding_it_again_keeps_the_cap(g, monkeypatch):
    """R3 M2: three records on the resident's behalf in 30 days, then the card is removed and added again - the fourth is still 409."""
    _at(monkeypatch, T0)
    noa = _manager(g)
    for _ in range(3):
        r = _record(g, ELI, "erase", noa)
        assert r.status_code == 200, r.text
        assert _decline(g, r.json()["request"], noa, reason="duplicate").status_code == 200
    assert _code(_record(g, ELI, "erase", noa)) == "tenants_privacy_behalf_limit"
    _again(g, ELI)
    before = len(_requests(g))
    assert _code(_record(g, ELI, "erase", noa)) == "tenants_privacy_behalf_limit"
    assert len(_requests(g)) == before


def test_two_cards_of_one_number_share_the_block(g, monkeypatch):
    """R3 test gap 9: Dana has a second card on her number (another apartment). She said "I did not ask for this" about an erasure
    recorded for one card: no erasure is recorded on her behalf for the other card either; a copy may be."""
    _at(monkeypatch, T0)
    g.card("a9", "דנה לוי ב", PHONE_A)
    dana = _signed_in(g)
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    assert _not_requested(g, dana, req).status_code == 200
    assert _code(_record(g, "דנה לוי ב", "erase", noa)) == "tenants_privacy_resident_cancelled"
    assert _record(g, "דנה לוי ב", "copy", noa).status_code == 200


def test_cards_without_a_number_count_alone(g, monkeypatch):
    """R3 M2: a card without a number has no person to group by - its own records count, never those of every other card without one."""
    _at(monkeypatch, T0)
    g.card("a9", "נעמה בלי טלפון", None)
    g.card("a5", "יוסי בלי טלפון", None)
    for _ in range(3):
        r = _record(g, "נעמה בלי טלפון", "copy")
        assert r.status_code == 200, r.text
        assert _decline(g, r.json()["request"]).status_code == 200
    assert _code(_record(g, "נעמה בלי טלפון", "copy")) == "tenants_privacy_behalf_limit"
    assert _record(g, "יוסי בלי טלפון", "copy").status_code == 200


# ================================================================ M3: a restore

def test_a_restore_does_not_bring_back_a_request_the_resident_said_they_did_not_ask_for(g, monkeypatch):
    """R3 M3, the review's scenario: an erasure recorded on Dana's behalf, an archive (the nightly one), then Dana says "I did not ask
    for this", then the archive is restored (replace). The request stays withdrawn - with the time and the device of her answer - the
    block holds, and after the original wait no manager can carry it out. The restore's audit row counts it; its answer is unchanged."""
    _at(monkeypatch, T0)
    dana = _signed_in(g)
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    e = g.c.post(f"{API}/backups", json={"note": "before the answer"}).json()
    assert _not_requested(g, dana, req).status_code == 200
    answer = g.rows("SELECT at, actor_ref FROM tenant_activity WHERE action = 'privacy.withdrawn' AND actor_kind = 'resident'")
    assert [x["actor_ref"] for x in answer] == [dana["device_id"]]
    r = _restore(g, e)
    row = g.rows("SELECT state, withdrawn_why, handled_at, handled_by FROM tenant_privacy_requests WHERE id = ?", req["id"])[0]
    assert row == {"state": "withdrawn", "withdrawn_why": "not_requested", "handled_at": answer[0]["at"], "handled_by": dana["device_id"]}
    assert set(r.json()["tenants"]) == {"phones_ended", "erased", "purged", "removed", "failed"}, "the answer keeps its counts (+ removed)"
    assert _restore_audit(g)["withdrawn"] == 1
    withdrawn = [(x["actor_ref"], json.loads(x["detail_json"])) for x in _logged(g, "privacy.withdrawn")]
    assert withdrawn[-1] == ("restore", {"kind": "erase", "why": "not_requested"}), withdrawn
    assert _code(_record(g, DANA, "erase", noa)) == "tenants_privacy_resident_cancelled"
    _at(monkeypatch, T0 + dt.timedelta(days=8))
    listed = [x for x in _listed(g) if x["id"] == req["id"]][0]
    assert listed["state"] == "withdrawn"
    assert _fulfil(g, listed, confirm="ERASE").status_code == 409
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", g.cards[DANA]["id"])[0]["purged_at"] is None


def test_a_restore_of_an_archive_older_than_the_records_keeps_the_block_and_the_cap(g, monkeypatch):
    """R3 M3: the archive was made before anything was recorded. After the restore the requests are gone, but the log is not: the
    block after "I did not ask for this" and the cap of three records in 30 days still hold."""
    _at(monkeypatch, T0)
    noa = _manager(g)  # the manager's role is older than the archive (a restore brings the archive's roles back)
    e = g.c.post(f"{API}/backups", json={"note": "before the records"}).json()
    dana = _signed_in(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    assert _not_requested(g, dana, req).status_code == 200
    for _ in range(3):
        r = _record(g, ELI, "erase", noa)
        assert r.status_code == 200, r.text
        assert _decline(g, r.json()["request"], noa, reason="duplicate").status_code == 200
    assert _code(_record(g, ELI, "erase", noa)) == "tenants_privacy_behalf_limit"
    _restore(g, e)
    assert _requests(g) == []
    assert _code(_record(g, DANA, "erase", noa)) == "tenants_privacy_resident_cancelled"
    assert _code(_record(g, ELI, "erase", noa)) == "tenants_privacy_behalf_limit"
    assert _requests(g) == []


def test_a_merge_restore_keeps_the_answer_too(g, monkeypatch):
    """R3 M3: a merge restore keeps the withdrawn request as it is (the review saw it); pinned with the new step in place."""
    _at(monkeypatch, T0)
    dana = _signed_in(g)
    req = _record(g, DANA, "erase", _manager(g)).json()["request"]
    e = g.c.post(f"{API}/backups", json={"note": "before the answer"}).json()
    assert _not_requested(g, dana, req).status_code == 200
    _restore(g, e, mode="merge")
    assert g.rows("SELECT state, withdrawn_why FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [
        {"state": "withdrawn", "withdrawn_why": "not_requested"}]


# ================================================================ L1 / L5: refusals leave a trace, once a day

def test_a_refused_record_is_logged_and_audited_once_a_day_per_person_card_and_refusal(g, monkeypatch):
    """R3 L1: the block and the cap refuse (409) and leave an activity row and an audit row (`privacy.refused` with the kind and why),
    nothing else is written. L5: pressing again the same day adds no row; another manager's refusal is a row of its own; the next day
    (UTC) the same refusal is a new row."""
    _at(monkeypatch, T0)
    _log_clock(monkeypatch, "2026-12-18T09:00:00Z")
    dana = _signed_in(g)
    noa = _manager(g)
    req = _record(g, DANA, "erase", noa).json()["request"]
    assert _not_requested(g, dana, req).status_code == 200
    for _ in range(3):
        assert _code(_record(g, DANA, "erase", noa)) == "tenants_privacy_resident_cancelled"
    for _ in range(3):
        r = _record(g, ELI, "copy", noa)
        assert _decline(g, r.json()["request"], noa, reason="duplicate").status_code == 200
    for _ in range(2):
        assert _code(_record(g, ELI, "copy", noa)) == "tenants_privacy_behalf_limit"
    assert _code(_record(g, ELI, "copy")) == "tenants_privacy_behalf_limit"  # the system administrator: another person
    noa_id, joni_id, dana_card, eli_card = _user_id("noa"), _user_id("joni"), g.cards[DANA]["id"], g.cards[ELI]["id"]
    assert _traces(g) == [(noa_id, dana_card, {"kind": "erase", "why": "resident_cancelled"}),
                          (noa_id, eli_card, {"kind": "copy", "why": "behalf_limit"}),
                          (joni_id, eli_card, {"kind": "copy", "why": "behalf_limit"})]
    audited = _audited(g)
    assert [(who, d["why"], d["kind"]) for who, d in audited] == [("noa", "resident_cancelled", "erase"), ("noa", "behalf_limit", "copy"),
                                                                  ("joni", "behalf_limit", "copy")]
    assert len(_requests(g)) == 4, "a refusal writes no request"
    _log_clock(monkeypatch, "2026-12-19T09:00:00Z")
    assert _code(_record(g, DANA, "erase", noa)) == "tenants_privacy_resident_cancelled"
    assert len(_traces(g)) == 4 and len(_audited(g)) == 4


def test_the_recorders_own_attempt_to_carry_it_out_is_logged_and_audited(g, monkeypatch):
    """R3 L1: the recorder trying to carry out the erasure they recorded is refused (409 `tenants_privacy_second_manager`, before the wait
    is even looked at) - and now leaves a trace, with the wait when it had not ended; once a day (L5). After the wait the same refusal
    is a row without it."""
    _at(monkeypatch, T0)
    _log_clock(monkeypatch, "2026-12-18T09:00:00Z")
    noa = _manager(g)
    req = _record(g, ELI, "erase", noa).json()["request"]
    for _ in range(3):
        assert _code(_fulfil(g, req, noa, confirm="ERASE")) == "tenants_privacy_second_manager"
    eli_card = g.cards[ELI]["id"]
    early = {"kind": "erase", "why": "second_manager", "request": req["id"], "hold_until": "2026-12-24T08:00:00Z"}
    assert _traces(g) == [(_user_id("noa"), eli_card, early)]
    assert [(who, d["why"], d["hold_until"]) for who, d in _audited(g)] == [("noa", "second_manager", "2026-12-24T08:00:00Z")]
    _at(monkeypatch, T0 + dt.timedelta(days=8))
    assert _code(_fulfil(g, req, noa, confirm="ERASE")) == "tenants_privacy_second_manager"
    assert _traces(g)[-1] == (_user_id("noa"), eli_card, {"kind": "erase", "why": "second_manager", "request": req["id"]})
    assert g.rows("SELECT purged_at FROM tenant_cards WHERE id = ?", eli_card)[0]["purged_at"] is None


def test_an_early_attempt_is_logged_once_a_day_per_request_and_manager(g, monkeypatch):
    """R3 L5: every early attempt is still refused (409), but it writes one activity row and one audit row per manager and request a day
    (UTC) - pressing again cannot fill the log or the resident's own copy. Another manager is a row of their own; the next day too."""
    _at(monkeypatch, T0)
    _log_clock(monkeypatch, "2026-12-18T09:00:00Z")
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    for _ in range(4):
        assert _code(_fulfil(g, req, confirm="ERASE")) == "tenants_privacy_on_hold"
    ron = g.bind("ron", "tenants_manager", "building", g.ids["building"])
    for _ in range(2):
        assert _code(_fulfil(g, req, ron, confirm="ERASE")) == "tenants_privacy_on_hold"
    held = {"kind": "erase", "hold_until": "2026-12-24T08:00:00Z"}
    assert _traces(g, "privacy.erase_held") == [(_user_id("joni"), g.cards[ELI]["id"], held), (_user_id("ron"), g.cards[ELI]["id"], held)]
    assert [who for who, _d in _audited(g, "tenants.privacy.erase_held")] == ["joni", "ron"]
    _log_clock(monkeypatch, "2026-12-19T09:00:00Z")
    assert _code(_fulfil(g, req, confirm="ERASE")) == "tenants_privacy_on_hold"
    assert len(_traces(g, "privacy.erase_held")) == 3 and len(_audited(g, "tenants.privacy.erase_held")) == 3


# ================================================================ L2: the restore's audit row counts the legacy wait

def test_the_restores_audit_row_counts_the_requests_given_the_legacy_wait(g, monkeypatch):
    """R3 L2: a restore of an archive from before 0253 gives an open erasure recorded on the resident's behalf the legacy wait; the
    restore's audit row now says how many (`held`), beside `withdrawn`; the answer keeps its four counts."""
    _at(monkeypatch, T0)
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    with g.db.connection() as conn:  # the row as a 2.70 archive holds it
        conn.execute("UPDATE tenant_privacy_requests SET hold_until = NULL, notice = '' WHERE id = ?", (req["id"],))
    e = g.c.post(f"{API}/backups", json={"note": "before 0253"}).json()
    _at(monkeypatch, T0 + dt.timedelta(days=2))
    r = _restore(g, e)
    assert set(r.json()["tenants"]) == {"phones_ended", "erased", "purged", "removed", "failed"}  # TENANTS-RESTORE-REPLAYS-REMOVAL-2730: + removed
    counts = _restore_audit(g)
    assert (counts["held"], counts["withdrawn"]) == (1, 0), counts
    assert g.rows("SELECT hold_until FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [{"hold_until": "2026-12-26T08:00:00Z"}]


def test_the_legacy_wait_run_twice_does_not_move(g, monkeypatch):
    """R3 test gap 5: `hold_legacy` a second time (a second start, a second pass) finds nothing and moves no date."""
    from smplwise.services.tenants import privacy

    _at(monkeypatch, T0)
    req = _record(g, ELI, "erase", _manager(g)).json()["request"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_privacy_requests SET hold_until = NULL, notice = '' WHERE id = ?", (req["id"],))
        assert privacy.hold_legacy(conn) == 1
    _at(monkeypatch, T0 + dt.timedelta(days=3))
    with g.db.connection() as conn:
        assert privacy.hold_legacy(conn) == 0
    assert g.rows("SELECT hold_until, notice FROM tenant_privacy_requests WHERE id = ?", req["id"]) == [
        {"hold_until": "2026-12-24T08:00:00Z", "notice": "none"}]


# ================================================================ L3: a database that ran an earlier 0253

def test_a_database_that_ran_the_earlier_0253_gets_the_current_table_at_start(settings, tmp_path, monkeypatch):
    """R3 L3: a pilot build of round 2 recorded 0253 without `whatsapp_at` and with the earlier notice words. The released 0253 never runs
    there again (the number is recorded), so every record on a resident's behalf would fail. The start-up step rebuilds the table: the
    current columns, CHECKs and indexes; the earlier words mapped to the current ones (a WhatsApp notice never confirmed stays
    `queued`); an open erasure recorded on the resident's behalf without a wait gets the legacy wait; a second start changes nothing."""
    import shutil

    from smplwise import db as dbmod
    from smplwise.main import create_app

    real = dbmod.MIGRATIONS_DIR
    pilot = tmp_path / "pilot-0253"
    pilot.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < 253:
            shutil.copy(f, pilot / f.name)
    (pilot / "0253_tenants_privacy_behalf.sql").write_text(ROUND2_0253, encoding="utf-8")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", pilot)
    database = dbmod.Database(settings.db_path)
    assert 253 in database.migrate()
    rows = (("r-app", "copy", "open", "app", None), ("r-wa", "erase", "declined", "whatsapp", None),
            ("r-both", "copy", "done", "app_whatsapp", None), ("r-failed", "erase", "withdrawn", "failed", None),
            ("r-none", "erase", "open", "none", "2026-12-20T08:00:00Z"), ("r-off", "copy", "declined", "off", None),
            ("r-legacy", "erase", "open", "", None))
    with database.connection() as conn:
        for rid, kind, state, notice, hold in rows:
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, asked_by, created_at, notice, hold_until) "
                         "VALUES (?, ?, 'b', ?, ?, 'management', 'dev-noa', '2026-12-10T08:00:00Z', ?, ?)", (rid, f"c-{rid}", kind, state, notice, hold))
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    before = dt.datetime.now(UTC).replace(microsecond=0)
    create_app(settings)
    after = dt.datetime.now(UTC)
    with database.connection(mode="read") as conn:
        cols = {r[1] for r in conn.execute("PRAGMA table_info(tenant_privacy_requests)")}
        got = {r["id"]: dict(r) for r in conn.execute("SELECT * FROM tenant_privacy_requests")}
        indexes = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'tenant_privacy_requests' "
                                              "AND sql IS NOT NULL")}
        leftovers = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE name LIKE 'tenant_privacy_requests%' AND type = 'table'")]
    assert {"hold_until", "notice", "withdrawn_why", "whatsapp_at"} <= cols
    assert leftovers == ["tenant_privacy_requests"]
    assert indexes == {"idx_tenant_privacy_requests_building", "idx_tenant_privacy_requests_card", "uq_tenant_privacy_requests_open",
                       "idx_tenant_privacy_requests_handled"}
    assert {k: (v["notice"], v["whatsapp_at"]) for k, v in got.items() if k != "r-legacy"} == {
        "r-app": ("page", None), "r-wa": ("whatsapp_queued", "2026-12-10T08:00:00Z"),
        "r-both": ("page_whatsapp_queued", "2026-12-10T08:00:00Z"), "r-failed": ("whatsapp_failed", "2026-12-10T08:00:00Z"),
        "r-none": ("none", None), "r-off": ("off", None)}
    assert got["r-none"]["hold_until"] == "2026-12-20T08:00:00Z", "a wait round 2 set is kept"
    hold = dt.datetime.strptime(got["r-legacy"]["hold_until"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
    assert before + dt.timedelta(days=7) <= hold <= after + dt.timedelta(days=7) and got["r-legacy"]["notice"] == "none"
    with database.connection() as conn:
        # the current words are accepted, the earlier ones refused, and one open request per card and kind still holds
        conn.execute("UPDATE tenant_privacy_requests SET notice = 'page_whatsapp_limited', whatsapp_at = '2026-12-10T08:00:00Z' WHERE id = 'r-app'")
        with pytest.raises(Exception):
            conn.execute("UPDATE tenant_privacy_requests SET notice = 'app' WHERE id = 'r-app'")
        with pytest.raises(Exception):
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, created_at) "
                         "VALUES ('r-twice', 'c-r-app', 'b', 'copy', 'open', 'app', '2026-12-11T08:00:00Z')")
    from smplwise.services.tenants import privacy_schema

    with database.connection() as conn:
        assert privacy_schema.ensure_schema(conn) == [], "a second start changes nothing"
