"""INCIDENT-SENSOR-2820: an incident is opened from an event that names no camera (a sensor, a recorder's own event). Fakes only."""
from __future__ import annotations

import json

from fastapi.testclient import TestClient

from smplwise.main import create_app

API = "/api/v1"


def test_an_incident_is_opened_from_an_event_without_a_camera(settings):
    app = create_app(settings)
    c = TestClient(app)
    assert c.put(f"{API}/incidents/settings", json={"settings": {"incident.enabled": True}}).status_code == 200
    door = json.dumps({"entity_id": "binary_sensor.side_door", "name": "דלת צד"}, ensure_ascii=False)
    with app.state.db.connection() as conn:
        for eid, source, kind, details in (("e-door", "ha", "door", door), ("e-own", "system", "system", "{}")):
            conn.execute("INSERT INTO events(id, source, raw_type, type, occurred_at, received_at, state, count, severity, confidence, details_json, dedup_key, created_at) "
                         "VALUES (?,?,'x',?,'2026-12-01T08:00:00Z','2026-12-01T08:00:00Z','none',1,'info','measured',?,?,'2026-12-01T08:00:00Z')",
                         (eid, source, kind, details, f"t:{eid}"))
    for eid in ("e-door", "e-own"):
        r = c.post(f"{API}/incidents", json={"event_id": eid})
        assert r.status_code == 201, (eid, r.text)
