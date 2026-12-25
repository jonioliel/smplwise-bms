"""LOST-EDITS-2820: services/shared_edit.py, the rules of a form that somebody else may be saving too. Pure."""
from __future__ import annotations

import pytest

from smplwise.errors import ApiError
from smplwise.services import shared_edit

STORED = {"mode": "roles", "roles": ["a", "b"], "stations": ["s1"], "sound": True}


def _merge(changes: dict, was: dict, stored: dict = STORED) -> dict:
    return shared_edit.merge(stored, was, changes, lists=("roles", "stations"), empty_is_all=("stations",))


def test_only_what_was_changed_and_a_list_keeps_both_people():
    assert _merge({"sound": False}, {"sound": True}) == {"sound": False}
    assert _merge({"roles": ["a", "c"]}, {"roles": ["a"]}) == {"roles": ["a", "b", "c"]}  # b was added by somebody else
    assert _merge({"roles": []}, {"roles": ["a"]}) == {"roles": ["b"]}
    assert _merge({"roles": ["b", "a", "c"]}, {"roles": ["b", "a"]}) == {"roles": ["b", "a", "c"]}  # the order of the ids is not a change
    assert _merge({"mode": "roles"}, {"mode": "off"}) == {"mode": "roles"}  # both chose the same


def test_one_field_with_two_values_is_refused_and_named():
    with pytest.raises(ApiError) as e:
        _merge({"mode": "off", "sound": False}, {"mode": "everyone", "sound": True})
    assert (e.value.status, e.value.code, e.value.details) == (409, "changed_meanwhile", {"fields": ["mode"]})


@pytest.mark.parametrize(("was", "new", "now"), [(["s1"], ["s1", "s2"], []), ([], ["s2"], ["s1"]), (["s1", "s2"], ["s1"], ["s2"])])
def test_an_empty_list_that_means_all_is_never_merged(was, new, now):
    with pytest.raises(ApiError) as e:
        _merge({"stations": new}, {"stations": was}, {**STORED, "stations": now})
    assert e.value.details == {"fields": ["stations"]}


def test_a_field_without_its_earlier_value_or_that_nobody_knows():
    for changes, was in (({"sound": False}, {}), ({"other": 1}, {"other": 0})):
        with pytest.raises(ApiError) as e:
            _merge(changes, was)
        assert e.value.status == 422


def test_the_revision_of_a_form_that_is_saved_whole():
    first = shared_edit.revision({"b": ["א"], "a": 1})
    assert first == shared_edit.revision({"a": 1, "b": ["א"]}) != shared_edit.revision({"a": 2, "b": ["א"]})
    shared_edit.expect(None, first)  # an older page
    shared_edit.expect(first, first)
    with pytest.raises(ApiError) as e:
        shared_edit.expect("other", first)
    assert (e.value.status, e.value.code, e.value.details) == (409, "changed_meanwhile", {"revision": first})
