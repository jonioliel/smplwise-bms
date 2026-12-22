"""ACCESS-NAMES-AUTOMATIONS-2780: the users page and the role cards name a permission in the reader's language.

The names come from one catalogue (`services/rbac_admin.py` / `rbac_admin_text.py`) with every answer of the page. A name is words: never the
permission's code, and never the name of the platform underneath (the owner's rule)."""

from __future__ import annotations

import re

import pytest
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.services import rbac_admin

API = "/api/v1"
CODE = re.compile(r"\b[a-z][a-z_]*(?:\.[a-z][a-z_]*)+\b")  # `video.live`, `access.people.read`
PLATFORM = re.compile(r"Home[\s-]*Assistant|\bHA\b|\bIngress\b|\bSupervisor\b")


@pytest.fixture()
def client(settings):
    c = TestClient(create_app(settings))
    assert c.get(f"{API}/me").status_code == 200
    return c


@pytest.mark.parametrize("lang", ["he", "en"])
def test_every_permission_name_is_words_without_a_code_or_the_platform(lang):
    names = {p: v.render(lang) for p, v in rbac_admin.PERMISSION_LABELS.items()}
    assert not [p for p, n in names.items() if not n.strip() or CODE.search(n)], "a code in a name"
    assert not {p: n for p, n in names.items() if PLATFORM.search(n)}, "the platform in a name"
    assert not [p for p, n in names.items() if (lang == "he") != bool(re.search("[\u0590-\u05ff]", n))], "a name in the other language"


@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_roles_answer_names_every_permission_it_lists(client, lang):
    if lang == "en":
        assert client.put(f"{API}/me/prefs", json={"ui.lang": "en"}).status_code == 200
    r = client.get(f"{API}/access/roles").json()
    listed = {p for role in r["roles"] for p in (*role["permissions"], *role["sensitive_included"], *role["sensitive_missing"])} | {*r["sensitive"], *r["system_permissions"]}
    assert len(listed) > 100
    assert not sorted(p for p in listed if not r["labels"].get(p) or CODE.search(r["labels"][p]) or PLATFORM.search(r["labels"][p]))


def test_the_refusals_of_the_users_page_do_not_name_the_platform(client):
    group = client.post(f"{API}/access/groups", json={"name": "Guards"})
    assert group.status_code == 201, group.text
    unknown = client.put(f"{API}/access/groups/{group.json()['id']}/members", json={"user_ids": ["nobody-here"], "revision": group.json()["revision"]})
    sync = client.post(f"{API}/identity/sync")
    for r, code in ((unknown, "user_unknown"), (sync, "bridge_not_paired")):
        assert r.json()["code"] == code, r.text
        assert not PLATFORM.search(r.json()["user_message"]), r.text
