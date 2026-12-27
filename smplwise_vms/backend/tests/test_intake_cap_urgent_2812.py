"""INTAKE-CAP-URGENT-2812: a message of danger is taken in and rings also when the allowance of free-text requests is used up; an ordinary one waits for
room as before. FAKES ONLY (the push service, the SMTP server and the WhatsApp transport of the other tests)."""
from __future__ import annotations

import datetime as dt

import pytest
from test_intake_urgent_rings_2811 import CHANNELS, FIRE, PLAIN, SENDER, night, statuses, world  # noqa: F401 - the fixtures
from tickets_world import API

from smplwise.services.tickets import intake
from smplwise.services.tickets.keyring import KEYS

NOW = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)  # the start of an hour: the notification of an hour is counted by it
FULL = ("intake_cap", None)
CAPS = {
    "a day of the sender": {"sender_per_day": 1, "coalesce_min": 1},
    "a week of the sender": {"sender_per_week": 1, "coalesce_min": 1},
    "an hour of the installation": {"installation_per_hour": 10, "coalesce_min": 1},
    "a day of the installation": {"installation_per_day": 50, "coalesce_min": 1},
    "the queue": {"open_max": 50, "coalesce_min": 1},
}


def take(night, text: str, minutes: float = 0) -> tuple[str, str | None]:  # noqa: F811
    with night.db.connection() as conn:
        return intake.accept(conn, key=KEYS.current(create=False)[1], digits=SENDER, content=text, account_key=None, now=NOW + dt.timedelta(minutes=minutes))


def fill(night, count: int, text: str = PLAIN, senders: int = 1) -> None:  # noqa: F811
    """`count` requests that wait: one real one, and copies of it from `senders` other people."""
    did = take(night, text, -30)[1]
    with night.db.connection() as conn:
        names = [r[1] for r in conn.execute("PRAGMA table_info(ticket_intake_drafts)")]
        pick = ", ".join({"id": "'fill-' || ?", "sender_key": f"'fill-' || (? % {senders})"}.get(n, n) for n in names)
        conn.executemany(f"INSERT INTO ticket_intake_drafts({', '.join(names)}) SELECT {pick} FROM ticket_intake_drafts WHERE id = ?", [(i, i, did) for i in range(count - 1)])


@pytest.mark.parametrize("cap", CAPS)
def test_a_danger_is_taken_in_when_the_allowance_is_used_up(night, cap):  # noqa: F811
    night.intake(**CAPS[cap])
    fill(night, 1 if "sender" in cap else 50)
    assert take(night, PLAIN) == FULL
    before = night.rows("SELECT id FROM ticket_intake_drafts")
    reason, did = take(night, FIRE)
    assert reason == "intake_draft" and night.waiting(did)["severity"] == "critical"
    assert len(night.rows("SELECT id FROM ticket_intake_drafts")) == len(before) + 1, "nothing that waited was dropped"
    assert take(night, PLAIN, 5) == FULL, "the way is open to a danger only"


def test_it_rings_in_the_quiet_hours_as_any_urgent_request(night):  # noqa: F811
    night.intake(sender_per_day=1, coalesce_min=1)
    fill(night, 1)
    row = night.waiting(night.message(FIRE))
    assert statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))


def test_a_danger_that_finds_its_own_request_full_opens_another(night):  # noqa: F811
    night.intake(sender_per_day=1)
    did = take(night, PLAIN)[1]
    with night.db.connection() as conn:
        conn.execute("UPDATE ticket_intake_drafts SET message_count = ? WHERE id = ?", (intake.MESSAGES_MAX, did))
    assert take(night, PLAIN, 1) == FULL
    reason, other = take(night, FIRE, 1)
    assert reason == "intake_draft" and other != did


def beyond(night) -> list[dict]:  # noqa: F811
    return night.rows("SELECT * FROM notifications WHERE dedupe_key LIKE 'ticket-intake-beyond:%' ORDER BY rowid")


def test_past_the_bound_a_danger_joins_the_open_one_of_its_sender(night):  # noqa: F811
    night.intake(sender_per_day=1, coalesce_min=1)
    fill(night, 1)
    opened = [take(night, FIRE, 2 * i) for i in range(intake.URGENT_OVER_CAP)]
    assert {reason for reason, _did in opened} == {"intake_draft"}
    night.send()
    rung = night.ringing()
    last = opened[-1][1]
    for i in range(intake.MESSAGES_MAX + 2):  # also when that one is full
        assert take(night, "יש עשן בחניון", 12 + 2 * i) == ("intake_coalesced", last)
    night.send()
    row = night.rows("SELECT * FROM ticket_intake_drafts WHERE id = ?", last)[0]
    assert "יש עשן בחניון" in row["text"] and row["message_count"] == intake.MESSAGES_MAX and row["revision"] == intake.MESSAGES_MAX
    assert len(night.rows("SELECT id FROM ticket_intake_drafts")) == 1 + intake.URGENT_OVER_CAP
    row, = beyond(night)
    assert row["title"] == f"דיווחי סכנה מעבר למכסה: {intake.MESSAGES_MAX + 2}" and night.ringing() == rung + 1
    assert take(night, FIRE, 120)[0] == "intake_draft", "later there is room again"


def test_it_does_not_join_a_request_that_was_decided(night):  # noqa: F811
    night.intake(sender_per_day=1, coalesce_min=1)
    fill(night, 1)
    for i in range(intake.URGENT_OVER_CAP):
        take(night, FIRE, 2 * i)
    with night.db.connection() as conn:
        conn.execute("UPDATE ticket_intake_drafts SET state = 'approved'")
    assert take(night, FIRE, 14) == FULL and beyond(night)[0]["count"] == 1


def test_a_danger_that_finds_no_place_at_all_is_told_once_an_hour(night):  # noqa: F811
    night.intake(sender_per_day=1, coalesce_min=1)
    fill(night, intake.URGENT_OVER_CAP + 1, FIRE)

    def decided(minutes: int) -> None:
        with night.db.connection() as conn:
            conn.execute("UPDATE ticket_intake_drafts SET sender_key = (SELECT sender_key FROM ticket_intake_drafts WHERE id NOT LIKE 'fill-%'), state = 'approved', received_at = ?",
                         (intake._iso(NOW + dt.timedelta(minutes=minutes)),))

    decided(-30)
    night.send()
    rung = night.ringing()
    for minutes in (0, 1, 2):
        assert take(night, FIRE, minutes) == FULL
        night.send()
    row, = beyond(night)
    assert (row["severity"], row["title"], row["count"]) == ("critical", "דיווחי סכנה מעבר למכסה: 3", 3) and "לא נשמרו" in row["body"]
    said = statuses(night.log(row["id"]))
    assert night.ringing() == rung + 1 and set(said) == set(CHANNELS) and said["email"] == said["webpush"] == ("sent", None)
    assert said["whatsapp"] in (("sent", None), ("retry", "rate_limited")), "a second WhatsApp message to one person within seconds waits for its pace"
    assert take(night, PLAIN, 3) == FULL and beyond(night)[0]["count"] == 3, "an ordinary request is not counted"
    decided(50)
    assert take(night, FIRE, 70) == FULL
    night.send()
    assert [r["count"] for r in beyond(night)] == [3, 1] and night.ringing() == rung + 2, "the next hour rings of its own"
    night.ok(night.c.put(f"{API}/notify/policies/ticket.intake_new", json={"resolve_notice": True}))
    for hours, state in ((20, "open"), (25, "resolved")):
        with night.db.connection() as conn:
            intake.janitor(conn, dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=hours))
        assert {r["state"] for r in beyond(night)} == {state}, hours
    night.send()
    assert night.log(row["id"], "resolved") == {} and night.ringing() == rung + 2, "it closes in silence, also where the end of an alert is told"


def test_the_first_danger_of_a_number_always_has_a_place(night):  # noqa: F811
    night.intake(installation_per_hour=10, coalesce_min=1)
    fill(night, intake.URGENT_OVER_CAP_ALL + 10, FIRE, senders=8)
    with night.db.connection() as conn:
        conn.execute("UPDATE ticket_intake_drafts SET sender_key = 'fill-0' WHERE id NOT LIKE 'fill-%'")  # all of them of other people
    reason, did = take(night, FIRE)
    assert reason == "intake_draft"
    assert take(night, FIRE, 2) == ("intake_coalesced", did), "the second is past the common bound"


def test_one_sender_does_not_use_up_the_room_of_the_others(night):  # noqa: F811
    night.intake(installation_per_hour=10, coalesce_min=1)
    fill(night, intake.URGENT_OVER_CAP_ALL + 5, FIRE)
    with night.db.connection() as conn:
        conn.execute("UPDATE ticket_intake_drafts SET sender_key = 'fill-0'")
    assert take(night, FIRE)[0] == "intake_draft"


def test_messages_that_join_an_urgent_request_do_not_ring_again(night):  # noqa: F811
    night.intake(sender_per_day=1)
    fill(night, 1)
    did = night.message(FIRE)
    rung = night.ringing()
    assert rung == 1
    for text in ("אש גדולה", "יש עשן", FIRE):
        assert night.message(text) == did
    assert night.ringing() == rung


def test_the_approval_right_after_does_not_ring_the_same_person_again(night):  # noqa: F811
    night.joni_manages()
    night.policy({"rule": "ticket_managers"}, "ticket.new_unassigned")
    night.intake(sender_per_day=1, coalesce_min=1)
    fill(night, 1)
    did = night.message(FIRE)
    log = night.log(night.new_ticket(night.approve(did))["id"])
    assert log[("webpush", "joni")] == log[("whatsapp", "joni")] == ("skipped", "deduped")
    assert log[("webpush", "mona")] == ("sent", None)


def test_all_the_senders_together_have_a_bound_too(night):  # noqa: F811
    night.intake(installation_per_hour=10, coalesce_min=1)
    fill(night, intake.URGENT_OVER_CAP_ALL - 1, FIRE, senders=8)
    reason, did = take(night, FIRE)
    assert reason == "intake_draft"
    assert take(night, FIRE, 2) == ("intake_coalesced", did) and beyond(night)[0]["count"] == 1
