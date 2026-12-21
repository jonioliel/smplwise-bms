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
* a route that calls `step_up.guard` itself with a permission this check does not count fails here - also when the module or the
  function is imported under another name (the independent review, N1).

The independent review (2026-12-20, approved with fixes) added:
* N2 - the documents that leave the installation (the fleet report, the support window's document) drop the check by their allow-lists,
  so their overall status does not turn orange for it either;
* N3 - an Arx-only (local) identity without a second factor is already refused the administrative permissions (rbac.local_factor_gate):
  it is not counted for them;
* N5 - a person with no name is written "משתמש ללא שם" / "Unnamed user", never by the internal id;
* N6 - one separator before the names;
* N8 - a permission through a group is counted; an expired or revoked binding, a deleted account and an account disabled on the Home
  Assistant side are not; the log export carries the count only.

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
from smplwise.db import Database, bump_permission_revision, new_id, now_iso, permission_revision, set_setting
from smplwise.i18n import localize
from smplwise.rbac import is_system_admin
from smplwise.services import fleet_report, health_report, readiness, support_technical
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


def _binding(conn, kind: str, subject: str, role: str, *, expires: str | None = None, revoked: str | None = None) -> None:
    """A binding written straight to the table (as tests/test_admin_gate_2438.py does): a group's, an expired one, a revoked one."""
    conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at, expires_at, revoked_at) "
                 "VALUES (?, ?, ?, ?, 'installation', '*', 'allow', ?, 'test', ?, ?, ?)",
                 (new_id(), kind, subject, role, permission_revision(conn), now_iso(), expires, revoked))


def _uncovered_ids(settings) -> set[str]:
    with _db(settings).connection(mode="read") as conn:
        return {p["user_id"] for p in _coverage().uncovered(conn)}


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


def test_an_arx_only_identity_is_not_counted_for_what_it_is_refused_without_a_second_factor(world):
    """Review N3: an Arx-only (local) identity that never showed the code is refused every permission of rbac.LOCAL_ADMIN_PERMISSIONS
    (rbac.local_factor_gate) - it cannot make those changes at all, so "never asked" is not true of it there. A permission outside
    that rule (the Tenant Relations management's) still counts."""
    _step_up(world.settings, "on")
    with _db(world.settings).connection() as conn:
        now = now_iso()
        for uid, role in (("l_cfg", "custom-configure-only"), ("l_mgr", "tenants_manager")):
            conn.execute("INSERT INTO users(id, username, display_name, source, active, first_seen_at, last_seen_at) VALUES (?, ?, ?, 'local', 1, ?, ?)",
                         (uid, uid[2:], uid[2:], now, now))
            _binding(conn, "user", uid, role)
        bump_permission_revision(conn)
    assert _uncovered_ids(world.settings) == {"dev-dana", "dev-joni", "dev-uri", "l_mgr"}, (
        "l_cfg holds only system.configure, refused to a local identity without the code; l_mgr holds the management's permissions")


def test_a_group_counts_and_an_expired_or_revoked_binding_or_a_closed_account_does_not(world):
    """Review N8: the people are read as the authorisation reads them (rbac._active_bindings, factor_policy._people)."""
    _step_up(world.settings, "on")
    for who in ("gil", "ron", "tal", "ido", "avi"):
        world.client.get(f"{API}/me", headers=as_user(who))
    with _db(world.settings).connection() as conn:
        now = now_iso()
        conn.execute("INSERT INTO groups(id, name, created_at) VALUES ('g-mgmt', 'g-mgmt', ?)", (now,))
        conn.execute("INSERT INTO group_members(group_id, user_id) VALUES ('g-mgmt', 'dev-gil')")
        _binding(conn, "group", "g-mgmt", "tenants_manager")  # gil - the management through a group
        _binding(conn, "user", "dev-ron", "tenants_manager", expires="2000-01-01T00:00:00Z")  # ron - expired
        _binding(conn, "user", "dev-tal", "tenants_manager", revoked=now)  # tal - revoked
        _binding(conn, "user", "dev-ido", "tenants_manager")
        conn.execute("UPDATE users SET deleted_at = ? WHERE id = 'dev-ido'", (now,))  # ido - a deleted account
        _binding(conn, "user", "dev-avi", "tenants_manager")
        conn.execute("INSERT INTO ha_users(id, name, username, is_active, is_admin, synced_at) VALUES ('dev-avi', 'avi', 'avi', 0, 0, ?)", (now,))  # avi - disabled in HA
        bump_permission_revision(conn)
    assert _uncovered_ids(world.settings) == {"dev-dana", "dev-joni", "dev-uri", "dev-gil"}


# ---------------------------------------------------------------- the names: the system administrator only

def test_only_the_system_administrator_sees_the_names(world):
    _step_up(world.settings, "on")
    admin = _check(_report(world, "joni"))
    assert admin["detail"].endswith("ב״החשבון שלי״. בלי דרך אימות: dana, joni, uri"), admin["detail"]
    assert " · " not in admin["detail"], "review N6: one separator - the sentence's full stop - before the names"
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


def test_the_log_export_carries_the_count_only(world):
    """Review N8: the log export (system.configure; built without names, also for a system administrator) carries the check's
    count sentence and no name."""
    _step_up(world.settings, "on")
    r = world.client.post(f"{API}/health/logs/export", json={"consent": True}, headers=as_user("joni"))
    assert r.status_code == 200, r.text
    found = [c for c in r.json()["health"]["checks"] if c["id"] == CHECK]
    assert len(found) == 1 and "מנהלים ומשתמשי הנהלה" in found[0]["detail"], found
    seen = json.dumps(found, ensure_ascii=False)
    assert "בלי דרך אימות" not in seen and "dana" not in seen and "uri" not in seen, found


def test_the_documents_that_leave_the_installation_do_not_turn_orange_for_it(world):
    """Review N2: the fleet report and the support window's document drop the check by their allow-lists (fleet_report.COMPONENTS,
    support_technical.CHECKS); their overall status does not count it either - a warning with no cause shown would be a riddle. A
    warning they do show still counts."""
    _step_up(world.settings, "on")
    with _db(world.settings).connection() as conn:
        report = health_report.build(world.settings, conn, probe=False)
        assert _check(report) is not None
        for c in report["checks"]:  # every other check fine: only this one says something
            if c["id"] != CHECK:
                c["status"], c["level"] = "ok", "ok"
        report["status"], report["level"] = "warn", "warning"
        ready = readiness.evaluate(conn, world.settings)
        assert fleet_report.collect(world.settings, conn, report, ready)["overall"] == "ok"
        doc = support_technical.build(world.settings, conn, report, "he")
        assert (doc["status"], doc["level"]) == ("ok", "ok"), (doc["status"], doc["level"])
        assert CHECK not in {c["id"] for c in doc["checks"]}
        storage = next(c for c in report["checks"] if c["id"] == "storage")
        storage["status"], storage["level"] = "warn", "warning"
        assert fleet_report.collect(world.settings, conn, report, ready)["overall"] == "warn"
        doc = support_technical.build(world.settings, conn, report, "he")
        assert (doc["status"], doc["level"]) == ("warn", "warning")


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
                                  "מפעילים אימות דו־שלבי ב״החשבון שלי״. בלי דרך אימות: joni")
    assert localize(one, "en")["detail"] == (
        "One administrator or management user has not registered a second factor yet, so they are never asked to confirm a sensitive "
        "change. Turn on two-step verification in My account. Without a method: joni")


def test_a_long_list_names_the_first_ones_and_counts_the_rest(world, monkeypatch):
    _step_up(world.settings, "on")
    cov = _coverage()
    monkeypatch.setattr(cov, "NAMES_MAX", 2)
    with _db(world.settings).connection(mode="read") as conn:
        c = health_report.step_up_methods_check(conn, names=True)
    assert str(c["detail"]).endswith("ב״החשבון שלי״. בלי דרך אימות: dana, joni ועוד 1"), c["detail"]
    assert localize(c, "en")["detail"].endswith("in My account. Without a method: dana, joni and 1 more")


def test_a_person_without_a_name_is_an_unnamed_user_never_the_internal_id(world):
    """Review N5: no display name and no username - a neutral word in the reader's language (last in the list), not the id (in a real
    installation an opaque Home Assistant id)."""
    _step_up(world.settings, "on")
    with _db(world.settings).connection() as conn:
        conn.execute("UPDATE users SET display_name = '', username = '' WHERE id = 'dev-dana'")
    admin = _check(_report(world, "joni"))
    assert admin["detail"].endswith("בלי דרך אימות: joni, uri, משתמש ללא שם"), admin["detail"]
    assert "dev-dana" not in json.dumps(admin, ensure_ascii=False)
    with _db(world.settings).connection(mode="read") as conn:
        c = health_report.step_up_methods_check(conn, names=True)
    assert localize(c, "en")["detail"].endswith("Without a method: joni, uri, Unnamed user"), localize(c, "en")["detail"]


# ---------------------------------------------------------------- the ratchet: what a route asks for itself is counted

STEP_UP_MODULE = "smplwise.services.step_up"


def _imported(node: ast.ImportFrom) -> str:
    """The absolute module an import names (the package's relative imports resolved by their shape: `..services`, `.`, `.step_up`)."""
    base = node.module or ""
    if not node.level:
        return base
    # every module that reaches the gate sits one level below the package (routers/, services/) or in services/ itself
    return "smplwise.services" + (f".{base}" if base else "") if node.level == 1 else "smplwise." + base


def _gate_names(tree: ast.AST) -> tuple[set[str], set[str]]:
    """The names one module binds to the step-up module (`step_up`, `su`) and to its `guard` function (`guard`, `ask`), by its imports -
    at the top or inside a function (review N1)."""
    modules, functions = {"step_up"}, set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            source = _imported(node)
            for alias in node.names:
                if source + "." + alias.name == STEP_UP_MODULE or source.endswith(".services") and alias.name == "step_up":
                    modules.add(alias.asname or alias.name)
                elif (source == STEP_UP_MODULE or source.endswith(".step_up")) and alias.name == "guard":
                    functions.add(alias.asname or alias.name)
        elif isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name == STEP_UP_MODULE and alias.asname:
                    modules.add(alias.asname)
    return modules, functions


def _dotted(node: ast.AST) -> str:
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return f"{_dotted(node.value)}.{node.attr}"
    return ""


def _guard_calls(tree: ast.AST) -> list[ast.Call]:
    """The calls of the step-up gate `step_up.guard` in one module, through whatever name its imports gave the module or the function."""
    modules, functions = _gate_names(tree)
    calls = []
    for n in ast.walk(tree):
        if not isinstance(n, ast.Call):
            continue
        f = n.func
        if isinstance(f, ast.Name) and f.id in functions:
            calls.append(n)
        elif isinstance(f, ast.Attribute) and f.attr == "guard" and (_dotted(f.value) in modules or _dotted(f.value) == STEP_UP_MODULE):
            calls.append(n)
    return calls


def _permission_of(call: ast.Call, mod, where: str) -> str:
    """The permission argument of one call (the fourth, or `permission=`): a literal, or a module constant (`PERM`, `svc.PERMISSION`)
    read from the imported module. Anything else is reported with its place, so the comparison below fails on it by name."""
    arg = call.args[3] if len(call.args) > 3 else next((k.value for k in call.keywords if k.arg == "permission"), None)
    value = None
    if isinstance(arg, ast.Constant):
        value = arg.value
    elif isinstance(arg, ast.Name):
        value = getattr(mod, arg.id, None)
    elif isinstance(arg, ast.Attribute) and isinstance(arg.value, ast.Name):
        value = getattr(getattr(mod, arg.value.id, None), arg.attr, None)
    return value if isinstance(value, str) else f"<unreadable at {where}: name the permission with a constant>"


def _scan_source(source: str) -> list[str]:
    """The permissions one module's source passes to the step-up gate (literals only: the mutations below)."""
    return [_permission_of(n, None, f"<source>:{n.lineno}") for n in _guard_calls(ast.parse(source))]


def _guard_permissions() -> dict[str, list[str]]:
    """Every permission a module passes to `step_up.guard(conn, request, principal, <permission>)` itself (the gate of require() covers
    GATED_PERMISSIONS; these are the routes that call it directly). The physical actions (`step_up.guard_action`) are not part of it."""
    root = Path(smplwise.__file__).resolve().parent
    found: dict[str, list[str]] = {}
    for p in sorted(root.rglob("*.py")):
        calls = _guard_calls(ast.parse(p.read_text(encoding="utf-8")))
        if not calls:
            continue
        mod = importlib.import_module("smplwise." + ".".join(p.relative_to(root).with_suffix("").parts))
        for n in calls:
            where = f"{p.relative_to(root).as_posix()}:{n.lineno}"
            found.setdefault(_permission_of(n, mod, where), []).append(where)
    return found


# Review N1: the same gate reached through another name. Each must be seen, or a new route's permission escapes the count.
OTHER_NAMES = {
    "the module under another name": "from ..services import step_up as su\n\n\ndef route(conn, request, principal):\n"
                                     "    su.guard(conn, request, principal, 'new.permission')\n",
    "the function imported by name": "from ..services.step_up import guard\n\n\ndef route(conn, request, principal):\n"
                                     "    guard(conn, request, principal, 'new.permission')\n",
    "the function under another name": "from smplwise.services.step_up import guard as ask\n\n\ndef route(conn, request, principal):\n"
                                       "    ask(conn, request, principal, 'new.permission')\n",
    "the module beside it in services": "from . import step_up as gate\n\n\ndef helper(conn, request, principal):\n"
                                        "    gate.guard(conn, request, principal, 'new.permission')\n",
    "the module by its full path": "import smplwise.services.step_up\n\n\ndef route(conn, request, principal):\n"
                                   "    smplwise.services.step_up.guard(conn, request, principal, 'new.permission')\n",
    "an import inside the function": "def route(conn, request, principal):\n    from ..services.step_up import guard as g\n"
                                     "    g(conn, request, principal, 'new.permission')\n",
    "the permission by keyword": "from ..services import step_up\n\n\ndef route(conn, request, principal):\n"
                                 "    step_up.guard(conn, request, principal, permission='new.permission')\n",
}
NOT_THE_GATE = {
    "a physical action (counted elsewhere: not part of the warning)": "from ..services import step_up\n\n\ndef route(conn, request, principal):\n"
                                                                      "    step_up.guard_action(conn, request, principal, 'alarm.disarm')\n",
    "another module's guard": "from ..services.doors import guard\n\n\ndef route(conn, request, principal):\n"
                              "    guard(conn, request, principal, 'doors.open')\n",
    "a method of something else": "def route(conn, request, principal, lock):\n    lock.guard(conn, request, principal, 'x.y')\n",
}


@pytest.mark.parametrize("form", sorted(OTHER_NAMES))
def test_the_ratchet_sees_the_gate_called_through_another_name(form):
    assert _scan_source(OTHER_NAMES[form]) == ["new.permission"], form


@pytest.mark.parametrize("form", sorted(NOT_THE_GATE))
def test_the_ratchet_does_not_count_what_is_not_the_gate(form):
    assert _scan_source(NOT_THE_GATE[form]) == [], form


def test_a_permission_the_ratchet_cannot_read_fails_with_its_place():
    """A permission passed through a variable cannot be read by the scan: it is reported with its place (and fails the comparison
    below with it), never silently skipped."""
    src = "from ..services import step_up\n\n\ndef route(conn, request, principal, perm):\n    step_up.guard(conn, request, principal, perm)\n"
    found = _scan_source(src)
    assert len(found) == 1 and found[0].startswith("<unreadable") and "<source>:5" in found[0], found


def test_every_permission_a_route_asks_for_itself_is_counted():
    found = _guard_permissions()
    assert found, "the scan found the direct step_up.guard calls"
    cov = _coverage()
    assert set(found) == set(cov.DIRECT_ASKED), (
        "a route calls step_up.guard with a permission the health warning does not count (or a listed one is no longer asked): "
        f"{sorted(set(found) ^ set(cov.DIRECT_ASKED))} - put it in step_up_coverage.DIRECT_ASKED, or remove it")
    assert cov.ASKED == step_up.GATED_PERMISSIONS | cov.DIRECT_ASKED
    assert not cov.ASKED & step_up.PHYSICAL_PERMISSIONS, "opening a door or disarming is an operator's action, not counted"
