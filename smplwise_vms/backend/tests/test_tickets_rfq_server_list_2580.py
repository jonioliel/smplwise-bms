"""RFQ-SERVER-LIST-2580 (FIX-TICKETS2-2570 / TK2-02 follow-up): the RFQ list screen's counts, state filter and search are answered by the
server over EVERY visible request, not over the pages the screen happened to load. Over the REAL store, with the same invented world as
test_tickets_rfq.py:

- `GET /tickets/rfqs/counts`: the strip, the KPI tiles and the waiting questions, with the list's visibility rule and department scope;
- `GET /tickets/rfqs?state=waiting` (sent + collecting) and the effective-state filters (a deadline that passed reads `due_passed`);
- `GET /tickets/rfqs?q=` also matches the department name and "#7".
Every name and number here is invented."""
from __future__ import annotations

from test_tickets_rfq import _at, detail, make, quoted, s4, sent_rfq, vid  # noqa: F401 - `s4` is the shared fixture
from tickets_s4_world import API


def counts(s4, user: str = "joni", **params):
    return s4.c.get(f"{API}/tickets/rfqs/counts", params=params, headers=s4.h(user))


def listed(s4, user: str = "joni", **params) -> list[dict]:
    r = s4.c.get(f"{API}/tickets/rfqs", params=params, headers=s4.h(user))
    assert r.status_code == 200, r.text
    return r.json()["items"]


def test_counts_cover_every_visible_request_not_one_page(s4):
    make(s4)  # draft
    sent_rfq(s4)
    late = sent_rfq(s4)
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_rfqs SET due_at = ? WHERE id = ?", (_at(hours=-1), late["id"]))
    r = counts(s4)
    assert r.status_code == 200, r.text
    body = r.json()
    f = body["filters"]
    # one page of ONE row (the screen's old way) sees one request; the server sees all three
    assert len(listed(s4, state="all", limit=1)) == 1
    assert f["all"] == 3 and f["draft"] == 1 and f["sent"] == 1 and f["due_passed"] == 1, "the stored `sent` that is late counts as due_passed"
    assert f["waiting"] == 1 and f["open"] == 3 and f["closed"] == 0
    assert body["tiles"]["open"] == 3 and body["tiles"]["collecting"] == 1 and body["tiles"]["decide"] == 1
    assert body["questions"] == 0
    # the counts equal what the list says for each filter
    for name in ("open", "all", "waiting", "draft", "due_passed", "closed"):
        assert f[name] == len(listed(s4, state=name, limit=200)), name


def test_counts_follow_the_lists_visibility_and_department_scope(s4):
    d = make(s4)
    row = listed(s4, state="all")[0]
    assert counts(s4, "joni").json()["filters"]["all"] == 1
    assert counts(s4, "tom").json()["filters"]["all"] == 1, "a member of the department sees its requests"
    assert counts(s4, "cleo").json()["filters"]["all"] == 0, "another department's manager sees none"
    assert counts(s4, "joni", department_id="dept-maintenance").json()["filters"]["all"] == 1
    assert counts(s4, "joni", department_id="dept-other").json()["filters"]["all"] == 0
    assert counts(s4, "vic").status_code == 403, "no ticket permission at all: the list's refusal"


def test_counts_tiles_read_the_quotes(s4):
    d = sent_rfq(s4)
    quoted(s4, d["id"], vid(d, s4.vendor["id"]))
    t = counts(s4).json()["tiles"]
    assert t["quotes"] == 1 and t["decide"] == 1 and t["no_reply"] == 1, t


def test_list_state_filters_decide_on_the_effective_state(s4):
    sent_rfq(s4)
    late = sent_rfq(s4)
    with s4.db.connection() as conn:
        conn.execute("UPDATE ticket_rfqs SET due_at = ? WHERE id = ?", (_at(hours=-1), late["id"]))
    assert [i["id"] for i in listed(s4, state="due_passed")] == [late["id"]]
    assert late["id"] not in [i["id"] for i in listed(s4, state="waiting")] and len(listed(s4, state="waiting")) == 1
    assert late["id"] not in [i["id"] for i in listed(s4, state="sent")]
    assert {i["state"] for i in listed(s4, state="all")} == {"sent", "due_passed"}


def test_list_search_matches_the_number_and_the_department_name(s4):
    d = make(s4)
    row = listed(s4, state="all")[0]
    assert [i["id"] for i in listed(s4, state="all", q=f"#{d['number']}")] == [d["id"]]
    assert [i["id"] for i in listed(s4, state="all", q=row["ref"].lower())] == [d["id"]]
    name = row["department"]["name"]
    assert [i["id"] for i in listed(s4, state="all", q=name)] == [d["id"]], "the department's name"
    assert listed(s4, state="all", q="zzz-no-such") == []
