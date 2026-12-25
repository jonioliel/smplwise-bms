"""BILL-PDF-ENGLISH-2810 (docs/changes/BILL-PDF-ENGLISH-2810.md): the file of a bill in English, beside the Hebrew one, for electricity and water.

* the Hebrew file does not change by a letter: both layouts of thirteen bills are what the code of before this row drew;
* the English one has the same numbers, says that it is a translation and that the Hebrew bill counts, and leaves what a person typed as it was;
* whoever may not have the bill's file may not have its translation, with the same answer: in the office, at home and on the residents' gate.
Everything here is invented."""
from __future__ import annotations

import ast
import copy
import hashlib
import html
import inspect
import json
import re
import sys
from collections import Counter
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bill_papers_2810 as P  # noqa: E402
from conftest import as_user, bind  # noqa: E402
from resident_bills_world import DANA, ELI, NOV, OCT, PARTNER, PHONE_A, PHONE_B, PHONE_PARTNER, WATER, build, close  # noqa: E402
from test_bill_pdf import needs_render, pdf_info, pdf_text  # noqa: E402
from test_home_v3_followup_a import bill_world, client  # noqa: E402, F401 - fixtures

from smplwise.i18n import CATALOGUE  # noqa: E402
from smplwise.services import bill_pdf_engine, bill_pdf_html, bill_pdf_model, energy_calendar, energy_limits  # noqa: E402
from smplwise.services import bill_pdf_words as bw  # noqa: E402
from smplwise.services import energy_billing as eb  # noqa: E402
from smplwise.services import energy_billing_pdf as pdfseam  # noqa: E402
from smplwise.services.bill_pdf import render_bill_pdf  # noqa: E402
from smplwise.services.bill_pdf_model import BillSnapshot, BillSnapshotError  # noqa: E402

HEBREW = re.compile(r"[\u0590-\u05ff]")
NAMES = sorted(P.papers())
# the first 16 digits of the sha256 of the page, and of every call of the plain layout, drawn by the code of 36b7b0ebcb, before this row
# opening, silent and rich: the page also says the ID of the sample, and a note sealed in it says "חשבון" since BILL-ONE-WORD-2810 (nothing else differs)
BEFORE = {
    "base": ("ef60941f84381583", "80702528c4a27831"),
    "copy": ("f171cfc39ad0c14a", "547d07a08312001b"),
    "void": ("988dae82cdd23b17", "3a8ab2b03e646ef8"),
    "draft": ("01e73e9d56c50ed0", "5350cc64fc504bba"),
    "revision": ("2ec52225bc611ec4", "6eaedc8f8a2bc901"),
    "opening": ("ea9e1678b4812c8c", "5dc9ba1d89024fea"),
    "silent": ("ba1f0e4c4f2f06e4", "d5540df1b4d74280"),
    "alone": ("b3476b0449c2ed6c", "b72a56cbbaec1152"),
    "big": ("1ed086bb53b81cdb", "da502f2a5f7fe37e"),
    "water": ("2355028cb7907898", "bf20734f33a5fb2c"),
    "tou": ("d4f873a14b44a47b", "bbbc722cf720eaac"),
    "rich": ("6065bdd453fa0703", "d6ccb4005aeb7809"),
    "nothing": ("24fba8daaff1500b", "133337a5fd2257bc"),
}


def model(name: str, lang: str = "he") -> BillSnapshot:
    doc, mark = P.papers()[name]
    return BillSnapshot.from_billing_snapshot(doc, watermark=mark, lang=lang)


def page(name: str, lang: str = "he") -> str:
    return bill_pdf_html.build_html(model(name, lang), True, (400, 120))


def words_of(page_html: str) -> str:
    """What is read on the page, without its style sheet."""
    return html.unescape(re.sub(r"<[^>]+>", " ", page_html[page_html.index("<body>"):]))


def plain(name: str, lang: str, monkeypatch) -> list:
    return P.drawn_plain(bill_pdf_engine.render_fpdf2, model(name, lang), monkeypatch)


def said(calls: list) -> list[str]:
    return [c[3] for c in calls if c[0] == "multi_cell" and not c[4]]


def sha(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def numbers(text: str) -> Counter:
    return Counter(re.findall(r"\d[\d,.:/-]*\d|\d", text))


# ---------------------------------------------------------------- the Hebrew file

# BILL-ONE-WORD-2810 changed these words of the Hebrew file on purpose; BEFORE is of the words before it, so nothing but them may differ
ONE_WORD = {"קבוצת מונים: ": "חשבון: ", "תקופת החשבון": "תקופת החיוב", "נוסחת החישוב: ": "נוסחת החשבון: ", "והחשבון מחושב": "והחיוב מחושב",
            "החשבון כולל רק": "החיוב כולל רק", "אין שורות בחשבון": "אין שורות חיוב", "בחשבון הבא": "בחיוב הבא"}


def in_the_words_of_then(text: str) -> str:
    for now, then in ONE_WORD.items():
        text = text.replace(now, then)
    return text


@pytest.mark.parametrize("name", NAMES)
def test_the_hebrew_file_does_not_change_by_a_letter(name, monkeypatch):
    assert (sha(in_the_words_of_then(page(name))), sha(in_the_words_of_then(repr(plain(name, "he", monkeypatch))))) == BEFORE[name]


def test_hebrew_is_what_is_drawn_when_nobody_says_a_language(monkeypatch):
    seen = {}
    monkeypatch.setattr("smplwise.services.bill_pdf._run_child", lambda job, _t: (seen.update(job), (b"%PDF-", "fpdf2"))[1])
    render_bill_pdf(P.water())
    assert seen["lang"] == "he"
    render_bill_pdf(P.water(), lang="en")
    assert seen["lang"] == "en"
    with pytest.raises(BillSnapshotError):
        render_bill_pdf(P.water(), lang="fr")


# ---------------------------------------------------------------- the English file

@pytest.mark.parametrize("name", NAMES)
def test_the_same_numbers_in_both_files(name, monkeypatch):
    he, en = words_of(page(name)), words_of(page(name, "en"))
    number = numbers(model(name).number or "")
    assert numbers(en) == numbers(he) + number, "only the number of the bill is said once more"
    he, en = ("\n".join(said(plain(name, lang, monkeypatch))) for lang in ("he", "en"))
    assert numbers(en) == numbers(he) + number


@pytest.mark.parametrize("name", NAMES)
def test_it_says_that_it_is_a_translation_and_which_bill_counts(name, monkeypatch):
    s, said_twice = model(name, "en"), []
    which = f"number {s.number}." if s.number else "The bill itself is the Hebrew one."
    drawn = page(name, "en")
    assert drawn.index('class="tr"') < drawn.index('class="two"'), "before anything the bill says"
    for text in (re.sub(r" +", " ", words_of(drawn)), " ".join(said(plain(name, "en", monkeypatch)))):
        for part in ("English translation, for convenience only.", which, "If the two differ, the Hebrew bill counts."):
            assert part in re.sub(r" (?=[.,])", "", text), part
        said_twice.append(text)
    assert 'content: "English translation · Page " counter(page) " of " counter(pages);' in drawn, "and at the foot of every page"
    assert any("English translation" in str(c[1]) for c in P.Pen.last if c[0] == "cell")
    assert "translation" not in page(name) and '<html lang="en" dir="ltr">' in drawn


TYPED = ("נכסי הדוגמה בע״מ", "רחוב הדוגמה 12, עיר לדוגמה", "התשלום בהעברה בנקאית לפי פרטי ההסכם.", "סטודיו אורן לעיצוב", "רחוב הדוגמה 12, קומה 1, עיר לדוגמה",
         "סטודיו אורן - קומה 1", "תעריף קבוע לקוט״ש", "לוח סטודיו", "תאורת לובי", "מים - קומה 1", "מים וביוב", "מד מים 1", "עונת המשרד", "יום הבניין",
         "נא לציין את מספר החשבון.", *P.PAY.values())
# of the sample bills, not of the system: a formula without its sealed form, and a note that no catalogue has
UNKNOWN = ("+ 30% מ", "קריאת סוף התקופה של", "ב-30.09.2026 23:55.")


@pytest.mark.parametrize("name", NAMES)
def test_no_hebrew_is_left_but_what_a_person_typed(name, monkeypatch):
    for text in (words_of(page(name, "en")), "\n".join([*said(plain(name, "en", monkeypatch)), *(str(c) for c in P.Pen.last if c[0] in ("cell", "text", "set_title"))])):
        for own in sorted([*TYPED, *UNKNOWN, *(line for t in P.PAY.values() for line in t.split("\n")), *(f"מונה דירה {i:03d} - קומה" for i in range(1, 91))], key=len, reverse=True):
            text = text.replace(own, "")
        text = re.sub(r"ב- *30.09.2026 23:55", "", text)
        assert not HEBREW.search(text), [text[max(0, m.start() - 40): m.end() + 40] for m in HEBREW.finditer(text)][:3]


def test_what_a_person_typed_is_printed_as_it_was_written_in_its_own_direction():
    drawn = page("rich", "en")
    for typed in ("סטודיו אורן - קומה 1", "ניהול מבנים לדוגמה", "נא לציין את מספר החשבון.", "אפשר גם במזומן במשרד.", "קומה 1, בימי חול."):
        assert f'<span class="h">{typed}</span>' in drawn, typed
    for typed in ("Oren Studio 12", "12 Example Street, Floor 1", "Please write the number 0001 of the bill."):
        assert typed in drawn and f'<span class="h">{typed}' not in drawn, typed
    assert '* Meter <span class="h">תאורת לובי</span> has not reported since <span class="n">29.09.2026 07:10</span>.' in drawn
    assert 'Account formula: <span class="h">לוח סטודיו</span> minus <span class="n">0.30</span> times <span class="h">תאורת לובי</span>' in drawn
    assert '<span class="h">קריאת סוף התקופה של לוח סטודיו ב-<span class="n">30.09.2026 23:55</span>.</span>' in drawn, "a note that nothing explains stays whole"


def test_the_english_names_of_a_tariff_and_the_days_of_the_calendar():
    drawn = re.sub(r"\s+", " ", words_of(page("tou", "en")))
    for text in ("Electricity used - Off-peak (Summer)", "Electricity used - Off-peak ( עונת המשרד )", "11.09.2026 Rosh Hashanah eve", "14.09.2026 יום הבניין",
                 "01.09.2026 at 10:30 - 30.09.2026 at 18:00 (30 days)"):
        assert text in drawn, text


def test_a_text_of_a_person_is_never_markup():
    doc = P.rich()
    nasty = '<img src=x onerror="a()">&'
    doc["customer"].update(name=nasty, address=nasty)
    doc["meters"][0]["name"] = f"לוח {nasty}"
    doc["business"].update(name=nasty, footer_note=nasty, address=nasty)
    doc["how_to_pay"] = {k: nasty for k in P.PAY}
    drawn = bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(doc, lang="en"), False)
    assert "<img" not in drawn and "&lt;img src=x onerror=" in drawn


# ---------------------------------------------------------------- the notes

def test_a_note_is_in_english_by_what_was_sealed_beside_it_or_by_the_catalogue():
    n = eb.bill_note("meter_not_reporting", eb.note("bill.not_reporting", name="לוח א", since=eb.note("bill.since", at="29.09.2026 07:10")), meter_id="m1")
    english = "Meter לוח א has not reported since 29.09.2026 07:10. The usage after that will be billed in the next bill."
    assert bw.note(n) == english
    assert bw.note({"code": n["code"], "text_he": n["text_he"]}) == english, "a bill from before the form was sealed"
    assert bw.note({"text_he": "המשרד כתב משהו"}) == "המשרד כתב משהו" and bw.note({}) == ""
    assert bw.note({**n, "text_he": "טקסט אחר"}) == "טקסט אחר", "the form does not say what the bill says: the bill's own words"


@pytest.mark.parametrize("key, params, text, english", [
    ("opening_unknown", {"name": "לוח א"}, "קריאת הפתיחה של המונה לוח א לא נקלטה. מנהל יכול להזין אותה ידנית; עד אז החיוב כולל רק צריכה שנמדדה.",
     "The opening reading of meter לוח א was not captured. An administrator can enter it manually; until then the bill includes only measured usage."),
    ("reading_difference", {"name": "לוח א", "usage": "13.85", "delta": "13.90"},
     "הצריכה של המונה לוח א (13.85 קוט״ש) שונה מהפרש הקריאות (13.90 קוט״ש) בגלל כיול או קריאה ידנית. החיוב לפי הצריכה שנמדדה.",
     "The usage of meter לוח א (13.85 kWh) differs from the difference of its readings (13.90 kWh) because of a calibration or a manual reading. "
     "The bill follows the measured usage."),
    ("not_reporting", {"name": "לוח א", "since": {"k": "note.bill.since", "p": {"at": "29.09.2026 07:10"}}},
     "המונה לוח א לא מדווח מאז 29.09.2026 07:10. הצריכה שלאחר מכן תחויב בחיוב הבא.",
     "Meter לוח א has not reported since 29.09.2026 07:10. The usage after that will be billed in the next bill."),
])
def test_the_english_file_of_a_bill_that_was_issued_before_the_words_changed(key, params, text, english):
    """BILL-ONE-WORD-2810 changed the Hebrew of three notes; issued bills keep the old one, with its form beside it or (older) without."""
    bare = lambda t: re.sub(r"[\s\u2066-\u2069]", "", t)  # noqa: E731 - a number and a name stand in elements of their own
    for form in ({"text_i18n": {"k": f"note.bill.{key}", "p": params}}, {}):
        n = {"code": "x", "text_he": text, **form}
        assert bw.note(n) == english
        doc = copy.deepcopy(P.papers()["base"][0])
        doc["notes"] = [n]
        assert bare(text) in bare(words_of(bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(doc), False)))
        drawn = bare(words_of(bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(doc, lang="en"), False)))
        assert bare(text) not in drawn and bare(english) in drawn


@pytest.mark.parametrize(("difference", "hebrew", "english"), [
    ("-283.20", "להחזר", "Refund due:"), ("283.20", "להשלמה", "Balance due:"), ("0.00", "אין הפרש", "No difference")])
def test_the_line_of_a_bill_that_was_marked_as_paid_is_in_english_too(difference, hebrew, english):
    """BILL-CORRECTION-PAID-2810 in the file of this row: every part of the line."""
    doc = copy.deepcopy(P.papers()["base"][0])
    doc["paid_before"] = {"number": "2026-10-0002", "total": "900.00", "on": "2026-12-09", "difference": difference}
    he, en = (words_of(bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(doc, **lang), False)) for lang in ({}, {"lang": "en"}))
    assert "החשבון הקודם סומן כשולם:" in he and hebrew in he
    assert "The previous bill was marked as paid:" in en and english in en
    assert not any(text in en for text in ("החשבון הקודם", "סומן כשולם", "מספר", hebrew))


def test_the_special_days_of_a_period():
    days = "14.05.2026 פסח, 15.05.2026 חג הדיירים, הגדול, 16.05.2026 ערב ראש השנה"
    n = eb.bill_note("tou_special_days", eb.note("bill.tou_special_days", items=days))
    assert bw.note(n).endswith(": 14.05.2026 Passover, 15.05.2026 חג הדיירים, הגדול, 16.05.2026 Rosh Hashanah eve.")


def test_every_day_of_the_built_in_calendar_has_an_english_name():
    generated = {d.name_he for year in range(2024, 2044) for d in energy_calendar.israel_special_days(year)}
    assert generated and generated <= set(bw.HOLIDAYS) and not HEBREW.search("".join(bw.HOLIDAYS.values()))


def test_an_english_sentence_never_begins_with_a_name():
    """The page tells by the first letter whether a note is an English sentence or one that was left in Hebrew."""
    notes = {k: v["en"] for k, v in CATALOGUE.items() if k.startswith("note.bill.")}
    assert len(notes) > 40 and [k for k, text in notes.items() if text.startswith("{name}")] == []


# ---------------------------------------------------------------- the words

def test_every_text_of_the_layouts_has_an_english_one_with_the_same_places():
    asked = set()
    for module in (bill_pdf_html, bill_pdf_engine, bill_pdf_model):
        tree = ast.parse(inspect.getsource(module))
        docs = {id(n.body[0].value) for n in ast.walk(tree) if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef)) and isinstance(n.body[0], ast.Expr)}
        for node in ast.walk(tree):  # not the documentation, and not the two ends of the Hebrew letters in a comparison
            if isinstance(node, ast.Constant) and isinstance(node.value, str) and len(node.value) > 1 and id(node) not in docs and HEBREW.search(node.value):
                asked.add(node.value)
    english = bw._EN
    missing = {t for t in asked if t not in english}
    assert len(missing) == 1 and "<h1>בדיקה</h1>" in missing.pop(), "the last one is the engine's own check at the start, which nobody is given"
    for he, en in english.items():
        assert he.count("{}") == en.count("{}") and not HEBREW.search(en) and en.strip(), he


# ---------------------------------------------------------------- who may have it: the office and the home

URL = "/api/v1/energy/bills/b1/pdf"


def test_in_the_office_and_at_home_the_translation_is_for_whoever_may_have_the_bill(bill_world, monkeypatch):  # noqa: F811
    """Every kind of person, every state of a bill: the same answer to both files."""
    c, s, state = bill_world
    monkeypatch.setattr(energy_limits, "PDF_PER_USER", 10_000)
    monkeypatch.setattr(energy_limits, "PDF_TOTAL", 10_000, raising=False)
    people = {"dana": ("operator", {}), "omer": ("operator", {"home_only": True}), "rina": ("site_admin", {}), "noa": ("site_admin", {"home_only": True}),
              "gil": ("site_admin", {"home_only": True, "modules": ["lights", "energy"]}), "tal": ("viewer", {})}
    for user, (role, policy) in people.items():
        bind(c, s, user, role, "installation", "*")
        c.get("/api/v1/me", headers=as_user(user))
        if policy:
            assert c.put(f"/api/v1/home/policies/dev-{user}", json=policy).status_code == 200
    seen = {}
    for state["v"] in ("draft", "issued", "sent", "paid", "void"):
        for user in [*people, None]:
            headers = as_user(user) if user else {}
            he, en = (c.get(URL, params=q, headers=headers) for q in ({}, {"lang": "en"}))
            code = [r.json().get("code") if r.status_code != 200 else "" for r in (he, en)]
            assert (he.status_code, code[0]) == (en.status_code, code[1]), (user, state["v"])
            seen[user, state["v"]] = he.status_code
    assert {u for (u, st), code in seen.items() if st == "issued" and code == 200} == {"rina", "noa", None}, "the last is the system administrator"
    assert seen["noa", "draft"] == 403 and seen["rina", "draft"] == 200


def test_another_language_is_refused(bill_world):  # noqa: F811
    assert bill_world[0].get(URL, params={"lang": "fr"}).status_code == 422


# ---------------------------------------------------------------- the office: electricity and water

@pytest.fixture()
def w(settings, monkeypatch):
    world = build(settings, monkeypatch)
    yield world
    close()


def fetch(w, path: str, expect: int = 200, **query):
    r = w.g.c.get(f"/api/v1{path}/pdf", params=query)
    assert r.status_code == expect, r.text
    return r


def test_the_office_gets_the_bill_and_its_translation(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    for base, bill in (("/energy", w.bill(DANA, OCT)), (WATER, w.water_bill(DANA, OCT))):
        path = f"{base}/bills/{bill['id']}"
        he, en = fetch(w, path), fetch(w, path, lang="en")
        assert not he.content.endswith(b" en\n%%EOF") and en.content.endswith(b" en\n%%EOF")
        assert f'filename="{bill["number"].replace("/", "_")}.pdf"' in he.headers["content-disposition"]
        assert f'filename="{bill["number"].replace("/", "_")}-en.pdf"' in en.headers["content-disposition"] and en.headers["cache-control"] == "private, no-store"
        assert w.drawn[-1] == w.drawn[-2] == bill["snapshot"], "both from the sealed bill, as it is"
        action = "energy.bill.pdf" if base == "/energy" else "water.bill.pdf"
        logged = [json.loads(r["details_json"]) for r in w.g.rows("SELECT details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)]
        assert logged == [{"watermark": None}, {"watermark": None, "lang": "en"}]


def test_the_translation_is_never_the_stored_file_and_never_becomes_it(w):
    bill = w.bill(DANA, OCT)
    path, row = f"/energy/bills/{bill['id']}", "SELECT * FROM energy_bills WHERE id = ?"
    fresh, events = w.g.rows(row, bill["id"]), "SELECT action FROM energy_bill_events WHERE bill_id = ? ORDER BY rowid"
    before = w.g.rows(events, bill["id"])
    fetch(w, path, lang="en")
    assert w.g.rows(row, bill["id"]) == fresh and w.g.rows(events, bill["id"]) == before and not list(w.g.settings.data_dir.rglob("*.pdf"))
    kept = fetch(w, path).content
    stored = w.g.rows(row, bill["id"])
    assert stored != fresh and [f.read_bytes() for f in w.g.settings.data_dir.rglob("*.pdf")] == [kept]
    assert fetch(w, path, lang="en").content != kept
    assert w.g.rows(row, bill["id"]) == stored and [f.read_bytes() for f in w.g.settings.data_dir.rglob("*.pdf")] == [kept] and fetch(w, path).content == kept


def test_a_translation_that_fails_says_nothing_about_the_bill(w):
    bill = w.bill(DANA, OCT)
    path = f"/energy/bills/{bill['id']}"
    was = w.api("GET", path)["pdf"]

    def refuse(snapshot, *, lang="he", **_kw):
        raise pdfseam.PdfFailed("pdf_timeout")

    pdfseam.set_renderer(refuse)
    assert fetch(w, path, 503, lang="en").json()["code"] == "pdf_timeout" and w.api("GET", path)["pdf"] == was
    fetch(w, path, 503)
    assert w.api("GET", path)["pdf"]["state"] == "failed", "of the bill's own file it is said, as before"


def test_a_renderer_that_knows_no_english_never_hands_out_the_hebrew_file_as_the_english_one(w):
    bill = w.bill(DANA, OCT)
    pdfseam.set_renderer(lambda snapshot, logo=None, watermark=None: b"%PDF the Hebrew one")
    fetch(w, f"/energy/bills/{bill['id']}", 503, lang="en")
    assert fetch(w, f"/energy/bills/{bill['id']}").content == b"%PDF the Hebrew one"


# ---------------------------------------------------------------- the residents' gate (test_resident_bills_2790.ask_all asks for both files everywhere)

def test_a_resident_gets_his_bill_in_both_languages_and_nobody_elses(w, monkeypatch):
    w.turn_water_on(monkeypatch)
    for card, phone in ((DANA, PHONE_A), (ELI, PHONE_B), (PARTNER, PHONE_PARTNER)):
        w.sign_in(card, phone)
    for kind, bill in (("electricity", w.bill(DANA, OCT)), ("water", w.water_bill(DANA, OCT))):
        path = f"/{kind}/{bill['id']}/file"
        he, en = w.get(DANA, path), w.get(DANA, f"{path}/en")
        assert not he.content.endswith(b" en\n%%EOF") and en.content.endswith(b" en\n%%EOF") and he.headers["cache-control"] == en.headers["cache-control"]
        assert en.headers["content-type"] == "application/pdf" and w.drawn[-1] == w.drawn[-2], "with the same things left out"
        for card in (ELI, PARTNER):
            theirs = [w.g.get(w.phones[card], f"/api/bills{p}") for p in (path, f"{path}/en", f"/{kind}/nobody/file/en")]
            assert {(r.status_code, r.content) for r in theirs} == {(404, theirs[0].content)}
    logged = [r["action"] for r in w.g.rows("SELECT action FROM tenant_activity WHERE action = 'bill.file'")]
    assert len(logged) == 2, "once a day for a person and a bill, whatever the language"


def test_a_stored_hebrew_file_is_never_sent_as_the_english_one(w):
    bill = w.bill(DANA, OCT)
    fetch(w, f"/energy/bills/{bill['id']}")
    w.sign_in(DANA, PHONE_A)
    assert w.get(DANA, f"/electricity/{bill['id']}/file/en").content.endswith(b" en\n%%EOF")


def test_both_files_count_together_in_the_limit_of_a_person(w):
    bill = w.bill(DANA, NOV)
    w.sign_in(DANA, PHONE_A)
    path = f"/electricity/{bill['id']}/file"
    for i in range(10):
        w.get(DANA, path + ("/en" if i % 2 else ""))
    w.get(DANA, f"{path}/en", 429)
    w.get(DANA, path, 429)


def test_the_plain_layout_draws_what_was_typed_in_hebrew_from_the_right(monkeypatch):
    """In a line from the left the house number of a Hebrew address stood behind its comma."""
    way, drawn = None, []
    for c in plain("water", "en", monkeypatch):
        if c[0] == "set_text_shaping":
            way = c[2].get("direction") if len(c) > 2 and isinstance(c[2], dict) else None
        elif c[0] == "multi_cell" and not c[4]:
            drawn.append((c[3], way, c[5]["align"]))
    typed = [d for d in drawn if re.search("[א-ת]", d[0]) and not re.search("[A-Za-z]", d[0])]
    assert ("מים - קומה 1", "rtl", "L") in typed and ("Account: ", "ltr", "L") in drawn
    assert any(re.search(r"\d+, ", text) for text, _way, _align in typed)
    assert {(way, align) for _text, way, align in typed} == {("rtl", "L")}


# ---------------------------------------------------------------- the real file

@needs_render
@pytest.mark.parametrize("engine", ["weasyprint", "fpdf2"])
@pytest.mark.parametrize("name", ["base", "water", "rich", "tou"])
def test_the_real_file_has_the_same_numbers_and_pages(name, engine, monkeypatch):
    monkeypatch.setenv("SW_BILL_PDF_TIMEOUT_S", "90")
    doc, mark = P.papers()[name]
    he, en = (render_bill_pdf(doc, watermark=mark, engine=engine, lang=lang) for lang in ("he", "en"))
    text = re.sub(r"\s+", " ", pdf_text(en))
    for part in ("English translation, for convenience only.", "the Hebrew bill counts.", "Total to pay", "How to pay" if name == "rich" else "Not a tax invoice"):
        assert part in text, part
    money = f"₪{float(doc['totals']['total']):,.2f}"
    assert money in text.replace("₪ ", "₪"), money
    assert pdf_info(en)["Pages"] == pdf_info(he)["Pages"]
