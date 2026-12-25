"""The parts of the backup in 2.82, one after the other in one installation: documents of residents, a backup that says what it misses (BACKUP-HONEST),
a file that arrives in parts (BACKUP-UPLOAD-PARTS) and the restore that brings all of it back (RESTORE-SAFE). Each has its own tests; this is the seam."""
from __future__ import annotations

import shutil
import time

from test_backup_honest_2820 import alarm, days, lose, measure, summary_label
from test_backup_size_2820 import API
from test_backup_uploads_2820 import send
from test_tenant_documents_2820 import NO_POPPLER, g, publish  # noqa: F401 - g is a fixture

from smplwise.services import backup as svc


def test_what_was_lost_comes_back_from_a_file_that_arrives_in_parts(g, tmp_path, monkeypatch):  # noqa: F811
    settings = g.settings
    with g.db.connection() as conn:
        conn.execute("""INSERT INTO energy_meters(id, source_kind, source_ref, display_name, unit, unit_factor, status, max_kw, revision, created_at, updated_at)
                        VALUES ('a', 'ha_entity', 'sensor.a', 'a', 'kWh', 1000, 'active', 100, 1, '2020-01-01T00:00:00Z', '2020-01-01T00:00:00Z')""")
    measure(settings, "energy", ["a"], days(60, "2026-06-01"))
    if not NO_POPPLER:  # always there on the test server (SW_REQUIRE_POPPLER)
        publish(g)
    good = g.c.post(API, json={})
    assert good.status_code == 201 and good.json()["missing_parts"] == [], good.text
    copy = tmp_path / "copy.zip"
    shutil.copy(svc.backups_dir(settings) / good.json()["name"], copy)

    lose(settings, "energy", monkeypatch)
    shutil.rmtree(settings.data_dir / "tenants" / "documents", ignore_errors=True)
    time.sleep(1.1)
    made = svc.daily_tick(g.db, settings, time.time())["backup"]  # the daily loop is what tells the administrators
    assert svc.entry(svc.backups_dir(settings) / made)["missing_parts"] == ["energy"]
    assert alarm(g.db, settings) is not None and "חסרות מדידות חשמל" in summary_label(g.c)

    state = send(g.c, copy)
    done = g.c.post(f"{API}/uploads/{state['id']}/finish")
    assert done.status_code == 201 and done.json()["missing_parts"] == [], done.text
    assert alarm(g.db, settings) is not None and "חסרות מדידות חשמל" in summary_label(g.c), "a file that was brought is no backup of now"

    back = g.c.post(f"{API}/{done.json()['name']}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert back.status_code == 200, back.text
    files = g.rows("SELECT path FROM tenant_document_files")
    assert len(files) == (0 if NO_POPPLER else 1) and all((settings.data_dir / f["path"]).is_file() for f in files)
    time.sleep(1.1)
    now = g.c.post(API, json={})
    assert now.status_code == 201 and now.json()["missing_parts"] == [], "the days are back"
    assert alarm(g.db, settings) is None and summary_label(g.c) == ""
