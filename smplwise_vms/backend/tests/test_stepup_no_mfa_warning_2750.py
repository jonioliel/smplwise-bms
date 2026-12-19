"""TENANTS-STEPUP-NO-MFA-WARNING-2750 (docs/changes/TENANTS-STEPUP-NO-MFA-WARNING-2750.md): the residual risk R1 of
docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md (the re-check of F6, finding S4) - while step-up is on, a caller with no method to prove
with (no authenticator code, passkey or phone key) is never asked (`services/step_up.not_applicable`: `no_method`). The system health
now says so: an orange warning (never the top banner) that counts the administrators and the management users without a method.

Pinned here:
* step-up off (the default, owner answer Q2 = b) - the health says nothing;
* step-up on - one check `step_up_methods`, status `warn` / level `warning`, that counts exactly the active people who hold a permission
  step-up asks for (the settings, users and permissions of `step_up.GATED_PERMISSIONS`, and every permission a route's own
  `step_up.guard` call names: the Tenant Relations management's actions, the committee's, a case package's sharing) and have no step-up
  method; an operator, a person with the authenticator code, the service identity and an inactive account are not counted; when nobody
  is left the check is gone;
* the names are in the answer of `GET /health/report` for a system administrator only; a holder of system.configure who is not one sees
  the count; the other readers of the report (the module page, the support and fleet documents: `build()` without `names`) get the
  count only;
* the top-bar summary never carries it (no banner, also with `health.banner_warnings` on);
* the Hebrew and English texts, one person in the singular;
* a route that calls `step_up.guard` itself with a permission this check does not count fails here.

The developer identity of the tests carries the username as the display name, so the names shown are the usernames (invented)."""
from __future__ import annotations

import ast
import importlib
import json
import types
from pathlib import Path

import pytest
from conftest import as_user, bind

import smplwise
from smplwise.db import Database, bump_permission_revision, now_iso, set_setting
from smplwise.i18n import localize
from smplwise.rbac import is_system_admin
from smplwise.services import health_report
from smplwise.services import second_factor as sf
from smplwise.services import step_up

API = "/api/v1"
CHECK = "step_up_methods"
# joni - the installation's administrator (bootstrap, system_admin); dana - the management (tenants_manager); uri - system.configure
# without being a system administrator; eli - an operator; noa - the management with the authenticator code; svc - the service
# identity (system_admin); old - an administrator whose account is inactive
PEOPLE = ("joni", "dana", "uri", "eli", "noa", "svc", "old")


def _coverage():
    from smplwise.services import step_up_coverage

    return step_up_coverage


def _db(settings) -> Database:
    return Database(settings.db_path)


def _configure_only_role(settings) -> str:
    """A role that carries system.configure but is not system_admin (written straight to the table, as tests/test_admin_gate_2438.py
    does): its holder reads the health report without being a system administrator."""
    rid = "custom-configure-only"
    with _db(settings).connection() as conn:
        now = now_iso()
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, sensitive_json, created_at, updated_at) VALUES (?, 'תצורה', ?, '[]', ?, ?)",
                     (rid, json.dumps(["system.configure"]), now, now))
        bump_permission_revision(conn)
    return rid


def _step_up(settings, value: str) -> None:
    with _db(settings).connection() as conn:
        set_setting(conn, step_up.STEP_UP_KEY, value)


@pytest.fixture()
def frozen_codes(monkeypatch):
    import time

    # the middle of a 30 s step: no step boundary can fall inside a test (tests/test_second_factor.py's `arx` fixture does the same)
    frozen = (int(time.time() // sf.PERIOD_S)) * sf.PERIOD_S + 15
    monkeypatch.setattr(sf, "time", types.SimpleNamespace(time=lambda: float(frozen)))


def _enrol(client, settings, who: str) -> None:
    """The person enrols the authenticator code on the local channel (a step-up method: `step_up.methods_of` = ["totp"])."""
    h = as_user(who)
    r = client.post(f"{API}/auth/second-factor/enroll", headers=h)
    assert r.status_code == 200, r.text
    with _db(settings).connection(mode="read") as conn:
        row = conn.execute("SELECT * FROM auth_totp WHERE user_id = ?", (f"dev-{who}",)).fetchone()
    r = client.post(f"{API}/auth/second-factor/confirm", json={"code": sf.hotp(sf._secret_of(settings, row), sf.step_of())}, headers=h)
    assert r.status_code == 200, r.text
    with _db(settings).connection(mode="read") as conn:
        assert step_up.methods_of(conn, f"dev-{who}") == ["totp"]


@pytest.fixture()
def world(client, settings, frozen_codes):
    """The seven people of PEOPLE; nobody but noa has a step-up method."""
    for who in PEOPLE:
        client.get(f"{API}/me", headers=as_user(who))
    bind(client, settings, "dana", "tenants_manager", "installation", "*")
    bind(client, settings, "uri", _configure_only_role(settings), "installation", "*")
    bind(client, settings, "eli", "operator", "installation", "*")
    bind(client, settings, "noa", "tenants_manager", "installation", "*")
    bind(client, settings, "svc", "system_admin", "installation", "*")
    bind(client, settings, "old", "system_admin", "installation", "*")
    _enrol(client, settings, "noa")
    with _db(settings).connection() as conn:
        set_setting(conn, "identity.service_user_id", "dev-svc")
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-old'")
        bump_permission_revision(conn)
    with _db(settings).connection(mode="read") as conn:
        assert is_system_admin(conn, "dev-joni") and not is_system_admin(conn, "dev-uri")
    return types.SimpleNamespace(client=client, settings=settings)


def _report(w, who: str = "joni") -> dict:
    r = w.client.get(f"{API}/health/report", headers=as_user(who))
    assert r.status_code == 200, r.text
    return r.json()


def _check(report: dict) -> dict | None:
    found = [c for c in report["checks"] if c["id"] == CHECK]
    assert len(found) <= 1, found
    return found[0] if found else None


def _walk(value, out: list) -> list:
    if isinstance(value, dict):
        if value.get("id") == CHECK:
            out.append(value)
        for v in value.values():
            _walk(v, out)
    elif isinstance(value, list):
        for v in value:
            _walk(v, out)
    return out


# ---------------------------------------------------------------- off: nothing to say

def test_with_step_up_off_the_health_says_nothing(world):
    assert _check(_report(world)) is None, "step-up never written: the default (off) asks nobody, so there is nothing to warn about"
    _step_up(world.settings, "off")
    assert _check(_report(world)) is None, "step-up switched off: nothing either"


# ---------------------------------------------------------------- on: an orange warning with the count

def test_with_step_up_on_the_health_counts_administrators_and_management_users_without_a_method(world):
    _step_up(world.settings, "on")
    c = _check(_report(world))
    assert c is not None, "step-up on and three people who can make a gated change have no method"
    assert (c["status"], c["level"]) == ("warn", "warning"), "orange, never an error"
    assert c["meta"]["missing"] == 3, c
    assert c["label"] == "אישור לפני שינויים רגישים"
    assert c["detail"].startswith("3 מנהלים ומשתמשי הנהלה עדיין לא רשמו דרך אימות נוספת, ולכן הם לא נשאלים לאישור לפני שינויים רגישים."), c["detail"]
    with _db(world.settings).connection(mode="read") as conn:
        people = _coverage().uncovered(conn)
    assert [p["user_id"] for p in people] == ["dev-dana", "dev-joni", "dev-uri"], (
        "the system administrator, the management and a system.configure holder; not the operator, not the manager with the code, "
        "not the service identity, not the inactive account")
    assert [p["name"] for p in people] == ["dana", "joni", "uri"]


def test_a_method_takes_a_person_off_the_count_and_with_nobody_left_the_warning_is_gone(world):
    _step_up(world.settings, "on")
    _enrol(world.client, world.settings, "dana")
    assert _check(_report(world))["meta"]["missing"] == 2
    _enrol(world.client, world.settings, "uri")
    _enrol(world.client, world.settings, "joni")
    assert _check(_report(world)) is None, "every administrator and management user has a method: nothing to say"


# ---------------------------------------------------------------- the names: the system administrator only

def test_only_the_system_administrator_sees_the_names(world):
    _step_up(world.settings, "on")
    admin = _check(_report(world, "joni"))
    assert admin["detail"].endswith(" · בלי דרך אימות: dana, joni, uri"), admin["detail"]
    other = _check(_report(world, "uri"))
    assert other is not None and other["meta"]["missing"] == 3, "a system.configure holder who is not a system administrator sees the count"
    seen = json.dumps(other, ensure_ascii=False)
    assert "בלי דרך אימות" not in seen and "dana" not in seen and "joni" not in seen, other
    assert world.client.get(f"{API}/health/report", headers=as_user("eli")).status_code == 403, "the report stays system.configure"


def test_the_other_readers_of_the_report_get_the_count_only(world):
    _step_up(world.settings, "on")
    with _db(world.settings).connection(mode="read") as conn:
        built = _check(health_report.build(world.settings, conn, probe=False))
        named = _check(health_report.build(world.settings, conn, probe=False, names=True))
    assert built is not None and built["meta"]["missing"] == 3, "build() without names: the support and fleet documents get the count"
    assert "בלי דרך אימות" not in built["detail"] and "dana" not in json.dumps(built, ensure_ascii=False)
    assert "dana" in named["detail"], "names only when the caller asks for them"
    r = world.client.get(f"{API}/health/modules", headers=as_user("joni"))
    assert r.status_code == 200, r.text
    found = _walk(r.json(), [])
    assert found and all("בלי דרך אימות" not in json.dumps(f, ensure_ascii=False) for f in found), "the module page: the count only"


# ---------------------------------------------------------------- no banner

def test_the_warning_never_reaches_the_top_bar(world):
    _step_up(world.settings, "on")
    with _db(world.settings).connection() as conn:
        set_setting(conn, "health.banner_warnings", "true")
    for who in ("eli", "joni"):
        body = world.client.get(f"{API}/health/summary", headers=as_user(who)).json()
        assert not [i for i in body["items"] if str(i.get("id", "")).startswith("step_up")], (who, body["items"])


# ---------------------------------------------------------------- the words

def test_the_hebrew_and_english_texts_and_one_person_in_the_singular(world):
    _step_up(world.settings, "on")
    with _db(world.settings).connection(mode="read") as conn:
        many = health_report.step_up_methods_check(conn)
    assert str(many["detail"]) == ("3 מנהלים ומשתמשי הנהלה עדיין לא רשמו דרך אימות נוספת, ולכן הם לא נשאלים לאישור לפני שינויים רגישים. "
                                   "מפעילים אימות דו־שלבי ב״החשבון שלי״.")
    en = localize(many, "en")
    assert en["label"] == "Confirm before sensitive changes"
    assert en["detail"] == ("3 administrators and management users have not registered a second factor yet, so they are never asked to confirm "
                            "a sensitive change. Turn on two-step verification in My account.")
    for who in ("dana", "uri"):
        _enrol(world.client, world.settings, who)
    with _db(world.settings).connection(mode="read") as conn:
        one = health_report.step_up_methods_check(conn, names=True)
    assert one["meta"]["missing"] == 1
    assert str(one["detail"]) == ("אחד המנהלים או משתמשי ההנהלה עדיין לא רשם דרך אימות נוספת, ולכן הוא לא נשאל לאישור לפני שינויים רגישים. "
                                  "מפעילים אימות דו־שלבי ב״החשבון שלי״. · בלי דרך אימות: joni")
    assert localize(one, "en")["detail"] == (
        "One administrator or management user has not registered a second factor yet, so they are never asked to confirm a sensitive "
        "change. Turn on two-step verification in My account. · Without a method: joni")


def test_a_long_list_names_the_first_ones_and_counts_the_rest(world, monkeypatch):
    _step_up(world.settings, "on")
    cov = _coverage()
    monkeypatch.setattr(cov, "NAMES_MAX", 2)
    with _db(world.settings).connection(mode="read") as conn:
        c = health_report.step_up_methods_check(conn, names=True)
    assert str(c["detail"]).endswith(" · בלי דרך אימות: dana, joni ועוד 1"), c["detail"]
    assert localize(c, "en")["detail"].endswith(" · Without a method: dana, joni and 1 more")


# ---------------------------------------------------------------- the ratchet: what a route asks for itself is counted

def _guard_permissions() -> dict[str, list[str]]:
    """Every permission a module passes to `step_up.guard(conn, request, principal, <permission>)` itself (the gate of require() covers
    GATED_PERMISSIONS; these are the routes that call it directly). The physical actions (`step_up.guard_action`) are not part of it."""
    root = Path(smplwise.__file__).resolve().parent
    found: dict[str, list[str]] = {}
    for p in sorted(root.rglob("*.py")):
        tree = ast.parse(p.read_text(encoding="utf-8"))
        calls = [n for n in ast.walk(tree) if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == "guard"
                 and isinstance(n.func.value, ast.Name) and n.func.value.id == "step_up"]
        if not calls:
            continue
        mod = importlib.import_module("smplwise." + ".".join(p.relative_to(root).with_suffix("").parts))
        for n in calls:
            arg = n.args[3]
            if isinstance(arg, ast.Constant):
                value = arg.value
            elif isinstance(arg, ast.Name):
                value = getattr(mod, arg.id)
            elif isinstance(arg, ast.Attribute) and isinstance(arg.value, ast.Name):
                value = getattr(getattr(mod, arg.value.id), arg.attr)
            else:
                raise AssertionError(f"{p.name}:{n.lineno}: a permission this scan cannot read - name it with a constant")
            found.setdefault(value, []).append(f"{p.relative_to(root).as_posix()}:{n.lineno}")
    return found


def test_every_permission_a_route_asks_for_itself_is_counted():
    found = _guard_permissions()
    assert found, "the scan found the direct step_up.guard calls"
    cov = _coverage()
    assert set(found) == set(cov.DIRECT_ASKED), (
        "a route calls step_up.guard with a permission the health warning does not count (or a listed one is no longer asked): "
        f"{sorted(set(found) ^ set(cov.DIRECT_ASKED))} - put it in step_up_coverage.DIRECT_ASKED, or remove it")
    assert cov.ASKED == step_up.GATED_PERMISSIONS | cov.DIRECT_ASKED
    assert not cov.ASKED & step_up.PHYSICAL_PERMISSIONS, "opening a door or disarming is an operator's action, not counted"
