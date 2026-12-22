"""MONTHLY-REPORT-EMAIL-2650: the printed layout of the monthly building report (WeasyPrint HTML; the fallback engine prints plain lines).

Page 1 is the cover: the SmplWise mark (and the installer's name while the white label is on), the building's name, the report's title and
month, the local date range and zone, up to six figures of the month, the contents with the page each section starts on
(`target-counter`), and the sections left out with the reason in words. Every later page carries a running band (building · title ·
month) and "page X of Y". Sections flow one after another (no forced page per section - a short section never wastes a sheet); a heading
never ends a page, a figure row or a chart is never split.

Look: the product's report look (services/bill_pdf_html.py, services/site_handover_pdf.py): Heebo bundled fonts only, ink #1d2433, muted
#5b6a85, hairlines #e3e8f0 / #d5dbe6, the accent #1677ff only on the chart's highest day and the cover's month. Numbers are isolated
left-to-right inside Hebrew lines; time in charts runs left to right (building_report_charts.py). No Home Assistant name anywhere.

A section the layout does not know (another branch's, e.g. the recording-proof section) is printed by building_report.section_html,
and `model["title_key"]` (a certificate built on the same model) replaces the report's title."""
from __future__ import annotations

import datetime as dt
import html
import re
from typing import Any

from . import building_report as br
from . import building_report_charts as charts
from . import building_report_extra as extra
from .bill_pdf_html import ASSET_SCHEME, BRAND_URL
from .timeutil import zone

E = html.escape
FIGURES = 6
# the cover's figures, most telling first; a section that is not in the report gives none
FIGURE_ORDER = ("tickets", "energy", "water", "incidents", "uptime", "costs", "elevators", "temperature", "generator", "doors", "cameras", "waste")


def _css_text(text: str) -> str:
    return text.replace("\\", "").replace('"', "").replace("\n", " ")


def css(lang: str) -> str:
    L = br.LABELS[lang]
    fonts = "".join(f'@font-face {{ font-family: {fam}; src: url("{ASSET_SCHEME}{f}-{w}.ttf"); font-weight: {w}; }}\n'
                    for fam, f in (("HeeboHe", "Heebo-he"), ("HeeboLa", "Heebo-la"), ("NotoCy", "NotoSans-cy"), ("NotoAr", "NotoSansArabic-ar")) for w in (400, 700))
    before, _, rest = L["page_of"].partition("{n}")
    middle, _, after = rest.partition("{total}")
    page_of = f'"{_css_text(before)}" counter(page) "{_css_text(middle)}" counter(pages) "{_css_text(after)}"'
    return fonts + f"""
@page {{ size: A4; margin: 24mm 16mm 18mm;
  @top-center {{ content: element(band); width: 100%; vertical-align: bottom; padding-bottom: 5mm; }}
  @bottom-center {{ content: {page_of}; font: 8pt HeeboHe, HeeboLa; color: #5b6a85; }} }}
@page :first {{ margin: 16mm 16mm 18mm; @top-center {{ content: none; }} }}
html {{ font-family: HeeboHe, HeeboLa, NotoCy, NotoAr; font-size: 9.5pt; line-height: 1.4; color: #1d2433; }}
body {{ margin: 0; }}
.n {{ direction: ltr; unicode-bidi: isolate; white-space: nowrap; font-variant-numeric: tabular-nums; }}
.band {{ position: running(band); display: flex; justify-content: space-between; align-items: baseline; font-size: 8pt; color: #5b6a85;
  border-bottom: 0.6pt solid #d5dbe6; padding-bottom: 2.5pt; }}
.band b {{ color: #1d2433; font-weight: 700; }}
/* the cover */
.cover {{ break-after: page; }}
.cv-top {{ display: flex; justify-content: space-between; align-items: center; }}
.cv-top img {{ display: block; height: 8mm; width: auto; }}
.inst {{ font-size: 8.5pt; color: #5b6a85; }}
.cv-title {{ margin: 20mm 0 0; padding-bottom: 7mm; border-bottom: 1.5pt solid #1d2433; }}
.cv-title h1 {{ margin: 0; font-size: 27pt; line-height: 1.15; font-weight: 700; letter-spacing: -0.01em; }}
.cv-sub {{ margin: 3mm 0 0; font-size: 14pt; font-weight: 700; }}
.cv-sub .mo {{ color: #1677ff; }}
.cv-range {{ margin: 1.5mm 0 0; font-size: 9pt; color: #5b6a85; }}
.cv-h {{ font-size: 10.5pt; font-weight: 700; margin: 9mm 0 2.5mm; }}
.figs {{ display: flex; flex-wrap: wrap; column-gap: 6mm; row-gap: 4mm; }}
.fig {{ width: 54mm; border-top: 0.6pt solid #d5dbe6; padding-top: 2mm; }}
.fig b {{ display: block; font-size: 19pt; line-height: 1.1; font-weight: 700; }}
.fig > span {{ display: block; font-size: 8.5pt; color: #1d2433; margin-top: 0.8mm; }}
.fig em {{ display: block; font-style: normal; font-size: 7.5pt; color: #5b6a85; margin-top: 0.4mm; }}
.toc, .om {{ width: 100%; border-collapse: collapse; font-size: 9.5pt; }}
.toc td, .om td {{ padding: 1.6mm 0; border-bottom: 0.5pt solid #e3e8f0; }}
.toc a {{ color: #1d2433; text-decoration: none; }}
.toc td.pg {{ text-align: end; width: 12mm; color: #5b6a85; }}
.toc {{ table-layout: fixed; }} .toc td.gap {{ width: 8mm; border-bottom: 0; }}
.toc td.pg a::after {{ content: target-counter(attr(href), page); }}
.om td {{ color: #5b6a85; }} .om td.k {{ color: #1d2433; width: 45%; }}
.cv-foot {{ margin-top: 9mm; font-size: 7pt; color: #8a94a8; }}
/* the sections */
section.s {{ margin: 0 0 9mm; }}
h2 {{ font-size: 13pt; font-weight: 700; margin: 0 0 3mm; padding-bottom: 1.5mm; border-bottom: 0.6pt solid #d5dbe6; break-after: avoid; }}
h3, h3.sub {{ font-size: 9pt; font-weight: 700; color: #5b6a85; margin: 4mm 0 1.5mm; break-after: avoid; }}
.sub {{ color: #5b6a85; font-size: 8.5pt; }}
.nothing {{ margin-top: 6mm; break-inside: avoid; }}
.lede {{ margin: 0 0 3mm; font-size: 9.5pt; }}
.kpis {{ display: flex; gap: 5mm; margin: 0 0 4mm; break-inside: avoid; }}
.kpis div {{ flex: 1; border-top: 0.6pt solid #d5dbe6; padding-top: 1.5mm; }}
.kpis div > span {{ display: block; color: #5b6a85; font-size: 7.5pt; }}
.kpis b {{ display: block; font-size: 14pt; font-weight: 700; text-align: start; }}
.chart-box {{ break-inside: avoid; margin: 0 0 4mm; }}
.chart-box .cap {{ font-size: 7.5pt; color: #5b6a85; margin-bottom: 1mm; }}
svg.chart {{ display: block; width: 100%; height: auto; direction: ltr; }}
table {{ width: 100%; border-collapse: collapse; font-size: 8.5pt; }} tr {{ break-inside: avoid; }} thead {{ display: table-header-group; }}
th, td {{ border-bottom: 0.5pt solid #e3e8f0; padding: 1.3mm 1.2mm; text-align: start; vertical-align: middle; }}
th {{ color: #5b6a85; font-weight: 700; font-size: 7.5pt; border-bottom-color: #d5dbe6; }}
.sum td {{ padding: 2mm 1.2mm; font-size: 9.5pt; }} .sum td.k {{ font-weight: 700; width: 32%; }}
.strip {{ display: inline-block; vertical-align: middle; margin-inline-end: 2mm; }}
.bad {{ color: #b3261e; }} .ok {{ color: #1f7a45; }}
.note {{ font-size: 7.5pt; color: #5b6a85; margin-top: 1.5mm; }}
"""


def _date(ts: float, tz: Any) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).astimezone(tz).strftime("%d.%m.%Y")


def _n(v: Any) -> str:
    return f'<span class="n">{E(extra._num(v))}</span>'


_HEB = re.compile(r"[\u0590-\u05ff]")
_NUM = re.compile(r"(?<![\w#&;])([+\-\u2212]?[\u20aa$\u20ac]?\d[\d,.]*%?)")


def _t(text: Any) -> str:
    """Escaped text whose numbers are isolated left to right: inside a Hebrew line "+3.6%" would print as "3.6%+" without it."""
    return _NUM.sub(r'<span class="n">\1</span>', E(str(text)))


def _v(value: Any) -> str:
    """A figure's value: a bare number (also "21 / 24", "99.86%") is one left-to-right unit; a number with a Hebrew unit keeps the line's
    direction ("25,730 קוט״ש" reads number first) and only its numbers are isolated."""
    text = str(value)
    return _t(text) if _HEB.search(text) else f'<span class="n">{E(text)}</span>'


def _figure(s: str, d: dict[str, Any], lang: str) -> tuple[str, str, str] | None:
    """(value, label, small line) of one section for the cover, or None when the section has no single telling number."""
    L = br.LABELS[lang]

    def change(pct: Any) -> str:
        return "" if pct is None else f'{pct:+.1f}% · {L["prev"]}'

    if s == "tickets":
        return extra._num(d["open_end"]), L["open_end"], f'{L["opened"]} {d["opened"]} · {L["closed"]} {d["closed"]}'
    if s == "energy" and d.get("available"):
        return "—" if d["total_kwh"] is None else f'{extra._num(d["total_kwh"])} {L["kwh"]}', L["energy"], change(d.get("change_pct"))
    if s == "water" and d.get("available"):
        return f'{extra._num(d["total_m3"])} {L["m3"]}', L["water"], change(d.get("change_pct"))
    if s == "incidents":
        ack = d.get("median_ack_min")
        return extra._num(d["opened"]), f'{L["incidents"]} · {L["inc_opened"]}', ("" if ack is None else f'{L["inc_ack"]} {br.dur_text(ack, lang)}')
    if s == "uptime" and d["cameras"]:
        return extra.pct_text(d["avg_pct"]), L["up_avg"], f'{L["up_outages"]} {d["outages"]}'
    if s == "costs" and d["totals"]:
        t = d["totals"][0]
        return extra.money(t["approved_minor"], t["currency"]), L["cost_approved"], f'{L["cost_pending"]} {extra.money(t["pending_minor"], t["currency"])}'
    if s == "elevators":
        return br.dur_text(d["down_min"], lang), f'{L["elevators"]} · {L["out_min"]}', ""
    if s == "temperature":
        return extra._num(d["alarms"]), f'{L["temperature"]} · {L["alarms"]}', f'{L["excursion"]} {br.dur_text(d["out_min"], lang)}'
    if s == "generator":
        runs = d.get("runs")
        if runs is not None:
            return extra._num(runs["runs"]), f'{L["generator"]} · {L["runs"]}', f'{L["run_hours"]} {extra._num(runs["hours"])}'
        return extra._num(d["total"]), f'{L["generator"]} · {L["alerts"]}', ""
    if s == "doors" and d.get("has_history") is not False:
        return extra._num(d["total"]["unexplained"]), L["doors"], f'{L["openings"]} {d["total"]["openings"]}'
    if s == "cameras":
        return extra._num(d["events"]), L["cameras"], f'{L["minutes"]} {d["minutes"]}'
    if s == "waste" and d.get("has_history") is not False:
        return extra._num(d["minutes"]["empty_room"] + d["minutes"]["after_hours"]), L["waste"], f'{L["min_u"]} · {L["anomalies"]} {d["anomalies"]}'
    return None


def _cover(model: dict[str, Any], L: dict[str, str], lang: str, title: str) -> str:
    tz = zone(model["zone"])
    site = model.get("site") or {}
    name = (site.get("name") or "").strip()
    month = extra.month_name(model["month"], lang)
    last = max(model["from"], model["to"] - 1)
    rng = f'{_date(model["from"], tz)} – {_date(last, tz)}'
    inst = f'<span class="inst">{E(site["installer"])}</span>' if site.get("installer") else ""
    head = f'<div class="cv-top"><img src="{BRAND_URL}" alt="SmplWise">{inst}</div>'
    if name:
        block = (f'<h1>{E(name)}</h1><p class="cv-sub">{E(title)} · <span class="mo">{E(month)}</span></p>')
    else:
        block = f'<h1>{E(title)}</h1><p class="cv-sub"><span class="mo">{E(month)}</span></p>'
    block += f'<p class="cv-range">{E(L["cover_period"])}: <span class="n">{E(rng)}</span> · {E(L["zone"])} <span class="n">{E(model["zone"])}</span></p>'
    parts = [head, f'<div class="cv-title">{block}</div>']
    figs = []
    for s in FIGURE_ORDER:
        d = model["data"].get(s)
        if s in model["sections"] and d is not None:
            f = _figure(s, d, lang)
            if f:
                figs.append(f'<div class="fig"><b>{_v(f[0])}</b><span>{E(f[1])}</span>' + (f'<em>{_t(f[2])}</em>' if f[2] else "") + "</div>")
        if len(figs) >= FIGURES:
            break
    if figs:
        parts.append(f'<h2 class="cv-h">{E(L["highlights"])}</h2><div class="figs">{"".join(figs)}</div>')
    if model["sections"]:
        cells = [f'<td><a href="#s-{E(s)}">{E(L.get(s, s))}</a></td><td class="pg"><a href="#s-{E(s)}"></a></td>' for s in model["sections"]]
        half = (len(cells) + 1) // 2  # two columns read top to bottom: the first half, then the second
        rows = "".join("<tr>" + cells[i] + '<td class="gap"></td>' + (cells[i + half] if i + half < len(cells) else '<td></td><td class="pg"></td>') + "</tr>"
                       for i in range(half))
        parts.append(f'<h2 class="cv-h">{E(L["contents"])}</h2><table class="toc">{rows}</table>')
    listed = br.listed_omitted(model)  # owner 13.12: an empty section gets no row here; it is named once at the end of the report
    if listed:
        rows = "".join(f'<tr><td class="k">{E(L.get(o["section"], o["section"]))}</td><td>{E(L.get("why_" + o["reason"], o["reason"]))}</td></tr>'
                       for o in listed)
        parts.append(f'<h2 class="cv-h">{E(L["omitted_title"])}</h2><table class="om">{rows}</table>')
    gen = dt.datetime.fromtimestamp(model["generated"], dt.timezone.utc)
    parts.append(f'<p class="cv-foot">{E(L["site"])} · {E(L["cover_prepared"])} <span class="n">{gen.astimezone(tz):%d.%m.%Y %H:%M}</span> · '
                 f'<span class="n">{gen:%Y-%m-%dT%H:%M:%SZ}</span> · {E(L["digest"])} <span class="n">sha256 {E(model["digest"][:16])}</span></p>')
    return f'<section class="cover" data-section="cover">{"".join(parts)}</section>'


def _chart(points: list[dict[str, Any]] | None, key: str, caption: str) -> str:
    svg = charts.daily_columns(points or [], key, label=key)
    return f'<div class="chart-box"><div class="cap">{E(caption)}</div>{svg}</div>' if svg else ""


def _kpis(items: list[tuple[str, str]]) -> str:
    return '<div class="kpis">' + "".join(f"<div><span>{E(k)}</span><b>{_v(v)}</b></div>" for k, v in items) + "</div>"


def _table(head: list[str], rows: list[list[str]]) -> str:
    th = "".join(f"<th>{E(h)}</th>" for h in head)
    body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f"<table><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table>"


def _below(t: dict[str, Any] | None, lang: str) -> str:
    """What the units measured and the difference from the meter at the top, under the total of the month; '' without one."""
    if not t or t.get("of") != "main" or t.get("units") is None or t.get("gap") is None:
        return ""
    gap = round(t["total"]) - round(t["units"])
    words = {"he": "נמדד ביחידות {n} קוט״ש, הפרש {g} קוט״ש" if gap >= 0 else "נמדד ביחידות {n} קוט״ש, {g} קוט״ש יותר מהמונה הראשי",
             "en": "Measured in the units {n} kWh, difference {g} kWh" if gap >= 0 else "Measured in the units {n} kWh, {g} kWh more than the main meter"}[lang]
    return f'<p class="sub" data-below>{E(words.format(n=extra._num(round(t["units"])), g=extra._num(abs(gap))))}</p>'


def body_of(s: str, d: dict[str, Any], lang: str) -> str:
    """The body of one section: the 2.64.0 sections and the charted ones here, every other section as building_report prints it."""
    L = br.LABELS[lang]
    avg = L["avg_line"]
    if s == "energy" and d.get("available"):
        ch = "—" if d["change_pct"] is None else f'{d["change_pct"]:+.1f}%'
        total = "—" if d["total_kwh"] is None else f'{extra._num(d["total_kwh"])} {L["kwh"]}'
        out = _kpis([(L["total"], total), (L["prev"], extra._num(d["prev_total_kwh"])), (L["change"], ch)]) + _below(d.get("totals"), lang) + br.no_total(d, lang)
        out += _chart(d.get("daily"), "kwh", f'{L["daily_kwh"]} · {avg}')
        return out + _table([L["meter"], L["kwh"], L["prev"], L["last_year"], L["coverage"]],
                            [[E(m["name"]), _n(m["kwh"]), _n(m["prev_kwh"]), _n(m["last_year_kwh"]), f'<span class="n">{m["coverage"]}%</span>'] for m in d["meters"]])
    if s == "water":
        out = ""
        if d.get("available"):
            ch = "—" if d["change_pct"] is None else f'{d["change_pct"]:+.1f}%'
            out += _kpis([(L["total"], f'{extra._num(d["total_m3"])} {L["m3"]}'), (L["prev"], extra._num(d["prev_total_m3"])), (L["change"], ch),
                          (L["water_alerts"], extra._num(d["alerts"]))])
            out += _chart(d.get("daily"), "m3", f'{L["daily_m3"]} · {avg}')
            out += _table([L["water_meter"], L["m3"], L["prev"], L["last_year"], L["coverage"]],
                          [[E(m["name"]), _n(m["m3"]), _n(m["prev_m3"]), _n(m["last_year_m3"]), f'<span class="n">{m["coverage"]}%</span>'] for m in d["meters"]])
        else:
            out += _kpis([(L["water_alerts"], extra._num(d["alerts"])), (L["alarms"], extra._num(d["alarms"]))])
        if d.get("alert_kinds"):
            out += f'<h3>{E(L["water_alerts"])}</h3>' + _table([L["kind"], L["count"]], [[E(L.get("wk_" + k["kind"], L["k_other"])), _n(k["count"])] for k in d["alert_kinds"]])
        return out
    if s == "incidents":
        dur = (lambda v: "—" if v is None else br.dur_text(v, lang))
        out = _kpis([(L["inc_opened"], extra._num(d["opened"])), (L["inc_closed"], extra._num(d["closed"])), (L["inc_open_end"], extra._num(d["open_end"])),
                     (L["inc_ack"], dur(d["median_ack_min"])), (L["inc_close"], dur(d["median_close_min"]))])
        if d["by_source"]:
            out += f'<h3>{E(L["inc_by_source"])}</h3>' + _table([L["source"], L["count"]], [[E(L.get("src_" + x["source"], L["k_other"])), _n(x["count"])] for x in d["by_source"]])
        if d["by_floor"]:
            out += f'<h3>{E(L["inc_by_floor"])}</h3>' + _table([L["floor"], L["count"]], [[E(x["name"] or L["whole_site"]), _n(x["count"])] for x in d["by_floor"]])
        return out
    if s == "costs":
        out = _table([L["currency"], L["cost_approved"], L["cost_pending"], L["cost_claims"], L["cost_tickets"]],
                     [[E(t["currency"]), f'<span class="n">{E(extra.money(t["approved_minor"], t["currency"]))}</span>',
                       f'<span class="n">{E(extra.money(t["pending_minor"], t["currency"]))}</span>', _n(t["claims"]), _n(t["tickets"])] for t in d["totals"]])
        split = [t for t in d["totals"] if any(t[k] for k in extra.COST_KINDS)]
        if split:  # review 8: never more than the approved amount; said so when a partial approval scaled it
            out += f'<h3>{E(L["cost_split_scaled"] if any(t.get("split_scaled") for t in split) else L["cost_split"])}</h3>' + _table(
                [L["currency"], L["k_labor"], L["k_parts"], L["k_travel"], L["k_other"]],
                [[E(t["currency"])] + [f'<span class="n">{E(extra.money(t[k], t["currency"]))}</span>' for k in extra.COST_KINDS] for t in split])
        if d["departments"]:
            out += f'<h3>{E(L["cost_by_department"])}</h3>' + _table(
                [L["department"], L["cost_approved"], L["cost_pending"], L["cost_claims"]],
                [[E(x["name"] or "—"), f'<span class="n">{E(extra.money(x["approved_minor"], x["currency"]))}</span>',
                  f'<span class="n">{E(extra.money(x["pending_minor"], x["currency"]))}</span>', _n(x["claims"])] for x in d["departments"]])
        return out
    if s == "uptime":
        out = (f'<p class="sub" data-measured="partial">{_t(extra.measured_note(d, lang))}</p>' if d.get("measured_from") else "")  # review 3
        if extra.hidden_note(d, lang):  # REPORT-MORE-2670: cameras a deny takes away - how many, never which
            out += f'<p class="sub" data-hidden>{E(extra.hidden_note(d, lang))}</p>'
        out += _kpis([(L["up_avg"], extra.pct_text(d["avg_pct"])), (L["up_full"], f'{d["full"]} / {d["cameras"]}'),
                      (L["up_outages"], extra._num(d["outages"])), (L["up_down_all"], br.dur_text(d["down_min"], lang))])
        if extra.all_up(d):  # review F4: no outage in the month, not a percentage rounded to 100
            out += f'<p class="lede ok">{E(extra.all_up_text(d, lang))}</p>'
        if d["lowest"]:
            out += f'<h3>{E(L["up_lowest"])}</h3>' + _table(
                [L["camera"], L["availability"], L["up_outages"], L["up_down"]],
                [[E(c["name"]), charts.availability_strip(c["pct"]) + f'<span class="n">{E(extra.pct_text(c["pct"]))}</span>', _n(c["outages"]),
                  E(br.dur_text(c["down_min"], lang))] for c in d["lowest"]])
        if d["recorders"]:
            out += f'<h3>{E(L["up_recorders"])}</h3>' + _table(
                [L["recorder_name"], L["availability"], L["up_outages"], L["up_down"]],
                [[E(r["name"]), charts.availability_strip(r["pct"]) + f'<span class="n">{E(extra.pct_text(r["pct"]))}</span>', _n(r["outages"]),
                  E(br.dur_text(r["down_min"], lang))] for r in d["recorders"]])
        old = extra.old_note(d, lang)  # review R1-1: rows of before 2.64.1 left out for the cameras this month
        return out + f'<p class="note">{E(extra.up_note(d, lang))}</p>' + (f'<p class="note" data-up-old>{E(old)}</p>' if old else "")
    if s == "cameras" and not d["events"]:  # REPORT-MORE-2670: with cameras not shown, of the cameras shown
        return ((f'<p class="sub" data-hidden>{E(extra.hidden_note(d, lang))}</p>' if d.get("hidden") else "")
                + f'<p class="lede ok">{E(L["no_camera_faults_shown" if d.get("hidden") else "no_camera_faults"])}</p>')
    if s == "temperature" and not d["alarms"] and not d["out_min"]:
        return f'<p class="lede ok">{E(L["temp_all_fine"])}</p>' + br.section_html(s, d, lang)
    return br.section_html(s, d, lang)


def html_of(model: dict[str, Any]) -> str:
    lang = model["lang"]
    L = br.LABELS[lang]
    title = L.get(model.get("title_key") or "title", L["title"])
    site = (model.get("site") or {}).get("name") or ""
    month = extra.month_name(model["month"], lang)
    band = (f'<div class="band"><span>{"<b>" + E(site) + "</b> · " if site else ""}{E(title)}</span>'
            f'<span>{E(month)}</span></div>')
    parts = [band, _cover(model, L, lang, title)]
    for s in model["sections"]:
        d = model["data"].get(s)
        if d is None:
            continue
        if s == "summary":
            rows = "".join(f'<tr><td class="k">{E(x["title"])}</td><td>{_t(x["text"])}</td></tr>' for x in d)
            body = f'<table class="sum">{rows}</table>'
        else:
            body = body_of(s, d, lang)
        parts.append(f'<section class="s" id="s-{E(s)}" data-section="{E(s)}"><h2>{E(L.get(s, s))}</h2>{body}</section>')
    quiet = br.nothing_line(model)
    if quiet:  # owner 13.12: the empty sections, named once in one short line at the very end
        parts.append(f'<p class="sub nothing" data-nothing>{E(quiet)}</p>')
    direction = "rtl" if lang == "he" else "ltr"
    return (f'<!doctype html><html lang="{lang}" dir="{direction}"><head><meta charset="utf-8"><title>{E(title)} · {E(month)}</title>'
            f'<style>{css(lang)}</style></head><body>{"".join(parts)}</body></html>')
