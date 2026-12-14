"""RECORDER-DOWN-2641: a recorder that is fully down is said to be down - by its name, whatever the other recorders do.

The case (14.12, a site with three Provision-ISR recorders on 2.63.2): the PRIMARY recorder, 16 cameras, stopped answering - every API
call a connection error, every live socket an error, every still an old one. The other two worked. Three hours later the health screen
said "live video and recordings work as usual" about it (no name), 15 of its cameras were still "online", the stream sync line said "the
existing streams keep working", and everything was a quiet orange.

Pinned here, on the real app with three fake recorders, the real live route and a fake go2rtc:
- the case itself (`test_the_site_case_...`): red, named, no false claim, the cameras are not online, the people in charge are told once,
  critical, and told again when it is back; the two other recorders are untouched;
- a recorder whose API is silent while ITS OWN video was checked and plays is orange and says so - and never speaks for the recordings;
- what a live session proves: video that arrived, at the time it arrived - not "go2rtc answered", not the moment the viewer left;
- the grace period: a short outage changes nothing, and it is a setting;
- a restart of Arx (an update) during an outage: nobody is told that the recorder is back, or a second time that it is gone, and what was
  red stays red (independent review, finding 1);
- "no live video" is said on strong proof only (finding 3), and the cameras come back when the video is proven (finding 2)."""
from __future__ import annotations

import dataclasses
import json
import re
import sys
import time
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
from notify_src_world import API, World, clock, fake_push  # noqa: F401 - fixtures

from smplwise import recorder_scope
from smplwise.errors import ApiError
from smplwise.i18n import localize
from smplwise.services import autosync, events_ingest, health_report, media_reach, notify_sources, video_evidence
from smplwise.services import recorder_health as rh
from smplwise.services.poller import PeriodicWorker
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import registry, vendor_io
from smplwise.sysnote import note as sysnote

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import JPEG, FakeProvision  # noqa: E402
from fake_provision import settings_for as provision_settings  # noqa: E402

NAMES = {"nvr-1": "מקליט ראשי", "nvr-2": "מקליט חניון", "nvr-3": "מקליט לובי"}
CAMERAS = {"nvr-1": 16, "nvr-2": 4, "nvr-3": 3}
MSE = '{"type":"mse","value":"video/mp4; codecs=\\"avc1.640029\\""}'
FALSE_CLAIMS = ("כרגיל", "אמורים להמשיך", "ממשיכים לפעול", "as usual", "should keep working", "keep working")


class Site:
    """The site: one app, three recorders (a FakeProvision each), go2rtc's frame endpoint, and live viewers through the real route."""

    def __init__(self, settings, clock, monkeypatch) -> None:  # noqa: F811 - the fixture
        pisr.clear_auth_cache()
        base = provision_settings(settings, auth="basic", event_mode="push")
        base = dataclasses.replace(base, go2rtc_url="http://go2rtc.fixture.test:1984")
        kids = {rid: dataclasses.replace(base, nvr_recorder_id=rid, recorder_settings={}) for rid in ("nvr-2", "nvr-3")}
        self.settings = dataclasses.replace(base, recorder_settings=kids)
        self.clock = clock
        self.fakes = {rid: FakeProvision() for rid in NAMES}
        for rid, f in self.fakes.items():
            f.channels = {ch: "online" for ch in range(1, CAMERAS[rid] + 1)}
        self.fakes["nvr-1"].channels[16] = "offline"  # the one camera of the sixteen that was already off
        self.frames: list[str] = []  # every stream go2rtc was asked one picture of
        self.video_up = {rid: True for rid in NAMES}
        self.converter: str | None = None  # what go2rtc's picture converter says to everybody when it is broken
        self.monkeypatch = monkeypatch

        def device(rid: str):
            return pisr.ProvisionIsrAdapter(rid, self.settings if rid == "nvr-1" else kids[rid], transport=self.fakes[rid].transport())

        monkeypatch.setattr(registry, "adapter_for", lambda _c, _s, rid: device(rid))
        monkeypatch.setattr(vendor_io, "adapter", lambda _s, rid: device(rid))
        from smplwise.services.go2rtc import Go2rtc

        monkeypatch.setattr(Go2rtc, "_client_for", lambda _self, _t: httpx.Client(base_url="http://go2rtc.fixture.test:1984", transport=httpx.MockTransport(self._go2rtc)))
        self.w = World(self.settings, clock)
        self.w.app.state.settings = self.settings  # (the start-up rebuilds them from the saved connections; this site has none saved)
        with self.w.db.connection() as conn:
            conn.execute("DELETE FROM map_anchors")
            conn.execute("DELETE FROM cameras")
            stamp = clock.now.isoformat().replace("+00:00", "Z")
            for rid, name in NAMES.items():
                autosync.ensure_recorder(conn, name=name, recorder_id=rid)
                conn.execute("UPDATE recorders SET name = ?, vendor = 'provision_isr' WHERE id = ?", (name, rid))
                for ch in range(1, CAMERAS[rid] + 1):
                    conn.execute("INSERT INTO cameras(id, recorder_id, channel, source_ref, name_source, sort_order, capabilities_json, status, last_seen_at, created_at, updated_at) "
                                 "VALUES (?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?)",
                                 (f"{rid}-{ch}", rid, ch, str(ch), f"מצלמה {rid[-1]}{ch:02}", ch, self.fakes[rid].channels[ch], stamp, stamp, stamp))
        # the first recorder's event loop and the last good discovery, as at the site
        self.ingest = events_ingest.IngestState()
        self.ingest.connected = True
        monkeypatch.setattr(events_ingest, "STATE", self.ingest)
        monkeypatch.setitem(autosync.STATE, "cameras_last_ok", stamp)
        monkeypatch.setitem(autosync.STATE, "cameras_last_error", None)
        health_report.invalidate()

    def _go2rtc(self, request: httpx.Request) -> httpx.Response:
        if request.url.path != "/api/frame.jpeg":
            return httpx.Response(200, json={})
        name = request.url.params["src"]
        self.frames.append(name)
        rid = re.match(r"smplwise_(nvr-\d+)_ch", name).group(1)
        if self.video_up[rid] and self.converter:
            return httpx.Response(500, text=self.converter)
        return httpx.Response(200, content=JPEG) if self.video_up[rid] else httpx.Response(500, text="streams: dial tcp: i/o timeout")

    def kill(self, rid: str, *, video: bool = True) -> None:
        """The recorder stops answering; `video`: its live video is gone too."""
        self.fakes[rid].down = True
        self.video_up[rid] = not video
        if rid == "nvr-1":
            self.ingest.connected, self.ingest.last_error, self.ingest.disconnected_since = False, "source_unavailable", time.time() - 600
            autosync.STATE["cameras_last_error"] = "source_unavailable"
        autosync.STREAM_FAILURES[rid] = {"code": "source_unavailable", "streams": 2 * CAMERAS[rid], "of": 2 * CAMERAS[rid], "at": "x"}

    def revive(self, rid: str) -> None:
        self.fakes[rid].down = False
        self.video_up[rid] = True
        if rid == "nvr-1":
            self.ingest.connected, self.ingest.last_error, self.ingest.disconnected_since = True, None, None
            autosync.STATE["cameras_last_error"] = None
        autosync.STREAM_FAILURES.pop(rid, None)

    def restart(self) -> None:
        """Arx starts again (an update): everything the process knew is gone, the database stays."""
        self.monkeypatch.setenv("SW_RECORDER_HEALTH", "1")  # as in the product: the poller runs, so a first check is on its way
        for module in (rh, video_evidence, notify_sources):
            module.reset()
        media_reach.REACH.reset()
        self.ingest = events_ingest.IngestState()
        self.monkeypatch.setattr(events_ingest, "STATE", self.ingest)
        autosync.STATE["cameras_last_ok"] = autosync.STATE["cameras_last_error"] = None
        health_report.invalidate()

    def dispatched(self) -> list[tuple[str, str]]:
        """What was sent about a silent recorder, in order: (source, new | renotify | resolved)."""
        with self.w.db.connection(mode="read") as conn:
            rows = conn.execute("SELECT n.source, o.payload_json FROM notify_outbox o JOIN notifications n ON n.id = o.notification_id WHERE o.kind = 'dispatch' "
                                "AND n.source IN ('recorder.unreachable', 'nvr.offline') ORDER BY o.id").fetchall()
        return [(r[0], json.loads(r[1])["mode"]) for r in rows]

    def open_alerts(self) -> list[str]:
        return [n["source"] for src in ("recorder.unreachable", "nvr.offline") for n in self.w.rows(src, "open")]

    def minutes(self, n: int) -> None:
        """`n` minutes of the running product: the health poller once a minute, the monitors every 30 s."""
        for _ in range(n):
            self.clock.advance(seconds=30)
            rh.poll_once(self.w.db, self.settings)
            self.w.tick()
            self.clock.advance(seconds=30)
            self.w.tick()

    def summary(self) -> dict[str, dict]:
        health_report.invalidate()
        with self.w.db.connection(mode="read") as conn:
            return {i["id"]: i for i in health_report.summary(self.settings, conn)["items"]}

    def about(self, rid: str) -> list[dict]:
        """The summary's items about one recorder."""
        return [i for i in self.summary().values() if i.get("recorder_id") == rid]

    def report(self) -> dict[str, dict]:
        health_report.invalidate()
        with self.w.db.connection(mode="read") as conn:
            return {c["id"]: c for c in health_report.build(self.settings, conn, probe=True)["checks"]}

    def card(self, rid: str) -> dict:
        return next(c for c in self.w.c.get(f"{API}/recorder-health").json()["recorders"] if c["id"] == rid)

    def statuses(self, rid: str) -> dict[str, int]:
        rows = self.w.c.get(f"{API}/cameras", params={"recorder_id": rid}).json()["cameras"]
        assert len(rows) == CAMERAS[rid]
        return {s: sum(1 for r in rows if r["status"] == s) for s in {r["status"] for r in rows}}

    def told(self, rid: str, *, state: str | None = None) -> list[dict]:
        """The notifications that say a recorder is down, whoever raised them."""
        return [n for src in ("recorder.unreachable", "nvr.offline") for n in self.w.rows(src, state) if n["subject_id"] in (rid, "nvr" if rid == "nvr-1" else rid)]

    def every_text(self) -> str:
        """Every word health says now, in both languages: the summary, the report and the recorder cards."""
        parts = [i["label"] for i in self.summary().values()] + [c["detail"] for c in self.report().values()]
        with self.w.db.connection(mode="read") as conn:
            parts += [c["api"].get("text") or "" for c in rh.view(conn, self.settings, self.clock.now.timestamp())]
        return " | ".join(localize(p, lang) for p in parts for lang in ("he", "en"))


@pytest.fixture()
def site(settings, clock, monkeypatch) -> Site:  # noqa: F811
    rh.reset()
    video_evidence.reset()
    media_reach.REACH.reset()
    yield Site(settings, clock, monkeypatch)
    rh.reset()
    pisr.clear_auth_cache()


def watch_live(site: Site, monkeypatch, camera_id: str, script) -> None:
    """One viewer of `camera_id` through the real live route. `script(text, media)` plays go2rtc: text frames and binary frames."""
    from smplwise.routers import media

    done: list[bool] = []

    async def relay(_ws, _url, _headers, on_down, should_stop=None, on_text=None, **kw):
        def binary(data: bytes) -> None:
            if kw.get("on_bytes"):
                kw["on_bytes"](data)
            on_down(len(data))

        script(on_text, binary)
        done.append(True)
        return "client_closed"

    monkeypatch.setattr(media, "relay_ws", relay)
    monkeypatch.setattr(media, "ensure_live_stream", lambda _s, cam, choice, **_k: media.g2.stream_name(cam["recorder_id"], cam["channel"], choice.profile))
    with site.w.c.websocket_connect(f"/api/v1/media/live/{camera_id}/ws?profile=sub"):
        deadline = time.monotonic() + 10
        while not done and time.monotonic() < deadline:
            time.sleep(0.02)
    assert done, "the live route did not reach the relay"
    deadline = time.monotonic() + 5
    while media.REGISTRY.sessions and time.monotonic() < deadline:
        time.sleep(0.02)


# ------------------------------------------------------------------------------------------------ the site's case


def test_the_site_case_the_primary_recorder_dies_while_the_two_others_work(site, monkeypatch):
    site.minutes(2)
    assert site.about("nvr-1") == [] and site.statuses("nvr-1") == {"online": 15, "offline": 1}

    def wall_tile(text, binary) -> None:
        """A wall tile: it played until the recorder died, and was closed ten minutes after that."""
        text(MSE)
        for _ in range(3):
            binary(b"\x00" * 900)
        site.kill("nvr-1")
        site.minutes(10)

    watch_live(site, monkeypatch, "nvr-1-1", wall_tile)
    site.minutes(5)

    # health: red, by name, and nothing it says is a claim nobody checked
    words = site.every_text()
    assert not [c for c in FALSE_CLAIMS if c in words], words
    mine = site.about("nvr-1")
    down = [i for i in mine if i["status"] == "error"]
    assert len(down) == 1 and down[0]["level"] == "error", mine
    he, en = localize(down[0]["label"], "he"), localize(down[0]["label"], "en")
    assert "מקליט ראשי" in he and "מנותק" in he and "באתר" in he and "מקליט ראשי" in en and "disconnected" in en, (he, en)
    card = site.card("nvr-1")
    assert card["status"] == "error" and card["api"]["state"] == "error" and "מנותק" in card["api"]["text"], card["api"]
    assert site.report()["nvr"]["status"] == "error"

    # its cameras are not online; the one that was off stays off; nobody is told sixteen times
    assert site.statuses("nvr-1") == {"unknown": 15, "offline": 1}
    assert [n["subject_id"] for n in site.w.rows("camera.offline")] == ["nvr-1-16"]

    # the people in charge are told: once, critical, by name
    told = site.told("nvr-1")
    assert len(told) == 1 and told[0]["severity"] == "critical" and told[0]["state"] == "open", told
    assert "מקליט ראשי" in told[0]["body"] and "joni" in site.w.recipients(told[0]["id"])

    # the two others are untouched
    for rid in ("nvr-2", "nvr-3"):
        assert site.about(rid) == [] and site.told(rid) == [] and site.statuses(rid) == {"online": CAMERAS[rid]} and site.card(rid)["api"]["state"] == "ok"

    # it comes back: the cameras are online again within two minutes, the notice is resolved, and a recovery notice is queued
    site.revive("nvr-1")
    site.minutes(2)
    assert site.statuses("nvr-1") == {"online": 15, "offline": 1}
    site.minutes(2)
    told = site.told("nvr-1")
    assert len(told) == 1 and told[0]["state"] == "resolved" and site.about("nvr-1") == []
    with site.w.db.connection(mode="read") as conn:
        modes = [json.loads(r[0])["mode"] for r in conn.execute("SELECT payload_json FROM notify_outbox WHERE notification_id = ? AND kind = 'dispatch' ORDER BY id", (told[0]["id"],)).fetchall()]
    assert modes[0] == "new" and modes[-1] == "resolved", modes


def test_a_second_recorder_that_dies_is_named_too(site):
    site.minutes(1)
    site.kill("nvr-3")
    site.minutes(6)
    items = [i for i in site.about("nvr-3") if i["status"] == "error"]
    assert len(items) == 1 and "מקליט לובי" in localize(items[0]["label"], "he"), items
    assert site.about("nvr-1") == [] and site.statuses("nvr-3") == {"unknown": 3} and site.statuses("nvr-1") == {"online": 15, "offline": 1}
    assert [n["severity"] for n in site.told("nvr-3")] == ["critical"] and site.told("nvr-1") == []
    checks = site.report()
    assert checks["nvr"]["status"] == "ok"
    own = [c for c in checks.values() if c["meta"].get("recorder_id") == "nvr-3" and c["status"] == "error"]
    assert len(own) == 1 and "מקליט לובי" in localize(own[0]["label"], "he") + localize(own[0]["detail"], "he")


# ------------------------------------------------------------------------------------------------ the API is silent, the video is checked


def test_a_silent_api_with_its_own_video_playing_is_orange_and_never_speaks_for_the_recordings(site):
    """The owner's case of 10.12 stays a warning - with a picture as proof. When the video goes too, the same notice is raised."""
    site.minutes(1)
    site.kill("nvr-1", video=False)
    site.minutes(7)
    assert site.frames and all(re.match(r"smplwise_nvr-1_ch\d+_sub$", f) for f in site.frames), "only the silent recorder's own streams are asked"
    assert len(site.frames) <= 3, site.frames
    items = site.about("nvr-1")
    assert [(i["id"], i["level"]) for i in items if i["id"].startswith("nvr")] == [("nvr_api", "warning")], items
    he = localize(items[0]["label"], "he")
    assert he.startswith("מקליט ראשי:") and "נבדק ופועל" in he and "לא ידוע אם הוא מקליט" in he, he
    assert not [c for c in FALSE_CLAIMS if c in site.every_text()]
    assert site.card("nvr-1")["api"]["state"] == "warn" and site.statuses("nvr-1") == {"online": 15, "offline": 1}
    told = site.told("nvr-1")
    assert [n["severity"] for n in told] == ["info"]
    # now the video goes: the next check finds it, the same row becomes critical and is told again
    site.video_up["nvr-1"] = False
    site.minutes(7)
    told = site.told("nvr-1")
    assert [(n["severity"], n["state"]) for n in told] == [("critical", "open")] and "ואין ממנו וידאו חי" in told[0]["body"]
    with site.w.db.connection(mode="read") as conn:
        modes = [json.loads(r[0])["mode"] for r in conn.execute("SELECT payload_json FROM notify_outbox WHERE notification_id = ? AND kind = 'dispatch' ORDER BY id", (told[0]["id"],))]
    assert modes == ["new", "renotify"]
    assert site.statuses("nvr-1") == {"unknown": 15, "offline": 1} and site.summary()["nvr"]["status"] == "error"


@pytest.mark.parametrize("provision, severity", [(True, "alert"), (False, "critical")])
def test_a_quiet_notice_gets_louder_when_its_video_is_not_known_any_more(site, monkeypatch, provision, severity):
    """The notice said "its live video plays". Then nobody can check that: the health screen says so, and so does the notice."""
    if not provision:
        monkeypatch.setattr(vendor_io, "handles", lambda _settings: False)  # its video and its API are one service: no proof is a fault
    site.kill("nvr-2", video=False)
    site.minutes(8)
    assert [n["severity"] for n in site.told("nvr-2")] == ["info"] and site.dispatched() == [("recorder.unreachable", "new")]
    media_reach.REACH.record_failure("ConnectError")  # the video service restarts: over within a minute
    site.minutes(1)
    media_reach.REACH.record_ok()
    site.minutes(3)
    assert site.dispatched() == [("recorder.unreachable", "new")]
    site.converter = 'exec: "ffmpeg": executable file not found in $PATH'
    site.minutes(25)
    assert [(n["severity"], n["state"]) for n in site.told("nvr-2")] == [(severity, "open")]
    assert site.dispatched() == [("recorder.unreachable", "new"), ("recorder.unreachable", "renotify")]
    site.converter = None
    site.minutes(7)
    assert "נבדק ופועל" in site.told("nvr-2")[0]["body"] and len(site.dispatched()) == 2, "the better word is written silently"


def test_a_failing_session_brings_the_next_check_forward(site):
    """A recorder that loses its API first and its video later is not "plays" for another quarter of an hour."""
    site.kill("nvr-1", video=False)
    site.minutes(6)
    assert "nvr_api" in site.summary()
    site.video_up["nvr-1"] = False
    video_evidence.record("smplwise_nvr-1_ch7_sub", ok=False)  # a viewer opened a tile and go2rtc answered with an error
    assert "nvr_api" in site.summary(), "one session is a reason to check, not a verdict on sixteen cameras"
    site.minutes(2)
    assert "nvr" in site.summary()


def test_another_recorders_video_is_no_evidence(site):
    site.kill("nvr-1")
    for _ in range(7):
        video_evidence.record("smplwise_nvr-2_ch1_sub", ok=True)
        site.minutes(1)
    assert site.summary()["nvr"]["status"] == "error" and video_evidence.view("nvr-2")["state"] == "ok"


def test_the_video_service_itself_down_says_nothing_about_the_recorder(site, monkeypatch):
    from smplwise.services.go2rtc import Go2rtc

    def refuse(_request):
        raise httpx.ConnectError("refused")

    monkeypatch.setattr(Go2rtc, "_client_for", lambda _self, _t: httpx.Client(base_url="http://go2rtc.fixture.test:1984", transport=httpx.MockTransport(refuse)))
    assert video_evidence.check(site.settings, "nvr-1", ["smplwise_nvr-1_ch1_sub"]) == "unknown"
    assert video_evidence.view("nvr-1")["state"] == "unknown"
    monkeypatch.setattr(Go2rtc, "_client_for", lambda _self, _t: httpx.Client(base_url="http://go2rtc.fixture.test:1984", transport=httpx.MockTransport(lambda _r: httpx.Response(404))))
    assert video_evidence.check(site.settings, "nvr-1", ["smplwise_nvr-1_ch1_sub"]) == "unknown", "a stream go2rtc does not know"


def go2rtc_says(monkeypatch, answer) -> list[tuple[str, float]]:
    """go2rtc's picture endpoint: `answer(stream)` -> httpx.Response (or raises). Returns the (stream, our limit) of every request."""
    from smplwise.services.go2rtc import Go2rtc

    asked: list[tuple[str, float]] = []

    def client(_self, timeout):
        def handler(request):
            asked.append((request.url.params["src"], timeout))
            return answer(request.url.params["src"])

        return httpx.Client(base_url="http://go2rtc.fixture.test:1984", transport=httpx.MockTransport(handler))

    monkeypatch.setattr(Go2rtc, "_client_for", client)
    return asked


NO_SOURCE = httpx.Response(500, text="streams: dial tcp 192.0.2.10:554: i/o timeout")
NO_CONVERTER = httpx.Response(500, text='exec: "ffmpeg": executable file not found in $PATH')
PICTURE = httpx.Response(200, content=JPEG)


def subs(rid: str, n: int) -> list[str]:
    return [f"smplwise_{rid}_ch{ch}_sub" for ch in range(1, n + 1)]


def test_our_own_limit_is_no_word_on_the_recorder(site, monkeypatch):
    """A picture that takes 15 s is a slow one: the stills of the product wait 20 s for it. And a picture that does not come within our
    limit says that we did not wait longer."""
    def slow(_name):
        raise httpx.ReadTimeout("no picture")

    asked = go2rtc_says(monkeypatch, slow)
    for _ in range(3):
        assert video_evidence.check(site.settings, "nvr-1", subs("nvr-1", 2)) == "unknown"
    assert video_evidence.view("nvr-1", since=0.0)["state"] == "unknown"
    assert {limit for _name, limit in asked} == {20.0}


def test_three_streams_do_not_speak_for_sixteen(site, monkeypatch):
    """`No live video` takes two failed checks in a row on different streams, or every stream of the recorder."""
    asked = go2rtc_says(monkeypatch, lambda _name: NO_SOURCE)
    assert video_evidence.check(site.settings, "nvr-1", subs("nvr-1", 16)) == "once"
    assert video_evidence.view("nvr-1", since=0.0)["state"] == "unknown" and video_evidence.check_due("nvr-1"), "the second check is due at the next pass"
    assert video_evidence.check(site.settings, "nvr-1", subs("nvr-1", 16)) == "failed"
    assert video_evidence.view("nvr-1", since=0.0)["state"] == "failed" and len({name for name, _t in asked}) == 6
    assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3)) == "failed", "all its streams were tried"


def test_a_proof_in_between_starts_the_count_again(site, monkeypatch):
    go2rtc_says(monkeypatch, lambda _name: NO_SOURCE)
    assert video_evidence.check(site.settings, "nvr-1", subs("nvr-1", 16)) == "once"
    site.clock.advance(minutes=1)
    video_evidence.record("smplwise_nvr-1_ch9_sub", ok=True)
    site.clock.advance(minutes=2)
    assert video_evidence.check(site.settings, "nvr-1", subs("nvr-1", 16)) == "once"


def test_a_check_takes_back_no_proof_that_is_newer_than_its_start(site, monkeypatch):
    """The check waits up to a minute for pictures; a viewer who receives video meanwhile is right."""
    def answer(_name):
        site.clock.advance(seconds=5)
        video_evidence.record("smplwise_nvr-3_ch2_main", ok=True)
        return NO_SOURCE

    go2rtc_says(monkeypatch, answer)
    assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3)) == "ok"
    assert video_evidence.view("nvr-3", since=0.0)["state"] == "ok"


def test_no_check_while_a_viewer_proves_the_video(site):
    site.kill("nvr-1", video=False)
    site.minutes(1)
    for _ in range(6):
        video_evidence.record("smplwise_nvr-1_ch4_sub", ok=True)
        site.minutes(1)
    assert site.frames == [] and video_evidence.view("nvr-1")["state"] == "ok"
    site.minutes(2)
    assert site.frames, "the viewer left: the poller asks again"


def test_the_converters_failure_is_no_recorders_failure(site, monkeypatch):
    """One recorder that does not answer, or one of several: pictures need go2rtc's converter, live video does not."""
    for _ in range(3):
        go2rtc_says(monkeypatch, lambda _name: NO_CONVERTER)
        assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3)) == "unknown", "no recorder answers: only what go2rtc says about the source counts"
        go2rtc_says(monkeypatch, lambda _name: NO_SOURCE)
        assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3), reference=subs("nvr-2", 2)) == "unknown", "it fails for a recorder that answers too"
    asked = go2rtc_says(monkeypatch, lambda name: PICTURE if "nvr-2" in name else NO_CONVERTER)
    assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3), reference=subs("nvr-2", 2)) == "failed", "the converter works for the other one"
    assert sorted(name for name, _t in asked) == sorted([*subs("nvr-3", 3), "smplwise_nvr-2_ch1_sub"])
    go2rtc_says(monkeypatch, lambda _name: NO_SOURCE)
    video_evidence.recovered("nvr-3")
    assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3)) == "failed", "a site with one recorder: go2rtc could not open it either"


@pytest.mark.parametrize("text, word", [
    ("streams: dial tcp 192.0.2.10:554: i/o timeout", "failed"),
    ("streams: dial tcp 192.0.2.10:554: connect: connection refused", "failed"),
    ("streams: dial tcp 192.0.2.10:554: connect: no route to host", "failed"),
    ("streams: dial tcp 192.0.2.10:554: connect: network is unreachable", "failed"),
    ("streams: exec: timeout", "unknown"),  # a stream that runs through ffmpeg (the colour fix): the converter did not start in time
    ("streams: dial tcp 127.0.0.1:8554: connect: connection refused", "unknown"),  # the video service's own address
    ("streams: wrong user/pass", "unknown"),
    ("streams: codecs not matched: video:H265", "unknown"),
])
def test_when_no_recorder_answers_only_a_failed_connection_is_the_recorders(site, monkeypatch, text, word):
    go2rtc_says(monkeypatch, lambda _name: httpx.Response(500, text=text))
    for _ in range(2):
        assert video_evidence.check(site.settings, "nvr-3", subs("nvr-3", 3)) == word


def test_one_failed_check_does_not_hurry_the_poller_for_the_whole_outage(site, monkeypatch):
    """The second check is made at the next pass. When that one says nothing about the recorder, the usual five minutes are back."""
    site.kill("nvr-2")
    answers = {"word": NO_SOURCE}

    def answer(name):
        if "nvr-2" not in name:
            return PICTURE
        if answers["word"] is None:
            raise httpx.ReadTimeout("no picture")
        return answers["word"]

    with site.w.db.connection() as conn:  # more cameras than one check asks
        conn.executemany("INSERT INTO cameras(id, recorder_id, channel, source_ref, name_source, sort_order, capabilities_json, status, created_at, updated_at) "
                         "SELECT 'x' || ?, recorder_id, ?, ?, name_source, sort_order, '{}', 'unknown', created_at, updated_at FROM cameras WHERE id = 'nvr-2-1'", [(c, c, str(c)) for c in range(5, 13)])
    asked = go2rtc_says(monkeypatch, answer)
    site.minutes(2)
    assert len(asked) == 4 and video_evidence.pending("nvr-2")  # three of its streams, and one of a recorder that answers
    answers["word"] = None
    site.minutes(1)
    assert len(asked) == 7 and not video_evidence.pending("nvr-2")
    site.minutes(16)
    assert len(asked) <= 7 + 4 * 3 and "nvr-2" not in rh._undecided(), f"{len(asked)} requests"
    answers["word"] = NO_SOURCE
    site.minutes(6)
    assert video_evidence.view("nvr-2")["state"] == "failed", "the second failed check, no proof since the first one"


def test_a_broken_converter_calls_no_recorder_disconnected(site):
    """Its API is silent, its video plays, and go2rtc can make a picture of nobody: not known - orange, and the wall keeps its cameras."""
    site.converter = 'exec: "ffmpeg": executable file not found in $PATH'
    site.kill("nvr-2", video=False)
    site.minutes(20)
    assert [(i["id"], i["level"]) for i in site.about("nvr-2")] == [("nvr_api_nvr-2", "warning")], site.about("nvr-2")
    assert "מנותק" not in site.card("nvr-2")["api"]["text"] and [n["severity"] for n in site.told("nvr-2")] == ["alert"]
    assert site.statuses("nvr-2") == {"online": 4}, "a viewer cannot open a camera that is `unknown`: `not known` takes nothing away"
    site.minutes(50)
    assert site.statuses("nvr-2") == {"unknown": 4}, "but not for ever"
    site.converter = None
    site.minutes(6)
    assert site.statuses("nvr-2") == {"online": 4}


def test_the_check_takes_other_cameras_every_time(site):
    site.video_up["nvr-1"] = False
    names = subs("nvr-1", 7)
    assert [video_evidence.check(site.settings, "nvr-1", names) for _ in range(3)] == ["once", "failed", "failed"]
    assert site.frames == [names[i % 7] for i in range(9)]


def test_a_refused_login_is_not_a_disconnected_recorder(site):
    site.fakes["nvr-2"].auth = "digest"  # it answers 401 to the saved basic login
    site.video_up["nvr-2"] = False
    site.minutes(8)
    err = site.card("nvr-2")["api"]["error"]
    if err in rh.NETWORK_ERRORS:  # pragma: no cover - the fake must refuse, not disappear
        pytest.fail(err)
    he = localize(next(i for i in site.about("nvr-2") if i["status"] == "error")["label"], "he")
    assert "אין גישה למקליט" in he and "מנותק" not in he
    assert "מנותק" not in site.card("nvr-2")["api"]["text"]


# ------------------------------------------------------------------------------------------------ what one live session proves


def test_a_recorder_that_answers_is_never_called_disconnected_for_one_dead_camera(site):
    """Only its alert channel is down and the session of one dead camera failed: an error as before, but not "no live video from it"."""
    site.minutes(2)
    site.ingest.connected, site.ingest.last_error, site.ingest.disconnected_since = False, "source_unavailable", time.time() - 600
    video_evidence.record("smplwise_nvr-1_ch16_sub", ok=False)
    texts = [localize(i["label"], lang) for i in site.about("nvr-1") for lang in ("he", "en")]
    assert texts and not [x for x in texts if "אין ממנו וידאו חי" in x or "no live video" in x], texts


def test_a_session_proves_video_while_it_receives_it():
    video_evidence.reset()
    name = "smplwise_nvr-1_ch1_sub"
    w = video_evidence.SessionWatch(name)
    w.media()
    assert video_evidence.view("nvr-1")["state"] == "unknown", "the first frame is the init segment: a description, no video"
    w.ended(failed=False)
    assert video_evidence.view("nvr-1")["state"] == "unknown", "a session that ends proves nothing"
    w = video_evidence.SessionWatch(name)
    w.media(), w.media()
    assert video_evidence.view("nvr-1")["state"] == "ok"
    w.ended(failed=True)
    assert video_evidence.view("nvr-1")["state"] == "ok", "the socket broke after it played: no word on the recorder"
    w = video_evidence.SessionWatch(name)
    w.ended(failed=True)
    assert video_evidence.view("nvr-1")["state"] == "failed"
    video_evidence.SessionWatch("smplwise_ha_camera_x").ended(failed=True)
    assert set(video_evidence._SEEN) == {"nvr-1"}


def test_the_proof_is_recent_and_from_after_the_outage_began():
    video_evidence.reset()
    video_evidence.record("smplwise_nvr-1_ch1_sub", ok=True, now=1000.0)
    assert video_evidence.view("nvr-1", now=1100.0, since=990.0)["state"] == "ok"
    assert video_evidence.view("nvr-1", now=1100.0, since=1001.0)["state"] == "unknown"
    assert video_evidence.view("nvr-1", now=1000.0 + video_evidence.RECENT_OK_S)["state"] == "unknown"
    video_evidence.record("smplwise_nvr-1_ch2_sub", ok=False, now=1050.0)
    assert video_evidence.view("nvr-1", now=1100.0, since=990.0)["state"] == "ok", "one camera that fails does not outweigh one that plays"
    assert video_evidence.view("nvr-1", now=1100.0, since=1060.0)["state"] == "unknown", "a failure from before the outage says nothing about it"


@pytest.mark.parametrize("script, word", [("answer_only", "unknown"), ("plays", "ok"), ("error", "failed")])
def test_the_live_route_reports_what_it_saw(site, monkeypatch, script, word):
    def go2rtc_says(text, binary) -> None:
        if script == "error":
            text('{"type":"error","value":"mse: dial tcp: i/o timeout"}')
            return
        text(MSE)
        if script == "plays":
            for _ in range(3):
                binary(b"\x00" * 900)

    watch_live(site, monkeypatch, "nvr-2-1", go2rtc_says)
    assert video_evidence.view("nvr-2")["state"] == word


# ------------------------------------------------------------------------------------------------ the grace period


def test_the_site_case_short_silences_of_a_working_recorder_change_nothing(site):
    """The two working recorders of that site fell silent for 2-4 minutes five times in one morning, and each was announced."""
    site.minutes(2)
    before = site.w.c.get(f"{API}/cameras", params={"recorder_id": "nvr-2"}).json()["cameras"]
    for quiet in (2, 4, 3, 2, 4):
        site.fakes["nvr-2"].down = True
        site.minutes(quiet)
        assert site.statuses("nvr-2") == {"online": 4} and site.about("nvr-2") == [] and site.told("nvr-2") == []
        assert site.card("nvr-2")["api"]["state"] == "warn", "its own card says so at once"
        site.fakes["nvr-2"].down = False
        site.minutes(3)
    assert site.told("nvr-2") == []
    assert site.w.c.get(f"{API}/cameras", params={"recorder_id": "nvr-2"}).json()["cameras"] == before, "not one write to its cameras"


def test_the_grace_period_is_a_setting(site):
    body = site.w.c.get(f"{API}/recorder-health/settings").json()
    assert body["ranges"]["offline_after_min"] == {"default": 5, "min": 2, "max": 60}
    for bad in (1, 61, "5"):
        assert site.w.c.put(f"{API}/recorder-health/settings", json={"offline_after_min": bad}).status_code == 422
    assert site.w.c.put(f"{API}/recorder-health/settings", json={"offline_after_min": 10}).status_code == 200
    site.kill("nvr-2")
    site.minutes(8)
    assert site.told("nvr-2") == [] and site.statuses("nvr-2") == {"online": 4}
    site.minutes(4)
    assert [n["severity"] for n in site.told("nvr-2")] == ["critical"] and site.statuses("nvr-2") == {"unknown": 4}


def test_a_slow_poll_never_judges_by_one_lost_answer(site):
    """`interval_s` up to 15 minutes: the minutes pass after one failed check, the recorder does not count as silent before the third."""
    with site.w.db.connection() as conn:
        rh.save_thresholds(conn, {"interval_s": 900})
        for n in (1, 2, 3):
            rh.record(rh.state_of("nvr-2"), reachable=False, error="source_timeout", latency_ms=None, reading=None, now_ts=rh._now_ts())
            assert rh.outage(conn, "nvr-2")["settled"] is (n == 3)
            site.clock.advance(minutes=15)


def test_a_silent_recorder_ends_no_camera_alert(site):
    """A camera its recorder reported off: the silence of the recorder is no word that the camera is back."""
    site.minutes(1)
    site.fakes["nvr-2"].channels[3] = "offline"
    site.minutes(8)
    assert "nvr-2-3" in [n["subject_id"] for n in site.w.rows("camera.offline", "open")]
    site.kill("nvr-2")
    site.minutes(10)
    assert "nvr-2-3" in [n["subject_id"] for n in site.w.rows("camera.offline", "open")]
    assert sorted(n["subject_id"] for n in site.w.rows("camera.offline", "open")) == ["nvr-1-16", "nvr-2-3"], "and it makes no new ones"


def test_a_camera_with_its_own_stream_address_keeps_its_status(site):
    with site.w.db.connection() as conn:
        conn.execute("INSERT INTO camera_stream_sources(camera_id, main_url_enc, created_at, updated_at) VALUES ('nvr-2-1', 'x', '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z')")
    site.kill("nvr-2")
    site.minutes(7)
    assert site.statuses("nvr-2") == {"online": 1, "unknown": 3}


def test_a_camera_the_discovery_saw_during_the_silence_keeps_its_word_until_that_is_old(site):
    """A recorder that answers the channel list and not the health query: the discovery goes on writing `online`, and the two must not
    overwrite each other every minute. Once the discovery stopped seeing the camera too, its word expires."""
    site.kill("nvr-2")
    site.minutes(4)
    with site.w.db.connection() as conn:
        conn.execute("UPDATE cameras SET last_seen_at = ? WHERE id = 'nvr-2-1'", (site.clock.now.isoformat().replace("+00:00", "Z"),))
    site.minutes(4)
    assert site.statuses("nvr-2") == {"online": 1, "unknown": 3}
    site.minutes(autosync.INTERVAL_S // 60 + 2)
    assert site.statuses("nvr-2") == {"unknown": 4}


# ------------------------------------------------------------------------------------------------ one announcement, by name


def test_a_silent_api_is_one_notice_in_the_bell_by_name(site):
    """The general "the recorder does not answer queries" (no name) says nothing that the recorder's own notice does not."""
    site.kill("nvr-1", video=False)
    site.minutes(20)
    assert [(n["severity"], n["subject_id"]) for n in site.w.rows("recorder.unreachable", "open")] == [("info", "nvr-1")]
    assert [n["subject_id"] for n in site.w.rows("system.health") if n["subject_id"] in ("nvr_api", "nvr_push")] == []


def test_with_the_per_recorder_source_off_the_first_recorder_is_still_announced_by_name(site):
    with site.w.db.connection() as conn:
        conn.execute("UPDATE notify_policies SET enabled = 0 WHERE source = 'recorder.unreachable'")
        if conn.execute("SELECT changes()").fetchone()[0] == 0:
            from smplwise.services import notify_policy

            d = notify_policy.get_policy(conn, "recorder.unreachable")
            conn.execute("INSERT INTO notify_policies(source, enabled, severity, category, after_s, dedupe_window_s, resolve_notice, recipients_json, channels_json, revision, updated_at) "
                         "VALUES ('recorder.unreachable', 0, ?, ?, ?, ?, 1, ?, ?, 1, '2026-10-01T00:00:00Z')",
                         (d["severity"], d["category"], d["after_s"], d["dedupe_window_s"], json.dumps(d["recipients"]), json.dumps(d["channels"])))
    site.kill("nvr-1")
    site.minutes(10)
    told = site.told("nvr-1")
    assert [n["source"] for n in told] == ["nvr.offline"] and told[0]["body"].startswith("מקליט ראשי:"), told


# ------------------------------------------------------------------------------------------------ a restart during an outage


def open_as_2632(site: Site, severity: str) -> None:
    """The site of 14.12 in the evening: 2.63.2 had opened a notice by name in the morning and, hours later, the nameless critical one."""
    with site.w.db.connection() as conn:
        from smplwise.services import notify

        notify.emit_full(conn, notify.Signal("recorder.unreachable", "system", "nvr-1", severity=severity, dedupe_key="recorder.unreachable:nvr-1:api", link=rh.LINK,
                                             params={"name": NAMES["nvr-1"], "detail": sysnote("recorder.err.source_unavailable")}, origin={"recorder_id": "nvr-1"}))
    site.clock.advance(minutes=160)
    with site.w.db.connection() as conn:
        notify.emit_full(conn, notify.Signal("nvr.offline", "system", "nvr", params={"name": sysnote("health.the_recorder")}))
    site.clock.advance(minutes=180)


@pytest.mark.parametrize("severity, stays", [("info", "nvr.offline"), ("critical", "recorder.unreachable")])
def test_an_update_during_the_outage_of_the_site(site, severity, stays):
    """A 2.63.2 database with both rows open for the one recorder, the update, and the recorder is still down: nobody is told that it is
    back, nobody is told a second time, and one open alert is left. Then it answers: one recovery."""
    began = site.clock.now
    site.kill("nvr-1")
    open_as_2632(site, severity)
    told = site.dispatched()
    site.restart()
    site.w.tick()  # the monitor's first pass comes before the poller's first check
    assert site.open_alerts() and site.summary()["nvr"]["status"] == "error", "nothing was checked yet: what the alert says stands"
    for _ in range(12):
        site.minutes(1)
        assert site.summary()["nvr"]["status"] == "error", "red before the update, red after it"
        assert site.card("nvr-1")["api"]["since"] == began.isoformat().replace("+00:00", "Z"), "since the outage, not since the update"
    assert site.dispatched() == told and site.open_alerts() == [stays]
    row = site.w.one(stays, "open")
    assert row["severity"] == "critical" and "מקליט ראשי" in row["body"] and row["first_at"] == began.isoformat().replace("+00:00", "Z")
    assert site.statuses("nvr-1") == {"unknown": 15, "offline": 1}
    site.revive("nvr-1")
    site.minutes(5)
    assert site.open_alerts() == [] and site.dispatched() == [*told, (stays, "resolved")] and site.about("nvr-1") == []


def test_the_alert_somebody_acknowledged_stays(site):
    site.kill("nvr-1")
    open_as_2632(site, "critical")
    old = site.w.one("nvr.offline", "open")
    assert site.w.c.post(f"{API}/notifications/{old['id']}/ack").status_code == 200
    site.restart()
    site.minutes(3)
    assert [(n["source"], n["state"]) for n in site.told("nvr-1") if n["state"] != "resolved"] == [("nvr.offline", "acknowledged")], "nobody is asked to acknowledge it again"


@pytest.mark.parametrize("rid", ["nvr-1", "nvr-3"])
def test_a_restart_neither_ends_an_outage_nor_begins_a_new_one(site, rid):
    site.minutes(1)
    site.kill(rid)
    site.minutes(9)
    since, told, item = site.card(rid)["api"]["since"], site.dispatched(), {"nvr-1": "nvr", "nvr-3": "nvr_down_nvr-3"}[rid]
    assert told == [("recorder.unreachable", "new")] and site.summary()[item]["status"] == "error"
    site.restart()
    site.w.tick()
    for _ in range(8):
        assert site.summary()[item]["status"] == "error"
        site.minutes(1)
        assert site.card(rid)["api"]["since"] == since and site.card(rid)["status"] == "error"
    assert site.dispatched() == told and site.statuses(rid).get("online") is None
    # and one that comes back during a restart: one recovery, after it stayed up
    site.restart()
    site.w.tick()
    site.revive(rid)
    site.minutes(5)
    assert site.dispatched() == [*told, ("recorder.unreachable", "resolved")] and site.open_alerts() == []


def test_a_restart_keeps_the_quiet_notice_quiet(site):
    """The API is silent and the video plays: no evidence in the first minute after the restart is not the end of the video."""
    site.kill("nvr-1", video=False)
    site.minutes(8)
    assert site.dispatched() == [("recorder.unreachable", "new")] and site.w.one("recorder.unreachable")["severity"] == "info"
    body = site.w.one("recorder.unreachable")["body"]
    site.restart()
    for _ in range(6):
        site.w.tick()
        site.minutes(1)
        assert "nvr" not in site.summary() and site.statuses("nvr-1") == {"online": 15, "offline": 1}
    assert site.dispatched() == [("recorder.unreachable", "new")] and site.w.one("recorder.unreachable")["body"] == body


def alert_stream_down(site: Site, monkeypatch) -> None:
    """The first recorder answers its queries, only its alert stream is down (a recorder with an alert stream, not one that pushes): a
    critical `nvr.offline`, through the product."""
    monkeypatch.setattr(vendor_io, "handles", lambda _settings: False)
    site.minutes(2)
    site.ingest.connected, site.ingest.last_error, site.ingest.disconnected_since = False, "source_unavailable", time.time() - 600
    site.minutes(4)
    assert site.dispatched() == [("nvr.offline", "new")] and site.card("nvr-1")["api"]["state"] == "ok"


def test_a_short_silence_while_only_the_alert_stream_is_down_has_its_grace_period(site, monkeypatch):
    """That alert is open for hours, and the recorder falls silent for 2-4 minutes now and then, as at the site: no outage each time."""
    alert_stream_down(site, monkeypatch)
    for quiet in (2, 4, 3):
        site.fakes["nvr-1"].down, site.video_up["nvr-1"] = True, False
        for _ in range(quiet):
            site.minutes(1)
            with site.w.db.connection(mode="read") as conn:
                assert rh.outage(conn, "nvr-1")["settled"] is False
            assert site.statuses("nvr-1") == {"online": 15, "offline": 1} and site.card("nvr-1")["api"]["state"] == "warn"
        site.fakes["nvr-1"].down, site.video_up["nvr-1"] = False, True
        site.minutes(3)
    assert site.dispatched() == [("nvr.offline", "new")] and site.open_alerts() == ["nvr.offline"]


def test_the_alert_channel_dies_first_and_the_recorder_after_it(site, monkeypatch):
    """Without any restart: the alert about the recorder is open, and its first failed check is no "it is back"."""
    alert_stream_down(site, monkeypatch)
    site.kill("nvr-1")
    site.minutes(10)
    assert site.summary()["nvr"]["status"] == "error" and site.statuses("nvr-1") == {"unknown": 15, "offline": 1}
    assert site.dispatched() == [("nvr.offline", "new")]
    site.revive("nvr-1")
    site.minutes(3)
    assert site.dispatched() == [("nvr.offline", "new"), ("nvr.offline", "resolved")]


def test_a_restart_ends_no_other_alert_of_a_recorder_either(site):
    """Finding 4: a recorder the poller did not reach yet is not judged - a camera that is off, a disk that is full."""
    site.minutes(1)
    site.fakes["nvr-2"].channels[3] = "offline"
    site.minutes(8)
    with site.w.db.connection() as conn:
        from smplwise.services import notify

        conn.execute("UPDATE cameras SET status = 'unknown' WHERE id = 'nvr-2-3'")
        notify.emit_full(conn, notify.Signal("recorder.disk", "system", "nvr-2", dedupe_key="recorder.disk:nvr-2:9", params={"name": NAMES["nvr-2"], "detail": "x"}))
    site.restart()
    for _ in range(3):
        site.w.tick()
        site.clock.advance(seconds=30)
    assert "nvr-2-3" in [n["subject_id"] for n in site.w.rows("camera.offline", "open")] and len(site.w.rows("recorder.disk", "open")) == 1
    site.minutes(4)
    assert "nvr-2-3" in [n["subject_id"] for n in site.w.rows("camera.offline", "open")] and site.w.rows("recorder.disk", "open") == [], "read, and the disk is fine"


def test_the_alert_of_a_recorder_that_was_switched_off_closes_without_a_recovery(site):
    site.minutes(1)
    site.kill("nvr-3")
    site.minutes(8)
    with site.w.db.connection() as conn:
        from smplwise.services import notify

        notify.emit_full(conn, notify.Signal("nvr.offline", "system", "nvr", params={"name": NAMES["nvr-1"]}))
        conn.execute("UPDATE recorders SET enabled = 0 WHERE id IN ('nvr-1', 'nvr-3')")
    site.minutes(2)
    assert site.open_alerts() == [] and site.dispatched() == [("recorder.unreachable", "new"), ("nvr.offline", "new")], "nobody saw them answer"


@pytest.mark.parametrize("how", ["disabled", "removed"])
@pytest.mark.parametrize("rid", ["nvr-1", "nvr-3"])
def test_switching_off_a_dead_recorder_ends_its_alert_and_opens_no_new_one(site, rid, how):
    """The natural thing to do with a dead recorder. The monitor runs every 30 s, and the poller's next full pass may be 15 minutes away."""
    site.minutes(1)
    site.kill(rid)
    site.minutes(8)
    told = site.dispatched()
    assert told == [("recorder.unreachable", "new")] and site.about(rid)
    if how == "disabled":
        assert site.w.c.patch(f"{API}/recorders/{rid}", json={"enabled": False}).status_code == 200
    else:
        with site.w.db.connection() as conn:
            conn.execute("UPDATE recorders SET removed_at = ? WHERE id = ?", (site.clock.now.isoformat().replace("+00:00", "Z"), rid))
        recorder_scope.set_disabled(rid, True)  # as services/connection_store does
    for _ in range(10):
        site.clock.advance(seconds=30)
        site.w.tick()
    assert site.dispatched() == told and site.open_alerts() == [], "five minutes of the monitor, no poll yet"
    assert site.about(rid) == [], "switched off is no fault"
    site.minutes(5)
    assert site.open_alerts() == [] and site.dispatched() == told and site.about(rid) == []
    if how == "disabled":  # on again, and still dead: a new outage, after its own grace period
        assert site.w.c.patch(f"{API}/recorders/{rid}", json={"enabled": True}).status_code == 200
        site.minutes(3)
        assert site.dispatched() == told
        site.minutes(5)
        assert site.dispatched() == [*told, ("recorder.unreachable", "new")]


@pytest.mark.parametrize("why", ["no adapter", "no password"])
@pytest.mark.parametrize("rid", ["nvr-1", "nvr-3"])
def test_a_recorder_whose_connection_cannot_be_built_is_not_known(site, monkeypatch, rid, why):
    """The update came up without its password: nobody can read the recorder, so nobody will ever see it answer. Its alert does not stay
    open for ever, it is not "back" either, and the screen says that nothing is known."""
    site.minutes(1)
    site.kill(rid)
    site.minutes(8)
    told = site.dispatched()
    assert told == [("recorder.unreachable", "new")]
    site.restart()
    if why == "no adapter":
        build = registry.adapter_for

        def adapter_for(conn, settings, recorder_id):
            if recorder_id == rid:
                raise ApiError(409, "vendor_not_supported", "x")
            return build(conn, settings, recorder_id)

        monkeypatch.setattr(registry, "adapter_for", adapter_for)
    else:
        kids = {k: dataclasses.replace(v, nvr_password=None) if k == rid else v for k, v in site.settings.recorder_settings.items()}
        site.settings = dataclasses.replace(site.settings, recorder_settings=kids, **({"nvr_password": None} if rid == "nvr-1" else {}))
        site.w.settings = site.w.app.state.settings = site.settings
    site.w.tick()
    for _ in range(4):
        site.minutes(1)
        assert site.open_alerts() == [] and site.dispatched() == told
        card = site.card(rid)
        assert card["status"] == "unknown" and card["api"]["state"] == "unknown"
        assert [i for i in site.about(rid) if i["status"] == "error"] == []


# ------------------------------------------------------------------------------------------------ the cameras come back with the video


@pytest.mark.parametrize("restart", [False, True])
def test_the_cameras_come_back_when_the_video_is_proven_while_the_api_is_silent(site, restart):
    """The wall does not open a camera that is `unknown`, so nobody could have proven it by watching."""
    site.minutes(1)
    site.kill("nvr-1")
    site.minutes(8)
    assert site.statuses("nvr-1") == {"unknown": 15, "offline": 1}
    if restart:
        site.restart()
    site.video_up["nvr-1"] = True
    site.minutes(7)
    assert site.summary()["nvr_api"]["level"] == "warning" and site.statuses("nvr-1") == {"online": 15, "offline": 1}
    site.fakes["nvr-1"].channels[2] = "offline"
    site.revive("nvr-1")
    site.minutes(1)
    assert site.statuses("nvr-1")["online"] >= 14


def test_only_the_cameras_we_changed_come_back(site):
    """A camera that was `unknown` before the outage stays so until a discovery says more."""
    with site.w.db.connection() as conn:
        conn.execute("UPDATE cameras SET status = 'unknown' WHERE id = 'nvr-2-4'")
    site.kill("nvr-2")
    site.minutes(8)
    site.video_up["nvr-2"] = True
    site.minutes(7)
    assert site.statuses("nvr-2") == {"online": 3, "unknown": 1}


# ------------------------------------------------------------------------------------------------ the small ones


def test_a_second_outage_gets_its_first_picture_check_at_once(site):
    site.minutes(1)
    site.kill("nvr-2")
    site.minutes(3)
    site.revive("nvr-2")
    site.minutes(1)
    site.frames.clear()
    site.kill("nvr-2")
    site.minutes(2)
    assert [f for f in site.frames if "nvr-2" in f], "not five minutes after the check of the outage before it"


def test_a_long_poll_interval_does_not_stretch_the_minutes(site, monkeypatch):
    """`interval_s` 900: a recorder that failed once is read again within a minute, alone, until it is judged."""
    with site.w.db.connection() as conn:
        rh.save_thresholds(conn, {"interval_s": 900})
    at = [1000.0]
    monkeypatch.setattr(rh, "time", SimpleNamespace(monotonic=lambda: at[0]))
    polled: list[str] = []
    probe = rh.probe
    monkeypatch.setattr(rh, "probe", lambda rid, *a, **kw: (polled.append(rid), probe(rid, *a, **kw))[1])

    def turn() -> float:
        """One turn of the poller's loop (services/poller.PeriodicWorker), and the wait after it."""
        interval = rh.POLLER._interval(site.w.db, site.settings)
        rh.POLLER._tick(site.w.db, site.settings)
        after = getattr(rh.POLLER, "_wait_after", None)
        wait = after(interval) if after is not None else interval
        at[0] += wait
        site.clock.advance(seconds=wait)
        return wait

    assert [turn(), turn()] == [900, 900] and sorted(polled) == sorted([*NAMES, *NAMES]), "all is well: every recorder, every interval"
    site.kill("nvr-2")
    polled.clear()
    first = site.clock.now
    for _ in range(20):
        turn()
        with site.w.db.connection(mode="read") as conn:
            out = rh.outage(conn, "nvr-2")
        if out is not None and out["settled"]:
            break
    took = (site.clock.now - first).total_seconds()
    assert 300 <= took <= 420, f"the configured five minutes took {took / 60:.0f}"
    assert polled.count("nvr-2") >= 3 and polled.count("nvr-1") == 1, "the others keep their interval"
    waits = [turn() for _ in range(3)]
    assert max(waits) > 400, "judged: back to the interval"


def test_the_poller_thread_asks_how_long_to_wait_after_each_pass():
    ticks: list[float] = []
    worker = PeriodicWorker(name="t-2641", env_flag="SW_TEST_2641", first_delay=0.0, tick=lambda _db, _s: ticks.append(time.monotonic()), interval=lambda _db, _s: 60.0,
                            wait_after=lambda interval: interval / 6000, default_interval=60.0, log=rh.log, what="test")
    worker.start(None, None)
    deadline = time.monotonic() + 10
    while len(ticks) < 3 and time.monotonic() < deadline:
        time.sleep(0.01)
    worker.shutdown()
    assert len(ticks) >= 3


def test_the_manual_check_does_not_wait_for_pictures(site):
    site.minutes(1)
    site.kill("nvr-2")
    site.minutes(1)
    site.frames.clear()
    for _ in range(3):
        rh._CHECKED["at"] = 0.0
        assert rh.check_now(site.w.db, site.settings)
    assert site.frames == [] and site.card("nvr-2")["api"]["state"] == "warn"


def test_the_wall_clock_goes_back_during_an_outage(site):
    """An hour back (a time server corrected it): the readings "from the future" are no evidence, and the outage keeps its length."""
    site.minutes(1)
    site.kill("nvr-2")
    site.minutes(9)
    with site.w.db.connection(mode="read") as conn:
        long = site.clock.now.timestamp() - rh.outage(conn, "nvr-2")["since"]
    site.clock.advance(hours=-1)
    with site.w.db.connection(mode="read") as conn:
        assert rh.outage(conn, "nvr-2") is None and site.card("nvr-2")["api"]["state"] == "unknown"
    site.minutes(1)
    with site.w.db.connection(mode="read") as conn:
        out = rh.outage(conn, "nvr-2")
    assert out["settled"] and 0 <= site.clock.now.timestamp() - out["since"] - long <= 120, out
    video_evidence.record("smplwise_nvr-3_ch1_sub", ok=True, now=site.clock.now.timestamp() + 3600)
    assert video_evidence.view("nvr-3")["state"] == "unknown", "a proof from the future"


def test_a_pass_that_took_long_keeps_its_own_readings(site, monkeypatch):
    """Several recorders that do not answer make one pass longer than three short intervals; its first reading is not stale for that."""
    with site.w.db.connection() as conn:
        rh.save_thresholds(conn, {"interval_s": 30})
    at = [1000.0]
    monkeypatch.setattr(rh, "time", SimpleNamespace(monotonic=lambda: at[0]))
    probe = rh.probe

    def slow(rid, *a, **kw):
        at[0] += 60
        site.clock.advance(seconds=60)
        return probe(rid, *a, **kw)

    monkeypatch.setattr(rh, "probe", slow)
    for rid in NAMES:
        site.kill(rid)
    rh.POLLER._tick(site.w.db, site.settings)
    site.clock.advance(seconds=30)
    with site.w.db.connection(mode="read") as conn:
        assert [rid for rid in NAMES if rh.outage(conn, rid) is None] == [], "every recorder of this pass is known to be silent"


# ------------------------------------------------------------------------------------------------ the module page


def video_module(site: Site) -> dict:
    health_report.invalidate()
    doc = site.w.c.get(f"{API}/health/modules").json()
    return next(m for m in doc["modules"] if m["id"] == "video")


def test_the_video_module_is_not_orange_when_all_is_well(site, monkeypatch):
    """The page never probes, and "not checked in this request" counted as a warning: the module was orange for good."""
    from smplwise.services import media_reach

    asked: list[str] = []
    monkeypatch.setattr(health_report, "_probe_nvr", lambda _s: asked.append("nvr") or {})
    monkeypatch.setattr(health_report, "_probe_go2rtc", lambda _s: asked.append("go2rtc") or {})
    first = {c["id"]: c for c in video_module(site)["checks"]}
    assert first["nvr"]["status"] == "unknown" and first["nvr"]["level"] == "ok", "nothing is known yet: not known, no warning"
    media_reach.REACH.record_ok()
    site.minutes(1)
    mod = video_module(site)
    status = {c["id"]: c["status"] for c in mod["checks"]}
    assert status["nvr"] == "ok" and status["go2rtc"] == "ok", mod["checks"]
    assert mod["status"] == max((c["status"] for c in mod["checks"] if c["status"] in ("ok", "warn", "error")), key=["ok", "warn", "error"].index)
    assert asked == [], "the page still makes no device call"
    media_reach.REACH.record_failure("ConnectError")
    assert {c["id"]: c["status"] for c in video_module(site)["checks"]}["go2rtc"] == "error", "a real fault is still red"


def test_the_video_module_shows_a_dead_recorder(site):
    site.kill("nvr-3")
    site.minutes(7)
    mod = video_module(site)
    assert mod["status"] == "error" and [c["id"] for c in mod["checks"] if c["status"] == "error"] == ["recorder_api_nvr-3"]


def test_an_old_connected_is_not_shown_as_a_state(site, monkeypatch):
    """The page shows the last known state; "connected" from hours ago, with nothing behind it since, is `unchecked`."""
    ok = {"status": "ok", "detail": "x", "configured": True}
    monkeypatch.setattr(health_report, "_probe_nvr", lambda _s: ok)
    monkeypatch.setattr(health_report, "_probe_go2rtc", lambda _s: ok)

    def states() -> dict[str, str]:
        doc = site.w.c.get(f"{API}/health/modules").json()
        return {c["id"]: c["status"] for m in doc["modules"] if m["id"] == "video" for c in m["checks"] if c["id"] in ("nvr", "go2rtc")}

    health_report.invalidate()
    for age, word in ((60, "ok"), (6 * 3600, "unknown")):
        for key in ("nvr", "go2rtc"):
            health_report._probe_cache.put(key, ok, at=time.time() - age)
        assert states() == {"nvr": word, "go2rtc": word}, age
    media_reach.REACH.record_ok(now=time.time() - 6 * 3600)
    assert states()["go2rtc"] == "unknown"
    media_reach.REACH.record_ok()
    assert states()["go2rtc"] == "ok"


@pytest.mark.parametrize("rid", ["nvr-1", "nvr-3"])
def test_readiness_goes_down_for_a_dead_recorder_and_never_because_nobody_asked(site, monkeypatch, rid):
    """RELEASE-2641-ALL: two rows meet here. HANDOVER-FIX-2641 leaves a connection nobody asked out of the readiness score, and this row
    answers "not known" for a state that is too old: neither may lower the score, and a recorder known to be down must - any of them."""
    from smplwise.services import readiness

    monkeypatch.setattr(health_report, "_ha_sync_check", lambda _s: health_report._check("ha_sync", "ha", "ok", ""))
    monkeypatch.setattr(health_report, "_bridge_check", lambda _c: health_report._check("bridge", "bridge", "ok", ""))
    monkeypatch.setattr(readiness, "_doors_waiting", lambda _c: None)
    for name in ("_probe_nvr", "_probe_go2rtc"):
        monkeypatch.setattr(health_report, name, lambda _s: pytest.fail("the readiness report never asks a device"))

    def connections() -> dict:
        health_report.invalidate()
        with site.w.db.connection() as conn:
            return next(x for x in readiness.evaluate(conn, site.settings)["checks"] if x["id"] == "integrations")

    def full(got: dict) -> bool:
        return got["status"] == "ok" and got["fraction"] == 1.0 and got["gain"] == 0

    assert full(connections()), "nobody asked yet"
    media_reach.REACH.record_ok()
    site.minutes(1)
    got = connections()
    assert full(got) and got["summary"].render("en") == "4 of 4 connections are OK.", got["summary"]
    site.kill(rid)
    site.minutes(7)
    got = connections()
    assert got["status"] == "attention" and got["fraction"] < 1.0 and got["gain"] > 0, got
    assert any(NAMES[rid] in localize(f["label"], "he") and f["ok"] is False for f in got["facts"]), "the recorder is named"
    site.revive(rid)
    site.minutes(3)
    assert full(connections()), "it is back"
    site.restart()
    site.clock.advance(hours=7)
    got = connections()
    assert full(got) and [f["ok"] for f in got["facts"]].count(None) == 2, "the last word is old: not checked, and no lower score"
