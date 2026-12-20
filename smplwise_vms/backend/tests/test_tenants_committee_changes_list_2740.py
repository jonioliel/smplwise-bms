"""RELEASE-2740-TRAIN, gate run tr2740r2: `GET /tenants/committee/changes` (routers/tenants_committee_items.py, row
TENANTS-COMMITTEE-SCHEDULES-2740) after its two gate findings were fixed - the listing's statement moved into
`services/tenants/router_store.py` (the router SQL ratchet, tests/test_router_sql_ratchet_2620.py; docs/changes/CR-ROUTER-SQL-2450.md:
same text, same arguments) and its unknown-state refusal answers the one field-error envelope (ADR-019: `details.fields`, the
error-contract ratchet scripts/error_contract_ratchet.json holds `tenants` at 0 legacy 422 sites).

Pinned here: newest first, the state filter, `before` paging, and an unknown state is a 422 that names the `state` field the canonical
way (no reader of the legacy `details.field` exists: the 2.75 schedule-values panel does not list the changes). Against the FAKE
scheduler of the schedules tests (tests/committee_items_world.py) - never a real system. Every name and number is invented."""
from __future__ import annotations

import datetime as dt

import pytest
from committee_items_world import build_world, teardown_world
from tenants_gate_world import API


@pytest.fixture()
def w(settings, monkeypatch):
    world = build_world(settings, monkeypatch)
    yield world
    teardown_world()


def _list(w, **params) -> tuple[int, dict]:
    r = w.c.get(f"{API}/tenants/committee/changes", params={"building_id": w.building, **params})
    return r.status_code, r.json()


def test_an_unknown_state_is_the_field_error_envelope_naming_state(w):
    status, body = _list(w, state="bogus")
    assert status == 422, body
    assert body["code"] == "invalid"
    assert body["details"]["fields"] == ["state"]
    assert "field" not in body["details"], "the legacy key is gone (ADR-019 Step 1; nothing reads it)"


def test_the_listing_is_newest_first_filters_by_state_and_pages_by_requested_at(w):
    w.settings(**{"committee.schedules": "approval"})
    item = w.expose()["item"]
    first = w.ask(item["id"], 480, 450)["change"]
    w.decide(first["id"], "decline", {"reason": "not_now"})
    w.clock["t"] += dt.timedelta(minutes=5)
    second = w.ask(item["id"], 480, 465)["change"]

    status, body = _list(w)
    assert status == 200, body
    assert [c["id"] for c in body["changes"]] == [second["id"], first["id"]]
    assert "next" not in body, "two rows fit one page"

    assert [c["id"] for c in _list(w, state="waiting_approval")[1]["changes"]] == [second["id"]]
    assert [c["id"] for c in _list(w, state="declined")[1]["changes"]] == [first["id"]]

    newest = w.change_row(second["id"])["requested_at"]
    assert [c["id"] for c in _list(w, before=newest)[1]["changes"]] == [first["id"]]
    assert _list(w, state="waiting_approval", before=newest)[1]["changes"] == []
