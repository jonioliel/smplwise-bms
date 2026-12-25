"""CONTRACT-EXAMPLES-2820: every file of contracts/examples fits its model.

`CHECKS` names the model of every example. An example without a model fails, and so does a model whose example is gone. The models are the
code where the code has one (request and response models, the presence rules, roles.json) and the JSON schema of the same name in
contracts/schemas for the design documents. The small schema checker below refuses a keyword it does not know, so no rule of a schema is
passed over silently, and every example is also damaged on purpose to show that its check refuses."""
from __future__ import annotations

import copy
import json
import re
from collections.abc import Callable
from datetime import datetime
from importlib import import_module
from pathlib import Path
from typing import Any

import pytest

CONTRACTS = Path(__file__).resolve().parents[3] / "contracts"
EXAMPLES = CONTRACTS / "examples"
CODE_ROLES = Path(__file__).resolve().parents[1] / "smplwise" / "roles.json"
NOTES = {"$schema", "$id", "$defs", "title", "description"}
RULES = {"$ref", "type", "const", "enum", "anyOf", "properties", "required", "additionalProperties", "maxProperties", "items", "minItems", "maxItems",
         "minLength", "maxLength", "pattern", "format", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"}
KINDS = {"object": dict, "array": list, "string": str, "boolean": bool, "integer": int, "number": (int, float), "null": type(None)}


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


# ---------------------------------------------------------------- a JSON schema

def is_kind(value: Any, kind: str) -> bool:
    return isinstance(value, KINDS[kind]) and (kind == "boolean" or not isinstance(value, bool))


def is_time(value: str) -> bool:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).tzinfo is not None
    except ValueError:
        return False


def problems(value: Any, schema: dict[str, Any], root: dict[str, Any], at: str = "") -> list[str]:
    """Where `value` breaks `schema`: one line for each place."""
    unknown = set(schema) - NOTES - RULES
    assert not unknown, f"the checker does not know {sorted(unknown)}; teach it before a schema uses it"
    if "$ref" in schema:
        name = schema["$ref"].removeprefix("#/$defs/")
        return problems(value, root["$defs"][name], root, at)
    if "anyOf" in schema and all(problems(value, one, root, at) for one in schema["anyOf"]):
        return [f"{at}: none of the choices"]
    kinds = schema.get("type", [])
    kinds = [kinds] if isinstance(kinds, str) else kinds
    if kinds and not any(is_kind(value, k) for k in kinds):
        return [f"{at}: not {' or '.join(kinds)}"]
    if "const" in schema and value != schema["const"] or "enum" in schema and value not in schema["enum"]:
        return [f"{at}: {value!r} is not one of the values"]
    out: list[str] = []
    if isinstance(value, dict):
        fields = schema.get("properties", {})
        out += [f"{at}/{k}: missing" for k in schema.get("required", []) if k not in value]
        assert schema.get("additionalProperties", True) in (True, False), "the checker knows only an open or a closed object"
        if schema.get("additionalProperties") is False:
            out += [f"{at}/{k}: not in the schema" for k in value if k not in fields]
        out += [p for k, v in value.items() if k in fields for p in problems(v, fields[k], root, f"{at}/{k}")]
        out += [f"{at}: too many fields"] * (len(value) > schema.get("maxProperties", len(value)))
    elif isinstance(value, list):
        out += [f"{at}: length"] * (not schema.get("minItems", 0) <= len(value) <= schema.get("maxItems", len(value)))
        out += [p for i, v in enumerate(value) for p in problems(v, schema.get("items", {}), root, f"{at}/{i}")]
    elif isinstance(value, str):
        assert schema.get("format", "date-time") == "date-time", "the checker knows only the format date-time"
        out += [f"{at}: length"] * (not schema.get("minLength", 0) <= len(value) <= schema.get("maxLength", len(value)))
        out += [f"{at}: pattern"] * (re.search(schema.get("pattern", ""), value) is None)
        out += [f"{at}: not a time"] * ("format" in schema and not is_time(value))
    elif is_kind(value, "number"):
        fits = (schema.get("minimum", value) <= value <= schema.get("maximum", value)
                and value > schema.get("exclusiveMinimum", value - 1) and value < schema.get("exclusiveMaximum", value + 1))
        out += [f"{at}: out of range"] * (not fits)
    return out


def by_schema(name: str) -> Callable[[Any], None]:
    def check(doc: Any) -> None:
        schema = read(CONTRACTS / "schemas" / f"{name}.schema.json")
        assert problems(doc, schema, schema) == []
    return check


# ---------------------------------------------------------------- the code

def entity_action(doc: Any) -> None:
    from smplwise.routers.ha import ActionBody

    by_schema("entity-action")(doc)
    ActionBody.model_validate(doc)


def answer(name: str, module: str, model: str) -> Callable[[Any], None]:
    """An answer of the server: the schema and the response model. tests/test_contract_schemas_2820.py holds the schema against real answers."""
    def check(doc: Any) -> None:
        by_schema(name)(doc)
        getattr(import_module(f"smplwise.wire.{module}"), model).model_validate(doc)
    return check


def customer_doors(doc: Any) -> None:
    from test_customer_doors_2780 import test_the_examples_of_the_contract_fit_the_models as fits

    assert set(doc) == {"_comment", "cases"} and doc["cases"]
    for case in doc["cases"]:
        fits(case)


def resident_bills(doc: Any) -> None:
    from smplwise.wire import resident_bills as bills
    from smplwise.wire import tenants_resident as resident

    assert set(doc) == {"comment", "ResidentBills", "ResidentBill", "ResidentUsage", "BillReports", "BillsHiddenList"}
    for name, value in doc.items():
        if name != "comment":
            model = getattr(bills, name, None) or getattr(resident, name)
            assert model.model_validate(value).model_dump(mode="json", exclude_unset=True) == value, name


def presence_values(doc: Any) -> None:
    from smplwise.services import presence_values as rules

    assert set(doc) == {"contract", "note", "valid", "invalid", "normalize"} and doc["valid"] and doc["invalid"] and doc["normalize"]
    for case in doc["valid"]:
        assert rules.problems(case["sensor"], case["value"]) == [], case["name"]
    for case in doc["invalid"]:
        key, reason = rules.problems(case["sensor"], case["value"])[0]
        assert (f"value.{key}", reason) == (case["field"], case["reason"]), case["name"]
    for case in doc["normalize"]:
        assert rules.normalize(case["sensor"], case["value"]) == case["stored"], case["name"]


def role_catalog(doc: Any) -> None:
    """The design holds a part of the roles and a part of their permissions; what it does say is what the code does."""
    code = read(CODE_ROLES)
    roles = {r["id"]: r for r in code["roles"]}
    assert set(doc) == set(code) and doc["roles"]
    for role in doc["roles"]:
        assert set(role) == {"id", "name_he", "permissions"} and role["permissions"], role["id"]
        assert role["name_he"] == roles[role["id"]]["name_he"], role["id"]
        assert set(role["permissions"]) <= set(roles[role["id"]]["permissions"]), role["id"]
    assert set(doc["sensitive_permissions_not_implied"]) <= set(code["sensitive_permissions_not_implied"])
    assert (doc["version"], doc["evaluation"]) == (code["version"], code["evaluation"])


def authorization_scenarios(doc: Any) -> None:
    """The names only: tests/test_rbac.py runs the scenarios against the real `authorize`."""
    code = read(CODE_ROLES)
    roles, known = {r["id"] for r in code["roles"]}, {p for r in code["roles"] for p in r["permissions"]}
    assert set(doc) == {"version", "status", "cases", "compound_cases"} and doc["cases"] and doc["compound_cases"]
    everything = doc["cases"] + doc["compound_cases"]
    assert len({c["id"] for c in everything}) == len(everything)
    for case in everything:
        assert isinstance(case["expected_allow"], bool), case["id"]
        named = {case.get("role"), case.get("claimed_role")} | {b["role"] for b in case.get("bindings", [])}
        assert named - {None} <= roles, case["id"]
        assert not case["expected_allow"] or case["action"] in known, case["id"]
    for case in doc["cases"]:
        assert set(case) == {"id", "role", "scope", "action", "target", "expected_allow", "reason"}, case["id"]


# ---------------------------------------------------------------- every example has a model

CHECKS: dict[str, Callable[[Any], None]] = {
    "authorization-scenarios.design.json": authorization_scenarios,
    "customer-two-doors.example.json": customer_doors,
    "entity-action.example.json": entity_action,
    "event-envelope.example.json": by_schema("event-envelope"),
    "ha-identity.example.json": by_schema("ha-identity"),
    "map-anchor.example.json": answer("map-anchor", "anchors", "Anchor"),
    "plan.example.json": by_schema("plan"),
    "playback-session.example.json": answer("playback-session", "playback", "PlaybackSession"),
    "presence-sensor-values.v2.2.example.json": presence_values,
    "rbac-binding.example.json": answer("rbac-binding", "access_groups", "AccessGroupBinding"),
    "resident-bills.example.json": resident_bills,
    "role-catalog.design.json": role_catalog,
}


def files() -> list[str]:
    return sorted(p.relative_to(EXAMPLES).as_posix() for p in EXAMPLES.rglob("*") if p.is_file())


def test_every_example_has_a_model_and_every_model_an_example():
    assert files() == sorted(CHECKS), "a new example needs a line in CHECKS"


@pytest.mark.parametrize("name", files())
def test_the_example_fits_its_model(name):
    assert name in CHECKS, "this example has no model: add it to CHECKS"
    CHECKS[name](read(EXAMPLES / name))


@pytest.mark.parametrize("name", sorted(CHECKS))
def test_a_damaged_example_is_refused(name):
    """Without a field, with a field nobody knows: each check really looks."""
    doc = read(EXAMPLES / name)
    without = copy.deepcopy(doc)
    without.pop(next(k for k in without if k not in ("_comment", "comment", "contract", "note", "version")))
    for damaged in (without, {**doc, "no_such_field": 1}):
        with pytest.raises((AssertionError, AttributeError, KeyError, ValueError)):
            CHECKS[name](damaged)


@pytest.mark.parametrize("schema, bad", [
    ({"type": "integer"}, True), ({"type": ["string", "null"]}, 1), ({"const": 1}, 2), ({"enum": ["a"]}, "b"), ({"type": "string", "minLength": 1}, ""),
    ({"type": "string", "maxLength": 1}, "ab"), ({"type": "string", "pattern": "Z$"}, "z"), ({"type": "string", "format": "date-time"}, "2026-13-01T00:00:00Z"),
    ({"type": "number", "minimum": 0}, -1), ({"type": "number", "maximum": 1}, 2), ({"type": "number", "exclusiveMinimum": 0}, 0),
    ({"type": "number", "exclusiveMaximum": 360}, 360), ({"type": "array", "minItems": 1}, []), ({"type": "array", "maxItems": 0}, [1]),
    ({"type": "array", "items": {"type": "string"}}, [1]), ({"type": "object", "maxProperties": 0}, {"a": 1}), ({"anyOf": [{"type": "null"}]}, 1),
    ({"$ref": "#/$defs/x"}, 1),
], ids=lambda v: json.dumps(v) if isinstance(v, dict) else "")
def test_the_checker_enforces_every_rule_it_knows(schema, bad):
    assert problems(bad, schema, {"$defs": {"x": {"type": "string"}}})
