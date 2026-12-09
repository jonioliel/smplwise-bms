#!/usr/bin/env python3
"""Install a signed vendor integration package into a throwaway Home Assistant, remove it again, and prove the removal is
clean (WISKEY-HA-ACCEPT-2600, docs/changes/WISKEY-HA-ACCEPT-2600.md section "Install-from-zip and clean-removal check").

Generic and stdlib-only, plus the Arx package verifier (smplwise_vms/backend/smplwise/services/wiskey_package_verify.py,
which needs `cryptography`), loaded from a file path. Nothing vendor-specific lives here: the integration domain, the
contract and the verifier come from that shared module; the config-flow input comes from an operator-supplied FLOW.json.

    install_removal_check.py PACKAGE.zip --work-root DIR --python PY3.14 --wheelhouse WH --lock LOCK [--lock LOCK2]
        [--isolation landlock|system-user|none] [--system-user U] [--flow FLOW.json] [--ha-version 2026.11.1]
        [--key-id wiskey-2026-12] [--pinned-keys FILE] [--verifier FILE] [--verify-only] ...

What one run does (each step is recorded in RESULT.json; nothing of the package runs before step 1 accepted it):
  1. verify a private copy of the zip with the Arx verifier, exactly like the Arx package screen at a lab site
     (`--site lab`: pinned key KEY_ID only, the delivered file name, the contract's every rule) plus the policy rules of the
     Arx-WisKey contract (a non-empty rollback_safe_to; ha_min <= the HA under test). A refused package is never installed;
  2. (Linux) refuse to start while a gate, Playwright or another wkha-* run is active;
  3. build the throwaway Home Assistant virtualenv OFFLINE from the wheelhouse and the lock (sandboxed, no package code);
  4. HA phase "boot" (first start of the empty synthetic config) and "baseline" (second start; snapshot);
  5. install the files the way Arx installs them: extract into a hidden staging folder in custom_components, checked file
     by file against the verified manifest, then a rename into custom_components/<domain>;
  6. HA phase "install": the config flow adds the integration, it loads, snapshot "installed"; the config entry is removed,
     background tasks are drained, snapshot "removed"; HA stops;
  7. uninstall the files (rename aside + delete, the same atomic pattern; staging leftovers swept);
  8. HA phase "after_restart" on the same config: snapshot;
  9. diff every snapshot against the empty baseline, one row per checklist surface (entities, devices, config entries,
     services, storage, code, background tasks), and write RESULT.json + SUMMARY.md (Hebrew/English) + VERIFY.txt.

Every HA phase runs isolated with the same model as run_vendor_acceptance.py (systemd-run + Landlock/seccomp, or the
dedicated system user), network limited to TCP ports >= 1024 / localhost. Exit codes: 0 PASS (TEST_PASS in test mode,
VERIFIED_NOT_RUN with --verify-only), 1 FAIL / REVIEW / ERROR, 2 REFUSED (the package failed verification; nothing was
installed), 3 NOT_RUN (runner busy / environment missing), 64 usage.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import platform
import re
import secrets
import shutil
import socket
import sys
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import run_vendor_acceptance as rva  # noqa: E402  (shared isolation, phase runner and helpers)

TOOL = "install_removal_check"
TOOL_VERSION = "1.0.0"
EXIT_PASS, EXIT_FAIL, EXIT_REFUSED, EXIT_ENV, EXIT_USAGE = 0, 1, 2, 3, 64

# The hidden folder names Arx's installer uses in custom_components (smplwise/services/wiskey_package.py); the self-test
# checks they still match that file.
STAGING_PREFIX = ".wiskey-arx-staging-"
OLD_PREFIX = ".wiskey-arx-old-"

ROW_ORDER = ("entities", "devices", "config_entries", "services", "storage", "code", "background_tasks")
ROW_TITLES = {
    "entities": ("ישויות", "Entities"),
    "devices": ("מכשירים", "Devices"),
    "config_entries": ("רשומות תצורה", "Config entries"),
    "services": ("שירותים", "Services"),
    "storage": ("אחסון", "Storage"),
    "code": ("קוד", "Code"),
    "background_tasks": ("משימות רקע", "Background tasks"),
}
STAGE_TITLES = {
    "before_install": ("לפני ההתקנה", "Before install"),
    "upload_install": ("העלאה והתקנה", "Upload and install"),
    "after_install_boot": ("אחרי אתחול ההתקנה", "After install boot"),
    "after_removal": ("אחרי ההסרה", "After removal"),
}
LOG_RE = re.compile(r"(^|/)home-assistant\.log(\.\d+|\.old|\.fault)?$")
IGNORED_FILES = re.compile(r"(^|/)(\.HA_VERSION|\.ha_run\.lock)$")
MAX_SCAN_BYTES = 32 << 20
MAX_JSON_BYTES = 64 << 20


class Refused(Exception):
    pass


class EnvironmentProblem(Exception):
    pass


# --- verifier -------------------------------------------------------------------------------------------------------------
def default_verifier():
    for p in (HERE / "wiskey_package_verify.py",
              HERE.parents[1] / "smplwise_vms" / "backend" / "smplwise" / "services" / "wiskey_package_verify.py"):
        if p.is_file():
            return p
    return None


def load_verifier(path):
    spec = importlib.util.spec_from_file_location("wiskey_package_verify", str(path))
    mod = importlib.util.module_from_spec(spec)
    sys.modules["wiskey_package_verify"] = mod
    spec.loader.exec_module(mod)
    return mod


def ha_key(v):
    m = re.match(r"^(\d{4})\.(\d{1,2})\.(\d{1,3})", str(v or ""))
    return tuple(int(x) for x in m.groups()) if m else None


def verify_package(pv, zpath, keys, *, ha_version):
    """The Arx package screen's check at a lab site, plus the contract policy. Returns (ok, result-dict, VERIFY.txt text)."""
    r = pv.verify(zpath, keys=keys, file_name=zpath.name, site_is_lab=True)
    findings = [f.as_dict() for f in r.findings]
    m = r.manifest or {}
    if r.manifest is not None and r.signature_ok:
        if m.get("rollback_safe_to", None) == "":
            findings.append({"level": "error", "code": "rollback_safe_to_empty",
                             "detail": "policy: a package with an empty rollback_safe_to is not installed"})
        need, have = ha_key(m.get("ha_min")), ha_key(ha_version)
        if need and have and have < need:
            findings.append({"level": "error", "code": "ha_too_old", "detail": f"needs Home Assistant {m.get('ha_min')}"})
        for k in ("arx_min", "bridge_min"):
            findings.append({"level": "info", "code": f"{k}_not_checked_here",
                             "detail": f"{k} {m.get(k)}: checked by the Arx package screen, not by this check"})
    ok = r.ok and not any(f["level"] == "error" for f in findings)
    lines = [f"INFO  contract: {pv.CONTRACT}",
             f"INFO  file: {zpath.name} ({r.zip_bytes} bytes) sha256 {r.zip_sha256 or '-'}",
             "INFO  site: lab (--site lab)"]
    if r.manifest:
        lines.append(f"INFO  version: {m.get('version')} channel: {m.get('channel')} key_id: {m.get('key_id')} "
                     f"files: {r.file_count} ({r.total_bytes} bytes uncompressed)")
    for f in findings:
        lines.append(f"{f['level'].upper():5} {f['code']}" + (f": {f['detail']}" if f["detail"] else ""))
    lines.append("OK" if ok else "REFUSED")
    out = {"ok": ok, "zip_sha256": r.zip_sha256, "zip_bytes": r.zip_bytes, "signature_ok": r.signature_ok,
           "file_count": r.file_count, "total_bytes": r.total_bytes, "findings": findings,
           "manifest": ({k: m.get(k) for k in m if k != "files"} if r.manifest else None)}
    return ok, out, "\n".join(lines) + "\n", r.manifest


def load_keys(pv, keys_file, key_id):
    pinned = pv.load_pinned_keys(Path(keys_file))
    if key_id not in pinned:
        raise EnvironmentProblem(f"key {key_id} is not pinned in {keys_file}")
    pub = pinned[key_id]
    return {key_id: pub}, hashlib.sha256(pv.public_key_b64(pub).encode("ascii")).hexdigest()


# --- install / uninstall the way Arx does it ------------------------------------------------------------------------------
def _sweep(cc):
    if not cc.is_dir():
        return []
    gone = []
    for p in cc.iterdir():
        if p.name.startswith((STAGING_PREFIX, OLD_PREFIX)) and p.is_dir() and not p.is_symlink():
            shutil.rmtree(p, ignore_errors=True)
            gone.append(p.name)
    return gone


def tree_rows(target):
    out = {}
    for root, dirs, files in os.walk(target, followlinks=False):
        dirs[:] = sorted(d for d in dirs if d != "__pycache__")
        for f in files:
            if f.endswith((".pyc", ".pyo")):
                continue
            full = Path(root) / f
            out[full.relative_to(target).as_posix()] = (rva.sha256_file(full), full.stat().st_size)
    return out


def install_files(pv, zpath, manifest, cfg):
    """Arx's install path (services/wiskey_package.py `_install`, without the Arx store/state): sweep, extract into a hidden
    staging folder next to the target (checked against the verified manifest while writing), rename into place."""
    domain = pv.DOMAIN
    cc = cfg / "custom_components"
    cc.mkdir(exist_ok=True)
    swept = _sweep(cc)
    target = cc / domain
    if target.exists() or target.is_symlink():
        raise RuntimeError("custom_components already holds the integration (the synthetic HA must be empty)")
    staging = cc / (STAGING_PREFIX + secrets.token_hex(6))
    try:
        n = pv.extract_component(zpath, staging, manifest)
    except (ValueError, OSError) as e:
        shutil.rmtree(staging, ignore_errors=True)
        raise RuntimeError(f"extract_failed: {e}") from None
    staging.rename(target)
    pre = len(pv.COMPONENT_PREFIX)
    want = {row["path"][pre:]: (row["sha256"], row["size"]) for row in manifest["files"]}
    have = tree_rows(target)
    return {"files": n, "target": f"custom_components/{domain}", "staging_used": staging.name, "swept": swept,
            "integrity": "match" if have == want else "modified"}


def uninstall_files(cfg, domain):
    """No Arx uninstall path exists yet: the same atomic pattern as the install swap (rename aside, then delete)."""
    cc = cfg / "custom_components"
    swept = _sweep(cc)
    target = cc / domain
    if target.is_symlink() or (target.exists() and not target.is_dir()):
        raise RuntimeError("the installed integration is not a folder")
    if not target.exists():
        return {"removed": False, "swept": swept}
    old = cc / (OLD_PREFIX + secrets.token_hex(6))
    target.rename(old)

    def onerror(func, path, _exc):
        try:
            os.chmod(path, 0o700)
            func(path)
        except OSError:
            pass

    shutil.rmtree(old, onerror=onerror)
    return {"removed": True, "swept": swept, "aside_name_removed": not old.exists()}


# --- file snapshots -------------------------------------------------------------------------------------------------------
def file_snapshot(root, *, hashed=True, skip_dirs=()):
    """relative POSIX path -> {"t": "d"|"f"|"l", "size", "sha256" | "mtime_ns"}. Never follows links."""
    root = Path(root)
    out = {}
    if not root.is_dir():
        return out
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        rel_dir = Path(dirpath).relative_to(root).as_posix()
        keep = []
        for d in sorted(dirnames):
            rel = d if rel_dir == "." else f"{rel_dir}/{d}"
            if rel in skip_dirs:
                continue
            full = Path(dirpath) / d
            if full.is_symlink():
                out[rel] = {"t": "l", "size": 0, "target": os.readlink(full)[:300]}
                continue
            out[rel] = {"t": "d", "size": 0}
            keep.append(d)
        dirnames[:] = keep
        for f in sorted(filenames):
            rel = f if rel_dir == "." else f"{rel_dir}/{f}"
            full = Path(dirpath) / f
            st = full.lstat()
            if os.path.islink(full):
                out[rel] = {"t": "l", "size": 0, "target": os.readlink(full)[:300]}
            elif hashed:
                out[rel] = {"t": "f", "size": st.st_size, "sha256": rva.sha256_file(full)}
            else:
                out[rel] = {"t": "f", "size": st.st_size, "mtime_ns": st.st_mtime_ns, "mode": st.st_mode}
    return out


def changed_paths(before, after):
    new = sorted(set(after) - set(before))
    gone = sorted(set(before) - set(after))
    changed = sorted(p for p in set(before) & set(after) if before[p] != after[p] and after[p]["t"] == "f")
    return new, changed, gone


def scan_refs(path, tokens):
    """Which reference tokens occur in a file. HA's own deleted-entity / deleted-device records are left out of the two
    registry files (they are reported separately as HA core records)."""
    try:
        if path.stat().st_size > MAX_SCAN_BYTES:
            return ["<not scanned: larger than 32 MiB>"]
        data = path.read_bytes()
    except OSError as e:
        return [f"<not readable: {e.strerror}>"]
    if path.name in ("core.entity_registry", "core.device_registry"):
        try:
            doc = json.loads(data.decode("utf-8"))
            if isinstance(doc.get("data"), dict):
                doc["data"].pop("deleted_entities", None)
                doc["data"].pop("deleted_devices", None)
            data = json.dumps(doc).encode("utf-8")
        except (ValueError, UnicodeDecodeError, AttributeError):
            pass
    return sorted({name for name, tok in tokens.items() if tok.encode("utf-8") in data})


# --- analysis (pure; unit-tested) -----------------------------------------------------------------------------------------
def owned_ids(installed, domain):
    """What the integration created during the install phase: its entries, entities, devices, unique ids."""
    if not installed:
        return {"entries": set(), "entities": set(), "devices": set(), "unique_ids": set()}
    entries = {e["entry_id"] for e in installed.get("config_entries", []) if e.get("domain") == domain}
    ents = {e["entity_id"] for e in installed.get("entities", [])
            if e.get("platform") == domain or e.get("config_entry_id") in entries}
    ents |= set(installed.get("live_entities", []))
    devs = {d["id"] for d in installed.get("devices", [])
            if any(i and i[0] == domain for i in d.get("identifiers", [])) or set(d.get("config_entries", [])) & entries}
    uids = {e["unique_id"] for e in installed.get("entities", [])
            if (e.get("platform") == domain or e.get("config_entry_id") in entries) and len(str(e.get("unique_id"))) >= 8}
    return {"entries": entries, "entities": ents, "devices": devs, "unique_ids": uids}


def ref_tokens(domain, ids):
    tokens = {f"domain {domain}": domain}
    for kind, label in (("entries", "entry"), ("entities", "entity"), ("devices", "device"), ("unique_ids", "unique_id")):
        for v in sorted(ids[kind]):
            if v:
                tokens[f"{label} {v}"] = v
    return tokens


def surface_items(snap, domain, ids):
    """Leftovers of the integration in one runtime snapshot, per surface. (`items`, `notes`) per surface."""
    out = {k: {"items": [], "notes": []} for k in ("entities", "devices", "config_entries", "services", "background_tasks")}
    if snap is None:
        return None
    entries = ids["entries"] | {e["entry_id"] for e in snap.get("config_entries", []) if e.get("domain") == domain}
    for e in snap.get("config_entries", []):
        if e.get("domain") == domain or e.get("entry_id") in entries:
            out["config_entries"]["items"].append(f"config entry {e.get('entry_id')} ({e.get('domain')}, "
                                                  f"state {e.get('state')})")
    for e in snap.get("entities", []):
        if e.get("platform") == domain or e.get("config_entry_id") in entries or e.get("entity_id") in ids["entities"]:
            out["entities"]["items"].append(f"entity registry: {e.get('entity_id')} (platform {e.get('platform')})")
    for eid in snap.get("live_entities", []):
        out["entities"]["items"].append(f"live entity of the {domain} platform: {eid}")
    for eid in snap.get("states", []):
        if eid in ids["entities"]:
            out["entities"]["items"].append(f"state: {eid}")
    for e in snap.get("deleted_entities", []):
        if e.get("platform") == domain or e.get("config_entry_id") in entries or e.get("entity_id") in ids["entities"]:
            out["entities"]["notes"].append(f"HA core deleted-entity record: {e.get('entity_id')}")
    for d in snap.get("devices", []):
        if (any(i and i[0] == domain for i in d.get("identifiers", [])) or set(d.get("config_entries", [])) & entries
                or d.get("id") in ids["devices"]):
            out["devices"]["items"].append(f"device {d.get('id')} ({d.get('name')})")
    for d in snap.get("deleted_devices", []):
        if (any(i and i[0] == domain for i in d.get("identifiers", [])) or set(d.get("config_entries", [])) & entries
                or d.get("id") in ids["devices"]):
            out["devices"]["notes"].append(f"HA core deleted-device record: {d.get('id')}")
    for s in snap.get("services", {}).get(domain, []):
        out["services"]["items"].append(f"service {domain}.{s}")
    rt = snap.get("runtime", {})
    for it in rt.get("owned", []):
        out["background_tasks"]["items"].append(f"{it.get('kind')}: {it.get('name')}")
    checked = rt.get("checked", {})
    out["background_tasks"]["notes"].append("checked: " + ", ".join(f"{k}={v}" for k, v in sorted(checked.items())))
    mods = rt.get("modules", [])
    if mods:
        if snap.get("phase") == "after_restart":
            out["background_tasks"]["items"].append("imported modules of the integration: " + ", ".join(mods[:20]))
        else:
            out["background_tasks"]["notes"].append(f"{len(mods)} imported module(s) of the integration stay in the "
                                                    "process until the restart (Python cannot unload modules)")
    return out


def _item_key(item):
    return item.split(" (", 1)[0]


def created_in(item, baseline_items, installed_items):
    """The stage an item first appeared in (compared without the trailing state in parentheses)."""
    if _item_key(item) in {_item_key(x) for x in baseline_items}:
        return "before_install"
    if _item_key(item) in {_item_key(x) for x in installed_items}:
        return "install"
    return "removal"


def classify_files(before, after, root, tokens, domain, core_components):
    """Leftovers of the HA config directory between two file snapshots: (storage items, code items, unattributed, core)."""
    new, changed, _gone = changed_paths(before, after)
    storage, code, unattributed, core = [], [], [], []
    for p in new + changed:
        if LOG_RE.search(p) or IGNORED_FILES.search(p):
            continue
        is_new = p in new
        if p == "custom_components" or p.startswith("custom_components/"):
            if is_new:
                code.append(f"custom_components leftover: {p}")
            continue
        refs = [] if after[p]["t"] != "f" else scan_refs(root / p, tokens)
        if domain in p or refs:
            storage.append(f"{'new' if is_new else 'changed'} {p}" + (f" (references: {', '.join(refs[:6])})" if refs else ""))
            continue
        if not is_new:
            continue                                  # a core file that changed and does not mention the integration
        owner = p.split("/", 1)[1].split(".", 1)[0] if p.startswith(".storage/") else None
        if owner and owner in core_components:
            core.append(f"new {p} (store of the core integration {owner}, no reference)")
        else:
            unattributed.append(f"new {p} (no reference to the integration; not attributable)")
    return storage, code, unattributed, core


def row_result(removed_items, after_items):
    if after_items is None:
        return "NOT_RUN"
    if after_items:
        return "FAIL"
    if removed_items:
        return "PASS_AFTER_RESTART"
    return "PASS"


def build_rows(domain, phases, files, ha_core_components):
    """phases: driver outputs by phase; files: file snapshots {"S0","S2","S3","V0","V2","V3","B0","B2","B3"} + roots."""
    base = (phases.get("baseline") or {}).get("snapshots", {}).get("baseline")
    inst = (phases.get("install") or {}).get("snapshots", {}).get("installed")
    rem = (phases.get("install") or {}).get("snapshots", {}).get("removed")
    aft = (phases.get("after_restart") or {}).get("snapshots", {}).get("after_restart")
    ids = owned_ids(inst, domain)
    tokens = ref_tokens(domain, ids)
    s_base, s_inst = surface_items(base, domain, ids), surface_items(inst, domain, ids)
    s_rem, s_aft = surface_items(rem, domain, ids), surface_items(aft, domain, ids)
    rows = {}
    for key in ("entities", "devices", "config_entries", "services", "background_tasks"):
        b_items = set((s_base or {}).get(key, {}).get("items", []))
        i_items = set((s_inst or {}).get(key, {}).get("items", []))
        r = (s_rem or {}).get(key) if s_rem else None
        a = (s_aft or {}).get(key) if s_aft else None
        rem_items = [{"item": x, "created_in": created_in(x, b_items, i_items)} for x in (r or {}).get("items", [])]
        aft_items = [{"item": x, "created_in": created_in(x, b_items, i_items)} for x in (a or {}).get("items", [])]
        rows[key] = {"removed": {"items": rem_items, "notes": (r or {}).get("notes", [])} if r is not None else None,
                     "after_restart": {"items": aft_items, "notes": (a or {}).get("notes", [])} if a is not None else None,
                     "result": row_result(rem_items if r is not None else [], aft_items if a is not None else None),
                     "unattributed": []}
    # storage + code: the config directory, the venv and HOME/TMPDIR, from the harness's own file snapshots
    cfg_root, box = files.get("config_root"), files.get("box_root")
    st_rem = st_aft = co_aft = None
    un, core = [], []
    if "S0" in files and "S2" in files:
        s, _c, u, k = classify_files(files["S0"], files["S2"], cfg_root, tokens, domain, ha_core_components)
        st_rem = s
        un += [f"after removal: {x}" for x in u]
        core += k
    if "S0" in files and "S3" in files:
        s, c, u, k = classify_files(files["S0"], files["S3"], cfg_root, tokens, domain, ha_core_components)
        st_aft, co_aft = s, c
        un += [f"after restart: {x}" for x in u]
        core += [x for x in k if x not in core]
    for label, b0, b in (("after removal", "B0", "B2"), ("after restart", "B0", "B3")):
        if b0 in files and b in files:
            s, _c, u, _k = classify_files(files[b0], files[b], box, tokens, domain, set())
            target = st_rem if label == "after removal" else st_aft
            if target is not None:
                target += [f"outside the HA config: {x}" for x in s]
            un += [f"{label}, outside the HA config: {x}" for x in u]
    if "V0" in files and "V3" in files:
        new, changed, gone = changed_paths(files["V0"], files["V3"])
        venv = [f"HA environment {kind}: {p}" for kind, ps in (("new", new), ("changed", changed), ("removed", gone))
                for p in ps if "/__pycache__" not in p or kind != "new"]
        if co_aft is not None:
            co_aft += venv[:200]
    if co_aft is not None:
        cc = cfg_root / "custom_components" if cfg_root else None
        if cc and (cc / domain).exists():
            co_aft.append(f"custom_components/{domain} still present")
        if cc and cc.is_dir():
            co_aft += [f"staging leftover: custom_components/{p.name}" for p in cc.iterdir()
                       if p.name.startswith((STAGING_PREFIX, OLD_PREFIX))]
    rows["storage"] = {"removed": {"items": [{"item": x, "created_in": "install"} for x in st_rem], "notes": core}
                       if st_rem is not None else None,
                       "after_restart": {"items": [{"item": x, "created_in": "install"} for x in st_aft], "notes": []}
                       if st_aft is not None else None,
                       "result": row_result(st_rem or [], st_aft), "unattributed": un}
    if rows["storage"]["result"] == "PASS" and un:
        rows["storage"]["result"] = "REVIEW"
    rows["code"] = {"removed": None,
                    "after_restart": {"items": [{"item": x, "created_in": "install"} for x in sorted(set(co_aft))],
                                      "notes": []} if co_aft is not None else None,
                    "result": row_result([], sorted(set(co_aft)) if co_aft is not None else None), "unattributed": []}
    return rows, ids


def decide(res):
    reasons = []
    if res.get("phase_errors"):
        return "ERROR", [f"phase {p}: {e}" for p, e in res["phase_errors"].items()]
    ins = res.get("install_check", {})
    if ins.get("result") != "PASS":
        reasons.append("the integration did not load: " + "; ".join(ins.get("problems", [])))
    for key in ROW_ORDER:
        r = res["rows"][key]["result"]
        if r in ("FAIL", "NOT_RUN"):
            reasons.append(f"{key}: {r}")
    if reasons:
        return "FAIL", reasons
    review = []
    for key in ROW_ORDER:
        if res["rows"][key]["result"] == "REVIEW":
            review.append(f"{key}: files without a reference to the integration appeared (see unattributed)")
    review += ins.get("review", [])
    if review:
        return "REVIEW", review
    return "PASS", []


def install_check(phases, domain, ids):
    out = (phases.get("install") or {})
    inst = out.get("snapshots", {}).get("installed")
    problems, review = [], []
    if not out.get("entry_id"):
        problems.append("no config entry was created" + (f" ({out.get('error')})" if out.get("error") else ""))
    if out.get("entry_state_after_setup") != "loaded":
        problems.append(f"entry state {out.get('entry_state_after_setup')} {out.get('entry_reason') or ''}".strip())
    if inst is not None and domain not in inst.get("components", []):
        problems.append(f"{domain} is not among the loaded components")
    if inst is None:
        problems.append("no installed snapshot")
    if not ids["entities"]:
        review.append("the integration created no entity: the removal check proves little about entities")
    svc = (inst or {}).get("services", {}).get(domain, [])
    if out.get("drained") is False or out.get("drained_again") is False:
        review.append("draining the background tasks after the removal timed out")
    return {"result": "PASS" if not problems else "FAIL", "problems": problems, "review": review,
            "entry_state": out.get("entry_state_after_setup"), "entities_created": sorted(ids["entities"])[:200],
            "devices_created": sorted(ids["devices"])[:200], "services_created": [f"{domain}.{s}" for s in svc],
            "flow": out.get("flow"), "removal": out.get("removal"), "integration": out.get("integration")}


# --- outputs --------------------------------------------------------------------------------------------------------------
def _cell(phase):
    if phase is None:
        return "-"
    n = len(phase["items"])
    return "0" if n == 0 else f"{n}: " + "; ".join(i["item"] for i in phase["items"][:3]) + (" ..." if n > 3 else "")


def summary_md(res):
    v = res.get("verdict")
    pk = res.get("package", {})
    man = pk.get("manifest") or {}
    L = [f"# Install-from-zip and clean-removal check / בדיקת התקנה מ-zip והסרה נקייה - {v}", ""]
    if res.get("test_mode"):
        L += ["**TEST MODE** (" + ", ".join(res["test_mode"]) + "): not acceptance evidence / מצב בדיקה: אינו ראיית קבלה.",
              ""]
    L += [f"- run id / מזהה ריצה: `{res['run_id']}`",
          f"- package / חבילה: `{pk.get('file')}` sha256 `{pk.get('zip_sha256')}`",
          f"- version / גרסה: {man.get('version')} channel / ערוץ: {man.get('channel')} key: {man.get('key_id')}",
          f"- commit / קומיט: `{man.get('git_sha')}` ({man.get('git_tag')})",
          f"- verification / אימות: {'OK' if pk.get('ok') else 'REFUSED'} (`--site lab`, VERIFY.txt)",
          f"- Home Assistant: {res.get('ha_version')} / Python {res.get('python_version')}",
          f"- environment id / מזהה סביבה: `{res.get('environment_id')}`; isolation / בידוד: "
          f"{res.get('isolation', {}).get('mode')}",
          f"- synthetic config / תיקיית תצורה סינתטית: `{res.get('config_dir')}`", ""]
    if res.get("reasons"):
        L += ["Reasons / סיבות:", ""] + [f"- {r}" for r in res["reasons"]] + [""]
    ins = res.get("install_check")
    if ins:
        L += ["## Stages / שלבים", "",
              "| stage / שלב | result / תוצאה | evidence / ראיה |", "|---|---|---|",
              f"| {STAGE_TITLES['before_install'][0]} / {STAGE_TITLES['before_install'][1]} | baseline taken | "
              f"phases/baseline.json, files/S0.json |",
              f"| {STAGE_TITLES['upload_install'][0]} / {STAGE_TITLES['upload_install'][1]} | "
              f"{'OK' if pk.get('ok') else 'REFUSED'}, {res.get('install', {}).get('files')} files, integrity "
              f"{res.get('install', {}).get('integrity')} | VERIFY.txt |",
              f"| {STAGE_TITLES['after_install_boot'][0]} / {STAGE_TITLES['after_install_boot'][1]} | {ins['result']}: "
              f"entry {ins.get('entry_state')}, {len(ins.get('entities_created', []))} entities, "
              f"{len(ins.get('services_created', []))} services | phases/install.json |",
              f"| {STAGE_TITLES['after_removal'][0]} / {STAGE_TITLES['after_removal'][1]} | "
              f"{'; '.join(str(r.get('result')) for r in (ins.get('removal') or [])) or '-'} | phases/install.json |",
              ""]
    if res.get("rows"):
        L += ["## Checklist / רשימת הבדיקה", "",
              "| surface / משטח | result / תוצאה | after removal / אחרי הסרה | after restart / אחרי אתחול | evidence (sha256) |",
              "|---|---|---|---|---|"]
        for key in ROW_ORDER:
            row = res["rows"][key]
            ev = ", ".join(f"{e} ({res['evidence'].get(e, '-')[:12]})" for e in row.get("evidence", []))
            L.append(f"| {ROW_TITLES[key][0]} / {ROW_TITLES[key][1]} | **{row['result']}** | {_cell(row['removed'])} | "
                     f"{_cell(row['after_restart'])} | {ev} |")
        L.append("")
        L += ["## Leftovers and notes / שאריות והערות", ""]
        for key in ROW_ORDER:
            row = res["rows"][key]
            lines = []
            for ph in ("removed", "after_restart"):
                for it in (row.get(ph) or {}).get("items", []):
                    lines.append(f"- {ph}: {it['item']} (created in / נוצר בשלב: {it['created_in']})")
                for n in (row.get(ph) or {}).get("notes", []):
                    lines.append(f"- {ph} note: {n}")
            for u in row.get("unattributed", []):
                lines.append(f"- unattributed / לא משויך: {u}")
            if lines:
                L += [f"### {ROW_TITLES[key][0]} / {ROW_TITLES[key][1]}", ""] + lines[:200] + [""]
    L += ["Result meanings: PASS clean after the removal and after the restart; PASS_AFTER_RESTART clean only after the "
          "restart (the checklist allows a restart); REVIEW a file without a reference to the integration appeared; FAIL "
          "a leftover after the restart; NOT_RUN no snapshot.",
          "משמעות: PASS נקי אחרי ההסרה ואחרי האתחול; PASS_AFTER_RESTART נקי רק אחרי אתחול (הרשימה מתירה אתחול); REVIEW "
          "הופיע קובץ שאין בו הפניה לאינטגרציה; FAIL נשארה שארית אחרי האתחול; NOT_RUN אין תמונת מצב.", ""]
    return "\n".join(L)


def write_outputs(res, result_dir):
    result_dir.mkdir(parents=True, exist_ok=True)
    ev = {}
    for p in sorted(result_dir.rglob("*")):
        if p.is_file() and p.name not in ("RESULT.json", "SUMMARY.md"):
            ev[p.relative_to(result_dir).as_posix()] = rva.sha256_file(p)
    res["evidence"] = ev
    (result_dir / "RESULT.json").write_text(json.dumps(res, ensure_ascii=False, indent=1, sort_keys=True, default=str)
                                            + "\n", encoding="utf-8")
    (result_dir / "SUMMARY.md").write_text(summary_md(res), encoding="utf-8")
    return rva.sha256_file(result_dir / "RESULT.json")


def read_driver_json(path):
    try:
        if path.stat().st_size > MAX_JSON_BYTES:
            return None, "driver output larger than 64 MiB"
        doc = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        return None, f"no driver output ({type(e).__name__})"
    if not isinstance(doc, dict) or not isinstance(doc.get("snapshots"), dict):
        return None, "driver output is not a snapshot document"
    return doc, None


# --- runner state ---------------------------------------------------------------------------------------------------------
def read_only_dirs(python, *, prebuilt):
    """What the sandbox mounts read-only for the interpreter: the RESOLVED installation (bin/python3.14.10 is a symlink in
    the harness folder - its unresolved parent would expose that whole folder); for a prebuilt venv also the venv itself."""
    dirs = {Path(python).resolve().parent.parent}
    if prebuilt:
        dirs.add(Path(os.path.abspath(python)).parent.parent)
    return sorted(dirs, key=str)


def foreign_units(listing, own_cgroup):
    """Unit names of a `systemctl list-units --plain --no-legend` listing, without the unit named in our own cgroup path."""
    units = [ln.split()[0] for ln in listing.splitlines() if ln.strip()]
    return [u for u in units if "/" + u not in own_cgroup]


def other_runs_active():
    """Active wkha* units (a vendor HA run or another check), except the unit this process itself runs in."""
    import subprocess
    try:
        own = Path("/proc/self/cgroup").read_text(encoding="utf-8", errors="replace")
    except OSError:
        own = ""
    busy = []
    for scope in ([], ["--user"]):
        try:
            p = subprocess.run(["systemctl", *scope, "list-units", "wkha*", "--state=active,activating,reloading",
                                "--no-legend", "--plain"], check=False, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               timeout=30)
            busy += foreign_units(p.stdout.decode("utf-8", "replace"), own)
        except (OSError, subprocess.TimeoutExpired):
            pass
    return busy


def free_port():
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]
    finally:
        s.close()


CONFIG_YAML = """# Synthetic, empty Home Assistant for the Arx install-removal check (generated; no secrets, no devices).
homeassistant:
  name: Arx install-removal check
  latitude: 0
  longitude: 0
  elevation: 0
  unit_system: metric
  time_zone: UTC
  currency: EUR
http:
  server_host: 127.0.0.1
  server_port: {port}
logger:
  default: info
"""


def filtered_lock(locks, exclude):
    """The lock lines for the HA virtualenv: name==version only (the same rule as the acceptance harness), the integration's
    own distribution (if a lock ever names it) left out - its code comes from the signed zip only."""
    keep, dropped = [], []
    norm = {re.sub(r"[-_.]+", "-", x).lower() for x in exclude}
    for lp in locks:
        for ln in rva.check_lock(Path(lp)):
            name = re.sub(r"[-_.]+", "-", re.split(r"[\[=]", ln, 1)[0]).lower()
            (dropped if name in norm else keep).append(ln)
    return keep, dropped


# --- orchestration --------------------------------------------------------------------------------------------------------
def parse_args(argv):
    ap = argparse.ArgumentParser(prog=TOOL, description=__doc__.split("\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("package", type=Path, help="the signed package, wiskey-ha-<version>.zip")
    ap.add_argument("--work-root", type=Path, required=True)
    ap.add_argument("--verifier", type=Path, help="wiskey_package_verify.py (default: next to this file, else the repo)")
    ap.add_argument("--pinned-keys", type=Path, help="the pinned keys file (default: wiskey_package_keys.json beside the verifier)")
    ap.add_argument("--key-id", default="wiskey-2026-12")
    ap.add_argument("--test-keys", type=Path, help="TEST ONLY: a keys file with a test key; the verdict becomes TEST_*")
    ap.add_argument("--python", help="the base interpreter for the HA virtualenv (Python 3.14.10)")
    ap.add_argument("--ha-python", help="a prebuilt HA environment's interpreter (skips the virtualenv build)")
    ap.add_argument("--wheelhouse", type=Path, help="offline wheelhouse holding the lock")
    ap.add_argument("--lock", type=Path, action="append", default=[], help="requirements lock(s) for the HA virtualenv")
    ap.add_argument("--build-lock", type=Path, help="build constraints (PIP_BUILD_CONSTRAINT)")
    ap.add_argument("--ha-version", default="2026.11.1")
    ap.add_argument("--flow", type=Path, help="FLOW.json: the config-flow input that adds a synthetic station")
    ap.add_argument("--isolation", choices=["landlock", "system-user", "none"], default="landlock")
    ap.add_argument("--system-user")
    ap.add_argument("--insecure-no-isolation", action="store_true", help="required with --isolation none (tests only)")
    ap.add_argument("--sandbox-python", default="/usr/bin/python3")
    ap.add_argument("--memory-max", default="4G")
    ap.add_argument("--swap-max", default="0")
    ap.add_argument("--phase-timeout-min", type=float, default=15.0)
    ap.add_argument("--venv-timeout-min", type=float, default=30.0)
    ap.add_argument("--settle-s", type=float, default=15.0)
    ap.add_argument("--drain-timeout-s", type=float, default=120.0)
    ap.add_argument("--driver", type=Path, help="TEST ONLY: another driver file (the self-test's fake HA)")
    ap.add_argument("--bash", default="bash")
    ap.add_argument("--allow-busy", action="store_true")
    ap.add_argument("--verify-only", action="store_true", help="verify + a trial extraction; no Home Assistant")
    ap.add_argument("--run-id")
    ap.add_argument("--keep-work", action="store_true")
    a = ap.parse_args(argv)
    if a.isolation == "none" and not a.insecure_no_isolation:
        ap.error("--isolation none needs --insecure-no-isolation (test use only)")
    for k in ("package", "work_root", "verifier", "pinned_keys", "test_keys", "wheelhouse", "build_lock", "flow", "driver"):
        if getattr(a, k) is not None:
            setattr(a, k, Path(os.path.abspath(getattr(a, k))))
    a.lock = [Path(os.path.abspath(x)) for x in a.lock]
    for k in ("python", "ha_python"):
        v = getattr(a, k)
        if v and (os.sep in v or "/" in v):
            setattr(a, k, os.path.abspath(v))
    return a


def main(argv=None):
    a = parse_args(argv)
    started = rva.utc_now()
    run_id = a.run_id or f"wkha-rm-{started.strftime('%Y%m%dT%H%M%SZ')}-{uuid.uuid4().hex[:6]}"
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$", run_id):
        print("bad --run-id", file=sys.stderr)
        return EXIT_USAGE
    run_dir = Path(a.work_root).resolve() / run_id
    run_dir.mkdir(parents=True, exist_ok=False)
    box = run_dir / "box"
    box.mkdir()
    if os.name == "posix":
        os.chmod(run_dir, 0o750)               # no inherited set-group-id (see run_vendor_acceptance.py)
        os.chmod(box, 0o700)
    result_dir = run_dir / "result"
    result_dir.mkdir()
    test_mode = []
    if a.test_keys:
        test_mode.append("test signing key")
    if a.isolation == "none":
        test_mode.append("no isolation")
    if a.driver:
        test_mode.append("replacement driver")
    res = {"tool": TOOL, "tool_version": TOOL_VERSION, "run_id": run_id, "started_utc": started.isoformat(),
           "platform": f"{platform.system()} {platform.machine()}", "test_mode": test_mode, "reasons": [],
           "ha_version_requested": a.ha_version, "rows": None}

    def finish(verdict, reasons, code):
        if (run_dir / "harness.log").is_file():
            shutil.copyfile(run_dir / "harness.log", result_dir / "harness.log")
        res["verdict"] = verdict
        res["reasons"] = res["reasons"] + reasons
        res["finished_utc"] = rva.utc_now().isoformat()
        sha = write_outputs(res, result_dir)
        if not a.keep_work:
            cleanup(box)
        print(f"{verdict}: {run_dir} (RESULT.json sha256 {sha})", file=sys.stderr)
        return code

    # 1. verification of a private copy (the original is only read)
    pkg_dir = run_dir / "package"
    pkg_dir.mkdir()
    try:
        verifier = a.verifier or default_verifier()
        if verifier is None or not Path(verifier).is_file():
            raise EnvironmentProblem("the Arx package verifier (wiskey_package_verify.py) is missing")
        try:
            pv = load_verifier(verifier)
        except ImportError as e:
            raise EnvironmentProblem(f"the verifier cannot load: {e} (it needs the cryptography package)")
        keys_file = a.test_keys or a.pinned_keys or Path(verifier).with_name("wiskey_package_keys.json")
        keys, key_fp = load_keys(pv, keys_file, a.key_id)
        res["verifier"] = {"file": str(verifier), "sha256": rva.sha256_file(verifier), "contract": pv.CONTRACT,
                           "keys_file": str(keys_file), "keys_file_sha256": rva.sha256_file(keys_file),
                           "key_id": a.key_id, "public_key_sha256": key_fp, "test_key": bool(a.test_keys)}
    except EnvironmentProblem as e:
        return finish("NOT_RUN", [str(e)], EXIT_ENV)
    src_pkg = Path(a.package)
    if not src_pkg.is_file():
        return finish("REFUSED", ["the package file does not exist"], EXIT_REFUSED)
    orig_sha = rva.sha256_file(src_pkg)
    zcopy = pkg_dir / src_pkg.name
    shutil.copyfile(src_pkg, zcopy)
    os.chmod(zcopy, 0o444)
    ok, vres, vtext, manifest = verify_package(pv, zcopy, keys, ha_version=a.ha_version)
    (result_dir / "VERIFY.txt").write_text(vtext, encoding="utf-8")
    res["package"] = {"file": src_pkg.name, "source_sha256": orig_sha, **vres}
    if vres.get("zip_sha256") != orig_sha:
        ok = False
        res["reasons"].append("the private copy differs from the delivered file")
    if not ok:
        return finish("REFUSED", ["the package failed verification; nothing was installed (VERIFY.txt)"], EXIT_REFUSED)
    domain = pv.DOMAIN
    res["domain"] = domain

    if a.verify_only:
        trial = box / "trial-config"
        trial.mkdir()
        try:
            res["install"] = install_files(pv, zcopy, manifest, trial)
        except RuntimeError as e:
            return finish("REFUSED", [f"trial extraction failed: {e}"], EXIT_REFUSED)
        return finish("VERIFIED_NOT_RUN", ["--verify-only: no Home Assistant was started"], EXIT_PASS)

    # 2. environment
    try:
        if a.isolation != "none" and not sys.platform.startswith("linux"):
            raise EnvironmentProblem("isolated runs need Linux")
        if sys.platform.startswith("linux") and not a.allow_busy:
            busy = rva.runner_busy() + other_runs_active()
            if busy:
                raise EnvironmentProblem("runner busy: " + ", ".join(busy[:5]))
        if not a.ha_python:
            if not a.python:
                raise EnvironmentProblem("--python (or --ha-python) is required")
            if not a.wheelhouse or not a.lock:
                raise EnvironmentProblem("--wheelhouse and --lock are required to build the HA virtualenv offline")
        if a.isolation == "system-user" and not a.system_user:
            raise EnvironmentProblem("--isolation system-user needs --system-user NAME")
        if a.isolation == "system-user" and not run_id.startswith("wkha-"):
            raise EnvironmentProblem("--isolation system-user: the run id must start with wkha- (sudoers rule)")
        if a.flow and not a.flow.is_file():
            raise EnvironmentProblem("--flow file missing")
    except EnvironmentProblem as e:
        return finish("NOT_RUN", [str(e)], EXIT_ENV)
    except rva.Refused as e:
        return finish("NOT_RUN", [f"lock: {e}"], EXIT_ENV)

    cfg = box / "config"
    (cfg / "custom_components").mkdir(parents=True)
    port = free_port()
    (cfg / "configuration.yaml").write_text(CONFIG_YAML.format(port=port), encoding="utf-8")
    home, tmp, outd, tools = box / "home", box / "tmp", box / "out", box / "tools"
    for d in (home, tmp, outd, tools):
        d.mkdir()
    driver_src = a.driver or (HERE / "ha_lifecycle_driver.py")
    shutil.copyfile(driver_src, tools / "ha_lifecycle_driver.py")
    flow_path = None
    if a.flow:
        flow_path = box / "flow.json"
        shutil.copyfile(a.flow, flow_path)
        res["flow_sha256"] = rva.sha256_file(flow_path)
    res["config_dir"] = str(cfg)
    log_path = run_dir / "harness.log"
    res["isolation"] = {"mode": a.isolation, "memory_max": a.memory_max, "system_user": a.system_user,
                        "network": ("TCP connect to ports >= 1024 only" if a.isolation == "landlock"
                                    else "localhost only (IPAddressDeny)" if a.isolation == "system-user"
                                    else "not restricted (test mode)"),
                        "http": f"127.0.0.1:{port}"}
    py_for_dirs = a.ha_python if a.ha_python else a.python
    if a.isolation == "system-user":
        py_for_dirs = str(Path(py_for_dirs).resolve())
        if a.python:
            a.python = str(Path(a.python).resolve())
    py_dirs = [] if a.isolation == "none" else read_only_dirs(py_for_dirs, prebuilt=bool(a.ha_python))
    base_env = {"HOME": str(home), "TMPDIR": str(tmp), "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8",
                "PATH": "/usr/local/bin:/usr/bin:/bin", "XDG_CACHE_HOME": str(home / ".cache"),
                "PIP_DISABLE_PIP_VERSION_CHECK": "1", "PYTHONUNBUFFERED": "1", "PIP_NO_INDEX": "1"}
    if a.isolation == "none":
        base_env["PATH"] = os.environ.get("PATH", base_env["PATH"])
        for k in ("SYSTEMROOT", "COMSPEC", "PATHEXT", "WINDIR"):
            if k in os.environ:
                base_env[k] = os.environ[k]
    ro = py_dirs
    timeout_phase = int(a.phase_timeout_min * 60)
    phases, files = {}, {"config_root": cfg, "box_root": box}
    res["phases"] = {}
    res["phase_errors"] = {}

    def sandboxed(name, inner, env, timeout_s, extra_ro=()):
        if a.isolation == "system-user":
            rva.hand_over(box, a.system_user)
        argv = rva.build_command(a.isolation, inner, unit=f"{run_id}-{name}", run_dir=box, memory_max=a.memory_max,
                                 swap_max=a.swap_max, timeout_s=timeout_s, ro=ro + list(extra_ro), rw=[box],
                                 net="no-low-ports", env=env, python_for_sandbox=a.sandbox_python,
                                 system_user=a.system_user)
        rc, timed_out, st, secs = rva.run_phase(argv, log_path, timeout_s, env, a.isolation, f"{run_id}-{name}",
                                                a.system_user)
        if a.isolation == "system-user":
            rva.take_back(box)
        res["phases"][name] = {"exit_code": rc, "timed_out": timed_out, "unit_state": st, "seconds": secs}
        return rc, timed_out

    def box_snapshot():
        return file_snapshot(box, hashed=True, skip_dirs={"config", "ha-venv", "out", "tools", "trial-config"})

    try:
        # 3. the HA virtualenv, offline, no package code
        ha_python = a.ha_python
        venv = box / "ha-venv"
        if not ha_python:
            keep, dropped = filtered_lock(a.lock, {domain, domain.replace("_", "-")})
            (box / "lock-filtered.txt").write_text("\n".join(keep) + "\n", encoding="utf-8")
            reqs = [r for r in (manifest.get("requirements") or [])]
            (box / "requirements-package.txt").write_text("\n".join(reqs) + "\n", encoding="utf-8")
            res["venv"] = {"lock_lines": len(keep), "lock_dropped": dropped, "package_requirements": reqs}
            vpy = venv / "bin" / "python"
            wh = Path(a.wheelhouse).resolve()
            script = (f"set -e; {rva.sh_quote(a.python)} -m venv {rva.sh_quote(venv.as_posix())}; "
                      f"{rva.sh_quote(vpy.as_posix())} -m pip install --no-index --find-links {rva.sh_quote(wh.as_posix())}"
                      f" --prefer-binary -r {rva.sh_quote((box / 'lock-filtered.txt').as_posix())}"
                      + (f" -c {rva.sh_quote((box / 'lock-filtered.txt').as_posix())}"
                         f" -r {rva.sh_quote((box / 'requirements-package.txt').as_posix())}" if reqs else "")
                      + f"; {rva.sh_quote(vpy.as_posix())} -m pip freeze > {rva.sh_quote((box / 'pip-freeze.txt').as_posix())}"
                      f"; {rva.sh_quote(vpy.as_posix())} -c 'from importlib.metadata import version; "
                      f"assert version(\"homeassistant\") == \"{a.ha_version}\", version(\"homeassistant\")'")
            env = dict(base_env, PIP_FIND_LINKS=wh.as_posix(), PIP_CACHE_DIR=str(home / ".cache" / "pip"))
            if a.build_lock:
                shutil.copyfile(a.build_lock, box / "build-lock.txt")
                env["PIP_BUILD_CONSTRAINT"] = str(box / "build-lock.txt")
            rc, to = sandboxed("venv", [a.bash, "-c", script], env, int(a.venv_timeout_min * 60), extra_ro=[wh])
            if rc != 0 or to:
                res["phase_errors"]["venv"] = f"the HA virtualenv could not be built offline (exit {rc}); harness.log"
                raise _Stop()
            ha_python = str(vpy)
            if (box / "pip-freeze.txt").is_file():
                shutil.copyfile(box / "pip-freeze.txt", result_dir / "pip-freeze.txt")
        res["ha_python"] = ha_python
        freeze_sha = rva.sha256_file(result_dir / "pip-freeze.txt") if (result_dir / "pip-freeze.txt").is_file() else "-"
        res["environment_id"] = "env-" + hashlib.sha256("|".join(
            [platform.system(), platform.release(), platform.machine(), a.ha_version, freeze_sha]).encode()).hexdigest()[:16]
        if venv.is_dir():
            files["V0"] = file_snapshot(venv, hashed=False)
        drv_env = dict(base_env, PYTHONDONTWRITEBYTECODE="1")

        def ha_phase(name):
            outp = outd / f"{name}.json"
            inner = [ha_python, (tools / "ha_lifecycle_driver.py").as_posix(), "--phase", name, "--config", cfg.as_posix(),
                     "--domain", domain, "--out", outp.as_posix(), "--settle-s", str(a.settle_s),
                     "--drain-timeout-s", str(a.drain_timeout_s)]
            if flow_path and name == "install":
                inner += ["--flow", flow_path.as_posix()]
            rc, to = sandboxed(name, inner, drv_env, timeout_phase)
            doc, err = read_driver_json(outp)
            if doc is not None:
                (result_dir / "phases").mkdir(exist_ok=True)
                (result_dir / "phases" / f"{name}.json").write_text(
                    json.dumps(doc, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
                res["phases"][name].update({"driver_ok": doc.get("ok"), "error": doc.get("error"),
                                            "ha_version": doc.get("ha_version")})
            phases[name] = doc
            hl = cfg / "home-assistant.log"
            if hl.is_file():
                (result_dir / "ha-logs").mkdir(exist_ok=True)
                shutil.copyfile(hl, result_dir / "ha-logs" / f"{name}.log")
            if to:
                return f"timed out after {timeout_phase} s"
            if doc is None:
                return err + f" (exit {rc})"
            if not doc.get("ok") or rc != 0:
                return f"{doc.get('error') or 'driver failed'} (exit {rc})"
            return None

        # 4. empty baseline
        for name in ("boot", "baseline"):
            err = ha_phase(name)
            if err:
                res["phase_errors"][name] = err
                raise _Stop()
        files["S0"], files["B0"] = file_snapshot(cfg), box_snapshot()
        res["ha_version"] = phases["baseline"].get("ha_version")
        res["python_version"] = phases["baseline"].get("python") or res.get("python_version")
        if res["ha_version"] and res["ha_version"] != a.ha_version and not a.driver:
            res["phase_errors"]["baseline"] = f"Home Assistant {res['ha_version']} started, {a.ha_version} required"
            raise _Stop()
        # 5. install the files the Arx way
        try:
            res["install"] = install_files(pv, zcopy, manifest, cfg)
        except RuntimeError as e:
            res["phase_errors"]["install_files"] = str(e)
            raise _Stop()
        # 6. add, load, remove
        err = ha_phase("install")
        if err:
            res["reasons"].append(f"install phase: {err}")
            if phases.get("install") is None:
                res["phase_errors"]["install"] = err
                raise _Stop()
        files["S2"], files["B2"] = file_snapshot(cfg), box_snapshot()
        if venv.is_dir():
            files["V2"] = file_snapshot(venv, hashed=False)
        # 7. uninstall the files
        try:
            res["uninstall"] = uninstall_files(cfg, domain)
        except (RuntimeError, OSError) as e:
            res["phase_errors"]["uninstall_files"] = str(e)
            raise _Stop()
        # 8. restart on the same config
        err = ha_phase("after_restart")
        if err:
            res["phase_errors"]["after_restart"] = err
            raise _Stop()
        files["S3"], files["B3"] = file_snapshot(cfg), box_snapshot()
        if venv.is_dir():
            files["V3"] = file_snapshot(venv, hashed=False)
    except _Stop:
        pass

    # 9. analysis
    (result_dir / "files").mkdir(exist_ok=True)
    for k in ("S0", "S2", "S3", "B0", "B2", "B3", "V0", "V2", "V3"):
        if k in files:
            (result_dir / "files" / f"{k}.json").write_text(json.dumps(files[k], indent=0, sort_keys=True),
                                                            encoding="utf-8")
    base = (phases.get("baseline") or {}).get("snapshots", {}).get("baseline") or {}
    rows, ids = build_rows(domain, phases, files, set(base.get("components", [])) | {"core", "homeassistant"})
    for key, ev in (("entities", ["phases/baseline.json", "phases/install.json", "phases/after_restart.json"]),
                    ("devices", ["phases/baseline.json", "phases/install.json", "phases/after_restart.json"]),
                    ("config_entries", ["phases/baseline.json", "phases/install.json", "phases/after_restart.json"]),
                    ("services", ["phases/baseline.json", "phases/install.json", "phases/after_restart.json"]),
                    ("background_tasks", ["phases/install.json", "phases/after_restart.json"]),
                    ("storage", ["files/S0.json", "files/S2.json", "files/S3.json", "files/B0.json", "files/B3.json"]),
                    ("code", ["files/S0.json", "files/S3.json", "files/V0.json", "files/V3.json"])):
        rows[key]["evidence"] = [e for e in ev if (result_dir / e).is_file()]
        rows[key]["title_he"], rows[key]["title_en"] = ROW_TITLES[key]
    res["rows"] = rows
    res["install_check"] = install_check(phases, domain, ids)
    verdict, reasons = decide(res)
    res["package_unchanged"] = rva.sha256_file(src_pkg) == orig_sha
    if not res["package_unchanged"]:
        verdict, reasons = "ERROR", reasons + ["the delivered package file changed during the run"]
    if test_mode and verdict == "PASS":
        verdict = "TEST_PASS"
    code = EXIT_PASS if verdict in ("PASS", "TEST_PASS") else EXIT_FAIL
    return finish(verdict, reasons, code)


class _Stop(Exception):
    pass


def cleanup(box):
    def onerror(func, path, _exc):
        try:
            os.chmod(path, 0o700)
            func(path)
        except OSError:
            pass

    for p in (box / "ha-venv", box / "trial-config"):
        if p.exists():
            shutil.rmtree(p, onerror=onerror)


if __name__ == "__main__":
    sys.exit(main())
