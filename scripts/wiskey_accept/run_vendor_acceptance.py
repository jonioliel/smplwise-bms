#!/usr/bin/env python3
"""Run a vendor's delivered Home Assistant acceptance suite on the Arx Linux test runner (WISKEY-HA-ACCEPT-2600).

Replaces the vendor's GitHub Actions job: no GitHub Actions, no paid runs. Generic and stdlib-only; nothing vendor-specific
lives in this file (the vendor code, packages and keys stay in private folders, never in this repository).

Input: ONE delivery folder (flat, regular files only) plus the INBOX.md that announced it:
  CHECKSUMS.sha256          sha256 of every other file in the folder (sha256sum format). sha256(CHECKSUMS.sha256) is the
                            4th field of the delivery's INBOX line.
  SOURCE.bundle | SOURCE.tar | SOURCE.tar.gz
                            git bundle of the commit (prerequisites allowed with --base-repo), or a tar of a checkout that
                            contains its .git directory.
  SOURCE_COMMIT.txt         the full commit hash.          SOURCE_REF.txt (optional) the bundle ref of that commit.
  run_ha_acceptance.sh      the one entry point: bash run_ha_acceptance.sh SOURCE_CHECKOUT ARX_GIT EVIDENCE_DIR [PYTHON]
  requirements-ha.lock.txt  the locked requirements (name==version lines only).  requirements-build.lock.txt (optional).
  HA_WORKFLOW.sha256        "<sha256>  <path of the workflow file in the tree>". Any further *_WORKFLOW.sha256 too.
  HA_WORKFLOW.yml           (optional) a copy of the workflow; must hash to the same value.

What it does (each step refuses anything malformed; it never edits a delivered file):
  1. verify the folder, CHECKSUMS.sha256 and the INBOX line (sha256, commit, named source sha256);
  2. unpack the source into a FRESH directory, check HEAD == SOURCE_COMMIT and `git status --porcelain` is empty;
  3. verify the workflow file(s) in the tree against the declared sha256 and compare the workflow job's commands and env with
     run_ha_acceptance.sh (advisory: a mismatch makes the verdict REVIEW, never PASS);
  4. (Linux) refuse to start while a release gate or Playwright runs (--allow-busy overrides);
  5. phase 1, network on: `pip download` of the locked requirements into the shared wheelhouse (no vendor code runs);
  6. phase 2, network off except TCP ports >= 1024: run_ha_acceptance.sh from a read-only copy of the delivery, isolated
     (--isolation landlock: systemd-run --user with MemoryMax/RuntimeMaxSec + sandbox_exec.py; --isolation system-user:
     sudo systemd-run --uid=<dedicated user> with systemd sandboxing - needs owner approval, see the doc);
  6b. post-steps (--post-step SCRIPT[:ARGS]): further vendor scripts of the SAME delivery, run one after another in the same
     sandbox, user, network rules and limits after the main script (e.g. a comparison that reuses the main script's venv);
     their new or changed evidence files are copied to the result with their own manifest (POST_STEP_<n>_SHA256SUMS);
     before each one the checkout's `git status --porcelain` (and its ignored entries) is recorded in the result;
  6c. FLOW (FLOW.json in the delivery, or in a verified --addendum folder): the checksum is verified; if the commit holds a
     pytest test for it under tests/ha (named by FLOW.json "pytest", by --flow-test, or a tests/ha/test_*.py that names
     FLOW.json or reads ARX_FLOW_JSON), it runs in the same sandbox as the focused group ARX-FLOW with ARX_FLOW_JSON pointing at the verified
     copy, through the delivery's own pytest entry point (--flow-entry, FLOW.json "pytest_entry", or the one the main
     script forwards pytest arguments to) or else a generic launcher that imports homeassistant before pytest and passes
     -p no:respx. When the test does not read ARX_FLOW_JSON and a focused group of the vendor's own run (a JUnit file in a
     sub-directory of the evidence) already ran it, ARX-FLOW is recorded as covered by that group (the JUnit case is
     named) instead of being run twice. No test -> NOT_RUN with the reason;
  7. collect JUnit XML and logs, check every SHA256SUMS the vendor wrote (each listed file: present, matching, or reported
     as "missing" / "changed" / "not collectable"), write RESULT.json, SUMMARY.md and INBOX_LINE.txt, print the INBOX line.

Exit codes: 0 PASS, 1 FAIL / TIMEOUT / OOM / REVIEW / ERROR, 2 REFUSED (delivery malformed), 3 runner busy or environment
missing (nothing ran), 64 usage.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
import platform
import re
import shlex
import shutil
import stat
import subprocess
import sys
import tarfile
import time
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path

TOOL = "run_vendor_acceptance"
TOOL_VERSION = "1.2.1"
HERE = Path(__file__).resolve().parent

SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
HEX64 = re.compile(r"^[0-9a-f]{64}$")
COMMIT_RE = re.compile(r"^(?:[0-9a-f]{40}|[0-9a-f]{64})$")
REF_RE = re.compile(r"^refs/(?:heads|tags)/[A-Za-z0-9._/-]{1,200}$")
LOCK_LINE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*(?:\[[A-Za-z0-9._,-]+\])?==[A-Za-z0-9.+!_-]+$")
WORKFLOW_LINE = re.compile(r"^([0-9a-f]{64}) [ *](\.github/workflows/[A-Za-z0-9._/-]+\.ya?ml)$")
INBOX_LINE = re.compile(r"^(?P<date>[^|]+?)\s*\|\s*(?P<version>[^|]+?)\s*\|\s*(?P<channel>[^|]+?)\s*\|\s*"
                        r"(?P<sha>[0-9a-f]{64})\s*\|\s*(?P<summary>.*)$")
FORBIDDEN_SCRIPT = [(re.compile(r"(?<![\w-])-k(?![\w-])"), "-k (test selection)"),
                    (re.compile(r"--deselect\b"), "--deselect"),
                    (re.compile(r"(?<![\w-])sudo(?![\w-])"), "sudo")]
SOURCE_NAMES = ("SOURCE.bundle", "SOURCE.tar", "SOURCE.tar.gz")
REQUIRED = ("CHECKSUMS.sha256", "SOURCE_COMMIT.txt", "run_ha_acceptance.sh", "requirements-ha.lock.txt",
            "HA_WORKFLOW.sha256")
MAX_FILES = 64
MAX_FILE_BYTES = 1 << 30
MAX_XML_BYTES = 256 << 20
SKIP_DIRS = {".git", "venv", ".venv", "site-packages", "node_modules", "__pycache__", "wheelhouse"}
POST_STEP_ARGS = ("source", "arx", "evidence", "python")
POST_STEP_DEFAULT_ARGS = ("source", "evidence")
FLOW_NAME = "FLOW.json"
FLOW_GROUP = "ARX-FLOW"
FLOW_DIR = "arx-flow"                       # evidence sub-directory the flow group writes (FLOW.xml, flow.log)
FLOW_NODE = re.compile(r"^tests/ha/(?:[A-Za-z0-9_][A-Za-z0-9_.-]*/)*test_[A-Za-z0-9_.-]*\.py"
                       r"(?:::[A-Za-z0-9_][A-Za-z0-9_\[\].,=-]*)*$")
FLOW_NO_PYTHON, FLOW_SETUP_FAILED = 97, 98
# Runs inside the sandbox: bash -c FLOW_SCRIPT arx-flow SOURCE EVIDENCE PYTHON_REL LAUNCH_ARG... where the launch
# arguments (the delivery's pytest entry point or the generic bootstrap, the pytest options and, after "--", the node ids)
# are arguments, never spliced into the script text. No "${...}" anywhere: systemd-run expands it in ExecStart arguments
# (it emptied ${PIPESTATUS[0]}); with pipefail the pipeline's own status is pytest's unless tee itself fails.
FLOW_SCRIPT = """set -uo pipefail
src=$1; ev=$2; py=$ev/$3; shift 3
[[ -x "$py" ]] || { echo "arx-flow: no interpreter at $py (the main script did not leave its venv)"; exit 97; }
out=$ev/arx-flow
mkdir -p -- "$out" || exit 98
cd -- "$src" || exit 98
echo "arx-flow: $py $*"
"$py" "$@" 2>&1 | tee "$out/flow.log"
exit $?
"""
# The generic pytest launcher when the delivery has no pytest entry point of its own: the application package (Home
# Assistant) is imported BEFORE pytest loads its plugins (an HTTP-client alias it installs must come before any other
# import of that client), and the respx plugin, which imports the client early, is blocked with -p no:respx (harmless
# when it is not installed). No "$", "%" or "${" in it (systemd-run argument expansion).
FLOW_BOOTSTRAP = ("import importlib.util, sys; "
                  "importlib.util.find_spec('homeassistant') is not None and __import__('homeassistant'); "
                  "import pytest; raise SystemExit(pytest.main(sys.argv[1:]))")
FLOW_WRAPPER_PLUGIN_ARGS = ("-p", "no:respx")
# A pytest entry point of the delivery: a .py file of the checkout plus flag-only arguments that come before the pytest
# arguments (e.g. "tools/x/run.py --full-regression"). Declared by --flow-entry or FLOW.json "pytest_entry", or found in
# the main script as `python <file>.py --flag... tests[/...] ... --junitxml...` (it then forwards pytest arguments).
ENTRY_PATH = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_.-]*(?:/[A-Za-z0-9_][A-Za-z0-9_.-]*)*\.py$")
ENTRY_FLAG = re.compile(r"^--?[A-Za-z0-9][A-Za-z0-9_-]{0,63}$")
FLOW_ENV_NAME = "ARX_FLOW_JSON"
FLOW_DISCOVERY_KEYS = (b"FLOW.json", FLOW_ENV_NAME.encode())   # a test file naming either is the flow test
# Before each post-step: the checkout's `git status --porcelain` (plus the ignored entries) as the vendor's own clean-
# checkout precondition sees it. Runs in the same sandbox as the post-step (the checkout's .git is vendor-writable after
# the main script, so the harness does not run git in it outside the sandbox); GIT_OPTIONAL_LOCKS=0: no index refresh.
GIT_STATUS_SCRIPT = """set -u
src=$1; dir=$2; name=$3
mkdir -p -- "$dir" || exit 98
GIT_OPTIONAL_LOCKS=0 git -c core.fsmonitor=false -C "$src" status --porcelain=v1 --ignored > "$dir/$name" 2> "$dir/$name.err"
"""
GIT_STATUS_DIR = "arx-checkout-status"      # box/ sub-directory (outside the evidence directory)
GIT_STATUS_SHOWN = 8                         # entries named in the INBOX line / SUMMARY (all of them in RESULT.json)

EXIT_PASS, EXIT_FAIL, EXIT_REFUSED, EXIT_ENV, EXIT_USAGE = 0, 1, 2, 3, 64


class Refused(Exception):
    """The delivery is malformed or does not match its INBOX line. Nothing of the vendor ran."""


class EnvironmentProblem(Exception):
    """The runner cannot run now (busy, missing tool). Nothing of the vendor ran."""


# --- small helpers ----------------------------------------------------------------------------------------------------------
def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def utc_now():
    return dt.datetime.now(dt.timezone.utc)


def local_stamp(t=None):
    t = (t or utc_now()).astimezone()
    off = t.strftime("%z")
    return t.strftime("%Y-%m-%d %H:%M:%S ") + off[:3] + ":" + off[3:]


def read_text_strict(path, limit=1 << 20):
    data = Path(path).read_bytes()
    if len(data) > limit:
        raise Refused(f"{Path(path).name}: larger than {limit} bytes")
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        raise Refused(f"{Path(path).name}: not UTF-8")
    if "\r" in text:
        raise Refused(f"{Path(path).name}: CR line endings")
    if "\x00" in text:
        raise Refused(f"{Path(path).name}: NUL byte")
    return text


def single_line(path):
    text = read_text_strict(path, 4096)
    body = text[:-1] if text.endswith("\n") else text
    if not body or "\n" in body or body != body.strip():
        raise Refused(f"{Path(path).name}: must be exactly one line without surrounding blanks")
    return body


def git_env(extra=None):
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env.update({"GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_TERMINAL_PROMPT": "0",
                "LC_ALL": "C", "GIT_ADVICE": "0"})
    env.update(extra or {})
    return env


def git(args, cwd=None, check=True, timeout=1800):
    base = ["git", "-c", "core.hooksPath=" + os.devnull, "-c", "core.fsmonitor=false", "-c", "fetch.fsckObjects=true",
            "-c", "transfer.fsckObjects=true", "-c", "protocol.allow=never", "-c", "protocol.file.allow=always",
            "-c", "advice.detachedHead=false", "-c", "init.defaultBranch=wiskey-accept"]
    if os.name == "nt":
        base += ["-c", "core.longpaths=true"]       # PC verify-only runs: vendor trees have paths > 260 characters
    p = subprocess.run(base + list(args), cwd=cwd, env=git_env(), stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                       timeout=timeout)
    out, err = p.stdout.decode("utf-8", "replace"), p.stderr.decode("utf-8", "replace")
    if check and p.returncode != 0:
        raise Refused(f"git {' '.join(args[:3])} failed ({p.returncode}): {err.strip()[:400]}")
    return p.returncode, out, err


# --- 1. the delivery folder -------------------------------------------------------------------------------------------------
def parse_checksums(text):
    entries = {}
    for i, line in enumerate(text.split("\n"), 1):
        if line == "":
            continue
        m = re.match(r"^([0-9a-f]{64}) [ *](.+)$", line)
        if not m:
            raise Refused(f"CHECKSUMS.sha256 line {i}: not '<sha256>  <name>'")
        sha, name = m.group(1), m.group(2)
        if not SAFE_NAME.match(name):
            raise Refused(f"CHECKSUMS.sha256 line {i}: unsafe file name {name!r}")
        if name in entries:
            raise Refused(f"CHECKSUMS.sha256: {name} listed twice")
        entries[name] = sha
    if not entries:
        raise Refused("CHECKSUMS.sha256 is empty")
    return entries


def check_lock(path):
    text = read_text_strict(path)
    pins = []
    for i, raw in enumerate(text.split("\n"), 1):
        line = raw.split("#", 1)[0].strip() if not raw.lstrip().startswith("#") else ""
        if not line:
            continue
        if not LOCK_LINE.match(line):
            raise Refused(f"{path.name} line {i}: only 'name==version' pins are accepted, got {line[:80]!r}")
        pins.append(line)
    if not pins:
        raise Refused(f"{path.name}: no pins")
    return pins


def strip_shell_comments(text):
    out = []
    for line in text.split("\n"):
        if line.lstrip().startswith("#"):
            continue
        out.append(re.sub(r"(^|\s)#.*$", r"\1", line))
    return "\n".join(out)


def check_script(path, label="run_ha_acceptance.sh"):
    text = read_text_strict(path)
    if not text.startswith("#!"):
        raise Refused(f"{label}: no #! line")
    code = strip_shell_comments(text)
    for rx, what in FORBIDDEN_SCRIPT:
        if rx.search(code):
            raise Refused(f"{label} uses {what} - the contract forbids it")
    return text


def scan_flat(folder, pre=""):
    """The regular files of a flat vendor folder (no sub-directories, no symlinks, safe names, size caps)."""
    folder = Path(folder)
    if folder.is_symlink() or not folder.is_dir():
        raise Refused(f"{pre}{folder}: not a directory")
    files = {}
    for entry in sorted(os.scandir(folder), key=lambda e: e.name):
        if entry.is_symlink():
            raise Refused(f"{pre}{entry.name}: symbolic links are refused")
        if entry.is_dir():
            raise Refused(f"{pre}{entry.name}: sub-directories are refused (flat folder only)")
        if not entry.is_file():
            raise Refused(f"{pre}{entry.name}: not a regular file")
        if not SAFE_NAME.match(entry.name):
            raise Refused(f"{pre}{entry.name!r}: unsafe file name")
        st = entry.stat()
        if st.st_size > MAX_FILE_BYTES:
            raise Refused(f"{pre}{entry.name}: larger than {MAX_FILE_BYTES} bytes")
        files[entry.name] = Path(entry.path)
    if len(files) > MAX_FILES:
        raise Refused(f"{pre}more than {MAX_FILES} files")
    return files


def verify_listed(files, pre=""):
    """Every file but CHECKSUMS.sha256 is listed there and matches; every listed file exists. Returns {name: sha256}."""
    if "CHECKSUMS.sha256" not in files:
        raise Refused(f"{pre}missing CHECKSUMS.sha256")
    listed = parse_checksums(read_text_strict(files["CHECKSUMS.sha256"]))
    actual = {}
    for name, path in files.items():
        if name == "CHECKSUMS.sha256":
            continue
        if name not in listed:
            raise Refused(f"{pre}{name} is not listed in CHECKSUMS.sha256")
        actual[name] = sha256_file(path)
        if actual[name] != listed[name]:
            raise Refused(f"{pre}{name}: sha256 {actual[name]} != CHECKSUMS.sha256 {listed[name]}")
    for name in listed:
        if name not in files:
            raise Refused(f"{pre}CHECKSUMS.sha256 lists {name}, which is not in the folder")
    return actual


def check_delivery(folder):
    folder = Path(folder)
    files = scan_flat(folder)
    for name in REQUIRED:
        if name not in files:
            raise Refused(f"missing {name}")
    sources = [n for n in SOURCE_NAMES if n in files]
    if len(sources) != 1:
        raise Refused(f"exactly one of {', '.join(SOURCE_NAMES)} is required, found {sources or 'none'}")
    actual = verify_listed(files)
    commit = single_line(files["SOURCE_COMMIT.txt"])
    if not COMMIT_RE.match(commit):
        raise Refused("SOURCE_COMMIT.txt: not a full lowercase commit hash")
    ref = None
    if "SOURCE_REF.txt" in files:
        ref = single_line(files["SOURCE_REF.txt"])
        if not REF_RE.match(ref) or ".." in ref:
            raise Refused("SOURCE_REF.txt: not a safe refs/heads/... or refs/tags/... name")
    workflows = []
    for name in sorted(files):
        if name.endswith("_WORKFLOW.sha256"):
            m = WORKFLOW_LINE.match(single_line(files[name]))
            if not m or ".." in m.group(2):
                raise Refused(f"{name}: not '<sha256>  .github/workflows/<file>.yml'")
            copy = name[: -len(".sha256")] + ".yml"
            if copy in files and actual[copy] != m.group(1):
                raise Refused(f"{copy}: sha256 {actual[copy]} != {name} {m.group(1)}")
            workflows.append({"declared_by": name, "path": m.group(2), "sha256": m.group(1),
                              "copy": copy if copy in files else None})
    pins = check_lock(files["requirements-ha.lock.txt"])
    build_pins = check_lock(files["requirements-build.lock.txt"]) if "requirements-build.lock.txt" in files else []
    script = check_script(files["run_ha_acceptance.sh"])
    return {"folder": str(folder), "files": actual, "checksums_sha256": sha256_file(files["CHECKSUMS.sha256"]),
            "source_file": sources[0], "commit": commit, "ref": ref, "workflows": workflows, "lock_pins": len(pins),
            "build_lock_pins": len(build_pins), "script_text": script}


# --- 1b. the INBOX line -----------------------------------------------------------------------------------------------------
def find_inbox_line(inbox_path, info, delivery_name=None):
    text = Path(inbox_path).read_text(encoding="utf-8", errors="strict")
    cands = []
    for raw in text.split("\n"):
        m = INBOX_LINE.match(raw.strip())
        if m and m.group("sha") == info["checksums_sha256"]:
            cands.append(m)
    if not cands:
        raise Refused(f"no INBOX line carries sha256(CHECKSUMS.sha256) = {info['checksums_sha256']}")
    if delivery_name:
        want = delivery_name.replace("\\", "/").strip("/")
        cands = [m for m in cands if want in m.group("summary").replace("\\", "/")]
        if not cands:
            raise Refused(f"the INBOX line with that sha256 does not name the delivery {want!r}")
    m = cands[-1]
    summary = m.group("summary")
    commits = set(re.findall(r"(?<![0-9a-f])([0-9a-f]{40})(?![0-9a-f])", summary))
    if info["commit"] not in commits and info["commit"] not in summary:
        raise Refused("the INBOX line does not name the full commit of SOURCE_COMMIT.txt"
                      + (f" (it names {', '.join(sorted(commits))})" if commits else ""))
    named = []
    for fname, sha in re.findall(r"\b([A-Za-z0-9_.-]+\.[A-Za-z0-9]+)\s+SHA256\s+([0-9a-f]{64})\b", summary):
        if fname in info["files"]:
            if info["files"][fname] != sha:
                raise Refused(f"INBOX names {fname} SHA256 {sha}, the file is {info['files'][fname]}")
            named.append(fname)
    return {"line": m.group(0), "date": m.group("date"), "version": m.group("version").strip(),
            "channel": m.group("channel").strip(), "sha256": m.group("sha"), "verified_named_files": named}


def find_inbox_sha(inbox_path, sha):
    """The last INBOX line whose 4th field is `sha` (any channel), or None."""
    text = Path(inbox_path).read_text(encoding="utf-8", errors="strict")
    hit = None
    for raw in text.split("\n"):
        m = INBOX_LINE.match(raw.strip())
        if m and m.group("sha") == sha:
            hit = m
    return hit


# --- 1c. addenda, post-steps, FLOW ------------------------------------------------------------------------------------------
def check_addendum(folder, inbox_path):
    """A vendor addendum (e.g. FLOW.json + ACCEPTANCE.md): a flat folder whose CHECKSUMS.sha256 lists every file and whose
    sha256(CHECKSUMS.sha256) is the 4th field of an INBOX line. Anything else is a refusal, like a delivery."""
    folder = Path(folder)
    pre = f"addendum {folder.name}: "
    files = scan_flat(folder, pre)
    actual = verify_listed(files, pre)
    csha = sha256_file(files["CHECKSUMS.sha256"])
    m = find_inbox_sha(inbox_path, csha)
    if m is None:
        raise Refused(f"{pre}no INBOX line carries sha256(CHECKSUMS.sha256) = {csha}")
    return {"folder": str(folder), "name": folder.name, "files": actual, "checksums_sha256": csha,
            "inbox_version": m.group("version").strip(), "inbox_channel": m.group("channel").strip()}


def parse_post_step(spec):
    """'SCRIPT[:ARG,ARG...]' -> {name, args}; ARG is one of source, arx, evidence, python. ValueError when malformed."""
    name, colon, args = spec.partition(":")
    if not SAFE_NAME.match(name) or not name.endswith(".sh"):
        raise ValueError(f"--post-step {spec!r}: the script must be a .sh file name of the delivery")
    if name == "run_ha_acceptance.sh":
        raise ValueError("--post-step: run_ha_acceptance.sh is the main script, not a post-step")
    toks = [t.strip() for t in args.split(",")] if colon else list(POST_STEP_DEFAULT_ARGS)
    bad = [t for t in toks if t not in POST_STEP_ARGS]
    if bad or not toks:
        raise ValueError(f"--post-step {spec!r}: arguments must be from {', '.join(POST_STEP_ARGS)}")
    return {"name": name, "args": toks}


def check_post_steps(specs, info, delivery):
    """Each post-step script is a file of the delivery (so CHECKSUMS.sha256 covers it) and obeys the script contract."""
    out = []
    for i, ps in enumerate(specs, 1):
        if ps["name"] not in info["files"]:
            raise Refused(f"post-step {ps['name']} is not a file of the delivery")
        check_script(Path(delivery) / ps["name"], ps["name"])
        out.append(dict(ps, index=i, sha256=info["files"][ps["name"]]))
    return out


def read_flow(path):
    """FLOW.json as an object, or (None, reason). Never a refusal: a bad FLOW only makes the flow NOT_RUN."""
    data = Path(path).read_bytes()
    if len(data) > (1 << 20):
        return None, "FLOW.json is larger than 1 MiB"
    try:
        obj = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as e:
        return None, f"FLOW.json is not UTF-8 JSON ({str(e)[:120]})"
    if not isinstance(obj, dict):
        return None, "FLOW.json is not a JSON object"
    return obj, None


def locate_flow(info, delivery, addenda):
    """FLOW.json of the delivery (verified by its CHECKSUMS.sha256), else of the first addendum that has one."""
    cands = []
    if FLOW_NAME in info["files"]:
        cands.append({"from": "delivery", "box_dir": "delivery", "path": str(Path(delivery) / FLOW_NAME),
                      "sha256": info["files"][FLOW_NAME],
                      "verified_by": f"delivery CHECKSUMS.sha256 {info['checksums_sha256']}"})
    for i, ad in enumerate(addenda, 1):
        if FLOW_NAME in ad["files"]:
            cands.append({"from": f"addendum {ad['name']}", "box_dir": f"addendum-{i}",
                          "path": str(Path(ad["folder"]) / FLOW_NAME), "sha256": ad["files"][FLOW_NAME],
                          "verified_by": f"addendum {ad['name']} CHECKSUMS.sha256 {ad['checksums_sha256']} "
                                         f"(INBOX line {ad['inbox_version']})"})
    if not cands:
        return None
    flow = dict(cands[0])
    flow["also_in"] = [{"from": c["from"], "sha256": c["sha256"]} for c in cands[1:]]
    if any(c["sha256"] != flow["sha256"] for c in cands[1:]):
        flow["note"] = "FLOW.json differs between " + ", ".join(c["from"] for c in cands) + f"; {flow['from']} is used"
    obj, problem = read_flow(flow["path"])
    flow["object"] = obj
    if problem:
        flow["problem"] = problem
    else:
        flow["domain"] = obj.get("domain") if isinstance(obj.get("domain"), str) else None
        flow["steps"] = len(obj["steps"]) if isinstance(obj.get("steps"), list) else None
    return flow


def discover_flow_tests(src, flow_obj, cli_tests):
    """The pytest node ids of the flow test in the checkout: --flow-test, else FLOW.json "pytest", else every
    tests/ha/**/test_*.py whose text names FLOW.json or reads ARX_FLOW_JSON. Returns {tests, found_by[, reason]}."""
    src = Path(src)
    if cli_tests:
        cands, how = list(cli_tests), "--flow-test"
    elif isinstance(flow_obj, dict) and "pytest" in flow_obj:
        v, how = flow_obj["pytest"], "FLOW.json pytest"
        cands = [v] if isinstance(v, str) else v if isinstance(v, list) and all(isinstance(x, str) for x in v) else []
        if not cands:
            return {"tests": [], "found_by": how, "reason": "FLOW.json 'pytest' is not a node id or a list of node ids"}
    else:
        how = f"discovery: tests/ha/**/test_*.py naming FLOW.json or {FLOW_ENV_NAME}"
        cands = []
        root = src / "tests" / "ha"
        if root.is_dir() and not root.is_symlink():
            for dirpath, dirnames, filenames in os.walk(root):
                dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
                for f in sorted(filenames):
                    p = Path(dirpath) / f
                    if not (f.startswith("test_") and f.endswith(".py")) or p.is_symlink() or not p.is_file():
                        continue
                    if p.stat().st_size <= (4 << 20) and any(k in p.read_bytes() for k in FLOW_DISCOVERY_KEYS):
                        cands.append(p.relative_to(src).as_posix())
        if not cands:
            return {"tests": [], "found_by": how,
                    "reason": "no pytest test for FLOW.json in the commit: no --flow-test, no 'pytest' key in FLOW.json, "
                              f"no tests/ha/test_*.py that names FLOW.json or reads {FLOW_ENV_NAME}"}
    bad = []
    for c in cands:
        if not FLOW_NODE.match(c) or ".." in c:
            bad.append(f"{c[:120]} (not a tests/ha/.../test_*.py node id)")
            continue
        f = src / c.split("::", 1)[0]
        if f.is_symlink() or not f.is_file():
            bad.append(f"{c} (no such file in the commit)")
    if bad:
        return {"tests": [], "found_by": how, "reason": "flow test rejected: " + "; ".join(bad)}
    # read from the fresh checkout before any vendor code ran: does the test take its steps from the verified FLOW.json?
    reads = any(FLOW_ENV_NAME.encode() in (src / c.split("::", 1)[0]).read_bytes()[: 4 << 20] for c in cands)
    return {"tests": cands, "found_by": how, "reads_flow_json_env": reads}


def parse_flow_entry(value):
    """'FILE.py[:FLAG,FLAG...]' (CLI) or FLOW.json "pytest_entry" (a string, [file, flag...] or {"script", "args"})
    -> {script, args}. ValueError when malformed."""
    if isinstance(value, str):
        script, colon, rest = value.partition(":")
        args = [t for t in rest.split(",")] if colon else []
    elif isinstance(value, list) and value and all(isinstance(x, str) for x in value):
        script, args = value[0], value[1:]
    elif isinstance(value, dict) and isinstance(value.get("script"), str) and isinstance(value.get("args", []), list):
        script, args = value["script"], value.get("args", [])
    else:
        raise ValueError("not a file name, a [file, flag...] list or a {script, args} object")
    if not ENTRY_PATH.match(script) or ".." in script.split("/"):
        raise ValueError(f"{str(script)[:120]!r} is not a relative .py path of the checkout")
    if len(args) > 4 or not all(isinstance(x, str) and ENTRY_FLAG.match(x) for x in args):
        raise ValueError(f"arguments {args!r}: at most 4 flags of the form --name")
    return {"script": script, "args": list(args)}


def flow_entry_from_script(script_text):
    """The pytest entry point the main script forwards pytest arguments to, or None: a logical command
    `python <file>.py [--flag...] tests[/...] ... --junitxml...` (several such commands must agree)."""
    text = strip_shell_comments(script_text).replace("\\\n", " ")
    found = []
    for line in text.split("\n"):
        try:
            toks = shlex.split(line, posix=True)
        except ValueError:
            continue
        if not any(t.startswith("--junitxml") for t in toks):
            continue
        for i, t in enumerate(toks[:-1]):
            if not re.match(r"^(?:.*/)?python3?(?:\.\d+)?$", t) or not ENTRY_PATH.match(toks[i + 1]):
                continue
            j, flags = i + 2, []
            while j < len(toks) and ENTRY_FLAG.match(toks[j]) and toks[j].startswith("--"):
                flags.append(toks[j])
                j += 1
            if j < len(toks) and re.match(r"^tests(?:/[A-Za-z0-9_./:\[\]-]*)?$", toks[j]) and len(flags) <= 4:
                found.append((toks[i + 1], tuple(flags)))
    if not found or ".." in found[0][0].split("/"):
        return None
    distinct = sorted(set(found), key=found.index)
    out = {"script": distinct[0][0], "args": list(distinct[0][1]), "commands_seen": len(found)}
    if len(distinct) > 1:
        out["note"] = "the main script uses more than one entry point; the first is used: " + ", ".join(
            " ".join((s,) + f) for s, f in distinct)
    return out


def resolve_flow_launcher(src, flow_obj, cli_entry, script_text):
    """How the ARX-FLOW group starts pytest: the delivery's own entry point (declared or found in the main script) or the
    generic launcher. Returns {kind: entry|wrapper, found_by[, script, args, note]} or {kind: None, reason}."""
    src = Path(src)
    if cli_entry is not None:
        ent, how = dict(cli_entry), "--flow-entry"
    elif isinstance(flow_obj, dict) and "pytest_entry" in flow_obj:
        how = "FLOW.json pytest_entry"
        try:
            ent = parse_flow_entry(flow_obj["pytest_entry"])
        except ValueError as e:
            return {"kind": None, "found_by": how, "reason": f"flow entry point rejected: FLOW.json pytest_entry {e}"}
    else:
        ent, how = flow_entry_from_script(script_text), "found in run_ha_acceptance.sh"
        if ent is None:
            return {"kind": "wrapper", "found_by": "no pytest entry point declared or found in run_ha_acceptance.sh"}
    p = src / ent["script"]
    if p.is_symlink() or not p.is_file():
        return {"kind": None, "found_by": how,
                "reason": f"flow entry point rejected: {ent['script']} is not a file of the commit"}
    return dict(ent, kind="entry", found_by=how)


def flow_launch_args(launcher, junit, tests):
    """The interpreter arguments of the ARX-FLOW group (after the venv's python)."""
    tail = ["-p", "no:cacheprovider", f"--junitxml={junit}", "--", *tests]
    if launcher.get("kind") == "entry":
        return [launcher["script"], *launcher["args"], *tail]
    return ["-c", FLOW_BOOTSTRAP, *FLOW_WRAPPER_PLUGIN_ARGS, *tail]


def launcher_text(launcher):
    if not launcher:
        return ""
    if launcher.get("kind") == "entry":
        return f"launcher {' '.join([launcher['script'], *launcher['args']])} ({launcher['found_by']})"
    if launcher.get("kind") == "wrapper":
        return "launcher generic (homeassistant imported before pytest, -p no:respx)"
    return ""


# --- 6c'. coverage of the flow test by the vendor's own focused groups -------------------------------------------------------
def node_matches(node, classname, name):
    """Does a JUnit <testcase classname name> belong to the pytest node id tests/ha/.../test_x.py[::Class][::test]?"""
    path, _, rest = node.partition("::")
    mod = path[:-3].replace("/", ".")
    parts = [p for p in rest.split("::") if p]
    if not parts:
        return classname == mod or classname.startswith(mod + ".")
    if classname == ".".join([mod, *parts]):              # node names a class: every case of it
        return True
    want_cls, func = ".".join([mod, *parts[:-1]]), parts[-1]
    if classname != want_cls:
        return False
    return name == func if "[" in func else name.split("[", 1)[0] == func


def _case_outcome(tc):
    tags = {child.tag for child in tc}
    return "failed" if "failure" in tags else "error" if "error" in tags else "skipped" if "skipped" in tags else "passed"


def flow_coverage(evidence, tests):
    """Did a focused group of the vendor's own run already run every flow node? A focused group is a JUnit file in a
    sub-directory of the evidence (the top-level files are the full suites; the harness's own arx-flow/ is not counted).
    Covered = every node has at least one case there and none of them was skipped. The smallest such JUnit is named.
    Returns {covered: True, group, junit, junit_sha256, junit_tests, cases[...], outcome, also_in} or
    {covered: False, reason}."""
    evidence = Path(evidence)
    if not evidence.is_dir():
        return {"covered": False, "reason": "no evidence directory"}
    seen, files = set(), []
    for p in list(walk_evidence(evidence)) + vendor_listed(evidence):
        key = p.resolve()
        if key in seen or p.suffix != ".xml":
            continue
        seen.add(key)
        rel = p.relative_to(evidence).as_posix()
        if "/" in rel and not rel.startswith(FLOW_DIR + "/"):
            files.append((rel, p))
    hits = []
    for rel, p in sorted(files):
        try:
            counts = junit_counts(p)                      # the same size / DOCTYPE guards as the collection
            root = ET.parse(p).getroot()
        except (ValueError, ET.ParseError, OSError):
            continue
        cases, ok = [], True
        for node in tests:
            m = [(tc.get("classname", ""), tc.get("name", ""), _case_outcome(tc)) for tc in root.iter("testcase")
                 if node_matches(node, tc.get("classname", ""), tc.get("name", ""))]
            if not m or any(o == "skipped" for _c, _n, o in m):
                ok = False
                break
            cases += [{"node": node, "case": f"{c}::{n}", "outcome": o} for c, n, o in m]
        if ok:
            hits.append({"junit": rel, "path": p, "tests": counts["tests"], "cases": cases})
    if not hits:
        return {"covered": False, "reason": "no focused group of the vendor's run has run every flow node (not skipped)"}
    hits.sort(key=lambda h: (h["tests"], h["junit"]))
    h = hits[0]
    return {"covered": True, "group": h["junit"].rsplit("/", 2)[-2], "junit": h["junit"],
            "junit_sha256": sha256_file(h["path"]), "junit_tests": h["tests"], "cases": h["cases"],
            "outcome": "passed" if all(c["outcome"] == "passed" for c in h["cases"]) else "failed",
            "also_in": [x["junit"] for x in hits[1:]]}


def coverage_text(cov):
    cases = ", ".join(f"{c['case']} {c['outcome']}" for c in cov["cases"][:4])
    more = f" (+{len(cov['cases']) - 4} more)" if len(cov["cases"]) > 4 else ""
    return (f"covered by focused group {cov['group']}: {cov['junit']} {cov['junit_sha256']} case {cases}{more}"
            + (f"; also in {len(cov['also_in'])} more focused JUnit file(s)" if cov.get("also_in") else ""))


# --- 6b'. the checkout before a post-step -----------------------------------------------------------------------------------
def read_git_status(folder, name, rc):
    """The output of GIT_STATUS_SCRIPT -> {command, exit_code, clean, entries, porcelain[], ignored_entries, ignored[],
    text, stderr}."""
    def rd(p):
        try:
            with open(p, "rb") as fh:
                return fh.read(1 << 20).decode("utf-8", "replace")
        except OSError:
            return ""
    text, err = rd(Path(folder) / name), rd(Path(folder) / (name + ".err"))
    lines = [ln for ln in text.split("\n") if ln]
    porcelain = [ln for ln in lines if not ln.startswith("!! ")]
    ignored = [ln for ln in lines if ln.startswith("!! ")]
    row = {"command": "git status --porcelain=v1 --ignored", "exit_code": rc, "clean": rc == 0 and not porcelain,
           "entries": len(porcelain), "porcelain": porcelain[:500], "ignored_entries": len(ignored),
           "ignored": ignored[:500], "text": text}
    if err.strip():
        row["stderr"] = err.strip()[:400]
    return row


def git_status_text(cb):
    if not cb:
        return ""
    if cb.get("exit_code") != 0:
        return f"checkout before: git status failed (exit {cb.get('exit_code')}: {cb.get('stderr', '')[:160]})"

    def names(xs):
        shown = ", ".join(xs[:GIT_STATUS_SHOWN])
        return shown + (f", +{len(xs) - GIT_STATUS_SHOWN} more" if len(xs) > GIT_STATUS_SHOWN else "")
    s = ("checkout before: git status --porcelain clean" if not cb["entries"]
         else f"checkout before: git status --porcelain {cb['entries']} entries [{names(cb['porcelain'])}]")
    if cb["ignored_entries"]:
        s += f", ignored {cb['ignored_entries']} [{names(cb['ignored'])}]"
    if cb.get("file"):
        s += f", {cb['file']} {cb['sha256']}"
    return s


# --- 2. the source ----------------------------------------------------------------------------------------------------------
def bundle_header(path):
    """Parse a git bundle v2/v3 header: (prerequisites, {ref: sha})."""
    with open(path, "rb") as fh:
        head = fh.read(1 << 20)
    end = head.find(b"\n\n")
    if end < 0:
        raise Refused("SOURCE.bundle: no header end in the first MiB")
    lines = head[:end].decode("utf-8", "strict").split("\n")
    if lines[0] not in ("# v2 git bundle", "# v3 git bundle"):
        raise Refused("SOURCE.bundle: not a git bundle (v2/v3)")
    prereq, refs = [], {}
    for ln in lines[1:]:
        if ln.startswith("@"):
            if ln not in ("@object-format=sha1", "@object-format=sha256"):
                raise Refused(f"SOURCE.bundle: unsupported capability {ln}")
            continue
        if ln.startswith("-"):
            sha = ln[1:].split(" ", 1)[0]
            if not COMMIT_RE.match(sha):
                raise Refused("SOURCE.bundle: malformed prerequisite")
            prereq.append(sha)
            continue
        parts = ln.split(" ", 1)
        if len(parts) != 2 or not COMMIT_RE.match(parts[0]) or not REF_RE.match(parts[1]) and parts[1] != "HEAD":
            raise Refused(f"SOURCE.bundle: malformed ref line {ln[:120]!r}")
        refs[parts[1]] = parts[0]
    return prereq, refs


def unpack_bundle(bundle, dest, commit, ref, base_repo):
    prereq, refs = bundle_header(bundle)
    if ref:
        if refs.get(ref) != commit:
            raise Refused(f"SOURCE.bundle: ref {ref} is {refs.get(ref, 'absent')}, SOURCE_COMMIT.txt is {commit}")
        use_ref = ref
    else:
        hits = [r for r, s in refs.items() if s == commit and r != "HEAD"]
        if not hits:
            raise Refused(f"SOURCE.bundle has no ref at {commit}")
        use_ref = sorted(hits)[0]
    git(["init", "-q", str(dest)])
    if prereq:
        if not base_repo:
            raise Refused(f"SOURCE.bundle needs {len(prereq)} base commit(s) ({', '.join(p[:12] for p in prereq)}) - "
                          "give --base-repo with the vendor's earlier verified history")
        def missing():
            return [p for p in prereq if git(["cat-file", "-e", p + "^{commit}"], cwd=dest, check=False)[0] != 0]

        # Tags first (a vendor suite may pin a frozen tag), then the prerequisites by hash (protocol v2), and only if
        # that is not enough every branch of the base repository.
        git(["fetch", "-q", "--no-write-fetch-head", str(base_repo), "+refs/tags/*:refs/tags/*"], cwd=dest, timeout=3600)
        if missing():
            git(["fetch", "-q", "--no-write-fetch-head", str(base_repo), *missing()], cwd=dest, check=False,
                timeout=3600)
        if missing():
            git(["fetch", "-q", "--no-write-fetch-head", str(base_repo), "+refs/heads/*:refs/base/heads/*"], cwd=dest,
                check=False, timeout=3600)
        if missing():
            raise Refused(f"the base repository does not have the bundle prerequisite(s) {', '.join(missing())}")
    rc, out, err = git(["bundle", "verify", str(bundle)], cwd=dest, check=False)
    if rc != 0:
        raise Refused(f"git bundle verify failed: {(err or out).strip()[:400]}")
    # Every ref of the bundle is fetched (a pilot bundle also carries the previous candidates its rollback test needs),
    # under refs/wiskey-accept/bundle/..., plus the candidate itself.
    specs = [f"+{use_ref}:refs/wiskey-accept/candidate"]
    specs += [f"+{r}:refs/wiskey-accept/bundle/{r[len('refs/'):]}" for r in sorted(refs) if r != "HEAD"]
    git(["fetch", "-q", "--no-write-fetch-head", str(bundle), *specs], cwd=dest)
    git(["checkout", "-q", "--detach", commit], cwd=dest)
    return {"kind": "bundle", "prerequisites": prereq, "bundle_refs": refs, "fetched_ref": use_ref}


def _tree_files(root):
    out = {}
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root)
        if rel_dir == ".git" or rel_dir.startswith(".git" + os.sep):
            dirnames[:] = []
            continue
        dirnames[:] = [d for d in dirnames if not (rel_dir == "." and d == ".git")]
        for f in filenames:
            p = os.path.join(dirpath, f)
            rel = os.path.normpath(os.path.join(rel_dir, f)).replace(os.sep, "/")
            st = os.lstat(p)
            if stat.S_ISLNK(st.st_mode):
                out[rel] = ("link", os.readlink(p))
            else:
                out[rel] = ("file", sha256_file(p))
        for d in list(dirnames):
            p = os.path.join(dirpath, d)
            if os.path.islink(p):
                rel = os.path.normpath(os.path.join(rel_dir, d)).replace(os.sep, "/")
                out[rel] = ("link", os.readlink(p))
                dirnames.remove(d)
    return out


def unpack_tar(tar_path, dest, commit, scratch):
    extract = Path(scratch) / "tar-extract"
    extract.mkdir()
    try:
        with tarfile.open(tar_path) as tf:
            tf.extractall(extract, filter="data")
    except (tarfile.TarError, OSError, ValueError) as e:
        raise Refused(f"{Path(tar_path).name}: cannot extract safely: {e}")
    root = extract
    kids = [p for p in extract.iterdir()]
    if not (extract / ".git").is_dir() and len(kids) == 1 and (kids[0] / ".git").is_dir():
        root = kids[0]
    if not (root / ".git").is_dir() or (root / ".git").is_symlink():
        raise Refused("the tar has no .git directory at its root - a plain tree cannot prove its commit")
    # Never run git inside the vendor's own .git (its config could name programs); clone from it instead.
    git(["clone", "-q", "--no-local", "--no-checkout", str(root), str(dest)], timeout=3600)
    rc, _o, _e = git(["cat-file", "-e", commit + "^{commit}"], cwd=dest, check=False)
    if rc != 0:
        raise Refused(f"the tar's repository has no commit {commit}")
    git(["checkout", "-q", "--detach", commit], cwd=dest)
    a, b = _tree_files(root), _tree_files(dest)
    if a != b:
        only_tar = sorted(set(a) - set(b))[:5]
        only_git = sorted(set(b) - set(a))[:5]
        changed = sorted(k for k in set(a) & set(b) if a[k] != b[k])[:5]
        raise Refused(f"the tar's files differ from commit {commit[:12]}: extra {only_tar}, missing {only_git}, "
                      f"changed {changed}")
    return {"kind": "tar", "files_compared": len(a)}


def verify_checkout(dest, commit):
    _rc, head, _e = git(["rev-parse", "HEAD"], cwd=dest)
    if head.strip() != commit:
        raise Refused(f"HEAD is {head.strip()}, SOURCE_COMMIT.txt is {commit}")
    _rc, porcelain, _e = git(["status", "--porcelain=v1", "--ignored", "--untracked-files=all"], cwd=dest)
    if porcelain.strip():
        raise Refused("git status --porcelain is not empty: " + porcelain.strip()[:300])
    return {"head": head.strip(), "porcelain_empty": True}


def verify_workflows(dest, workflows):
    out = []
    for w in workflows:
        p = Path(dest) / w["path"]
        if not p.is_file() or p.is_symlink():
            raise Refused(f"{w['declared_by']}: {w['path']} is not a file in the commit")
        got = sha256_file(p)
        if got != w["sha256"]:
            raise Refused(f"{w['path']}: sha256 {got} != {w['declared_by']} {w['sha256']}")
        out.append(dict(w, verified=True))
    return out


# --- 3. workflow vs script parity (advisory) --------------------------------------------------------------------------------
def _indent(line):
    return len(line) - len(line.lstrip(" "))


def extract_job(text, job):
    """Minimal reader for a GitHub workflow: the `run:` commands and `env:` pairs of one job. No YAML library needed."""
    lines = text.split("\n")
    jobs_at = next((i for i, ln in enumerate(lines) if re.match(r"^jobs:\s*$", ln)), None)
    if jobs_at is None:
        return None
    start = None
    for i in range(jobs_at + 1, len(lines)):
        ln = lines[i]
        if ln.strip() and _indent(ln) == 0:
            break
        if re.match(r"^\s+" + re.escape(job) + r":\s*$", ln):
            start, ind = i, _indent(ln)
            break
    if start is None:
        return None
    block = []
    for ln in lines[start + 1:]:
        if ln.strip() and _indent(ln) <= ind:
            break
        block.append(ln)
    runs, env = [], []
    i = 0
    while i < len(block):
        ln = block[i]
        m = re.match(r"^(\s*)(?:- )?run:\s*(.*)$", ln)
        e = re.match(r"^(\s*)(?:- )?env:\s*$", ln)
        if m:
            col = ln.index("run:")
            val = m.group(2).strip()
            if val in (">", ">-", "|", "|-", ">+", "|+"):
                body = []
                i += 1
                while i < len(block) and (not block[i].strip() or _indent(block[i]) > col):
                    body.append(block[i].strip())
                    i += 1
                sep = " " if val.startswith(">") else "\n"
                runs.append(sep.join(x for x in body if x))
                continue
            runs.append(val.strip("'\"") if val[:1] in "'\"" and val[-1:] == val[:1] else val)
        elif e:
            col = ln.index("env:")
            i += 1
            while i < len(block) and (not block[i].strip() or _indent(block[i]) > col):
                kv = re.match(r"^\s*([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$", block[i])
                if kv:
                    v = kv.group(2).strip()
                    if v[:1] in "'\"" and v[-1:] == v[:1]:
                        v = v[1:-1]
                    env.append((kv.group(1), v))
                i += 1
            continue
        i += 1
    return {"runs": runs, "env": env}


def _tokens(text):
    text = re.sub(r"\$\{\{.*?\}\}", "\x00", text)
    toks = []
    for t in re.findall(r"""(?:'[^']*'|"[^"]*"|[^\s'"])+""", text):
        t = t.replace("'", "").replace('"', "")
        if t in ("\\", "") or "\x00" in t:
            continue
        toks.append(t)
    return toks


def _contains_seq(hay, needle):
    n = len(needle)
    return n == 0 or any(hay[i:i + n] == needle for i in range(len(hay) - n + 1))


def workflow_parity(workflow_text, job, script_text):
    j = extract_job(workflow_text, job)
    if j is None:
        return {"job": job, "verdict": "job-not-found", "commands": [], "env": []}
    script = strip_shell_comments(script_text)
    stoks = _tokens(script)
    cmds = []
    for r in j["runs"]:
        wt = _tokens(r)
        cmds.append({"command": " ".join(wt), "matched": _contains_seq(stoks, wt)})
    envs = []
    for k, v in j["env"]:
        if "${{" in v:
            continue
        ok = re.search(r"(?:^|[\s;(])(?:export\s+)?" + re.escape(k) + r"=(['\"]?)" + re.escape(v) + r"\1(?:\s|;|$)",
                       script, re.M) is not None
        envs.append({"name": k, "value": v, "matched": ok})
    good = all(c["matched"] for c in cmds) and all(e["matched"] for e in envs) and bool(cmds)
    return {"job": job, "verdict": "match" if good else "mismatch", "commands": cmds, "env": envs}


# --- 4. runner state --------------------------------------------------------------------------------------------------------
def runner_busy():
    """Names of running gate units / Playwright processes (Linux only). Read-only."""
    busy = []
    for scope in ([], ["--user"]):
        try:
            p = subprocess.run(["systemctl", *scope, "list-units", "gate*", "--state=active,activating,reloading",
                                "--no-legend", "--plain"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
            busy += [ln.split()[0] for ln in p.stdout.decode("utf-8", "replace").splitlines() if ln.strip()]
        except (OSError, subprocess.TimeoutExpired):
            pass
    try:
        p = subprocess.run(["pgrep", "-af", "playwright"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
        me = str(os.getpid())
        for ln in p.stdout.decode("utf-8", "replace").splitlines():
            pid = ln.split(" ", 1)[0]
            if pid != me and "pgrep" not in ln and TOOL not in ln:
                busy.append("playwright pid " + pid)
    except (OSError, subprocess.TimeoutExpired):
        pass
    return busy


# --- 5./6. running ----------------------------------------------------------------------------------------------------------
def build_command(mode, inner, *, unit, run_dir, memory_max, swap_max, timeout_s, ro, rw, net, env, python_for_sandbox,
                  system_user=None):
    """The full argv for one isolated phase. `inner` is the command inside the sandbox."""
    common = ["-p", f"MemoryMax={memory_max}", "-p", f"MemorySwapMax={swap_max}", "-p", f"RuntimeMaxSec={timeout_s}",
              "-p", "TasksMax=4096", "-p", "KillMode=control-group", "-p", "OOMPolicy=kill",
              "-p", "OOMScoreAdjust=800", "-p", "Nice=10", "-p", "CPUWeight=50", "-p", "IOWeight=50"]
    if mode == "landlock":
        sb = [python_for_sandbox, str(HERE / "sandbox_exec.py"), "--net", net, "--chdir", str(run_dir)]
        for p in ro:
            sb += ["--ro", str(p)]
        for p in rw:
            sb += ["--rw", str(p)]
        for k, v in sorted(env.items()):
            sb += ["--env", f"{k}={v}"]
        return (["systemd-run", "--user", "--wait", "--pipe", "--quiet", "--unit", unit, *common, "--"] + sb
                + ["--"] + list(inner))
    if mode == "system-user":
        if not system_user:
            raise EnvironmentProblem("--isolation system-user needs --system-user NAME")
        props = ["-p", "NoNewPrivileges=yes", "-p", "PrivateTmp=yes", "-p", "PrivateDevices=yes",
                 "-p", "ProtectSystem=strict", "-p", "ProtectHome=tmpfs", "-p", "ProtectKernelTunables=yes",
                 "-p", "ProtectKernelModules=yes", "-p", "ProtectControlGroups=yes", "-p", "RestrictSUIDSGID=yes",
                 "-p", "LockPersonality=yes", "-p", "RestrictNamespaces=yes", "-p", "CapabilityBoundingSet=",
                 "-p", "RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6", "-p", "SystemCallArchitectures=native",
                 "-p", f"WorkingDirectory={run_dir}"]
        if net != "any":
            props += ["-p", "IPAddressDeny=any", "-p", "IPAddressAllow=localhost"]
        for p in rw:
            props += ["-p", f"BindPaths={p}"]
        for p in ro:
            props += ["-p", f"BindReadOnlyPaths={p}"]
        envs = []
        for k, v in sorted(env.items()):
            envs += ["-E", f"{k}={v}"]
        return (["sudo", "-n", "systemd-run", f"--uid={system_user}", f"--gid={system_user}", "--wait", "--pipe",
                 "--quiet", "--unit", unit, *common, *props, *envs, "--"] + list(inner))
    if mode == "none":
        return list(inner)
    raise EnvironmentProblem(f"unknown isolation {mode}")


class _WinJob:
    """Windows only (the test-only --isolation none on the PC): a Job Object holds the whole process tree, so a timeout
    really ends every msys bash / python child (taskkill /T misses children whose parent already exited)."""

    def __init__(self):
        import ctypes
        from ctypes import wintypes
        self.k32 = ctypes.WinDLL("kernel32", use_last_error=True)
        self.k32.CreateJobObjectW.restype = wintypes.HANDLE
        self.handle = self.k32.CreateJobObjectW(None, None)

        class _IO(ctypes.Structure):
            _fields_ = [(n, ctypes.c_ulonglong) for n in ("r", "w", "o", "rb", "wb", "ob")]

        class _Basic(ctypes.Structure):
            _fields_ = [("a", ctypes.c_longlong), ("b", ctypes.c_longlong), ("LimitFlags", wintypes.DWORD),
                        ("c", ctypes.c_size_t), ("d", ctypes.c_size_t), ("e", wintypes.DWORD), ("f", ctypes.c_size_t),
                        ("g", wintypes.DWORD), ("h", wintypes.DWORD)]

        class _Ext(ctypes.Structure):
            _fields_ = [("basic", _Basic), ("io", _IO), ("p", ctypes.c_size_t), ("j", ctypes.c_size_t),
                        ("pp", ctypes.c_size_t), ("pj", ctypes.c_size_t)]

        info = _Ext()
        info.basic.LimitFlags = 0x2000                     # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        self.k32.SetInformationJobObject(wintypes.HANDLE(self.handle), 9, ctypes.byref(info), ctypes.sizeof(info))

    def add(self, proc):
        from ctypes import wintypes
        self.k32.AssignProcessToJobObject(wintypes.HANDLE(self.handle), wintypes.HANDLE(int(proc._handle)))
        import ctypes
        ctypes.WinDLL("ntdll").NtResumeProcess(wintypes.HANDLE(int(proc._handle)))

    def kill(self):
        from ctypes import wintypes
        self.k32.TerminateJobObject(wintypes.HANDLE(self.handle), 1)

    def close(self):
        from ctypes import wintypes
        self.k32.CloseHandle(wintypes.HANDLE(self.handle))


def _kill_tree(proc, job=None):
    try:
        if job is not None:
            job.kill()
        elif os.name == "posix":
            os.killpg(proc.pid, 9)
        else:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL)
    except OSError:
        pass


def unit_state(mode, unit, system_user=None):
    if mode == "none":
        return {}
    cmd = (["systemctl", "--user"] if mode == "landlock" else ["sudo", "-n", "systemctl"])
    try:
        p = subprocess.run(cmd + ["show", unit, "-p", "Result", "-p", "ExecMainStatus", "-p", "ExecMainCode",
                                  "-p", "MemoryPeak"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
        state = dict(ln.split("=", 1) for ln in p.stdout.decode().splitlines() if "=" in ln)
        subprocess.run(cmd + ["reset-failed", unit], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
        return state
    except (OSError, subprocess.TimeoutExpired, ValueError):
        return {}


def run_phase(argv, log_path, timeout_s, env_for_none, mode, unit, system_user=None):
    """Run one phase, its stdout+stderr appended to log_path. Returns (rc, timed_out, unit_state, seconds)."""
    t0 = time.monotonic()
    with open(log_path, "ab") as log:
        log.write(("\n### " + local_stamp() + " $ " + " ".join(argv) + "\n").encode())
        log.flush()
        kw, job = {}, None
        if os.name == "posix":
            kw["start_new_session"] = True
        else:
            job = _WinJob()
            kw["creationflags"] = 0x4                      # CREATE_SUSPENDED: in the job before it can spawn anything
        proc = subprocess.Popen(argv, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                                env=env_for_none if mode == "none" else None, **kw)
        if job is not None:
            job.add(proc)
        timed_out = False
        try:
            rc = proc.wait(timeout=timeout_s + (120 if mode != "none" else 0))
        except subprocess.TimeoutExpired:
            timed_out = True
            if mode != "none":
                stop = (["systemctl", "--user"] if mode == "landlock" else ["sudo", "-n", "systemctl"])
                subprocess.run(stop + ["stop", unit], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
            _kill_tree(proc, job)
            rc = proc.wait()
        if job is not None:
            job.kill()                                     # stragglers of a finished run, too
            job.close()
    st = unit_state(mode, unit, system_user)
    if st.get("Result") == "timeout":
        timed_out = True
    return rc, timed_out, st, round(time.monotonic() - t0, 1)


# --- 7. collecting ----------------------------------------------------------------------------------------------------------
def junit_counts(path):
    size = os.path.getsize(path)
    if size > MAX_XML_BYTES:
        raise ValueError("larger than the XML limit")
    with open(path, "rb") as fh:
        head = fh.read(1 << 16)
    pre = head.split(b"<testsuite", 1)[0]
    if b"<testsuite" not in head:
        raise ValueError("not JUnit")
    if b"<!DOCTYPE" in pre or b"<!ENTITY" in pre:
        raise ValueError("DOCTYPE/ENTITY refused")
    root = ET.parse(path).getroot()
    if root.tag not in ("testsuites", "testsuite"):
        raise ValueError("root is not testsuite(s)")
    c = {"tests": 0, "failures": 0, "errors": 0, "skipped": 0}
    for tc in root.iter("testcase"):
        c["tests"] += 1
        tags = {child.tag for child in tc}
        if "failure" in tags:
            c["failures"] += 1
        elif "error" in tags:
            c["errors"] += 1
        elif "skipped" in tags:
            c["skipped"] += 1
    return c


def walk_evidence(root):
    """Files of the evidence directory, skipping virtualenvs and any nested checkout (a directory holding .git)."""
    for dirpath, dirnames, filenames in os.walk(root):
        keep = []
        for d in sorted(dirnames):
            full = os.path.join(dirpath, d)
            if d in SKIP_DIRS or os.path.islink(full) or os.path.exists(os.path.join(full, ".git")):
                continue
            keep.append(d)
        dirnames[:] = keep
        for f in sorted(filenames):
            p = Path(dirpath) / f
            if p.is_symlink() or not p.is_file():
                continue
            yield p


def check_manifest(evidence, manifest):
    """One vendor SHA256SUMS (paths relative to its own directory). Every listed file is classified: present and matching,
    "missing" (never produced), "changed" (sha256 differs) or "not collectable" (symlink, not a regular file, outside the
    evidence directory). Returns (row, [collectable listed files])."""
    evidence = Path(evidence)
    root = evidence.resolve()
    base = manifest.parent
    prefix = "" if base == evidence else base.relative_to(evidence).as_posix() + "/"
    row = {"manifest": manifest.relative_to(evidence).as_posix(), "sha256": sha256_file(manifest), "listed": 0,
           "matching": 0, "missing": [], "changed": [], "not_collectable": []}
    files = []
    for ln in manifest.read_text(encoding="utf-8", errors="replace").splitlines():
        m = re.match(r"^([0-9a-f]{64}) [ *](.+)$", ln)
        if not m:
            continue
        row["listed"] += 1
        name = m.group(2)
        shown = prefix + name
        target = base / name
        try:
            target.resolve().relative_to(root)
        except (ValueError, OSError):
            row["not_collectable"].append(shown + " (outside the evidence directory)")
            continue
        if not os.path.lexists(target):
            row["missing"].append(shown)
            continue
        if target.is_symlink():
            row["not_collectable"].append(shown + " (symbolic link)")
            continue
        if not target.is_file():
            row["not_collectable"].append(shown + " (not a regular file)")
            continue
        files.append(target)
        if sha256_file(target) != m.group(1):
            row["changed"].append(shown)
        else:
            row["matching"] += 1
    return row, files


def manifest_rows(evidence):
    """Every SHA256SUMS the vendor wrote in the evidence tree (top level, post-step folders, ...), checked."""
    rows, files = [], []
    if not Path(evidence).is_dir():
        return rows, files
    for p in walk_evidence(evidence):
        if p.name == "SHA256SUMS":
            row, listed = check_manifest(evidence, p)
            rows.append(row)
            files += listed
    rows.sort(key=lambda r: (r["manifest"].count("/"), r["manifest"]))
    return rows, files


def vendor_listed(evidence):
    """Files named by any of the vendor's SHA256SUMS files (regular files inside the evidence directory only)."""
    return manifest_rows(evidence)[1]


def manifest_problems(row):
    return row["missing"] or row["changed"] or row["not_collectable"]


def collect(evidence, result_dir):
    junit, logs, other, notes = [], [], [], []
    status = None
    art = Path(result_dir) / "artifacts"
    if not Path(evidence).is_dir():
        return {"junit": junit, "logs": logs, "other": other, "status": None, "notes": ["no evidence directory"],
                "vendor_sha256sums": None, "manifests": []}
    seen, files = set(), []
    rows, listed_files = manifest_rows(evidence)
    listed = {q.resolve() for q in listed_files}
    for p in list(walk_evidence(evidence)) + listed_files:
        key = p.resolve()
        if key not in seen:
            seen.add(key)
            files.append(p)
    for p in files:
        rel = p.relative_to(evidence).as_posix()
        kind = None
        if p.suffix == ".xml":
            try:
                counts = junit_counts(p)
                kind = "junit"
            except (ValueError, ET.ParseError, OSError) as e:
                notes.append(f"{rel}: not used as JUnit ({e})")
                continue
        elif p.suffix == ".log" or p.name in ("stdout", "stderr"):
            kind = "log"
        elif (p.name in ("STATUS.json", "SHA256SUMS", "pip-freeze.txt", "COMMAND_VECTORS.json")
              or p.name.endswith("RESULTS.json") or p.resolve() in listed):
            kind = "other"                     # every file the vendor's own SHA256SUMS lists travels with the result
        if kind is None or p.stat().st_size > MAX_XML_BYTES:
            continue
        dst = art / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, dst)
        row = {"path": rel, "sha256": sha256_file(dst), "bytes": dst.stat().st_size}
        if kind == "junit":
            row.update(counts)
            junit.append(row)
        elif kind == "log":
            logs.append(row)
        else:
            other.append(row)
        if rel == "STATUS.json":
            try:
                raw = json.loads(dst.read_text(encoding="utf-8"))
                if isinstance(raw, dict) and all(isinstance(k, str) and (v is None or type(v) is int)
                                                 for k, v in raw.items()):
                    status = raw
                else:
                    notes.append("STATUS.json: not a {job: int|null} object, ignored")
            except ValueError:
                notes.append("STATUS.json: not JSON, ignored")
    top = next((r for r in rows if r["manifest"] == "SHA256SUMS"), None)
    return {"junit": junit, "logs": logs, "other": other, "status": status, "notes": notes,
            "vendor_sha256sums": top, "manifests": rows}


def evidence_state(evidence):
    """{relative path: (size, mtime_ns)} of the collectable evidence files (lstat only, no file is opened)."""
    if not Path(evidence).is_dir():
        return {}
    out = {}
    for p in walk_evidence(evidence):
        st = p.lstat()
        out[p.relative_to(evidence).as_posix()] = (st.st_size, st.st_mtime_ns)
    return out


def collect_post_step(evidence, result_dir, row, before, after):
    """Copy the files a post-step created or changed (any type) into artifacts/ and write POST_STEP_<n>_SHA256SUMS."""
    art = Path(result_dir) / "artifacts"
    outs, skipped = [], []
    for rel in sorted(k for k in after if before.get(k) != after[k] and not (k == FLOW_DIR or k.startswith(FLOW_DIR + "/"))):
        p = Path(evidence) / rel
        if p.is_symlink() or not p.is_file():
            continue
        if p.stat().st_size > MAX_XML_BYTES:
            skipped.append(f"{rel} (larger than {MAX_XML_BYTES} bytes, not copied)")
            continue
        dst = art / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, dst)
        o = {"path": rel, "sha256": sha256_file(dst), "bytes": dst.stat().st_size}
        if p.suffix == ".xml":
            try:
                o.update(junit_counts(dst))
            except (ValueError, ET.ParseError, OSError):
                pass
        outs.append(o)
    row["outputs"] = outs
    if skipped:
        row["outputs_not_copied"] = skipped
    man = Path(result_dir) / f"POST_STEP_{row['index']}_SHA256SUMS"
    man.write_text("".join(f"{o['sha256']}  {o['path']}\n" for o in outs), encoding="utf-8", newline="\n")
    row["outputs_manifest"] = man.name
    row["outputs_manifest_sha256"] = sha256_file(man)


def decide(res):
    """Overall verdict + reasons."""
    reasons = []
    run = res.get("run") or {}
    if run.get("timed_out"):
        return "TIMEOUT", [f"wall-clock limit {run.get('timeout_s')} s reached"]
    if (run.get("unit_state") or {}).get("Result") == "oom-kill":
        return "OOM", [f"memory limit {run.get('memory_max')} reached (systemd Result=oom-kill)"]
    if run.get("sandbox_failed"):
        return "ERROR", ["the sandbox could not be applied; the vendor script did not run"]
    col = res.get("collected") or {}
    verdict = "PASS"
    if run.get("exit_code") != 0:
        verdict = "FAIL"
        reasons.append(f"run_ha_acceptance.sh exit code {run.get('exit_code')}")
    for j in res.get("jobs", []):
        if j["result"] in ("FAIL", "TIMEOUT", "OOM", "ERROR"):
            verdict = "FAIL"
            reasons.append(f"job {j['name']} {j['result'].lower()} (status {j['status']})"
                           + (f": {j['reason']}" if j.get("reason") else ""))
    if not col.get("junit"):
        verdict = "FAIL"
        reasons.append("no JUnit XML was produced")
    for j in col.get("junit", []):
        if j["failures"] or j["errors"]:
            verdict = "FAIL"
            reasons.append(f"{j['path']}: {j['failures']} failure(s), {j['errors']} error(s)")
    if verdict == "PASS":
        if (res.get("parity") or {}).get("verdict") != "match":
            verdict = "REVIEW"
            reasons.append("workflow parity is not 'match' - a person compares the script with the workflow")
        for row in col.get("manifests") or []:
            if manifest_problems(row):
                verdict = "REVIEW"
                reasons.append(f"the vendor's {row['manifest']} does not hold: {manifest_text(row)}")
        if res.get("isolation", {}).get("mode") == "none":
            verdict = "REVIEW"
            reasons.append("isolation 'none' (test mode) - not acceptance evidence")
        if not res.get("delivery_unchanged", True):
            verdict = "REVIEW"
            reasons.append("a delivered file changed during the run")
    return verdict, reasons


def jobs_from(status, rc, timed_out=False, oom=False):
    if status:
        out = []
        for name, v in status.items():
            out.append({"name": name, "status": v, "result": "NOT_RUN" if v is None else ("PASS" if v == 0 else "FAIL")})
        return out
    if rc is None:
        return []
    return [{"name": "run_ha_acceptance", "status": rc,
             "result": "TIMEOUT" if timed_out else "OOM" if oom else ("PASS" if rc == 0 else "FAIL")}]


def phase_result(rc, timed_out, st):
    if timed_out:
        return "TIMEOUT"
    if (st or {}).get("Result") == "oom-kill":
        return "OOM"
    return "PASS" if rc == 0 else "FAIL"


def extra_jobs(res):
    """The post-steps and the FLOW group as jobs (they count in the verdict like the vendor's own jobs)."""
    out = []
    for ps in res.get("post_steps") or []:
        j = {"name": f"post:{ps['name']}", "status": ps.get("exit_code"), "result": ps["result"]}
        if ps.get("reason"):
            j["reason"] = ps["reason"]
        out.append(j)
    fl = res.get("flow")
    if fl and fl.get("result"):
        j = {"name": f"flow:{FLOW_GROUP}", "status": fl.get("exit_code"), "result": fl["result"]}
        if fl.get("reason"):
            j["reason"] = fl["reason"]
        out.append(j)
    return out


def manifest_text(row):
    if not manifest_problems(row):
        return f"{row['listed']} listed, all present and matching"
    parts = [f"{row['listed']} listed", f"{row['matching']} matching"]
    if row["missing"]:
        parts.append("missing [" + ", ".join(row["missing"]) + "]")
    if row["changed"]:
        parts.append("changed [" + ", ".join(row["changed"]) + "]")
    if row["not_collectable"]:
        parts.append("not collectable [" + ", ".join(row["not_collectable"]) + "]")
    return ", ".join(parts)


def _junit_text(j):
    return f"tests={j['tests']} failures={j['failures']} errors={j['errors']} skipped={j['skipped']}"


def post_step_text(ps):
    head = f"post-step {ps['name']} {','.join(ps['args'])} {ps['result']}"
    if ps.get("reason"):
        return head + f" ({ps['reason']})"
    head += f" (exit {ps.get('exit_code')}, {ps.get('seconds')} s"
    head += (f"; {git_status_text(ps['checkout_before'])})" if ps.get("checkout_before") else ")")
    outs = ps.get("outputs") or []
    head += f": {len(outs)} output files, {ps.get('outputs_manifest')} {ps.get('outputs_manifest_sha256')}"
    if outs and len(outs) <= 12:
        head += " [" + ", ".join(f"{o['path']} {o['sha256']}" + (f" ({_junit_text(o)})" if "tests" in o else "")
                                 for o in outs) + "]"
    if ps.get("outputs_not_copied"):
        head += "; not copied: " + ", ".join(ps["outputs_not_copied"])
    return head


def flow_text(fl, junit):
    out = [f"{FLOW_NAME} {fl['sha256']} verified by {fl['verified_by']}"]
    if fl.get("note"):
        out[0] += f" ({fl['note']})"
    s = f"flow {FLOW_GROUP}={fl.get('result', 'NOT_RUN')}"
    det = []
    if fl.get("tests"):
        det.append(" ".join(fl["tests"]) + f", found by {fl.get('found_by')}")
    if fl.get("reason"):
        det.append(fl["reason"])
    cov = fl.get("coverage") or {}
    if cov.get("covered"):
        det.append(coverage_text(cov))
    elif cov.get("reason") and fl.get("exit_code") is not None:
        det.append(f"run by the harness: {cov['reason']}")
    if fl.get("exit_code") is not None and launcher_text(fl.get("launcher")):
        det.append(launcher_text(fl["launcher"]))
    fx = next((j for j in junit if j["path"] == f"{FLOW_DIR}/FLOW.xml"), None)
    if fx:
        det.append(f"{fx['path']} {fx['sha256']} {_junit_text(fx)}")
    out.append(s + (" (" + "; ".join(det) + ")" if det else ""))
    return out


def inbox_line(res, result_sha):
    d = res.get("delivery") or {}
    ib = res.get("inbox") or {}
    version = ib.get("version") or Path(d.get("folder", "delivery")).name
    parts = [f"run {res['run_id']}", f"commit {d.get('commit', 'unknown')}", f"verdict {res['verdict']}"]
    if res["verdict"] == "REFUSED":
        parts.append("refused: " + "; ".join(res.get("reasons", []))[:300])
    else:
        jobs = res.get("jobs") or []
        if jobs:
            parts.append("jobs " + " ".join(f"{j['name']}={j['result']}" for j in jobs))
        col = res.get("collected") or {}
        top = [j for j in col.get("junit", []) if "/" not in j["path"]]
        nested = [j for j in col.get("junit", []) if "/" in j["path"]]
        for j in top:
            parts.append(f"junit {j['path']} {j['sha256']} (tests={j['tests']} failures={j['failures']} "
                         f"errors={j['errors']} skipped={j['skipped']})")
        if nested:
            parts.append(f"junit-manifest {res.get('junit_manifest_sha256')} ({len(nested)} more JUnit files)")
        for lg in [x for x in col.get("logs", []) if "/" not in x["path"]]:
            parts.append(f"log {lg['path']} {lg['sha256']}")
        if res.get("harness_log_sha256"):
            parts.append(f"full log harness.log {res['harness_log_sha256']}")
        for row in col.get("manifests") or []:
            parts.append(f"vendor {row['manifest']} {row['sha256']}: {manifest_text(row)}")
        if col and not col.get("manifests") and res["verdict"] not in ("VERIFIED_NOT_RUN", "NOT_RUN"):
            parts.append("vendor SHA256SUMS not written")
        for ps in res.get("post_steps") or []:
            parts.append(post_step_text(ps))
        if res.get("flow"):
            parts += flow_text(res["flow"], col.get("junit", []))
        iso = res.get("isolation") or {}
        if iso.get("mode") == "none":
            parts.append(f"isolation none (TEST MODE, no limits) timeout={iso.get('timeout_s')}s")
        elif iso:
            parts.append(f"isolation {iso.get('mode')} MemoryMax={iso.get('memory_max')} timeout={iso.get('timeout_s')}s "
                         f"network {iso.get('network_phase2_run')}")
        if res.get("python_version"):
            parts.append(res["python_version"])
    # vendor-chosen text (paths from its SHA256SUMS, reasons) must not break the INBOX line format
    summary = re.sub(r"[\x00-\x1f\x7f]", "?", "; ".join(parts)).replace("|", "/")
    return f"{local_stamp()} | arx-ha-accept-{version} | ha-acceptance | {result_sha} | " + summary


def summary_md(res):
    d = res.get("delivery") or {}
    lines = [f"# Vendor HA acceptance - {res['verdict']}", "",
             f"- run id: `{res['run_id']}`", f"- tool: {TOOL} {TOOL_VERSION}",
             f"- delivery: `{d.get('folder')}`", f"- commit: `{d.get('commit')}`",
             f"- INBOX line sha256 (CHECKSUMS.sha256): `{(res.get('inbox') or {}).get('sha256')}`",
             f"- started / finished (UTC): {res.get('started_utc')} / {res.get('finished_utc')}", ""]
    if res.get("reasons"):
        lines += ["## Reasons", ""] + [f"- {r}" for r in res["reasons"]] + [""]
    if res.get("checks"):
        lines += ["## Checks before the run", ""] + [f"- {c}" for c in res["checks"]] + [""]
    iso = res.get("isolation") or {}
    if iso:
        lines += ["## Isolation", "", "```", json.dumps(iso, indent=2, sort_keys=True), "```", ""]
    if res.get("jobs"):
        lines += ["## Jobs", "", "| job | result | status |", "|---|---|---|"]
        lines += [f"| {j['name']} | {j['result']} | {j['status']} |" for j in res["jobs"]] + [""]
    col = res.get("collected") or {}
    if col.get("junit"):
        lines += ["## JUnit", "", "| file | tests | failures | errors | skipped | sha256 |", "|---|---|---|---|---|---|"]
        lines += [f"| {j['path']} | {j['tests']} | {j['failures']} | {j['errors']} | {j['skipped']} | `{j['sha256']}` |"
                  for j in col["junit"]] + [""]
    if col.get("logs") or res.get("harness_log_sha256"):
        lines += ["## Logs", "", f"- harness.log (full stdout+stderr): `{res.get('harness_log_sha256')}`"]
        lines += [f"- {x['path']}: `{x['sha256']}`" for x in col.get("logs", [])] + [""]
    if col.get("manifests"):
        lines += ["## Vendor SHA256SUMS files", "", "| manifest | listed | matching | missing | changed | not collectable |",
                  "|---|---|---|---|---|---|"]
        lines += [f"| {r['manifest']} `{r['sha256']}` | {r['listed']} | {r['matching']} | {', '.join(r['missing']) or '-'} | "
                  f"{', '.join(r['changed']) or '-'} | {', '.join(r['not_collectable']) or '-'} |"
                  for r in col["manifests"]] + [""]
    if res.get("post_steps"):
        lines += ["## Post-steps (same sandbox, after the main script)", ""]
        for ps in res["post_steps"]:
            lines += [f"- {post_step_text(ps)}"]
            cb = ps.get("checkout_before")
            if cb and (cb["entries"] or cb["ignored_entries"]):
                lines += ["  - checkout before the post-step (`" + cb["command"] + "`):", "", "    ```"]
                lines += [f"    {ln}" for ln in (cb["porcelain"] + cb["ignored"])[:200]] + ["    ```", ""]
            lines += [f"  - `{o['path']}` `{o['sha256']}` {o['bytes']} bytes" + (f" ({_junit_text(o)})" if "tests" in o else "")
                      for o in ps.get("outputs") or []]
        lines += [""]
    if res.get("flow"):
        lines += ["## FLOW", ""] + [f"- {t}" for t in flow_text(res["flow"], col.get("junit", []))] + [""]
    p = res.get("parity")
    if p:
        lines += ["## Workflow parity (advisory)", "", f"job `{p['job']}`: **{p['verdict']}**", ""]
        lines += [f"- {'OK ' if c['matched'] else 'MISSING'} `{c['command'][:160]}`" for c in p.get("commands", [])]
        lines += [f"- {'OK ' if e['matched'] else 'MISSING'} env {e['name']}={e['value']}" for e in p.get("env", [])]
        lines += [""]
    if col.get("notes"):
        lines += ["## Notes", ""] + [f"- {n}" for n in col["notes"]] + [""]
    lines += ["## INBOX line", "", "```", res.get("inbox_line", ""), "```", ""]
    return "\n".join(lines)


def write_outputs(res, result_dir):
    result_dir = Path(result_dir)
    result_dir.mkdir(parents=True, exist_ok=True)
    nested = [j for j in (res.get("collected") or {}).get("junit", []) if "/" in j["path"]]
    if nested:
        man = result_dir / "JUNIT_SHA256SUMS"
        man.write_text("".join(f"{j['sha256']}  {j['path']}\n" for j in nested), encoding="utf-8", newline="\n")
        res["junit_manifest_sha256"] = sha256_file(man)
    body = {k: v for k, v in res.items() if k not in ("inbox_line",)}
    rj = result_dir / "RESULT.json"
    rj.write_text(json.dumps(body, indent=2, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
    res["inbox_line"] = inbox_line(res, sha256_file(rj))
    (result_dir / "INBOX_LINE.txt").write_text(res["inbox_line"] + "\n", encoding="utf-8", newline="\n")
    (result_dir / "SUMMARY.md").write_text(summary_md(res), encoding="utf-8", newline="\n")
    return res["inbox_line"]


# --- orchestration ----------------------------------------------------------------------------------------------------------
def copy_delivery_readonly(src, dst):
    dst.mkdir()
    for p in sorted(Path(src).iterdir()):
        shutil.copyfile(p, dst / p.name)
        os.chmod(dst / p.name, 0o555 if p.name.endswith(".sh") else 0o444)
    os.chmod(dst, 0o555)


def mark_not_run(res, post_steps, why):
    """Post-steps and the flow that never started (verify-only, environment problem, blocked main phase)."""
    if post_steps and "post_steps" not in res:
        res["post_steps"] = [dict({k: p[k] for k in ("index", "name", "args", "sha256")}, result="NOT_RUN", reason=why)
                             for p in post_steps]
    fl = res.get("flow")
    if fl and not fl.get("result"):
        fl["result"] = "NOT_RUN"
        fl.setdefault("reason", why)


def snapshot(folder):
    return {p.name: (sha256_file(p), p.stat().st_mtime_ns) for p in sorted(Path(folder).iterdir()) if p.is_file()}


def python_version(py):
    try:
        p = subprocess.run([py, "-c", "import sys; print('Python %d.%d.%d' % sys.version_info[:3])"],
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=60)
        return p.stdout.decode().strip() or None
    except OSError:
        return None


def parse_args(argv):
    ap = argparse.ArgumentParser(prog=TOOL, description=__doc__.split("\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("delivery", type=Path, help="the delivery folder")
    ap.add_argument("--inbox", type=Path, required=True, help="the INBOX.md that announced the delivery")
    ap.add_argument("--delivery-name", help="text the INBOX line must contain, e.g. arx-r3-ha-acceptance-rev2a/rc.21")
    ap.add_argument("--work-root", type=Path, required=True, help="runs are created here (fresh directory per run)")
    ap.add_argument("--base-repo", type=Path, help="git repository holding the bundle's prerequisite commits")
    ap.add_argument("--arx-repo", type=Path, help="the Arx git mirror handed to the script (2nd argument), read-only")
    ap.add_argument("--python", help="interpreter handed to the script (4th argument), e.g. a Python 3.14.10")
    ap.add_argument("--isolation", choices=["landlock", "system-user", "none"], default="landlock")
    ap.add_argument("--system-user", help="dedicated user for --isolation system-user")
    ap.add_argument("--insecure-no-isolation", action="store_true", help="required with --isolation none (tests only)")
    ap.add_argument("--network", choices=["offline", "pip-online"], default="offline",
                    help="offline: prefetch the lock, then run without egress (default); pip-online: egress allowed")
    ap.add_argument("--wheelhouse", type=Path, help="shared pip download cache (wheels/sdists)")
    ap.add_argument("--pip-cache", type=Path, help="pip HTTP cache for the prefetch phase")
    ap.add_argument("--memory-max", default="8G")
    ap.add_argument("--swap-max", default="0")
    ap.add_argument("--timeout-min", type=float, default=240.0)
    ap.add_argument("--workflow-job", default="home-assistant", help="workflow job the script must mirror")
    ap.add_argument("--bash", default="bash")
    ap.add_argument("--sandbox-python", default="/usr/bin/python3")
    ap.add_argument("--ro", action="append", type=Path, default=[], help="extra read-only path for the sandbox")
    ap.add_argument("--allow-busy", action="store_true", help="start even while a gate / Playwright runs")
    ap.add_argument("--verify-only", action="store_true", help="checks + unpack only; the vendor script is not run")
    ap.add_argument("--run-id")
    ap.add_argument("--keep-work", action="store_true", help="keep the checkout and virtualenvs after the run")
    ap.add_argument("--post-step", action="append", default=[], metavar="SCRIPT[:ARGS]",
                    help="a further .sh of the delivery run after the main script in the same sandbox; ARGS is a comma "
                         "list of source, arx, evidence, python (default source,evidence); repeatable, run in order")
    ap.add_argument("--post-step-timeout-min", type=float, help="per post-step wall clock (default: --timeout-min)")
    ap.add_argument("--addendum", action="append", type=Path, default=[],
                    help="a vendor addendum folder (flat, CHECKSUMS.sha256, announced by an INBOX line), e.g. FLOW.json")
    ap.add_argument("--flow-test", action="append", default=[], metavar="NODEID",
                    help="pytest node id of the vendor's FLOW test (tests/ha/...); default: FLOW.json 'pytest' or discovery")
    ap.add_argument("--flow-python", default="venv/bin/python",
                    help="the vendor venv's interpreter, relative to the evidence directory (default venv/bin/python)")
    ap.add_argument("--flow-timeout-min", type=float, default=30.0)
    ap.add_argument("--flow-entry", metavar="FILE.py[:FLAG,...]",
                    help="the delivery's pytest entry point for ARX-FLOW, e.g. tools/x/run.py:--full-regression (default: "
                         "FLOW.json 'pytest_entry', else the one run_ha_acceptance.sh forwards pytest arguments to, else "
                         "a generic launcher that imports homeassistant before pytest and passes -p no:respx)")
    ap.add_argument("--flow-always-run", action="store_true",
                    help="run ARX-FLOW even when a focused group of the vendor's run already covered the flow test")
    a = ap.parse_args(argv)
    try:
        a.flow_entry = parse_flow_entry(a.flow_entry) if a.flow_entry is not None else None
    except ValueError as e:
        ap.error(f"--flow-entry: {e}")
    if a.isolation == "none" and not a.insecure_no_isolation:
        ap.error("--isolation none needs --insecure-no-isolation (test use only)")
    try:
        a.post_steps = [parse_post_step(s) for s in a.post_step]
    except ValueError as e:
        ap.error(str(e))
    if len({p["name"] for p in a.post_steps}) != len(a.post_steps):
        ap.error("--post-step: the same script twice")
    fp = a.flow_python.replace("\\", "/")
    if fp.startswith("/") or ".." in fp.split("/") or not re.match(r"^[A-Za-z0-9_./-]+$", fp):
        ap.error("--flow-python must be a plain relative path inside the evidence directory")
    for t in a.flow_test:
        if not FLOW_NODE.match(t) or ".." in t:
            ap.error(f"--flow-test {t!r}: not a tests/ha/.../test_*.py node id")
    # Every path is made absolute here: git later runs with the fresh checkout as its working directory.
    for k in ("delivery", "inbox", "work_root", "base_repo", "arx_repo", "wheelhouse", "pip_cache"):
        if getattr(a, k) is not None:
            setattr(a, k, Path(os.path.abspath(getattr(a, k))))
    a.ro = [Path(os.path.abspath(x)) for x in a.ro]
    a.addendum = [Path(os.path.abspath(x)) for x in a.addendum]
    if a.python and (os.sep in a.python or "/" in a.python):
        a.python = os.path.abspath(a.python)
    return a


def hand_over(box, user):
    """--isolation system-user: the dedicated user owns the sandbox directory for the run (owner-approved sudo)."""
    subprocess.run(["sudo", "-n", "chown", "-R", f"{user}:{user}", str(box)], check=True, timeout=600)


def take_back(box):
    if os.name == "posix":
        subprocess.run(["sudo", "-n", "chown", "-R", f"{os.getuid()}:{os.getgid()}", str(box)], check=False,
                       timeout=600)


def cleanup(box):
    """Delete the bulky parts of a finished run (checkouts, virtualenvs); RESULT, SUMMARY, artifacts and logs stay."""
    def onerror(func, path, _exc):
        try:
            os.chmod(path, 0o700)
            func(path)
        except OSError:
            pass

    for p in [box / "source", box / "prefetch-venv", box / "delivery", box / "arx.git"] + sorted(box.glob("addendum-*")):
        if p.exists():
            for dirpath, dirnames, _f in os.walk(p):
                os.chmod(dirpath, 0o700)
            shutil.rmtree(p, onerror=onerror)
    ev = box / "evidence"
    if ev.is_dir():
        # virtualenvs and checkouts at any depth (a post-step's own worktree, if it did not remove it)
        for dirpath, dirnames, _f in os.walk(ev):
            for d in list(dirnames):
                full = Path(dirpath) / d
                if full.is_symlink():
                    dirnames.remove(d)
                elif d in SKIP_DIRS or os.path.lexists(full / ".git"):
                    shutil.rmtree(full, onerror=onerror)
                    dirnames.remove(d)


def main(argv=None):
    a = parse_args(argv)
    started = utc_now()
    run_id = a.run_id or f"wkha-{started.strftime('%Y%m%dT%H%M%SZ')}-{uuid.uuid4().hex[:6]}"
    if not re.match(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$", run_id):
        print("bad --run-id", file=sys.stderr)
        return EXIT_USAGE
    # Layout: <work-root>/<run-id>/{harness.log, result/} belong to the harness; box/ is the ONLY writable place of the
    # vendor code (source checkout, read-only delivery copy, home, tmp, evidence).
    run_dir = Path(a.work_root).resolve() / run_id
    run_dir.mkdir(parents=True, exist_ok=False)
    box = run_dir / "box"
    box.mkdir()
    if os.name == "posix":
        # No set-group-id bit below the run (a setgid work root, e.g. the system-user layout's runs/, would pass it on):
        # the sandbox has RestrictSUIDSGID=yes, so any chmod that keeps an inherited S_ISGID (setuptools copytree ->
        # copystat) fails with EPERM. Also no group/other write. The group (inherited) still lets the dedicated user in.
        os.chmod(run_dir, 0o750)
        os.chmod(box, 0o700)
    result_dir = run_dir / "result"
    res = {"tool": TOOL, "tool_version": TOOL_VERSION, "run_id": run_id, "started_utc": started.isoformat(),
           "platform": f"{platform.system()} {platform.machine()}", "checks": [], "reasons": []}
    delivery = Path(a.delivery).resolve()
    src = box / "source"
    try:
        info = check_delivery(delivery)
        before = snapshot(delivery)
        res["delivery"] = {k: v for k, v in info.items() if k != "script_text"}
        res["checks"].append(f"folder: {len(info['files']) + 1} files, all listed in CHECKSUMS.sha256 and matching")
        res["inbox"] = find_inbox_line(a.inbox, info, a.delivery_name)
        res["checks"].append(f"INBOX line '{res['inbox']['version']}' carries sha256(CHECKSUMS.sha256) and the commit"
                             + (f"; named {', '.join(res['inbox']['verified_named_files'])} sha256 match"
                                if res["inbox"]["verified_named_files"] else ""))
        sf = delivery / info["source_file"]
        if info["source_file"] == "SOURCE.bundle":
            res["source"] = unpack_bundle(sf, src, info["commit"], info["ref"], a.base_repo)
        else:
            res["source"] = unpack_tar(sf, src, info["commit"], run_dir)
            shutil.rmtree(run_dir / "tar-extract", ignore_errors=True)
        res["source"].update(verify_checkout(src, info["commit"]))
        res["checks"].append(f"fresh checkout of {info['source_file']}: HEAD = {info['commit']}, "
                             "git status --porcelain (incl. ignored/untracked) empty")
        res["workflows"] = verify_workflows(src, info["workflows"])
        res["checks"] += [f"{w['path']} sha256 = {w['declared_by']}" for w in res["workflows"]]
        ha = next(w for w in res["workflows"] if w["declared_by"] == "HA_WORKFLOW.sha256")
        res["parity"] = workflow_parity((src / ha["path"]).read_text(encoding="utf-8", errors="replace"),
                                        a.workflow_job, info["script_text"])
        res["checks"].append(f"workflow parity (job {a.workflow_job}): {res['parity']['verdict']}")
        post_steps = check_post_steps(a.post_steps, info, delivery)
        if post_steps:
            res["checks"].append("post-step(s) " + ", ".join(f"{p['name']} ({','.join(p['args'])})" for p in post_steps)
                                 + ": files of the delivery (CHECKSUMS.sha256), script contract kept")
        addenda = [check_addendum(x, a.inbox) for x in a.addendum]
        add_before = [snapshot(Path(ad["folder"])) for ad in addenda]
        res["addenda"] = [{k: v for k, v in ad.items()} for ad in addenda]
        res["checks"] += [f"addendum {ad['name']}: {len(ad['files']) + 1} files, all listed in CHECKSUMS.sha256 and "
                          f"matching; INBOX line '{ad['inbox_version']}' carries sha256(CHECKSUMS.sha256)" for ad in addenda]
        flow = locate_flow(info, delivery, addenda)
        if flow:
            obj = flow.pop("object")
            if flow.get("problem"):
                flow.update(tests=[], reason=flow["problem"])
            else:
                flow.update(discover_flow_tests(src, obj, a.flow_test))
                if flow.get("tests"):
                    flow["launcher"] = resolve_flow_launcher(src, obj, a.flow_entry, info["script_text"])
                    if flow["launcher"].get("kind") is None:
                        flow["reason"] = flow["launcher"]["reason"]
            res["flow"] = flow
            res["checks"].append(f"{FLOW_NAME} {flow['sha256']} verified by {flow['verified_by']}; flow test: "
                                 + (" ".join(flow["tests"]) + f" (found by {flow['found_by']})" if flow.get("tests")
                                    else f"none ({flow.get('reason')})")
                                 + (f"; {launcher_text(flow.get('launcher'))}" if launcher_text(flow.get("launcher"))
                                    else f"; {flow['reason']}" if flow.get("tests") and flow.get("reason") else "")
                                 + ("; the test reads " + FLOW_ENV_NAME if flow.get("reads_flow_json_env") else
                                    "; the test does not read " + FLOW_ENV_NAME if flow.get("tests") else ""))
        elif a.flow_test:
            res["checks"].append("--flow-test given, but no FLOW.json in the delivery or an addendum: no flow run")
    except Refused as e:
        res["verdict"], res["reasons"] = "REFUSED", [str(e)]
        res["finished_utc"] = utc_now().isoformat()
        if "delivery" not in res:                  # refused before parsing: still name the folder and the claimed commit
            res["delivery"] = {"folder": str(delivery)}
            try:
                c = (delivery / "SOURCE_COMMIT.txt").read_text(encoding="utf-8", errors="replace").strip()
                if COMMIT_RE.match(c):
                    res["delivery"]["commit"] = c
            except OSError:
                pass
        line = write_outputs(res, result_dir)
        if not a.keep_work:
            cleanup(box)
        print(f"REFUSED: {e}", file=sys.stderr)
        print(line)
        return EXIT_REFUSED

    if a.verify_only:
        res["verdict"], res["reasons"] = "VERIFIED_NOT_RUN", ["--verify-only: the vendor script was not run"]
        mark_not_run(res, post_steps, "--verify-only")
        res["finished_utc"] = utc_now().isoformat()
        print(write_outputs(res, result_dir))
        if not a.keep_work:
            cleanup(box)
        return EXIT_PASS

    try:
        if a.isolation != "none" and not sys.platform.startswith("linux"):
            raise EnvironmentProblem("isolated runs need Linux")
        if sys.platform.startswith("linux") and not a.allow_busy:
            busy = runner_busy()
            if busy:
                raise EnvironmentProblem("runner busy: " + ", ".join(busy[:5]))
        if not a.python:
            raise EnvironmentProblem("--python is required for a run")
        if a.isolation != "none" and not a.arx_repo:
            raise EnvironmentProblem("--arx-repo is required for an isolated run")
        if a.network == "offline" and not a.wheelhouse:
            raise EnvironmentProblem("--network offline needs --wheelhouse")
        if a.isolation == "system-user" and not a.system_user:
            raise EnvironmentProblem("--isolation system-user needs --system-user NAME")
        if a.isolation == "system-user" and not run_id.startswith("wkha-"):
            raise EnvironmentProblem("--isolation system-user: the run id must start with wkha- (sudoers rule)")
    except EnvironmentProblem as e:
        res["verdict"], res["reasons"] = "NOT_RUN", [str(e)]
        mark_not_run(res, post_steps, "the run did not start")
        res["finished_utc"] = utc_now().isoformat()
        print(write_outputs(res, result_dir))
        print(f"NOT RUN: {e}", file=sys.stderr)
        if not a.keep_work:
            cleanup(box)
        return EXIT_ENV

    res["python_version"] = python_version(a.python)
    dcopy = box / "delivery"
    copy_delivery_readonly(delivery, dcopy)
    for i, ad in enumerate(addenda, 1):
        copy_delivery_readonly(Path(ad["folder"]), box / f"addendum-{i}")
    home, tmp = box / "home", box / "tmp"
    home.mkdir()
    tmp.mkdir()
    evidence = box / "evidence"          # created by the vendor script (it refuses an existing directory)
    log_path = run_dir / "harness.log"
    timeout_s = int(a.timeout_min * 60)
    if a.arx_repo:
        # A per-run mirror clone that BORROWS the objects of the read-only Arx mirror (alternates): cheap, and whatever the
        # vendor code writes (refs, worktrees, new objects) lands in box/, never in the shared mirror.
        arx = box / "arx.git"
        try:
            git(["clone", "-q", "--mirror", "--shared", str(a.arx_repo.resolve()), str(arx)], timeout=1800)
        except Refused as e:                       # our own mirror, not the vendor's fault
            res["verdict"], res["reasons"] = "NOT_RUN", [f"cannot clone the Arx mirror: {e}"]
            mark_not_run(res, post_steps, "the run did not start")
            res["finished_utc"] = utc_now().isoformat()
            print(write_outputs(res, result_dir))
            if not a.keep_work:
                cleanup(box)
            return EXIT_ENV
        res["arx_repo"] = {"mirror": str(a.arx_repo.resolve()), "per_run_clone": str(arx),
                           "head": git(["rev-parse", "HEAD"], cwd=arx, check=False)[1].strip()}
    else:
        arx = box / "no-arx-repo"
        arx.mkdir()
    gitcfg = home / ".gitconfig"
    gitcfg.write_text("[safe]\n" + "".join(f"\tdirectory = {Path(p).resolve().as_posix()}\n" for p in (src, arx))
                      + "\tdirectory = " + (box / "evidence").resolve().as_posix() + "/*\n"
                      + "[user]\n\tname = arx-acceptance\n\temail = acceptance@invalid\n", encoding="utf-8")
    py_dir = Path(a.python).resolve().parent.parent if a.isolation != "none" else None
    wh = Path(a.wheelhouse).resolve() if a.wheelhouse else None
    ro = [p for p in [py_dir, a.arx_repo and a.arx_repo.resolve(), wh] + [Path(x).resolve() for x in a.ro] if p]
    rw = [box]
    base_env = {"HOME": str(home), "TMPDIR": str(tmp), "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8",
                "PATH": "/usr/local/bin:/usr/bin:/bin", "XDG_CACHE_HOME": str(home / ".cache"),
                "PIP_DISABLE_PIP_VERSION_CHECK": "1", "PIP_CACHE_DIR": str(home / ".cache" / "pip"),
                "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(gitcfg), "GIT_TERMINAL_PROMPT": "0",
                "PYTHONUNBUFFERED": "1"}
    if a.isolation == "none":
        base_env["PATH"] = os.environ.get("PATH", base_env["PATH"])
        for k in ("SYSTEMROOT", "COMSPEC", "PATHEXT", "WINDIR"):
            if k in os.environ:
                base_env[k] = os.environ[k]
    res["isolation"] = {"mode": a.isolation, "memory_max": a.memory_max, "swap_max": a.swap_max, "timeout_s": timeout_s,
                        "network_phase1_prefetch": "any (pip download of the lock only)" if a.network == "offline"
                        else "skipped",
                        "network_phase2_run": ("TCP connect to ports >= 1024 only, PIP_NO_INDEX + wheelhouse"
                                               if a.isolation == "landlock" else "localhost only (IPAddressDeny)"
                                               if a.isolation == "system-user" else "not restricted (test mode)")
                        if a.network == "offline" else "any (pip-online)",
                        "read_only": [str(p) for p in ro], "read_write": [str(p) for p in rw],
                        "system_user": a.system_user}
    res["run"] = {"timeout_s": timeout_s, "memory_max": a.memory_max}
    # read before box/ is handed over: in system-user mode box/ is 0700 and owned by the dedicated user until take_back
    has_build_lock = (dcopy / "requirements-build.lock.txt").exists()
    if a.isolation == "system-user":
        # ProtectHome=tmpfs hides /home except the bound paths: use the real interpreter, not a symlink beside it
        a.python = str(Path(a.python).resolve())
        hand_over(box, a.system_user)

    try:
        # phase 1: prefetch the locked requirements into the shared wheelhouse (pip only, no vendor code)
        if a.network == "offline":
            wh.mkdir(parents=True, exist_ok=True)
            venv = box / "prefetch-venv"
            reqs = ["-r", str(dcopy / "requirements-ha.lock.txt")]
            if has_build_lock:
                reqs += ["-r", str(dcopy / "requirements-build.lock.txt")]
            vpy = venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
            rq = " ".join(sh_quote(Path(x).as_posix() if x != '-r' else x) for x in reqs)
            # download every locked file, then turn the locked sdists into wheels while the network is still on: pip's
            # isolated build needs build dependencies (e.g. Cython) that are not in the lock, and phase 2 is offline
            script = (f"set -e; {sh_quote(a.python)} -m venv {sh_quote(venv.as_posix())}; "
                      f"{sh_quote(vpy.as_posix())} -m pip download --no-deps --dest {sh_quote(wh.as_posix())} {rq}; "
                      f"{sh_quote(vpy.as_posix())} -m pip wheel --no-deps --wheel-dir {sh_quote(wh.as_posix())} {rq}")
            pc = Path(a.pip_cache).resolve() if a.pip_cache else None
            if pc:
                pc.mkdir(parents=True, exist_ok=True)
            env1 = dict(base_env, PIP_CACHE_DIR=str(pc or (home / ".cache" / "pip")))
            rw1 = rw + [wh] + ([pc] if pc else [])
            ro1 = [p for p in ro if p != wh]
            argv1 = build_command(a.isolation, [a.bash, "-c", script], unit=f"{run_id}-prefetch", run_dir=box,
                                  memory_max="4G", swap_max=a.swap_max, timeout_s=3600, ro=ro1, rw=rw1, net="any",
                                  env=env1, python_for_sandbox=a.sandbox_python, system_user=a.system_user)
            rc1, to1, st1, sec1 = run_phase(argv1, log_path, 3600, env1, a.isolation, f"{run_id}-prefetch", a.system_user)
            res["prefetch"] = {"exit_code": rc1, "timed_out": to1, "unit_state": st1, "seconds": sec1}
            if rc1 != 0 or to1:
                res["reasons"].append(f"prefetch of the locked requirements failed (exit {rc1}); see harness.log")

        # phase 2: the vendor script, from the read-only copy of the delivery
        env2 = dict(base_env)
        if a.network == "offline":
            env2.update({"PIP_NO_INDEX": "1", "PIP_FIND_LINKS": wh.as_posix()})
        inner = [a.bash, (dcopy / "run_ha_acceptance.sh").as_posix(), src.as_posix(), arx.as_posix(), evidence.as_posix(),
                 a.python]
        argv2 = build_command(a.isolation, inner, unit=run_id, run_dir=box, memory_max=a.memory_max,
                              swap_max=a.swap_max, timeout_s=timeout_s, ro=ro, rw=rw,
                              net="no-low-ports" if a.network == "offline" else "any", env=env2,
                              python_for_sandbox=a.sandbox_python, system_user=a.system_user)
        res["run"]["argv"] = argv2
        rc, timed_out, st, secs = run_phase(argv2, log_path, timeout_s, env2, a.isolation, run_id, a.system_user)
        res["run"].update({"exit_code": rc, "timed_out": timed_out, "unit_state": st, "seconds": secs})

        # Post-steps and the FLOW group: the same sandbox, user, network rules, memory limit and environment as phase 2.
        blocked = ("the main script timed out" if timed_out
                   else "the main script hit the memory limit" if st.get("Result") == "oom-kill"
                   else "the main phase exited 120 (the sandbox may not have been applied)" if rc == 120 else None)
        net2 = "no-low-ports" if a.network == "offline" else "any"

        def while_readable(fn):
            # system-user mode: box/ belongs to the dedicated user while it runs; the harness reads it only after
            # taking it back (the vendor's units have ended: KillMode=control-group), then hands it over again
            if a.isolation == "system-user":
                take_back(box)
                try:
                    return fn()
                finally:
                    hand_over(box, a.system_user)
            return fn()

        def readable_state():
            return while_readable(lambda: evidence_state(evidence))

        res["post_steps"] = []
        argmap = {"source": src.as_posix(), "arx": arx.as_posix(), "evidence": evidence.as_posix(), "python": a.python}
        post_timeout_s = int((a.post_step_timeout_min or a.timeout_min) * 60)
        gdir = box / GIT_STATUS_DIR
        for ps in post_steps:
            row = dict({k: ps[k] for k in ("index", "name", "args", "sha256")}, unit=f"{run_id}-post{ps['index']}")
            res["post_steps"].append(row)
            if blocked:
                row.update(result="NOT_RUN", reason=blocked)
                continue
            # the checkout as the post-step will find it (e.g. files the main script left behind)
            gname = f"POST_STEP_{ps['index']}_GIT_STATUS.txt"
            inner_g = [a.bash, "-c", GIT_STATUS_SCRIPT, "arx-git-status", src.as_posix(), gdir.as_posix(), gname]
            argv_g = build_command(a.isolation, inner_g, unit=f"{row['unit']}-git", run_dir=box, memory_max="1G",
                                   swap_max=a.swap_max, timeout_s=300, ro=ro, rw=rw, net=net2, env=env2,
                                   python_for_sandbox=a.sandbox_python, system_user=a.system_user)
            grc, _gto, _gst, _gsec = run_phase(argv_g, log_path, 300, env2, a.isolation, f"{row['unit']}-git",
                                               a.system_user)
            row["_before"], cb = while_readable(lambda: (evidence_state(evidence), read_git_status(gdir, gname, grc)))
            result_dir.mkdir(parents=True, exist_ok=True)
            (result_dir / gname).write_text(cb.pop("text"), encoding="utf-8", newline="\n")
            cb.update(file=gname, sha256=sha256_file(result_dir / gname))
            row["checkout_before"] = cb
            inner_p = [a.bash, (dcopy / ps["name"]).as_posix()] + [argmap[x] for x in ps["args"]]
            argv_p = build_command(a.isolation, inner_p, unit=row["unit"], run_dir=box, memory_max=a.memory_max,
                                   swap_max=a.swap_max, timeout_s=post_timeout_s, ro=ro, rw=rw, net=net2, env=env2,
                                   python_for_sandbox=a.sandbox_python, system_user=a.system_user)
            row["argv"] = argv_p
            prc, pto, pst, psec = run_phase(argv_p, log_path, post_timeout_s, env2, a.isolation, row["unit"],
                                            a.system_user)
            row.update(exit_code=prc, timed_out=pto, unit_state=pst, seconds=psec, result=phase_result(prc, pto, pst))
        post_end_state = readable_state() if any("_before" in r for r in res["post_steps"]) else None

        fl = res.get("flow")
        if fl and not fl.get("result") and fl.get("tests") and not blocked and (fl.get("launcher") or {}).get("kind"):
            # covered already by a focused group of the vendor's own run? Only when the test takes nothing from the
            # verified FLOW.json (the vendor's groups run it without ARX_FLOW_JSON) and no --flow-always-run.
            if a.flow_always_run:
                fl["coverage"] = {"covered": False, "reason": "--flow-always-run"}
            elif fl.get("reads_flow_json_env"):
                fl["coverage"] = {"covered": False, "reason": f"the flow test reads {FLOW_ENV_NAME}; the vendor's own "
                                                              "groups ran it without the verified FLOW.json"}
            else:
                fl["coverage"] = while_readable(lambda: flow_coverage(evidence, fl["tests"]))
            cov = fl["coverage"]
            if cov.get("covered"):
                if cov["outcome"] == "passed":
                    fl["result"] = "COVERED"
                else:
                    fl.update(result="FAIL", reason="the focused group that ran the flow test failed it")
        if fl and not fl.get("result"):
            if not fl.get("tests") or not (fl.get("launcher") or {}).get("kind"):
                fl["result"] = "NOT_RUN"
            elif blocked:
                fl.update(result="NOT_RUN", reason=blocked)
            else:
                env_f = dict(env2, ARX_FLOW_JSON=(box / fl["box_dir"] / FLOW_NAME).as_posix(), ARX_FLOW_GROUP=FLOW_GROUP,
                             PYTHONDONTWRITEBYTECODE="1")
                junit_f = f"{evidence.as_posix()}/{FLOW_DIR}/FLOW.xml"
                inner_f = [a.bash, "-c", FLOW_SCRIPT, "arx-flow", src.as_posix(), evidence.as_posix(),
                           a.flow_python.replace("\\", "/"), *flow_launch_args(fl["launcher"], junit_f, fl["tests"])]
                fl["unit"] = f"{run_id}-flow"
                flow_timeout_s = int(a.flow_timeout_min * 60)
                argv_f = build_command(a.isolation, inner_f, unit=fl["unit"], run_dir=box, memory_max=a.memory_max,
                                       swap_max=a.swap_max, timeout_s=flow_timeout_s, ro=ro, rw=rw, net=net2, env=env_f,
                                       python_for_sandbox=a.sandbox_python, system_user=a.system_user)
                fl["argv"] = argv_f
                frc, fto, fst, fsec = run_phase(argv_f, log_path, flow_timeout_s, env_f, a.isolation, fl["unit"],
                                                a.system_user)
                fl.update(exit_code=frc, timed_out=fto, unit_state=fst, seconds=fsec)
                if frc == FLOW_NO_PYTHON and not fto:
                    fl.update(result="NOT_RUN", reason=f"no interpreter at <evidence>/{a.flow_python} "
                                                       "(the main script did not leave its venv)")
                elif frc == 5 and not fto:
                    fl.update(result="FAIL", reason="pytest collected no tests")
                else:
                    fl["result"] = phase_result(frc, fto, fst)
    finally:
        if a.isolation == "system-user":
            take_back(box)                 # also when the harness itself fails mid-run: never leave box/ with the user
    res["run"]["sandbox_failed"] = rc == 120 and not evidence.exists()
    result_dir.mkdir(parents=True, exist_ok=True)
    collected = collect(evidence, result_dir)
    ran = [r for r in res["post_steps"] if "_before" in r]
    for i, row in enumerate(ran):
        after_state = ran[i + 1]["_before"] if i + 1 < len(ran) else post_end_state
        collect_post_step(evidence, result_dir, row, row.pop("_before"), after_state)
    shutil.copyfile(log_path, result_dir / "harness.log")
    res["harness_log_sha256"] = sha256_file(result_dir / "harness.log")
    res["collected"] = collected
    res["jobs"] = jobs_from(collected["status"], rc, timed_out, st.get("Result") == "oom-kill") + extra_jobs(res)
    after = snapshot(delivery)
    copy_ok = all((dcopy / n).is_file() and sha256_file(dcopy / n) == before[n][0] for n in before)
    add_ok = all(snapshot(Path(ad["folder"])) == add_before[i] for i, ad in enumerate(addenda))
    res["delivery_unchanged"] = (after == before) and copy_ok and add_ok
    verdict, reasons = decide(res)
    res["verdict"] = verdict
    res["reasons"] = res["reasons"] + reasons
    res["finished_utc"] = utc_now().isoformat()
    line = write_outputs(res, result_dir)
    if not a.keep_work:
        cleanup(box)
    print(line)
    print(f"{verdict}: {run_dir}", file=sys.stderr)
    return EXIT_PASS if verdict == "PASS" else EXIT_FAIL


def sh_quote(s):
    s = str(s)
    if re.match(r"^[A-Za-z0-9_./:=@%+-]+$", s):
        return s
    return "'" + s.replace("'", "'\"'\"'") + "'"


if __name__ == "__main__":
    sys.exit(main())
