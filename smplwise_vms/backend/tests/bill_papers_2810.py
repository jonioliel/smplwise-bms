"""The bills that tests/test_bill_pdf_english_2810.py draws in Hebrew and in English, and a stand-in for the library of the plain layout that writes
down what it is asked to draw (the library itself is not on every PC). Everything here is invented."""
from __future__ import annotations

import contextlib
import copy
import sys
import types
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bill_pdf_samples as S  # noqa: E402

PAY = {"text": "אפשר גם במזומן במשרד.\nקומה 1, בימי חול.", "payee": "ניהול מבנים לדוגמה", "bank": "בנק לדוגמה", "branch": "012", "account": "000123456",
       "link": "https://pay.example.com/bills?site=7", "phone": "03-0000000"}


def water() -> dict[str, Any]:
    doc = S.base()
    del doc["history"]
    line = {"from": "2026-09-01", "to": "2026-09-30", "m3": "36.500", "price_mode": "ex_vat", "vat_rate_percent": "18"}
    doc.update(
        schema="arx.water.bill_snapshot/1", medium="water",
        doc={"title_he": "חשבון צריכת מים ודרישת תשלום", "subtitle_he": "אינו חשבונית מס", "is_tax_invoice": False},
        bill={**doc["bill"], "number": "2026-10-0007"},
        account={"id": "ac1", "name": "מים - קומה 1", "tariff": {"id": "t1", "name": "מים וביוב"},
                 "formula": {"ast": {"m": "m1"}, "text": "[מד מים 1]", "sentence_he": "מד מים 1"}},
        meters=[{"meter_id": "m1", "name": "מד מים 1", "coefficient": "1", "start": {"reading_m3": "1036.000", "kind": "reading"},
                 "end": {"reading_m3": "1072.500", "kind": "reading"}, "consumption_m3": "36.500", "contribution_m3": "36.500", "reported_to_end": True}],
        lines=[{**line, "component": "water", "label_he": "צריכת מים", "unit_price_ex_vat": "10.2000", "amount_ex_vat": "372.30", "vat_amount": "67.01",
                "total": "439.31"},
               {**line, "component": "sewage", "label_he": "דמי ביוב", "unit_price_ex_vat": "5.1000", "amount_ex_vat": "186.15", "vat_amount": "33.51",
                "total": "219.66"}],
        totals={"currency": "ILS", "m3": "36.500", "amount_ex_vat": "558.45", "vat_amount": "100.52", "total": "658.97",
                "price_mode_note_he": "המחיר נקבע כולל מע״מ"})
    return doc


def tou() -> dict[str, Any]:
    """Two bands and two seasons, a part of a day at both ends, a holiday of the calendar and a day that the office named itself."""
    doc = S.base()
    doc["period"].update({"from_time": "10:30", "to_time": "18:00"})
    line = doc["lines"][0]
    summer, winter = {"id": "summer", "name_he": "קיץ", "name_en": "Summer"}, {"id": "x1", "name_he": "עונת המשרד"}
    peak, off = {"id": "peak", "name_he": "פסגה", "name_en": "Peak"}, {"id": "offpeak", "name_he": "שפל", "name_en": "Off-peak"}
    doc["lines"] = [{**line, "band": b, "season": s, "hours": "80.00"} for b, s in ((off, summer), (peak, summer), (off, winter))]
    doc["totals"].update(vat_amount="999.99")  # not the sum of the lines: the rounding line
    doc["tou"] = {"names": {"bands": {"offpeak": "שפל", "peak": "פסגה"}, "seasons": {"summer": "קיץ"}}, "names_en": {"bands": {"offpeak": "Off-peak", "peak": "Peak"}},
                  "daily": [{"date": "2026-09-11", "bands": [{"band": "offpeak", "kwh": "10.00"}, {"band": "peak", "kwh": "4.50"}], "kwh": "14.50",
                             "special": {"kind": "holiday_eve", "name_he": "ערב ראש השנה"}},
                            {"date": "2026-09-12", "bands": [{"band": "offpeak", "kwh": "11.00"}], "kwh": "11.00", "special": {"kind": "holiday", "name_he": "ראש השנה"}},
                            {"date": "2026-09-14", "bands": [{"band": "offpeak", "kwh": "9.00"}], "kwh": "9.00", "special": {"kind": "holiday", "name_he": "יום הבניין"}}]}
    return doc


def rich() -> dict[str, Any]:
    """A final bill of a meter with a ratio that was corrected, a meter that is subtracted, a false jump that was taken off, how to pay."""
    doc = S.missing_report()
    doc["doc"]["title_he"] = "חשבון סופי לצריכת חשמל ודרישת תשלום"
    doc["bill"].update(number="2026-09-0001-2", revision=2, replaces={"bill_id": "x", "number": "2026-09-0001"})
    doc["meters"][0]["start"].update(face_kwh="311.965", ratio="40")
    doc["meters"][0]["end"].update(face_kwh="320.100", ratio="80")
    doc["meters"][0]["removed"] = True
    doc["account"]["formula"] = {"ast": {"op": "-", "args": [{"m": "m1"}, {"op": "*", "args": [{"n": "0.30"}, {"m": "m2"}]}]},
                                 "text": "[לוח סטודיו] - 0.30 * [תאורת לובי]", "sentence_he": "לוח סטודיו פחות 0.30 כפול תאורת לובי"}
    doc["customer"].update(name="Oren Studio 12", address="12 Example Street, Floor 1")
    doc["business"]["footer_note"] = "נא לציין את מספר החשבון.\nPlease write the number 0001 of the bill."
    doc["how_to_pay"] = dict(PAY)
    return doc


def nothing() -> dict[str, Any]:
    doc = S.draft()
    doc["lines"] = []
    return doc


def papers() -> dict[str, tuple[dict[str, Any], str | None]]:
    """name -> (the sealed document, the mark across the page)."""
    return {"base": (S.base(), None), "copy": (S.base(), "copy"), "void": (S.base(), "void"), "draft": (S.draft(), None), "revision": (S.revision(), None),
            "opening": (S.opening(), None), "silent": (S.missing_report(), None), "alone": (S.no_history(), None), "big": (S.big(), None),
            "water": (water(), None), "tou": (tou(), None), "rich": (rich(), None), "nothing": (nothing(), None)}


class Pen:
    """What services/bill_pdf_engine.render_fpdf2 needs of `fpdf.FPDF`, with nothing drawn: `asked` holds every call."""

    l_margin, page_break_trigger = 14, 277
    page = 1

    def __init__(self, **kw: Any) -> None:
        self.asked: list[Any] = [("open", kw)]
        self.y = 14.0

    def __setattr__(self, name: str, value: Any) -> None:
        object.__setattr__(self, name, value)
        if name in ("text_mode",):
            self.asked.append((name, value))

    def __getattr__(self, name: str) -> Any:
        if name.startswith("__"):
            raise AttributeError(name)

        def call(*a: Any, **kw: Any) -> None:
            files = {k: Path(v).name for k, v in kw.items() if k == "fname"}
            self.asked.append((name, a, {**kw, **files}))
        return call

    def page_no(self) -> int:
        return self.page

    def get_y(self) -> float:
        return self.y

    def set_y(self, y: float) -> None:
        self.asked.append(("set_y", y))

    def set_xy(self, x: float, y: float) -> None:
        self.y = y
        self.asked.append(("set_xy", round(x, 3), round(y, 3)))

    c_margin = 1.0

    def get_string_width(self, text: str) -> float:
        return 2.0 * len(text)

    def ln(self, h: float = 0) -> None:
        self.y += h

    def add_page(self) -> None:
        self.page, self.y = self.page + 1, 14.0
        self.asked.append(("add_page",))
        self.header()
        self.footer()

    def multi_cell(self, w: float, h: float, text: str, dry_run: bool = False, **kw: Any) -> Any:
        self.asked.append(("multi_cell", round(w, 3), h, text, dry_run, kw))
        if dry_run:
            return [text]
        if kw.get("new_y") == "NEXT":
            self.y += h * (text.count("\n") + 1)
        return None

    def output(self) -> bytes:
        Pen.last = copy.deepcopy(self.asked)
        return b"%PDF-asked"

    def _inside(self, *a: Any, **kw: Any) -> Any:
        self.asked.append(("inside", a, kw))
        return contextlib.nullcontext()

    local_context = rotation = _inside
    last: list[Any] = []


def drawn_plain(render: Any, model: Any, monkeypatch: Any) -> list[Any]:
    """The calls of the plain layout for `model`."""
    monkeypatch.setitem(sys.modules, "fpdf", types.SimpleNamespace(FPDF=Pen))
    assert render(model, None) == b"%PDF-asked"
    return Pen.last
