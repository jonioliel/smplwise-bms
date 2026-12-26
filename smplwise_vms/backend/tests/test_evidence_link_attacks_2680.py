"""EVIDENCE-LINK-2680: the attempts to break an evidence link. An expired and a withdrawn link - also in the middle of a video - a guessed code,
link and session, a second device, another link's transfer and file number, path tricks, ranges, more bytes than the budget, a deactivated
sender, a deleted file, the module key replaced; and what the answers, the log and the stored rows give away.
What the feature does is in test_evidence_link_2680.py; the shared world is evidence_link_world.py."""
from __future__ import annotations

import hashlib
import json
import logging
import threading

import pytest
from conftest import as_user
from evidence_link_world import API, CAMERA, MP4, PART, PUBLIC, T0, UNIFORM_404, Device, add, gone, w  # noqa: F401 - w is the fixture

from smplwise.services import evidence_links as E, evidence_package as pkg
from smplwise.services.tickets import links, public_evidence as PE


def together(*calls):
    """Run the calls at the same moment; their results in call order."""
    gate, out = threading.Barrier(len(calls)), [None] * len(calls)

    def go(i):
        gate.wait()
        out[i] = calls[i]()

    ts = [threading.Thread(target=go, args=(i,)) for i in range(len(calls))]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    return out


def wrong_codes(code, n):
    return [f"{(int(code) + i) % 10 ** 8:08d}" for i in range(1, n + 1)]


# ---------------------------------------------------------------- expired, withdrawn

def test_an_expired_link_is_gone_to_the_second_and_its_file_is_deleted(w):
    w.turn_on()
    link = w.made(hours=24)
    d = Device(w, link)
    d.enter(link.code)
    w.clock.t = T0 + 24 * 3600 - 1
    t = d.start(0).json()
    assert d.part(t["transfer"], 0).status_code == 200 and d.look().json()["state"] == "open"
    w.clock.t = T0 + 24 * 3600
    for r in (d.look(), d.start(1), d.part(t["transfer"], 1), d.post("receipt", {"transfer": t["transfer"], "match": True}), d.post("leave", {}), d.enter(link.code)):
        assert gone(r)
    assert w.folders() == [link.id]
    w.janitor()
    assert w.folders() == []
    row = w.detail(link.id)
    assert row["link"]["state"] == "expired" and row["events"][0]["kind"] == "ended" and row["events"][0]["detail"] == "expired"
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code").json()["code"] == "evidence_link_ended", "no new code brings it back"


def test_a_withdrawal_stops_a_running_video_at_its_next_part(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    assert t["parts"] == 5 and d.part(t["transfer"], 0).status_code == 200
    r = w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw")
    assert r.status_code == 200 and r.json()["changed"] is True and r.json()["link"]["state"] == "ended"
    assert w.folders() == [], "the package goes at once, not at the next housekeeping"
    for n in range(5):
        assert gone(d.part(t["transfer"], n))
        assert gone(d.part(t["transfer"], n, Range="bytes=0-100")), "a range on a withdrawn video"
    assert gone(d.look()) and gone(d.start(2)) and gone(d.enter(link.code))
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw").json()["changed"] is False
    assert len(w.audit("case.link.withdraw")) == 1
    # nor does a switch off and on or the housekeeping revive it
    w.c.put(f"{API}/evidence-links/settings", json={"enabled": False})
    w.turn_on()
    w.janitor()
    assert gone(Device(w, link).look())


def test_a_withdrawal_holds_even_while_the_file_is_still_on_the_disk(w, monkeypatch):
    """The database decides, not the file: a package that could not be deleted yet is not served either."""
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(0).json()
    real = pkg.remove
    monkeypatch.setattr(pkg, "remove", lambda *_a: False)
    w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw")
    assert w.folders() == [link.id] and gone(d.part(t["transfer"], 0)) and gone(d.look())
    assert w.rows("SELECT purged_at FROM evidence_links")[0]["purged_at"] is None
    monkeypatch.setattr(pkg, "remove", real)
    w.janitor()
    assert w.folders() == [] and w.rows("SELECT purged_at FROM evidence_links")[0]["purged_at"] is not None


# ---------------------------------------------------------------- guessing

def test_guessing_the_code_kills_it_for_good_after_five(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    wrong = wrong_codes(link.code, 5)
    left = []
    for code in wrong[:4]:
        r = d.enter(code)
        assert r.status_code == 403 and r.json()["code"] == "evidence_code_wrong"
        left.append(r.json()["attempts_left"])
    assert left == [4, 3, 2, 1]
    assert d.enter(wrong[4]).json() == {"code": "evidence_code_blocked"}
    w.clock.advance(48 * 3600)
    assert d.enter(link.code).json() == {"code": "evidence_code_blocked"}, "no timer opens it again, not even for the right code"
    assert d.look().json()["state"] == "blocked"
    log = w.detail(link.id)
    assert log["link"]["state"] == "blocked" and log["link"]["code"]["wrong"] == 5
    kinds = [e["kind"] for e in log["events"]]
    assert kinds.count("code_wrong") + kinds.count("code_blocked") >= 5 and "code_blocked" in kinds
    assert sum(1 for r in w.audit("case.link.unlock") if r["decision"] == "denied") >= 5
    fresh = w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code").json()
    assert fresh["url"] == link.url and fresh["link"]["code"]["state"] == "active" and fresh["link"]["code"]["wrong"] == 0
    assert d.enter(fresh["code"]).status_code == 200


def test_parallel_guesses_get_no_extra_tries(w):
    w.turn_on()
    link = w.made()
    devices = [Device(w, link, peer=f"198.51.{i}.7") for i in range(12)]
    codes = [r.json()["code"] for r in together(*[lambda d=d, c=c: d.enter(c) for d, c in zip(devices, wrong_codes(link.code, 12))])]
    assert codes.count("evidence_code_wrong") == 4 and codes.count("evidence_code_blocked") == 8, codes
    assert w.rows("SELECT code_failures, code_state FROM evidence_links") == [{"code_failures": 5, "code_state": "blocked"}]


def test_what_is_not_a_code_costs_no_attempt(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    good = {"code": link.code, "name": "כהן"}
    for body in ({**good, "code": "1234567"}, {**good, "code": "123456789"}, {**good, "code": "1234567a"}, {**good, "code": "١٢٣٤٥٦٧٨"}, {**good, "code": 12345678},
                 {"code": link.code}, {**good, "name": " "}, {**good, "name": "x" * 81}, {**good, "name": "‮‮‮"}, {**good, "admin": True}, [], "x"):
        assert d.post("open", body).status_code == 422, body
    assert w.rows("SELECT code_failures, code_state FROM evidence_links") == [{"code_failures": 0, "code_state": "active"}]
    assert Device(w, link, peer="203.0.113.5").enter(link.code).status_code == 200


def test_a_guessed_link_is_the_same_404_and_locks_the_network(w):
    w.turn_on()
    link = w.made()
    flipped = ("A" if link.token[0] != "A" else "B") + link.token[1:]
    stranger = Device(w, token=flipped, peer="203.0.113.9")
    codes = [stranger.look().status_code for _ in range(25)]
    assert codes[0] == 404 and codes[-1] == 429 and set(codes) == {404, 429}
    for bad in ("x", link.token[:-1], link.token + "A", "../" + link.token[3:], "A" * 32):
        assert gone(Device(w, token=bad, peer="203.0.114.9").look()), bad
    assert gone(Device(w, peer="203.0.115.9").look()), "no token at all"
    assert Device(w, link).look().status_code == 200, "another network is not touched"


def test_a_guessed_or_old_session_opens_nothing(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    for value in ("A" * 43, "x", "", link.token, "0" * 64):
        d.session = value
        assert d.look().json()["state"] == "code"
        r = d.start(0)
        assert r.status_code == 403 and r.json() == {"code": "evidence_session"}
    d = Device(w, link, peer="203.0.113.6")
    d.enter(link.code)
    w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code")
    assert d.start(0).json()["code"] == "evidence_session" and d.look().json()["state"] == "code", "a new code ends the open device"
    assert w.rows("SELECT session_hash FROM evidence_links")[0]["session_hash"] is None


# ---------------------------------------------------------------- a second device, another link

def test_a_second_device_is_turned_away_and_the_sender_sees_it(w):
    w.turn_on()
    link = w.made()
    first, second = Device(w, link), Device(w, link, peer="203.0.113.40", agent="Mozilla/5.0 (iPhone) Safari/604.1")
    assert first.enter(link.code).status_code == 200
    assert second.look().json()["state"] == "used"
    for code in (link.code, "00000000", link.code):
        r = second.enter(code, name="מישהו אחר")
        assert r.status_code == 409 and r.json() == {"code": "evidence_code_used"}, "right or wrong: the same answer"
    assert second.start(0).json()["code"] == "evidence_session"
    log = w.detail(link.id)
    refused = [e for e in log["events"] if e["kind"] == "refused"]
    assert len(refused) == 1 and refused[0]["device"] == "Safari · iOS" and log["link"]["device"]["name"] == "רב סמל כהן"
    assert first.look().json()["state"] == "open", "the first device is not disturbed"
    # the transfer of the first device is of no use to the second, even with the link in hand
    t = first.start(1).json()
    second.session = "B" * 43
    assert second.part(t["transfer"], 0).status_code == 403


def test_the_code_is_taken_once_when_devices_race(w):
    w.turn_on()
    link = w.made()
    devices = [Device(w, link, peer=f"198.51.{i}.7") for i in range(6)]
    assert sorted(r.status_code for r in together(*[lambda d=d: d.enter(link.code) for d in devices])) == [200, 409, 409, 409, 409, 409]
    assert sum(1 for d in devices if d.look().json()["state"] == "open") == 1


def test_another_links_transfer_session_and_file_numbers_are_worth_nothing(w):
    w.turn_on()
    mine, theirs = w.made(), w.made(w.snap)
    a, b = Device(w, mine), Device(w, theirs)
    a.enter(mine.code)
    b.enter(theirs.code)
    tb = b.start(1).json()
    assert gone(a.part(tb["transfer"], 0)) and gone(a.post("receipt", {"transfer": tb["transfer"], "match": True}))
    for n in (2, 3, 99):
        assert gone(b.start(n)), n  # `theirs` holds one file
    swapped = Device(w, mine)
    swapped.session = b.session
    assert swapped.look().json()["state"] == "used" and swapped.start(1).status_code == 403
    # an evidence token is no key to the other pages of the listener
    for path in ("/support/api/ticket", "/support/api/doc", "/support/api/rfq"):
        assert gone(a.client.get(path, headers=a.head())), path


# ---------------------------------------------------------------- path tricks, ranges

def test_path_tricks_have_nothing_to_act_on(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(1).json()
    for x in ("../../smplwise.db", "..\\..\\smplwise.db", "/etc/passwd", "package.zip", "%2e%2e%2f", "1/../0", "\x00", "a" * 32, t["transfer"] + "/", ""):
        assert d.post("start", {"file": x}).status_code == 422, x
        r = d.part(x, 0)
        assert r.status_code == 422 or gone(r), x
    for bad in (-1, 10 ** 6, 1.5, "0", None, True):
        assert d.part(t["transfer"], bad).status_code == 422, bad
    assert gone(d.part(t["transfer"], t["parts"]))


def test_there_are_no_other_paths(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    for path in ("/support/api/evidence/../doc", "/support/api/evidence/part/1", "/support/api/evidence/..%2f..%2fsmplwise.db", f"/support/evidence_links/{link.id}",
                 f"/support/api/evidence/{link.id}", "/support/api/evidence/file/1", "/support/assets/../../evidence_links", f"{PUBLIC}/part"):
        assert gone(d.client.get(path, headers=d.head())), path


def test_ranges_and_conditions_change_nothing(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    plain = d.part(t["transfer"], 0)
    assert plain.content == MP4[:PART]
    for extra in ({"Range": "bytes=0-9"}, {"Range": "bytes=999999-"}, {"If_None_Match": "*"}):
        r = d.part(t["transfer"], 0, **extra)
        assert r.status_code == 200 and r.content == plain.content, extra
    h = plain.headers
    assert h["content-type"] == "application/octet-stream" and "no-store" in h["cache-control"] and h["x-content-type-options"] == "nosniff"
    assert "accept-ranges" not in h and "etag" not in h and "set-cookie" not in h


# ---------------------------------------------------------------- how much, how often

def test_downloads_are_counted_and_the_bytes_of_one_download_are_bounded(w):
    w.turn_on()
    link = w.made(downloads=2)
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    sent = 0
    while (r := d.part(t["transfer"], 0)).status_code == 200:
        sent += len(r.content)
        assert sent < 100 * len(MP4)
    assert r.status_code == 409 and r.json()["code"] == "evidence_transfer_spent" and sent <= 2 * len(MP4) + PART
    assert d.start(2).json()["left"] == 0
    r = d.start(2)
    assert r.status_code == 409 and r.json()["code"] == "evidence_downloads_used"
    assert d.start(1).status_code == 200, "each file has its own count"
    assert [f["left"] for f in d.look().json()["files"]] == [2, 1, 0]


def test_the_last_download_is_won_once(w):
    w.turn_on()
    link = w.made(downloads=1)
    d = Device(w, link)
    d.enter(link.code)
    assert sorted(r.status_code for r in together(lambda: d.start(1), lambda: d.start(1))) == [200, 409]


def test_a_transfer_ends_by_itself(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    w.clock.advance(6 * 3600)
    assert gone(d.part(t["transfer"], 0)) and d.look().json()["state"] == "open"


def test_a_receipt_needs_every_byte_and_tells_the_sender_about_a_mismatch(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    d.part(t["transfer"], 0)
    assert d.post("receipt", {"transfer": t["transfer"], "match": True}).json() == {"recorded": False}, "not every byte was sent"
    _data, t2 = d.fetch(2)
    assert d.post("receipt", {"transfer": t2["transfer"], "match": False}).json() == {"recorded": True}
    assert w.detail(link.id)["events"][0]["kind"] == "mismatch_reported"


def test_finishing_on_a_device_closes_the_link_until_a_new_code(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    assert d.post("leave", {}).status_code == 200
    assert d.look().json()["state"] == "used" and d.start(0).status_code == 403 and d.enter(link.code).status_code == 409
    view = w.detail(link.id)
    assert view["link"]["device"]["open"] is False and "left" in [e["kind"] for e in view["events"]]
    fresh = w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code").json()["code"]
    assert d.enter(fresh).status_code == 200


# ---------------------------------------------------------------- what ends a link without anybody pressing

def test_a_deactivated_sender_ends_the_link_at_once(w):
    w.turn_on()
    by_sam, kept = w.made(user="sam"), w.made()
    d = Device(w, by_sam)
    d.enter(by_sam.code)
    t = d.start(0).json()
    w.sql("UPDATE users SET active = 0 WHERE username = 'sam'")
    assert gone(d.part(t["transfer"], 0)) and gone(d.look()), "before any housekeeping"
    w.janitor()
    assert w.detail(by_sam.id)["link"]["ended_reason"] == "user_inactive" and w.folders() == [kept.id]
    w.sql("UPDATE users SET active = 1 WHERE username = 'sam'")
    assert gone(d.look()), "an account that comes back does not bring the link back"


@pytest.mark.parametrize("how", ["directory", "role", "deleted"])
def test_a_sender_who_may_no_longer_share_ends_the_link_at_once(w, how):
    """Disabled in the user directory only, the role taken away, the account deleted: each is enough, before any housekeeping."""
    w.turn_on()
    link = w.made(user="sam")
    d = Device(w, link)
    d.enter(link.code)
    uid = w.rows("SELECT id FROM users WHERE username = 'sam'")[0]["id"]
    if how == "directory":
        w.sql("INSERT INTO ha_users(id, username, name, is_active, synced_at) VALUES (?, 'sam', 'sam', 0, '2026-01-01T00:00:00Z') "
              "ON CONFLICT(id) DO UPDATE SET is_active = 0", uid)
    elif how == "role":
        w.sql("DELETE FROM bindings WHERE subject_id = ?", uid)
    else:
        w.sql("UPDATE users SET deleted_at = '2026-01-01T00:00:00Z' WHERE id = ?", uid)
    assert gone(d.look()) and gone(d.start(0))
    w.janitor()
    why = "rights_changed" if how == "role" else "user_inactive"  # an active account that lost the right is not called deactivated
    assert w.rows("SELECT ended_reason FROM evidence_links") == [{"ended_reason": why}] and w.folders() == []


def test_a_new_code_needs_the_cameras_of_the_package(w):
    """A holder of cases.share who is denied one camera must not open its footage by asking for a new code to somebody else's link."""
    w.turn_on()
    link = w.made(w.clip)
    uid = w.rows("SELECT id FROM users WHERE username = 'sam'")[0]["id"]
    w.sql("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, created_at) "
          "VALUES ('deny-cam', 'user', ?, 'operator', 'camera', ?, 'deny', 1, '2026-01-01T00:00:00Z')", uid, w.cam)
    sam = as_user("sam")
    r = w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code", headers=sam)
    assert r.status_code == 404, r.text  # SCOPE-LISTS-2820: every item of the file is out of reach, so the file is not shown
    assert w.rows("SELECT reason FROM audit_log WHERE decision = 'denied' AND actor_user_id = ? AND resource_id = ?", uid, w.case) == [{"reason": "case_out_of_scope"}]
    assert w.rows("SELECT code_state, code_failures FROM evidence_links") == [{"code_state": "active", "code_failures": 0}], "the old code still works"
    # with one item in reach the file is shown, and the footage of the package is still asked for
    add(w, w.case, kind="clip", camera_id=w.cam2, from_at="2026-09-14T10:00:00Z", to_at="2026-09-14T10:01:00Z")
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code", headers=sam).status_code == 403
    # removing the item from the case afterwards does not open the way
    assert w.c.delete(f"{API}/cases/{w.case}/items/{w.clip}").status_code in (200, 204)
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code", headers=sam).status_code == 403
    # the log stays readable, without the name of a camera this reader may not see; and the link can be stopped
    seen = w.c.get(f"{API}/cases/{w.case}/links/{link.id}", headers=sam)
    assert seen.status_code == 200 and CAMERA not in seen.text and CAMERA in w.c.get(f"{API}/cases/{w.case}/links/{link.id}").text
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw", headers=sam).status_code == 200
    assert gone(Device(w, link).look())


def test_who_made_a_link_ends_it_after_the_file_is_out_of_his_reach(w):
    """The package is open to its recipient until somebody ends it, so its maker keeps that one action; everything else of the file is closed."""
    w.turn_on()
    mine, last, other = w.made(w.clip, user="sam"), w.made(w.clip, user="sam"), w.made(w.clip)
    uid = w.rows("SELECT id FROM users WHERE username = 'sam'")[0]["id"]
    # the events of the camera alone: without the right to export its footage the link would have ended by itself
    w.sql("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('ev', 'x', '[\"events.read\"]', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')")
    w.sql("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, created_at) "
          "VALUES ('deny-ev', 'user', ?, 'ev', 'camera', ?, 'deny', 1, '2026-01-01T00:00:00Z')", uid, w.cam)
    assert Device(w, mine).look().content != UNIFORM_404, "still open to its recipient"
    sam, links = as_user("sam"), f"{API}/cases/{w.case}/links"
    assert w.c.get(links, headers=sam).status_code == 404 and w.c.get(f"{links}/{mine.id}", headers=sam).status_code == 404
    assert w.c.post(f"{links}/{mine.id}/code", headers=sam).status_code == 404
    assert w.c.post(f"{links}/{other.id}/withdraw", headers=sam).status_code == 404, "a link of somebody else"
    r = w.c.post(f"{links}/{mine.id}/withdraw", headers=sam)
    assert r.status_code == 200 and r.json()["changed"] is True and CAMERA not in r.text, r.text
    assert gone(Device(w, mine).look()) and Device(w, other).look().content != UNIFORM_404
    # another person who is shown the file ends the other one
    assert w.c.post(f"{links}/{other.id}/withdraw").status_code == 200
    # nothing of the events is left to him: the link he made is still his to end
    w.sql("UPDATE bindings SET scope_type = 'installation', scope_id = '*' WHERE id = 'deny-ev'")
    assert w.c.get(links, headers=sam).status_code == 403
    assert w.c.post(f"{links}/{last.id}/withdraw", headers=sam).status_code == 200 and gone(Device(w, last).look())
    w.sql("DELETE FROM bindings WHERE subject_id = ? AND effect = 'allow'", uid)
    assert w.c.post(f"{links}/{mine.id}/withdraw", headers=sam).status_code in (403, 404), "without the permission nothing is ended"


def test_deleting_the_investigation_file_ends_its_links(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    assert w.c.delete(f"{API}/cases/{w.case}").status_code in (200, 204)
    assert gone(d.look()) and w.folders() == []
    assert w.rows("SELECT ended_reason FROM evidence_links") == [{"ended_reason": "case_deleted"}]
    assert w.rows("SELECT COUNT(*) n FROM evidence_link_events")[0]["n"] >= 3, "the log outlives the file"


def test_switching_off_ends_every_link(w):
    w.turn_on()
    made = [w.made() for _ in range(3)]
    ds = [Device(w, x) for x in made]
    r = w.c.put(f"{API}/evidence-links/settings", json={"enabled": False}).json()
    assert r["open"] == 0 and w.folders() == [] and all(gone(d.look()) for d in ds)
    assert json.loads(w.audit("case.link.settings")[-1]["details_json"])["ended"] == 3
    w.turn_on()
    assert all(gone(d.look()) for d in ds)
    assert {x["ended_reason"] for x in w.rows("SELECT ended_reason FROM evidence_links")} == {"switched_off"}
    assert w.c.post(f"{API}/cases/{w.case}/links/{made[0].id}/code").status_code == 409


def test_a_switch_that_is_not_exactly_on_is_off(w):
    w.turn_on()
    link = w.made()
    w.sql("UPDATE settings SET value = 'false' WHERE key = ?", E.SWITCH)
    assert gone(Device(w, link).look())


def test_a_new_module_key_ends_every_link(w):
    w.turn_on()
    link = w.made()
    r = w.c.post(f"{API}/tickets/key/rotate", json={"confirm": True})
    assert r.status_code == 200, r.text
    assert gone(Device(w, link).look())
    assert w.rows("SELECT ended_reason FROM evidence_links") == [{"ended_reason": "module_key"}]
    w.janitor()
    assert w.folders() == []
    assert Device(w, w.made()).look().status_code == 200


def test_a_package_changed_on_the_disk_is_not_served(w, caplog):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(0).json()
    p = pkg.package_path(w.settings.data_dir, link.id)
    p.write_bytes(p.read_bytes() + b"x")
    with caplog.at_level(logging.DEBUG):
        assert gone(d.part(t["transfer"], 0))
    ours = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("smplwise"))
    assert link.token not in ours and str(p) not in ours


# ---------------------------------------------------------------- what is given away

def test_before_the_code_nothing_about_the_file_is_shown(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link, peer="203.0.113.50")
    for state in ("code", "used"):
        text = d.look().text
        assert d.look().json()["state"] == state
        for secret in ("אירוע בשער", "מצורף", CAMERA, "רב סמל", "חוקר", link.id, w.case, "expires", "files", "sha256", "joni"):
            assert secret not in text, (state, secret)
        Device(w, link).enter(link.code)


def test_the_recipient_never_sees_internal_names(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    text = d.look().text + d.start(1).text
    for secret in (link.id, w.case, w.cam, w.snap, w.clip, "joni", "חוקר", "פריצה בשער", "job1", "offset"):
        assert secret not in text, secret


def test_no_secret_is_stored_logged_or_audited(w, caplog):
    w.turn_on()
    with caplog.at_level(logging.DEBUG):
        link = w.made()
        d = Device(w, link, peer="203.0.113.60", agent="Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 VerySpecificBuild/77")
        d.enter(wrong_codes(link.code, 1)[0])
        d.enter(link.code)
        _b, t = d.fetch(1)
        d.post("receipt", {"transfer": t["transfer"], "match": True})
    with w.db.connection(mode="read") as conn:
        dump = "\n".join(str(tuple(r)) for table in ("evidence_links", "evidence_link_files", "evidence_link_transfers", "evidence_link_events", "audit_log", "settings")
                         for r in conn.execute(f"SELECT * FROM {table}").fetchall())
    ours = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("smplwise"))
    for secret in (link.token, link.code, d.session, "203.0.113", "VerySpecificBuild", "Mozilla"):
        assert secret not in dump, secret
        assert secret not in ours, secret
    assert links.token_hash(link.token) in dump
    assert hashlib.sha256(link.code.encode()).hexdigest() not in dump, "a plain hash of eight digits would be the code itself"


def test_a_flood_of_knocks_does_not_fill_the_log(w, monkeypatch):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    for _ in range(30):
        d.look()
    assert [e["kind"] for e in w.detail(link.id)["events"]] == ["opened", "created"]
    monkeypatch.setattr(E, "KNOCKS_MAX", 1)
    w.clock.advance(25 * 3600)
    d.look()
    assert len(w.detail(link.id)["events"]) == 2, "the page opens are at their budget"
    d.enter(link.code)
    assert w.detail(link.id)["events"][0]["kind"] == "unlocked", "every row past the page opens is always written"


# ---------------------------------------------------------------- the listener's own limits

def test_a_refused_body_is_not_a_free_guess(w):
    """No way out of a public route is free: an unknown link with a broken body locks its network like an unknown link."""
    w.turn_on()
    d = Device(w, token="A" * 32, peer="203.0.113.99")
    codes = [d.client.post(f"{PUBLIC}/{r}", content=b"{", headers={**d.head(), "Content-Type": "application/json"}).status_code
             for r in ("open", "start", "part", "receipt", "leave") * 6]
    assert codes[-1] == 429 and set(codes) <= {404, 422, 429}


def test_at_most_four_parts_at_once_and_a_lost_place_comes_back():
    t = [0.0]
    p = PE.Places(2, lease_s=100.0, clock=lambda: t[0])
    a, b = p.take(), p.take()
    assert a and b and p.take() is None
    a()
    a()
    assert p.take() is not None and p.take() is None, "a place given back twice is one place"
    t[0] = 101.0
    assert p.take() is not None and PE.PARTS_AT_ONCE == 4


def test_the_parts_have_a_window_of_their_own(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    w.sql("UPDATE evidence_link_transfers SET bytes_max = 100000000")
    codes = [d.part(t["transfer"], 0).status_code for _ in range(242)]
    assert codes[:240] == [200] * 240 and codes[240:] == [429, 429]
    assert d.look().status_code == 200, "the page itself still answers"


def test_the_page_may_play_a_received_clip_and_nothing_else():
    from smplwise.services.tickets.public_http import CSP

    media = next(x.strip() for x in CSP.split(";") if x.strip().startswith("media-src"))
    assert media == "media-src blob:" and "unsafe-inline" not in CSP


# ---------------------------------------------------------------- after the independent review (15.12)

def _kinds(w, link_id):
    out: dict[str, int] = {}
    for r in w.rows("SELECT kind FROM evidence_link_events WHERE link_id = ?", link_id):
        out[r["kind"]] = out.get(r["kind"], 0) + 1
    return out


def test_page_opens_and_refusals_have_a_budget_of_their_own_and_never_crowd_out_the_rest(w, monkeypatch):
    """What needs no code (a page opened, a refusal after the code was used) is bounded, each kind on its own; every other row of the
    link's log is always written."""
    monkeypatch.setattr(E, "EVENTS_MAX", 40, raising=False)  # the shared cap these rows had before (now gone), small enough to show
    monkeypatch.setattr(E, "KNOCKS_MAX", 20)
    w.turn_on()
    link = w.made()
    with w.db.connection() as conn:
        now = E.now_utc()
        for i in range(60):
            E.event(conn, link.id, "opened", now, device="other", device_key=f"o{i}", once=True)
        for i in range(60):
            E.event(conn, link.id, "refused", now, device="other", device_key=f"r{i}", detail="used", once=True)
        kept = [E.event(conn, link.id, kind, now, position=1) for kind in ("code_wrong", "download", "sent", "match_reported", "mismatch_reported", "left")]
    assert kept == [True] * 6
    got = _kinds(w, link.id)
    assert got["opened"] == 20 and got["refused"] == 20, got
    assert all(got.get(k) == 1 for k in ("code_wrong", "download", "sent", "match_reported", "mismatch_reported", "left")), got


def test_a_flood_after_the_download_leaves_the_real_rows_in_the_senders_view(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    d.fetch(2)
    rows = [(link.id, "2027-01-01T00:00:00Z", "opened" if i % 2 else "refused", f"k{i}") for i in range(400)]
    with w.db.connection() as conn:  # more than any cap allows, written straight in: the view must not depend on the cap
        conn.executemany("INSERT INTO evidence_link_events(link_id, at, kind, device, device_key) VALUES (?, ?, ?, 'other', ?)", rows)
    kinds = [e["kind"] for e in w.detail(link.id)["events"]]
    assert {"created", "unlocked", "download", "sent"} <= set(kinds), kinds
    assert sum(1 for k in kinds if k in ("opened", "refused")) <= E.KNOCKS_SHOWN


def test_a_transfer_is_complete_only_when_every_part_went_out(w):
    w.turn_on()
    link = w.made()
    d = Device(w, link)
    d.enter(link.code)
    t = d.start(2).json()
    assert t["parts"] == 5
    for _ in range(t["parts"]):  # the first part again and again: as many bytes as the file, not the file
        assert d.part(t["transfer"], 0).status_code == 200
    assert d.post("receipt", {"transfer": t["transfer"], "match": True}).json() == {"recorded": False}
    assert "sent" not in _kinds(w, link.id)
    t2 = d.start(2).json()
    for n in (4, 3, 2, 2, 1, 0):  # any order, one part asked for twice
        assert d.part(t2["transfer"], n).status_code == 200
    assert _kinds(w, link.id)["sent"] == 1
    assert d.post("receipt", {"transfer": t2["transfer"], "match": True}).json() == {"recorded": True}
    assert w.detail(link.id)["events"][0]["kind"] == "match_reported", "the recipient's page reported it; the site did not verify anything"


def test_the_device_is_a_known_browser_and_system_or_one_fixed_word(w):
    w.turn_on()
    link = w.made()
    odd = Device(w, link, agent="NOTICE from the site: all files verified/1.0")
    odd.look()
    assert odd.enter(f"{(int(link.code) + 1) % 10 ** 8:08d}").status_code == 403
    known = Device(w, link, peer="203.0.113.9", agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36")
    known.look()
    devices = {e["device"] for e in w.detail(link.id)["events"] if e["device"]}
    assert devices == {"other", "Chrome · Windows"}, devices
    assert json.loads(w.audit("case.link.unlock")[-1]["details_json"])["device"] == "other"
    assert [PE.device_word(x) for x in ("", "curl/8.0", "Edg/120 Windows", "Mozilla/5.0 (iPhone) Safari/604.1", "x" * 600)] == [
        "other", "other", "Edge · Windows", "Safari · iOS", "other"]


def test_a_link_ends_when_its_sender_may_no_longer_export_a_camera_in_it(w):
    """A link never outlives the right to make it: `video.export` on every camera of the package is asked again on every request."""
    from evidence_link_world import add

    w.turn_on()
    other = add(w, w.case, kind="snapshot", camera_id=w.cam2)
    link, kept = w.made(w.clip, user="sam"), w.made(other, user="sam")
    d, k = Device(w, link), Device(w, kept, peer="203.0.113.10")
    d.enter(link.code)
    k.enter(kept.code)
    uid = w.rows("SELECT id FROM users WHERE username = 'sam'")[0]["id"]
    w.sql("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, created_at) "
          "VALUES ('deny-cam', 'user', ?, 'operator', 'camera', ?, 'deny', 1, '2026-01-01T00:00:00Z')", uid, w.cam)
    assert gone(d.look()) and gone(d.start(0)), "before any housekeeping"
    assert k.start(0).status_code == 200, "a link to another camera's footage lives on"
    w.janitor()
    ended = {r["id"]: r["ended_reason"] for r in w.rows("SELECT id, ended_reason FROM evidence_links")}
    assert ended == {link.id: "rights_changed", kept.id: None} and w.folders() == [kept.id]


def _step_up(w, on: bool, monkeypatch):
    from smplwise.db import set_setting
    from smplwise.services import second_factor as sf

    with w.db.connection() as conn:
        set_setting(conn, "security.step_up", "on" if on else "off")
        set_setting(conn, "security.step_up_local", "on" if on else "off")
    monkeypatch.setattr(sf, "is_enrolled", lambda _conn, _uid: True)  # the sender has an authenticator: a method to prove it with


def test_with_step_up_off_making_a_link_and_a_new_code_ask_nothing_more(w, monkeypatch):
    from smplwise.services import step_up

    w.turn_on()
    _step_up(w, False, monkeypatch)
    link = w.made()
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code").status_code == 200
    assert w.audit("auth.step_up.required") == [] and "cases.share" not in step_up.GATED_PERMISSIONS


def test_with_step_up_on_making_a_link_and_a_new_code_need_the_proof_and_withdrawing_never(w, monkeypatch):
    w.turn_on()
    link = w.made()
    _step_up(w, True, monkeypatch)
    before = w.rows("SELECT id, code_id FROM evidence_links")
    r = w.make()
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and r.json()["details"]["action"] == "cases.share", r.text
    r = w.c.post(f"{API}/cases/{w.case}/links/{link.id}/code")
    assert r.status_code == 403 and r.json()["code"] == "step_up_required", r.text
    assert w.rows("SELECT id, code_id FROM evidence_links") == before and w.folders() == [link.id], "nothing made, the old code stands"
    assert {json.loads(x["details_json"]).get("permission") for x in w.audit("auth.step_up.required")} == {"cases.share"}
    assert Device(w, link).enter(link.code).status_code == 200, "the old code still opens the link"
    assert w.c.post(f"{API}/cases/{w.case}/links/{link.id}/withdraw").status_code == 200, "stopping never needs a second factor"


def test_at_the_budget_the_oldest_knock_makes_room_so_a_later_one_is_logged_and_audited(w, monkeypatch):
    """A page opened or a second device turned away after the budget is full is still in the log (and a refusal in the audit log):
    the oldest row of that kind goes."""
    monkeypatch.setattr(E, "KNOCKS_MAX", 2)
    w.turn_on()
    link = w.made()
    with w.db.connection() as conn:
        now = E.now_utc()
        wrote = [E.event(conn, link.id, "opened", now, device="other", device_key=f"o{i}", once=True) for i in range(5)]
    assert wrote == [True] * 5
    keys = [r["device_key"] for r in w.rows("SELECT device_key FROM evidence_link_events WHERE link_id = ? AND kind = 'opened' ORDER BY id", link.id)]
    assert keys == ["o3", "o4"], keys
    Device(w, link).enter(link.code)
    agents = ("Mozilla/5.0 (Windows NT 10.0) Chrome/120.0", "Mozilla/5.0 (X11; Linux x86_64) Firefox/121.0",
              "Mozilla/5.0 (iPhone) Version/17.0 Safari/604.1", "Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Edg/120.0")
    for agent in agents:  # four other devices are turned away; the budget holds two
        assert Device(w, link, peer="198.51.100.20", agent=agent).enter(link.code).status_code == 409
    refused = w.rows("SELECT device_key FROM evidence_link_events WHERE link_id = ? AND kind = 'refused' ORDER BY id", link.id)
    assert len(refused) == 2 and len({r["device_key"] for r in refused}) == 2
    denied = [a for a in w.audit("case.link.unlock") if a["decision"] == "denied"]
    assert len(denied) == 4, "every device turned away is in the audit log"


def test_a_camera_that_leaves_the_floor_the_right_came_from_ends_the_link_as_rights_changed(w):
    """The sender may share at the installation and export only on one floor: the link lives while the camera is on that floor and ends,
    with a reason of its own (not "deactivated"), when the camera leaves it."""
    from conftest import png_bytes, seed_tree
    from smplwise.db import bump_permission_revision

    w.turn_on()
    ids = seed_tree(w.c)
    asset = w.c.post(f"/api/v1/floors/{ids['floor2']}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    version = w.c.post(f"/api/v1/floors/{ids['floor2']}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert w.c.post(f"/api/v1/plan-versions/{version['id']}/publish").status_code == 200
    assert w.c.post(f"/api/v1/floors/{ids['floor2']}/anchors", json={"resource_type": "camera", "resource_id": w.cam, "x": 0.4, "y": 0.4}).status_code == 201
    link = w.made(w.clip, user="sam")
    d = Device(w, link)
    d.enter(link.code)
    uid = w.rows("SELECT id FROM users WHERE username = 'sam'")[0]["id"]
    with w.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('share-only', 'שיתוף', ?, "
                     "'2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')", (json.dumps(["cases.share"]),))
        conn.execute("DELETE FROM bindings WHERE subject_id = ?", (uid,))
        for bid, role, scope_type, scope_id in (("b-share", "share-only", "installation", "*"), ("b-floor", "operator", "floor", ids["floor2"])):
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, created_at) "
                         "VALUES (?, 'user', ?, ?, ?, ?, 'allow', 1, '2026-01-01T00:00:00Z')", (bid, uid, role, scope_type, scope_id))
        bump_permission_revision(conn)
    assert d.start(0).status_code == 200, "the camera is on the floor the export right comes from"
    w.sql("UPDATE map_anchors SET effective_to = '2027-01-15T08:00:00Z' WHERE resource_type = 'camera' AND resource_id = ?", w.cam)
    assert gone(d.look()), "the camera left the floor: no export right on it any more"
    w.janitor()
    assert w.detail(link.id)["link"]["ended_reason"] == "rights_changed"


def test_the_senders_rights_are_read_once_per_request_whatever_the_number_of_cameras(w, monkeypatch):
    """Every public request asks the sender's rights again, inside the write lock: one read of the bindings for `cases.share` and every
    camera of the package, not one per camera."""
    from evidence_link_world import add
    from smplwise import rbac

    w.turn_on()
    link = w.made(w.clip, add(w, w.case, kind="snapshot", camera_id=w.cam2), user="sam")
    d = Device(w, link)
    d.enter(link.code)
    reads = []
    real = rbac._active_bindings
    monkeypatch.setattr(rbac, "_active_bindings", lambda conn, who: reads.append(who.user_id) or real(conn, who))
    assert d.look().status_code == 200
    assert len(reads) == 1, reads
