"""CR-019 decision 1a, guarded statically: switch protection applies to GROUP actions only. Individual control
(routers/ha.py run_action, services/ha_scope.py), schedules (CR-014), automations / scenes / scripts (CR-017) and
notifications (CR-018) never read it - so a later change cannot silently make a protected switch unschedulable or
unautomatable. The globs also cover the CR-017 / CR-018 modules once their branches merge; the bridge never knew the mark.

PICK-WHOLE-ROOM-2850 (docs/changes/PICK-WHOLE-ROOM-2850.md): the rule is the same, protection applies to GROUP actions only. A press on a whole room or floor in
a picker is a group choice, so the two catalogues may say which devices it leaves for a press of their own. Exactly that is allowed, by the structure of the code:
in the function `catalog_payload` of the two modules of CATALOGUES, one policy, asked only for the value of `one_by_one`. Read anywhere else there, or used for
`selectable`, `class`, `sensitive` or the actions, it fails as before. A protected switch is still chosen by itself, saved and operated (the last tests here).

SCHEDULE-AREA-TARGET-2850 (docs/changes/SCHEDULE-AREA-TARGET-2850.md): a schedule on a whole place IS a group action, so a protected switch stays out of it. One
module, PLACE, makes one policy and hands it to the group action's own sorting (`device_bulk.sort_entities`), in the one call there is, as its `policy`. It asks the
policy nothing itself. Any other read there fails, and so does the name it is kept under in every other guarded file."""
from __future__ import annotations

import ast
from pathlib import Path

import automations_fixture as autos
import pytest
import schedules_fixture as sched
from automations_fixture import autos_app  # noqa: F401
from schedules_fixture import sched_app  # noqa: F401

BACKEND = Path(__file__).resolve().parents[1] / "smplwise"
REPO = Path(__file__).resolve().parents[3]
FORBIDDEN = ("device_bulk_protected", "device_switch_classified", "switch_protection", "SwitchPolicy", "bulk_protected", "device_bulk_safe", "switch_not_marked")
GUARDED_GLOBS = (
    "services/schedule*.py", "routers/schedules.py",  # CR-014
    "services/automation*.py", "routers/automations.py",  # CR-017 (pilot/CR017-*)
    "services/notify*.py", "routers/notifications.py",  # CR-018 (integ/notify)
    "services/notifications_store.py",  # CR-018: the SQL of routers/notifications.py (CR-ROUTER-SQL-B-2450), outside the notify* glob
    "services/ha_scope.py", "services/ha_actions.py",  # individual control
)
CATALOGUES = ("services/schedule_view.py", "services/automation_view.py")
PLACE = "services/schedule_targets.py"
KEPT = "_group_policy"  # the name PLACE keeps it under
SORTING = "sort_entities"  # of services/device_bulk.py: it takes the policy, so only PLACE may name it, and once


def _place_reads(src: str) -> list[str]:
    """The one allowed use in PLACE: made once, in one exact line, and handed over once, where the group action's sorting takes its policy."""
    tree = ast.parse(src)
    bad: list[str] = []
    opener = next((n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == "Opener"), None)
    init = next((n for n in opener.body if isinstance(n, ast.FunctionDef) and n.name == "__init__"), None) if opener else None
    makes = [n for n in (init.body if init else []) if ast.unparse(n) == f"self.{KEPT} = device_bulk.SwitchPolicy(conn)"]
    if len(makes) != 1:
        return ["the policy is not made once, in the body of Opener.__init__"]
    sorts = [n for n in ast.walk(tree) if isinstance(n, ast.Call) and ast.unparse(n.func) == "device_bulk.sort_entities"]
    named = [n for n in ast.walk(tree) if SORTING in [getattr(n, f, None) for f in ("id", "attr", "name", "value")]]  # also an import under another name, or a string
    if src.count("device_bulk.sort_entities(") != 1 or len(named) != 1 or len(sorts) != 1 or len(sorts[0].args) < 5 or any(isinstance(a, ast.Starred) for a in sorts[0].args) \
            or ast.unparse(sorts[0].args[4]) != f"self.{KEPT}":
        bad.append("the policy is not handed to the one sorting of the group action")
    if src.count(KEPT) != 2:  # where it is made, and where it is handed over
        bad.append("the policy is used for something else")
    lines = src.splitlines()
    lines[makes[0].lineno - 1:makes[0].end_lineno] = [""] * (makes[0].end_lineno - makes[0].lineno + 1)
    return bad + [w for w in (*FORBIDDEN, "one_by_one") if w in "\n".join(lines)]


def _reads(rel: str, src: str) -> list[str]:
    """What the guard has against one file: a forbidden word, outside the one allowed use, or an allowed use that is not exactly as described above."""
    if rel == PLACE:
        return _place_reads(src)
    fn = next((n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name == "catalog_payload"), None) if rel in CATALOGUES else None
    if fn is None or "SwitchPolicy" not in src:
        return [w for w in (*FORBIDDEN, "one_by_one", KEPT, SORTING) if w in src]  # nor its answer, from a catalogue, nor the one that PLACE keeps
    bad: list[str] = []
    imports = [n for n in fn.body if isinstance(n, ast.ImportFrom) and ast.unparse(n) == "from .device_bulk import SwitchPolicy"]
    makes = [n for n in fn.body if isinstance(n, ast.Assign) and ast.unparse(n.value) == "SwitchPolicy(ctx.conn)" and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name)]
    if len(imports) != 1 or len(makes) != 1:
        return ["the policy is not made once, in the body of catalog_payload"]
    name = makes[0].targets[0].id
    values = [v for d in ast.walk(fn) if isinstance(d, ast.Dict) for k, v in zip(d.keys, d.values, strict=True) if isinstance(k, ast.Constant) and k.value == "one_by_one"]
    inside = [n for v in values for n in ast.walk(v)]
    asked = [n for n in inside if isinstance(n, ast.Call) and ast.unparse(n) == f"{name}.one_by_one(info)"]
    if len(values) != 1 or len(asked) != 1 or any(isinstance(n, ast.NamedExpr) for n in inside):
        bad.append("one_by_one is not one value that asks the policy once")
    uses = [n for n in ast.walk(fn) if isinstance(n, ast.Name) and n.id == name]
    if len(uses) != 2:  # where it is made, and where it is asked
        bad.append("the policy is used for something else")
    if src.count("one_by_one") != 2:  # the key and the question: the answer is not read back to decide anything
        bad.append("one_by_one is read again")
    lines = src.splitlines()
    for n in (imports[0], makes[0]):
        lines[n.lineno - 1:n.end_lineno] = [""] * (n.end_lineno - n.lineno + 1)
    return bad + [w for w in (*FORBIDDEN, KEPT, SORTING) if w in "\n".join(lines)]


def _guarded_files() -> list[Path]:
    files = sorted({f for g in GUARDED_GLOBS for f in BACKEND.glob(g)})
    assert any(f.name == "schedule_policy.py" for f in files) and any(f.name == "ha_scope.py" for f in files), "the guard is not vacuous"
    assert any(f.name == "notifications_store.py" for f in files), "the notifications SQL module is scanned"
    assert {"schedule_targets.py", "schedule_target_send.py", "schedule_target_events.py", "schedule_target_view.py"} <= {f.name for f in files}, "a schedule on a place too"
    return files


def test_schedules_automations_notifications_and_individual_control_never_read_the_protection():
    offenders = [(f.relative_to(BACKEND).as_posix(), word) for f in _guarded_files() for word in _reads(f.relative_to(BACKEND).as_posix(), f.read_text(encoding="utf-8"))]
    assert not offenders, offenders


def test_the_single_entity_action_route_never_reads_the_protection():
    src = (BACKEND / "routers" / "ha.py").read_text(encoding="utf-8")
    tree = ast.parse(src)
    fn = next(n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name == "run_action")
    body = ast.get_source_segment(src, fn) or ""
    assert body and not [w for w in FORBIDDEN if w in body]


def test_the_bridge_never_knew_the_mark():
    for root in (REPO / "smplwise_vms" / "integration" / "smplwise_bridge", REPO / "custom_components" / "smplwise_bridge"):
        for f in root.glob("*.py") if root.is_dir() else ():
            text = f.read_text(encoding="utf-8")
            assert not [w for w in FORBIDDEN + ("bulk_safe",) if w in text], f


def test_a_switch_is_schedulable_whatever_its_protection():
    """CR-019 S2: the schedule classifier takes no mark at all - a pump and a hall light are both class `switch`."""
    import inspect

    from smplwise.services import schedule_policy as p

    assert set(inspect.signature(p.classify_entity).parameters) == {"entity", "on_door_layer", "alarm_managed"}
    pump = {"entity_id": "switch.garden_pump", "domain": "switch", "device_class": None, "platform": "x"}
    assert p.classify_entity(pump, on_door_layer=False, alarm_managed=False) == ("switch", None)
    assert p.classify_entity(pump, on_door_layer=True, alarm_managed=False) == ("door", None)  # the door layer stays sensitive
    assert p.classify_entity(pump, on_door_layer=False, alarm_managed=True) == (None, "alarm_managed_control")


OUTSIDE = "\n\ndef other(conn):\n    from .device_bulk import SwitchPolicy\n\n    return SwitchPolicy(conn)\n"
BITES = [
    (0, '"selectable": why is None,', '"selectable": why is None and not group.one_by_one(info),'),
    (0, '"class": cls or "switch",', '"class": "door" if group.one_by_one(info) else cls,'),
    (0, '"sensitive": policy.is_sensitive(cls, info),', '"sensitive": policy.is_sensitive(cls, info) or group.one_by_one(info),'),
    (0, "or group.one_by_one(info),", "or group.excluded_reason(info) is not None,"),
    (0, "or group.one_by_one(info),", "or (alone := group.one_by_one(info)),"),
    (0, "        out.append(entry)\n", '        entry["selectable"] = not entry["one_by_one"]\n        out.append(entry)\n'),
    (0, "    group = SwitchPolicy(ctx.conn)\n", "    group = SwitchPolicy(ctx.conn)\n    held = group\n"),
    (0, "    group = SwitchPolicy(ctx.conn)\n", "    group = SwitchPolicy(ctx.conn)\n    marks = 'device_bulk_protected'\n"),
    (0, "\ndef core_sample(", OUTSIDE + "\n\ndef core_sample("),
    (1, '"class": sens,', '"class": "door" if group.one_by_one(info) else sens,'),
    (1, "if controllable else []})", "if controllable and not group.one_by_one(info) else []})"),
    (1, "\ndef catalog_payload(", OUTSIDE + "\n\ndef catalog_payload("),
]


@pytest.mark.parametrize(("which", "now", "then"), BITES)
def test_the_guard_still_bites(which, now, then):
    rel = CATALOGUES[which]
    src = (BACKEND / rel).read_text(encoding="utf-8")
    assert src.count(now) == 1, "the real line that this case changes"
    assert not _reads(rel, src)
    assert _reads(rel, src.replace(now, then))


@pytest.mark.parametrize("rel", ["services/schedule_policy.py", "services/automation_policy.py", "services/ha_scope.py", "routers/schedules.py"])
def test_the_allowed_use_is_of_the_two_catalogues_only(rel):
    assert "SwitchPolicy" in _reads(rel, (BACKEND / CATALOGUES[0]).read_text(encoding="utf-8"))


@pytest.mark.parametrize("rel", ["services/schedule_policy.py", "services/schedule_ops.py", "services/automation_policy.py", "services/ha_scope.py", "routers/schedules.py"])
def test_the_answer_of_a_catalogue_decides_nothing_elsewhere(rel):
    src = (BACKEND / rel).read_text(encoding="utf-8")
    assert not _reads(rel, src)
    assert _reads(rel, src + '\n\ndef other(e):\n    return "refused" if e["one_by_one"] else None\n') == ["one_by_one"]


MADE = "        self._group_policy = device_bulk.SwitchPolicy(conn)"
HANDED = "self.may(eid), self._group_policy, verdicts)"
PLACE_BITES = {
    "made twice": (MADE, "        other = device_bulk.SwitchPolicy(conn)\n" + MADE),
    "made for somebody else": (MADE, MADE.replace("(conn)", "(conn, managed=set())")),
    "made somewhere else": ("\nclass Opener:", OUTSIDE + "\n\nclass Opener:"),
    "kept under another name": (MADE, MADE + "\n        self.group = self._group_policy"),
    "asked by the module": ("        calls = dict(device_bulk.KINDS[bulk_kind])\n", "        calls = dict(device_bulk.KINDS[bulk_kind])\n        rows = [e for e in rows if not self._group_policy.excluded_reason(e)]\n"),
    "asked by its name": ("        calls = dict(device_bulk.KINDS[bulk_kind])\n", '        calls = dict(device_bulk.KINDS[bulk_kind])\n        why = getattr(self, "_group_policy")\n'),
    "not handed over": (HANDED, "self.may(eid), None, verdicts)"),
    "handed over in another place": (HANDED, "self.may(eid), verdicts, self._group_policy)"),
    "the sorting under another name": ("done = device_bulk.sort_entities(", "sort = device_bulk.sort_entities\n        done = sort("),
    "a second sorting, imported under another name": ("\nclass Opener:", "\n\ndef other(kind, rows, policy):\n    from .device_bulk import sort_entities as sort\n\n    return sort(kind, rows, bool, bool, policy, None)\n\n\nclass Opener:"),
    "a second sorting, by its name": ("\nclass Opener:", "\n\ndef other(*a):\n    return getattr(device_bulk, \"sort_entities\")(*a)\n\n\nclass Opener:"),
    "a second sorting": ("        if kind == \"screens\":\n            done.", "        more = device_bulk.sort_entities(bulk_kind, rows, bool, bool, None, None)\n        if kind == \"screens\":\n            done."),
    "the marks from the database": (MADE, MADE + '\n        self.marks = conn.execute("SELECT entity_id FROM device_bulk_protected").fetchall()'),
    "the answer of a catalogue": ("        calls = dict(device_bulk.KINDS[bulk_kind])\n", '        calls = dict(device_bulk.KINDS[bulk_kind])\n        rows = [e for e in rows if not e.get("one_by_one")]\n'),
}


@pytest.mark.parametrize("case", PLACE_BITES)
def test_the_guard_still_bites_in_a_schedule_on_a_place(case):
    now, then = PLACE_BITES[case]
    src = (BACKEND / PLACE).read_text(encoding="utf-8")
    assert src.count(now) == 1, "the real line that this case changes"
    assert not _reads(PLACE, src)
    changed = src.replace(now, then)
    ast.parse(changed)
    assert _reads(PLACE, changed)


@pytest.mark.parametrize("rel", ["services/schedule_target_send.py", "services/schedule_target_events.py", "services/schedule_ops.py", "services/schedule_view.py",
                                 "services/automation_view.py", "services/notify_sources.py", "services/ha_scope.py", "routers/schedules.py"])
def test_the_policy_of_a_place_is_read_nowhere_else(rel):
    src = (BACKEND / rel).read_text(encoding="utf-8")
    assert not _reads(rel, src)
    assert _reads(rel, src + "\n\ndef other(opener, e):\n    return opener._group_policy.excluded_reason(e)\n") == [KEPT]
    assert _reads(rel, (BACKEND / PLACE).read_text(encoding="utf-8")), "the allowed use is of one module only"
    assert _reads(rel, src + "\n\ndef other(*a):\n    from .device_bulk import sort_entities as sort\n\n    return sort(*a)\n") == [SORTING]


PUMP = "switch.garden_pump"


def _protect(c, path):
    assert c.put(f"/api/v1/devices/entities/{PUMP}/bulk-protected", json={"protected": True}).status_code == 200
    row = {e["entity_id"]: e for e in c.get(f"/api/v1/{path}/catalog").json()["entities"]}[PUMP]
    assert row["one_by_one"] is True, "a press on its room leaves it out"
    return row


def test_a_protected_switch_is_chosen_alone_saved_and_operated_by_a_schedule(sched_app):  # noqa: F811
    app, s, c, fake, tr = sched_app
    row = _protect(c, "schedules")
    assert row["selectable"] is True and row["sensitive"] is False and {a["service"] for a in row["actions"]} >= {"switch.turn_on", "switch.turn_off"}
    r = c.post("/api/v1/schedules", json={"draft": sched.draft_of("Pump", [sched.slot("18:00:00", None, sched.act("switch.turn_on", PUMP))]), "enabled": True, "client_request_id": sched.rid()})
    assert r.status_code == 201, r.text
    sid = next(x["id"] for x in c.get("/api/v1/schedules", params={"limit": 500}).json()["items"] if x["name"] == "Pump")
    fired = len(fake.actions_fired)
    r = c.post(f"/api/v1/schedules/{sid}/run", json={"slot_index": 0, "confirm": True, "client_request_id": sched.rid()})
    assert r.status_code == 202, r.text
    assert [(a["service"], a["entity_id"]) for a in fake.actions_fired[fired:]] == [("switch.turn_on", PUMP)]


def test_a_protected_switch_is_chosen_alone_saved_and_operated_by_an_automation(autos_app):  # noqa: F811
    app, s, c, fake, tr = autos_app
    assert "switch.turn_on" in _protect(c, "automations")["actions"]
    r = autos.create_item(c, "automation", autos.draft_of("Pump", actions=[autos.svc_block("switch.turn_on", [PUMP])]))
    assert r.status_code == 201, r.text
    item = r.json()["item"]["id"]
    fake.model_context = True
    r = c.post(f"/api/v1/automations/automation/{item}/run", json={"client_request_id": autos.rid(), "confirm": True})
    assert r.status_code == 202, r.text
    assert [(x["action"], x["entity_ids"]) for x in fake.step_calls] == [("switch.turn_on", [PUMP])]
