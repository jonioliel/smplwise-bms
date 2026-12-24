"""CUSTOMER-RESTORE-ACCESS-2800, from its second review: the mark "receives the bills" after every order of restores is of the person it was given
to, and only when the office did not take it since. Every name and number is invented."""
from __future__ import annotations

import pytest
from test_customer_restore_2790 import archive as older_archive
from test_customer_restore_2790 import restore, rows
from test_customer_restore_access_review_2800 import GIL, PEOPLE, RON, archive, home, off, person, sees  # noqa: F401 - the family of A-5
from test_customers_2780 import ask, g  # noqa: F401 - the customers' world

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
        restore(g, path)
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
