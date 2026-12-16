"""CLEAN-TEXT-2660: two small text-safety fixes.

1. The browser family of a User-Agent. A key or a stored value of a request from outside (the service-request links' "how many
   devices opened it" key) takes ONE fixed word for every agent outside the known browser and system words, so varying the header
   from one address does not count as more devices and no outside text goes into the key. The signed-in sessions list still shows the
   first word of an unknown agent, but only cleaned (printable, no control or direction marks) and short. Known families are unchanged.
2. The redacted log export removes a whole secret, also one that contains the character the old rule stopped at (an `@` inside the
   user part of a URL, an escaped quote inside a quoted value). Host names stay as they were; addresses are still replaced.
3. The same URL user-part rule everywhere else a URL's credentials are taken out of a text: the shared redaction helper (the media
   listing and the stream log lines), the Frigate adapter's scrub and the stored-export scrub. One pattern, in services/redact.py.
Fakes only: no device, no Home Assistant."""
from __future__ import annotations

import sqlite3
import unicodedata

import pytest
from fastapi.testclient import TestClient

from smplwise.services import exports, go2rtc, redact
from smplwise.services import ha_user_auth as hua
from smplwise.services import log_export as lx
from smplwise.services.recorders import frigate_http as fh
from smplwise.services.tickets import links

KEY = bytes(range(32))
NET = "198.51.100.0/24"
MAX_SHOWN = 24  # the sessions list shows at most this many characters of an unknown agent

KNOWN = {
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36": "Chrome · Android",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1":
        "Safari · iOS",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/129.0": "Edge · Windows",
    "Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0": "Firefox · Linux",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15": "Safari · macOS",
    "Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0 Mobile Safari/537.36":
        "Samsung Internet · Android",
    "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 OPR/106.0": "Opera · Windows",
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0 Mobile Safari/537.36 SmplWiseArx/2.1 (Android app)":
        "Chrome · Android",
}

# agents outside the known words: tools, made-up names, long text, control characters, direction marks, line breaks
UNKNOWN = ["curl/8.4.0", "python-requests/2.31", "SmplWiseArx/1.0", "X" * 300, "Tool-" + "y" * 60 + "/1", "evil‮gnp.exe/1",
           "a\x00b\x1bc\x7fd/1", "line\r\nbreak/2", "⁦iso⁩late/1", "‏mark‎/1", "tab\there/1", "﻿bom/1"]
DIRECTION_MARKS = {"؜", "‎", "‏", *map(chr, range(0x202A, 0x202F)), *map(chr, range(0x2066, 0x206A))}


# ---------------------------------------------------------------- 1. the browser family

@pytest.mark.parametrize(("ua", "family"), KNOWN.items())
def test_known_families_are_unchanged(ua, family):
    assert hua.agent_family(ua) == family
    assert links.ua_family(ua) == family


@pytest.mark.parametrize("ua", [*UNKNOWN, ""])
def test_an_unknown_agent_is_one_fixed_word_for_a_link_key(ua):
    assert links.ua_family(ua) == "other"


def test_one_address_with_many_made_up_agents_is_one_device():
    keys = {links.client_key(KEY, NET, links.ua_family(f"Tool{i}/1.0 {'z' * i}")) for i in range(50)}
    assert len(keys) == 1
    # a known family is still told apart from the fixed word and from another known family
    android = links.client_key(KEY, NET, links.ua_family(next(iter(KNOWN))))
    assert android not in keys and android != links.client_key(KEY, NET, links.ua_family("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/129.0"))


@pytest.mark.parametrize("ua", UNKNOWN)
def test_the_sessions_list_text_is_printable_and_short(ua):
    family = hua.agent_family(ua)
    assert len(family) <= MAX_SHOWN
    assert family.isprintable() and not DIRECTION_MARKS & set(family)
    assert not any(unicodedata.category(ch) in ("Cc", "Cf", "Zl", "Zp") for ch in family)
    assert family == family.strip() and "  " not in family


@pytest.mark.parametrize(("ua", "shown"), [
    ("curl/8.4.0", "curl"),
    ("SmplWiseArx/1.0", "SmplWiseArx"),
    ("X" * 300, "X" * 24),
    ("evil‮gnp.exe/1", "evilgnp.exe"),
    ("a\x00b\x1bc\x7fd/1", "abcd"),
    ("line\r\nbreak/2", "line break"),
    ("⁦iso⁩late/1", "isolate"),
    ("tab\there/1", "tab here"),
    ("‮/1", ""),
    ("", ""),
])
def test_the_sessions_list_keeps_the_first_word_cleaned(ua, shown):
    assert hua.agent_family(ua) == shown


def test_the_known_words_live_in_one_place():
    words = {w for w, _marks in hua.AGENT_BROWSERS} | {w for w, _marks in hua.AGENT_SYSTEMS}
    assert {"Edge", "Samsung Internet", "Opera", "Firefox", "Chrome", "Safari", "iOS", "Android", "Windows", "macOS", "Linux"} == words
    assert hua.AGENT_OTHER == "other" and hua.AGENT_OTHER not in words and hua.AGENT_TEXT_MAX == MAX_SHOWN


@pytest.fixture()
def arx(settings, tmp_path, monkeypatch):
    from test_remote_access import Arx

    a = Arx(settings, tmp_path, monkeypatch)
    a.flag("u-viewer")
    a.bind("u-viewer", "viewer")
    yield a
    hua.reset_for_tests()


def test_the_sessions_list_shows_an_unknown_agent_cleaned_and_short(arx):
    tokens = arx.core.issue("u-viewer")
    ua = {"User-Agent": "Remote\tControl" + "Q" * 80 + "/9.9 (made up)"}
    api = TestClient(arx.app)
    assert api.get("/arx/api/v1/me", headers={"Authorization": f"Bearer {tokens['access_token']}", **ua}).status_code == 200
    rows = api.get("/arx/api/v1/auth/sessions", headers={"Authorization": f"Bearer {tokens['access_token']}", **ua}).json()["sessions"]
    assert len(rows) == 1
    agent = rows[0]["agent"]
    assert agent == ("Remote Control" + "Q" * 80)[:MAX_SHOWN] and agent.isprintable()


# ---------------------------------------------------------------- 2. the log export removes the whole secret

@pytest.mark.parametrize(("raw", "expected", "tail"), [
    # an `@` inside the password: everything up to the LAST `@` before the host is the user part
    ("rtsp://admin:pa@ss-tail@192.0.2.64:554/Streaming/Channels/101", "rtsp://<credentials>@<ip>/Streaming/Channels/101", "ss-tail"),
    ("open http://op:p@ss:w@rd-tail@192.0.2.65/ISAPI failed", "open http://<credentials>@<ip>/ISAPI failed", "ss:w"),
    # an `@` inside the user name (an e-mail address as the user)
    ("src rtsp://viewer@example.com:Secr3t-tail@192.0.2.66/ch1 ok", "src rtsp://<credentials>@<ip>/ch1 ok", "Secr3t-tail"),
    # a user part with a colon and nothing before it
    ("rtsp://:only-pass-tail@192.0.2.7/x", "rtsp://<credentials>@<ip>/x", "only-pass-tail"),
    # an escaped quote inside a quoted value (JSON, Python repr)
    ('{"password": "pa\\"ss-tail", "user": "op"}', '{"password": <redacted>, "user": "op"}', "ss-tail"),
    ("{'token': 'ab\\'cd-tail', 'n': 1}", "{'token': <redacted>, 'n': 1}", "cd-tail"),
    ('cfg api_key="x\\\\\\"y-tail" next', "cfg api_key=<redacted> next", "y-tail"),
    # a quoted value cut short (no closing quote): the rest of the line
    ('error at "password": "secr-tail', 'error at "password": <redacted>', "secr-tail"),
])
def test_the_whole_secret_is_removed(raw, expected, tail):
    out = lx.redact(raw)
    assert out == expected
    assert tail not in out


@pytest.mark.parametrize(("raw", "expected"), [
    # host names stay, addresses go, exactly as before
    ("rtsp://u:p@cam.example.com:554/x", "rtsp://<credentials>@cam.example.com:554/x"),
    ("rtsp://admin:Pa55word@192.0.2.64:554/Streaming/Channels/101", "rtsp://<credentials>@<ip>/Streaming/Channels/101"),
    ("http://user@nvr.example.net/ISAPI", "http://<credentials>@nvr.example.net/ISAPI"),
    # an `@` after the host (in the path) is not a user part
    ("GET https://cam.example.com/a@b/c done", "GET https://cam.example.com/a@b/c done"),
    ("two rtsp://a:b@h1.example.net/x and rtsp://c:d@h2.example.net/y", "two rtsp://<credentials>@h1.example.net/x and rtsp://<credentials>@h2.example.net/y"),
    ("list=rtsp://a:b@h1.example.net,rtsp://c:d@h2.example.net/y", "list=rtsp://<credentials>@h1.example.net,rtsp://<credentials>@h2.example.net/y"),
    ('{"password": "hunter2", "user": "op"}', '{"password": <redacted>, "user": "op"}'),
    ('a "token": "", b', 'a "token": <redacted>, b'),
    ("http://homeassistant:8123/api/states", "http://homeassistant:8123/api/states"),
])
def test_hosts_and_ordinary_urls_are_kept_as_before(raw, expected):
    assert lx.redact(raw) == expected


def test_one_url_counts_once():
    counts: dict[str, int] = {}
    lx.redact("rtsp://admin:pa@ss@198.51.100.1/x", counts)
    assert counts == {"url_credentials": 1, "ipv4": 1}


# ---------------------------------------------------------------- 3. the same URL user-part rule in the other scrubbers

@pytest.mark.parametrize(("raw", "expected"), [
    ("rtsp://admin:pa@ss-tail@192.0.2.64:554/Streaming/Channels/101", "rtsp://***@192.0.2.64:554/Streaming/Channels/101"),
    ("rtsp://viewer@example.com:Secr3t-tail@nvr.local/x", "rtsp://***@nvr.local/x"),
    ("rtsp://:only-pass-tail@nvr.local/x", "rtsp://***@nvr.local/x"),
    ("ffmpeg: rtsp://a:b@c-tail@h/1 and http://c:d@i/2", "ffmpeg: rtsp://***@h/1 and http://***@i/2"),
    # a bare user (no password) is left as it is, as before - also one holding an "@", also before a port
    ("rtsp://user@nvr.local/x", "rtsp://user@nvr.local/x"),
    ("rtsp://user@nvr.local:554/x", "rtsp://user@nvr.local:554/x"),
    ("rtsp://ops@site@nvr.local:554/x", "rtsp://ops@site@nvr.local:554/x"),
    ("rtsp://nvr.local/a@b", "rtsp://nvr.local/a@b"),
])
def test_the_shared_helper_hides_the_whole_user_part(raw, expected):
    assert redact.url_userinfo(raw) == expected
    assert go2rtc.redact_url(raw) == expected


def test_the_media_listing_hides_the_whole_user_part():
    src = "rtsp://admin:pa@ss-tail@nvr.local:554/Streaming/Channels/101"
    assert go2rtc.redact_source("smplwise_nvr-1_ch1_sub", src) == "rtsp://***@nvr.local:554/Streaming/Channels/101"


@pytest.mark.parametrize(("raw", "expected"), [
    ("rtsp://admin:pa@ss-tail@192.0.2.64:554/x", "rtsp://***@192.0.2.64:554/x"),
    ("open RTSP://viewer@example.com:Secr3t-tail@cam.local/ch1 failed", "open RTSP://***@cam.local/ch1 failed"),
    ("rtsp://:only-pass-tail@cam.local/x", "rtsp://***@cam.local/x"),
    # as before: a bare user goes too, a quote ends the URL, the host and the path stay
    ("rtsp://user@cam.local/x", "rtsp://***@cam.local/x"),
    ('["rtsp://u:p@cam.local/x", "mail a@b.example"]', '["rtsp://***@cam.local/x", "mail a@b.example"]'),
    ("http://cam.local/a@b", "http://cam.local/a@b"),
])
def test_the_frigate_scrub_hides_the_whole_user_part(raw, expected):
    assert fh.scrub_text(raw) == expected
    assert fh.scrub({"cameras": {"door": {"path": raw}}}) == {"cameras": {"door": {"path": expected}}}


def _jobs(*payloads: str) -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("CREATE TABLE export_jobs (id TEXT PRIMARY KEY, payload_json TEXT)")
    conn.executemany("INSERT INTO export_jobs VALUES (?, ?)", [(f"j{i}", p) for i, p in enumerate(payloads)])
    return conn


def test_the_stored_export_scrub_removes_the_whole_user_part():
    conn = _jobs('{"url": "rtsp://admin:pa@ss-tail@192.0.2.64:554/ISAPI/x", "n": 1}',
                 '{"url": "rtsp://ops@example.com:Secr3t-tail@192.0.2.65/x"}',
                 '{"url": "rtsp://:only-pass-tail@192.0.2.66/x"}',
                 '{"url": "rtsp://192.0.2.67/x", "note": "a@b"}',
                 '{"url": "rtsp://user@192.0.2.68/x"}')
    assert exports.scrub_credentials(conn) == 3
    rows = [r["payload_json"] for r in conn.execute("SELECT payload_json FROM export_jobs ORDER BY id")]
    assert rows == ['{"url": "rtsp://192.0.2.64:554/ISAPI/x", "n": 1}', '{"url": "rtsp://192.0.2.65/x"}', '{"url": "rtsp://192.0.2.66/x"}',
                    '{"url": "rtsp://192.0.2.67/x", "note": "a@b"}', '{"url": "rtsp://user@192.0.2.68/x"}']
    assert exports.scrub_credentials(conn) == 0  # idempotent


def test_one_user_part_rule_for_every_scrubber():
    rule = dict((name, pat) for name, pat, _repl in lx.RULES)["url_credentials"]
    assert redact.url_userinfo_re("'\"<>") in rule.pattern
    assert redact.url_userinfo_re("\"'") in fh.URL_USERINFO.pattern
    assert redact.url_userinfo_re("\"'", pair=True) in exports._CRED_URL.pattern
    assert redact.url_userinfo_re(pair=True) in redact._USERINFO_PAIR_RE.pattern
