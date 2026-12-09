"""FIX-SECURITY2-2570 - deep review 2.57 SA2-04: a refusal a handler raises by hand is audited like `rbac.require`'s.

`rbac.require` writes the `denied` audit row of every refusal; a handler that decides by itself (`authorize`, `permissions_anywhere`, an
ownership or a domain check) and raises its own 403 wrote nothing, so a person probing door automations, another user's playback group, a
lock's activity ... left no trace in the audit log. Such handlers now raise through `rbac.audited_refusal` (the same answer as before, plus
the row). Proven here:

- the helper writes the `denied` row and returns the error unchanged;
- a sample of the fixed routes (user without any binding): the answer is the 403 of before AND the audit log holds its `denied` row;
- a RATCHET over routers/: the hand-written 403s (`raise forbidden(` / `ApiError(403`) with no audit call in the six lines before them
  (an `audit...(` / `...refus...(` / `denied(` helper) may only become fewer, per file. The places still counted are not permission
  refusals (a wrong code, a step-up challenge, "only for Arx users", a transport / CSRF rule, a feature switch, a configuration state),
  are audited by an enclosing context (routers/automations.py scene capture: `with w.audited(...)`), or sit in files other 2.57 rows
  were changing at the time (listed in docs/changes/FIX-SECURITY2-2570.md). A new un-audited 403 fails this test: raise it through
  `rbac.audited_refusal` (or `rbac.require`), or - when it is not a permission refusal - raise the file's number here with a reason.

FIX-SA3-2571 (third deep review SA3-04): a stronger counter. Only an audit that belongs to the refusal hides a raise - `audited_refusal(`,
an audit call with `decision="denied"`, `audited(`, or a helper call (`refuse...(`, `refused(`, `denied(`, `failed(`, `audit_...(`)
whose definition in the same file writes the row itself; an `audit(... decision="allowed")` of the statement before, a `def` line, or
a helper that only returns its error no longer counts. A 403 written over two lines (`ApiError(` + newline + `403`) is seen, and the
services/ directory has its own baseline.
"""
from __future__ import annotations

import bisect
import re
import types
from collections import Counter
from pathlib import Path

import pytest
from conftest import as_user

from smplwise.db import Database
from smplwise.errors import ApiError, forbidden
from smplwise.rbac import Principal
from smplwise.services import playback_groups as pg

API = "/api/v1"
ROUTERS = Path(__file__).resolve().parents[1] / "smplwise" / "routers"
SERVICES = Path(__file__).resolve().parents[1] / "smplwise" / "services"

# ---------------------------------------------------------------- the helper


def test_helper_audits_and_returns_the_same_error(settings, client):
    from smplwise.rbac import audited_refusal  # imported here: the route tests below also run against a tree without the helper

    client.get(f"{API}/me", headers=as_user("eve"))
    db = Database(settings.db_path)
    exc = forbidden("נבדק.", permission="x.y")
    who = Principal(user_id="dev-eve", username="eve", display_name="eve", source="ingress")
    with db.connection() as conn:
        out = audited_refusal(conn, who, exc, action="x.y", resource_type="thing", resource_id="t1", reason="not_owner", details={"k": 1})
    assert out is exc and out.status == 403 and out.code == "forbidden"
    with db.connection(mode="read") as conn:
        row = conn.execute("SELECT actor_username, action, decision, resource_type, resource_id, reason, details_json FROM audit_log WHERE action = 'x.y'").fetchone()
    assert tuple(row) == ("eve", "x.y", "denied", "thing", "t1", "not_owner", '{"k": 1}')


# ---------------------------------------------------------------- fixed routes: the 403 of before, now with its audit row


def _denied(settings, action: str) -> list[tuple]:
    with Database(settings.db_path).connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute(
            "SELECT action, resource_type, resource_id, reason FROM audit_log WHERE decision = 'denied' AND actor_username = 'eve' AND action = ?", (action,))]


@pytest.mark.parametrize(("method", "path", "action"), [
    ("GET", "/door-automations", "access.doors.automate"),                                      # SA2-04 row 1 (the list)
    ("GET", "/door-automations/da_" + "0" * 32, "access.doors.automate"),                        # SA2-04 row 1 (one block)
    ("GET", "/wall/alerts", "wall.view"),                                                        # SA2-04 row 2
    ("GET", "/plan-view/prefs", "map.read"),                                                     # sweep
    ("GET", "/doors/emergency/state", "access.read"),                                            # sweep
    ("GET", "/doors/emergency/incidents/inc1", "access.emergency.lock"),                         # sweep
])
def test_fixed_route_refusal_is_audited(settings, client, method, path, action):
    client.get(f"{API}/me", headers=as_user("eve"))  # a known user without any binding
    before = len(_denied(settings, action))
    r = client.request(method, f"{API}{path}", headers=as_user("eve"))
    assert r.status_code == 403, r.text
    rows = _denied(settings, action)
    assert len(rows) == before + 1, rows  # exactly the one row of this refusal


def test_another_users_playback_group_is_an_audited_403(settings, client, monkeypatch):
    """SA2-04 (another user's playback: the group routes; the single-session route is in a file another row was changing)."""
    client.get(f"{API}/me", headers=as_user("eve"))
    monkeypatch.setitem(pg.GROUPS, "grp-other", types.SimpleNamespace(id="grp-other", user_id="dev-someone-else"))
    r = client.get(f"{API}/playback/groups/grp-other", headers=as_user("eve"))
    assert r.status_code == 403 and r.json()["code"] == "forbidden", r.text
    assert _denied(settings, "video.playback") == [("video.playback", "playback_group", "grp-other", "not_owner")]


def test_another_users_playback_session_is_an_audited_403(settings, client, monkeypatch):
    """RELEASE-2570-TRAIN (the single-session route, left by this row for the train): the 403 of before and one `denied` row."""
    from smplwise.services import playback as pb

    client.get(f"{API}/me", headers=as_user("eve"))
    monkeypatch.setitem(pb.REGISTRY.sessions, "ses-other", types.SimpleNamespace(id="ses-other", user_id="dev-someone-else"))
    r = client.get(f"{API}/playback/sessions/ses-other", headers=as_user("eve"))
    assert r.status_code == 403 and r.json()["code"] == "forbidden", r.text
    assert r.json()["user_message"] == "סשן הניגון שייך למשתמש אחר."
    assert _denied(settings, "video.playback") == [("video.playback", "playback_session", "ses-other", "not_owner")]


# ---------------------------------------------------------------- the ratchet

_RAISE = re.compile(r"raise forbidden\(|ApiError\(\s*403\b")  # `\s*` spans a line break: a 403 on the next line is seen
_DEF = re.compile(r"\s*(async\s+)?def\s")
_AUDIT_OF_DENIAL = re.compile(r"audited_refusal\(|decision\s*=\s*[\"']denied[\"']|\baudited\(")
_HELPER = re.compile(r"(?<![\w.])(?:\w+\.)?(_?refuse\w*|refused|_?denied|_?failed|_?audit_\w+)\(")
_BODY_AUDITS = re.compile(r"\baudit\w*\(|[\"']denied[\"']")

# Un-audited hand-written 403s per router file after FIX-SECURITY2-2570 (2.57; 56 before it, 35 after it) and RELEASE-2570-TRAIN
# (26: the playback session, saved views x3, the HA action poll, the device token's remote refusal, tickets x3 audited). May only go DOWN.
# FIX-SA3-2571: counted by the stronger counter (27 on the 2.57 train at 9688a783b; alarm.py's wrong codes are audited by `audit_wrong` / `failed`, which the counter
# now checks in their definitions).
BASELINE: dict[str, int] = {
    "access_control_profiles.py": 1,  # WisKey itself refused the read (a state of the remote system)
    "automations.py": 1,  # scene capture: audited by the enclosing `with w.audited("automation.capture", ...)`
    "bulk_people.py": 1,  # interactive (browser) sessions only - a channel rule
    "calendar_feeds.py": 1,  # a feed's remote switch from the remote channel - local only
    "devices.py": 1,  # identity_unmapped (no Home Assistant identity to act as)
    "ha.py": 1,  # identity_unmapped (another user's action poll is audited since RELEASE-2570-TRAIN)
    "home_wall_events.py": 3,  # wall-panel-only, the calendar module off for the panel, family calendars only - policy, not permission
    "local_identity.py": 4,  # the public sign-in guards (feature off, https, CSRF) and "own password only"
    "local_passkeys.py": 2,  # "Arx users only" (self-service)
    "local_privacy.py": 1,  # "Arx users only" (self-service)
    "multimedia.py": 1,  # identity_unmapped
    "schedules.py": 1,  # a malformed alarm code = a wrong code
    "search.py": 1,  # the global search switched off / not for this role (a feature setting)
    "second_factor.py": 1,  # a step-up challenge (the proof is asked for, not refused)
    "service_identity.py": 2,  # defence in depth after an audited `require`: never for an Arx-only identity
    "system_update.py": 1,  # cross-site request (CSRF)
    "tickets_contacts.py": 1,  # FIX-TK3-2571 (TK3-04): the readiness strip the handlers page reads by itself on every opening - not a person's action
    "tickets_rfq.py": 1,  # FIX-TK3-2571 (TK3-04): the navigation badge poll the app makes by itself for EVERY user - not a person's action
    "wall.py": 2,  # the profile does not allow acknowledging; a photo folder outside the system's - configuration / validation
}


# FIX-SA3-2571 (SA3-04): the hand-written 403s of services/ with no audit of their own (most are raised to a router that audits the
# refusal it catches, or are policy states). Counted by the same counter; may only go DOWN.
SERVICES_BASELINE: dict[str, int] = {
    "access_external.py": 1, "access_grants.py": 10, "access_history.py": 1, "access_request.py": 1, "automation_ops.py": 15,
    "building_scope.py": 1, "capture_lease.py": 4, "device_bulk.py": 4, "door_automation.py": 10, "door_emergency_grants.py": 1,
    "door_run_guard.py": 1, "ha_camera_streams.py": 1, "ha_client.py": 1, "ha_user_auth.py": 10, "intercom_adapter.py": 1, "intercom_messaging.py": 1,
    "intercom_writes.py": 2, "local_identity.py": 3, "local_passkeys.py": 4, "media_query.py": 1, "recorders/frigate_http.py": 1,
    "schedule_ops.py": 13, "service_identity.py": 3, "step_up.py": 2, "tickets/access.py": 1, "tickets/assignees.py": 2,
    "tickets/dept_handlers.py": 5, "tickets/intake.py": 3, "user_passkeys.py": 2,
}
# RELEASE-2570-TRAIN: schedule_ops.py 11 -> 13 - FIX-AUTOMATION3-2571 added two branches to `reason_error` (an unreadable scheduled item;
# a grant a scheduled script / scene reaches), the same rights -> error mapping as its other branches: raised to the caller that audits.
# RELEASE-2600-ALL: ha_client.py 0 -> 1 - WISKEY-PKG-2590's DENIED_SERVICES guard in `call_service` (403 `service_denied` for
# hikvision_intercom.akuvox_lab_test). Not a permission refusal of a user: a fixed list of bridge services Arx promised WisKey it never
# calls, checked inside the HA client where no principal or connection exists, so there is nobody to audit; the bridge paths that
# call it are allow-lists and never pass that name. Pinned by test_wiskey_pkg_2590.py (refused before any request is sent).


def _helper_audits(lines: list[str], name: str) -> bool:
    """A same-file helper hides a raise only when a definition of it in the file writes the row itself (an audit call or a "denied"
    decision in its body); a helper defined elsewhere (imported, shared) is trusted."""
    found = False
    for j, line in enumerate(lines):
        m = re.match(r"(\s*)(async\s+)?def\s+" + re.escape(name) + r"\(", line)
        if not m:
            continue
        found = True
        indent = len(m.group(1))
        body = []
        for nxt in lines[j + 1:j + 25]:
            if nxt.strip() and len(nxt) - len(nxt.lstrip()) <= indent:
                break
            body.append(nxt)
        if _BODY_AUDITS.search("\n".join(body)):
            return True
    return not found


def unaudited(root: Path = ROUTERS) -> Counter:
    out: Counter = Counter()
    for f in sorted(root.rglob("*.py")):
        text = f.read_text(encoding="utf-8")
        lines = text.splitlines()
        starts = [0]
        for line in lines:
            starts.append(starts[-1] + len(line) + 1)
        for m in _RAISE.finditer(text):
            i = bisect.bisect_right(starts, m.start()) - 1
            window = "\n".join(line for line in lines[max(0, i - 6):i + 1] if not _DEF.match(line))
            if _AUDIT_OF_DENIAL.search(window) or any(_helper_audits(lines, h) for h in _HELPER.findall(window)):
                continue
            out[f.relative_to(root).as_posix()] += 1
    return out


def test_ratchet_unaudited_hand_written_403s_only_go_down():
    now = unaudited()
    grown = {f: (n, BASELINE.get(f, 0)) for f, n in now.items() if n > BASELINE.get(f, 0)}
    assert not grown, (
        "a hand-written 403 without an audit row (file: (now, allowed)): " + repr(grown)
        + " - raise it through rbac.audited_refusal (or rbac.require); if it is not a permission refusal, raise the number in BASELINE with a reason"
    )
    assert sum(now.values()) <= sum(BASELINE.values())


def test_ratchet_services_unaudited_403s_only_go_down():
    """FIX-SA3-2571 (SA3-04): services/ is counted too."""
    now = unaudited(SERVICES)
    grown = {f: (n, SERVICES_BASELINE.get(f, 0)) for f, n in now.items() if n > SERVICES_BASELINE.get(f, 0)}
    assert not grown, "a hand-written 403 in services/ without an audit row (file: (now, allowed)): " + repr(grown)
    assert sum(now.values()) <= sum(SERVICES_BASELINE.values())


def test_ratchet_counter_is_not_fooled(tmp_path):
    """FIX-SA3-2571 (SA3-04): an `allowed` audit just before, a helper's `def` line, a helper that does not audit, a 403 on the next
    line - each still counts; a helper that audits, an audit of the denial, `audited_refusal` do not."""
    (tmp_path / "r.py").write_text(
        "def a(conn, p):\n    audit(conn, actor=p, action='x', decision='allowed')\n    raise forbidden(permission='x')\n\n\n\n\n\n\n\n"
        "def _refuse_quietly(exc):\n    return exc\n\n\n\n\n\n\n\n"
        "def b(conn, p):\n    raise _refuse_quietly(ApiError(403, 'x', 'x'))\n\n\n\n\n\n\n\n"
        "def _refuse_media_managed(p):\n    raise ApiError(\n        403, 'x', 'x')\n\n\n\n\n\n\n\n"
        "def _refuse_loudly(conn, p, exc):\n    audit(conn, actor=p, action='x', decision='denied')\n    return exc\n\n\n\n\n\n\n\n"
        "def c(conn, p):\n    raise _refuse_loudly(conn, p, ApiError(403, 'x', 'x'))\n\n\n\n\n\n\n\n"
        "def d(conn, p):\n    audit(conn, actor=p, action='x', decision=\"denied\")\n    raise forbidden(permission='x')\n",
        encoding="utf-8")
    assert unaudited(tmp_path) == Counter({"r.py": 3})


def test_ratchet_counter_sees_a_new_unaudited_403(tmp_path):
    """The counter itself: an un-audited raise counts, one behind an audit call does not."""
    (tmp_path / "r.py").write_text(
        "def a(conn, p):\n    if not ok:\n        raise forbidden(permission='x')\n\n\n\n\n\n\n\n"
        "def b(conn, p):\n    if not ok:\n        raise audited_refusal(conn, p, ApiError(403, 'forbidden', 'x'), action='x')\n",
        encoding="utf-8")
    assert unaudited(tmp_path) == Counter({"r.py": 1})
    assert isinstance(ApiError(403, "forbidden", "x"), ApiError)
