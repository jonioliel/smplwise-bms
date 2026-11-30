# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-09): the groups / fields editor no longer writes back its reduced copy
of WisKey's policy.

Arx's projection closes WisKey's values (an unknown field type becomes `text`, a key Arx does not know is dropped, the lists are cut at
Arx's maxima). Before: the editor's draft was that projection and the preview sent it as the full `values` - an unrelated save rewrote
those definitions silently and the confirmed diff did not show it. Now: a definition the projection could not carry and the draft left
alone is sent back as WisKey holds it, the definitions beyond Arx's maxima are kept, and a save that DOES change such a definition shows
WisKey's own value in the confirmed diff. Against the stateful fake WisKey of test_wiskey_profiles."""
from __future__ import annotations

from conftest import as_user
from intercom_station_scope import station_scope  # noqa: F401 - a fixture
from test_wiskey_profiles import API, draft, preview, sent, widen_staff, wx  # noqa: F401 - wx is a fixture

from smplwise.services import wiskey_profiles as wp


def _field(i: int) -> dict:
    return {"id": f"extra_{i}", "label": f"שדה {i}", "enabled": True, "type": "text", "required": False, "unique": False, "depends_on": None, "options": []}


def test_wa4_09_an_unrelated_save_sends_back_what_arx_could_not_carry(wx):
    fake, c, _s = wx
    fake.values["fields"][1]["type"] = "rating"  # a field type a newer WisKey added; Arx projects it as `text`
    fake.values["fields"][0]["hint"] = "בחרו מחלקה"  # a key Arx does not know
    body = c.get(API, headers=as_user("root")).json()
    assert "_wiskey" not in body["policy"], "WisKey's own copy stays on the server"
    assert next(f for f in body["policy"]["fields"] if f["id"] == "badge")["type"] == "text"
    r = preview(c, widen_staff(draft(c)))
    assert r.status_code == 200, r.text
    frame = sent(fake, "profiles/settings_preview")[-1]["values"]
    by = {f["id"]: f for f in frame["fields"]}
    assert by["badge"]["type"] == "rating", "the unknown type is written back as WisKey holds it"
    assert by["department"]["hint"] == "בחרו מחלקה", "the unknown key is kept"
    assert [d["id"] for d in r.json()["diff"]] == ["staff"], "the confirmed diff is the operator's change only"


def test_wa4_09_a_change_of_such_a_definition_shows_wiskeys_value_in_the_diff(wx):
    fake, c, _s = wx
    fake.values["fields"][1]["type"] = "rating"
    d = draft(c)
    next(f for f in d["values"]["fields"] if f["id"] == "badge")["label"] = "תג עובד"
    r = preview(c, d)
    assert r.status_code == 200, r.text
    row = next(x for x in r.json()["diff"] if x["id"] == "badge")
    changes = {ch["property"]: (ch["before"], ch["after"]) for ch in row["changes"]}
    assert changes["label"] == ("מספר תג", "תג עובד")
    assert changes["type"] == ("rating", "text"), "the operator sees that the save replaces WisKey's field type"
    frame = sent(fake, "profiles/settings_preview")[-1]["values"]
    assert next(f for f in frame["fields"] if f["id"] == "badge")["type"] == "text", "a changed definition is sent as the draft says"


def test_wa4_09_definitions_beyond_arxs_maxima_are_kept(wx):
    fake, c, _s = wx
    fake.values["fields"] += [_field(i) for i in range(wp.FIELDS_MAX - len(fake.values["fields"]) + 1)]  # one more than Arx shows
    assert len(fake.values["fields"]) == wp.FIELDS_MAX + 1
    d = draft(c)
    assert len(d["values"]["fields"]) == wp.FIELDS_MAX
    r = preview(c, widen_staff(d))
    assert r.status_code == 200, r.text  # before: WisKey refused `profile_definition_in_use` (the cut field looked removed)
    frame = sent(fake, "profiles/settings_preview")[-1]["values"]
    assert [f["id"] for f in frame["fields"]] == [f["id"] for f in fake.values["fields"]]


def test_wa4_09_the_helpers():
    raw = {"revision": 3, "photo_enabled": False, "fields": [{**_field(1), "type": "rating"}, _field(2)], "groups": [{"id": "g", "label": "G", "enabled": True}]}
    current = wp.project_policy(raw)
    assert set(current["_wiskey"]["fields"]) == {"extra_1"} and current["_wiskey"]["groups"] == {}, "an absent station list is carried"
    values = wp.values_of(current)
    assert wp.preserve(current, values)["fields"][0]["type"] == "rating"
    assert wp.shown_before(current, values) == values, "nothing changed: the baseline is the projection"
    assert wp.view_policy(current) == {k: v for k, v in current.items() if k != "_wiskey"} and wp.view_policy(None) is None
