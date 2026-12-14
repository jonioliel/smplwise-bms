"""MONTHLY-REPORT-EMAIL-2650: the small charts of the monthly building report (WeasyPrint draws inline SVG; the fallback engine draws none).

The house rules of the bill PDF's chart (services/bill_pdf_html.chart_svg) apply: only digits and Latin inside the SVG (every Hebrew word is
HTML around it), time runs left to right in both languages (as every chart in the product), readable in black and white (the bars differ
by value, the reference line by its dash), and no chart at all when there is nothing to draw - never an empty frame. Every value is a
number the model already holds; the SVG is escaped text built here, never markup from the data."""
from __future__ import annotations

import html
from typing import Any

E = html.escape
INK, MUTED, RULE, ACCENT, SOFT, BAD = "#1d2433", "#5b6a85", "#c9d1de", "#1677ff", "#bcd4fb", "#b3261e"


def _fmt(v: float) -> str:
    if v >= 100:
        return f"{v:,.0f}"
    if v >= 10:
        return f"{v:.0f}"
    return f"{v:.1f}".rstrip("0").rstrip(".") or "0"


def daily_columns(points: list[dict[str, Any]], key: str, *, label: str = "daily") -> str:
    """One column per local day of the month (missing day = no column, a short tick on the base line), the month's average as a dashed
    line, day numbers 1, 5, 10, 15, 20, 25 and the last day under the axis, the highest day's value over its column."""
    vals = [(i, p.get(key)) for i, p in enumerate(points)]
    have = [(i, float(v)) for i, v in vals if v is not None and v >= 0]
    if len(have) < 2:
        return ""
    width, height, top, bottom, side = 680, 118, 16, 18, 6
    n = len(points)
    slot = (width - 2 * side) / n
    bw = max(2.0, min(slot * 0.7, 18.0))
    base = height - bottom
    vmax = max(v for _, v in have) or 1.0
    plot = height - top - bottom
    avg = sum(v for _, v in have) / len(have)
    peak = max(have, key=lambda x: x[1])[0]
    parts = [f'<svg class="chart" xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" '
             f'aria-label="{E(label)}"><title>{E(label)}</title>',
             f'<line x1="{side}" x2="{width - side}" y1="{base}" y2="{base}" stroke="{RULE}" stroke-width="1"/>']
    for i, v in vals:
        cx = side + slot * (i + 0.5)
        if v is None or v < 0:
            parts.append(f'<line x1="{cx:.1f}" x2="{cx:.1f}" y1="{base}" y2="{base + 3}" stroke="{RULE}" stroke-width="1"/>')
            continue
        h = max(0.8, float(v) / vmax * plot)
        fill = ACCENT if i == peak else SOFT
        parts.append(f'<rect x="{cx - bw / 2:.1f}" y="{base - h:.1f}" width="{bw:.1f}" height="{h:.1f}" fill="{fill}"/>')
        if i == peak:
            parts.append(f'<text x="{cx:.1f}" y="{max(10.0, base - h - 4):.1f}" text-anchor="middle" font-family="HeeboLa" font-size="9" '
                         f'font-weight="700" fill="{INK}">{E(_fmt(float(v)))}</text>')
    ya = base - avg / vmax * plot
    parts.append(f'<line x1="{side}" x2="{width - side}" y1="{ya:.1f}" y2="{ya:.1f}" stroke="{INK}" stroke-width="0.8" stroke-dasharray="4 3"/>')
    marks = sorted({0, 4, 9, 14, 19, 24, n - 1})
    for i in marks:
        if 0 <= i < n:
            cx = side + slot * (i + 0.5)
            parts.append(f'<text x="{cx:.1f}" y="{height - 5}" text-anchor="middle" font-family="HeeboLa" font-size="8.5" fill="{MUTED}">{i + 1}</text>')
    parts.append("</svg>")
    return "".join(parts)


def availability_strip(pct: float) -> str:
    """A thin 0-100 % meter for one row of the availability table (red below 99 %, ink otherwise). Digits stay in the HTML cell."""
    p = max(0.0, min(100.0, float(pct)))
    w = 90
    fill = BAD if p < 99 else INK
    return (f'<svg class="strip" xmlns="http://www.w3.org/2000/svg" width="{w}" height="6" viewBox="0 0 {w} 6" aria-hidden="true">'
            f'<rect x="0" y="0" width="{w}" height="6" fill="#eef1f6"/><rect x="0" y="0" width="{p / 100 * w:.1f}" height="6" fill="{fill}"/></svg>')
