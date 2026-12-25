"""INTAKE-URGENT-MANAGERS-2820: an urgent request that waits for approval is told also to the managers of its department who may approve it.
FAKES ONLY (the push service, the SMTP server and the WhatsApp transport of the other tests)."""
from __future__ import annotations

import pytest
from conftest import as_user
from test_intake_urgent_rings_2811 import FIRE, MAINT, PLAIN, night, world  # noqa: F401 - the fixtures
from tickets_world import API


@pytest.fixture()
def told(night):  # noqa: F811
    """The notification of the department's managers about a request, or None. joni = administrator, mona = the department's manager."""
    night.managers_too(True)

    def of(did: str) -> dict | None:
        rows = night.rows("SELECT * FROM notifications WHERE dedupe_key = ?", f"ticket-intake-managers:{did}")
        assert len(rows) <= 1
        return rows[0] if rows else None

    return of


def rang(night, row, mode: str = "new") -> dict[str, tuple[str, str | None]]:  # noqa: F811
    return {who: said for (channel, who), said in night.log(row["id"], mode).items() if channel == "webpush"}


def test_the_departments_manager_is_rung_in_the_quiet_hours_and_the_administrator_only_once(night, told):  # noqa: F811
    did = night.message(FIRE)
    row = told(did)
    assert (row["severity"], row["title"], row["subject_kind"]) == ("critical", "פנייה דחופה ממתינה לאישור", "ticket_intake")
    assert night.told(row["id"]) == {"mona"} and rang(night, row) == {"mona": ("sent", None)}
    assert "mona" not in night.told(night.waiting(did)["id"]) and night.ringing() == 2
    assert row["escalate_at"] is None, "the notification of the administrators is the one that is raised again"
    night.message("אש גדולה")
    assert night.ringing() == 2


def test_an_ordinary_request_is_told_as_before(night, told):  # noqa: F811
    did = night.message(PLAIN)
    assert told(did) is None and night.told(night.waiting(did)["id"]) == {"joni"}


def test_a_waiting_request_that_becomes_urgent_is_told_to_the_manager(night, told):  # noqa: F811
    did = night.message("שלום")
    assert told(did) is None
    assert night.message(FIRE) == did
    assert rang(night, told(did)) == {"mona": ("sent", None)}


def test_a_manager_who_is_an_administrator_too_is_told_once(night, told):  # noqa: F811
    night.joni_manages()
    did = night.message(FIRE)
    assert night.told(told(did)["id"]) == {"mona"} and night.ringing() == 2


def test_a_manager_is_told_also_where_the_administrators_turned_theirs_off(night, told):  # noqa: F811
    night.joni_manages()
    night.ok(night.c.put(f"{API}/notify/policies/ticket.intake_new", json={"enabled": False}))
    assert night.told(told(night.message(FIRE))["id"]) == {"joni", "mona"}


def test_the_people_the_settings_name_are_told_and_nobody_twice(night, told):  # noqa: F811
    night.policy({"rule": "users", "user_ids": ["dev-joni", "dev-mona"]}, "ticket.intake_urgent")
    assert night.told(told(night.message(FIRE))["id"]) == {"mona"}, "joni knows from the first one"


def test_a_manager_for_whom_the_first_one_did_not_ring_is_rung(night, told):  # noqa: F811
    night.joni_manages()
    night.ok(night.c.put(f"{API}/notify/policies/ticket.intake_new", json={"channels": {"inbox": True, "email": True}}))
    row = told(night.message(FIRE))
    assert night.told(row["id"]) == {"joni", "mona"} and rang(night, row)["joni"] == ("sent", None)


def test_people_the_settings_name_are_told_where_the_department_has_no_manager(night, told):  # noqa: F811
    night.ok(night.c.put(f"{API}/tickets/admin/departments/{MAINT}/members/user/dev-mona", json={"role": "member", "notify_new": True}))
    night.ok(night.c.put(f"{API}/notify/policies/ticket.intake_new", json={"enabled": False}))
    night.policy({"rule": "users", "user_ids": ["dev-joni"]}, "ticket.intake_urgent")
    assert night.told(told(night.message(FIRE))["id"]) == {"joni"}


@pytest.mark.parametrize("name", ["intake_managers.anyone_to_tell", "notify_bridge.urgent_severity"])
def test_a_failure_on_the_way_loses_neither_the_request_nor_the_first_notification(night, told, monkeypatch, name):  # noqa: F811
    from smplwise.services.tickets import intake_managers, notify_bridge

    def broken(*_a, **_k):
        raise RuntimeError("broken")

    module, attr = name.split(".")
    monkeypatch.setattr({"intake_managers": intake_managers, "notify_bridge": notify_bridge}[module], attr, broken)
    did = night.message(FIRE)
    assert night.rows("SELECT state FROM ticket_intake_drafts WHERE id = ?", did) and night.waiting(did)["severity"] == "critical"


@pytest.mark.parametrize("what", ["member", "no department", "department closed"])
def test_whoever_may_not_approve_is_not_told(night, told, what):  # noqa: F811
    if what == "member":
        night.ok(night.c.put(f"{API}/tickets/admin/departments/{MAINT}/members/user/dev-mona", json={"role": "member", "notify_new": True}))
    elif what == "no department":
        night.intake(default_department=None)
    else:
        with night.db.connection() as conn:
            conn.execute("UPDATE ticket_departments SET active = 0 WHERE id = ?", (MAINT,))
    did = night.message(FIRE)
    assert told(did) is None and night.waiting(did)["severity"] in ("critical", "info")


def test_who_sees_it_is_who_may_approve_it_now(night, told):  # noqa: F811
    nid = told(night.message(FIRE))["id"]

    def seen(user: str) -> bool:
        return nid in {n["id"] for n in night.ok(night.c.get(f"{API}/notifications", headers=as_user(user)))["notifications"]}

    assert seen("mona")
    night.ok(night.c.put(f"{API}/tickets/admin/departments/{MAINT}/members/user/dev-mona", json={"role": "member", "notify_new": True}))
    assert not seen("mona")


def test_the_approval_closes_it_and_does_not_ring_the_manager_again(night, told):  # noqa: F811
    night.policy({"rule": "ticket_managers"}, "ticket.new_unassigned")
    did = night.message(FIRE)
    before = night.ringing()
    row = night.new_ticket(night.approve(did, user="mona"))
    assert told(did)["state"] == "resolved" and night.waiting(did)["state"] == "resolved"
    assert rang(night, row).get("mona") == ("skipped", "deduped") and night.ringing() == before


def test_a_rejection_closes_it(night, told):  # noqa: F811
    did = night.message(FIRE)
    url = f"{API}/tickets/intake/drafts/{did}"
    night.ok(night.c.post(f"{url}/reject", json={"revision": night.c.get(url).json()["revision"], "reason": "not_a_request"}))
    assert told(did)["state"] == "resolved"


def test_where_urgent_is_not_critical_the_manager_is_told_without_a_ring_at_night(night, told):  # noqa: F811
    night.tickets_settings(urgent_is_critical=False)
    row = told(night.message(FIRE))
    assert row["severity"] == "alert" and rang(night, row) == {"mona": ("skipped", "quiet_hours")}
