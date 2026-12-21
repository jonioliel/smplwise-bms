"""HEALTH-SUPPORT-DOC-RULE-2760 (RELEASE-2750-TRAIN section 9, question 2).

The support window's document shows the health checks of an allow-list (`support_technical.CHECKS` and `CHECK_PREFIXES`). One rule, derived
from that list and from nothing else: a check the document does not show is not counted in the document's overall status either - a
warning with no cause on the page would be a riddle. The system's own health screen is untouched: every check still shows and counts.

The sweep reads every check id the health report can produce (the first argument of each `_check(...)` call of services/health_report.py),
so a check added later outside the allow-list is caught here without anybody touching a second list.
"""
from __future__ import annotations

import ast
import inspect
from pathlib import Path

import pytest

from smplwise.db import Database
from smplwise.services import health_report, support_technical


def _registered_ids() -> tuple[set[str], set[str]]:
    """(literal ids, prefixes of f-string ids) of every `_check(<id>, ...)` call in services/health_report.py."""
    tree = ast.parse(Path(inspect.getsourcefile(health_report)).read_text(encoding="utf-8"))
    literal: set[str] = set()
    prefixes: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "_check" and node.args:
            first = node.args[0]
            if isinstance(first, ast.Constant) and isinstance(first.value, str):
                literal.add(first.value)
            elif isinstance(first, ast.JoinedStr) and first.values and isinstance(first.values[0], ast.Constant):
                prefixes.add(first.values[0].value)
    return literal, prefixes


def _all_ids() -> list[str]:
    literal, prefixes = _registered_ids()
    return sorted(literal | {f"{p}x1" for p in prefixes})


def _check(cid: str, status: str) -> dict:
    return {"id": cid, "label": cid, "status": status, "level": "error" if status == "error" else "warning" if status == "warn" else "ok",
            "detail": "", "meta": {}}


def _report(*checks: dict) -> dict:
    status = "error" if any(c["status"] == "error" for c in checks) else "warn" if any(c["status"] == "warn" for c in checks) else "ok"
    return {"status": status, "level": {"ok": "ok", "warn": "warning", "error": "error"}[status], "version": "t", "mode": "full", "uptime_s": 1,
            "checked_at": "2026-12-21T00:00:00Z", "checks": list(checks)}


@pytest.fixture()
def conn(client, settings):
    with Database(settings.db_path).connection(mode="read") as c:
        yield c


def test_the_sweep_sees_the_registered_checks():
    """The sweep is not empty and knows the ones the owner's question names (a refactor that hides the calls from it fails here)."""
    ids = set(_all_ids())
    assert len(ids) >= 30, ids
    assert {"step_up_methods", "tenants_pair_holds", "public_origin", "tenants_privacy", "tenants_gate", "storage", "db"} <= ids
    assert any(i.startswith("recorder_api_") for i in ids) and any(i.startswith("recorder_time_") for i in ids)


@pytest.mark.parametrize("cid", _all_ids())
def test_a_check_is_counted_in_the_document_exactly_when_the_document_shows_it(cid, settings, conn):
    shown = support_technical.is_shown(cid)
    for status in ("warn", "error"):
        doc = support_technical.build(settings, conn, _report(_check("db", "ok"), _check(cid, status)), "he")
        in_doc = cid in {c["id"] for c in doc["checks"]}
        assert in_doc == shown, (cid, "the list that is shown and the rule disagree")
        assert doc["status"] == (status if shown else "ok"), (cid, status, doc["status"])
        assert doc["level"] == {"ok": "ok", "warn": "warning", "error": "error"}[doc["status"]], (cid, doc["level"])
        # never a riddle: a document that is not ok has a shown check that is not ok
        if doc["status"] != "ok":
            assert any(c["status"] != "ok" for c in doc["checks"]), cid


def test_a_check_outside_the_list_that_nobody_registered_yet_follows_the_same_rule(settings, conn):
    """A check added to the product later is not shown until somebody adds it to the allow-list - and not counted either."""
    doc = support_technical.build(settings, conn, _report(_check("db", "ok"), _check("brand_new_check", "error")), "he")
    assert doc["status"] == "ok" and "brand_new_check" not in {c["id"] for c in doc["checks"]}


def test_the_shown_checks_still_count_together_with_hidden_ones(settings, conn):
    doc = support_technical.build(settings, conn, _report(_check("storage", "warn"), _check("tenants_pair_holds", "error"),
                                                          _check("recorder_api_nvr1", "ok")), "he")
    assert (doc["status"], doc["level"]) == ("warn", "warning")
    assert {c["id"] for c in doc["checks"]} == {"storage", "recorder_api_nvr1"}


def test_the_health_screen_is_untouched_every_check_shows_and_counts(settings, conn, monkeypatch):
    hidden = _check("tenants_pair_holds", "warn")
    monkeypatch.setattr(health_report, "tenants_pair_holds_check", lambda *_a, **_k: hidden)
    report = health_report.build(settings, conn, probe=False)
    assert hidden in report["checks"], "the system's own report still carries the check"
    assert health_report._worst([hidden]) == "warn"
    quiet = [dict(c, status="ok", level="ok") for c in report["checks"] if c is not hidden]
    mixed = _report(*quiet, hidden)
    assert mixed["status"] == "warn", "in the report's own status the check counts"
    assert support_technical.build(settings, conn, mixed, "he")["status"] == "ok", "in the support document it does not"


def test_the_document_does_not_say_how_many_checks_were_left_out(settings, conn):
    """Question 2 of the change document: a count of the left-out checks would say which optional modules the site uses. Not added."""
    doc = support_technical.build(settings, conn, _report(_check("db", "ok"), _check("tenants_gate", "error")), "he")
    assert set(doc) == {"status", "level", "version", "mode", "uptime_s", "checked_at", "checks", "recorders", "cameras"}


def test_the_second_list_is_gone_from_the_support_document():
    assert not hasattr(support_technical, "LOCAL_ONLY_CHECKS")
    from smplwise.services import support_technical as st

    assert "LOCAL_ONLY_CHECKS" not in inspect.getsource(st)
