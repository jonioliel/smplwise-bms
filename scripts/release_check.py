#!/usr/bin/env python3
"""Release consistency check for the SMPLWISE VMS add-on (T072).

Verifies what a release must get right before the owner signs it: one version everywhere (config.yaml, Dockerfile
label, backend __version__, CHANGELOG head, API inventory), the bridge integration's two copies identical and
their version consistent (manifest + const), a contiguous migration sequence, the built UI present in the add-on,
the release package document and the known-limits sources present, the Supervisor build inputs (base image by tag,
the HA python base per arch, pip/python steps on a python stage, arch lists, image labels; BASE-IMAGE-ALPINE324-2750: the Python lock
targets the same CPython / Alpine as the base image tag), no debug source map in the shipped UI
(CR-BUILD-GUARDS-2438, 07:F7), the shipped UI bundle built for THIS version (GATE-HARDEN-2520 TR-04: www/arx-sw.js carries the
service-worker shell cache name `arx-shell-<config.yaml version>`; a mismatch FAILS once the CHANGELOG head is the release - a
warning while the head is still a DRAFT, i.e. on a train branch before the release rebuild commit), the shipped bundle built from THESE sources (GATE-TRUST-2540, TR-04 remainder: www/build-stamp.json, written by
`npm run build:addon`, carries the digest of the frontend build inputs; the digest is recomputed on this checkout - a frontend change
committed after the rebuild, or a partial rebuild, fails the release; required from STAMP_REQUIRED_FROM, a warning before the release
or on an older version), the design-debt ratchet (scripts/design_ratchet.py: no count above its baseline), the WisKey bundle slot
(WISKEY-BUNDLE-2631: empty, or one signed stable package that verifies against the pinned key), every Dockerfile COPY source tracked
in the add-on tree (REVIEW-2630 L8; `--addon-ref REF` checks only that, against a commit such as the refreshed `addon` branch), and
whether a git tag already exists for the version. Prints a checklist; exits 1 when a check fails. With --tag it prints the tag commands to run after the
owner's approval (it never creates the tag itself).

GATE-NIGHTLY-2560 (deep review TR-03, partial): the rule "tag a release only after a green nightly (or a green full gate) at this head
or an ancestor of it, within limits" is a check: `green nightly or full gate at this head or an ancestor` reads the engine reports
(gate_<branch>_<sha>.json, verdict "pass", tier L) from ~/smplwise-results and ~/smplwise-results/nightly (SW_RESULTS_DIR overrides)
and accepts one whose commit is HEAD or an ancestor, finished at most --green-max-age-days (7) ago and at most --green-max-commits
(150) commits behind HEAD. Where no results directory exists (the PC) or the checkout is not a git repository it reports NOT_CHECKED as a
WARNING - never a silent pass. No qualifying report is a WARNING on a plain run (the gate runs this check before its own verdict
exists) and a FAILURE with --tag or --require-green.

Usage: python scripts/release_check.py [--root .] [--json out.json] [--tag] [--require-green] [--green-max-age-days N] [--green-max-commits N]
       python scripts/release_check.py --addon-ref origin/addon
"""
from __future__ import annotations

import argparse
import filecmp
import hashlib
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Any


def read(p: Path) -> str:
    return p.read_text(encoding="utf-8") if p.exists() else ""


def find(pattern: str, text: str) -> str | None:
    m = re.search(pattern, text, re.M)
    return m.group(1) if m else None


def changelog_head(text: str) -> str | None:
    """The newest RELEASED section: a heading marked DRAFT (a section written ahead of its release, version files not bumped yet) is
    not the head. At release prep the version files are bumped and the DRAFT mark removed together; bumping without removing it
    leaves the head on the previous version and 'one version everywhere' fails, so a draft can never be released by accident."""
    for line in text.splitlines():
        m = re.match(r"## (\d+\.\d+\.\d+)(.*)$", line)
        if m and not re.search(r"\bDRAFT\b", m.group(2)):
            return m.group(1)
    return None


BUNDLE_SLOT = "smplwise_vms/wiskey_bundled"
WISKEY_CORE = "smplwise_vms/backend/smplwise/services/wiskey_package_verify.py"


def wiskey_bundle_check(root: Path, release_version: str | None) -> tuple[bool, str]:
    """WISKEY-BUNDLE-2631: the bundle slot ships in every release with its NOTICE.txt and either nothing else, or exactly one WisKey
    package that passes the slot rules and the package verifier (wiskey_package_verify.scan_bundle_slot + verify: the pinned keys and
    their floors, the customer-site channel rule, the checksum line; and its `arx_min` must not be above THIS release). Anything that
    cannot be verified - also a verifier that cannot be loaded - fails."""
    slot = root / BUNDLE_SLOT
    if not (slot / "NOTICE.txt").is_file():
        return False, f"{BUNDLE_SLOT}/NOTICE.txt missing (the slot and its notice ship in every release)"
    try:
        others = sorted(p.name for p in slot.iterdir() if p.name != "NOTICE.txt")
    except OSError:
        return False, "the slot cannot be listed"
    if not others:
        return True, "empty: no WisKey package is included in this release"
    core = root / WISKEY_CORE
    try:
        import importlib.util

        spec = importlib.util.spec_from_file_location("release_check_wiskey_verify", core)
        if spec is None or spec.loader is None:
            raise ImportError(str(core))
        pv = importlib.util.module_from_spec(spec)
        sys.modules["release_check_wiskey_verify"] = pv
        spec.loader.exec_module(pv)
    except Exception as exc:  # noqa: BLE001 - unverifiable is a failure, never a pass
        return False, f"the slot holds {', '.join(others[:4])} but the verifier cannot be loaded ({type(exc).__name__})"
    pinned = core.with_name("wiskey_package_keys.json")
    keys, floors = pv.load_pinned_keys(pinned), pv.load_key_floors(pinned)

    def judge(path: Path, name: str):
        r = pv.verify(path, keys=keys, file_name=name, site_is_lab=False, min_versions=floors)
        arx_min = (r.manifest or {}).get("arx_min")
        if r.manifest is not None and release_version and pv.semver_compare(release_version, arx_min) == -1:
            r.error("arx_too_old", f"needs Arx {arx_min}, this release is {release_version}")
        return r

    scan = pv.scan_bundle_slot(slot, verify_package=judge)
    if scan.state == "package" and scan.result is not None:
        m = scan.result.manifest or {}
        return True, f"WisKey {scan.version} (stable, key {m.get('key_id')}, sha256 {(scan.result.zip_sha256 or '')[:12]}...)"
    return False, "refused: " + ", ".join(scan.codes[:8]) + " (scripts/wiskey_bundle.py check prints every finding)"


RESIDENT_PACKAGE = ("SmplWiseResident.apk", "SmplWiseResident.apk.json")


def resident_package_check(downloads: Path) -> tuple[bool, str]:
    """TENANTS-RESIDENT-KEY-2730: the residents' app package in the add-on's downloads folder is either absent or exactly what the server
    would offer (services/tenants/app_release.py: the recorded certificate, the version, the SHA-256). Half a package, or a check that
    cannot be loaded, fails."""
    present = [n for n in RESIDENT_PACKAGE if (downloads / n).exists()]
    if not present:
        return True, "none placed: the residents' page offers no app"
    backend = str(Path(__file__).resolve().parents[1] / "smplwise_vms" / "backend")
    if backend not in sys.path:
        sys.path.insert(0, backend)
    try:
        from smplwise.services.tenants import app_release

        st = app_release.status(downloads)
    except Exception as exc:  # noqa: BLE001 - unverifiable is a failure, never a pass
        return False, f"{', '.join(present)} present but the server's check cannot be loaded ({type(exc).__name__})"
    if st.release is None:
        return False, f"refused: {st.problem} (scripts/resident_package.py builds, verifies and places it)"
    return True, f"version {st.release.version_name} (code {st.release.version_code}), sha256 {st.release.sha256[:12]}..., {st.release.size} bytes"


def forbidden_tracked(tracked: list[str], resident_ok: bool) -> list[str]:
    """The tracked files that must not be: every app package and signing key. The add-on is built on each site from the public branch, so
    the residents' package reaches a site only from the release tree: its two files may be tracked, by exact path, and only while they
    verify against the recorded key."""
    allowed = {"smplwise_vms/downloads/README.txt"} | ({f"smplwise_vms/downloads/{n}" for n in RESIDENT_PACKAGE} if resident_ok else set())
    return [t for t in tracked if t not in allowed]


def dir_identical(a: Path, b: Path) -> tuple[bool, list[str]]:
    diffs: list[str] = []

    def walk(x: Path, y: Path, rel: str) -> None:
        cmp = filecmp.dircmp(x, y, ignore=["__pycache__"])
        for name in cmp.left_only + cmp.right_only:
            diffs.append(f"{rel}{name} (only on one side)")
        for name in sorted(cmp.common_files):  # LOWS-BRIDGE-GATE-2550 (TR-13): by bytes - dircmp's diff_files is shallow (size + mtime)
            if (x / name).read_bytes() != (y / name).read_bytes():
                diffs.append(f"{rel}{name} (differs)")
        for name, sub in cmp.subdirs.items():
            walk(Path(sub.left), Path(sub.right), f"{rel}{name}/")

    if not a.is_dir() or not b.is_dir():
        return False, ["missing copy"]
    walk(a, b, "")
    return not diffs, diffs


# SUPERVISOR-BUILD-GATE-2341: the add-on image must build the way the HA Supervisor builds it. 2.31.0 pinned BUILD_FROM /
# build.yaml to name:tag@sha256:... and the Supervisor build ran on an image without Python ("pip install ... exit code 127").
HA_PY_BASE = re.compile(r"^ghcr\.io/home-assistant/(?P<arch>[a-z0-9]+)-base-python:(?P<tag>\d+\.\d+-alpine\d+\.\d+)$")
# CD2-08: the multi-architecture name of the same base (linux/amd64 + linux/arm64) - what the Dockerfile default must be, since
# a Supervisor passes BUILD_FROM only while build.yaml exists (BASE-IMAGE-ALPINE324-2750: checked in the Supervisor source,
# supervisor/apps/build.py; deprecated, with a warning in its log) - without build.yaml it builds every arch FROM this default, and
# an aarch64 host would otherwise build FROM the amd64 image
HA_PY_MULTI = re.compile(r"^ghcr\.io/home-assistant/base-python:(?P<tag>\d+\.\d+-alpine\d+\.\d+)$")
PY_CMD = re.compile(r"(?<![\w./-])(pip3?|python3?(\.\d+)?)(?![\w-])")
PY_INSTALL = re.compile(r"\b(apk\s+add|apt-get\s+install)\b[^&;|]*\b(python3|py3-pip)\b")


def parse_build_from(text: str) -> dict[str, str]:
    """build.yaml `build_from:` mapping {arch: image} (stdlib only: the gate runs this without PyYAML)."""
    out: dict[str, str] = {}
    inside = False
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].rstrip() if not raw.lstrip().startswith("#") else ""
        if not line:
            continue
        if not line.startswith((" ", "\t")):
            inside = line.strip() == "build_from:"
            continue
        m = re.match(r"^\s+([A-Za-z0-9_]+):\s*['\"]?([^'\"\s]+)['\"]?\s*$", line) if inside else None
        if m:
            out[m.group(1)] = m.group(2)
    return out


def parse_arch_list(text: str) -> list[str]:
    """config.yaml `arch:` list (block form `- amd64` or flow form `[amd64, aarch64]`)."""
    lines = text.splitlines()
    for i, raw in enumerate(lines):
        m = re.match(r"^arch:\s*(.*)$", raw)
        if not m:
            continue
        rest = m.group(1).split("#", 1)[0].strip()
        if rest.startswith("["):
            return [a.strip().strip("'\"") for a in rest.strip("[]").split(",") if a.strip()]
        out = []
        for nxt in lines[i + 1:]:
            mm = re.match(r"^\s*-\s*['\"]?([A-Za-z0-9_]+)['\"]?\s*(#.*)?$", nxt)
            if mm:
                out.append(mm.group(1))
            elif nxt.strip() and not nxt.lstrip().startswith("#"):
                break
        return out
    return []


def dockerfile_instructions(text: str) -> list[tuple[str, str]]:
    """[(INSTRUCTION, arguments)] with comments dropped and backslash continuations joined."""
    out: list[tuple[str, str]] = []
    buf = ""
    for raw in text.splitlines():
        s = raw.strip()
        if not buf and (not s or s.startswith("#")):
            continue
        if buf and s.startswith("#"):
            continue
        if s.endswith("\\"):
            buf += s[:-1] + " "
            continue
        buf += s
        if buf.strip():
            parts = buf.strip().split(None, 1)
            out.append((parts[0].upper(), parts[1] if len(parts) > 1 else ""))
        buf = ""
    if buf.strip():
        parts = buf.strip().split(None, 1)
        out.append((parts[0].upper(), parts[1] if len(parts) > 1 else ""))
    return out


KV_KEY = re.compile(r"^[A-Za-z_][A-Za-z0-9_.\-]*$")
ARG_NAME = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def _split_words(text: str) -> tuple[list[str], list[str]]:
    """Split an instruction's arguments on unquoted whitespace (quotes kept in the words). Returns (words, escapes): `escapes`
    lists every backslash escape found OUTSIDE quotes (e.g. a literal "\n" that the author meant as a newline)."""
    words: list[str] = []
    escapes: list[str] = []
    cur, quote, i = "", "", 0
    while i < len(text):
        c = text[i]
        if quote:
            cur += c
            if c == "\\" and quote == '"' and i + 1 < len(text):
                cur += text[i + 1]
                i += 1
            elif c == quote:
                quote = ""
        elif c in "\"'":
            quote = c
            cur += c
        elif c == "\\" and i + 1 < len(text):
            escapes.append("\\" + text[i + 1])
            cur += c + text[i + 1]
            i += 1
        elif c.isspace():
            if cur:
                words.append(cur)
            cur = ""
        else:
            cur += c
        i += 1
    if cur:
        words.append(cur)
    return words, escapes


def dockerfile_syntax_problems(text: str) -> list[str]:
    """Static Dockerfile syntax rules the Supervisor's builder enforces (SUPERVISOR-BUILD-GATE-2341, the 2.33.2 incident: an ENV
    block with a literal backslash-n, `Syntax error - can't find = in "\\n"`):
    - a continuation backslash is the last character of its line (no spaces or tabs after it), and a lone backslash in the
      middle of a line is not a continuation;
    - ENV / LABEL / ARG: no backslash escape sequences (backslash-n, backslash-t, ...) outside quotes;
    - ENV / LABEL: every word is key=value, except the legacy `ENV key value` form (first word without '=': exactly one key);
      ARG: every word is NAME or NAME=default."""
    probs: list[str] = []
    lines = text.splitlines()
    for n, raw in enumerate(lines, 1):
        if raw.lstrip().startswith("#"):
            continue
        if re.search(r"\\[ \t]+$", raw):
            probs.append(f"line {n}: spaces after the continuation backslash")
        if re.search(r"(?<=\s)\\(?=[ \t]+\S)", raw):
            probs.append(f"line {n}: a backslash in the middle of the line (a continuation must be the line's last character)")
    # instructions with their first line number; continuations joined (a trailing backslash with spaces still joins, as above)
    buf, start = "", 0
    instrs: list[tuple[int, str]] = []
    for n, raw in enumerate(lines, 1):
        st = raw.strip()
        if not buf and (not st or st.startswith("#")):
            continue
        if buf and st.startswith("#"):
            continue
        if not buf:
            start = n
        if re.search(r"\\[ \t]*$", raw):
            buf += re.sub(r"\\[ \t]*$", "", raw.rstrip()) + " "
            continue
        buf += raw
        instrs.append((start, buf.strip()))
        buf = ""
    if buf.strip():
        instrs.append((start, buf.strip()))
        probs.append(f"line {start}: the file ends inside a continuation")
    for n, ins in instrs:
        parts = ins.split(None, 1)
        kw, rest = parts[0].upper(), (parts[1] if len(parts) > 1 else "")
        if kw not in ("ENV", "LABEL", "ARG"):
            continue
        words, escapes = _split_words(rest)
        if escapes:
            probs.append(f"line {n}: {kw} has escape sequence(s) outside quotes: {' '.join(sorted(set(escapes)))}")
        if not words:
            probs.append(f"line {n}: {kw} without arguments")
            continue
        if kw == "ENV" and "=" not in words[0]:
            if not KV_KEY.match(words[0]) or len(words) < 2:
                probs.append(f"line {n}: legacy `ENV key value` needs one valid key and a value: {ins[:80]}")
            continue
        for w in words:
            if kw == "ARG":
                ok = ARG_NAME.match(w.split("=", 1)[0]) is not None
            else:
                key = w.split("=", 1)[0].strip("\"'")
                ok = "=" in w and KV_KEY.match(key) is not None
            if not ok:
                probs.append(f"line {n}: {kw} word {w!r} is not {'NAME[=default]' if kw == 'ARG' else 'key=value'}")
    return probs


def supervisor_build_checks(addon: Path) -> list[tuple[str, bool, str]]:
    """Static rules for the Supervisor build (fast, no Docker): the base image by tag, the HA python base per arch, the
    pip/python steps on a stage with Python, config.yaml arch = build.yaml, image labels = config.yaml."""
    res: list[tuple[str, bool, str]] = []
    df_text, by_text, cfg_text = read(addon / "Dockerfile"), read(addon / "build.yaml"), read(addon / "config.yaml")
    ins = dockerfile_instructions(df_text)
    build_from = parse_build_from(by_text)
    archs = parse_arch_list(cfg_text)
    cfg_v = find(r'^version:\s*"([^"]+)"', cfg_text)
    args: dict[str, str] = {}
    for k, a in ins:
        if k == "FROM":
            break
        if k == "ARG":
            m = re.match(r"^([A-Za-z_][A-Za-z0-9_]*)=(\S+)", a)
            if m:
                args[m.group(1)] = m.group(2).strip("'\"")
    df_default = args.get("BUILD_FROM")

    # 1. tag form everywhere: no @sha256 digest pin (the 2.31.0 failure)
    refs = ([("Dockerfile ARG BUILD_FROM", df_default)] if df_default else []) + [(f"build.yaml {k}", v) for k, v in build_from.items()]
    refs += [("Dockerfile FROM", a.split()[0]) for k, a in ins if k == "FROM" and "@" in a]
    pinned = [f"{n}={v}" for n, v in refs if v and "@" in v]
    res.append(("add-on base image by tag (no @sha256 digest pin)", bool(refs) and not pinned,
                "; ".join(pinned) + " - the Supervisor build broke on this in 2.31.0 (pip exit 127); use name:tag" if pinned
                else (", ".join(f"{n}={v}" for n, v in refs) if refs else "no BUILD_FROM in the Dockerfile and no build.yaml build_from")))

    # 2. the HA python base for each arch; the Dockerfile default is the multi-arch name of the same tag (without build.yaml a
    #    Supervisor passes no BUILD_FROM and builds FROM the default: an arch-specific default would be wrong on every other arch -
    #    review CD2-08)
    bad = []
    for a, img in build_from.items():
        m = HA_PY_BASE.match(img)
        if not m or m.group("arch") != a:
            bad.append(f"{a}: {img} (expected ghcr.io/home-assistant/{a}-base-python:<py>-alpine<ver>)")
    tags = {HA_PY_BASE.match(i).group("tag") for i in build_from.values() if HA_PY_BASE.match(i)}
    if len(tags) > 1:
        bad.append(f"arches use different python/alpine tags: {sorted(tags)}")
    multi = HA_PY_MULTI.match(df_default or "")
    if not multi:
        bad.append(f"Dockerfile ARG BUILD_FROM={df_default} is not the multi-arch HA python base (expected ghcr.io/home-assistant/base-python:"
                   f"{next(iter(tags), '<py>-alpine<ver>')}): a Supervisor that passes no BUILD_FROM builds every arch from this default")
    elif tags and {multi.group("tag")} != tags:
        bad.append(f"Dockerfile ARG BUILD_FROM={df_default} has another tag than build.yaml ({sorted(tags)})")
    res.append(("add-on base image is the HA python base for each arch", bool(build_from) and not bad,
                "; ".join(bad) if bad else ", ".join(f"{a}={i}" for a, i in build_from.items())))

    # 3. every RUN that calls pip/python runs on a stage that has Python (the HA python base, a stage built on one, or an install step)
    stages: dict[str, bool] = {}
    has_py = False
    cur: str | None = None
    offenders: list[str] = []
    nrun = 0
    for k, a in ins:
        if k == "FROM":
            words = a.split()
            img = words[0] if words else ""
            m = re.fullmatch(r"\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?", img)
            img = args.get(m.group(1), "") if m else img
            has_py = bool(HA_PY_BASE.match(img) or HA_PY_MULTI.match(img)) or stages.get(img.lower(), False)
            if len(words) >= 3 and words[1].upper() == "AS":
                stages[words[2].lower()] = has_py   # updated below as the stage installs python
                cur = words[2].lower()
            else:
                cur = None
            continue
        if k == "RUN":
            if PY_INSTALL.search(a):
                has_py = True
                if cur:
                    stages[cur] = True
            if PY_CMD.search(a):
                nrun += 1
                if not has_py:
                    offenders.append(a[:90])
    res.append(("pip/python RUN steps run on a stage with Python", not offenders and any(k == "FROM" for k, _ in ins),
                "; ".join(offenders) + " - the stage's base is not a tag-form HA python base" if offenders
                else f"{nrun} pip/python RUN step(s), each on a python stage"))

    # 4. config.yaml arch list = build.yaml build_from keys
    same = bool(archs) and sorted(archs) == sorted(build_from)
    res.append(("config.yaml arch list = build.yaml build_from", same, f"config.yaml={archs}, build.yaml={sorted(build_from)}"))

    # 6. Dockerfile syntax (the 2.33.2 incident: a literal \n in the ENV block)
    probs = dockerfile_syntax_problems(df_text) if df_text else ["no Dockerfile"]
    res.append(("Dockerfile syntax (ENV/LABEL/ARG key=value, continuations)", not probs,
                "; ".join(probs[:6]) + (f" (+{len(probs) - 6} more)" if len(probs) > 6 else "") if probs
                else f"{len(ins)} instructions; ENV/LABEL/ARG words are key=value, continuations end their lines"))

    # 5. the image labels: io.hass.version = config.yaml version, io.hass.arch = config.yaml arch list
    labels = " ".join(a for k, a in ins if k == "LABEL")
    lv = find(r'io\.hass\.version="([^"]+)"', labels)
    la = find(r'io\.hass\.arch="([^"]+)"', labels)
    larch = sorted(la.split("|")) if la else []
    ok = cfg_v is not None and lv == cfg_v and (la is None or larch == sorted(archs))
    res.append(("image LABEL version and arch = config.yaml", ok, f"LABEL io.hass.version={lv} io.hass.arch={la}; config.yaml version={cfg_v} arch={archs}"))
    return res


# BASE-IMAGE-ALPINE324-2750: the Python lock is resolved for ONE interpreter - scripts/lock_python.py PYTHON_VERSION / ALPINE_VERSION,
# written into the header of constraints.txt. A base image moved without the lock (or the lock without the base) would install
# pins chosen for another CPython; the Supervisor build would show it only on the site.
LOCK_ROW = "Python lock targets the base image's CPython and Alpine (lock_python.py, constraints.txt)"


def base_lock_check(root: Path) -> tuple[bool, str]:
    """The `<py>-alpine<ver>` tag of the Dockerfile default and build.yaml = lock_python.py's target = the constraints.txt header."""
    addon = root / "smplwise_vms"
    tags: set[str] = set()
    for img in parse_build_from(read(addon / "build.yaml")).values():
        m = HA_PY_BASE.match(img)
        if m:
            tags.add(m.group("tag"))
    for k, a in dockerfile_instructions(read(addon / "Dockerfile")):
        if k == "FROM":
            break
        arg = re.match(r"^BUILD_FROM=(\S+)", a) if k == "ARG" else None
        multi = HA_PY_MULTI.match(arg.group(1).strip("'\"")) if arg else None
        if multi:
            tags.add(multi.group("tag"))
    if len(tags) != 1:
        return False, f"the Dockerfile default and build.yaml name no single HA python base tag: {sorted(tags) or 'none'}"
    tag = next(iter(tags))
    py, alpine = tag.split("-alpine", 1)
    lock = read(root / "scripts" / "lock_python.py")
    lock_py, lock_alpine = find(r'^PYTHON_VERSION\s*=\s*"([^"]+)"', lock), find(r'^ALPINE_VERSION\s*=\s*"([^"]+)"', lock)
    head = re.search(r"CPython (\d+\.\d+) on Alpine (\d+\.\d+)", read(addon / "backend" / "constraints.txt"))
    hdr_py, hdr_alpine = (head.group(1), head.group(2)) if head else (None, None)
    bad = [f"{name} {got or 'missing'}" for name, got, want in (
        ("lock_python.py PYTHON_VERSION", lock_py, py), ("lock_python.py ALPINE_VERSION", lock_alpine, alpine),
        ("constraints.txt header CPython", hdr_py, py), ("constraints.txt header Alpine", hdr_alpine, alpine)) if got != want]
    if bad:
        return False, f"base {tag}, but " + ", ".join(bad) + " (regenerate the lock: scripts/lock_python.py --write)"
    return True, f"base {tag} = lock_python.py {lock_py} / {lock_alpine} = constraints.txt header"


# REVIEW-2630 L8 (WISKEY-BUNDLE-2631): the Supervisor builds the add-on from the tracked smplwise_vms tree (a checkout of the tag, or the
# `addon` branch refreshed from it); a COPY whose source is not in that tree stops the build on every site that updates.
ADDON_DIR = "smplwise_vms"
COPY_ROW = "every Dockerfile COPY source is in the add-on tree (tracked, not docker-ignored)"


def dockerignore_rules(text: str) -> list[tuple[bool, re.Pattern[str]]]:
    """The rules of a .dockerignore as [(negated, regex)] in file order - the last rule that matches decides (Docker's rule). `**`
    spans folders, `*` and `?` stay inside one; a rule that matches a folder also matches everything under it."""
    rules: list[tuple[bool, re.Pattern[str]]] = []
    for raw in text.splitlines():
        s = raw.strip()
        if not s or s.startswith("#"):
            continue
        neg = s.startswith("!")
        s = (s[1:].strip() if neg else s).strip("/")
        if s.startswith("./"):
            s = s[2:]
        rx, i = "", 0
        while i < len(s):
            if s.startswith("**/", i):
                rx, i = rx + "(?:.*/)?", i + 3
            elif s.startswith("**", i):
                rx, i = rx + ".*", i + 2
            elif s[i] == "*":
                rx, i = rx + "[^/]*", i + 1
            elif s[i] == "?":
                rx, i = rx + "[^/]", i + 1
            else:
                rx, i = rx + re.escape(s[i]), i + 1
        rules.append((neg, re.compile(rx + r"(?:/.*)?\Z")))
    return rules


def docker_ignored(rel: str, rules: list[tuple[bool, re.Pattern[str]]]) -> bool:
    ignored = False
    for neg, rx in rules:
        if rx.match(rel):
            ignored = not neg
    return ignored


def copy_sources(dockerfile_text: str) -> list[str]:
    """The build-context sources of every COPY / ADD in order (a `--from=` stage copy left out, flags dropped, the JSON form read)."""
    out: list[str] = []
    for kw, args in dockerfile_instructions(dockerfile_text):
        if kw not in ("COPY", "ADD"):
            continue
        words = args.split()
        if any(w.startswith("--from=") for w in words):
            continue
        rest = " ".join(w for w in words if not w.startswith("--"))
        if rest.startswith("["):
            try:
                words = [str(w) for w in json.loads(rest)]
            except ValueError:
                words = rest.split()
        else:
            words = rest.split()
        out.extend(words[:-1])
    return out


def _git_out(root: Path, *args: str) -> str | None:
    try:
        res = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, encoding="utf-8", timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    return res.stdout if res.returncode == 0 else None


def _is_checkout(root: Path) -> bool:
    top = _git_out(root, "rev-parse", "--show-toplevel")
    try:
        return top is not None and Path(top.strip()).resolve() == root.resolve()
    except OSError:
        return False


def dockerfile_copy_sources_check(root: Path, ref: str | None = None) -> tuple[bool, str]:
    """REVIEW-2630 L8: every COPY / ADD source of smplwise_vms/Dockerfile is in the add-on tree that is really built - present, TRACKED in
    git (a tag and the addon-branch refresh carry only tracked files: an empty or untracked folder is not there and the Supervisor build
    stops at that COPY), and not wholly excluded by smplwise_vms/.dockerignore. `ref` (e.g. `origin/addon` right after its refresh): that
    commit's own Dockerfile, .dockerignore and file list instead of this checkout. Not a git checkout (a test's tree): the files on disk."""
    addon = root / ADDON_DIR
    if ref is not None:
        df_text = _git_out(root, "show", f"{ref}:{ADDON_DIR}/Dockerfile")
        if df_text is None:
            return False, f"{ref}: no {ADDON_DIR}/Dockerfile there (or not a git checkout)"
        ignore_text = _git_out(root, "show", f"{ref}:{ADDON_DIR}/.dockerignore") or ""
        listing = _git_out(root, "ls-tree", "-r", "--name-only", ref, "--", f"{ADDON_DIR}/")
        where = f"tracked at {ref}"
    else:
        df_text, ignore_text = read(addon / "Dockerfile"), read(addon / ".dockerignore")
        listing = _git_out(root, "ls-files", "--", f"{ADDON_DIR}/") if _is_checkout(root) else None
        where = "tracked in git" if listing is not None else "on disk (not a git checkout)"
    if not df_text:
        return False, "no Dockerfile"
    if listing is not None:
        files = [p[len(ADDON_DIR) + 1:] for p in listing.splitlines() if p.startswith(ADDON_DIR + "/")]
        if ref is None:
            files = [f for f in files if (addon / f).exists()]  # tracked AND present: a deleted file is not built
    else:
        files = [p.relative_to(addon).as_posix() for p in addon.rglob("*") if p.is_file()] if addon.is_dir() else []
    rules = dockerignore_rules(ignore_text)
    built = [f for f in files if not docker_ignored(f, rules)]
    sources = copy_sources(df_text)
    if not sources:
        return True, "the Dockerfile copies nothing from the build context"
    missing = []
    for src in sources:
        s = src[2:] if src.startswith("./") else src
        s = s.strip("/")
        if any(c in s for c in "*?["):
            rx = dockerignore_rules(s)[0][1]
            hit = any(rx.match(f) for f in built)
        else:
            hit = any(f == s or f.startswith(s + "/") for f in built) if s else bool(built)
        if not hit:
            missing.append(src)
    if missing:
        return False, (f"{len(missing)} of {len(sources)} COPY source(s) not in the add-on tree ({where}, after .dockerignore): "
                       + ", ".join(missing) + " - the Supervisor build would stop at that COPY")
    return True, f"{len(sources)} COPY source(s), each {where}: " + ", ".join(sources)


def git_tags(root: Path) -> list[str]:
    try:
        out = subprocess.run(["git", "tag", "--list"], cwd=root, capture_output=True, text=True, timeout=20)
        return [t.strip() for t in out.stdout.splitlines() if t.strip()]
    except (OSError, subprocess.SubprocessError):
        return []


def shipped_source_maps(addon: Path) -> list[str]:
    """CR-BUILD-GUARDS-2438 (review 07:F7, owner Q-CODE-3 a): debug maps stay on the runner (npm run build:addon moves them to
    ~/smplwise-results/sourcemaps/<version>/). Any `.map` in www / www-public / www-resident, or a JS/CSS file still pointing at one, is
    a finding (TENANTS-PAGE-2690: the residents' page is shipped too)."""
    bad: list[str] = []
    for folder in ("www", "www-public", "www-resident"):
        d = addon / folder
        if not d.is_dir():
            continue
        for p in sorted(d.rglob("*")):
            if not p.is_file():
                continue
            rel = p.relative_to(addon).as_posix()
            if p.suffix == ".map":
                bad.append(rel)
            elif p.suffix in (".js", ".css"):
                with p.open("rb") as fh:   # the comment is the file's last line: read the tail only
                    fh.seek(max(0, p.stat().st_size - 512))
                    if b"sourceMappingURL=" in fh.read():
                        bad.append(rel + " (sourceMappingURL comment)")
    return bad


def resident_bundle_present(addon: Path) -> bool:
    """TENANTS-PAGE-2690 (security review L5): the residents' page built into the add-on - www-resident/index.html and the page's
    entry script (vite.resident.config.ts names it assets/resident-<hash>.js). The tracked README placeholder alone is not a build: the
    gate would serve its short fallback page. Whether the build is of THIS source is the build stamp's check (its inputs list the
    page's entry and config; its sources are under frontend/src)."""
    res = addon / "www-resident"
    return (res / "index.html").is_file() and (res / "assets").is_dir() and any((res / "assets").glob("resident-*.js"))


_RATCHET_CACHE: dict[str, dict[str, Any]] = {}


SHELL_RE = r"""["'`]arx-shell-(\d+\.\d+\.\d+[0-9A-Za-z.+-]*)["'`]"""


def shipped_bundle_version(addon: Path, cfg_v: str | None, released: bool) -> dict[str, Any]:
    """GATE-HARDEN-2520 (TR-04): is the committed add-on bundle (smplwise_vms/www, made by `npm run build:addon` in the
    "release: X - rebuilt UI" commit) the build of THIS version? vite.config.ts names the service worker's shell cache after
    config.yaml's version (`arx-shell-<version>`, CR-008 P3), so www/arx-sw.js carries it. `released` = the CHANGELOG head is
    this version (the DRAFT mark removed at release prep): then a mismatch fails; before that (a train branch ahead of its release
    rebuild) it is a warning. Returns {ok, warn, detail, shell}."""
    sw = addon / "www" / "arx-sw.js"
    shell = find(SHELL_RE, read(sw))
    if cfg_v and shell == cfg_v:
        return {"ok": True, "warn": False, "detail": f"www/arx-sw.js arx-shell-{shell} = config.yaml {cfg_v}", "shell": shell}
    what = (f"www/arx-sw.js carries arx-shell-{shell}" if shell else
            ("www/arx-sw.js is missing" if not sw.exists() else "www/arx-sw.js has no arx-shell-<version> cache name"))
    fix = "rebuild the shipped UI (cd frontend && npm run build:addon) in the release commit"
    if not released:
        return {"ok": True, "warn": True, "shell": shell,
                "detail": f"WARNING (not the release yet: the CHANGELOG head is still a DRAFT): {what}, config.yaml says {cfg_v}; {fix}"}
    return {"ok": False, "warn": False, "shell": shell, "detail": f"{what}, config.yaml says {cfg_v}: the add-on would ship an old UI; {fix}"}


# GATE-TRUST-2540 (TR-04 remainder): the build stamp. The digest is the one frontend/scripts/build-stamp.mjs writes (same algorithm).
STAMP_REQUIRED_FROM = (2, 54, 0)       # the first release built with the stamp; before it a missing stamp is only a warning
STAMP_INPUTS_FILE = Path("frontend") / "scripts" / "build-stamp-inputs.json"


def stamp_input_paths(root: Path) -> list[str]:
    doc = json.loads(read(root / STAMP_INPUTS_FILE) or "{}")
    paths = doc.get("paths") if isinstance(doc, dict) else None
    return [str(x) for x in paths] if isinstance(paths, list) else []


def inputs_digest(root: Path, paths: list[str]) -> dict[str, Any] | None:
    """{digest, files} of the build inputs under `root` (see build-stamp.mjs: the tracked + untracked-not-ignored files under `paths`,
    sorted by their UTF-8 bytes, each `<path> NUL <sha256 of the bytes with CRLF -> LF> LF`, sha256 of it all). None when git fails."""
    if not paths:
        return None
    try:
        r = subprocess.run(["git", "-C", str(root), "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", *paths],
                           capture_output=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0:
        return None
    names = sorted({n for n in r.stdout.decode("utf-8", "replace").split("\0") if n}, key=lambda n: n.encode("utf-8"))
    h = hashlib.sha256()
    for n in names:
        try:
            hexd = hashlib.sha256((root / n).read_bytes().replace(b"\r\n", b"\n")).hexdigest()
        except OSError:
            hexd = "<missing>"
        h.update(f"{n}\0{hexd}\n".encode("utf-8"))
    return {"digest": h.hexdigest(), "files": len(names)}


def shipped_build_stamp(root: Path, cfg_v: str | None, released: bool) -> dict[str, Any]:
    """GATE-TRUST-2540 (TR-04 remainder): was the committed bundle (smplwise_vms/www) built from the frontend sources of THIS checkout?
    www/build-stamp.json (npm run build:addon, last step) carries the digest of the build inputs; it is recomputed here. Returns
    {ok, warn, detail}. A mismatch or a missing stamp fails once the CHANGELOG head is the release (`released`) and the version is
    STAMP_REQUIRED_FROM or newer; before that it is a warning (a train ahead of its release rebuild, or a bundle built before the
    stamp existed)."""
    sp = root / "smplwise_vms" / "www" / "build-stamp.json"
    fix = "rebuild the shipped UI (cd frontend && npm run build:addon) from this tree and commit it"
    as_t = tuple(int(x) for x in re.findall(r"\d+", cfg_v or "")[:3])
    required = released and as_t >= STAMP_REQUIRED_FROM

    def verdict(ok: bool, what: str) -> dict[str, Any]:
        if ok:
            return {"ok": True, "warn": False, "detail": what}
        if not required:
            why = "not the release yet: the CHANGELOG head is still a DRAFT" if not released else \
                f"required from {'.'.join(map(str, STAMP_REQUIRED_FROM))}"
            return {"ok": True, "warn": True, "detail": f"WARNING ({why}): {what}; {fix}"}
        return {"ok": False, "warn": False, "detail": f"{what}: the add-on would ship a UI that is not the build of this source; {fix}"}

    try:
        stamp = json.loads(sp.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return verdict(False, "www/build-stamp.json is missing (a bundle built by hand, before GATE-TRUST-2540, or a build that stopped half way)")
    except (OSError, ValueError) as exc:
        return verdict(False, f"www/build-stamp.json is unreadable ({exc.__class__.__name__})")
    if not isinstance(stamp, dict):
        return verdict(False, "www/build-stamp.json is not an object")
    paths = stamp_input_paths(root) or [str(x) for x in stamp.get("inputs") or []]
    now = inputs_digest(root, paths)
    if now is None:
        return verdict(False, "the build inputs could not be hashed on this checkout (git ls-files failed)")
    if stamp.get("version") != cfg_v:
        return verdict(False, f"www/build-stamp.json says version {stamp.get('version')}, config.yaml says {cfg_v}")
    if stamp.get("inputs_sha256") != now["digest"]:
        changed = ""
        src = str(stamp.get("source_commit") or "")
        if re.fullmatch(r"[0-9a-f]{7,40}", src):
            try:
                d = subprocess.run(["git", "-C", str(root), "diff", "--name-only", src, "--", *paths], capture_output=True, text=True, timeout=60)
                names = [x for x in d.stdout.splitlines() if x.strip()] if d.returncode == 0 else []
                changed = f"; changed since the build commit {src[:9]}: " + (", ".join(names[:6]) + (" ..." if len(names) > 6 else "") if names else "none committed (an uncommitted or untracked input at build time)")
            except (OSError, subprocess.SubprocessError):
                pass
        return verdict(False, f"the frontend sources differ from the ones www was built from (stamp {str(stamp.get('inputs_sha256'))[:12]} over "
                              f"{stamp.get('files')} files, this checkout {now['digest'][:12]} over {now['files']}){changed}")
    return verdict(True, f"www/build-stamp.json = this checkout's build inputs ({now['files']} files, sha256 {now['digest'][:12]}..., version {cfg_v})")


def design_ratchet(root: Path) -> dict[str, Any]:
    """CR-BUILD-GUARDS-2438 (owner Q-CODE-4 a): scripts/design_ratchet.py of the checkout under test; blocking only when a count
    went up. Cached per root (run_checks + main in one process scan once)."""
    key = str(root.resolve())
    if key not in _RATCHET_CACHE:
        mod = root / "scripts" / "design_ratchet.py"
        if not mod.exists():
            mod = Path(__file__).resolve().parent / "design_ratchet.py"
        import importlib.util
        spec = importlib.util.spec_from_file_location("design_ratchet", mod)
        dr = importlib.util.module_from_spec(spec)  # type: ignore[arg-type]
        spec.loader.exec_module(dr)  # type: ignore[union-attr]
        _RATCHET_CACHE[key] = dr.check(root)
    return _RATCHET_CACHE[key]


def downgrade_safety(root: Path, version: str | None) -> dict[str, Any]:
    """PILOT-ROLLBACK-2550: scripts/migration_downgrade_check.py of the checkout under test (this script's copy when the checkout has none)."""
    mod = root / "scripts" / "migration_downgrade_check.py"
    if not mod.exists():
        mod = Path(__file__).resolve().parent / "migration_downgrade_check.py"
    import importlib.util
    spec = importlib.util.spec_from_file_location("migration_downgrade_check", mod)
    md = importlib.util.module_from_spec(spec)  # type: ignore[arg-type]
    sys.modules[spec.name] = md  # type: ignore[union-attr]  # its dataclasses look their module up while being defined
    spec.loader.exec_module(md)  # type: ignore[union-attr]
    return md.release_check(root, version)


# GATE-NIGHTLY-2560 (TR-03): a green nightly / full gate at this head or an ancestor, within limits.
GREEN_MAX_AGE_DAYS = 7
GREEN_MAX_COMMITS = 150


def _git(root: Path, *args: str) -> subprocess.CompletedProcess | None:
    try:
        return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, timeout=30, check=False)
    except (OSError, subprocess.SubprocessError):
        return None


def results_dirs(env: dict[str, str] | None = None) -> list[Path]:
    """The directories whose gate_<branch>_<sha>.json reports count: ~/smplwise-results and its nightly/ (SW_RESULTS_DIR replaces the first)."""
    env = os.environ if env is None else env
    base = Path(env["SW_RESULTS_DIR"]) if env.get("SW_RESULTS_DIR") else Path.home() / "smplwise-results"
    return [d for d in (base, base / "nightly") if d.is_dir()]


def _parse_time(text: Any) -> float | None:
    """The report's ISO time with its offset (+0000) as epoch seconds."""
    from datetime import datetime
    try:
        return datetime.strptime(str(text), "%Y-%m-%dT%H:%M:%S%z").timestamp() if text else None
    except ValueError:
        return None


def _is_full_run(doc: dict[str, Any]) -> bool:
    """CD-01: a FULL run that really ran the backend; a diff selection (selection.reduced) or a targeted re-run never counts
    (same test as scripts/gate/gate_budget.py mode_of and gate_entry.full_run_completed)."""
    if (doc.get("selection") or {}).get("reduced"):
        return False
    backend = (doc.get("counts") or {}).get("backend") or {}
    return isinstance(backend, dict) and (backend.get("pass") or 0) > 0


def load_green_reports(dirs: list[Path]) -> list[dict[str, Any]]:
    """Every engine report with a commit and a verdict (summaries *.md and the *.checkpoint/.engine/.lint side files are skipped)."""
    out: list[dict[str, Any]] = []
    for d in dirs:
        for f in sorted(d.glob("gate_*_*.json")):
            if f.name.count(".") != 1:
                continue
            try:
                r = json.loads(f.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if isinstance(r, dict) and r.get("sha") and r.get("verdict"):
                out.append({"file": f.name, "branch": r.get("branch"), "sha": str(r["sha"]), "tier": r.get("tier"),
                            "verdict": str(r["verdict"]).lower(), "finished": _parse_time(r.get("finished")),
                            "full": _is_full_run(r)})
    return out


def green_gate_check(root: Path, require: bool = False, dirs: list[Path] | None = None, now: float | None = None,
                     max_age_days: int = GREEN_MAX_AGE_DAYS, max_commits: int = GREEN_MAX_COMMITS,
                     accept_no_results: str | None = None) -> dict[str, Any]:
    """{"ok", "warn", "detail"}: without results or git: NOT_CHECKED (a warning), but a FAILURE when `require` unless
    `accept_no_results` (an explicit reason, printed) is given (CD-01); a match is ok; no match is a warning, or a failure when `require`.
    Only a FULL tier-L report counts (not a diff selection)."""
    def unchecked(why: str) -> dict[str, Any]:
        if not require:
            return {"ok": True, "warn": True, "detail": f"NOT_CHECKED: {why}"}
        if accept_no_results and accept_no_results.strip():
            return {"ok": True, "warn": True, "detail": f"NOT_CHECKED: {why}; ACCEPTED, reason given: {accept_no_results.strip()}"}
        return {"ok": False, "warn": False, "detail": f"NOT_CHECKED: {why}; required at --tag (run on the runner, or pass --accept-no-results \"<reason>\")"}

    head = _git(root, "rev-parse", "HEAD")
    if head is None or head.returncode != 0:
        return unchecked("not a git checkout, the head commit is unknown")
    head_sha = head.stdout.strip()
    dirs = results_dirs() if dirs is None else dirs
    if not dirs:
        return unchecked("no ~/smplwise-results here (run this on the runner before tagging)")
    reports = load_green_reports(dirs)
    now = time.time() if now is None else now
    why: list[str] = []
    best: tuple[int, str] | None = None
    for r in reports:
        if r["verdict"] != "pass" or r["tier"] != "L":
            continue
        if not r["full"]:
            why.append(f"{r['sha']} is a diff selection / targeted run, not a full gate")
            continue
        if r["finished"] is None or now - r["finished"] > max_age_days * 86400 or r["finished"] - now > 86400:
            why.append(f"{r['sha']} too old or undated")
            continue
        full = _git(root, "rev-parse", "--verify", "--quiet", f"{r['sha']}^{{commit}}")
        if full is None or full.returncode != 0:
            why.append(f"{r['sha']} not in this checkout")
            continue
        sha = full.stdout.strip()
        anc = _git(root, "merge-base", "--is-ancestor", sha, head_sha)
        if anc is None or anc.returncode != 0:
            why.append(f"{r['sha']} not an ancestor of HEAD")
            continue
        cnt = _git(root, "rev-list", "--count", f"{sha}..{head_sha}")
        behind = int(cnt.stdout.strip()) if cnt is not None and cnt.returncode == 0 and cnt.stdout.strip().isdigit() else None
        if behind is None or behind > max_commits:
            why.append(f"{r['sha']} is {behind} commits behind HEAD (limit {max_commits})")
            continue
        if best is None or behind < best[0]:
            best = (behind, f"{r['branch']} @ {r['sha']} ({'HEAD' if behind == 0 else f'{behind} commits behind HEAD'}, {r['file']})")
    if best:
        return {"ok": True, "warn": False, "detail": f"green tier-L report: {best[1]}"}
    detail = (f"no green tier-L report at HEAD {head_sha[:9]} or an ancestor within {max_age_days} days / {max_commits} commits "
              f"({len(reports)} report(s) read" + (f"; e.g. {why[0]}" if why else "") + ")")
    if require:
        return {"ok": False, "warn": False, "detail": detail}
    return {"ok": True, "warn": True, "detail": detail + " - required at --tag"}


def run_checks(root: Path, require_green: bool = False, green_dirs: list[Path] | None = None,
               green_max_age_days: int = GREEN_MAX_AGE_DAYS, green_max_commits: int = GREEN_MAX_COMMITS,
               accept_no_results: str | None = None) -> dict[str, Any]:
    addon = root / "smplwise_vms"
    checks: list[dict[str, Any]] = []

    def check(name: str, ok: bool, detail: str, warn: bool = False) -> None:
        checks.append({"name": name, "ok": bool(ok), "detail": detail, **({"warn": True} if warn else {})})

    cfg_v = find(r'^version:\s*"([^"]+)"', read(addon / "config.yaml"))
    docker_v = find(r'io\.hass\.version="([^"]+)"', read(addon / "Dockerfile"))
    py_v = find(r'^__version__\s*=\s*"([^"]+)"', read(addon / "backend" / "smplwise" / "__init__.py"))
    ch_v = changelog_head(read(addon / "CHANGELOG.md"))
    inv_v = find(r"^Version (\d+\.\d+\.\d+)", read(root / "contracts" / "API_INVENTORY.md"))
    versions = {"config.yaml": cfg_v, "Dockerfile": docker_v, "__init__.py": py_v, "CHANGELOG head": ch_v, "API inventory": inv_v}
    same = cfg_v is not None and all(v == cfg_v for v in versions.values())
    check("one version everywhere", same, ", ".join(f"{k}={v}" for k, v in versions.items()))

    b1 = root / "custom_components" / "smplwise_bridge"
    b2 = addon / "integration" / "smplwise_bridge"
    ident, diffs = dir_identical(b1, b2)
    check("bridge integration copies identical", ident, "identical" if ident else "; ".join(diffs[:6]))
    man_v = None
    try:
        man_v = json.loads(read(b1 / "manifest.json")).get("version")
    except ValueError:
        pass
    const_v = find(r'^VERSION\s*=\s*"([^"]+)"', read(b1 / "const.py"))
    check("bridge version consistent (manifest = const)", bool(man_v) and man_v == const_v, f"manifest={man_v}, const={const_v}")

    # the bridge must be at least the version the add-on needs for its newest allow-listed services (ha_bridge.BRIDGE_EQUIPMENT_REQUIRED, bridge 0.8.0)
    req_v = find(r'^BRIDGE_EQUIPMENT_REQUIRED\s*=\s*"([^"]+)"', read(addon / "backend" / "smplwise" / "services" / "ha_bridge.py"))
    as_t = lambda v: tuple(int(x) for x in re.findall(r"\d+", v or ""))  # noqa: E731
    check("bridge version covers the equipment-card allow-list", bool(man_v and req_v) and as_t(man_v) >= as_t(req_v), f"bridge={man_v}, required by the add-on={req_v}")

    mig = sorted(p.name for p in (addon / "backend" / "smplwise" / "migrations").glob("*.sql"))
    nums = [int(n[:4]) for n in mig if n[:4].isdigit()]
    contiguous = nums == list(range(1, len(nums) + 1)) and bool(nums)
    check("migrations contiguous", contiguous, f"{len(mig)} files, last {mig[-1] if mig else '—'}")
    # PILOT-ROLLBACK-2550 (T036): installing the previous release on this release's database must work - every migration added
    # since the previous release tag is backward-compatible or carries a `Rollback:` note (scripts/migration_downgrade_check.py)
    down = downgrade_safety(root, cfg_v)
    check("migrations downgrade-safe since the previous release", down["ok"], down["detail"])

    www = addon / "www"
    built = (www / "index.html").exists() and any((www / "assets").glob("index-*.js")) if (www / "assets").exists() else False
    check("built UI present in the add-on (www)", built, str(www))
    # CR-038 S4: the handler page's own bundle (the Dockerfile copies it; npm run build:addon builds it next to www)
    pub = addon / "www-public"
    pub_built = (pub / "index.html").exists() and any((pub / "assets").glob("public-ticket-*.js")) if (pub / "assets").exists() else False
    check("handler page bundle present in the add-on (www-public)", pub_built, str(pub))
    # TENANTS-PAGE-2690: the residents' page's own bundle (the Dockerfile copies it; npm run build:addon builds it next to www-public)
    check("residents' page bundle present in the add-on (www-resident)", resident_bundle_present(addon),
          str(addon / "www-resident") + ("" if resident_bundle_present(addon) else " - only the placeholder: run npm run build:addon and commit it"))
    bundle = shipped_bundle_version(addon, cfg_v, released=ch_v is not None and ch_v == cfg_v)
    check("shipped UI bundle built for this version (www/arx-sw.js shell cache)", bundle["ok"], bundle["detail"], warn=bundle["warn"])
    stamp = shipped_build_stamp(root, cfg_v, released=ch_v is not None and ch_v == cfg_v)
    check("shipped UI bundle built from these sources (www/build-stamp.json)", stamp["ok"], stamp["detail"], warn=stamp["warn"])
    maps = shipped_source_maps(addon)
    check("no debug source map shipped in the add-on (www, www-public, www-resident)", not maps,
          "none" if not maps else f"{len(maps)}: " + ", ".join(maps[:4]) + (" ..." if len(maps) > 4 else "") + " (run npm run build:addon: it moves them out)")
    dr = design_ratchet(root)
    where = "; ".join(f"{m}: {it['file']} {it['base']}->{it['now']}" for m, items in dr.get("where", {}).items() for it in items[:5])
    check("design-debt ratchet (no count above scripts/design_ratchet_baseline.json)", dr["ok"], dr["detail"] + (f" [{where}]" if where else ""))

    # the bundled release APK (owner decision 2026-10-06): optional; when staged it must be valid, and no APK or signing key may be tracked
    dl = addon / "downloads"
    apk, side = dl / "SmplWiseArx.apk", dl / "SmplWiseArx.apk.json"
    if apk.exists() or side.exists():
        ok, detail = False, "APK and sidecar must both exist and be readable (run scripts/stage_apk.py)"
        try:
            meta = json.loads(side.read_text(encoding="utf-8"))
            digest = hashlib.sha256(apk.read_bytes()).hexdigest()
            ok = (meta.get("applicationId") == "com.smplwise.arx.app" and bool(meta.get("version"))
                  and meta.get("sha256", digest) == digest and 0 < apk.stat().st_size <= 200 * 1024 * 1024)
            detail = f"version {meta.get('version')}, sha256 {digest[:12]}..., {apk.stat().st_size} bytes" if ok else "sidecar/file mismatch (run scripts/stage_apk.py)"
        except (OSError, ValueError, AttributeError):
            pass
        check("bundled APK staged and valid", ok, detail)
    else:
        check("bundled APK staged and valid", True, "none staged: the login offer stays off unless an administrator saves a download address")
    resident_ok, detail = resident_package_check(dl)   # TENANTS-RESIDENT-KEY-2730: the residents' app package, when one is placed
    check("residents' app package: none, or signed with the recorded key", resident_ok, detail)
    try:
        tracked = subprocess.run(["git", "-C", str(root), "ls-files", "*.apk", "*.aab", "*.jks", "*.keystore", "*.p12", "*.pfx", "smplwise_vms/downloads"],
                                 capture_output=True, text=True, timeout=20).stdout.split()
    except (OSError, subprocess.SubprocessError):
        tracked = []
    bad = forbidden_tracked(tracked, resident_ok)
    check("no APK or signing key tracked in git", not bad, ", ".join(bad) if bad else "none")
    # WISKEY-PKG-2590 / WISKEY-BUNDLE-2631 (owner decision 11.12): a WisKey package may be tracked ONLY in the bundle slot
    # smplwise_vms/wiskey_bundled/ (the retired smplwise_vms/vendor/ holds nothing), and the slot holds nothing that does not verify
    try:
        tracked_wk = subprocess.run(["git", "-C", str(root), "ls-files", "smplwise_vms/vendor", "*wiskey-ha-*.zip", "*wiskey-package.sig",
                                     "*wiskey-package.json"], capture_output=True, text=True, timeout=20).stdout.split()
    except (OSError, subprocess.SubprocessError):
        tracked_wk = []
    bad_vendor = sorted({t for t in tracked_wk if not t.startswith(f"{BUNDLE_SLOT}/")})
    check("no WisKey package tracked outside the bundle slot", not bad_vendor, ", ".join(bad_vendor[:4]) if bad_vendor else "none")
    ok, detail = wiskey_bundle_check(root, cfg_v)
    check("WisKey bundle slot: empty, or one verified signed stable package", ok, detail)

    for name, ok, detail in supervisor_build_checks(addon):   # SUPERVISOR-BUILD-GATE-2341 (the 2.31.0 digest pin)
        check(name, ok, detail)
    ok, detail = base_lock_check(root)   # BASE-IMAGE-ALPINE324-2750: the lock follows the base image
    check(LOCK_ROW, ok, detail)
    ok, detail = dockerfile_copy_sources_check(root)   # REVIEW-2630 L8: no COPY of a folder the built tree does not carry
    check(COPY_ROW, ok, detail)

    pkg = root / "docs" / "release" / "RELEASE_PACKAGE_V1.md"
    check("release package document present", pkg.exists(), str(pkg))
    limits = [root / "docs" / "operations" / "RESOURCE_BUDGET.md", root / "docs" / "operations" / "LIVE_REVIEW_2026-09-17_HE.md", addon / "DOCS.md"]
    check("known-limits sources present", all(p.exists() for p in limits), ", ".join(p.name for p in limits))

    tags = git_tags(root)
    tag = f"v{cfg_v}" if cfg_v else None
    check("git tag for this version", tag in tags if tag else False, f"{tag} {'exists' if tag in tags else 'not yet (created after the owner approves)'}")
    gg = green_gate_check(root, require_green, green_dirs, None, green_max_age_days, green_max_commits, accept_no_results)
    check("green nightly or full gate at this head or an ancestor (TR-03)", gg["ok"], gg["detail"], warn=gg["warn"])
    tests = root / "smplwise_vms" / "backend" / "tests"
    check("backend tests present", tests.is_dir() and len(list(tests.glob("test_*.py"))) > 30, f"{len(list(tests.glob('test_*.py')))} test files")

    required_ok = all(c["ok"] for c in checks if c["name"] != "git tag for this version")
    return {"version": cfg_v, "checks": checks, "ok": required_ok, "tag": tag, "tag_exists": tag in tags if tag else False}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[1]))
    ap.add_argument("--json", help="write the checklist as JSON here")
    ap.add_argument("--tag", action="store_true", help="print the tag commands to run after approval")
    ap.add_argument("--require-green", action="store_true", help="fail when no green tier-L nightly/gate report covers HEAD (implied by --tag)")
    ap.add_argument("--accept-no-results", metavar="REASON", help="with --tag/--require-green and no results directory: accept that the green gate cannot be checked here, for this stated reason (printed)")
    ap.add_argument("--green-max-age-days", type=int, default=GREEN_MAX_AGE_DAYS)
    ap.add_argument("--green-max-commits", type=int, default=GREEN_MAX_COMMITS)
    ap.add_argument("--addon-ref", metavar="REF", help="only check that every Dockerfile COPY source is in the add-on tree of this "
                    "commit (e.g. origin/addon right after the addon-branch refresh); exit 1 when one is missing")
    args = ap.parse_args(argv)
    root = Path(args.root)
    if args.addon_ref:
        ok, detail = dockerfile_copy_sources_check(root, args.addon_ref)
        print(f"  [{'ok' if ok else 'FAIL'}] {COPY_ROW} ({args.addon_ref}): {detail}")
        return 0 if ok else 1
    res = run_checks(root, args.require_green or args.tag, None, args.green_max_age_days, args.green_max_commits, args.accept_no_results)
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
    except AttributeError:
        pass
    print(f"Release check — SmplWise Arx {res['version']}")
    for c in res["checks"]:
        print(f"  [{('WARN' if c.get('warn') else 'ok') if c['ok'] else 'FAIL'}] {c['name']}: {c['detail']}")
    print("RESULT:", "ready for the owner's approval" if res["ok"] else "NOT ready")
    if args.tag and res["tag"]:
        print(f"\nAfter approval:\n  git tag -a {res['tag']} -m \"SmplWise Arx {res['version']} — approved release\"\n  git push origin {res['tag']}")
    if args.json:
        Path(args.json).write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if res["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
