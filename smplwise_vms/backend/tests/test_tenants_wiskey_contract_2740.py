"""TENANTS-WISKEY-GRANTS-CONTRACT-2740: the door-grants contract with WisKey for resident cards and guest codes - documents, schemas
and fixtures only (docs/integrations/wiskey/tenants-grants-v1/TENANTS_DOOR_GRANTS_CONTRACT_V1.md). Nothing here reaches WisKey, a
station or a door; the row adds no runtime module, no route and no migration.

What is checked:
* the schemas are closed (every object `additionalProperties: false`, every field required, nulls explicit) and use only the keywords
  of the small validator below - so a keyword it does not know can never be ignored silently;
* every valid example passes its schema and every refusal example fails EXACTLY on the field it shows (EXAMPLE_INDEX.json);
* when `jsonschema` is installed (not on every machine) a reference Draft 2020-12 validator agrees;
* the refusal vocabulary is closed, every code has a Hebrew and an English sentence without the code, and its outcome / retry rule
  agrees with the engine's closed error kinds (the catalogue pattern of WISKEY-REFUSAL-HE, 2.70);
* no shape Arx stores has a code field; the one transient answer that carries a guest code says so;
* the mapping of every contract operation to the EXISTING engine port (`access_grant_engine.Engine`) and to WisKey commands is complete;
* no module under services/tenants imports a WisKey module or the grant engine (the contract is not wired anywhere yet);
* the contract document names every operation, schema and refusal code, and its questions to WisKey are numbered from 1;
* (19.12) every operation has its idempotency key, revision check, unknown-outcome rule, closed refusal subset and rate limits
  (operation-rules.v1.json), in step with the request schemas and the document's sections 6.1 and 6.2;
* (19.12) every code the existing channel can answer (the engine's error kinds, the service write's closed codes) maps to exactly
  one contract code, and the map never turns an unknown outcome into a refusal;
* (19.12) a capabilities answer offers a write only under an active owner grant that names its service-write commands;
* (19.12) the acceptance tests AT-F1..AT-F10 of section 14 run on the existing fake engine (tests/fake_wiskey.py FakeAccessEngine)
  with the real revoke predicates; every answer is projected to the contract's shapes and checked, and the code the fake generated
  never appears in a projected or stored shape.
"""
from __future__ import annotations

import ast
import hashlib
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator

import pytest
from fake_wiskey import FakeAccessEngine

from smplwise.services import access_grant_engine as age
from smplwise.services import wiskey_service_write as wsw

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parents[1]
PKG = BACKEND / "smplwise"
ROOT = BACKEND / "tests" / "fixtures" / "wiskey_tenants_grants_v1"
SCHEMAS = ROOT / "schemas"
DOC = REPO / "docs" / "integrations" / "wiskey" / "tenants-grants-v1" / "TENANTS_DOOR_GRANTS_CONTRACT_V1.md"
CATALOGUE = REPO / "docs" / "integrations" / "wiskey" / "catalog" / "rc37-contract.4" / "commands.static.json"
CONTRACT = "arx-tenants-door-grants.v1"
COMMON = "common.v1.schema.json"

SUPPORTED = frozenset({"$schema", "$id", "$ref", "$defs", "title", "description", "type", "const", "enum", "pattern", "minLength",
                       "maxLength", "minimum", "maximum", "required", "properties", "additionalProperties", "items", "minItems",
                       "maxItems", "uniqueItems", "oneOf"})
CODE_FIELD = re.compile(r"(^|_)(pin|code|passcode|secret|card_no|card_number|credential)$")


def _json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


DOCS: dict[str, dict[str, Any]] = {p.name: _json(p) for p in sorted(SCHEMAS.glob("*.schema.json"))}
EXAMPLES: list[dict[str, Any]] = _json(ROOT / "EXAMPLE_INDEX.json")["examples"]
VOCAB: dict[str, Any] = _json(ROOT / "refusal-vocabulary.v1.json")
OPMAP: dict[str, Any] = _json(ROOT / "operation-map.v1.json")
RULES: dict[str, Any] = _json(ROOT / "operation-rules.v1.json")


# ---------------------------------------------------------------- a small, strict Draft 2020-12 subset validator

def _is(value: Any, kind: str) -> bool:
    return {"object": isinstance(value, dict), "array": isinstance(value, list), "string": isinstance(value, str),
            "integer": type(value) is int, "number": type(value) in (int, float), "boolean": type(value) is bool,
            "null": value is None}[kind]


def _same(a: Any, b: Any) -> bool:
    return json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)  # true != 1, unlike Python's ==


def _resolve(ref: str, base: str) -> tuple[dict[str, Any], str]:
    file, _, pointer = ref.partition("#")
    file = file or base
    node: Any = DOCS[file]
    for part in (p for p in pointer.split("/") if p):
        node = node[part]
    return node, file


def errors(inst: Any, schema: dict[str, Any], base: str, path: str = "") -> list[str]:
    """The JSON pointers of the instance fields that fail. A missing required or a forbidden extra property names that property; a
    oneOf with no match names its own field, unless exactly one branch accepted the field itself and failed deeper (then its errors)."""
    if "$ref" in schema:
        target, file = _resolve(schema["$ref"], base)
        return errors(inst, target, file, path)
    if "type" in schema:
        kinds = schema["type"] if isinstance(schema["type"], list) else [schema["type"]]
        if not any(_is(inst, k) for k in kinds):
            return [path]
    if "const" in schema and not _same(inst, schema["const"]):
        return [path]
    if "enum" in schema and not any(_same(inst, e) for e in schema["enum"]):
        return [path]
    if "oneOf" in schema:
        results = [errors(inst, s, base, path) for s in schema["oneOf"]]
        passing = [r for r in results if not r]
        if len(passing) != 1:
            deeper = [r for r in results if r and path not in r]
            return deeper[0] if not passing and len(deeper) == 1 else [path]
    if isinstance(inst, str):
        if not schema.get("minLength", 0) <= len(inst) <= schema.get("maxLength", 1 << 30):
            return [path]
        pat = schema.get("pattern")
        if pat and not re.search(pat[:-1] + r"\Z" if pat.endswith("$") else pat, inst):
            return [path]
    if _is(inst, "number") and not schema.get("minimum", inst) <= inst <= schema.get("maximum", inst):
        return [path]
    out: list[str] = []
    if isinstance(inst, dict):
        props = schema.get("properties", {})
        out += [f"{path}/{k}" for k in schema.get("required", []) if k not in inst]
        for key, value in inst.items():
            if key in props:
                out += errors(value, props[key], base, f"{path}/{key}")
            elif schema.get("additionalProperties") is False:
                out.append(f"{path}/{key}")
    if isinstance(inst, list):
        if not schema.get("minItems", 0) <= len(inst) <= schema.get("maxItems", 1 << 30):
            out.append(path)
        if schema.get("uniqueItems") and len({json.dumps(i, sort_keys=True) for i in inst}) != len(inst):
            out.append(path)
        if "items" in schema:
            for i, value in enumerate(inst):
                out += errors(value, schema["items"], base, f"{path}/{i}")
    return out


def _nodes(node: dict[str, Any], where: str = "") -> Iterator[tuple[str, dict[str, Any]]]:
    yield where, node
    for key in ("properties", "$defs"):
        for name, sub in node.get(key, {}).items():
            yield from _nodes(sub, f"{where}/{key}/{name}")
    if isinstance(node.get("items"), dict):
        yield from _nodes(node["items"], f"{where}/items")
    for i, sub in enumerate(node.get("oneOf", [])):
        yield from _nodes(sub, f"{where}/oneOf/{i}")


def _property_names(schema: dict[str, Any], base: str, seen: set[str] | None = None) -> set[str]:
    """Every property name an instance of `schema` can carry, following $ref, items and oneOf (not unreferenced $defs)."""
    seen = set() if seen is None else seen
    if "$ref" in schema:
        if schema["$ref"] in seen:
            return set()
        seen.add(schema["$ref"])
        target, file = _resolve(schema["$ref"], base)
        return _property_names(target, file, seen)
    names = set(schema.get("properties", {}))
    for sub in schema.get("properties", {}).values():
        names |= _property_names(sub, base, seen)
    if isinstance(schema.get("items"), dict):
        names |= _property_names(schema["items"], base, seen)
    for sub in schema.get("oneOf", []):
        names |= _property_names(sub, base, seen)
    return names


def _keys(doc: Any) -> Iterator[str]:
    if isinstance(doc, dict):
        for key, value in doc.items():
            yield key
            yield from _keys(value)
    elif isinstance(doc, list):
        for value in doc:
            yield from _keys(value)


def _example(entry: dict[str, Any]) -> Any:
    return _json(ROOT / entry["path"])


def _valid(schema_file: str) -> list[Any]:
    return [_example(e) for e in EXAMPLES if e["schema"] == schema_file and e["expected_valid"]]


def _instant(text: str) -> datetime:
    return datetime.strptime(text, "%Y-%m-%dT%H:%M:%SZ")


def _state_rules(doc: dict[str, Any]) -> None:
    """The grant-state rules the schema cannot express (sections 5.4 and 5.5)."""
    if doc["revocation"] == "verified_clean":  # the revoke proof: access_grant_engine.revocation_proven on ONE fresh read
        assert (doc["active"], doc["scope"], doc["scope_known"], doc["pin_configured"], doc["central_sync"]) == \
            (False, None, True, False, "synced")
    if not doc["scope_known"]:  # a restricted read is unknown, never known-empty
        assert doc["scope"] is None and doc["pin_configured"] is None and doc["revocation"] == "unknown"


def _window_rule(doc: dict[str, Any]) -> None:
    minutes = (_instant(doc["valid_until"]) - _instant(doc["valid_from"])).total_seconds() / 60
    assert 15 <= minutes <= 120, doc


# ---------------------------------------------------------------- the schemas themselves

def test_schemas_are_closed_and_use_only_the_validators_keywords() -> None:
    assert COMMON in DOCS and len(DOCS) == 13
    for name, doc in DOCS.items():
        assert doc["$schema"] == "https://json-schema.org/draft/2020-12/schema", name
        assert doc["$id"].endswith("/" + name), name
        assert isinstance(doc.get("x-arx-stored"), bool), f"{name}: every schema says whether Arx stores it"
        for where, node in _nodes(doc):
            extra = {k for k in node if k not in SUPPORTED and not k.startswith("x-")}
            assert not extra, (name, where, extra)
            if "$ref" in node:
                assert set(node) <= {"$ref", "description"}, (name, where)
                ref = node["$ref"]
                assert ref.startswith(("#/$defs/", f"{COMMON}#/$defs/")), (name, where, ref)
                _resolve(ref, name)  # resolves
            if node.get("type") == "object" or "properties" in node:
                assert node.get("additionalProperties") is False, (name, where, "closed")
                assert node.get("required") == list(node.get("properties", {})), (name, where, "every field required; nulls explicit")


def test_schema_index_lists_every_schema_with_its_digest() -> None:
    index = _json(ROOT / "SCHEMA_INDEX.json")
    assert index["contract"] == CONTRACT
    listed = {Path(s["path"]).name: s for s in index["schemas"]}
    assert set(listed) == set(DOCS)
    for name, row in listed.items():
        assert row["sha256"] == hashlib.sha256((SCHEMAS / name).read_bytes()).hexdigest(), name
        assert row["stored_by_arx"] == DOCS[name]["x-arx-stored"], name


# ---------------------------------------------------------------- the examples

@pytest.mark.parametrize("entry", EXAMPLES, ids=lambda e: Path(e["path"]).name)
def test_example_matches_its_schema_or_fails_exactly_on_its_field(entry: dict[str, Any]) -> None:
    found = sorted(set(errors(_example(entry), DOCS[entry["schema"]], entry["schema"])))
    if entry["expected_valid"]:
        assert found == [], found
        assert entry["error_path"] == ""
    else:
        assert found == [entry["error_path"]], (entry["reason"], found)


def test_example_index_covers_every_file_and_every_schema() -> None:
    files = {f"examples/{p.name}" for p in (ROOT / "examples").glob("*.json")}
    assert {e["path"] for e in EXAMPLES} == files and len(files) == len(EXAMPLES)
    for e in EXAMPLES:
        assert e["schema"] in DOCS and e["schema"] != COMMON and e["reason"].strip()
        assert Path(e["path"]).name.startswith(e["schema"].removesuffix(".schema.json") + ".")
    for name in DOCS:
        if name == COMMON:
            continue
        rows = [e for e in EXAMPLES if e["schema"] == name]
        assert sum(e["expected_valid"] for e in rows) >= 1, name
        assert sum(not e["expected_valid"] for e in rows) >= 2, name


def test_a_reference_validator_agrees_when_it_is_installed() -> None:
    jsonschema = pytest.importorskip("jsonschema")
    referencing = pytest.importorskip("referencing")
    registry = referencing.Registry().with_resources([(d["$id"], referencing.Resource.from_contents(d)) for d in DOCS.values()])
    for entry in EXAMPLES:
        validator = jsonschema.Draft202012Validator(DOCS[entry["schema"]], registry=registry)
        found = ["".join(f"/{p}" for p in err.absolute_path) for err in validator.iter_errors(_example(entry))]
        if entry["expected_valid"]:
            assert found == [], (entry["path"], found)
        else:
            want = entry["error_path"]
            assert found and all(p == "" or p == want or want.startswith(p + "/") for p in found), (entry["path"], found)


def test_valid_examples_keep_the_contracts_rules_the_schemas_cannot_express() -> None:
    for doc in _valid("grant-apply-request.v1.schema.json"):
        assert (doc["scope"] is None) == (doc["operation"] == "person.ensure"), doc["operation"]
        assert (doc["person"]["mode"] == "create") <= (doc["operation"] == "person.ensure")
        assert (doc["code_action"] == "rotate") == (doc["operation"] == "code.rotate")
        assert (doc["code_action"] == "issue") == (doc["operation"] == "code.issue")
    scopes = [d["scope"] for name in ("grant-apply-request.v1.schema.json", "grant-state.v1.schema.json", "stored-door-grant.v1.schema.json")
              for d in _valid(name) if d.get("scope")]
    assert scopes
    for scope in scopes:
        assert _instant(scope["valid_until"]) > _instant(scope["valid_from"])
    for doc in _valid("grant-state.v1.schema.json"):
        _state_rules(doc)
    for name in ("guest-code-issued.v1.schema.json", "stored-guest-code.v1.schema.json"):
        for doc in _valid(name):
            _window_rule(doc)
    for doc in _valid("stored-guest-code.v1.schema.json"):
        if doc["state"] == "used":
            assert doc["first_entry_at"] and doc["end_reason"] == "single_entry_used"
    for doc in _valid("stored-door-link.v1.schema.json"):
        if doc["origin"] == "matched":  # a person Arx did not create: Arx never wrote to it
            assert doc["employee_no"] is None and doc["last_pushed_revision"] is None
    for doc in _valid("refusal.v1.schema.json"):
        rule = VOCAB["codes"][doc["refusal"]]
        assert (doc["outcome"], doc["retry"]) == (rule["outcome"], rule["retry"]), doc["refusal"]


# ---------------------------------------------------------------- the refusal vocabulary

def test_refusal_vocabulary_is_closed_and_speaks_hebrew_and_english() -> None:
    codes = VOCAB["codes"]
    assert VOCAB["contract"] == CONTRACT
    assert list(codes) == DOCS[COMMON]["$defs"]["refusal_code"]["enum"], "the schema's enum IS the vocabulary"
    refusal = DOCS["refusal.v1.schema.json"]["properties"]
    assert refusal["outcome"]["enum"] == VOCAB["outcomes"] and refusal["retry"]["enum"] == VOCAB["retries"]
    hebrew, latin = re.compile(r"[֐-׿]"), re.compile(r"[A-Za-z]")
    for code, rule in codes.items():
        assert set(rule) == {"outcome", "engine_kind", "retry", "he", "en"}, code
        assert rule["outcome"] in VOCAB["outcomes"] and rule["retry"] in VOCAB["retries"], code
        assert rule["engine_kind"] is None or rule["engine_kind"] in age.ERROR_KINDS, code
        he, en = rule["he"], rule["en"]
        assert hebrew.search(he) and not latin.search(he), (code, "Hebrew sentence")
        assert latin.search(en) and not hebrew.search(en), (code, "English sentence")
        for text in (he, en):
            assert code not in text and "_" not in text and text.endswith("."), (code, text)


def test_refusal_outcomes_agree_with_the_engines_error_kinds() -> None:
    refused_kinds = {"refused", "not_found", "revision_conflict", "pin_conflict"}
    for code, rule in VOCAB["codes"].items():
        kind, outcome, retry = rule["engine_kind"], rule["outcome"], rule["retry"]
        if kind is None:  # an Arx check before the engine: nothing was sent
            assert outcome == "not_sent", code
        elif kind in ("not_sent", "not_permitted"):
            assert outcome == "not_sent", code
        elif kind == "unknown":
            assert outcome == "unknown", code
        else:
            assert kind in refused_kinds and outcome == "refused", code
        if outcome == "unknown":  # never a blind retry: the next step is a fresh read
            assert retry == "fresh_read_new_operation", code
        assert not (outcome == "refused" and kind == "unknown"), code


# ---------------------------------------------------------------- what Arx stores

def test_no_shape_arx_stores_has_a_code_field() -> None:
    stored = [n for n, d in DOCS.items() if d["x-arx-stored"]]
    assert sorted(stored) == ["stored-door-grant.v1.schema.json", "stored-door-link.v1.schema.json", "stored-guest-code.v1.schema.json"]
    for name in stored:
        bad = {p for p in _property_names(DOCS[name], name) if CODE_FIELD.search(p)}
        assert not bad, (name, bad)
        for doc in _valid(name):
            assert not [k for k in _keys(doc) if CODE_FIELD.search(k)], name
    carriers = {n: {p for p in _property_names(d, n) if CODE_FIELD.search(p)} for n, d in DOCS.items() if n != COMMON}
    carriers = {n: p for n, p in carriers.items() if p}
    assert carriers == {"guest-code-issued.v1.schema.json": {"code"}}, carriers
    transient = DOCS["guest-code-issued.v1.schema.json"]
    assert transient["x-arx-stored"] is False and transient["x-transient-secret"] == ["/code"]
    assert transient["properties"]["shown_once"] == {"const": True}


# ---------------------------------------------------------------- the operations and the existing port

def _engine_methods(cls: type) -> set[str]:
    return {n for n, v in vars(cls).items() if callable(v) and not n.startswith("_")}


def test_operation_map_is_complete_against_the_existing_engine_port() -> None:
    operations = DOCS[COMMON]["$defs"]["operation"]["enum"]
    ops = OPMAP["operations"]
    assert OPMAP["contract"] == CONTRACT and list(ops) == operations
    cap = _json(ROOT / "examples" / "capabilities.v1.valid.json")
    assert cap["operations"] == operations
    port, live = _engine_methods(age.Engine), _engine_methods(age.WiskeyServiceEngine)
    catalogue = set(_json(CATALOGUE)["commands"])
    named_schemas: set[str] = set()
    questions = set(_doc_questions())
    for op, row in ops.items():
        assert set(row) == {"engine_methods", "wiskey_commands", "arx_modules", "schemas", "gap"}, op
        assert set(row["engine_methods"]) <= port & live, (op, set(row["engine_methods"]) - (port & live))
        assert row["arx_modules"] and row["wiskey_commands"], op
        texts = []
        for module in row["arx_modules"]:
            path = REPO / module
            assert path.is_file(), (op, module)
            texts.append(path.read_text(encoding="utf-8"))
        for command in row["wiskey_commands"]:
            assert command in catalogue or any(command in t for t in texts), (op, command)
        for side in ("request", "answer"):
            for name in row["schemas"][side]:
                assert name in DOCS, (op, name)
                named_schemas.add(name)
        assert row["schemas"]["answer"], op
        gap = row["gap"]
        if not row["engine_methods"]:
            assert gap is not None, f"{op}: no port method, so the gap must be explicit"
        if gap is not None:
            assert gap["what"].strip() and gap["question"] in questions, (op, gap)
    wire = {n for n, d in DOCS.items() if n != COMMON and not d["x-arx-stored"]}
    assert named_schemas == wire, "every wire schema serves an operation; the stored shapes are Arx's own"


def test_no_tenants_module_imports_wiskey_or_the_grant_engine() -> None:
    forbidden = ("smplwise.services.wiskey_", "smplwise.services.access_grant", "smplwise.services.access_service_writer",
                 "smplwise.services.access_visitors", "smplwise.services.access_entries", "smplwise.services.intercom_")
    files = sorted((PKG / "services" / "tenants").rglob("*.py"))
    assert len(files) > 20
    for path in files:
        package = ".".join(path.relative_to(PKG.parent).with_suffix("").parts[:-1])
        text = path.read_text(encoding="utf-8")
        mods: set[str] = set()
        for node in ast.walk(ast.parse(text)):
            if isinstance(node, ast.ImportFrom):
                base = package.rsplit(".", node.level - 1)[0] if node.level > 1 else package
                if node.level == 0:
                    mods.add(node.module or "")
                elif node.module:
                    mods.add(f"{base}.{node.module}")
                else:
                    mods.update(f"{base}.{a.name}" for a in node.names)
            elif isinstance(node, ast.Import):
                mods.update(a.name for a in node.names)
        assert not {m for m in mods if m.startswith(forbidden)}, (path.name, mods)
        assert not re.search(r"(import_module|__import__)\([^)]*(wiskey|access_grant|intercom_)", text), path.name


def test_the_contract_is_not_wired_into_any_runtime_module() -> None:
    hits = [p for p in PKG.rglob("*.py") if CONTRACT in p.read_text(encoding="utf-8")]
    assert hits == [], hits


# ---------------------------------------------------------------- the document

def _doc_questions() -> list[int]:
    text = DOC.read_text(encoding="utf-8")
    section = text.split("## 15. Questions to WisKey", 1)[1].split("\n## ", 1)[0]
    return [int(m.group(1)) for m in re.finditer(r"^(\d+)\. ", section, re.M)]


def test_document_names_every_operation_schema_and_code_and_numbers_its_questions() -> None:
    text = DOC.read_text(encoding="utf-8")
    assert f"`{CONTRACT}`" in text
    for op in OPMAP["operations"]:
        assert f"`{op}`" in text, op
    for name in DOCS:
        assert name in text, name
    for code in VOCAB["codes"]:
        assert f"`{code}`" in text, code
    numbers = _doc_questions()
    assert numbers == list(range(1, len(numbers) + 1)) and len(numbers) >= 10, numbers
    first = text.split("## 15. Questions to WisKey", 1)[1].split("\n2. ", 1)[0]
    assert "read again" in first, "question 1 is whether an existing personal code can be read again"


def test_no_private_material_in_the_public_contract_files() -> None:
    ip = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
    mac = re.compile(r"\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b")
    files = [DOC, *sorted(p for p in ROOT.rglob("*.json"))]
    for path in files:
        text = path.read_text(encoding="utf-8")
        assert not ip.search(text) and not mac.search(text), path.name
        assert "secrets/" not in text and "private-evidence" not in text and "Bearer " not in text, path.name


# ---------------------------------------------------------------- the rules per operation (section 6.1, 6.2)

READ_ONLY_FORBIDDEN = {"service_operation_conflict", "revision_conflict", "outcome_pending", "service_write_outcome_unknown",
                       "pin_conflict", "approval_required"}
NEVER_BLOCKS_A_REVOKE = {"feature_off", "restore_review_required", "guest_window_too_long", "guest_quota_exceeded",
                         "guest_door_not_lobby", "host_access_inactive"}
ENDS_ACCESS = ("grant.revoke", "guest.cancel")


def _pointer_in(schema: dict[str, Any], base: str, pointer: str) -> bool:
    """Whether the JSON pointer names a property an instance of `schema` can carry (through $ref and oneOf)."""
    if "$ref" in schema:
        target, file = _resolve(schema["$ref"], base)
        return _pointer_in(target, file, pointer)
    if not pointer:
        return True
    head, _, rest = pointer.lstrip("/").partition("/")
    rest = "/" + rest if rest else ""
    if any(_pointer_in(s, base, pointer) for s in schema.get("oneOf", [])):
        return True
    sub = schema.get("properties", {}).get(head)
    return sub is not None and _pointer_in(sub, base, rest)


def test_every_operation_has_its_five_rules_and_a_closed_refusal_subset() -> None:
    operations = DOCS[COMMON]["$defs"]["operation"]["enum"]
    ops = RULES["operations"]
    assert RULES["contract"] == CONTRACT and list(ops) == operations
    limits = set(DOCS["capabilities.v1.schema.json"]["properties"]["limits"]["properties"])
    codes = set(VOCAB["codes"])
    used_codes: set[str] = set()
    used_limits: set[str] = set()
    for op, row in ops.items():
        assert set(row) == {"kind", "idempotency", "revision_check", "unknown_outcome", "refusals", "rate_limit"}, op
        assert set(row["idempotency"]) == {"key", "one_per", "replay", "note"}, op
        assert set(row["revision_check"]) == {"field", "against"} and row["revision_check"]["against"].strip(), op
        assert set(row["unknown_outcome"]) == {"rule", "note"} and row["unknown_outcome"]["rule"] in RULES["unknown_outcome_rules"], op
        assert set(row["rate_limit"]) == {"arx", "held_back_by_arx", "note"}, op
        refusals = row["refusals"]
        assert refusals and len(set(refusals)) == len(refusals) and set(refusals) <= codes, (op, set(refusals) - codes)
        assert {"connection_unavailable", "timeout", "contract_mismatch"} <= set(refusals), op
        used_codes |= set(refusals)
        assert set(row["rate_limit"]["arx"]) <= limits, op
        used_limits |= set(row["rate_limit"]["arx"])
        assert bool(row["rate_limit"]["arx"]) == row["rate_limit"]["held_back_by_arx"], op
        if row["kind"] == "read":
            assert row["idempotency"] == {"key": None, "one_per": None, "replay": None, "note": row["idempotency"]["note"]}, op
            assert row["revision_check"]["field"] is None, op
            assert row["unknown_outcome"]["rule"] in ("offer_nothing", "unknown_never_empty"), op
            assert not set(refusals) & READ_ONLY_FORBIDDEN, (op, set(refusals) & READ_ONLY_FORBIDDEN)
        else:
            assert row["kind"] == "write", op
            assert row["idempotency"]["key"] == "/operation_id" and row["idempotency"]["one_per"].strip(), op
            assert row["idempotency"]["replay"] in ("recorded_state", "recorded_state_without_code"), op
            assert {"service_operation_conflict", "service_write_outcome_unknown", "rate_limited", "approval_required",
                    "capability_missing"} <= set(refusals), op
            assert set(VOCAB["from_service_write"].values()) <= set(refusals), (op, set(VOCAB["from_service_write"].values()) - set(refusals))
            if row["revision_check"]["field"] is not None:
                assert {"revision_conflict", "outcome_pending"} <= set(refusals), op
            if op not in ENDS_ACCESS:  # every write that gives or changes access has an Arx-side limit
                assert row["rate_limit"]["arx"] and row["rate_limit"]["held_back_by_arx"], op
        if op in ENDS_ACCESS:  # a revoke is never held back by Arx, never blocked by a switch or a review
            assert row["rate_limit"]["arx"] == [] and row["rate_limit"]["held_back_by_arx"] is False, op
            assert not set(refusals) & NEVER_BLOCKS_A_REVOKE, (op, set(refusals) & NEVER_BLOCKS_A_REVOKE)
            assert row["unknown_outcome"]["rule"] == "stay_revoking_and_read", op
        if op in ("code.issue", "code.rotate", "guest.issue"):  # a code is handed over once: a replay never carries it
            assert row["idempotency"]["replay"] == "recorded_state_without_code" and "pin_conflict" in refusals, op
            assert "never shown" in row["unknown_outcome"]["note"] or row["unknown_outcome"]["rule"].endswith("never_shown"), op
    assert used_codes == codes, f"codes no operation can answer: {sorted(codes - used_codes)}"
    assert used_limits == limits, f"limits no operation uses: {sorted(limits - used_limits)}"
    assert set(RULES["unknown_outcome_rules"]) == {r["unknown_outcome"]["rule"] for r in ops.values()}


def test_the_rules_agree_with_the_request_schemas_and_the_operation_map() -> None:
    for op, row in RULES["operations"].items():
        requests = OPMAP["operations"][op]["schemas"]["request"]
        assert bool(requests) == (row["kind"] == "write"), (op, "a write has a request schema; a read has none")
        for name in requests:
            schema = DOCS[name]
            ops_of_schema = schema["properties"]["operation"]
            assert op in ops_of_schema.get("enum", [ops_of_schema.get("const")]), (op, name)
            assert _pointer_in(schema, name, row["idempotency"]["key"]), (op, name, "idempotency key")
            field = row["revision_check"]["field"]
            if field is not None:
                assert _pointer_in(schema, name, field), (op, name, field)
            else:
                assert not _pointer_in(schema, name, "/expected_revision") and not _pointer_in(schema, name, "/person/expected_revision"), op
    assert RULES["operations"]["person.ensure"]["unknown_outcome"]["rule"] == "journal_decides"


def _doc_section(heading: str) -> str:
    text = DOC.read_text(encoding="utf-8")
    return text.split(heading, 1)[1].split("\n### ", 1)[0].split("\n## ", 1)[0]


def test_the_document_states_the_rules_of_every_operation() -> None:
    table = _doc_section("### 6.1 Per operation")
    rows = {m.group(1): m.group(0) for m in re.finditer(r"^\| `([a-z]+\.[a-z]+)` \|.*$", table, re.M)}
    assert list(rows) == list(RULES["operations"]), list(rows)
    for op, row in RULES["operations"].items():
        line = rows[op]
        assert f"| {row['kind']} |" in line, op
        assert f"`{row['unknown_outcome']['rule']}`" in line, op
        for key in row["rate_limit"]["arx"]:
            assert f"`{key}`" in line, (op, key)
        if row["revision_check"]["field"]:
            assert f"`{row['revision_check']['field']}`" in line, op
        if not row["rate_limit"]["held_back_by_arx"] and row["kind"] == "write":
            assert "never held back" in line, op
    listed = _doc_section("### 6.2 Refusals per operation")
    bullets = re.findall(r"^- `([a-z]+\.[a-z]+)` \((\d+)\): (.*?)\.$", re.sub(r"\n  ", " ", listed), re.M)
    assert [b[0] for b in bullets] == list(RULES["operations"]), bullets
    for op, count, body in bullets:
        codes = re.findall(r"`([a-z_]+)`", body)
        assert codes == RULES["operations"][op]["refusals"] and int(count) == len(codes), op
    mapped = _doc_section("### 6.3 Codes of the existing channel")
    for source, code in [*VOCAB["from_engine_kind"].items(), *VOCAB["from_service_write"].items()]:
        assert f"`{source}`" in mapped and f"`{code}`" in mapped, (source, code)


# ---------------------------------------------------------------- the existing channel's codes (section 6.3)

def test_every_code_of_the_existing_channel_maps_to_exactly_one_contract_code() -> None:
    codes = VOCAB["codes"]
    by_kind, by_write = VOCAB["from_engine_kind"], VOCAB["from_service_write"]
    assert list(by_kind) == list(age.ERROR_KINDS), "every engine error kind, nothing more"
    assert set(by_write) == set(wsw.REFUSAL_CODES), "every closed refusal code of the service write, nothing more"
    assert set(by_kind.values()) | set(by_write.values()) <= set(codes)
    for kind in ("not_found", "revision_conflict", "pin_conflict", "not_sent", "unknown"):  # the kind's own code carries that kind
        assert codes[by_kind[kind]]["engine_kind"] == kind, kind
    # more cautious, never less: an unknown stays unknown; an unmapped refusal is read as unknown; a permit missing sent nothing
    assert codes[by_kind["unknown"]]["outcome"] == "unknown"
    assert codes[by_kind["refused"]]["outcome"] == "unknown" and codes[by_kind["refused"]]["retry"] == "fresh_read_new_operation"
    assert codes[by_kind["not_permitted"]]["outcome"] == "not_sent"
    for source, code in by_write.items():
        if source in wsw.UNKNOWN_CODES:  # never a refusal for what may have been committed
            assert codes[code]["outcome"] == "unknown", (source, code)
        if source in codes:  # a WisKey code the contract already has keeps its name
            assert code == source, (source, code)
    assert set(wsw.UNKNOWN_CODES) <= set(by_write)


def test_a_capabilities_answer_offers_a_write_only_under_an_active_grant() -> None:
    for doc in _valid("capabilities.v1.schema.json"):
        grant = doc["service_grant"]
        for op in doc["operations"]:
            if RULES["operations"][op]["kind"] == "read":
                continue
            needed = set(OPMAP["operations"][op]["wiskey_commands"]) & set(wsw.COMMANDS)
            assert needed, op
            assert grant["state"] == "active" and needed <= set(grant["commands"]), (op, grant["state"], needed - set(grant["commands"]))
        assert set(grant["commands"]) <= set(wsw.COMMANDS), "the grant names service-write commands only"
        assert set(grant["fields"]) <= wsw.DATA_FIELDS, "and service-write data fields only"


# ---------------------------------------------------------------- AT-F1..AT-F10 on the existing fake engine (section 14 B)

NOW = "2026-12-19T08:00:00Z"
CARD, GUEST = "card-4b12", "guest-71d0"
LOBBY, GARAGE = "station-lobby-1", "station-garage-1"
FROM, UNTIL = "2026-12-21T06:00:00Z", "2027-03-21T06:00:00Z"
_OP_SEQ = iter(range(1, 1 << 20))


def _op_id() -> str:
    return f"op-atf-{next(_OP_SEQ):012d}"


def _valid_example(name: str) -> dict[str, Any]:
    return _json(ROOT / "examples" / name)


def _check(doc: dict[str, Any], schema: str) -> dict[str, Any]:
    assert errors(doc, DOCS[schema], schema) == [], (schema, errors(doc, DOCS[schema], schema))
    return doc


def _request(op: str, person: age.EnginePerson, scope: dict[str, Any] | None, code_action: str = "keep") -> dict[str, Any]:
    """A contract request for an existing person, built on the valid example and checked against its schema."""
    doc = _valid_example("grant-apply-request.v1.valid.json")
    doc.update(operation=op, operation_id=_op_id(), card_ref=CARD, scope=scope, code_action=code_action, requested_at=NOW,
               person={"mode": "existing", "wiskey_person_id": person.id, "expected_revision": person.revision})
    return _check(doc, "grant-apply-request.v1.schema.json")


def _scope(*doors: tuple[str, list[int]], start: str = FROM, end: str = UNTIL) -> dict[str, Any]:
    return {"doors": [{"station_id": s, "relays": r} for s, r in doors], "valid_from": start, "valid_until": end, "hours": None}


def _send_apply(engine: FakeAccessEngine, req: dict[str, Any], *, pin: Any = age.KEEP) -> age.EnginePerson:
    """The port call a scope / code request becomes (operation-map.v1.json): one revision-checked `apply`."""
    scope = req["scope"]
    doors = {d["station_id"]: list(d["relays"]) for d in scope["doors"]}
    return engine.apply(req["person"]["wiskey_person_id"], req["person"]["expected_revision"], doors=doors,
                        valid_from=scope["valid_from"], valid_until=scope["valid_until"], timing=None, active=True, pin=pin,
                        overrides={sid: "allow" for sid in doors})


def _state(person: age.EnginePerson, pending: bool | None, *, revoking: bool = False, card: str = CARD) -> dict[str, Any]:
    """One fresh read projected to grant-state.v1 (sections 5.4, 5.5), with the REAL predicates of access_grant_engine."""
    known = person.doors_known and person.overrides_known and person.pin_known
    scope = None
    if known and person.doors:
        scope = _scope(*sorted((s, sorted(r)) for s, r in person.doors.items()), start=person.valid_from, end=person.valid_until)
    if not known:
        revocation = "unknown"
    elif not revoking:
        revocation = "none"
    elif age.revocation_proven(person, pending):
        revocation = "verified_clean"
    elif age.central_revoked(person) and pending is None:
        revocation = "revoked_unverified"
    else:
        revocation = "pending"
    sync = {False: "synced", True: "pending", None: "unknown"}[pending] if revoking else \
        {True: "synced", False: "pending", None: "unknown"}[person.stations_synced]
    doc = {"contract": CONTRACT, "card_ref": card, "wiskey_person_id": person.id, "origin": "created_from_arx",
           "person_revision": person.revision, "active": person.active, "scope_known": known, "scope": scope,
           "pin_configured": person.pin_configured if known else None, "central_sync": sync, "physical_proof": "unknown",
           "revocation": revocation, "read_at": NOW}
    _check(doc, "grant-state.v1.schema.json")
    _state_rules(doc)
    return doc


def _read(engine: FakeAccessEngine, person_id: str, *, revoking: bool = False, card: str = CARD) -> tuple[age.EnginePerson, dict[str, Any]]:
    person = engine.get_person(person_id)
    return person, _state(person, engine.revocation_pending(person.id, person.revision), revoking=revoking, card=card)


def _refusal(exc: age.EngineError, op: str) -> dict[str, Any]:
    """An engine error as the contract's refusal (section 6.3), checked against refusal.v1 and the operation's closed subset."""
    code = VOCAB["from_engine_kind"][exc.kind]
    if exc.kind == "refused" and exc.code in VOCAB["from_service_write"]:
        code = VOCAB["from_service_write"][exc.code]
    rule = VOCAB["codes"][code]
    doc = {"contract": CONTRACT, "operation": op, "operation_id": _op_id(), "outcome": rule["outcome"], "refusal": code,
           "retry": rule["retry"], "at": NOW}
    _check(doc, "refusal.v1.schema.json")
    assert code in RULES["operations"][op]["refusals"], (op, code)
    return doc


def _no_code(pins: list[str], *docs: dict[str, Any]) -> None:
    """No projected or stored shape carries a code the fake generated, nor a code-named key."""
    assert pins
    for doc in docs:
        text = json.dumps(doc)
        assert not any(p in text for p in pins), doc
        assert not [k for k in _keys(doc) if CODE_FIELD.search(k)], doc


def _resident(engine: FakeAccessEngine) -> age.EnginePerson:
    """person.ensure (create): the existing external-grant create shape - inert, no doors, employee number left to WisKey."""
    req = _check(_valid_example("grant-apply-request.v1.valid-person-ensure.json") | {"operation_id": _op_id(), "card_ref": CARD},
                 "grant-apply-request.v1.schema.json")
    person = engine.create_person(display_name=req["person"]["display_name"], category="resident", responsible_person="Arx",
                                  access_purpose=f"Arx tenants {req['card_ref']}")
    return person


def test_at_f1_lifecycle_grant_code_rotate_revoke_with_proof() -> None:
    engine, pins = FakeAccessEngine(), []
    person = _resident(engine)
    person, state = _read(engine, person.id)
    assert (state["active"], state["scope"], state["pin_configured"], state["revocation"]) == (False, None, False, "none")
    assert re.fullmatch(r"[0-9]{9}", person.employee_no), "WisKey generates the employee number; Arx stores it as returned"
    link = _check(_valid_example("stored-door-link.v1.valid.json") | {"wiskey_person_id": person.id, "employee_no": person.employee_no,
                                                                       "last_pushed_revision": person.revision},
                  "stored-door-link.v1.schema.json")
    person = _send_apply(engine, _request("grant.apply", person, _scope((LOBBY, [1]), (GARAGE, [1, 2]))))
    person, state = _read(engine, person.id)
    assert state["active"] and state["scope"]["doors"] == [{"station_id": GARAGE, "relays": [1, 2]}, {"station_id": LOBBY, "relays": [1]}]
    assert state["central_sync"] == "synced" and state["physical_proof"] == "unknown"
    for op in ("code.issue", "code.rotate"):
        pins.append(engine.pin_generate(person.id))
        req = _request(op, person, state["scope"], code_action=op.split(".")[1])
        person = _send_apply(engine, req, pin=pins[-1])
        person, state = _read(engine, person.id)
        assert state["pin_configured"] is True and engine.pin_of(person.id) == pins[-1]
    grant = _check(_valid_example("stored-door-grant.v1.valid.json") | {"scope": state["scope"], "updated_at": NOW},
                   "stored-door-grant.v1.schema.json")
    revoke = _check(_valid_example("grant-revoke-request.v1.valid.json") | {"operation_id": _op_id(), "wiskey_person_id": person.id,
                                                                            "expected_revision": person.revision},
                    "grant-revoke-request.v1.schema.json")
    engine.strip(revoke["wiskey_person_id"], revoke["expected_revision"])
    person, state = _read(engine, person.id, revoking=True)
    assert state["revocation"] == "verified_clean" and engine.pin_of(person.id) is None
    _no_code(pins, state, link, grant, revoke)


def test_at_f2_a_moved_revision_is_a_conflict_and_saves_nothing() -> None:
    engine = FakeAccessEngine()
    person = engine.get_person(_resident(engine).id)
    stale = _request("grant.apply", person, _scope((LOBBY, [1])))
    engine.edit_elsewhere(person.id)  # someone edited the person in WisKey's own screen
    writes = len(engine.updates)
    with pytest.raises(age.EngineError) as caught:
        _send_apply(engine, stale)
    refusal = _refusal(caught.value, "grant.apply")
    assert (refusal["refusal"], refusal["outcome"], refusal["retry"]) == ("revision_conflict", "refused", "fresh_read_new_operation")
    assert len(engine.updates) == writes
    person, _ = _read(engine, person.id)
    fresh = _request("grant.apply", person, _scope((LOBBY, [1])))
    assert fresh["operation_id"] != stale["operation_id"]
    assert _send_apply(engine, fresh).revision == person.revision + 1


def test_at_f3_an_unknown_that_landed_is_settled_by_a_read_and_never_saved_twice() -> None:
    engine = FakeAccessEngine()
    person = engine.get_person(_resident(engine).id)
    req = _request("grant.apply", person, _scope((LOBBY, [1])))
    engine.unknown_after_apply = True
    with pytest.raises(age.EngineError) as caught:
        _send_apply(engine, req)
    refusal = _refusal(caught.value, "grant.apply")
    assert (refusal["refusal"], refusal["outcome"], refusal["retry"]) == ("service_write_outcome_unknown", "unknown", "fresh_read_new_operation")
    after, state = _read(engine, person.id)
    assert after.revision == person.revision + 1 and state["active"], "the read shows the write landed: settled, nothing to send"
    writes = len(engine.updates)
    with pytest.raises(age.EngineError) as blind:  # a blind re-send would be stopped by the revision check
        _send_apply(engine, req)
    assert _refusal(blind.value, "grant.apply")["refusal"] == "revision_conflict" and len(engine.updates) == writes


def test_at_f4_an_unknown_that_did_not_land_is_decided_again_under_a_new_operation() -> None:
    engine = FakeAccessEngine()
    person = engine.get_person(_resident(engine).id)
    req = _request("grant.apply", person, _scope((LOBBY, [1])))
    engine.unknown_before_apply = True
    with pytest.raises(age.EngineError) as caught:
        _send_apply(engine, req)
    assert _refusal(caught.value, "grant.apply")["outcome"] == "unknown"
    after, state = _read(engine, person.id)
    assert after.revision == person.revision and not state["active"], "the read shows nothing landed"
    again = _request("grant.apply", after, _scope((LOBBY, [1])))
    assert again["operation_id"] != req["operation_id"]
    assert _send_apply(engine, again).active


def _granted(engine: FakeAccessEngine) -> age.EnginePerson:
    person = engine.get_person(_resident(engine).id)
    person = _send_apply(engine, _request("grant.apply", person, _scope((LOBBY, [1]))))
    pin = engine.pin_generate(person.id)
    return _send_apply(engine, _request("code.issue", person, _scope((LOBBY, [1])), code_action="issue"), pin=pin)


def test_at_f5_a_revoke_is_proven_only_when_the_central_state_is_clean() -> None:
    engine = FakeAccessEngine()
    person = _granted(engine)
    engine.sync_lag = True
    engine.strip(person.id, person.revision)
    person, state = _read(engine, person.id, revoking=True)
    assert (state["revocation"], state["central_sync"]) == ("pending", "pending"), "revoked centrally, stations not yet: not proven"
    engine.settle_revocations()
    _, state = _read(engine, person.id, revoking=True)
    assert state["revocation"] == "verified_clean"
    engine2 = FakeAccessEngine()
    other = _granted(engine2)
    engine2.status_unknown = True
    engine2.strip(other.id, other.revision)
    _, state = _read(engine2, other.id, revoking=True)
    assert (state["revocation"], state["central_sync"]) == ("revoked_unverified", "unknown"), "an unreadable central state never proves"


def test_at_f6_a_restricted_read_is_unknown_never_known_empty() -> None:
    engine = FakeAccessEngine()
    person = _granted(engine)
    engine.strip(person.id, person.revision)
    engine.restricted_projection = True
    _, state = _read(engine, person.id, revoking=True)
    assert (state["scope_known"], state["scope"], state["pin_configured"], state["revocation"]) == (False, None, None, "unknown")


def test_at_f7_a_person_missing_in_wiskey_is_not_found_and_never_a_proof() -> None:
    engine = FakeAccessEngine()
    person = _granted(engine)
    engine.people.pop(person.id)  # deleted in WisKey's own screen
    with pytest.raises(age.EngineError) as caught:
        engine.get_person(person.id)
    refusal = _refusal(caught.value, "grant.read")
    assert (refusal["refusal"], refusal["outcome"]) == ("user_not_found", "refused")
    assert "wiskey_person_missing" in DOCS[COMMON]["$defs"]["revoke_reason"]["enum"]
    assert engine.revocation_pending(person.id, person.revision) is not False, "absence is never a clean central state"


def test_at_f8_an_unreachable_wiskey_is_not_sent_and_changes_nothing() -> None:
    engine = FakeAccessEngine()
    person = _granted(engine)
    writes = len(engine.updates)
    engine.offline = True
    for op, call in (("grant.revoke", lambda: engine.strip(person.id, person.revision)), ("grant.read", lambda: engine.get_person(person.id))):
        with pytest.raises(age.EngineError) as caught:
            call()
        refusal = _refusal(caught.value, op)
        assert (refusal["refusal"], refusal["outcome"], refusal["retry"]) == ("connection_unavailable", "not_sent", "later_new_operation")
    engine.offline = False
    assert len(engine.updates) == writes and engine.get_person(person.id).revision == person.revision


def test_at_f9_a_code_conflict_saves_nothing_and_a_new_code_lands_under_a_new_operation() -> None:
    engine = FakeAccessEngine()
    person = engine.get_person(_resident(engine).id)
    person = _send_apply(engine, _request("grant.apply", person, _scope((LOBBY, [1]))))
    engine.pin_conflicts = 1
    first = _request("code.issue", person, _scope((LOBBY, [1])), code_action="issue")
    with pytest.raises(age.EngineError) as caught:
        _send_apply(engine, first, pin=engine.pin_generate(person.id))
    refusal = _refusal(caught.value, "code.issue")
    assert (refusal["refusal"], refusal["retry"]) == ("pin_conflict", "fresh_read_new_operation")
    person, state = _read(engine, person.id)
    assert state["pin_configured"] is False
    again = _request("code.issue", person, _scope((LOBBY, [1])), code_action="issue")
    assert again["operation_id"] != first["operation_id"]
    pin = engine.pin_generate(person.id)
    assert _send_apply(engine, again, pin=pin).pin_configured and engine.pin_of(person.id) == pin


def test_at_f10_a_guest_code_is_transient_and_its_cancel_is_proven_like_a_revoke() -> None:
    engine = FakeAccessEngine()
    host = _granted(engine)
    req = _check(_valid_example("guest-code-request.v1.valid.json") | {"operation_id": _op_id(), "duration_minutes": 60},
                 "guest-code-request.v1.schema.json")
    start = _instant(req["starts_at"])
    end = start.replace(hour=start.hour + 1).strftime("%Y-%m-%dT%H:%M:%SZ")
    guest = engine.create_person(display_name="Guest", category="visitor", responsible_person=host.id,
                                 access_purpose=f"Arx tenants guest {GUEST}")
    pin = engine.pin_generate(guest.id)
    guest = engine.apply(guest.id, guest.revision, doors={LOBBY: [1]}, valid_from=req["starts_at"], valid_until=end, timing=None,
                         active=True, pin=pin, overrides={LOBBY: "allow"})
    assert guest.doors == {LOBBY: [1]}, "the visitor entrance only"
    issued = _check(_valid_example("guest-code-issued.v1.valid.json") | {"operation_id": req["operation_id"], "doors": [
        {"station_id": LOBBY, "relays": [1]}], "valid_from": req["starts_at"], "valid_until": end, "code": pin},
        "guest-code-issued.v1.schema.json")
    _window_rule(issued)
    assert issued["code"] == pin and DOCS["guest-code-issued.v1.schema.json"]["x-transient-secret"] == ["/code"]
    stored = _check(_valid_example("stored-guest-code.v1.valid.json") | {"valid_from": req["starts_at"], "valid_until": end},
                    "stored-guest-code.v1.schema.json")
    _window_rule(stored)
    cancel = _check(_valid_example("guest-code-cancel.v1.valid.json") | {"operation_id": _op_id()}, "guest-code-cancel.v1.schema.json")
    guest = engine.get_person(guest.id)  # the visitor person's revision from the fresh read in the same operation
    engine.strip(guest.id, guest.revision)
    _, state = _read(engine, guest.id, revoking=True, card=GUEST)
    assert state["revocation"] == "verified_clean"
    _no_code([pin], stored, state, cancel, req)


def test_the_document_names_each_acceptance_test_that_runs_here() -> None:
    table = _doc_section("**B. Run in this row on the existing fake engine**")
    ids = re.findall(r"^\| AT-F(\d+) \|", table, re.M)
    assert ids == [str(n) for n in range(1, len(ids) + 1)] and len(ids) == 10, ids
    names = {n for n in globals() if n.startswith("test_at_f")}
    for n in ids:
        assert [t for t in names if t.startswith(f"test_at_f{n}_")], f"AT-F{n} has no test"
    assert len(names) == len(ids)
