"""TENANTS-CORE-2690: the cells of every file Tenant Relations writes (CSV or spreadsheet).

A row that writes a file of the module - the building file, a privacy export - passes every value through `cell()` (or a whole row
through `row()`) and never writes a raw value; tests/test_tenants_core_2690.py fails on a module of the package that writes a CSV or a
spreadsheet without importing this one.

A value that starts like a spreadsheet formula - `=`, `+`, `-`, `@`, a tab or a carriage return, their full-width forms, also after
leading spaces or invisible format characters - gets a leading apostrophe, so a spreadsheet shows it as text and never evaluates it
(a resident's name or note is typed by people outside the management). Numbers stay numbers, None is an empty cell, a boolean is
`true` / `false`. The guard is the product's shared one (services/tickets/text_hygiene.csv_cell); the csv module's quoting does the
rest (separators, quotes, line breaks).
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from ..tickets.text_hygiene import csv_cell


def cell(value: Any) -> Any:
    """One cell, safe to open in a spreadsheet."""
    return csv_cell(value)


def row(values: Iterable[Any]) -> list[Any]:
    """A row of cells, each through `cell()`."""
    return [csv_cell(v) for v in values]
