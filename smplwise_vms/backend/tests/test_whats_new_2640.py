"""WHATS-NEW-2640: the "What's new" card of Settings › Updates is filled from the add-on's own bundled CHANGELOG (services/whats_new.py).
Synthetic fixtures (tests/fixtures/whats_new_2640/: the three forms the changelog took over the releases) plus the real bundled file;
malformed input never raises. No network, no infrastructure call: the fake Supervisor of test_self_update.py answers the version reads."""
from __future__ import annotations

import logging
import os
import re
from pathlib import Path

import pytest
from conftest import as_user
from test_self_update import NEWER, sup, world  # noqa: F401 - fixtures

from smplwise import __version__
from smplwise.services import release_notes, whats_new

FIX = Path(__file__).resolve().parent / "fixtures" / "whats_new_2640"
API = "/api/v1/system/update"
ROW_ID = re.compile(r"\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\b")


def _fixture(tmp_path: Path, name: str, running: str = "9.9.0", newer: str = "9.9.1") -> Path:
    text = (FIX / name).read_text(encoding="utf-8").replace("{RUNNING}", running).replace("{NEWER}", newer)
    p = tmp_path / f"CHANGELOG-{name}"
    p.write_text(text, encoding="utf-8")
    return p


@pytest.fixture()
def use(monkeypatch, tmp_path):
    """use(name, running=..., newer=...) points the module at a fixture written to tmp_path."""
    def _use(name: str, **kw: str) -> Path:
        p = _fixture(tmp_path, name, **kw)
        monkeypatch.setattr(whats_new, "PATH", p)
        return p
    return _use


def _texts(entry: dict) -> list[str]:
    out = [entry["summary"]["he"], entry["summary"]["en"]]
    for it in entry["items"]:
        out += [it["he"], it["en"]]
        if it["label"]:
            out += [it["label"]["he"], it["label"]["en"]]
    return [t for t in out if t]


# ---------------------------------------------------------------- the language split

@pytest.mark.parametrize(("text", "he", "en"), [
    ("וידאו חי: חיבור שנפל מתחבר שוב לבד. - Live video: a dropped connection reconnects by itself.",
     "וידאו חי: חיבור שנפל מתחבר שוב לבד.", "Live video: a dropped connection reconnects by itself."),
    # a " - " inside the Hebrew half, Latin words on the Hebrew side
    ("חיפוש מצלמות ב-NVR בשלושה שלבים - חיפוש ברשת של האתר בלבד. - Finding cameras on the NVR in three steps - a search of the site's network only.",
     "חיפוש מצלמות ב-NVR בשלושה שלבים - חיפוש ברשת של האתר בלבד.", "Finding cameras on the NVR in three steps - a search of the site's network only."),
    # English first, then Hebrew, joined by " / "
    ("Bridge 0.9.8: restart the platform once after the update. / גשר 0.9.8: יש להפעיל מחדש את התשתית פעם אחת.",
     "גשר 0.9.8: יש להפעיל מחדש את התשתית פעם אחת.", "Bridge 0.9.8: restart the platform once after the update."),
    # a quoted label of the other language on each side does not move the cut
    ('הגדרה "Wait for the answer" נקראת עכשיו נכון. - The setting "המתנה לתשובה" now reads correctly.',
     'הגדרה "Wait for the answer" נקראת עכשיו נכון.', 'The setting "המתנה לתשובה" now reads correctly.'),
])
def test_split_finds_the_language_boundary(text, he, en):
    assert whats_new.split(text) == (he, en, False)


@pytest.mark.parametrize(("text", "lang"), [
    ("רק בעברית: שורה שנכתבה בלי תרגום.", "he"),
    ("Provision-ISR: תיקון WebRTC ל-MSE", "he"),           # short Hebrew line full of product names
    ("הגדרה חדשה - MSE", "he"),                            # a Latin word after " - " is not an English half
    ("English only: a line written without a translation.", "en"),
    ('Settings › "מתגי מסכי כניסה" gains a row.', "en"),    # a quoted Hebrew label inside English
])
def test_split_keeps_a_single_language_line_whole(text, lang):
    he, en, labelled = whats_new.split(text)
    assert labelled is False
    assert (he, en) == ((text, "") if lang == "he" else ("", text))


def test_split_honours_an_explicit_language_label():
    assert whats_new.split("**עברית:** תקלות חיבור.") == ("תקלות חיבור.", "", True)
    assert whats_new.split("**English:** Connection faults.") == ("", "Connection faults.", True)
    assert whats_new.split("**English - what was added:** owner contacts.") == ("", "owner contacts.", True)


# ---------------------------------------------------------------- plain text: no codes, no markdown

@pytest.mark.parametrize(("raw", "plain"), [
    ("Settings (NMC-VIDEO-2632): a new key", "Settings: a new key"),
    ("A fix (CR-021 S4) for the check", "A fix for the check"),
    ("Two rows (BULK-REBOOT-2631, AKUVOX-CONTRACT-2631) in one", "Two rows in one"),
    ("The ABC-1234 row and SERVICEIA1-295", "The row and"),
    ("[platform-restart] Bridge: **bold** `code` [the guide](https://example.invalid/a) *soft*", "Bridge: bold code the guide soft"),
    ("Line <br> break and <b>tags</b>; <גרסה> stays", "Line break and tags; <גרסה> stays"),
    ("  - leading separators and   extra   spaces  ", "leading separators and extra spaces"),
])
def test_clean_makes_plain_text_without_internal_codes(raw, plain):
    assert whats_new.clean(raw) == plain


@pytest.mark.parametrize("kept", ["SHA-256", "UTF-8", "H-264", "MP4-H265-1080", "IP-67", "ISO-8601", "CVE-2026-1234", "RFC-7230", "2.63.2"])
def test_clean_keeps_standards_and_versions(kept):
    assert whats_new.clean(f"uses {kept} here") == f"uses {kept} here"


def test_clean_caps_the_length_at_a_word_and_drops_control_characters():
    text = whats_new.clean("word " * 400, 100)
    assert len(text) <= 100 and text.endswith("…") and " wor…" not in text
    assert whats_new.clean("a\x00b\u202ec\u2066d") == "abcd"


# ---------------------------------------------------------------- one version section -> one entry

def test_the_current_bilingual_form(use):
    use("current.md")
    secs = whats_new.sections()
    assert [s.version for s in secs] == ["9.9.1", "9.9.0", "1.0.0"]
    e = whats_new.entry(secs[1], installed=True)
    assert e["version"] == "9.9.0" and e["date"] == "2026-12-19" and e["installed"] is True and e["more"] == 0
    assert e["platform_restart"] is True, "the [platform-restart] marker line flags the entry"
    assert e["summary"] == {"he": 'הוכחת הקלטה לכל מצלמה, סיכום משמרת, וכרטיס "מה חדש" שמתמלא מהערות הגרסה.',
                            "en": 'Recording proof for every camera, a shift summary, and a "What\'s new" card filled from the release notes.'}
    kinds = [it["kind"] for it in e["items"]]
    assert kinds == ["new", "new", "new", "improved", "improved", "improved", "fixed", "fixed"], "API, install and details sections are left out"
    first, second, third = e["items"][:3]
    assert first == {"kind": "new", "label": None, "he": "הוכחת הקלטה: בדיקה לילית לכל מצלמה - חורים בהקלטה וימים שנשמרו מול היעד.",
                     "en": "Recording proof: a nightly check per camera - gaps in the recording and the days kept against the target."}
    assert second["he"] == "סיכום משמרת בהגדרות › בריאות: ספירות של 8 / 12 / 24 שעות ב-shift.summary."
    assert second["en"] == "Shift summary in Settings › Health: counts for 8 / 12 / 24 hours in shift.summary."
    assert third["he"] == "חיבור WebRTC ל-Provision-ISR - MSE נשאר גיבוי, עם תיעוד ב-המדריך."
    assert third["en"] == "WebRTC for Provision-ISR - MSE stays the fallback, documented in the guide. The second line of the bullet continues here."
    he_only, en_only, restart = e["items"][3:6]
    assert (he_only["he"], he_only["en"]) == ("רק בעברית: שורה שנכתבה בלי תרגום.", None)
    assert (en_only["he"], en_only["en"]) == (None, "English only: a line written without a translation.")
    assert restart["en"] == "Bridge 0.11.0: restart the platform once after the update." and restart["he"].startswith("גשר 0.11.0")
    fixed = e["items"][6]
    assert fixed["en"] == "Live video: a dropped connection reconnects by itself - SHA-256 and UTF-8 stay."
    for text in _texts(e):
        assert not [t for t in ROW_ID.findall(text) if whats_new.row_id(t)], text
        assert "**" not in text and "`" not in text and "[platform-restart]" not in text and "http" not in text, text


def test_the_labelled_form_pairs_the_two_languages(use):
    use("labelled.md")
    e = whats_new.entry(whats_new.sections()[0], installed=True)
    assert e["date"] is None
    assert e["summary"] == {"he": None, "en": "Safer outages and fixes"}, "install notes are no summary; the heading's title is the fallback"
    items = [(it["kind"], it["he"], it["en"]) for it in e["items"]]
    assert items == [
        ("fixed", 'תקלות חיבור: פקודת דלת שהחיבור שלה נפל מדווחת כ"לא ידוע".', 'Connection faults: a door command whose link dropped is reported as "unknown".'),
        ("fixed", "מפת הקומה: כפתורי המעגלים אטומים.", "Floor map: the circuit buttons are opaque."),
        ("new", "אנשי קשר של הבעלים למפתח הגשר.", "Owner contacts for the bridge key."),
        ("new", None, "A line with no Hebrew pair."),
        ("other", "וידאו בלי זוג.", None),
    ], "known limits and tests are left out"
    assert e["items"][-1]["label"] == {"he": None, "en": "Video"}, "a section of no known kind keeps its own heading as the label"


def test_an_early_form_without_sections(use):
    use("plain.md")
    secs = whats_new.sections()
    assert [s.version for s in secs] == ["9.9.0"], "## Unreleased is no version and ends the section"
    e = whats_new.entry(secs[0], installed=True)
    assert e["summary"] == {"he": None, "en": "The first build that runs inside the platform."}
    assert [(it["kind"], it["he"], it["en"]) for it in e["items"]] == [
        ("other", None, "Cameras on the map."), ("other", "מצלמות על המפה.", None), ("other", None, "A third line.")]


def test_items_are_capped_and_counted(tmp_path, monkeypatch):
    body = "\n".join(f"- פריט {n}. - Item {n}." for n in range(50))
    p = tmp_path / "c.md"
    p.write_text(f"## 9.9.0 - 2026-12-19\n\n### Fixed\n{body}\n", encoding="utf-8")
    monkeypatch.setattr(whats_new, "PATH", p)
    e = whats_new.entry(whats_new.sections()[0], installed=True)
    assert len(e["items"]) == whats_new.MAX_ITEMS and e["more"] == 50 - whats_new.MAX_ITEMS
    assert e["items"][0] == {"kind": "fixed", "label": None, "he": "פריט 0.", "en": "Item 0."}


# ---------------------------------------------------------------- which versions

def test_only_the_running_version_without_an_update(use):
    use("current.md")
    out = whats_new.notes("9.9.0", "9.9.1", False)
    assert [(e["version"], e["installed"]) for e in out] == [("9.9.0", True)]


def test_newer_bundled_versions_up_to_the_latest_while_an_update_is_offered(use):
    use("current.md")
    out = whats_new.notes("9.9.0", "9.9.1", True)
    assert [(e["version"], e["installed"]) for e in out] == [("9.9.1", False), ("9.9.0", True)]
    assert out[0]["summary"]["en"] == "A newer release with a new screen." and out[0]["date"] == "2099-01-02"
    assert [e["version"] for e in whats_new.notes("9.9.0", "9.9.0.5", True)] == ["9.9.0"], "a bundled version above the store's latest is not offered"
    assert [e["version"] for e in whats_new.notes("1.0.0", "9.9.1", True)] == ["9.9.1", "9.9.0", "1.0.0"]
    assert [e["version"] for e in whats_new.notes("5.0.0", "9.9.0", True)] == ["9.9.0"], "the running version has no section: only the newer one"


def test_at_most_max_newer_newer_entries_newest_first(tmp_path, monkeypatch):
    p = tmp_path / "c.md"
    p.write_text("".join(f"## 9.{n}.0 - 2026-12-{n + 1:02d}\n\nSummary: release {n}.\n\n" for n in reversed(range(9))), encoding="utf-8")
    monkeypatch.setattr(whats_new, "PATH", p)
    out = whats_new.notes("9.0.0", "9.8.0", True)
    assert [e["version"] for e in out] == ["9.8.0", "9.7.0", "9.6.0", "9.5.0", "9.4.0", "9.0.0"]
    assert len(out) == whats_new.MAX_NEWER + 1


# ---------------------------------------------------------------- malformed input never raises

@pytest.mark.parametrize("content", [
    b"",
    b"\xff\xfe\x00garbage\x00\x81\x82",
    b"# Changelog\n\nno version heading at all\n- a bullet\n",
    b"## not-a-version (pilot)\n- x\n",
    "## 9.9.0 - 2026-13-45 - a bad date\n\n```\n- inside an unclosed fence\n".encode(),
    ("## 9.9.0\n" + "- " + "x" * 50_000 + "\n").encode(),
    ("## 9.9.0\n" + "- a - b / c - d " * 2_000 + "\n").encode(),
    "\ufeff## 9.9.0 (pilot) - 2026-12-19 - a title\r\n\r\nSummary: crlf and a byte-order mark.\r\n\r\n### Fixed\r\n- one. \r\n".encode(),
    "## 9.9.0\n### \n- empty heading\n#### deeper heading\n| a | table |\n> a quote\n<!-- a comment -->\n".encode(),
], ids=["empty", "binary", "no-version", "bad-version", "bad-date-open-fence", "huge-line", "many-separators", "crlf-bom", "odd-blocks"])
def test_malformed_changelogs_never_raise(tmp_path, monkeypatch, content):
    p = tmp_path / "c.md"
    p.write_bytes(content)
    monkeypatch.setattr(whats_new, "PATH", p)
    out = whats_new.notes("9.9.0", "9.9.1", True)
    assert isinstance(out, list) and len(out) <= 1
    for e in out:
        assert e["version"] == "9.9.0"
        assert e["date"] in (None, "2026-12-19")
        for text in _texts(e):
            assert len(text) <= whats_new.MAX_SUMMARY


def test_the_crlf_bom_form_reads_like_any_other(tmp_path, monkeypatch):
    p = tmp_path / "c.md"
    p.write_bytes("\ufeff## 9.9.0 (pilot) - 2026-12-19 - a title\r\n\r\nSummary: crlf.\r\n\r\n### Fixed\r\n- One. - \r\n".encode())
    monkeypatch.setattr(whats_new, "PATH", p)
    [e] = whats_new.notes("9.9.0", None, False)
    assert e["date"] == "2026-12-19" and e["summary"]["en"] == "Crlf." and e["items"][0]["en"] == "One."


def test_a_repeated_version_keeps_its_first_section(tmp_path, monkeypatch):
    p = tmp_path / "c.md"
    p.write_text("## 9.9.0 - first\n\nSummary: first.\n\n## 9.9.0 - second\n\nSummary: second.\n", encoding="utf-8")
    monkeypatch.setattr(whats_new, "PATH", p)
    assert whats_new.notes("9.9.0", None, False)[0]["summary"]["en"] == "First."


def test_a_missing_or_unreadable_file_gives_no_notes(tmp_path, monkeypatch):
    monkeypatch.setattr(whats_new, "PATH", tmp_path / "missing.md")
    assert whats_new.notes("9.9.0", None, False) == []
    monkeypatch.setattr(whats_new, "PATH", tmp_path)  # a directory
    assert whats_new.notes("9.9.0", None, False) == []


def test_a_parser_fault_is_logged_and_gives_no_notes(use, monkeypatch, caplog):
    use("current.md")

    def boom(*_a, **_k):
        raise RuntimeError("parser fault")

    monkeypatch.setattr(whats_new, "entry", boom)
    with caplog.at_level(logging.WARNING, logger="smplwise.whats_new"):
        assert whats_new.notes("9.9.0", None, False) == []
    assert "could not be read" in caplog.text


def test_the_parsed_file_is_cached_until_it_changes(use):
    p = use("current.md")
    first = whats_new.sections()
    assert whats_new.sections() is first, "the same file: no second parse"
    p.write_text(p.read_text(encoding="utf-8").replace("## 1.0.0", "## 1.0.1"), encoding="utf-8")
    # gate 2640r2: the edit keeps the size, and Linux stamps a file's mtime from a coarse clock (one tick is milliseconds), so a fast
    # rewrite can keep the mtime too - the cache key (path, mtime_ns, size) is then unchanged. A real update writes a new file much
    # later; the test moves the stamp one second on, as that update would.
    st = p.stat()
    os.utime(p, ns=(st.st_atime_ns, st.st_mtime_ns + 1_000_000_000))
    assert [s.version for s in whats_new.sections()][-1] == "1.0.1"


# ---------------------------------------------------------------- the bounded read (and the 2 MB cap of release_notes)

def test_a_file_above_the_cap_is_read_from_its_head(tmp_path, monkeypatch):
    p = tmp_path / "c.md"
    p.write_text("## 9.9.0 - 2026-12-19\n\nSummary: running.\n\n## 1.0.0\n\nSummary: " + "old " * 400 + "\n", encoding="utf-8")
    monkeypatch.setattr(release_notes, "MAX_BYTES", 200)
    text = release_notes.read_head(p)
    assert text is not None and len(text.encode()) <= 200 and text.endswith("\n"), "cut at the cap, the partial line dropped"
    monkeypatch.setattr(whats_new, "PATH", p)
    assert whats_new.notes("9.9.0", None, False)[0]["summary"]["en"] == "Running."


def test_a_changelog_above_2_mb_still_flags_the_running_version(world, tmp_path):  # noqa: F811
    """Regression: release_notes refused a file above MAX_BYTES (None), so the running version's `[platform-restart]` marker was lost
    once the add-on changelog outgrew 2 MB (1.97 MB at 2.63.2). It now reads the head."""
    app, _ = world
    p = tmp_path / "CHANGELOG.md"
    p.write_text("## 9.9.0 (pilot)\n- [platform-restart] the bridge changed.\n\n## 1.0.0\n" + ("- old line\n" * 250_000), encoding="utf-8")
    assert p.stat().st_size > release_notes.MAX_BYTES
    assert release_notes.flagged(release_notes.read_changelog(p) or "", "9.9.0") is True
    with app.state.db.connection() as conn:
        assert release_notes.note_release_restart(conn, "9.9.0", path=p) is True


# ---------------------------------------------------------------- the real bundled changelog

def test_the_bundled_changelog_fills_the_running_versions_card(monkeypatch):
    monkeypatch.setattr(whats_new, "PATH", None)
    path = release_notes.changelog_path()
    assert path is not None and path.name == "CHANGELOG.md"
    out = whats_new.notes(__version__, None, False)
    assert len(out) == 1, f"the bundled CHANGELOG has a section for the running version {__version__}"
    e = out[0]
    assert e["installed"] is True and e["version"] == __version__
    assert (e["summary"]["he"] or e["summary"]["en"]) and e["items"], "a summary and at least one item"
    assert any(it["he"] for it in e["items"]) and any(it["en"] for it in e["items"]), "both languages are there"
    for text in _texts(e):
        assert not [t for t in ROW_ID.findall(text) if whats_new.row_id(t)], text
        assert "**" not in text and "`" not in text and "[platform-restart]" not in text, text


def test_every_bundled_section_parses_within_the_caps(monkeypatch):
    monkeypatch.setattr(whats_new, "PATH", None)
    secs = whats_new.sections()
    assert len(secs) > 100 and secs[0].version == __version__
    for sec in secs:
        e = whats_new.entry(sec, installed=False)
        assert e is not None, sec.version
        assert len(e["items"]) <= whats_new.MAX_ITEMS and all(it["kind"] in whats_new.KINDS for it in e["items"]), sec.version
        assert all(len(t) <= whats_new.MAX_SUMMARY for t in _texts(e)), sec.version


# ---------------------------------------------------------------- the API

def _state(c, user="joni"):
    return c.get(f"{API}/state", headers=as_user(user)).json()


def test_the_state_carries_the_running_versions_entry(world, use):  # noqa: F811
    _, c = world
    use("current.md", running=__version__, newer=NEWER)
    s = _state(c)
    assert s["update_available"] is False
    assert [(n["version"], n["installed"]) for n in s["notes"]] == [(__version__, True)]
    n = s["notes"][0]
    assert set(n) == {"version", "date", "installed", "platform_restart", "summary", "items", "more"}
    assert n["platform_restart"] is True and n["summary"]["he"] and n["summary"]["en"]
    assert set(n["items"][0]) == {"kind", "label", "he", "en"}


def test_the_state_adds_the_bundled_newer_entry_once_an_update_is_offered(world, sup, use):  # noqa: F811
    _, c = world
    use("current.md", running=__version__, newer=NEWER)
    sup.latest = NEWER
    assert c.post(f"{API}/check", headers=as_user("joni")).json()["update_available"] is True
    s = _state(c)
    assert s["latest"] == NEWER and [(n["version"], n["installed"]) for n in s["notes"]] == [(NEWER, False), (__version__, True)]
    calls = list(sup.log)
    _state(c)
    assert sup.log == calls, "reading the state (and its notes) never calls the infrastructure"


def test_the_newer_text_is_never_fetched_when_the_bundle_lacks_it(world, sup, use):  # noqa: F811
    _, c = world
    use("current.md", running=__version__, newer="98.0.0")
    sup.latest = NEWER
    c.post(f"{API}/check", headers=as_user("joni"))
    s = _state(c)
    assert s["update_available"] is True
    assert [n["version"] for n in s["notes"]] == ["98.0.0", __version__], "only what the bundled file has"
    use("current.md", running=__version__, newer="99.0.1")
    assert [n["version"] for n in _state(c)["notes"]] == [__version__], "a bundled version above the latest is not shown"


def test_no_notes_leak_to_anyone_without_the_permission(world, sup, use):  # noqa: F811
    _, c = world
    use("current.md", running=__version__, newer=NEWER)
    sup.latest = NEWER
    c.post(f"{API}/check", headers=as_user("joni"))
    for user in ("vera", "olga", "sam", "fia", "nobody"):
        assert _state(c, user) == {"update_available": False}, user


def test_a_broken_changelog_never_breaks_the_state(world, tmp_path, monkeypatch):  # noqa: F811
    _, c = world
    p = tmp_path / "c.md"
    p.write_bytes(b"\x00\xff## " + __version__.encode() + b"\n- \xc3\x28 broken utf-8\n")
    monkeypatch.setattr(whats_new, "PATH", p)
    r = c.get(f"{API}/state", headers=as_user("joni"))
    assert r.status_code == 200 and isinstance(r.json()["notes"], list)
