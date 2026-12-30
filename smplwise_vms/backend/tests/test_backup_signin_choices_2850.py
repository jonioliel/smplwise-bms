"""BACKUP-SIGNIN-CHOICES-2850: the narrower choices about signing in and confirming come back on a new computer together with the users, and after that every
administrator signs in and works: in the local network, from outside with a Home Assistant user and from outside with a user of Arx."""
from __future__ import annotations

import dataclasses
import shutil
import types
from pathlib import Path

import pytest
from test_local_identity import GOOD, Lx
from test_mfa_devicekey_2490 import Phone, register
from test_second_factor import bump_step, code_now, enrol, fresh_login

from smplwise import remote_channel
from smplwise.db import Database, get_setting, set_setting
from smplwise.services import backup, step_up
from smplwise.services import backup_access_rules as rules
from smplwise.services import ha_user_auth as hua
from smplwise.services import second_factor as sf
from smplwise.services.settings_store import DEFAULTS

PASSWORD = "long backup password " * 4  # longer than every minimum
SHORT = "twelve chars"
CHOICES = [(key, str(value)) for key, takes in rules.NARROWER.items() for value in ((takes[0], takes[-1]) if isinstance(takes, range) else takes)]
FIRST = {key: str(takes[0]) for key, takes in rules.NARROWER.items()}
LAST = {key: str(takes[-1]) for key, takes in rules.NARROWER.items()}


def _choose(db: Database, values: dict[str, str]) -> None:
    with db.connection() as conn:
        conn.executemany("DELETE FROM settings WHERE key = ?", [(key,) for key in rules.NARROWER])
        for key, value in values.items():
            set_setting(conn, key, value)


def _chosen(db: Database) -> dict[str, str]:
    with db.connection(mode="read") as conn:
        return {key: value for key in rules.NARROWER if (value := get_setting(conn, key)) is not None}


# ---------------------------------------------------------------- what comes back

@pytest.fixture()
def pair(settings):
    """An installation and a new one: (settings, database) of each."""
    out = []
    for name in ("old", "new"):
        s = dataclasses.replace(settings, data_dir=settings.data_dir / name)
        s.data_dir.mkdir(parents=True)
        out.append((s, Database(s.db_path)))
        out[-1][1].migrate()
    return out


def _moved(pair, there: dict[str, str], here: dict[str, str]) -> dict[str, str]:
    (old, old_db), (new, new_db) = pair
    _choose(old_db, there)
    _choose(new_db, here)
    with old_db.connection() as conn:
        archive = backup.backups_dir(old) / backup.create(old, conn)["name"]
    with new_db.connection() as conn:
        backup.restore(new, conn, archive, "replace", "project+access")
    archive.unlink()
    return _chosen(new_db)


def test_each_choice_comes_back_as_it_was(pair):
    assert {f"{k}={v}": _moved(pair, {k: v}, {}) for k, v in CHOICES} == {f"{k}={v}": {k: v} for k, v in CHOICES}
    assert _moved(pair, FIRST, {}) == FIRST and _moved(pair, LAST, {}) == LAST


def test_a_choice_made_on_the_new_computer_stays(pair):
    assert _moved(pair, FIRST, LAST) == LAST


def test_a_choice_that_is_not_narrower_is_for_the_new_computer_to_make(pair):
    assert _moved(pair, {key: DEFAULTS[key] for key in rules.NARROWER}, {}) == {}
    assert _moved(pair, {"security.step_up_minutes": "15", "remote.idle_lock_minutes": "1440", "backup.password_min": "-5", "security.local_password_min": "x"}, {}) == {}


# ---------------------------------------------------------------- and everybody signs in

@pytest.fixture()
def computers(settings, tmp_path, monkeypatch):
    """`moved(choices)`: an installation with these choices, an administrator of Arx and one of Home Assistant; and a new computer that took its backup."""
    middle = (int(sf.time.time()) // sf.PERIOD_S) * sf.PERIOD_S + 15  # no code changes inside a test
    monkeypatch.setattr(sf, "time", types.SimpleNamespace(time=lambda: float(middle)))

    def installation(name: str) -> Lx:
        out = Lx(dataclasses.replace(settings, data_dir=tmp_path / name), tmp_path, monkeypatch)
        out.enable()
        out.flag("u-owner")
        return out

    def moved(choices: dict[str, str]) -> Lx:
        old = installation("old")
        old.bind("u-owner", "system_admin")
        old.ready("noa", "site_admin")
        _choose(old.db, choices)
        r = old.admin.post("/api/v1/backups", json={"backup_password": PASSWORD})
        assert r.status_code == 201, r.text
        new = installation("new")
        restored(new, backup.backups_dir(old.settings) / r.json()["name"], PASSWORD)
        assert _chosen(new.db) == choices
        return new

    yield moved
    hua.reset_for_tests()


def restored(new: Lx, archive: Path, password: str) -> None:
    folder = backup.backups_dir(new.settings)
    folder.mkdir(parents=True, exist_ok=True)
    shutil.copy(archive, folder / archive.name)
    r = new.admin.post(f"/api/v1/backups/{archive.name}/restore",
                       json={"mode": "replace", "scope": "project+access", "confirm": "RESTORE", "backup_password": password})
    assert r.status_code == 200, r.text


def _title(client, prefix: str) -> int:
    return client.patch(f"{prefix}/api/v1/settings", json={"home.title": "Lobby"}).status_code


@pytest.mark.parametrize("choices", [FIRST, LAST], ids=["first", "last"])
def test_every_administrator_signs_in_after_the_restore(computers, choices):
    new = computers(choices)
    assert new.admin.get("/api/v1/me").status_code == 200 and _title(new.admin, "") == 200  # the local network
    assert fresh_login(new, new.owner).status_code == 200  # from outside, Home Assistant
    assert new.client.get("/arx/api/v1/me").json()["user"]["id"] == "u-owner" and _title(new.client, "/arx") == 200
    noa = new.remote()  # from outside, a user of Arx with the password of before, also when it is shorter than a new one has to be
    assert len(GOOD) < int(LAST["security.local_password_min"]) and new.sign_in(noa, "noa").status_code == 200
    assert noa.get("/arx/api/v1/me").json()["user"]["username"] == "noa"


@pytest.mark.parametrize("choices", [FIRST, LAST], ids=["first", "last"])
def test_an_administrator_who_adds_a_factor_signs_in_and_works_with_it(computers, choices):
    new = computers(choices)
    enrol(new, new.owner)
    bump_step(new, "u-owner")
    assert fresh_login(new, new.owner, code_now(new, "u-owner")).status_code == 200
    step_up.forget_user("u-owner")
    assert _title(new.client, "/arx") == 403
    bump_step(new, "u-owner")
    said = {"method": "totp", "code": code_now(new, "u-owner"), "action": "system.configure"}
    assert new.client.post("/arx/api/v1/auth/step-up/verify", json=said).status_code == 200
    assert _title(new.client, "/arx") == 200


@pytest.mark.parametrize("choices", [FIRST, LAST], ids=["first", "last"])
def test_the_local_network_changes_every_choice_whatever_factor_the_administrator_has(computers, choices):
    new = computers(choices)
    assert fresh_login(new, new.owner).status_code == 200
    assert register(new, Phone(), auth_kind="biometric").status_code == 200
    with new.db.connection() as conn:  # the administrator of the local network is the one with the phone
        conn.execute("UPDATE auth_device_keys SET user_id = 'dev-joni'")
        assert step_up.methods_of(conn, "dev-joni") == ["device_key"]
    back = {key: int(DEFAULTS[key]) if DEFAULTS[key].isdigit() else DEFAULTS[key] for key in rules.NARROWER}
    r = new.admin.patch("/api/v1/settings", json=back)
    assert r.status_code == 200, r.text
    assert _chosen(new.db) == {key: DEFAULTS[key] for key in rules.NARROWER}


@pytest.mark.parametrize("mode", ["delay", "lock"])
def test_wrong_passwords_from_elsewhere_do_not_keep_the_administrator_out(computers, mode):
    new = computers({"security.local_lock_mode": "lock"} if mode == "lock" else {})
    elsewhere = new.remote(**{"CF-Connecting-IP": "203.0.113.9"})
    assert {new.sign_in(elsewhere, "noa", "a wrong password").status_code for _ in range(8)} == {401}
    assert new.sign_in(new.remote(**{"CF-Connecting-IP": "198.51.100.7"}), "noa").status_code == 200


def test_an_older_backup_opens_with_its_own_password(computers, tmp_path):
    new = computers(LAST)
    old = backup.backups_dir(dataclasses.replace(new.settings, data_dir=tmp_path / "old"))
    with Database(old.parent / new.settings.db_path.name).connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = 'backup.password_min'")
        older = backup.create(dataclasses.replace(new.settings, data_dir=tmp_path / "old"), conn, backup_password=SHORT)["name"]
    restored(new, old / older, SHORT)
    assert new.sign_in(new.remote(), "noa").status_code == 200


def test_the_stricter_page_policy_differs_only_in_styles_written_inside_a_page(computers):
    new = computers({"remote.csp_enforce": "true"})
    remote_channel.set_csp_enforce(True)  # what the start of the add-on reads
    try:
        page = new.remote().get("/arx/")
    finally:
        remote_channel.set_csp_enforce(False)
    base, strict = (dict(part.split(" ", 1) for part in text.split("; ")) for text in (remote_channel.CSP, page.headers["content-security-policy"]))
    assert page.status_code == 200
    assert {k for k in base.keys() | strict.keys() if base.get(k) != strict.get(k)} == {"style-src", "style-src-elem", "style-src-attr", "report-uri", "report-to"}
    entry = (Path(__file__).parents[3] / "frontend" / "index.html").read_text(encoding="utf-8")
    assert "<style" not in entry and "<script>" not in entry
