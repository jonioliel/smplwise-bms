"""H265-FIRST-2640: the encoding layouts of the bulk encoding change (docs/changes/H265-FIRST-2640.md) - the optional `role_settings`
that gives main and sub streams their own target in ONE preview, ONE confirmation and ONE batch ("ראשי H.265 · משני H.264"), next to
"הכול H.265" and "הכול H.264" (plain `settings`). The engine is CR-020 phase D unchanged: preview -> confirm -> start -> undo-all.

Fake devices only (tests/fixtures/fake_devices.py): nothing here reaches a real NVR."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from nvr_batch_helpers import audits, camera_ids, details, fast_unknown, make_app, puts, quiet_alert_stream, ready, wait_done  # noqa: F401

from smplwise.errors import ApiError
from smplwise.services import nvr_batch
from smplwise.services import nvr_encoding_batch as enc

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_devices import FakeDevices  # noqa: E402
from nvr_batch_helpers import setup_fake  # noqa: E402

PREVIEW = "/api/v1/nvr/encoding-batches/preview"
START = "/api/v1/nvr/encoding-batches"
MIXED = {"main": {"codec": "H.265"}, "sub": {"codec": "H.264"}}  # exactly what the screen's "ראשי H.265 · משני H.264" sends


@pytest.fixture()
def fake(monkeypatch) -> FakeDevices:
    f = FakeDevices()
    f.install(monkeypatch)
    setup_fake(f)  # mains 1-4 H.264 High 2560x1440 SVC on; main 5 H.265 Main; subs H.264 Baseline 640x360 CBR
    return f


@pytest.fixture()
def ew(settings, fake, fast_unknown):
    app = make_app(settings)
    with TestClient(app) as c:
        ready(app, 5)
        quiet_alert_stream()
        yield app, c, fake, camera_ids(app)
    assert nvr_batch.wait_idle(10)


def refs(ids: dict[int, str], chans, kinds=("01", "02")) -> list[dict]:
    return [{"camera_id": ids[ch], "stream_ref": f"{ch}{k}"} for ch in chans for k in kinds]


def planned(body: dict) -> list[dict]:
    return [{"camera_id": i["camera_id"], "stream_ref": i["stream_ref"], "if_match": i["if_match"], "changes": i["changes"]} for i in body["items"] if i["status"] == "change"]


# ------------------------------------------------------------------------------------------------ parsing


def test_role_settings_parse_absent_valid_and_refused():
    assert enc.parse_role_settings(None) is None
    assert enc.parse_role_settings(MIXED) == MIXED
    assert enc.parse_role_settings({"sub": {"codec": "H.264"}}) == {"sub": {"codec": "H.264"}}
    for bad in ({}, [], "main", {"third": {"codec": "H.264"}}, {"main": {}}, {"main": {"codec": "H.266"}}, {"main": {"codec": "H.265", "extra": 1}}):
        with pytest.raises(ApiError):
            enc.parse_role_settings(bad)
    # the bodies accept the key and validate it; without it they are exactly as before
    t, targets, rid = enc.parse_preview_body({"settings": {"codec": "H.264"}, "role_settings": MIXED, "targets": [{"camera_id": "cam-1", "stream_ref": "101"}]})
    assert t == {"codec": "H.264"} and len(targets) == 1 and rid is None
    with pytest.raises(ApiError):
        enc.parse_preview_body({"settings": {"codec": "H.264"}, "role_settings": {"main": {}}, "targets": [{"camera_id": "cam-1", "stream_ref": "101"}]})
    good = {"camera_id": "cam-1", "stream_ref": "101", "if_match": "0123456789abcdef", "changes": {"codec": "H.265"}}
    enc.parse_start_body({"confirm": True, "settings": {"codec": "H.264"}, "role_settings": MIXED, "targets": [good]})
    with pytest.raises(ApiError):
        enc.parse_start_body({"confirm": True, "settings": {"codec": "H.264"}, "role_settings": "x", "targets": [good]})


def test_target_for_picks_the_role_and_falls_back_to_settings():
    common = {"codec": "H.264"}
    assert enc.target_for(common, MIXED, "main") == {"codec": "H.265"}
    assert enc.target_for(common, MIXED, "sub") == {"codec": "H.264"}
    assert enc.target_for(common, {"main": {"codec": "H.265"}}, "sub") is common
    assert enc.target_for(common, None, "main") is common
    assert enc.target_for(common, MIXED, None) is common


# ------------------------------------------------------------------------------------------------ the three layouts end to end


def test_mixed_layout_plans_mains_to_h265_and_subs_to_h264_in_one_preview(ew):
    app, c, fake, ids = ew
    r = c.post(PREVIEW, json={"settings": {"codec": "H.264"}, "role_settings": MIXED, "targets": refs(ids, (1, 2, 5))})
    assert r.status_code == 200, r.text
    body = r.json()
    by = {i["stream_ref"]: i for i in body["items"]}
    for ref in ("101", "201"):
        assert by[ref]["status"] == "change" and by[ref]["changes"]["codec"] == "H.265" and by[ref]["role"] == "main"
    assert by["501"]["status"] == "unchanged", "main 5 is already H.265"
    assert {by[r_]["status"] for r_ in ("102", "202", "502")} == {"unchanged"}, "the subs are already H.264"
    assert body["role_settings"] == MIXED and body["settings"] == {"codec": "H.264"}
    pre = [details(a) for a in audits(app, "nvr.stream.batch.preview")]
    assert pre and pre[-1]["role_settings"] == MIXED


def test_mixed_layout_applies_both_roles_in_one_batch_and_undo_restores(ew):
    app, c, fake, ids = ew
    fake.nvr["encodings_by_channel"].setdefault(1, {})["sub"] = {"codec": "H.265", "profile": "Main"}  # a sub on H.265 goes to H.264
    body = c.post(PREVIEW, json={"settings": {"codec": "H.264"}, "role_settings": MIXED, "targets": refs(ids, (1, 2))}).json()
    changes = {i["stream_ref"]: i["changes"]["codec"] for i in body["items"] if i["status"] == "change"}
    assert changes == {"101": "H.265", "102": "H.264", "201": "H.265"}
    r = c.post(START, json={"confirm": True, "settings": {"codec": "H.264"}, "role_settings": MIXED, "targets": planned(body)})
    assert r.status_code == 202, r.text
    done = wait_done(c, r.json()["batch_id"])
    assert done["state"] == "completed" and done["role_settings"] == MIXED and done["mode"] == "encoding"
    assert sorted(puts(fake)) == ["101", "102", "201"]
    assert (fake._encoding(1, "main")["codec"], fake._encoding(1, "sub")["codec"], fake._encoding(2, "main")["codec"]) == ("H.265", "H.264", "H.265")
    attempt = [details(a) for a in audits(app, "nvr.stream.batch") if details(a).get("phase") == "attempt"]
    assert attempt and attempt[-1]["role_settings"] == MIXED
    u = c.post(f"/api/v1/nvr/stream-batches/{done['batch_id']}/rollback", json={"confirm": True})
    assert u.status_code == 202, u.text
    undone = wait_done(c, u.json()["batch_id"])
    assert (undone["state"], undone["kind"], undone.get("role_settings")) == ("completed", "rollback", MIXED)
    assert (fake._encoding(1, "main")["codec"], fake._encoding(1, "sub")["codec"], fake._encoding(2, "main")["codec"]) == ("H.264", "H.265", "H.264")


def test_start_must_carry_the_same_role_settings_as_the_preview(ew):
    app, c, fake, ids = ew
    body = c.post(PREVIEW, json={"settings": {"codec": "H.264"}, "role_settings": MIXED, "targets": refs(ids, (1,), ("01",))}).json()
    # the same targets started WITHOUT role_settings re-plan main 1 to H.264 (unchanged): refused, nothing written
    r = c.post(START, json={"confirm": True, "settings": {"codec": "H.264"}, "targets": planned(body)})
    assert r.status_code == 422 and r.json()["code"] == "batch_target_not_allowed", r.text
    assert puts(fake) == []


def test_all_h265_layout_is_plain_settings(ew):
    app, c, fake, ids = ew
    body = c.post(PREVIEW, json={"settings": {"codec": "H.265"}, "targets": refs(ids, (1, 2))}).json()
    assert {i["stream_ref"]: i["changes"].get("codec") for i in body["items"] if i["status"] == "change"} == {"101": "H.265", "102": "H.265", "201": "H.265", "202": "H.265"}
    assert "role_settings" not in body
    r = c.post(START, json={"confirm": True, "settings": {"codec": "H.265"}, "targets": planned(body)})
    done = wait_done(c, r.json()["batch_id"])
    assert done["state"] == "completed" and "role_settings" not in done and done["settings"] == {"codec": "H.265"}
    assert [fake._encoding(ch, k)["codec"] for ch in (1, 2) for k in ("main", "sub")] == ["H.265"] * 4


def test_the_openapi_names_role_settings_on_both_routes(ew):
    app, c, fake, ids = ew
    paths = app.openapi()["paths"]
    for route in (PREVIEW, START):
        schema = paths[route]["post"]["requestBody"]["content"]["application/json"]["schema"]
        assert set(schema["properties"]["role_settings"]["properties"]) == {"main", "sub"} and schema["additionalProperties"] is False
