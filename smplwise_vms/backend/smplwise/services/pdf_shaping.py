"""The text shaping settings of a Hebrew page of the fallback PDF engine (fpdf2 + HarfBuzz), one place for every report.

The script is deliberately not named: a Hebrew line also holds Latin names, and HarfBuzz shapes a run in the native direction of the script
it is told. With "hebr" for every run it turned "Lift" around, joined the "fi" of "tfiL" and turned it back, and the paper said "Lfit".
Without it each run is shaped as what it is (Hebrew, Latin, Arabic); the direction of the page and of each run comes from fpdf2."""
from __future__ import annotations

from typing import Any

HEBREW: dict[str, Any] = {"use_shaping_engine": True, "direction": "rtl", "language": "heb"}
ENGLISH: dict[str, Any] = {"use_shaping_engine": True, "direction": "ltr", "language": "eng"}  # BILL-PDF-ENGLISH-2810: a page that is read from the left
