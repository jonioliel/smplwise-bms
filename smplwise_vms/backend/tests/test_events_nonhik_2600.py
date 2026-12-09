"""EVENTS-NONHIK-2600 (HA 2026.12 plan item 5): events from cameras that are not Hikvision.

- an `event.*` entity of a camera kind (a line crossing, an intrusion, a person, ...) - of any maker - becomes a timeline event with
  the VMS type of its event type; a button press or a doorbell ring does not; a restored last event (an integration reload) is not a
  new occurrence; the same occurrence twice is one event;
- the camera of an event is named by the entity's registry DEVICE (its camera entity is one catalogue camera) or its AREA (the
  area's only catalogue camera, when the area holds one camera device), not only by the Hikvision integration's names; a recorder's
  device (several cameras), an area with two camera devices or two catalogue cameras names none; a door contact on a device without
  a camera keeps its own name;
- the startup backfill applies the same rules to stored events.
"""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from smplwise.db import new_id, now_iso
from smplwise.main import create_app
from smplwise.services import correlation, ha_sync

MODEL = "DS-7616NXI-K2/D"
T0 = "2026-12-08T10:00:00+00:00"


def _st(entity_id: str, state: str | None, last_changed: str = T0, **attrs):
    return {"entity_id": entity_id, "state": state, "last_changed": last_changed, "last_updated": last_changed, "attributes": attrs}


def _line(entity_id: str, at: str, event_type: str = "line_crossed", **attrs):
    attrs.setdefault("event_types", ["line_crossed", "field_entered"])
    return _st(entity_id, at, at, event_type=event_type, friendly_name="מצלמת חצר חציית קו", **attrs)


def _entity(app, entity_id: str, *, domain: str, device_id: str | None = None, area: str | None = None, platform: str | None = None) -> None:
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities WHERE entity_id = ?", (entity_id,))
        conn.execute(
            "INSERT INTO ha_entities(entity_id, platform, device_id, area_id, name, domain, state, available, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'idle', 1, ?, ?)",
            (entity_id, platform, device_id, area, entity_id, domain, now_iso(), now_iso()),
        )


def _standalone(app, area: str | None) -> str:
    cid = new_id()
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES ('standalone', 'x', ?) ON CONFLICT(id) DO NOTHING", (now_iso(),))
        n = conn.execute("SELECT COUNT(*) FROM cameras WHERE recorder_id = 'standalone'").fetchone()[0]
        conn.execute("INSERT INTO cameras(id, recorder_id, channel, name_source, alias, sort_order, status, created_at, updated_at) VALUES (?, 'standalone', ?, '', ?, 1, 'unknown', ?, ?)",
                     (cid, n + 1, f"onvif {n + 1}", now_iso(), now_iso()))
        conn.execute("INSERT INTO camera_stream_sources(camera_id, main_url_enc, main_display, main_has_password, area_id, revision, created_at, updated_at, updated_by) "
                     "VALUES (?, 'v1:x', 'rtsp://u:***@cam.invalid/1', 1, ?, 1, ?, ?, 'test')", (cid, area, now_iso(), now_iso()))
    return cid


@pytest.fixture()
def app(settings):
    a = create_app(settings)
    with TestClient(a):
        yield a


@pytest.fixture()
def nvr(app):
    """An NVR (model known) with channels 1 and 2 in the catalogue and its Hikvision camera entities on ONE device."""
    c = TestClient(app)
    ids = {ch: c.post("/api/v1/cameras", json={"channel": ch, "alias": name}).json()["id"] for ch, name in ((1, "כניסה"), (2, "חצר"))}
    with app.state.db.connection() as conn:
        conn.execute("UPDATE recorders SET model = ? WHERE id = 'nvr-1'", (MODEL,))
    _entity(app, "camera.ds_7616nxi_k2_d_lobby_101", domain="camera", device_id="dev-nvr", area="lobby", platform="hikvision")
    _entity(app, "camera.ds_7616nxi_k2_d_lobby_102", domain="camera", device_id="dev-nvr", area="lobby", platform="hikvision")
    _entity(app, "camera.ds_7616nxi_k2_d_yard_201", domain="camera", device_id="dev-nvr", area="yard", platform="hikvision")
    return ids


def _record(app, old, new):
    with app.state.db.connection() as conn:
        return correlation.record_transition(conn, old, new)


# ------------------------------------------------------------------ event types

@pytest.mark.parametrize(("event_type", "kind"), [
    ("line_crossed", "line"), ("LineCrossing", "line"), ("tns1:RuleEngine/LineDetector/Crossed", "line"), ("tripwire", "line"),
    ("intrusion", "field"), ("tns1:RuleEngine/FieldDetector/ObjectsInside", "field"), ("region_entrance", "field"), ("loitering", "field"),
    ("person", "person"), ("face_detected", "person"), ("vehicle", "vehicle"), ("car", "vehicle"),
    ("motion", "motion"), ("tns1:RuleEngine/CellMotionDetector/Motion", "motion"), ("animal", "motion"),
    ("tamper", "tamper"), ("tns1:VideoSource/GlobalSceneChange/ImagingService", "tamper"),
])
def test_camera_event_types_map_to_vms_types(event_type, kind):
    assert correlation.event_type_kind(event_type) == kind


@pytest.mark.parametrize("event_type", ["press", "single_press", "double", "ring", "doorbell", "offline", "online", "card_swipe", "", None, 5])
def test_other_event_types_are_not_timeline_events(event_type):
    assert correlation.event_type_kind(event_type) is None


def test_which_event_entities_are_tracked():
    assert correlation.tracked_kind("event.yard_line", "event", None, "", ["line_crossed"]) == "line"
    assert correlation.tracked_kind("event.cam_motion", "event", "motion", "", []) == "motion"
    assert correlation.tracked_kind("event.remote", "event", "button", "", ["press", "double_press"]) is None
    assert correlation.tracked_kind("event.bell", "event", "doorbell", "", ["ring"]) is None
    assert correlation.tracked_kind("event.yard_line", "event", None) is None, "an event entity without its types is not guessed at"
    assert correlation.may_record(_line("event.yard_line", "2026-12-08T09:00:00.000+00:00"), _line("event.yard_line", "2026-12-08T10:00:00.000+00:00"))
    assert not correlation.may_record(_st("event.remote", "a", event_types=["press"]), _st("event.remote", "b", event_types=["press"], event_type="press"))
    assert "event_type" in ha_sync.ATTR_ALLOW and "event_types" in ha_sync.ATTR_ALLOW
    kept = json.loads(ha_sync.trim_attributes({"event_type": "line_crossed", "event_types": ["line_crossed"], "friendly_name": "x"}, "event"))
    assert kept["event_type"] == "line_crossed" and kept["event_types"] == ["line_crossed"]


# ------------------------------------------------------------------ occurrences

def test_a_line_crossing_becomes_a_timeline_event(app):
    e = _record(app, _line("event.yard_line", "2026-12-08T09:00:00.000+00:00"), _line("event.yard_line", "2026-12-08T10:00:05.250+00:00"))
    assert e and e["source"] == "ha" and e["type"] == "line" and e["severity"] == "alert" and e["confidence"] == "measured"
    assert e["occurred_at"] == "2026-12-08T10:00:05Z" and e["camera_id"] is None and e["raw_type"] == "event.line_crossed"
    assert e["details"] == {"entity_id": "event.yard_line", "name": "מצלמת חצר חציית קו", "domain": "event", "device_class": None, "event_type": "line_crossed",
                            "from": None, "to": "line_crossed", "availability": None, "area": None}
    again = _record(app, _line("event.yard_line", "2026-12-08T09:00:00.000+00:00"), _line("event.yard_line", "2026-12-08T10:00:05.250+00:00"))
    assert again is None, "the same occurrence twice is one event"
    person = _record(app, _line("event.yard_line", "2026-12-08T10:00:05.250+00:00"), _line("event.yard_line", "2026-12-08T10:01:00+00:00", event_type="person"))
    assert person["type"] == "person" and person["severity"] == "info", "each occurrence is typed by its own event type"


def test_what_is_not_an_occurrence(app):
    eid = "event.yard_line"
    assert _record(app, None, _line(eid, "2026-12-08T10:00:00+00:00")) is None, "a first state (HA start-up) is not an occurrence"
    assert _record(app, _line(eid, "2026-12-08T10:00:00+00:00"), _st(eid, "unavailable", "2026-12-08T10:05:00+00:00", event_types=["line_crossed"])) is None, "availability is not a timeline event"
    restored = _line(eid, "2026-12-08T10:00:00+00:00")
    went_away = _st(eid, "unavailable", "2026-12-08T10:05:00+00:00", event_types=["line_crossed"])
    assert _record(app, went_away, restored) is None, "the restored last event (reload) did not happen now"
    fresh = _record(app, went_away, _line(eid, "2026-12-08T10:06:00+00:00"))
    assert fresh and fresh["occurred_at"] == "2026-12-08T10:06:00Z", "a new event after the entity came back is one"
    first_ever = _record(app, _st(eid, "unknown", "2026-12-08T09:00:00+00:00", event_types=["line_crossed"]), _line(eid, "2026-12-08T11:00:00+00:00"))
    assert first_ever and first_ever["type"] == "line", "the first event ever (unknown -> a time) is one"
    ring = _st("event.gate_cam_bell", "2026-12-08T12:00:00+00:00", "2026-12-08T12:00:00+00:00", device_class="doorbell", event_type="ring", event_types=["ring", "person"])
    assert _record(app, _st("event.gate_cam_bell", "2026-12-08T11:00:00+00:00", event_types=["ring", "person"]), ring) is None, "a doorbell camera's ring is not a camera event"
    press = _st("event.remote", "2026-12-08T12:00:00+00:00", "2026-12-08T12:00:00+00:00", device_class="button", event_type="press", event_types=["press"])
    assert _record(app, _st("event.remote", "2026-12-08T11:00:00+00:00", event_types=["press"]), press) is None


def test_the_ha_state_feed_records_the_occurrence(app):
    old = _line("event.yard_line", "2026-12-08T09:00:00.000+00:00")
    new = _line("event.yard_line", "2026-12-08T10:00:00.000+00:00")
    ha_sync.handle_state_event(app.state.db, {"entity_id": "event.yard_line", "old_state": old, "new_state": new})
    with app.state.db.connection(mode="read") as conn:
        rows = conn.execute("SELECT type, source FROM events WHERE dedup_key = 'ha:event.yard_line:2026-12-08T10:00:00Z'").fetchall()
    assert [(r["type"], r["source"]) for r in rows] == [("line", "ha")]


# ------------------------------------------------------------------ the camera: device and area

def test_device_rule_names_the_catalogue_camera_of_the_entitys_device(app, nvr):
    # a camera device with ONE catalogue camera: its event entity and its motion sensor belong to that camera, whatever their names
    _entity(app, "camera.ds_7616nxi_k2_d_door_101", domain="camera", device_id="dev-cam", area="porch", platform="hikvision")
    with app.state.db.connection() as conn:
        conn.execute("DELETE FROM ha_entities WHERE device_id = 'dev-nvr'")  # the recorder's device now holds no other channel
    _entity(app, "event.porch_smart", domain="event", device_id="dev-cam", area="porch")
    e = _record(app, _line("event.porch_smart", "2026-12-08T09:00:00+00:00"), _line("event.porch_smart", "2026-12-08T10:00:00+00:00"))
    assert e["camera_id"] == nvr[1] and e["channel"] == 1 and e["details"]["camera_link"] == "device"
    _entity(app, "binary_sensor.porch_cam_motion", domain="binary_sensor", device_id="dev-cam", area="porch")
    m = _record(app, _st("binary_sensor.porch_cam_motion", "off", device_class="motion"), _st("binary_sensor.porch_cam_motion", "on", "2026-12-08T10:02:00+00:00", device_class="motion"))
    assert m["camera_id"] == nvr[1] and m["details"]["camera_link"] == "device"


def test_a_recorders_device_names_no_camera(app, nvr):
    _entity(app, "event.nvr_line", domain="event", device_id="dev-nvr", area="lobby")
    e = _record(app, _line("event.nvr_line", "2026-12-08T09:00:00+00:00"), _line("event.nvr_line", "2026-12-08T10:00:00+00:00"))
    assert e["camera_id"] is None and "camera_link" not in e["details"], "channels 1 and 2 share the device: no way to tell which"


def test_area_rule_names_the_areas_only_camera(app):
    cam = _standalone(app, "garden")
    _entity(app, "camera.garden_onvif_main", domain="camera", device_id="dev-onvif", area="garden", platform="onvif")
    _entity(app, "camera.garden_onvif_sub", domain="camera", device_id="dev-onvif", area="garden", platform="onvif")
    _entity(app, "event.garden_line", domain="event", device_id="dev-onvif", area="garden")
    e = _record(app, _line("event.garden_line", "2026-12-08T09:00:00+00:00"), _line("event.garden_line", "2026-12-08T10:00:00+00:00"))
    assert e["camera_id"] == cam and e["channel"] == 1 and e["details"]["camera_link"] == "area"
    # review 2600 #7: an event entity with no device of its own (so no camera entity on it), in the same area, of a camera kind:
    # NOT the area's camera - only an entity whose own device has a camera entity gets one
    _entity(app, "event.garden_person", domain="event", area="garden")
    p = _record(app, _line("event.garden_person", "2026-12-08T09:00:00+00:00", event_type="person"), _line("event.garden_person", "2026-12-08T10:00:00+00:00", event_type="person"))
    assert p["camera_id"] is None and p["type"] == "person"


def test_area_rule_is_conservative(app, nvr):
    cam = _standalone(app, "garden")
    _entity(app, "camera.garden_onvif", domain="camera", device_id="dev-onvif", area="garden", platform="onvif")
    _entity(app, "camera.garden_reolink", domain="camera", device_id="dev-reolink", area="garden", platform="reolink")
    _entity(app, "event.garden_line", domain="event", device_id="dev-onvif", area="garden")
    e = _record(app, _line("event.garden_line", "2026-12-08T09:00:00+00:00"), _line("event.garden_line", "2026-12-08T10:00:00+00:00"))
    assert e["camera_id"] is None, "two camera devices in the area: the other one may have seen it"
    _standalone(app, "patio")
    _standalone(app, "patio")
    _entity(app, "event.patio_line", domain="event", area="patio")
    e2 = _record(app, _line("event.patio_line", "2026-12-08T09:00:00+00:00"), _line("event.patio_line", "2026-12-08T10:00:00+00:00"))
    assert e2["camera_id"] is None, "two catalogue cameras in the area"
    # a door contact on a device without a camera keeps its own name, even in an area with one camera
    _standalone(app, "shed")
    _entity(app, "binary_sensor.shed_door", domain="binary_sensor", device_id="dev-door", area="shed")
    d = _record(app, _st("binary_sensor.shed_door", "off", device_class="door"), _st("binary_sensor.shed_door", "on", "2026-12-08T10:00:00+00:00", device_class="door"))
    assert d["camera_id"] is None and d["details"] == {"entity_id": "binary_sensor.shed_door", "name": "binary_sensor.shed_door", "domain": "binary_sensor", "device_class": "door",
                                                       "from": "off", "to": "on", "availability": None, "area": None}
    # a disabled camera is not named
    with app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET enabled = 0 WHERE id = ?", (cam,))
        conn.execute("DELETE FROM ha_entities WHERE entity_id = 'camera.garden_reolink'")
    e3 = _record(app, _line("event.garden_line", "2026-12-08T10:00:00+00:00"), _line("event.garden_line", "2026-12-08T11:00:00+00:00"))
    assert e3["camera_id"] is None


def test_hikvision_names_still_win(app, nvr):
    _entity(app, "binary_sensor.ds_7616nxi_k2_d_abc_2_linedetection", domain="binary_sensor", device_id="dev-other", area="garden")
    with app.state.db.connection() as conn:
        assert correlation.entity_camera(conn, "binary_sensor.ds_7616nxi_k2_d_abc_2_linedetection", "binary_sensor", "motion") == (nvr[2], 2, None)


def test_backfill_attaches_stored_events_by_area(app):
    # events recorded before the camera was placed in the area (but after it joined the catalogue): the start-up pass names it, and says why
    _entity(app, "event.garden_line", domain="event", device_id="dev-onvif", area="garden")
    e = _record(app, _line("event.garden_line", "2026-12-08T09:00:00+00:00"), _line("event.garden_line", "2026-12-08T10:00:00+00:00"))
    assert e["camera_id"] is None
    _entity(app, "binary_sensor.garden_gate", domain="binary_sensor", device_id="dev-gate", area="garden")
    g = _record(app, _st("binary_sensor.garden_gate", "off", device_class="door"), _st("binary_sensor.garden_gate", "on", "2026-12-08T10:00:00+00:00", device_class="door"))
    _entity(app, "camera.garden_onvif", domain="camera", device_id="dev-onvif", area="garden", platform="onvif")  # review 2600 #7: the event's device is a camera
    cam = _standalone(app, "garden")
    with app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET created_at = '2026-12-08T09:00:00Z' WHERE id = ?", (cam,))  # review 2600 #14: in the catalogue before the event
        assert correlation.backfill_ha_event_cameras(conn) == 1
        row = conn.execute("SELECT camera_id, channel, details_json FROM events WHERE id = ?", (e["id"],)).fetchone()
        gate = conn.execute("SELECT camera_id FROM events WHERE id = ?", (g["id"],)).fetchone()
        assert correlation.backfill_ha_event_cameras(conn) == 0
    assert row["camera_id"] == cam and row["channel"] == 1 and json.loads(row["details_json"])["camera_link"] == "area"
    assert gate["camera_id"] is None, "the gate contact is not a camera's event"


def test_correlation_lists_the_event_entity_and_labels_its_type(app):
    _entity(app, "event.yard_line", domain="event", area="yard")
    with app.state.db.connection() as conn:
        conn.execute("UPDATE ha_entities SET attributes_json = ? WHERE entity_id = 'event.yard_line'", (json.dumps({"event_types": ["line_crossed"]}),))
    e = _record(app, _line("event.yard_line", "2026-12-08T09:00:00+00:00"), _line("event.yard_line", "2026-12-08T10:00:00+00:00"))
    system = {"id": "sys-1", "source": "system", "occurred_at": "2026-12-08T10:00:30Z", "received_at": "2026-12-08T10:00:30Z", "camera_id": None, "details": {}}
    with app.state.db.connection(mode="read") as conn:
        out = correlation.correlate(conn, system)
    assert "event.yard_line" in [x["entity_id"] for x in out["entities"]], "the event entity is a tracked sensor in the time-only view"
    link = next(x for x in out["links"] if x.get("event_id") == e["id"])
    assert link["label"] == "מצלמת חצר חציית קו: line_crossed" and link["type"] == "line"


# ------------------------------------------------------------------ review fixes (Fable 09.12, review_2600_fable.md findings 1, 7, 14)

def _disable(app, camera_id: str) -> None:
    with app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET enabled = 0 WHERE id = ?", (camera_id,))


def test_review_1_a_hikvision_name_of_a_disabled_channel_names_no_camera(app, nvr):
    # a recorder with channels 1 and 2, channel 2 disabled in Arx: channel 2's line event is NOT channel 1's (by the device rule)
    _disable(app, nvr[2])
    eid = "binary_sensor.ds_7616nxi_k2_d_2_linedetection"
    _entity(app, eid, domain="binary_sensor", device_id="dev-nvr", area="lobby", platform="hikvision")
    with app.state.db.connection() as conn:
        assert correlation.entity_camera(conn, eid, "binary_sensor", "motion") == (None, None, None)
    e = _record(app, _st(eid, "off", device_class="motion"), _st(eid, "on", "2026-12-08T10:00:00+00:00", device_class="motion"))
    assert e["camera_id"] is None and e["channel"] is None and "camera_link" not in e["details"]
    with app.state.db.connection() as conn:
        assert correlation.backfill_ha_event_cameras(conn) == 0, "the start-up pass does not name channel 1 either"
        assert conn.execute("SELECT camera_id FROM events WHERE id = ?", (e["id"],)).fetchone()["camera_id"] is None


def test_review_1_device_rule_needs_every_camera_entity_of_the_device(app, nvr):
    # the recorder's device: channel 2's camera entity no longer resolves (disabled), channel 1's does - still not "one camera"
    _disable(app, nvr[2])
    _entity(app, "event.nvr_line", domain="event", device_id="dev-nvr", area="lobby")
    e = _record(app, _line("event.nvr_line", "2026-12-08T09:00:00+00:00"), _line("event.nvr_line", "2026-12-08T10:00:00+00:00"))
    assert e["camera_id"] is None and "camera_link" not in e["details"], "neither the device rule nor the area rule names channel 1"


def test_review_7_a_sensor_event_entity_gets_no_area_camera(app):
    # an MQTT PIR's motion event entity, on a device without a camera, in an area with one camera
    _standalone(app, "hall")
    _entity(app, "event.hall_pir_motion", domain="event", device_id="dev-pir", area="hall")
    pir = lambda at: _st("event.hall_pir_motion", at, at, device_class="motion", event_type="motion", event_types=["motion"])  # noqa: E731
    e = _record(app, pir("2026-12-08T09:00:00+00:00"), pir("2026-12-08T10:00:00+00:00"))
    assert e["type"] == "motion" and e["camera_id"] is None and "camera_link" not in e["details"]
    # an alarm panel's intrusion event entity (no device camera) is not the area camera's either
    _entity(app, "event.hall_alarm", domain="event", device_id="dev-alarm", area="hall")
    a = _record(app, _line("event.hall_alarm", "2026-12-08T09:00:00+00:00", event_type="intrusion"), _line("event.hall_alarm", "2026-12-08T10:00:00+00:00", event_type="intrusion"))
    assert a["type"] == "field" and a["camera_id"] is None


def test_review_14_backfill_names_a_camera_only_for_events_after_the_camera_existed(app):
    _entity(app, "event.garden_line", domain="event", device_id="dev-onvif", area="garden")
    old = _record(app, _line("event.garden_line", "2026-12-08T07:00:00+00:00"), _line("event.garden_line", "2026-12-08T08:00:00+00:00"))
    new = _record(app, _line("event.garden_line", "2026-12-08T09:30:00+00:00"), _line("event.garden_line", "2026-12-08T10:00:00+00:00"))
    assert old["camera_id"] is None and new["camera_id"] is None
    _entity(app, "camera.garden_onvif", domain="camera", device_id="dev-onvif", area="garden", platform="onvif")
    cam = _standalone(app, "garden")
    with app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET created_at = '2026-12-08T09:00:00Z' WHERE id = ?", (cam,))
        assert correlation.backfill_ha_event_cameras(conn) == 1
        got = {r["id"]: r["camera_id"] for r in conn.execute("SELECT id, camera_id FROM events WHERE id IN (?, ?)", (old["id"], new["id"])).fetchall()}
    assert got == {old["id"]: None, new["id"]: cam}, "an event from before the camera was in the catalogue keeps no camera"


def test_review_14_repeats_of_one_entity_and_type_fold_into_count(app):
    eid = "event.yard_line"
    times = ["2026-12-08T10:00:00+00:00", "2026-12-08T10:00:05+00:00", "2026-12-08T10:00:20+00:00", "2026-12-08T10:00:45+00:00"]
    rows = [_record(app, _line(eid, a), _line(eid, b)) for a, b in zip(["2026-12-08T09:00:00+00:00", *times], times)]
    assert len({r["id"] for r in rows}) == 1, "repeats within the window are one row"
    last = rows[-1]
    assert last["count"] == 4 and last["occurred_at"] == "2026-12-08T10:00:00Z" and last["ended_at"] == "2026-12-08T10:00:45Z"
    assert _record(app, _line(eid, "2026-12-08T10:00:00+00:00"), _line(eid, "2026-12-08T10:00:20+00:00")) is None, "an occurrence already counted is not counted again"
    person = _record(app, _line(eid, times[-1]), _line(eid, "2026-12-08T10:00:50+00:00", event_type="person"))
    assert person["id"] != last["id"] and person["count"] == 1, "another type is its own row"
    later = _record(app, _line(eid, "2026-12-08T10:00:50+00:00"), _line(eid, "2026-12-08T10:01:30+00:00"))
    assert later["id"] != last["id"] and later["count"] == 1, "45 s after the last one: a new row"
    with app.state.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM events WHERE source = 'ha'").fetchone()[0] == 3
