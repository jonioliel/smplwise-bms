"""RESTORE-KEEPS-REMOVED-2810: what was taken off since a backup was made stays off when it is restored. An address of the outgoing mail that left
the list with its person, and a decision that days need no bill that was taken back. When nobody can know whether an address left, it gets nothing
until an administrator approves it. Every mail goes to a fake SMTP server on 127.0.0.1; all names and addresses are invented."""
from __future__ import annotations

import json

import pytest
from test_bill_draft_cleanup_2800 import bills, first_bill  # noqa: F401 - the accounts of a kind of bills
from test_energy_billing_api import w  # noqa: F401 - a fixture of theirs
from test_notify_mail_people_2800 import ADMIN, API, NOBODY, OPS2, OPS3, _erase, _fault, _got, _own, _save, _send, fake_push, mail, smtp  # noqa: F401
from test_water_billing_s3 import app  # noqa: F401 - a fixture of theirs

from smplwise.audit import audit
from smplwise.services import backup, customer_restore, local_identity_store, local_privacy, notify_mail_people

pytestmark = pytest.mark.usefixtures("daytime_clock")

SCOPES = pytest.mark.parametrize("scope", ["project", "project+access"])


def _archive(db, settings, **what):
    with db.connection() as conn:
        return backup.backups_dir(settings) / backup.create(settings, conn, **what)["name"]


def _restore(db, settings, path, mode="replace", scope="project", **more) -> dict:
    with db.connection() as conn:
        out = backup.restore(settings, conn, path, mode=mode, scope=scope, **more)
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        return out


def _lists(world) -> tuple[list[str], list[str]]:
    """Who gets the mail, and who waits for an approval."""
    said = world.c.get(f"{API}/notify/email").json()
    assert world.c.get(f"{API}/notify/settings").json()["email"].get("waiting") == said.get("waiting")
    return said["recipients"], said.get("waiting") or []


def _mailed(world, key: str) -> list[str]:
    """Who gets the mail about a fault of the system."""
    _send(world)
    world.smtp.messages.clear()
    _fault(world, key)
    _send(world)
    return _got(world)


def _told(world) -> list[dict]:
    """The notices that addresses wait, the open ones."""
    with world.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE dedupe_key = 'notify.channel:email:waiting' AND state != 'resolved'")]


# ---------------------------------------------------------------- an address that left

@SCOPES
@pytest.mark.parametrize("by_person", [True, False])
def test_the_address_of_an_erased_person_does_not_come_back(mail, settings, scope, by_person):  # noqa: F811
    _save(mail, ADMIN, OPS3, by_person=by_person)
    path = _archive(mail.db, settings)
    _erase(mail, "ops3")
    said = _restore(mail.db, settings, path, scope=scope)
    assert _lists(mail) == ([ADMIN], []) and _told(mail) == []
    assert _mailed(mail, "after") == [ADMIN]
    assert said["mail_recipients"] == {"left": 1, "waiting": 0}


@SCOPES
def test_the_address_a_person_does_not_have_any_more_does_not_come_back(mail, settings, scope):  # noqa: F811
    _save(mail, ADMIN, OPS2, OPS3)
    path = _archive(mail.db, settings)
    with mail.db.connection() as conn:
        conn.execute("UPDATE users SET email = 'lee@example.test' WHERE id = 'dev-ops3'")
        assert notify_mail_people.leaves(conn, OPS3)
    said = _restore(mail.db, settings, path, scope=scope)
    assert _lists(mail) == ([ADMIN, OPS2], [])
    assert said["mail_recipients"] == {"left": 1, "waiting": 0}


def test_with_the_last_address_the_administrators_are_told(mail, settings):  # noqa: F811
    _save(mail, OPS3)
    path = _archive(mail.db, settings)
    _save(mail, ADMIN)
    _erase(mail, "ops3")
    _restore(mail.db, settings, path)
    assert _lists(mail) == ([], [])
    with mail.db.connection(mode="read") as conn:
        assert [r["state"] for r in conn.execute("SELECT state FROM notifications WHERE dedupe_key = ?", (notify_mail_people.EMPTY,))] == ["open"]


# ---------------------------------------------------------------- an address nobody can know about

def _was_somebodys(world) -> None:
    """The desk's address became a person's own since, and then was not."""
    _own(world, ops2=NOBODY)
    with world.db.connection() as conn:
        conn.execute("UPDATE users SET email = NULL WHERE id = 'dev-ops2'")
        assert notify_mail_people.leaves(conn, NOBODY)


def test_an_address_nobody_can_know_about_waits_for_an_administrator(mail, settings):  # noqa: F811
    _save(mail, ADMIN, NOBODY)
    path = _archive(mail.db, settings)
    _was_somebodys(mail)
    said = _restore(mail.db, settings, path)
    assert _mailed(mail, "before") == [ADMIN]
    assert _lists(mail) == ([ADMIN], [NOBODY]) and said["mail_recipients"] == {"left": 0, "waiting": 1}
    [row] = _told(mail)
    assert "אישור" in row["body"] and row["link"] == notify_mail_people.LINK and "desk" not in json.dumps(row, ensure_ascii=False)

    assert _save(mail, ADMIN)["waiting"] == [NOBODY], "a save that does not name it leaves it"
    assert len(_told(mail)) == 1
    said = _save(mail, ADMIN, NOBODY)
    assert (said["recipients"], said["waiting"]) == ([ADMIN, NOBODY], [])
    assert _told(mail) == [] and _mailed(mail, "approved") == sorted([ADMIN, NOBODY])


def test_an_administrator_takes_a_waiting_address_off(mail, settings):  # noqa: F811
    _save(mail, ADMIN, NOBODY)
    path = _archive(mail.db, settings)
    _was_somebodys(mail)
    _restore(mail.db, settings, path)
    assert _save(mail, ADMIN, waiting=[OPS2, NOBODY.upper()])["waiting"] == [NOBODY], "nothing is added to the ones that wait"
    assert _save(mail, ADMIN, waiting=[])["waiting"] == [] and _told(mail) == []
    with mail.db.connection(mode="read") as conn:
        changed = [json.loads(r[0])["changed"] for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'notify.email.update' ORDER BY rowid")]
    assert changed[-2:] == [[], ["waiting"]]
    r = mail.c.put(f"{API}/notify/email", json={**mail.c.get(f"{API}/notify/email").json(), "waiting": "desk@example.test"})
    assert r.status_code == 422 and r.json()["code"] == "email_invalid"


def test_a_backup_without_the_people_cannot_say(mail, settings):  # noqa: F811
    _save(mail, ADMIN, OPS2, OPS3)
    path = _archive(mail.db, settings, include_access=False)
    _erase(mail, "ops3")
    _restore(mail.db, settings, path)
    assert _lists(mail) == ([ADMIN, OPS2], [OPS3]), "the address of a person of today did not leave"


def test_an_address_that_waits_leaves_with_its_person_and_waits_again_after_another_restore(mail, settings):  # noqa: F811
    _save(mail, ADMIN, NOBODY)
    path = _archive(mail.db, settings)
    _was_somebodys(mail)
    for _ in range(2):
        _restore(mail.db, settings, path)
        assert _lists(mail) == ([ADMIN], [NOBODY]) and len(_told(mail)) == 1
    _was_somebodys(mail)
    assert _lists(mail) == ([ADMIN], []) and _told(mail) == []


@SCOPES
def test_an_address_that_would_be_nobodys_by_the_backup_waits(mail, settings, scope):  # noqa: F811
    """It is a person's own today, and the backup is from before."""
    _own(mail, ops3="")
    _save(mail, ADMIN, OPS3)
    path = _archive(mail.db, settings)
    _own(mail, ops3=OPS3)
    _restore(mail.db, settings, path, scope=scope)
    assert _lists(mail) == (([ADMIN, OPS3], []) if scope == "project" else ([ADMIN], [OPS3]))


# ---------------------------------------------------------------- what is restored as before

@SCOPES
def test_the_addresses_of_today_and_of_the_people_of_today_are_restored(mail, settings, scope):  # noqa: F811
    _save(mail, ADMIN, NOBODY, OPS2)
    path = _archive(mail.db, settings)
    _save(mail, NOBODY.upper())
    said = _restore(mail.db, settings, path, scope=scope)
    assert _lists(mail) == ([ADMIN, NOBODY, OPS2], []) and _told(mail) == []
    assert said["mail_recipients"] == {"left": 0, "waiting": 0}


def test_on_an_installation_that_does_not_know_the_people_they_come_with_their_addresses(mail, settings):  # noqa: F811
    _save(mail, ADMIN, OPS3, NOBODY)
    path = _archive(mail.db, settings)
    with mail.db.connection() as conn:
        conn.execute("UPDATE notify_settings SET email_json = '{}'")
        conn.execute("PRAGMA defer_foreign_keys = ON")
        conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-ops3'")
        conn.execute("DELETE FROM users WHERE id = 'dev-ops3'")
    _restore(mail.db, settings, path, scope="project+access")
    assert _lists(mail) == ([ADMIN, OPS3], [NOBODY])


def test_a_merge_leaves_the_list_of_today(mail, settings):  # noqa: F811
    _save(mail, ADMIN, OPS3, NOBODY)
    path = _archive(mail.db, settings)
    _erase(mail, "ops3")
    _save(mail, ADMIN)
    said = _restore(mail.db, settings, path, mode="merge")
    assert _lists(mail) == ([ADMIN], []) and said["mail_recipients"] == {"left": 0, "waiting": 0}


def test_the_drill_tells_nobody(mail, settings):  # noqa: F811
    _save(mail, ADMIN, NOBODY)
    path = _archive(mail.db, settings)
    _was_somebodys(mail)
    assert _restore(mail.db, settings, path, process_hooks=False)["mail_recipients"]["waiting"] == 1
    assert _told(mail) == []


def test_the_log_of_the_restore_counts_and_names_no_address(mail, settings):  # noqa: F811
    _save(mail, ADMIN, NOBODY, OPS3)
    name = _archive(mail.db, settings).name
    _was_somebodys(mail)
    _erase(mail, "ops3")
    r = mail.c.post(f"{API}/backups/{name}/restore", json={"mode": "replace", "confirm": "RESTORE", "safety_backup_password": "a long enough password"})
    assert r.status_code == 200, r.text
    with mail.db.connection(mode="read") as conn:
        [(details,)] = [tuple(x) for x in conn.execute("SELECT details_json FROM audit_log WHERE action = 'backup.restore'")]
    assert r.json()["mail_recipients"] == json.loads(details)["mail_recipients"] == {"left": 1, "waiting": 1} and "example.test" not in details


# ---------------------------------------------------------------- a user whose details were deleted

UID = "l_ops3"  # the shape every user of Arx has: a restore takes in no other one with a password (services/backup._unsafe_rows)


def _signs_in_here(world) -> None:
    """A user of Arx with a password, a grant and a view of the cameras under their name."""
    with world.db.connection() as conn:
        local_identity_store.insert_local_user(conn, UID, "ops3", "ops3", "2026-12-01T08:00:00Z", OPS3, None, "night shift")
        grant = dict(conn.execute("SELECT * FROM bindings WHERE subject_id = 'dev-ops3' AND revoked_at IS NULL").fetchone()) | {"id": "grant-ops3", "subject_id": UID}
        conn.execute(f"INSERT INTO bindings({', '.join(grant)}) VALUES({', '.join('?' * len(grant))})", tuple(grant.values()))
        conn.execute("INSERT INTO auth_local_credentials(user_id, password_hash, set_at, updated_at) VALUES(?, 'not a hash', '2026-12-01T08:00:00Z', '2026-12-01T08:00:00Z')", (UID,))
        conn.execute("INSERT INTO saved_views(id, name, cameras_json, cols, rows, shared, kiosk, owner_user_id, owner_username, created_at, updated_at) "
                     "VALUES('view-1', 'gates', '[]', 1, 1, 0, 0, ?, 'ops3', '2026-12-01T08:00:00Z', '2026-12-01T08:00:00Z')", (UID,))


def _is_here(world) -> dict:
    with world.db.connection(mode="read") as conn:
        one = lambda sql: conn.execute(sql, (UID,)).fetchone()  # noqa: E731
        return {"user": tuple(one("SELECT username, display_name, email, notes, active, purged_at FROM users WHERE id = ?")),
                "passwords": one("SELECT COUNT(*) FROM auth_local_credentials WHERE user_id = ?")[0],
                "grants": one("SELECT COUNT(*) FROM bindings WHERE subject_id = ? AND revoked_at IS NULL")[0],
                "names": [r[0] for r in conn.execute("SELECT owner_username FROM saved_views WHERE owner_user_id = ?", (UID,))]}


def _purges_logged(world) -> list[dict]:
    with world.db.connection(mode="read") as conn:
        return [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = ?", (local_privacy.AUDIT_PURGED,))]


@SCOPES
@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_a_user_whose_details_were_deleted_stays_deleted(mail, settings, scope, mode):  # noqa: F811
    _signs_in_here(mail)
    path = _archive(mail.db, settings)
    with mail.db.connection() as conn:
        assert local_identity_store.revoke_user_bindings(conn, UID, "2026-12-02T08:00:00Z")
        conn.execute("UPDATE users SET active = 0 WHERE id = ?", (UID,))
        local_privacy.purge_user(conn, UID)
    before = _is_here(mail)
    assert before["user"][:5] == ("purged-l_ops3", local_privacy.ANON_NAME, None, None, 0) and before["user"][5]
    assert (before["passwords"], before["grants"], before["names"]) == (0, 0, [None])
    for _ in range(2):
        said = _restore(mail.db, settings, path, mode=mode, scope=scope)
        assert _is_here(mail) == before
        assert UID not in (said["passwords"] or {}).get("need_reset", []), "nobody is asked for a password for them"
    logged = _purges_logged(mail)
    came_in = scope == "project+access" and mode == "replace"  # a merge brings nothing of somebody who is here and was deleted, so it has nothing to say
    assert [d["by"] for d in logged] == (["restore"] * 2 if came_in else []) and OPS3 not in json.dumps(logged)


def test_who_the_log_says_was_deleted_is_deleted_again(mail, settings):  # noqa: F811
    """A restore before this rule brought them back."""
    _signs_in_here(mail)
    with mail.db.connection() as conn:
        audit(conn, actor=None, action=local_privacy.AUDIT_PURGED, decision="allowed", resource_type="user", resource_id=UID, details={"by": "retention"})
    path = _archive(mail.db, settings)
    _restore(mail.db, settings, path, scope="project+access")
    now = _is_here(mail)
    assert now["user"][:5] == ("purged-l_ops3", local_privacy.ANON_NAME, None, None, 0) and now["user"][5]
    assert (now["passwords"], now["grants"], now["names"]) == (0, 0, [None])


def test_a_user_who_was_only_taken_off_comes_back_with_the_users(mail, settings):  # noqa: F811
    _signs_in_here(mail)
    path = _archive(mail.db, settings)
    before = _is_here(mail)
    with mail.db.connection() as conn:
        local_identity_store.mark_user_deleted(conn, UID, "2026-12-02T08:00:00Z", None)
        local_identity_store.revoke_user_bindings(conn, UID, "2026-12-02T08:00:00Z")
    _restore(mail.db, settings, path, scope="project+access")
    assert _is_here(mail) == before and before["grants"] and _purges_logged(mail) == []


# ---------------------------------------------------------------- days that need no bill

SEPTEMBER = {"from": "2026-09-01", "to": "2026-09-30"}


@pytest.fixture()
def given_up(bills):  # noqa: F811
    """September was cancelled, and it was decided that it needs no bill."""
    b = bills("off")
    b.cancel(first_bill(b, "off"))
    b.post(f"/accounts/{b.aid}/days-without-bill", {**SEPTEMBER, "reason": "הדירה הייתה ריקה"})
    return b


def _decided(b) -> list[tuple[str, str]]:
    return [(g["from"], g["to"]) for g in b.status()["days_given_up"]]


def test_a_decision_that_was_taken_back_does_not_come_back_with_a_merge(given_up, settings):
    b = given_up
    path = _archive(b.db, settings)
    assert b.c.delete(f"{b.base}/accounts/{b.aid}/days-without-bill", params=SEPTEMBER).status_code == 200
    for _ in range(2):
        said = _restore(b.db, settings, path, mode="merge")
        assert _decided(b) == [] and b.gaps() == [{**SEPTEMBER, "cancelled": True}]
        assert said["customers_left_out"] == {"given_up": 1}


def test_a_decision_that_stands_is_not_touched_and_a_full_restore_brings_it_back(given_up, settings):
    b = given_up
    path = _archive(b.db, settings)
    assert _restore(b.db, settings, path, mode="merge")["customers_left_out"] == {} and _decided(b) == [("2026-09-01", "2026-09-30")]
    assert b.c.delete(f"{b.base}/accounts/{b.aid}/days-without-bill", params=SEPTEMBER).status_code == 200
    _restore(b.db, settings, path)
    assert _decided(b) == [("2026-09-01", "2026-09-30")]


def test_an_account_that_is_not_here_comes_in_with_its_decisions(given_up):
    b = given_up
    keys = [f"billing.given_up.{b.kind}.{aid}" for aid in ("somebody-elses", b.aid)]
    data = {"settings": [{"key": k, "value": "[]"} for k in keys]}
    with b.db.connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (keys[1],))
        left = customer_restore.leave_out(conn, data)
    assert [r["key"] for r in data["settings"]] == keys[:1] and left == {"given_up": 1}
