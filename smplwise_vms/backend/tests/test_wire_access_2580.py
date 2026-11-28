"""WIRE-ACCESS-2580: the door release answer has a response model (additive, ADR-015; code review 07:F8 step 2).

`POST /intercom/stations/{station_id}/release` was the one JSON route of routers/access_control_door.py without a model, so the
screens typed its answer by hand (api/intercom.ts) - with the feed's keys as always present and without `door_request_id`. The model
(smplwise/wire/access_control_door.py) describes both transports' answers key for key; nothing in the answer changes.
Synthetic data only (the fake WisKey feed of tests/test_intercom.py)."""
from __future__ import annotations

from typing import Any

import pytest
from fastapi.routing import APIRoute
from pydantic import ValidationError

from smplwise.main import create_app
from test_intercom import _fresh_relays, accept_unlock, actions_feed, feed, release  # noqa: F401 - fixtures and helpers

INTERIM_KEYS = ["state", "configured", "last_error", "fetched_at", "release", "sync", "command_id", "door_request_id", "note"]
SIGNED_KEYS = ["release", "command_id", "door_request_id", "note"]


def _route(app: Any) -> APIRoute:
    def walk(routes: list[Any]) -> Any:
        for r in routes:
            original = getattr(r, "original_router", None)
            if original is not None:
                yield from walk(original.routes)
            elif isinstance(r, APIRoute):
                yield r

    [route] = [r for r in walk(app.router.routes) if r.path.endswith("/intercom/stations/{station_id}/release") and "POST" in r.methods]
    return route


def test_the_release_route_declares_its_response_model(settings):
    from smplwise.wire import access_control_door as W

    route = _route(create_app(settings))
    assert route.response_model is W.AccessControlDoorRelease
    assert route.response_model_exclude_unset is True, "a key the route did not set stays absent (the signed transport)"


def test_the_interim_answer_is_served_unchanged_through_the_model(feed):  # noqa: F811 - the imported fixture
    """The interim transport (the default, `doors.trusted_path` off): the feed's reply plus the ids and the note, in this order."""
    _app, _fakes, c = actions_feed(feed, accept_unlock)
    r = release(c)
    assert r.status_code == 200, r.text
    body = r.json()
    assert list(body) == INTERIM_KEYS
    assert body["release"] == {"accepted": True} and body["state"] == "ready" and isinstance(body["door_request_id"], str)
    assert set(body["sync"]) >= {"state", "connected", "reconnects", "sequence"}


def test_the_signed_answer_fits_the_model_without_the_feed_keys():
    """The signed transport answers only `release`, `command_id`, `door_request_id` and `note`; the model keeps it that way (no null
    for an absent key) and refuses a release answer without the acceptance."""
    from smplwise.wire import access_control_door as W

    signed = {"release": {"accepted": True}, "command_id": "c1", "door_request_id": "d1", "note": "WisKey קיבל את הפקודה."}
    out = W.AccessControlDoorRelease.model_validate(signed).model_dump(mode="json", exclude_unset=True)
    assert out == signed and list(out) == SIGNED_KEYS
    with pytest.raises(ValidationError):
        W.AccessControlDoorRelease.model_validate({"command_id": "c1", "door_request_id": "d1", "note": "x"})
