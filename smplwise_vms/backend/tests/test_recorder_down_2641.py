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
- the grace period: a short outage changes nothing, and it is a setting."""
from __future__ import annotations

import dataclasses
import json
import re
import sys
import time
from pathlib import Path

import httpx
import pytest
from notify_src_world import API, World, clock, fake_push  # noqa: F401 - fixtures

from smplwise.i18n import localize
from smplwise.services import autosync, events_ingest, health_report, video_evidence
from smplwise.services import recorder_health as rh
from smplwise.services.recorders import provision_isr as pisr
from smplwise.services.recorders import registry, vendor_io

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


def test_a_failing_session_brings_the_next_check_forward(site):
    """A recorder that loses its API first and its video later is not "plays" for another quarter of an hour."""
    site.kill("nvr-1", video=False)
    site.minutes(6)
    assert "nvr_api" in site.summary()
    site.video_up["nvr-1"] = False
    video_evidence.record("smplwise_nvr-1_ch7_sub", ok=False)  # a viewer opened a tile and go2rtc answered with an error
    site.minutes(1)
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

    def slow(_request):
        raise httpx.ReadTimeout("no picture")

    monkeypatch.setattr(Go2rtc, "_client_for", lambda _self, _t: httpx.Client(base_url="http://go2rtc.fixture.test:1984", transport=httpx.MockTransport(slow)))
    assert video_evidence.check(site.settings, "nvr-1", ["smplwise_nvr-1_ch1_sub", "smplwise_nvr-2_ch1_sub"]) == "failed"
    assert video_evidence.view("nvr-1")["state"] == "failed" and video_evidence.view("nvr-2")["state"] == "unknown"


def test_the_check_takes_other_cameras_every_time(site):
    site.video_up["nvr-1"] = False
    names = [f"smplwise_nvr-1_ch{n}_sub" for n in range(1, 8)]
    for _ in range(3):
        assert video_evidence.check(site.settings, "nvr-1", names) == "failed"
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
