"""SMALL-FINDINGS-2780: small faults other rows found on their way and left alone.

1. The state of the bridge key fits its declared shape at every step of a rotation: a rotation that has just started has no publish time,
   no switch time and no end of the old key yet, and one that stopped before it was published never gets them - it stays in the history.
2. What the users page says when the installed bridge does not take a request to update the user list: no internal command name, and in
   the reader's language.

Everything runs against the fake peer of the rotation tests; nothing contacts a bridge, WisKey or Home Assistant."""
from __future__ import annotations

import re

import pytest
from test_access import _pair
from test_bridge_key_rotation_295 import API as KEY, world  # noqa: F401 - `world` is a fixture

from smplwise.errors import ApiError
from smplwise.services import bridge_rotation as br
from smplwise.services import ha_client

SYNC = "/api/v1/identity/sync"


@pytest.fixture(autouse=True)
def _strict(monkeypatch):
    monkeypatch.setenv("SW_WIRE_STRICT", "1")  # an answer outside its shape raises (conftest sets it too; the test is about it)


# ---------------------------------------------------------------- 1. the bridge key while it is being replaced


@pytest.mark.parametrize("mode", ["routine", "hard_cut"])
def test_the_bridge_key_answers_at_every_step_of_a_rotation(world, monkeypatch, mode):  # noqa: F811
    c, seen = world["c"], []

    def look(step: str) -> None:
        for r in (c.get(KEY), c.put(f"{KEY}/settings", json={"reminder_days": 30}), c.put(f"{KEY}/owner-contacts", json={"user_ids": []})):
            seen.append((step, r))

    publish = br.Engine._publish

    def looked_at_first(self, rot, salt):
        look("prepared")
        return publish(self, rot, salt)

    monkeypatch.setattr(br.Engine, "_publish", looked_at_first)
    world["peer"].on_call = look
    rot = world["engine"].start(None, mode)
    world["peer"].on_call = None
    look(rot["state"])
    wrong = [f"{step}: {r.request.method} {r.request.url.path}: {r.text[:200]}" for step, r in seen if r.status_code != 200]
    assert not wrong, f"{len(wrong)} of {len(seen)} answers do not fit their shape:\n  " + "\n  ".join(wrong)
    first = seen[0][1].json()["rotation"]
    assert first["state"] == "prepared" and first["started_at"]
    assert (first["t0_at"], first["switched_at"], first["retire_at"]) == (None, None, None)
    if mode == "routine":  # the old key still verifies until its window ends: now the time is known
        assert seen[-1][1].json()["rotation"]["retire_at"]


def _stop_before_publishing(world, monkeypatch) -> str:  # noqa: F811
    """A rotation whose process ended right after the new key was made: the row stays `prepared`."""
    def stop(self, rot, salt):
        raise KeyboardInterrupt

    with monkeypatch.context() as m, pytest.raises(KeyboardInterrupt):
        m.setattr(br.Engine, "_publish", stop)
        world["engine"].start(None, "routine")
    with world["db"].connection(mode="read") as conn:
        row = br.active_row(conn)
    assert row is not None and row["state"] == "prepared" and row["t0_at"] is None
    return row["id"]


def test_a_rotation_that_stopped_before_it_was_published_stays_readable_in_the_history(world, monkeypatch):  # noqa: F811
    c = world["c"]
    _stop_before_publishing(world, monkeypatch)
    for r in (c.get(KEY), c.put(f"{KEY}/settings", json={"reminder_days": 90}), c.put(f"{KEY}/owner-contacts", json={"user_ids": []})):
        assert r.status_code == 200, (r.request.method, r.request.url.path, r.text)
        b = r.json()
        assert (b["last"]["state"], b["last"]["t0_at"], b["last"]["switched_at"]) == ("rolled_back", None, None) and b["last"]["ended_at"]
        assert b["history"][0]["t0_at"] is None
        assert b["blocked_by"] is None and b["can_start"] is True  # nothing holds the next one


def test_resuming_a_rotation_that_was_never_published_answers_its_end(world, monkeypatch):  # noqa: F811
    rot_id = _stop_before_publishing(world, monkeypatch)
    r = world["c"].post(f"{KEY}/rotations/{rot_id}/resume")
    assert r.status_code == 200, r.text
    rot = r.json()["rotation"]
    assert (rot["state"], rot["t0_at"], rot["peer_retire_ok"]) == ("rolled_back", None, None) and rot["ended_at"]


@pytest.mark.parametrize("before", ["never_published", "completed"])
def test_the_emergency_revocation_answers_with_every_rotation_of_the_history(world, monkeypatch, before):  # noqa: F811
    if before == "completed":
        assert world["engine"].start(None, "hard_cut")["state"] == "verified"
    else:
        _stop_before_publishing(world, monkeypatch)
    r = world["c"].post(f"{KEY}/revoke", json={"confirm": True})
    assert r.status_code == 200, r.text
    [rot] = r.json()["status"]["history"]
    assert (rot["t0_at"] is None, rot["result_code"]) == ((True, "repaired") if before == "never_published" else (False, None))


def test_the_settings_of_the_bridge_key_are_saved_before_a_bridge_is_paired(client):
    for r in (client.put(f"{KEY}/settings", json={"reminder_days": 30}), client.put(f"{KEY}/owner-contacts", json={"user_ids": []})):
        assert r.status_code == 200, (r.request.url.path, r.text)
        assert r.json()["hand_over"]["key_generation"] is None and r.json()["revocation"]["paired_at"] is None


# ---------------------------------------------------------------- 2. the message of the user list


@pytest.mark.parametrize("code", ["service_not_found", "ha_error"])
@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_user_list_says_in_the_readers_language_that_it_updates_by_itself(client, monkeypatch, lang, code):
    _pair(client, client.app)
    assert client.put("/api/v1/me/prefs", json={"ui.lang": lang}).status_code == 200

    def refused(*_args, **_kwargs):
        raise ApiError(503, code, "refused")

    monkeypatch.setattr(ha_client, "call_service", refused)
    r = client.post(SYNC)
    assert r.status_code == 200, r.text
    note = r.json()["note"]
    assert r.json()["requested"] is False and r.json()["error"] == code
    assert "_" not in note and "sync" not in note.lower(), note  # no name of an internal command
    assert bool(re.search("[\u0590-\u05ff]", note)) is (lang == "he"), note
    assert ("דקה" if lang == "he" else "minute") in note, note
