"""REPORT-STICKER-2820, the limits of a sticker (docs/changes/REPORT-STICKER-2820.md section 5): each client network has its own part; reading is
counted apart from reporting; a report of danger is kept past the limits; a refusal of a live sticker says whom to call. Every address and number is invented; no socket, no device."""
from __future__ import annotations

import dataclasses
import datetime as dt
import json

import pytest
from starlette.testclient import TestClient
from test_report_sticker_2820 import API, ST, Clock, alerts, card, check, code_of, drafts, fill, jpeg, make, on, one, report, rows, s4, turn  # noqa: F401 - `s4` is the fixture

from smplwise.services.tickets import image_intake, report_stickers as rs
from smplwise.services.tickets.public_http import UNIFORM_404

NUMBER = "031234567"
FIRE = "אש בפיר, אנשים לכודים"
GUESS = "A" * 32


class Street:
    """One live sticker and phones of several networks in front of one listener."""

    def __init__(self, s4, **sticker) -> None:
        on(s4, sticker_emergency_phone=NUMBER)
        self.s4, self.clock = s4, Clock(dt.datetime.now(dt.timezone.utc).timestamp())  # of this test: the import can be hours before it, and the rings are judged by both clocks
        self.item = make(s4, **sticker).json()
        self.code = code_of(self.item)
        self.a, self.app = s4.public(clock=self.clock, peer="198.51.100.7")
        self.b = self.phone("203.0.113.9")

    def phone(self, peer: str) -> TestClient:
        return TestClient(self.app, client=(peer, 50000))

    @property
    def gate(self):
        return self.app.gate

    def limits(self, **values) -> None:
        self.gate.limits = dataclasses.replace(self.gate.limits, **values)

    def use_up(self) -> None:
        """The one report the network of `a` may send is sent (a window without room for any would be full only after a first one)."""
        self.limits(sticker_report_per_network=((600.0, 1),))
        assert report(self.a, self.code, "noise").status_code == 200

    def stored(self) -> int:
        return rows(self.s4, "SELECT COUNT(*) AS n FROM report_sticker_reports")[0]["n"]


@pytest.fixture()
def w(s4) -> Street:  # noqa: F811
    return Street(s4)


def read_until_refused(c, code: str, most: int = 400) -> int:
    """Reads the card until it is refused; how many were answered."""
    for n in range(most):
        if card(c, code).status_code == 429:
            return n
    raise AssertionError("nothing refused this network")


# ---------------------------------------------------------------- reading

def test_reads_are_counted_per_network(w):
    assert read_until_refused(w.a, w.code) >= 200, "a building or a mobile operator is one network"
    assert card(w.b, w.code).status_code == 200
    r = report(w.b, w.code, "no_come", details=FIRE)
    assert r.status_code == 200 and r.json() == {"state": "received"}
    assert [d["urgency"] for d in drafts(w.s4)] == ["urgent"]


def test_reports_are_counted_apart_from_reads(w):
    read_until_refused(w.a, w.code)
    assert check(w.a, w.code).status_code == 429
    assert report(w.a, w.code, "noise").status_code == 200, "also of the network that read too much"


def test_the_ceiling_of_all_networks_is_far_above_one_and_does_not_count_reports(w):
    one, every = w.gate.limits.sticker_read_per_network[0], w.gate.limits.sticker_read_global[0]
    assert one[0] == every[0] == 60.0 and every[1] >= 8 * one[1]
    w.limits(sticker_read_global=((60.0, 3),))
    assert [card(w.phone(f"203.0.{i}.9"), w.code).status_code for i in range(5)] == [200, 200, 200, 429, 429]
    assert report(w.b, w.code, "noise").status_code == 200
    w.clock.advance(61)
    assert card(w.b, w.code).status_code == 200


def test_a_refused_read_adds_nothing_to_the_ceiling(w):
    w.limits(sticker_read_per_network=((60.0, 3),), sticker_read_global=((60.0, 5),))
    for _ in range(30):
        card(w.a, w.code)
    assert card(w.b, w.code).status_code == 200


# ---------------------------------------------------------------- what a refusal says

def test_a_refusal_of_a_live_sticker_says_whom_to_call(w):
    w.use_up()
    w.limits(sticker_read_per_network=((60.0, 1),))
    assert card(w.a, w.code).status_code == 200
    for r in (card(w.a, w.code), check(w.a, w.code), report(w.a, w.code, "noise")):
        body = r.json()
        assert r.status_code == 429 and body["code"] == "rate_limited" and body["retry_after_s"] >= 1
        assert body["help"] == {"kind": "elevator", "emergency_phone": NUMBER} and set(body) == {"code", "retry_after_s", "help"}
        assert r.headers["retry-after"] == str(body["retry_after_s"])


def test_the_refusals_kept_in_rows_say_it_too(w, monkeypatch):
    monkeypatch.setattr(rs, "INSTALLATION_PER_HOUR", 0)
    r = report(w.a, w.code, "noise")
    assert r.status_code == 429 and r.json()["help"]["emergency_phone"] == NUMBER and w.stored() == 0


def test_a_busy_moment_says_it_too(w, monkeypatch):
    from smplwise.services.tickets import public_sticker as ps

    monkeypatch.setattr(ps, "NET_BYTES", 0)
    r = report(w.a, w.code, "noise", photo=jpeg())
    assert (r.status_code, r.json()["code"], r.json()["help"]["kind"]) == (429, "busy", "elevator") and w.stored() == 0


def test_a_dead_code_is_told_nothing_whatever_was_used_up(w):
    w.use_up()
    w.limits(sticker_read_per_network=((60.0, 1),))
    assert [card(w.a, w.code).status_code for _ in range(2)] == [200, 429]
    assert w.s4.c.delete(f"{ST}/{w.item['id']}").status_code == 200
    for r in (card(w.a, w.code), check(w.a, w.code), report(w.a, w.code, details=FIRE)):
        assert (r.status_code, r.content) == (404, UNIFORM_404)


# ---------------------------------------------------------------- codes that are not known

def test_a_first_scan_is_answered_after_failed_lookups_of_its_network(w):
    got = [card(w.a, GUESS[:-2] + f"{i:02d}") for i in range(25)]
    assert [r.status_code for r in got] == [404] * 20 + [429] * 5
    assert card(w.a, w.code).status_code == 200
    assert report(w.phone("198.51.100.8"), w.code, details=FIRE).status_code == 200


@pytest.mark.parametrize("used", [False, True])
def test_under_the_lock_a_dead_code_and_a_guess_are_the_same_and_cost_the_others_nothing(w, used):
    dead = w.code
    assert not used or card(w.a, dead).status_code == 200
    assert w.s4.c.post(f"{ST}/{w.item['id']}/replace").status_code == 200
    for i in range(20):
        card(w.a, GUESS[:-2] + f"{i:02d}")
    before = w.gate.limiter.count("fail:*", 60.0)
    a, b = card(w.a, dead), card(w.a, GUESS)
    assert a.status_code == b.status_code == 429 and a.content == b.content and "help" not in a.json()
    assert w.gate.limiter.count("fail:*", 60.0) == before, "one network does not fill the budget of the whole installation"


def test_the_lookups_under_the_lock_have_an_end(w):
    w.limits(sticker_locked_per_network=((60.0, 2),))
    for i in range(20):
        card(w.a, GUESS[:-2] + f"{i:02d}")
    for _ in range(2):
        card(w.a, GUESS)
    assert card(w.a, w.code).status_code == 429 and card(w.b, w.code).status_code == 200


# ---------------------------------------------------------------- danger

@pytest.mark.parametrize("window", ["phone", "network", "sticker"])
def test_no_window_refuses_a_danger(w, monkeypatch, window):
    if window == "network":
        w.limits(sticker_report_per_network=((600.0, 1),))
    elif window == "sticker":
        w.limits(token_sticker_reports=((3600.0, 1),))
    else:
        from smplwise.services.tickets import public_sticker as ps

        monkeypatch.setattr(ps, "PHONE_LIMITS", ((3600.0, 1),))
    assert report(w.a, w.code, "noise").status_code == 200
    n = w.stored()
    r = report(w.a, w.code, "noise", details="רעש")
    assert r.status_code == 429 and w.stored() == n, "refused means that nothing was kept"
    assert report(w.a, w.code, "noise", details=FIRE).status_code == 200, "words"
    assert report(w.a, w.code, "between").status_code == 200, "a serious problem without words"
    assert w.stored() == n + 2
    texts = json.dumps(rows(w.s4, "SELECT details FROM report_sticker_reports"), ensure_ascii=False)
    assert FIRE in texts and '"רעש"' not in texts


def test_a_danger_over_the_limit_is_kept_without_its_photo(w):
    w.use_up()
    r = report(w.a, w.code, "noise", details=FIRE, photo=jpeg())
    assert r.status_code == 200 and r.json() == {"state": "received", "photo_saved": False}
    assert [x["photo_path"] for x in rows(w.s4, "SELECT photo_path FROM report_sticker_reports")] == [None, None]


def test_what_is_read_over_the_limit_has_an_end_of_its_own_and_others_do_not_feel_it(w):
    w.use_up()
    w.limits(sticker_over_per_network=((60.0, 2),))
    assert [report(w.a, w.code, details=FIRE).status_code for _ in range(3)] == [200, 200, 429]
    assert report(w.b, w.code, details=FIRE).status_code == 200


def test_a_danger_is_kept_when_every_cap_is_full_and_nothing_is_open(w, monkeypatch):
    for name in ("INSTALLATION_PER_HOUR", "INSTALLATION_PER_DAY", "DRAFTS_PER_STICKER_DAY", "DANGER_PER_HOUR", "DANGER_DRAFTS_DAY"):
        monkeypatch.setattr(rs, name, 0)
    assert report(w.a, w.code, "noise").status_code == 429
    assert report(w.a, w.code, "noise", details=FIRE).status_code == 200
    assert report(w.b, w.code, "between", details="").status_code == 200
    assert [d["report_count"] for d in drafts(w.s4)] == [2], "one draft is opened, and the next ones join it"


def test_a_decoder_that_is_busy_loses_the_photo_and_not_the_report(w, monkeypatch):
    def busy(*_a, **_k):
        raise image_intake.IntakeError("busy", 429, retry_after_s=5)

    monkeypatch.setattr(image_intake, "reencode", busy)
    r = report(w.a, w.code, "noise", photo=jpeg())
    assert r.status_code == 200 and r.json()["photo_saved"] is False and w.stored() == 1


# ---------------------------------------------------------------- the caps that are kept in rows

def test_with_every_draft_open_a_report_joins_one(w):
    for i in range(rs.OPEN_PER_STICKER + 3):
        report(w.a, w.code, "other", mode="separate", details=f"א{i}", ua=f"p{i}")
    assert len(drafts(w.s4)) == rs.OPEN_PER_STICKER
    assert report(w.b, w.code, "door", details="הדלת נסגרת לאט").status_code == 200
    assert len(drafts(w.s4)) == rs.OPEN_PER_STICKER, "it joins an open one, and the team reads its words"
    assert rows(w.s4, "SELECT problem_key FROM report_sticker_reports WHERE details = ?", "הדלת נסגרת לאט") == [{"problem_key": "door"}]


def test_the_joins_of_a_day_are_counted_past_their_cap_and_take_no_room(w, monkeypatch):
    monkeypatch.setattr(rs, "JOINS_PER_STICKER_DAY", 3)
    monkeypatch.setattr(rs, "DANGER_JOINS_DAY", 1)
    fill(w.s4, w.code, 4)
    assert w.stored() == 4
    assert report(w.b, w.code, "noise").status_code == 200
    assert w.stored() == 4 and drafts(w.s4)[0]["report_count"] == 5
    assert report(w.b, w.code, "noise", details=FIRE).status_code == 200
    assert drafts(w.s4)[0]["urgency"] == "urgent"
    for _ in range(2):  # a problem of its own opens a draft
        assert report(w.b, w.code, "between", in_danger="yes").status_code == 200
    n = w.stored()
    assert report(w.b, w.code, "between", in_danger="yes").status_code == 200, "words of a danger were kept a moment ago"
    assert w.stored() == n == 6 and sorted(d["report_count"] for d in drafts(w.s4)) == [3, 6]


def test_one_network_opens_a_part_of_the_drafts_of_the_installation_only(w, monkeypatch):
    from smplwise.services.tickets import public_sticker as ps

    monkeypatch.setattr(ps, "NET_DRAFTS", ((3600.0, 1),))
    other = code_of(make(w.s4, name="שער", kind="gate").json())
    assert report(w.a, w.code, "noise").status_code == 200
    assert report(w.a, other, "noise").status_code == 429 and report(w.b, other, "noise").status_code == 200
    assert report(w.a, other, "slow").status_code == 200, "what is open already is joined"
    assert len(drafts(w.s4)) == 2


# ---------------------------------------------------------------- whose network it is

def ask(c, code: str, *headers: tuple[str, str]) -> int:
    return c.get("/t/api/sticker", headers=[("X-Ticket-Token", code), *headers]).status_code


def test_a_client_cannot_choose_its_network(w):
    w.limits(sticker_read_per_network=((60.0, 2),))
    # straight to the listener: whatever it writes is ignored
    got = [ask(w.a, w.code, ("CF-Connecting-IP", f"203.0.{i}.1"), ("X-Forwarded-For", f"203.0.{i}.1"), ("X-Real-IP", f"203.0.{i}.1")) for i in range(4)]
    assert got == [200, 200, 429, 429]
    # through the proxy: the address the proxy wrote; a second value, or no address, is the proxy itself and not a new network
    proxy = w.phone("172.30.32.4")
    assert [ask(proxy, w.code, ("CF-Connecting-IP", "192.0.2.10")) for _ in range(3)] == [200, 200, 429]
    assert ask(proxy, w.code, ("CF-Connecting-IP", "192.0.2.99")) == 429, "the same /24"
    assert ask(proxy, w.code, ("CF-Connecting-IP", "203.0.113.50")) == 200, "another client of the same proxy"
    odd = [ask(proxy, w.code, ("CF-Connecting-IP", f"203.0.{i}.1"), ("CF-Connecting-IP", "192.0.2.10")) for i in range(2)]
    odd += [ask(proxy, w.code, ("CF-Connecting-IP", f"nonsense{i}")) for i in range(2)]
    assert odd == [200, 200, 429, 429], "one bucket for all of them"


# ---------------------------------------------------------------- bodies that travel slowly

def test_the_places_for_bodies_are_of_a_network_and_not_of_the_sticker(w):
    from smplwise.services.tickets import public_http as ph

    edge = w.app.edge
    held = []
    while edge._take_body("tl:x", "sticker_report", "198.51.100.0/24"):
        held.append("a")
        assert len(held) < ph.MAX_IN_FLIGHT, "one network never takes every place of the listener"
    assert len(held) == ph.STICKER_BODIES_PER_NETWORK
    assert edge._take_body("tl:x", "sticker_report", "203.0.113.0/24")
    edge._give_body("tl:x", "sticker_report", "203.0.113.0/24")
    for _ in held:
        edge._give_body("tl:x", "sticker_report", "198.51.100.0/24")
    assert edge._bodies == {}


def test_a_report_without_a_place_for_its_body_is_told_whom_to_call(w):
    edge, net = w.app.edge, "198.51.100.0/24"
    while edge._take_body("tl:x", "sticker_report", net):
        pass
    r = report(w.a, w.code, "noise", photo=jpeg())
    assert (r.status_code, r.json()["code"], r.json()["help"]["emergency_phone"]) == (429, "busy", NUMBER) and w.stored() == 0
    r = report(w.a, w.code, "noise", details=FIRE, photo=jpeg())  # REPORT-PAGE-PLACES-2850: a danger is taken, without the photo that had no place
    assert (r.status_code, r.json()) == (200, {"state": "received", "photo_saved": False}) and w.stored() == 1
    assert report(w.a, GUESS, "noise").status_code == 404
    assert report(w.b, w.code, "noise", details=FIRE).status_code == 200


def test_one_network_keeps_a_part_of_the_joined_reports_only(w, monkeypatch):
    from smplwise.services.tickets import public_sticker as ps

    monkeypatch.setattr(ps, "NET_STICKER_JOINS", ((86400.0, 1),))
    for i in range(4):
        assert report(w.a, w.code, "noise", details=f"א{i}", ua=f"p{i}").status_code == 200
    assert report(w.b, w.code, "noise", details="שכן").status_code == 200
    kept = [x["details"] for x in rows(w.s4, "SELECT details FROM report_sticker_reports ORDER BY rowid")]
    assert kept == ["א0", "א1", "שכן"] and drafts(w.s4)[0]["report_count"] == 5
    assert report(w.a, w.code, "noise", details=FIRE).status_code == 200
    assert drafts(w.s4)[0]["urgency"] == "urgent"


# ---------------------------------------------------------------- the part of one network in the caps

def test_reports_read_over_the_limit_do_not_use_up_the_sticker(w):
    w.limits(sticker_report_per_network=((600.0, 1),), token_sticker_reports=((3600.0, 3),))
    assert [report(w.a, w.code, "between", ua=f"p{i}").status_code for i in range(5)] == [200] * 5
    assert report(w.b, w.code, "noise").status_code == 200, "an ordinary report of somebody else"


@pytest.mark.parametrize("words", ["", FIRE])
def test_a_network_opens_no_more_serious_drafts_than_its_part(w, monkeypatch, words):
    from smplwise.services.tickets import public_sticker as ps

    monkeypatch.setattr(ps, "NET_DRAFTS", ((3600.0, 1),))
    other = code_of(make(w.s4, name="גדר", kind="other").json())
    for i in range(3):
        assert report(w.a, w.code, "between", mode="separate", details=words, ua=f"p{i}").status_code == 200
    assert [d["report_count"] for d in drafts(w.s4)] == [3], "past its part a serious report joins what is open"
    assert report(w.a, other, "danger", details=words).status_code == 200 and len(drafts(w.s4)) == 2, "and opens one where nothing is"
    assert report(w.a, other, "danger", mode="separate", details=words).status_code == 200 and len(drafts(w.s4)) == 2
    assert report(w.b, w.code, "between", mode="separate", details=words).status_code == 200 and len(drafts(w.s4)) == 3, "another network has its own"


@pytest.mark.parametrize("cap", ["INSTALLATION_PER_HOUR", "INSTALLATION_PER_DAY", "INSTALLATION_OPEN"])
def test_serious_drafts_and_ordinary_ones_are_counted_apart(w, monkeypatch, cap):
    monkeypatch.setattr(rs, cap, 1)
    gate, board = (code_of(make(w.s4, name=n, kind=k).json()) for n, k in (("שער", "gate"), ("לוח", "power")))
    assert report(w.a, w.code, "between").status_code == 200
    assert report(w.a, w.code, "noise", mode="separate", details=FIRE).status_code == 200
    assert report(w.b, gate, "noise").status_code == 200, "two serious drafts took nothing of the ordinary ones"
    assert report(w.b, board, "broken").status_code == 429
    assert report(w.b, board, "sparks").status_code == 200 and len(drafts(w.s4)) == 4


def test_reports_without_words_or_a_number_take_no_place_of_those_that_have_them(w):
    fill(w.s4, w.code, rs.REPORTS_WITH_TEXT + 2)
    assert report(w.b, w.code, "noise", details="הרעש חזר", phone="050-1234567").status_code == 200
    assert rows(w.s4, "SELECT details, last4 FROM report_sticker_reports WHERE details IS NOT NULL") == [{"details": "הרעש חזר", "last4": "4567"}]


def test_one_network_fills_a_part_of_the_kept_words_of_a_draft(w):
    for i in range(14):
        assert report(w.a, w.code, "noise", details=f"א{i}", ua=f"p{i}").status_code == 200
    assert report(w.b, w.code, "noise", details="שכן").status_code == 200
    kept = [x["details"] for x in rows(w.s4, "SELECT details FROM report_sticker_reports WHERE details IS NOT NULL ORDER BY rowid")]
    assert kept == [f"א{i}" for i in range(10)] + ["שכן"] and drafts(w.s4)[0]["report_count"] == 15
    assert report(w.a, w.code, "noise", details=FIRE).status_code == 200
    assert FIRE in {x["details"] for x in rows(w.s4, "SELECT details FROM report_sticker_reports")}


def test_words_of_danger_take_no_place_of_the_ordinary_ones(w):
    fill(w.s4, w.code, rs.REPORTS_WITH_TEXT + 2, details=FIRE)
    assert report(w.b, w.code, "noise", details="שכן").status_code == 200
    assert rows(w.s4, "SELECT details FROM report_sticker_reports WHERE danger = 0") == [{"details": "שכן"}]


def test_many_networks_of_one_ipv6_site_are_counted_together_too(w):
    w.limits(sticker_report_per_network=((600.0, 1),), sticker_read_per_network=((60.0, 1),))
    flats = [w.phone(f"2001:db8:5:{i}::1") for i in range(4)]
    assert [report(c, w.code, "noise").status_code for c in flats] == [200, 200, 429, 429]
    assert [card(c, w.code).status_code for c in flats] == [200, 200, 429, 429]
    far = w.phone("2001:db8:6:1::1")
    assert report(far, w.code, "noise").status_code == 200 and card(far, w.code).status_code == 200
    assert report(w.b, w.code, "noise").status_code == 200


def test_a_photo_that_was_not_kept_is_told(w):
    for i in range(rs.PHOTOS_PER_DRAFT):
        r = report(w.a, w.code, "noise", photo=jpeg(), ua=f"p{i}", crid="11111111-1111-4111-8111-111111111111" if i == 0 else None)
        assert r.json() == {"state": "received"}
    r = report(w.b, w.code, "noise", details="שכן", photo=jpeg())
    assert r.status_code == 200 and r.json() == {"state": "received", "photo_saved": False}
    assert len(rows(w.s4, "SELECT id FROM report_sticker_reports WHERE photo_path IS NOT NULL")) == rs.PHOTOS_PER_DRAFT
    again = report(w.a, w.code, "noise", photo=jpeg(), ua="p0", crid="11111111-1111-4111-8111-111111111111")
    assert again.json() == {"state": "received"}, "a repeat of a report whose photo is kept"


def test_a_serious_problem_without_words_rings_again_on_an_open_draft(w):
    turn(w.s4, sticker_night_ring="always")
    fill(w.s4, w.code, 1, "between")
    n = len(alerts(w.s4))

    def later() -> None:
        with w.s4.db.connection() as conn:
            conn.execute("UPDATE report_sticker_rings SET at = strftime('%Y-%m-%dT%H:%M:%SZ', at, '-16 minutes')")

    def waits() -> bool:
        with w.s4.db.connection() as conn:
            return bool(rs.ring_waiting(conn, dt.datetime.now(dt.timezone.utc)))

    later()
    assert report(w.b, w.code, "between").status_code == 200
    assert len(alerts(w.s4)) == n + 1 and [d["urgency"] for d in drafts(w.s4)] == ["urgent"]
    assert report(w.b, w.code, "between", ua="b").status_code == 200
    assert len(alerts(w.s4)) == n + 1 and not waits(), "the same network: once in a quarter of an hour"
    assert report(w.a, w.code, "between", ua="c").status_code == 200
    assert len(alerts(w.s4)) == n + 2 and not waits(), "somebody else rings at once, for whoever waited too"
    assert report(w.b, w.code, "between", ua="b").status_code == 200
    assert len(alerts(w.s4)) == n + 2
    later()
    assert waits() and not waits() and len(alerts(w.s4)) == n + 3 and len(drafts(w.s4)) == 1, "and the one that waited rings by itself"
    assert report(w.b, w.code, "noise").status_code == 200 and report(w.b, w.code, "noise", ua="d").status_code == 200
    assert not any(x["danger"] for x in rows(w.s4, "SELECT danger FROM report_sticker_reports WHERE problem_key = 'noise'"))


# ---------------------------------------------------------------- a serious problem is urgent by the settings, with or without words (where every one rings; the question: test_sticker_danger_ask_2830.py)

SERIOUS = [("elevator", "between", ("U-trapped",)), ("power", "sparks", ("U-electric", "U-fire")), ("other", "danger", ("U-marked",))]


def switch(s4, kind: str, on_: bool) -> None:  # noqa: F811
    r = s4.c.patch(f"{API}/tickets/intake/urgent-types", json={"changes": {kind: on_}, "was": {kind: not on_}, "confirm_life": True})
    assert r.status_code == 200, r.text


@pytest.mark.parametrize("kind, problem, kinds", SERIOUS)
def test_a_first_report_of_a_serious_problem_is_urgent_without_words(s4, kind, problem, kinds):  # noqa: F811
    w = Street(s4, kind=kind)
    turn(s4, sticker_night_ring="always")
    n = len(alerts(s4))
    assert report(w.a, w.code, problem).status_code == 200
    d = one(s4, drafts(s4)[0]["id"]).json()
    assert d["urgency"] == "urgent" and "safety" in d["flags"] and d["danger_more"] == 0
    assert [a["title"] for a in alerts(s4)[n:]] == ["פנייה דחופה ממתינה לאישור"]


@pytest.mark.parametrize("classifier", ["rules", "off"])
@pytest.mark.parametrize("kind, problem, kinds", SERIOUS)
def test_a_serious_problem_whose_kind_is_off_is_high_and_does_not_ring_again(s4, kind, problem, kinds, classifier):  # noqa: F811
    """Off = every kind it belongs to is off."""
    w = Street(s4, kind=kind)
    on(s4, classifier=classifier, sticker_night_ring="always")
    for k in kinds:
        switch(s4, k, False)
    n = len(alerts(s4))
    assert report(w.a, w.code, problem).status_code == 200 and report(w.b, w.code, problem).status_code == 200
    d = one(s4, drafts(s4)[0]["id"]).json()
    assert d["urgency"] == "high" and "safety" not in d["flags"] and d["report_count"] == 2
    assert [a["title"] for a in alerts(s4)[n:]] == ["פנייה חדשה ממתינה לאישור"]
    assert report(w.b, w.code, problem, details="יש ריח גז", ua="b").status_code == 200, "another danger in the words is urgent by its own switch"
    assert drafts(s4)[0]["urgency"] == "urgent" and len(alerts(s4)) == n + 2
    switch(s4, kinds[0], True)
    assert report(w.a, w.code, problem, mode="separate", ua="c").status_code == 200
    assert sorted(x["urgency"] for x in drafts(s4)) == ["urgent", "urgent"]


@pytest.mark.parametrize("classifier", ["rules", "off"])
@pytest.mark.parametrize("kind_off", ["U-electric", "U-fire"])
def test_sparks_or_a_burnt_smell_is_urgent_while_one_of_its_two_kinds_is_on(s4, kind_off, classifier):  # noqa: F811
    """A burnt smell is a sign of fire, as in a written request: with one of the two kinds off the first report is urgent and a joined one rings."""
    w = Street(s4, kind="power")
    on(s4, classifier=classifier, sticker_night_ring="always")
    switch(s4, kind_off, False)
    n = len(alerts(s4))
    assert report(w.a, w.code, "sparks").status_code == 200
    d = one(s4, drafts(s4)[0]["id"]).json()
    assert d["urgency"] == "urgent" and "safety" in d["flags"]
    assert [a["title"] for a in alerts(s4)[n:]] == ["פנייה דחופה ממתינה לאישור"]
    assert [r["danger"] for r in rows(s4, "SELECT danger FROM report_sticker_reports")] == [1]


def test_words_of_a_kind_that_is_off_are_an_ordinary_report(w):
    switch(w.s4, "U-fire", False)
    assert report(w.a, w.code, "noise", details="יש אש").status_code == 200
    d = drafts(w.s4)[0]
    assert d["urgency"] != "urgent" and "safety" not in one(w.s4, d["id"]).json()["flags"]
