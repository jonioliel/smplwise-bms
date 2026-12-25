"""BASE-IMAGE-2820: the comparison of the two bases on a full database really fails when the new one costs more, when something was not measured, and
when an answer differs. The bases themselves run on the test server only (scripts/addon_image/base_image_site.py)."""
from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "scripts" / "addon_image" / "base_image_site.py"


@pytest.fixture(scope="module")
def site() -> Any:
    spec = importlib.util.spec_from_file_location("base_image_site", SCRIPT)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def rounds(start: float = 10.0, rest: float = 200.0, peak: float = 400.0, export: float = 60.0, n: int = 3) -> list[dict[str, Any]]:
    return [{"start_s": start, "rest_mb": rest, "peak_mb": peak, "export_mb": export} for _ in range(n)]


def test_within_the_limits_nothing_fails(site: Any) -> None:
    said, bad = site.cost_findings(rounds(), rounds(12.0, 230.0, 460.0), 15, 20)
    assert len(said) == 4 and bad == []


@pytest.mark.parametrize(("new", "what"), [(rounds(start=12.5), "seconds"), (rounds(rest=231.0), "at rest"), (rounds(peak=461.0), "bills are drawn"), (rounds(export=70.0), "video export")])
def test_more_than_the_limit_fails(site: Any, new: list[dict[str, Any]], what: str) -> None:
    _, bad = site.cost_findings(rounds(), new, 15, 20)
    assert len(bad) == 1 and what in bad[0]


def test_what_was_not_measured_fails(site: Any) -> None:
    assert len(site.cost_findings([], [], 15, 20)[1]) == 4
    assert len(site.cost_findings(rounds(), [*rounds(n=2), {"start_s": 10.0, "rest_mb": None, "peak_mb": 400.0, "export_mb": 60.0}], 15, 20)[1]) == 1


def test_one_slow_round_does_not_decide_and_a_part_of_a_second_does_not_fail(site: Any) -> None:
    assert site.cost_findings(rounds(), [*rounds(n=2), *rounds(start=60.0, n=1)], 15, 20)[1] == []
    assert site.cost_findings(rounds(start=2.0), rounds(start=2.9), 15, 20)[1] == []


def test_an_answer_that_differs_is_named(site: Any) -> None:
    a = {"bills": {"x": {"total": "10.00", "lines": [1, 2]}}}
    assert site.unlike(a, {"bills": {"x": {"total": "10.00", "lines": [1, 2]}}}) == []
    assert site.unlike(a, {"bills": {"x": {"total": "10.01", "lines": [1, 2]}}}) == ["/bills/x/total: 10.00 | 10.01"]
    assert site.unlike(a, {"bills": {}}) and site.unlike(a, {"bills": {"x": {"total": "10.00", "lines": [1]}}})


def test_a_broken_database_is_a_finding(site: Any) -> None:
    whole = {"integrity": "ok", "fk": 0}
    assert site.broken({"a.db": whole}) == []
    assert len(site.broken({"a.db": whole, "b.db": {"integrity": "malformed", "fk": 0}, "c.db": {"integrity": "ok", "fk": 2}})) == 2


def test_the_limits_that_were_decided_are_the_defaults_and_the_comparison_calls_it() -> None:
    text = SCRIPT.read_text(encoding="utf-8")
    assert '"--max-memory", type=float, default=15' in text and '"--max-start", type=float, default=20' in text
    assert "base_image_site.py" in (SCRIPT.parent / "base_image_compare.sh").read_text(encoding="utf-8")
