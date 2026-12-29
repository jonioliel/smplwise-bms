"""REPORT-PAGE-PLACES-2850: the public report page keeps its places free (docs/changes/REPORT-PAGE-PLACES-2850.md). The REAL public listener on a real
socket of 127.0.0.1 and senders of invented networks behind an invented proxy: a report that arrives slowly does not hold the page for the others, a
report of danger is always taken, and a real phone on a slow network still delivers its photo. Nothing leaves this computer."""
from __future__ import annotations

import asyncio
import contextlib
import ipaddress
import json
import os
import socket
import threading
import time
import uuid

import pytest
from test_report_sticker_2820 import API, code_of, drafts, files, jpeg, make, on, rows, s4  # noqa: F401 - `s4` is the fixture

from smplwise.services.tickets import public_http as ph, public_server as ps, report_stickers as rs
from smplwise.services.tickets.public_multipart import before_file, parse_form
from smplwise.services.tickets.public_sticker import FIELDS

NUMBER = "031234567"
FIRE = "אש בפיר, אנשים לכודים"
BOUNDARY = "----arx2850"
OTHERS = ("203.0.113.1", "192.0.2.1", "198.51.100.1")


def form(problem: str = "noise", *, photo: bytes | None = None, **fields: str) -> bytes:
    """The body as the page sends it: the words first, the photo last."""
    values = {"problem": problem, "mode": "join", "lang": "he", "client_request_id": str(uuid.uuid4()), **fields}
    out = b"".join(f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in values.items())
    if photo is not None:
        out += f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="photo"\r\nContent-Type: image/jpeg\r\n\r\n'.encode() + photo + b"\r\n"
    return out + f"--{BOUNDARY}--\r\n".encode()


def answer(sock: socket.socket, timeout: float = 15.0) -> tuple[int, dict]:
    sock.settimeout(timeout)
    data = b""
    while b"\r\n\r\n" not in data:
        got = sock.recv(65536)
        if not got:
            return 0, {}
        data += got
    head, _, body = data.partition(b"\r\n\r\n")
    n = next((int(ln.split(b":")[1]) for ln in head.split(b"\r\n") if ln.lower().startswith(b"content-length:")), 0)
    while len(body) < n:
        body += sock.recv(65536)
    return int(head.split()[1]), json.loads(body)


class Page:
    def __init__(self, s4) -> None:
        on(s4, sticker_emergency_phone=NUMBER)
        self.s4, self.code = s4, code_of(make(s4).json())
        _c, self.app = s4.public()
        local = (ipaddress.ip_network("127.0.0.0/8"),)
        self.app.edge.trusted = local  # the test's sockets are the proxy, the header names the phone
        self.listener = ps.PublicListener("report-places-test")
        assert self.listener.start(self.app, host="127.0.0.1", port=0), self.listener.error
        self.open: list[socket.socket] = []
        self.stop = threading.Event()

    def begin(self, ip: str, sent: bytes, length: int, *, route: str = "report", kind: str | None = None) -> socket.socket:
        s = socket.create_connection(("127.0.0.1", self.listener.port), timeout=10)
        self.open.append(s)
        s.sendall(f"POST /t/api/sticker/{route} HTTP/1.1\r\nHost: t.example\r\nX-Ticket-Token: {self.code}\r\nCF-Connecting-IP: {ip}\r\nUser-Agent: P{len(self.open)}\r\n"
                  f"Content-Type: {kind or f'multipart/form-data; boundary={BOUNDARY}'}\r\nContent-Length: {length}\r\n\r\n".encode() + sent)
        return s

    def send(self, ip: str, body: bytes) -> tuple[int, dict, float]:
        t = time.monotonic()
        status, doc = answer(self.begin(ip, body, len(body)))
        return status, doc, time.monotonic() - t

    def trickle(self, socks: list[socket.socket], every: float = 0.4) -> None:
        """One byte of each every moment: never still, never finished."""
        def run() -> None:
            while not self.stop.wait(every):
                for s in socks:
                    with contextlib.suppress(OSError):
                        s.sendall(b"a")
        threading.Thread(target=run, daemon=True).start()

    def close(self) -> None:
        self.stop.set()
        for s in self.open:
            s.close()
        self.listener.stop()


@pytest.fixture()
def page(s4):  # noqa: F811
    p = Page(s4)
    yield p
    p.close()


def words_only(p: Page, ips: tuple[str, ...], each: int, route: str = "report") -> list[socket.socket]:
    return [p.begin(ip, f"--{BOUNDARY}\r\n".encode(), 3000 if route == "report" else 200, route=route, kind=None if route == "report" else "application/json")
            for ip in ips for _ in range(each)]


def photos(p: Page, ips: tuple[str, ...], each: int, size: int = 3_000_000) -> list[socket.socket]:
    head = form(photo=b"")[:-len(f"\r\n--{BOUNDARY}--\r\n")]
    return [p.begin(ip, head, size) for ip in ips for _ in range(each)]


def kept(p: Page) -> int:
    return rows(p.s4, "SELECT COUNT(*) AS n FROM report_sticker_reports")[0]["n"]


# ---------------------------------------------------------------- the places stay free

@pytest.mark.parametrize("slow", ["words", "photo", "check", "both"])
@pytest.mark.parametrize("where", ["elsewhere", "same network"])
def test_a_danger_is_taken_while_others_send_slowly(page, slow, where):
    ips = OTHERS if where == "elsewhere" else ("100.64.9.8",)
    each = 12 // len(ips)
    socks = []
    if slow in ("words", "both"):
        socks += words_only(page, ips, each)
    if slow in ("photo", "both"):
        socks += photos(page, ips, each)
    if slow == "check":
        socks += words_only(page, ips, each, "check")
    page.trickle(socks)
    time.sleep(1.0)
    status, doc, took = page.send("100.64.9.9", form("between", in_danger="yes"))
    assert (status, doc) == (200, {"state": "received"}) and took < 3
    status, doc, took = page.send("100.64.9.9", form("noise", details=FIRE, photo=jpeg()))
    assert status == 200 and doc["state"] == "received" and took < 9, "with a photo too: its words at least"
    status, doc, _ = page.send("100.64.9.7", form("noise"))
    assert status == 200, "an ordinary report without a photo has places of its own"
    assert kept(page) == 3 and {d["urgency"] for d in drafts(page.s4)} == {"urgent"}


def test_words_that_do_not_arrive_make_room_for_the_next_report(page):
    socks = words_only(page, OTHERS, 13)
    page.trickle(socks)
    time.sleep(1.0)
    assert len(page.app.edge._words) == ph.STICKER_WORDS
    for ip in ("100.64.9.9", OTHERS[0]):  # also of a network that has many on their way
        status, doc, took = page.send(ip, form("between", in_danger="yes"))
        assert (status, doc) == (200, {"state": "received"}) and took < 3
    assert kept(page) == 2


def test_whose_words_make_room(page):
    """The oldest of the network that holds the most, an IPv6 site as one; networks that hold their part only are left a moment."""
    edge = page.app.edge
    a = [edge._take_words("203.0.113.0/24", "203.0.113.1") for _ in range(4)]
    b = [edge._take_words(f"2001:db8:1:{i:x}::/64", "") for i in range(ph.STICKER_WORDS - 4)]
    c = edge._take_words("192.0.2.0/24", "192.0.2.1")
    assert c is not None and b[0].cut and not any(x.cut for x in (*a, *b[1:]))
    for x in (*a, *b, c):
        x.close()
    assert edge._words == [] and edge._bodies == {}
    held = [edge._take_words(f"10.0.{i}.0/24", "") for i in range(ph.STICKER_WORDS)]
    assert edge._take_words("192.0.2.0/24", "") is None and not any(x.cut for x in held)
    held[0].since -= ph.STICKER_WORDS_GRACE_S
    assert edge._take_words("192.0.2.0/24", "") is not None and held[0].cut


def test_the_words_before_a_photo_are_found_wherever_the_body_is_cut():
    fields = {"details": "מילים", "phone": ""}
    body = form("between", photo=b"\r\n--" + BOUNDARY.encode() + b"x" * 50, **fields)
    whole = body[:body.index(f'--{BOUNDARY}\r\nContent-Disposition: form-data; name="file"'.encode())] + f"--{BOUNDARY}--\r\n".encode()
    got = [before_file(body[:n], BOUNDARY.encode()) for n in range(len(body) + 1)]
    first = next(n for n, x in enumerate(got) if x is not None)
    assert set(got[:first]) == {None} and set(got[first:]) == {whole}
    assert parse_form(whole, BOUNDARY.encode(), FIELDS)["details"].text() == "מילים"
    small = form(**fields)
    assert {before_file(small[:n], BOUNDARY.encode()) for n in range(len(small) + 1)} == {None}


def test_the_other_links_keep_their_places(page):
    socks = words_only(page, OTHERS, 8) + photos(page, OTHERS, 4, 8_000_000)
    page.trickle(socks)
    time.sleep(1.0)
    edge = page.app.edge
    assert edge.in_flight == 0, "the reports on their way are counted apart from the requests of the other links"
    up = page.app.api.state.uploads

    async def upload() -> float:
        t = time.monotonic()
        async with up.memory(8_000_000, "vendor"):
            return time.monotonic() - t

    assert asyncio.run_coroutine_threadsafe(upload(), page.listener.loop).result(10) < 0.5


def test_a_body_that_only_trickles_is_ended_early(page, monkeypatch):
    monkeypatch.setattr(ph, "PHOTO_RATE_WINDOW_S", 2.0)
    monkeypatch.setattr(ph, "WORDS_DEADLINE_S", 3.0)
    t = time.monotonic()
    slow = [*photos(page, OTHERS[:1], 1), *words_only(page, OTHERS[1:2], 1)]
    page.trickle(slow, 0.2)
    got = [answer(s) for s in slow]
    assert [(s, d["code"]) for s, d in got] == [(408, "body_timeout")] * 2 and time.monotonic() - t < 6
    assert page.app.edge._bodies == {} and kept(page) == 0


def test_the_words_of_a_danger_stay_when_its_photo_does_not_arrive(page, monkeypatch):
    monkeypatch.setattr(ph, "PHOTO_RATE_WINDOW_S", 1.5)
    body = form("between", in_danger="yes", photo=jpeg())
    s = page.begin("203.0.113.1", body[:900], len(body))
    page.trickle([s], 0.2)
    assert answer(s) == (200, {"state": "received", "photo_saved": False})
    assert kept(page) == 1 and files(page.s4) == []


def test_a_report_that_is_sent_again_is_one_report(page, monkeypatch):
    """The words were stored, the answer was lost on the way and the page sends the same report by itself: with its photo, again, and twice at once."""
    monkeypatch.setattr(ph, "PHOTO_RATE_WINDOW_S", 1.5)
    crid = str(uuid.uuid4())
    body = form("between", in_danger="yes", photo=jpeg(), client_request_id=crid)
    first = page.begin("203.0.113.1", body[:900], len(body))
    until = time.monotonic() + 10
    page.trickle([first], 0.2)
    while kept(page) == 0 and time.monotonic() < until:
        time.sleep(0.1)
    first.close()  # nobody read the answer
    alone = form("between", in_danger="yes", client_request_id=crid)
    both = [page.begin("198.51.100.1", b, len(b)) for b in (alone, alone)]
    assert [answer(s) for s in both] == [(200, {"state": "received"})] * 2
    assert kept(page) == 1 and files(page.s4) == []
    both = [page.begin("203.0.113.1", b, len(b)) for b in (body, body)]
    assert [answer(s) for s in both] == [(200, {"state": "received"})] * 2, "the photo that did not arrive is added"
    first_photo = files(page.s4)
    assert kept(page) == 1 and len(first_photo) == 1
    assert page.send("203.0.113.1", form("between", in_danger="yes", photo=jpeg(320, 240), client_request_id=crid))[:2] == (200, {"state": "received"})
    assert files(page.s4) == first_photo, "once: a later photo does not replace it"
    found = drafts(page.s4)
    assert len(found) == 1 and found[0]["report_count"] == 1
    assert len(rows(page.s4, "SELECT 1 FROM report_sticker_rings")) <= 1


@pytest.mark.parametrize("why", ["the draft has its photos", "the draft is decided"])
def test_a_photo_that_comes_later_keeps_the_limits(page, why):
    crid = str(uuid.uuid4())
    assert page.send("203.0.113.1", form("between", in_danger="yes", client_request_id=crid))[:2] == (200, {"state": "received"})
    if why == "the draft is decided":
        d = drafts(page.s4)[0]
        assert page.s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]}).status_code == 200
    else:
        for i in range(rs.PHOTOS_PER_DRAFT):
            assert page.send(f"198.51.{i}.1", form("between", in_danger="yes", photo=jpeg()))[1] == {"state": "received"}
    before = files(page.s4)
    assert page.send("203.0.113.1", form("between", in_danger="yes", photo=jpeg(), client_request_id=crid))[:2] == (200, {"state": "received", "photo_saved": False})
    assert files(page.s4) == before
    assert rows(page.s4, "SELECT photo_path FROM report_sticker_reports WHERE client_request_id = ?", crid) == [{"photo_path": None}]


def test_one_address_and_one_network_hold_a_part_of_the_photo_places(page):
    edge = page.app.edge
    socks = photos(page, ("203.0.113.1",), 6)
    page.trickle(socks)
    time.sleep(0.8)
    assert edge._bodies["sticker:*"] == ph.STICKER_BODIES_PER_ADDRESS
    page.trickle(photos(page, ("203.0.113.2",), 6))
    time.sleep(0.8)
    assert edge._bodies["sticker:*"] == ph.STICKER_BODIES_PER_NETWORK < ph.STICKER_BODIES
    status, doc, _ = page.send("192.0.2.1", form("noise", photo=jpeg()))
    assert (status, doc) == (200, {"state": "received"}) and len(files(page.s4)) == 1


def test_an_ordinary_photo_without_a_place_is_told_whom_to_call(page):
    page.trickle(photos(page, ("203.0.113.1", "203.0.113.2"), 4))
    time.sleep(0.8)
    status, doc, _ = page.send("203.0.113.3", form("noise", photo=jpeg(64, 48)))
    assert (status, doc["code"], doc["help"]["emergency_phone"]) == (429, "busy", NUMBER) and kept(page) == 0


# ---------------------------------------------------------------- a real phone on a slow network

def test_a_phone_on_a_slow_network_delivers_its_photo(page, monkeypatch):
    """8 KiB a second (the weakest cellular data that still counts as a connection), with a pause of two seconds between two cells; the window of the
    rate is half of the real one, as the photo is smaller."""
    monkeypatch.setattr(ph, "PHOTO_RATE_WINDOW_S", 5.0)
    picture = jpeg()
    picture = picture[:-2] + b"\xff\xfe" + (60_002).to_bytes(2, "big") + os.urandom(60_000) + picture[-2:]
    body = form("noise", photo=picture)
    s = page.begin("203.0.113.1", b"", len(body))
    for n, i in enumerate(range(0, len(body), 4096)):
        s.sendall(body[i:i + 4096])
        time.sleep(2.0 if n == 6 else 0.5)
    assert answer(s) == (200, {"state": "received"}) and len(files(page.s4)) == 1


def test_the_times_leave_room_for_the_photo_of_the_page():
    """The page shrinks a photo to 1600 pixels: a few hundred KB. At 8 KiB a second 600 KB arrive within the time, and twice the least rate."""
    rule = next(r for r in ph.ROUTES if r.template == "/t/api/sticker/report")
    assert 600_000 / (8 * 1024) < rule.deadline_s < 90, "the page itself gives up after 90 seconds"
    assert ph.PHOTO_MIN_RATE * 2 <= 8 * 1024
    assert ph.PHOTO_RATE_WINDOW_S >= 2 * rule.idle_s, "one pause a phone may make never ends a photo by itself"
