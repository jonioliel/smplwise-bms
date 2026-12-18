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
* the contract document names every operation, schema and refusal code, and its questions to WisKey are numbered from 1.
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

from smplwise.services import access_grant_engine as age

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
        if doc["revocation"] == "verified_clean":  # the revoke proof: access_grant_engine.revocation_proven on ONE fresh read
            assert (doc["active"], doc["scope"], doc["scope_known"], doc["pin_configured"], doc["central_sync"]) == \
                (False, None, True, False, "synced")
        if not doc["scope_known"]:  # a restricted read is unknown, never known-empty
            assert doc["scope"] is None and doc["pin_configured"] is None and doc["revocation"] == "unknown"
    for name in ("guest-code-issued.v1.schema.json", "stored-guest-code.v1.schema.json"):
        for doc in _valid(name):
            minutes = (_instant(doc["valid_until"]) - _instant(doc["valid_from"])).total_seconds() / 60
            assert 15 <= minutes <= 120, name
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
