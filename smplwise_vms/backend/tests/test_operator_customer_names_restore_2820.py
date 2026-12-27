"""OPERATOR-CUSTOMER-NAMES-2820: a full restore of a backup that does not say whether the names are limited keeps the choice of today."""
from __future__ import annotations

import pytest

from smplwise.db import Database, get_setting, set_setting
from smplwise.services import backup as svc
from smplwise.services import customer_names


@pytest.mark.parametrize(("then", "today", "after"), [(None, "number", "number"), ("number", "name", "number"), ("name", "number", "name")],
                         ids=["the backup does not say", "limited in the backup", "not limited in the backup"])
def test_a_restore_changes_the_choice_only_when_the_backup_says_it(settings, then, today, after):
    db = Database(settings.db_path)
    db.migrate()
    db.ensure_migration_objects()
    with db.connection() as conn:
        if then:
            set_setting(conn, customer_names.KEY, then)
        entry = svc.create(settings, conn, "manual")
    with db.connection() as conn:
        set_setting(conn, customer_names.KEY, today)
    with db.connection() as conn:
        svc.restore(settings, conn, svc.backups_dir(settings) / entry["name"], mode="replace", scope="project", process_hooks=False)
    with db.connection(mode="read") as conn:
        assert get_setting(conn, customer_names.KEY) == after
