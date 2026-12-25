"""CUSTOMER-RESTORE-ACCESS-2800, from its second review: the mark "receives the bills" after every order of restores is of the person it was given
to, and only when the office did not take it since. Every name and number is invented."""
from __future__ import annotations

import pytest
from test_customer_restore_2790 import archive as older_archive
from test_customer_restore_2790 import restore, rows
from test_customer_restore_access_review_2800 import GIL, PEOPLE, RON, archive, home, off, person, sees  # noqa: F401 - the family of A-5
from test_customers_2780 import ask, g  # noqa: F401 - the customers' world

from smplwise.services import customer_restore

NUMBER = "050-000-0131"  # Ron's, on his card in `home`


def change(g, card: str, **by_now) -> None:  # noqa: F811
    revision = rows(g, "SELECT revision FROM tenant_cards WHERE id = ?", card)[0][0]
    r = g.c.patch(f"/api/v1/tenants/cards/{card}", json={"revision": revision, **by_now})
    assert r.status_code == 200, r.text


def who_sees(g) -> dict:  # noqa: F811
    return dict(rows(g, PEOPLE, g.home))


def forget_the_log(g) -> None:  # noqa: F811
    """What was said of the people of a customer is older than the days the log is kept for."""
    with g.db.connection() as conn:
        conn.execute("DELETE FROM audit_log WHERE action LIKE 'customers.%'")


def test_a_card_that_was_not_here_before_the_restore_is_read_as_the_database_gives_it(home):  # noqa: F811
    g = home  # noqa: F811
    with g.db.connection() as conn:
        assert customer_restore.end_marks(conn, customer_restore.Today({}, set(), {})) == 0
    assert who_sees(g) == {g.dana: 1, g.ron: 1}


@pytest.mark.parametrize("marked_again", [True, False], ids=["marked again", "not marked again"])
@pytest.mark.parametrize("by_now", [{"name": GIL, "phone": "050-000-0132"}, {"phone": "050-000-0132"}], ids=["name and number", "number"])
def test_a_card_that_is_somebody_else_today_comes_back_without_the_mark(home, by_now, marked_again):  # noqa: F811
    """The backup brings its own customers and marks. Today the card says somebody else than in it, and the change of the number ended the mark."""
    g = home  # noqa: F811
    path = archive(g)
    change(g, g.ron, **by_now)
    if marked_again:
        sees(g, g.home, g.ron)
    for time in ("once", "twice"):
        out = restore(g, path)
        assert who_sees(g) == {g.dana: 1, g.ron: 0}, time
        assert out["customers_left_out"].get("marks") == 1, time
    sees(g, g.home, g.ron)
    assert who_sees(g) == {g.dana: 1, g.ron: 1}, "until the office marks him again"


def test_a_mark_that_ended_with_the_number_stays_ended_through_two_backups(home):  # noqa: F811
    """The older backup brings the first number back to the card, and the newer one the mark that ended when it was changed."""
    g = home  # noqa: F811
    older, path = older_archive(g, "2.78"), archive(g)
    change(g, g.ron, phone="050-000-0132")
    restore(g, older)
    assert who_sees(g) == {g.dana: 1, g.ron: 0}
    restore(g, path)
    assert who_sees(g) == {g.dana: 1, g.ron: 0}


@pytest.mark.parametrize("since", ["does not see", "taken off"])
def test_a_mark_that_was_taken_stays_taken_when_the_log_is_not_there_any_more(home, since):  # noqa: F811
    g = home  # noqa: F811
    path = archive(g)
    off(g, g.home, g.ron) if since == "taken off" else sees(g, g.home, g.ron, False)
    forget_the_log(g)
    for time in ("once", "twice"):
        restore(g, path)
        assert who_sees(g) == {g.dana: 1, g.ron: 0}, time


def test_a_separation_says_it_also_of_who_is_not_in_the_log(home):  # noqa: F811
    """The log from before the separation is gone, and he was saved again without a word about the bills."""
    g = home  # noqa: F811
    path = archive(g)
    forget_the_log(g)
    now = ask(g, "GET", f"/{g.home}")
    ask(g, "POST", f"/{g.home}/separate", {"revision": now["revision"], "name": "דנה לוי"})
    ask(g, "POST", f"/{g.home}/contacts", {"card_id": g.ron})
    restore(g, path)
    assert who_sees(g) == {g.dana: 0, g.ron: 0}


def test_a_last_day_that_was_written_since_the_backup_holds(home):  # noqa: F811
    """A turnover gives the mark a last day (customer_turnover._stop_bills)."""
    g = home  # noqa: F811
    path = archive(g)
    with g.db.connection() as conn:
        conn.execute("UPDATE customer_contacts SET bills_until = '2026-08-31' WHERE card_id = ?", (g.ron,))
    for time in ("once", "twice"):
        assert "marks" not in restore(g, path)["customers_left_out"], "nobody lost the mark"
        assert rows(g, "SELECT card_id, sees_bills, bills_until FROM customer_contacts WHERE card_id = ?", g.ron) == [(g.ron, 1, "2026-08-31")], time
    assert rows(g, "SELECT bills_until FROM customer_contacts WHERE card_id = ?", g.dana) == [(None,)]


def test_a_merge_does_not_let_a_resident_see_the_bills_of_a_customer_who_is_somebody_else_today(home):  # noqa: F811
    """Gil's card went with an older backup, and the customer passed to another family before the newer one was merged."""
    g = home  # noqa: F811
    older = older_archive(g, "2.78")
    gil = person(g, GIL, "050-000-0133")
    sees(g, g.home, gil)
    newer = archive(g)
    restore(g, older)
    assert gil not in who_sees(g)
    now = ask(g, "GET", f"/{g.home}")
    ask(g, "PATCH", f"/{g.home}", {"revision": now["revision"], "name": "אורי כהן"})
    restore(g, newer, "merge")
    assert not who_sees(g).get(gil)


def until(g, card: str) -> list:  # noqa: F811
    return rows(g, "SELECT sees_bills, bills_until FROM customer_contacts WHERE card_id = ?", card)


@pytest.mark.parametrize("log", ["a turnover of today", "a turnover of before"])
def test_a_last_day_holds_through_a_backup_without_the_mark_and_a_newer_one(home, log):  # noqa: F811
    """Gil's bills ended with a turnover. The older backup knows him without the mark, the newer one with it and without a last day. A turnover
    of before this version said nothing of the day in the log."""
    from smplwise.services import customer_turnover

    g = home  # noqa: F811
    gil = person(g, GIL, "050-000-0133")
    ask(g, "POST", f"/{g.home}/contacts", {"card_id": gil})
    older = archive(g)
    sees(g, g.home, gil)
    newer = archive(g)
    with g.db.connection() as conn:
        if log == "a turnover of today":
            customer_turnover._stop_bills(conn, gil, {"from": g.home, "ends_on": "2026-08-31", "stopped": []})
        else:
            conn.execute("UPDATE customer_contacts SET bills_until = '2026-08-31' WHERE card_id = ?", (gil,))
    for time in ("once", "twice"):
        restore(g, older)
        assert until(g, gil) == [(0, None)], time
        restore(g, newer)
        assert until(g, gil) == [(1, "2026-08-31")], time
    sees(g, g.home, gil)
    restore(g, newer)
    assert until(g, gil) == [(1, None)], "the office gave them again, without a last day"


@pytest.mark.parametrize("since", ["does not see", "taken off"])
def test_a_mark_that_was_taken_stays_taken_through_two_backups_without_the_log(home, since):  # noqa: F811
    """What only the rows of today say is not lost with the first of two restores."""
    g = home  # noqa: F811
    gil = person(g, GIL, "050-000-0133")
    ask(g, "POST", f"/{g.home}/contacts", {"card_id": gil})
    older = archive(g)
    sees(g, g.home, gil)
    newer = archive(g)
    off(g, g.home, gil) if since == "taken off" else sees(g, g.home, gil, False)
    forget_the_log(g)
    restore(g, older)
    assert "marks" in restore(g, newer)["customers_left_out"]
    assert who_sees(g) == {g.dana: 1, g.ron: 1, gil: 0}


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_a_last_day_holds_when_the_log_does_not_say_any_more_who_was_marked(home, mode):  # noqa: F811
    """The row of the mark is older than the days the log is kept for, and the one of the turnover is there."""
    from smplwise.services import customer_turnover

    g = home  # noqa: F811
    older = archive(g)
    gil = person(g, GIL, "050-000-0133")
    sees(g, g.home, gil)
    newer = archive(g)
    forget_the_log(g)
    with g.db.connection() as conn:
        customer_turnover._stop_bills(conn, gil, {"from": g.home, "ends_on": "2026-08-31", "stopped": []})
    for time in ("once", "twice"):
        restore(g, older)
        assert gil not in who_sees(g), time
        restore(g, newer, mode)
        assert until(g, gil) == [(1, "2026-08-31")], time
    restore(g, newer)
    assert until(g, gil) == [(1, "2026-08-31")], "and once more over itself"


@pytest.mark.parametrize("mode", ["replace", "merge"])
@pytest.mark.parametrize("before", ["he was marked", "the mark was taken first", "without the log"])
def test_a_card_of_another_person_does_not_give_the_first_one_his_mark_through_two_backups(home, before, mode):  # noqa: F811
    """A backup from before the card, one where it is Gil's, with his mark, and then the card is Noa's, who was marked as well. The first restore
    takes the card, and the second one brings Gil back with the number that is not hers."""
    g = home  # noqa: F811
    older = archive(g)
    card = person(g, GIL, "050-000-0133")
    sees(g, g.home, card)
    gils = archive(g)
    if before == "the mark was taken first":
        sees(g, g.home, card, False)
    change(g, card, name="נועה גל", phone="050-000-0134")
    sees(g, g.home, card)
    noas = archive(g)
    if before == "without the log":
        forget_the_log(g)
    restore(g, older)
    assert card not in who_sees(g)
    assert restore(g, gils, mode)["customers_left_out"].get("marks") == 1
    assert who_sees(g) == {g.dana: 1, g.ron: 1, card: 0}
    restore(g, older)
    assert card not in who_sees(g)
    restore(g, noas, mode)
    assert rows(g, "SELECT name FROM tenant_cards WHERE id = ?", card) == [("נועה גל",)]


def back_with_gil(g) -> tuple:  # noqa: F811
    """Gil was marked, and then the card was Noa's, who was marked. A backup without the card was restored, and the one of Gil merged into it."""
    older = archive(g)
    card = person(g, GIL, "050-000-0133")
    sees(g, g.home, card)
    gils = archive(g)
    change(g, card, name="נועה גל", phone="050-000-0134")
    with g.db.connection() as conn:  # long before the restores
        conn.execute("UPDATE tenant_cards SET phone_changed_at = '2026-01-01T00:00:00Z' WHERE id = ?", (card,))
    sees(g, g.home, card)
    noas = archive(g)
    restore(g, older)
    restore(g, gils, "merge")
    assert who_sees(g) == {g.dana: 1, g.ron: 1, card: 0}
    return card, gils, noas


def test_a_note_on_a_card_that_came_back_does_not_give_the_mark_back(home):  # noqa: F811
    """The card says Gil again, and was written here since: that says who it is of, and not that he receives the bills."""
    g = home  # noqa: F811
    card, gils, _ = back_with_gil(g)
    change(g, card, note="מפתח נוסף אצל השכן")
    for time in ("once", "twice"):
        restore(g, gils)
        assert who_sees(g) == {g.dana: 1, g.ron: 1, card: 0}, time


def test_who_the_office_marked_after_a_restore_keeps_it_with_the_first_number(home):  # noqa: F811
    """The number is older than the one that a restore took away, and the office said since that the bills are his."""
    g = home  # noqa: F811
    card, _, noas = back_with_gil(g)
    sees(g, g.home, card)
    newest = archive(g)
    for time in ("once", "twice"):
        assert "marks" not in restore(g, newest)["customers_left_out"], time
        assert who_sees(g) == {g.dana: 1, g.ron: 1, card: 1}, time
    restore(g, noas)
    assert who_sees(g)[card] == 0, "and she, whose number is not on the card any more, does not"


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_the_person_of_the_new_number_keeps_the_mark_through_two_backups(home, mode):  # noqa: F811
    """The newest backup has the number that is on the card today."""
    g = home  # noqa: F811
    older = archive(g)
    card = person(g, GIL, "050-000-0133")
    change(g, card, name="נועה גל", phone="050-000-0134")
    sees(g, g.home, card)
    newest = archive(g)
    restore(g, older)
    assert "marks" not in restore(g, newest, mode)["customers_left_out"]
    assert who_sees(g) == {g.dana: 1, g.ron: 1, card: 1}


# ================================================================ whoever is owed them keeps them

def test_going_back_and_forward_again_keeps_the_marks(home):  # noqa: F811
    """A backup from before Gil was marked, and then the newest one: nobody took anything."""
    g = home  # noqa: F811
    gil = person(g, GIL, "050-000-0133")
    ask(g, "POST", f"/{g.home}/contacts", {"card_id": gil})
    before = archive(g)
    sees(g, g.home, gil)
    newest = archive(g)
    restore(g, before)
    assert who_sees(g) == {g.dana: 1, g.ron: 1, gil: 0}
    assert "marks" not in restore(g, newest)["customers_left_out"]
    assert who_sees(g) == {g.dana: 1, g.ron: 1, gil: 1}


def test_the_same_people_keep_the_marks_also_without_the_log(home):  # noqa: F811
    g = home  # noqa: F811
    path = archive(g)
    forget_the_log(g)
    assert "marks" not in restore(g, path)["customers_left_out"]
    assert who_sees(g) == {g.dana: 1, g.ron: 1}
    assert restore(g, path, "merge")["customers_left_out"].get("marks") is None
    assert who_sees(g) == {g.dana: 1, g.ron: 1}


def test_an_installation_without_the_customers_gets_them_with_their_marks(home):  # noqa: F811
    """The backup on a new machine."""
    g = home  # noqa: F811
    path = archive(g)
    with g.db.connection() as conn:
        conn.execute("DELETE FROM customers")
        conn.execute("DELETE FROM audit_log")
    assert "marks" not in restore(g, path)["customers_left_out"]
    assert who_sees(g) == {g.dana: 1, g.ron: 1}


@pytest.mark.parametrize("by_now", [{}, {"name": GIL, "phone": "050-000-0132"}], ids=["marked since", "another person since"])
def test_a_new_machine_that_gets_an_older_backup_and_then_the_newest_has_its_marks(home, by_now):  # noqa: F811
    """The rows of the older backup say nothing of what the office decided: they were not made here."""
    g = home  # noqa: F811
    with g.db.connection() as conn:  # the cards are older than the restores
        conn.execute("UPDATE tenant_cards SET updated_at = '2026-01-01T00:00:00Z'")
    sees(g, g.home, g.ron, False)
    older = archive(g)
    if by_now:
        change(g, g.ron, **by_now)
    sees(g, g.home, g.ron)
    newest = archive(g)
    with g.db.connection() as conn:
        conn.execute("DELETE FROM customers")
        conn.execute("DELETE FROM audit_log")
    restore(g, older)
    assert who_sees(g) == {g.dana: 1, g.ron: 0}
    assert "marks" not in restore(g, newest)["customers_left_out"]
    assert who_sees(g) == {g.dana: 1, g.ron: 1}


def test_what_the_office_does_after_a_restore_counts_again(home):  # noqa: F811
    """On that new machine: a card that is somebody else since, and a mark that was taken."""
    g = home  # noqa: F811
    path = archive(g)
    with g.db.connection() as conn:
        conn.execute("DELETE FROM customers")
        conn.execute("DELETE FROM audit_log")
    restore(g, path)
    change(g, g.ron, name=GIL, phone="050-000-0132")
    sees(g, g.home, g.ron)
    sees(g, g.home, g.dana, False)
    assert restore(g, path)["customers_left_out"].get("marks") == 2
    assert who_sees(g) == {g.dana: 0, g.ron: 0}
