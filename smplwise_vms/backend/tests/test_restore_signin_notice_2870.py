"""RESTORE-SIGNIN-NOTICE-2870: after a restore on a new computer the answer says which choices about signing in did not come with the backup. Nothing changes them."""
from __future__ import annotations

import dataclasses
import json
import shutil
import zipfile
from pathlib import Path

import pytest

from smplwise.db import Database, get_setting, set_setting
from smplwise.services import backup, offbox_restore
from smplwise.services import backup_access_rules as rules
from smplwise.services.settings_store import DEFAULTS

OTHER = {"security.second_factor_policy": "admins", "security.factor_policy": "all", "security.factor_policy_mode": "enforce", "security.factor_wall_exempt": "off",
         "security.passkeys_all_users": "off", "security.device_key_attestation": "required", "security.step_up_local": "on", "security.remote_long_lived_tokens": "refuse",
         "remote.require_mfa_admin": "true", "remote.admins_default": "false"}


@pytest.fixture()
def pair(settings):
    out = []
    for name in ("old", "new"):
        s = dataclasses.replace(settings, data_dir=settings.data_dir / name)
        s.data_dir.mkdir(parents=True)
        out.append((s, Database(s.db_path)))
        out[-1][1].migrate()
    return out


def _choose(db: Database, values: dict[str, str]) -> None:
    with db.connection() as conn:
        for key, value in values.items():
            set_setting(conn, key, value)


def _chosen(db: Database) -> dict[str, str]:
    with db.connection(mode="read") as conn:
        return {key: value for key in rules.NOT_BACK if (value := get_setting(conn, key)) is not None}


def _backup(one, **k) -> Path:
    s, db = one
    with db.connection() as conn:
        return backup.backups_dir(s) / backup.create(s, conn, **k)["name"]


def _without_the_field(archive: Path, to: Path, **more) -> Path:
    """The archive as an older release wrote it."""
    with zipfile.ZipFile(archive) as a, zipfile.ZipFile(to, "w") as b:
        for i in a.infolist():
            data = a.read(i)
            if i.filename == "manifest.json":
                m = json.loads(data)
                m.pop(rules.NAMES, None)
                data = json.dumps({**m, **more}).encode()
            b.writestr(i.filename, data)
    return to


def _restore(one, archive: Path, mode: str = "replace", scope: str = "project+access", **k):
    s, db = one
    with db.connection() as conn:
        return backup.restore(s, conn, archive, mode, scope, **k)["sign_in_to_choose"]


def test_the_list_is_of_settings_that_are_never_in_an_archive():
    assert set(OTHER) == set(rules.NOT_BACK) and all(DEFAULTS[k] != v for k, v in OTHER.items())
    assert set(rules.NOT_BACK) <= backup.SETTINGS_KEEP and not set(rules.NOT_BACK) & set(rules.NARROWER)


def test_a_new_computer_is_told_each_choice_that_did_not_come_and_none_of_them_changes(pair):
    old, new = pair
    _choose(old[1], OTHER)
    archive = _backup(old)
    assert backup.read_manifest(archive)[rules.NAMES] == list(rules.NOT_BACK)
    assert "enforce" not in json.dumps(backup.read_manifest(archive)[rules.NAMES]), "names, never values"
    assert _restore(new, archive) == list(rules.NOT_BACK)
    assert _chosen(new[1]) == {}


@pytest.mark.parametrize("key", rules.NOT_BACK)
def test_one_choice_is_enough(pair, key):
    old, new = pair
    _choose(old[1], {key: OTHER[key]})
    assert _restore(new, _backup(old)) == [key] and _chosen(new[1]) == {}


def test_nothing_is_said_when_nothing_was_chosen_or_it_was_chosen_back(pair):
    old, new = pair
    assert _restore(new, _backup(old)) == []
    _choose(old[1], {k: DEFAULTS[k] for k in rules.NOT_BACK})
    assert _restore(new, _backup(old)) == []


def test_the_installation_that_made_the_backup_is_not_told(pair):
    old, _new = pair
    _choose(old[1], OTHER)
    archive = _backup(old)
    assert _restore(old, archive) == [] and _chosen(old[1]) == OTHER
    before = _without_the_field(archive, archive.with_name("manual-of-before.zip"))
    _choose(old[1], {"security.step_up_local": "off"})
    assert _restore(old, before) == [], "every one of them was chosen here"


def test_what_the_new_computer_chose_is_not_asked_again(pair):
    old, new = pair
    _choose(old[1], OTHER)
    _choose(new[1], {"security.factor_policy": "optional"})
    assert "security.factor_policy" not in (said := _restore(new, _backup(old))) and len(said) == len(OTHER) - 1
    assert _chosen(new[1]) == {"security.factor_policy": "optional"}


def test_an_older_backup_does_not_say(pair):
    old, new = pair
    archive = _backup(old)
    older = _without_the_field(archive, archive.with_name("older.zip"), created_at="2026-01-01T00:00:00Z")
    assert _restore(new, older) is None, "made before this installation was"
    here = _without_the_field(archive, archive.with_name("here.zip"))
    assert _restore(new, here) == [], "nothing shows that it is of another installation"
    assert _restore(new, here, elsewhere=True) is None
    uploaded = archive.with_name("upload-20261230-101500-ab.zip")
    shutil.copy(here, uploaded)
    assert _restore(new, uploaded) is None
    odd = _without_the_field(archive, archive.with_name("odd.zip"), **{rules.NAMES: "all", "created_at": None})
    assert _restore(new, odd) == []


def test_only_with_the_users_and_only_in_a_restore_that_replaces(pair):
    old, new = pair
    _choose(old[1], OTHER)
    archive = _backup(old)
    assert _restore(new, archive, scope="project") == [] and _restore(new, archive, mode="merge") == []
    assert _restore(new, archive, process_hooks=False) == [], "a drill asks nobody"
    assert rules.NAMES not in backup.read_manifest(_backup(old, include_access=False))


def test_the_copy_before_an_upgrade_names_them_too(pair):
    old, _new = pair
    _choose(old[1], {"security.step_up_local": "on", "app.version": "2.82.0"})
    copy = backup.pre_upgrade(old[0])
    assert copy is not None and backup.read_manifest(copy)[rules.NAMES] == ["security.step_up_local"]


def test_a_copy_from_outside_knows_whose_it_is(pair):
    from smplwise.services.bundle import installation_id
    from smplwise.services.offbox_runtime import mark_of, own_mark

    _old, new = pair
    mine = own_mark(new[1])
    with new[1].connection() as conn:
        assert mine == mark_of(installation_id(conn))
        name = "auto-daily-20261230-020000"
        assert offbox_restore._of_another(conn, {"object": f"{name}-arx0123456789ab.zip.swxb"})
        assert not offbox_restore._of_another(conn, {"object": f"{name}-arx{mine}.zip.swxb"})
        assert not offbox_restore._of_another(conn, {"object": f"{name}.zip.swxb"}), "it does not say"


def test_the_answer_and_the_record_have_the_names(client):
    api = "/api/v1"
    c, db = client, client.app.state.db
    _choose(db, OTHER)
    name = c.post(f"{api}/backups", json={}).json()["name"]
    with db.connection() as conn:
        conn.executemany("DELETE FROM settings WHERE key = ?", [(k,) for k in OTHER])  # as on a new computer
    r = c.post(f"{api}/backups/{name}/restore", json={"mode": "replace", "scope": "project+access", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert r.json()["sign_in_to_choose"] == list(rules.NOT_BACK)
    with db.connection() as conn:
        row = conn.execute("SELECT details_json FROM audit_log WHERE action = 'backup.restore' ORDER BY rowid DESC LIMIT 1").fetchone()
    assert json.loads(row[0])["sign_in_to_choose"] == list(rules.NOT_BACK)
    assert _chosen(db) == {}
