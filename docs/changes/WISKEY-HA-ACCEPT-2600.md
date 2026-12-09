# WISKEY-HA-ACCEPT-2600 - vendor HA acceptance runs on the Arx runner instead of GitHub Actions

Branch `pilot/WISKEY-HA-ACCEPT-2600`, base `origin/release/2590-all` @ `65412ec02`. Tooling only (`scripts/wiskey_accept/`),
no product code, no UI.

## Why

The owner decided: no GitHub Actions and no paid runs for the vendor (WisKey). Their HA acceptance job (Home Assistant
2026.11.1 on Python 3.14.10) now runs on the Arx Linux test runner. The contract with the vendor is the unified Arx reply of
09.12, section 2.3 (private): per package commit the vendor delivers a git bundle (or tar) of the exact commit, one
`run_ha_acceptance.sh`, a locked requirements file and the sha256 of the workflow file, announced by an INBOX line; Arx
runs it and publishes run id, commit, a result per job and the sha256 of the JUnit file and of the log.

**Nothing vendor-specific is in this repository.** The vendor code, bundles, base history, delivery paths and run
instructions stay in private folders (`private/wiskey-accept/`, the vendor's delivery folder). The scripts here are
generic: any vendor delivery that follows the folder contract below can be run.

## Files

| file | what |
|---|---|
| `scripts/wiskey_accept/run_vendor_acceptance.py` | the harness (stdlib only): verify, unpack, run isolated, collect, report |
| `scripts/wiskey_accept/sandbox_exec.py` | the unprivileged Linux sandbox launcher (Landlock + seccomp + no_new_privs), stdlib only |
| `scripts/wiskey_accept/install_runner_env.sh` | idempotent runner setup (uv, Python 3.14.10, wheelhouse, Arx mirror, probes); `--check` is read-only |
| `scripts/wiskey_accept/setup_system_user.sh` | **owner approval only**: the dedicated system user for the stronger isolation mode |
| `scripts/wiskey_accept/selftest_run_vendor_acceptance.py` | tests on fake deliveries (PC + Linux; `RunnerIsolated`: runner only) |
| `scripts/wiskey_accept/install_removal_check.py` (+ `ha_lifecycle_driver.py`, `selftest_install_removal_check.py`) | install a signed package from its zip into a throwaway HA, remove it, check the clean-removal checklist (section below) |

## The delivery folder contract (what the harness accepts)

A flat folder of regular files (no sub-directories, no symlinks, at most 64 files, 1 GiB each, safe names):

- `CHECKSUMS.sha256` - `sha256sum` lines for **every** other file. `sha256(CHECKSUMS.sha256)` is the 4th field of the
  delivery's INBOX line. An unlisted file, a listed-but-missing file or a wrong hash is a refusal.
- exactly one of `SOURCE.bundle` (git bundle v2/v3; prerequisites allowed only with `--base-repo`), `SOURCE.tar`,
  `SOURCE.tar.gz` (a checkout **with** its `.git`; a plain tree cannot prove its commit).
- `SOURCE_COMMIT.txt` (one full lowercase hash), optional `SOURCE_REF.txt` (`refs/heads/...` or `refs/tags/...`).
- `run_ha_acceptance.sh` - called as `bash run_ha_acceptance.sh SOURCE_CHECKOUT ARX_GIT EVIDENCE_DIR PYTHON`; it creates
  `EVIDENCE_DIR` itself and writes JUnit XML + logs there (optionally `STATUS.json` `{job: exit code | null}` and
  `SHA256SUMS`). It must not contain `-k`, `--deselect` or `sudo` outside comments (refused).
- `requirements-ha.lock.txt` (+ optional `requirements-build.lock.txt`): `name==version` lines only. URLs, `-e`, `-r`,
  `--index-url`/`--extra-index-url`/`-f` and ranges are refused (they could redirect pip).
- `HA_WORKFLOW.sha256` - `"<sha256>  .github/workflows/<file>.yml"`; any further `*_WORKFLOW.sha256` the same way; an
  optional `HA_WORKFLOW.yml` copy must hash to the same value.

INBOX line (`<date> | <version> | <channel> | <sha256> | <summary>`): the line whose sha256 is `sha256(CHECKSUMS.sha256)`
(and, with `--delivery-name`, whose summary names the folder) must name the full commit of `SOURCE_COMMIT.txt`; a
`<file> SHA256 <hex>` it names for a delivered file (e.g. `SOURCE.bundle SHA256 ...`) must match.

## What one run does

1. **Delivery checks** (above). Then a snapshot (sha256 + mtime) of every delivered file.
2. **Fresh unpack**: `git init` of a new directory; for a delta bundle the base repository's tags, then the prerequisites
   by hash (protocol v2), then (only if needed) its branches; `git bundle verify`; fetch of **every** bundle ref (a pilot
   bundle carries the previous candidates its rollback test needs) with `fetch.fsckObjects`; detached checkout of the commit.
   A tar is extracted with `tarfile` filter `data`, then **cloned** (`--no-local`) - git never runs inside the vendor's own
   `.git` (its config could name programs, e.g. `core.fsmonitor`) - and the tar's files are compared byte for byte with the
   commit. Then `HEAD == SOURCE_COMMIT` and `git status --porcelain --ignored --untracked-files=all` empty. All git calls
   run with no system/global config, hooks off, `protocol.allow=never` except `file`.
3. **Workflow**: the declared workflow file(s) in the checkout must hash to the declared sha256 (refusal otherwise).
   **Parity (advisory)**: the `run:` commands and `env:` pairs of the workflow job (`--workflow-job`, default
   `home-assistant`) are compared with `run_ha_acceptance.sh` (tokens, `${{ ... }}` expressions dropped). A mismatch makes
   the verdict `REVIEW` (a person compares), never `PASS`.
4. **Runner guard** (Linux): no start while a `gate*` unit (system or user) or a Playwright process runs (`--allow-busy`
   overrides) - the runner has OOM-killed gate shards before.
5. **Phase 1 - prefetch** (network on): `python -m venv` + `pip download --no-deps` of the locked requirements into the
   shared wheelhouse. No vendor code runs (pip may build an sdist's metadata - third-party code pinned by the lock, inside
   the same sandbox). Memory 4G, 1 h.
6. **Phase 2 - the vendor script**, from a **read-only copy** of the delivery, isolated (next section), with
   `PIP_NO_INDEX=1`, `PIP_FIND_LINKS=<wheelhouse>`: the script's own `pip install` resolves from the prefetched lock only.
   A lock that is incomplete therefore fails here - that is the contract ("locked requirements") being enforced.
   `--network pip-online` skips phase 1 and allows egress (diagnosis only; recorded in the result).
7. **Collect**: every JUnit XML (DOCTYPE/ENTITY refused, 256 MiB cap, counted per `testcase`) and log of the evidence
   directory, plus every file the vendor's own `SHA256SUMS` names; the vendor's `SHA256SUMS` is re-checked; virtualenvs and
   nested checkouts are skipped. The delivery snapshot is compared again (originals and the read-only copy).
8. **Outputs** in `<work-root>/<run-id>/result/`: `RESULT.json`, `SUMMARY.md`, `harness.log` (full stdout+stderr of both
   phases), `artifacts/` (copies of the collected files), `JUNIT_SHA256SUMS` (nested JUnit files), `INBOX_LINE.txt`; the
   INBOX line is printed. The checkout and virtualenvs are deleted afterwards (`--keep-work` keeps them).

9. **Post-steps** (optional, `--post-step SCRIPT[:ARGS]`, repeatable, added 09.12 for the next vendor round): after the
   main script, further vendor scripts **of the same delivery** (so `CHECKSUMS.sha256` covers them, and the `-k` /
   `--deselect` / `sudo` rule applies) run one after another in the **same sandbox**: same isolation mode and user, same
   phase-2 network rules, same `MemoryMax`, same environment, the same `box/`; own transient unit `<run-id>-post<n>`, wall
   clock `--post-step-timeout-min` (default `--timeout-min`). Arguments from `source`, `arx`, `evidence`, `python`
   (default `source,evidence`, the vendor's documented `CHECKOUT EVIDENCE`). A post-step does not start when the main
   script timed out, hit the memory limit or exited 120 (sandbox), and is then `NOT_RUN` with that reason. Its outputs are
   the evidence files it created or changed (exact: `lstat` state before and after; in system-user mode the harness takes
   `box/` back for that read and hands it over again - it never reads `box/` while the dedicated user owns it); every
   output, any type, is copied to `artifacts/` and listed in `result/POST_STEP_<n>_SHA256SUMS`. Result `PASS` / `FAIL` /
   `TIMEOUT` / `OOM` as job `post:<script>`; a failing post-step fails the run. **Before** each post-step (harness
   1.2.0) the checkout's `git status --porcelain=v1 --ignored` is taken in the same sandbox (unit `<run-id>-post<n>-git`,
   `GIT_OPTIONAL_LOCKS=0`; the harness never runs git in the vendor-writable checkout outside the sandbox) and kept as
   `result/POST_STEP_<n>_GIT_STATUS.txt` + `post_steps[].checkout_before` (porcelain entries, ignored entries, exit
   code); the INBOX part and SUMMARY name the entries, so a post-step that stops at its own clean-checkout precondition
   shows what the main script left behind.
10. **FLOW** (optional): `FLOW.json` in the delivery (verified by its `CHECKSUMS.sha256`) or in an **addendum**
   (`--addendum DIR`, repeatable: a flat folder whose `CHECKSUMS.sha256` lists every file and whose
   `sha256(CHECKSUMS.sha256)` is the 4th field of an INBOX line - anything else is `REFUSED`, like a delivery; the
   delivery's own `FLOW.json` wins, a differing copy is noted). The flow test is looked up in the checkout: `--flow-test
   NODEID`, else `FLOW.json` key `"pytest"` (a node id or a list), else every `tests/ha/**/test_*.py` whose text names
   `FLOW.json` or reads `ARX_FLOW_JSON` (the latter since harness 1.2.1); node ids must be `tests/ha/.../test_*.py[::...]` and exist in the commit. Found -> it runs after the
   post-steps in the same sandbox as the focused group **`ARX-FLOW`** (unit `<run-id>-flow`, `--flow-timeout-min`
   default 30): `<evidence>/venv/bin/python <launcher> -p no:cacheprovider --junitxml=<evidence>/arx-flow/FLOW.xml --
   NODEID...` from the checkout (node ids passed as arguments, never as script text), with `ARX_FLOW_JSON` = the verified
   read-only copy, `ARX_FLOW_GROUP=ARX-FLOW`, `PYTHONDONTWRITEBYTECODE=1`. The vendor venv is the one its main script
   left (`--flow-python`, default `venv/bin/python`); missing -> `NOT_RUN`. pytest exit 5 (nothing collected) is `FAIL`.
   Not found -> `NOT_RUN` with the reason (as before). Job `flow:ARX-FLOW`; a failing flow test fails the run; a
   `NOT_RUN` flow does not change the verdict.
   **Launcher (harness 1.2.0)**: no bare `python -m pytest` any more (it broke on the first real delivery, see "Third
   round" below). In this order: (a) `--flow-entry FILE.py[:FLAG,...]`; (b) `FLOW.json` key `"pytest_entry"` (a path,
   a `[path, flag...]` list or `{"script", "args"}`); (c) the entry point the main script itself forwards pytest
   arguments to: a command `python <file>.py [--flag...] tests[/...] ... --junitxml...` in `run_ha_acceptance.sh`
   (several must agree, else the first is used and noted). The launcher is then `<file>.py <flags>`; the file must be a
   regular file of the commit, else the flow is `NOT_RUN` with the reason. (d) Otherwise a generic launcher: `-c
   <bootstrap> -p no:respx`, where the bootstrap imports `homeassistant` (when installed) before `pytest` and calls
   `pytest.main`. The choice is in `flow.launcher` and in the INBOX part (`launcher ...`).
   **Coverage by a focused group (harness 1.2.0)**: when the flow test does not read `ARX_FLOW_JSON` (checked in the
   fresh checkout before any vendor code ran) and `--flow-always-run` is not given, the harness first looks for the
   flow node(s) in the vendor's own focused groups: JUnit files in a sub-directory of the evidence, including those
   reached through the vendor's `SHA256SUMS`. Top-level full suites and `arx-flow/` do not count. Cases are matched by
   `classname`/`name` derived from the node id. If every node is present and none is skipped, the flow is covered:
   the smallest such file is named and `ARX-FLOW` is not run a second time. The result is `COVERED` (all cases passed)
   or `FAIL` (a covering case failed). `flow.coverage` holds the group (the JUnit's folder name), the JUnit path, its
   sha256 and the cases; the INBOX part reads `covered by focused group <G>: <junit> <sha256> case <classname>::<name>
   passed`. A test that reads `ARX_FLOW_JSON` is always run by the harness, because the vendor's groups ran it without
   the verified FLOW.json. `COVERED` does not change the verdict.
11. **Vendor SHA256SUMS report**: **every** `SHA256SUMS` in the evidence tree (top level, post-step folders; virtualenvs
   and nested checkouts excluded) is checked, each relative to its own folder. Every listed file is classified
   `matching`, **`missing`** (listed but never produced), `changed` (sha256 differs) or `not collectable` (symlink, not
   a regular file, outside the evidence directory); collectable listed files of any type are copied. `RESULT.json`
   `collected.manifests`, a SUMMARY table and one INBOX part per manifest name each missing / changed file in full. Any
   problem turns a `PASS` into `REVIEW`.

Verdicts: `PASS` (exit 0, every job 0 - post-steps and the FLOW group included, at least one JUnit, no
failures/errors, parity `match`, every vendor `SHA256SUMS` intact, isolation on, delivery and addenda unchanged) / `REVIEW` / `FAIL` / `TIMEOUT` (systemd `RuntimeMaxSec` or the harness's wall clock) /
`OOM` (systemd `Result=oom-kill`) / `ERROR` (sandbox could not be applied) / `REFUSED` (malformed; nothing ran) /
`NOT_RUN` (runner busy / environment missing) / `VERIFIED_NOT_RUN` (`--verify-only`). Exit codes 0 / 1 / 2 refused /
3 not run / 64 usage. Every outcome, a refusal included, writes `RESULT.json` and an INBOX line.

INBOX line written by Arx: `<date> | arx-ha-accept-<vendor version> | ha-acceptance | sha256(RESULT.json) | run <id>;
commit <sha>; verdict <V>; jobs <job>=<PASS|FAIL|NOT_RUN> ... post:<script>=<R> flow:ARX-FLOW=<R>; junit <file> <sha256>
(tests= failures= errors= skipped=) ...; junit-manifest <sha256> (<n> more JUnit files); log <file> <sha256> ...; full log
harness.log <sha256>; vendor <manifest> <sha256>: <n> listed, all present and matching | <n> listed, <m> matching, missing
[...], changed [...], not collectable [...]; post-step <script> <args> <R> (exit <c>, <s> s; checkout before: git status
--porcelain clean | <n> entries [...], ignored <m> [...], POST_STEP_<n>_GIT_STATUS.txt <sha256>): <k> output files,
POST_STEP_<n>_SHA256SUMS <sha256> [<path> <sha256> (tests=...), ...] | post-step ... NOT_RUN (<reason>); FLOW.json <sha256>
verified by <delivery CHECKSUMS.sha256 <sha> | addendum <name> CHECKSUMS.sha256 <sha> (INBOX line <v>)>; flow ARX-FLOW=<R>
(<node ids>, found by <how>; <reason>; covered by focused group <G>: <junit> <sha256> case <classname>::<name> passed |
run by the harness: <why not covered>; launcher <file.py flags> (<how found>) | launcher generic (...); arx-flow/FLOW.xml
<sha256> tests=...); isolation ...; Python 3.14.10`, with `flow:ARX-FLOW=COVERED` when covered. Vendor-chosen
text in the line (paths from its `SHA256SUMS`, reasons) has `|` and control characters neutralised, so the line always
keeps its 5 fields.

## Isolation

The vendor code is untrusted. Two modes; the harness never runs vendor code unsandboxed except in the explicit test mode.

### `--isolation landlock` (default; works now, no sudo)

Vendor code runs as user `sw`, but inside:

- **`systemd-run --user --wait --pipe`** transient service per phase: `MemoryMax=8G` (default; `--memory-max`),
  `MemorySwapMax=0` (no thrashing into the 11 GB swap: the cap is a real cap), `RuntimeMaxSec=<timeout>` (default 240 min;
  `--timeout-min`) plus the harness's own wall clock (+120 s) that stops the unit, `TasksMax=4096`,
  `KillMode=control-group`, `OOMPolicy=kill`, `OOMScoreAdjust=800` (under global memory pressure the vendor run dies
  before a gate shard), `Nice=10`, `CPUWeight=50`, `IOWeight=50`. The user manager has the `memory` controller delegated
  (`cpu memory pids`).
- **`sandbox_exec.py`** inside that unit, before `execve` of `bash run_ha_acceptance.sh`:
  - **Landlock filesystem allow-list** (kernel 6.8, ABI 4): read+execute only `/usr /bin /sbin /lib* /etc /opt /proc /sys
    /dev /run/systemd/resolve`, the uv Python directory, the Arx mirror and the wheelhouse; read-write only the run's
    `box/` (checkout, delivery copy, home, tmp, evidence) and a few `/dev` nodes. Everything else - `~/smplwisebms`,
    `~/gate2`, `~/.ssh`, `secrets/`, other runs, `/tmp` - is `EACCES`. The harness log and the result directory are
    outside `box/`, so the vendor cannot rewrite them.
  - **`PR_SET_NO_NEW_PRIVS`**: `sudo`/`su`/`pkexec` cannot raise privileges (sw itself has sudo; the vendor does not).
  - **seccomp**: `socket(AF_UNIX, ...)` -> `EACCES` - this is what keeps the vendor away from `/var/run/docker.sock`
    (sw is in group `docker`, i.e. root-equivalent), the systemd/D-Bus user bus (which could start unsandboxed units) and
    any agent socket; `socketpair()` stays allowed (asyncio needs it). `io_uring_*` -> `EPERM` (could bypass the socket
    filter), x32 calls -> `EPERM`, a foreign architecture -> killed.
  - **Network**: phase 1 any; phase 2 Landlock `CONNECT_TCP` only to ports 1024-65535 - no HTTP(S)/SSH/git egress, the
    local test servers of the HA suite (ephemeral ports) keep working. DNS (UDP) is not covered by Landlock.
  - Core dumps off, a clean environment (only the variables the harness sets: `HOME`/`TMPDIR` in `box/`,
    `GIT_CONFIG_GLOBAL` with `safe.directory` entries, pip settings, `PATH=/usr/local/bin:/usr/bin:/bin`).
- Why not bubblewrap / `unshare` / `ProtectHome=` in the user manager: Ubuntu 24.04 sets
  `kernel.apparmor_restrict_unprivileged_userns=1`; unprivileged processes cannot build mount namespaces. Landlock and
  seccomp need neither namespaces nor privileges and cannot be lifted by the children.

**Residual gaps of this mode** (closed by the system-user mode): same uid as `sw`, so the vendor code can **signal**
other `sw` processes (Landlock signal scoping needs ABI 6, kernel 6.12) - a denial-of-service risk to a concurrent gate,
not a data risk; TCP to **high ports on the LAN** is possible in phase 2 (Landlock is port-based, not address-based); DNS
queries go out (UDP); `/proc/<pid>/cmdline` of other processes is readable (environ/mem are blocked by Landlock's ptrace
scoping). Phase 1 has full network for pip.

### `--isolation system-user` (designed and tested as a command; NOT active - owner approval)

`sudo -n systemd-run --uid=wiskeyrun --gid=wiskeyrun` system transient service: a different, unprivileged uid with no
sudo and no `docker`/`adm`/`lxd` membership, plus `NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome=tmpfs` (only the
`BindPaths`/`BindReadOnlyPaths` the run needs are visible), `PrivateTmp`, `PrivateDevices`, `ProtectKernel*`,
`RestrictNamespaces`, `RestrictSUIDSGID`, empty `CapabilityBoundingSet`, `RestrictAddressFamilies=AF_UNIX AF_INET
AF_INET6`, and in phase 2 `IPAddressDeny=any` + `IPAddressAllow=localhost` (address-based: no LAN either). Same memory /
time limits. The run's `box/` is handed to the user (`sudo -n chown -R`) and taken back after the run.

Layout made by `setup_system_user.sh` (review fix 09.12): `/srv/wiskey-accept` root 755; `runs/` owned by sw, group
`wiskeyrun`, 2750 (the harness creates the run directory, the dedicated user only traverses it and owns `box/` during the
run); `cache/{wheelhouse,pip}` owned by `wiskeyrun` (phase 1 writes there; seeded once from sw's wheelhouse). The Python,
the Arx mirror and the read-only wheelhouse stay in sw's home: `ProtectHome=tmpfs` + `BindReadOnlyPaths` mounts exactly
those paths into the unit (checked: every file in them is other-readable), and the harness passes the resolved interpreter
(not the `bin/python3.14.10` symlink, which is not bound). Run ids must start with `wkha-` (sudoers rule); the harness
refuses others before starting.

First real system-user attempt (09.12, rc.21) failed in the harness, not in the vendor code: every run directory inherited
the set-group-id bit of `runs/` (2750), and the unit's `RestrictSUIDSGID=yes` makes any `chmod` that keeps `S_ISGID`
fail with `EPERM` - setuptools' metadata step (`copytree` -> `copystat`) hit it for the first sdist. Reproduced in a
10-line unit, fixed: the harness sets the run directory to 0750 and `box/` to 0700 right after creating them (no
setgid, no group/other write; the inherited group still admits the dedicated user). Regression test added (POSIX).
That attempt is marked invalid on the runner and was not published.
The next attempt then stopped in the harness before the vendor script started: with `box/` at 0700 and owned by the
dedicated user, the harness's own check for `requirements-build.lock.txt` in `box/delivery` got `PermissionError`. Fixed:
that check runs before the hand-over, the hand-back is in a `finally` (box/ never stays with the user when the harness
fails). Then a fake delivery went through the real system-user path on the runner (`--network offline`, Python 3.14.10,
Arx mirror): `pass` -> PASS, `fail` -> FAIL (JUnit 4 tests / 1 failure), prefetch `Result=success`, phase 2 network
"localhost only", probes inside: offline pip ok, pypi.org:443 blocked, sw's home (repo, gate2, .ssh) not visible,
privilege escalation refused, docker.sock denied, Arx clone readable.

The following real attempt reached the vendor script and failed in an Arx environment gap, not in vendor code: three
locked packages exist only as sdists (habluetooth, PyRIC, pyturbojpeg) and pip's isolated build needs build
dependencies that are not in the lock (`Cython>=3` for habluetooth); phase 2 is offline, so the install failed. Phase 1
now also runs `pip wheel --no-deps --wheel-dir <wheelhouse>` over the lock while the network is on, so the locked sdists
become wheels (built by pip from PyPI sources inside the same sandbox; no vendor code runs in phase 1). That attempt is
marked as an environment failure on the runner and was not published as a vendor result.

The sudoers fragment is syntax-checked (`visudo -cf`, rendered from the script, `parsed OK`). It is **not a privilege
boundary for sw**: sudoers `*` also matches spaces and `systemd-run` accepts any `-p` property. Today sw already has full
sudo on the runner, so the fragment adds nothing for sw; the boundary that matters is `wiskeyrun`, which has no sudo and
no groups.

### `--isolation none --insecure-no-isolation` (tests only)

Runs the script directly (Windows: inside a Job Object so a timeout ends the whole msys/python tree). The verdict can
never be `PASS` (`REVIEW` at best, "not acceptance evidence") and the INBOX line says `TEST MODE`.

## Install-from-zip and clean-removal check (`install_removal_check.py`, added 09.12)

Purpose: the Arx-WisKey reply of 09.12 (private, section 8.5) says that after a signed **lab-channel** package is delivered,
Arx installs it on the runner **from the zip, through the install path, on an empty synthetic HA 2026.11**, removes it from
the same HA and checks the vendor's clean-removal checklist (private vendor data: entities, devices, config entries,
`.storage`, services, files under `custom_components`, background tasks). This is the tool for that proof. **No package
exists yet; nothing of the vendor has been run by it.**

| file | what |
|---|---|
| `scripts/wiskey_accept/install_removal_check.py` | orchestrator (stdlib + the Arx verifier): verify, build the HA venv offline, phases, install/uninstall, diff, report |
| `scripts/wiskey_accept/ha_lifecycle_driver.py` | runs INSIDE the sandbox with the HA venv's Python: one HA lifecycle phase, writes a JSON snapshot |
| `scripts/wiskey_accept/selftest_install_removal_check.py` | hermetic self-test on a synthetic package signed with a key generated in the test |

### One run

1. **Verification first** - a private copy of the zip (outside the sandboxed area) is checked with Arx's own verifier,
   `smplwise_vms/backend/smplwise/services/wiskey_package_verify.py`, loaded from a file path, with **only** the pinned key
   `--key-id wiskey-2026-12` from `wiskey_package_keys.json` and the lab-site rule (`site_is_lab=True`, the same as
   `scripts/wiskey_pkg_verify.py --site lab` and the Arx package screen at a lab site), with the delivered file name.
   On top, the contract policy: an empty `rollback_safe_to` is refused (reply 09.12, 8.2), `ha_min` must not exceed the HA
   under test. `arx_min` / `bridge_min` are recorded as info (the Arx screen checks them against the running Arx). The
   output is `VERIFY.txt` in the CLI's format. **A refused package is never extracted** (`REFUSED`, exit 2; a test
   asserts the synthetic config does not even exist). The delivered file is hashed again at the end (`package_unchanged`).
2. **Runner guard** (Linux): no start while a `gate*` unit, Playwright **or another `wkha*` unit** (e.g. a vendor HA run;
   the unit the check itself runs in is excluded, read from `/proc/self/cgroup`)
   is active.
3. **HA venv, offline** (sandboxed phase `venv`, no package code): `python3.14.10 -m venv`, then `pip install --no-index
   --find-links <wheelhouse> --prefer-binary -r <lock>` (+ the package manifest's `requirements`, constrained by the lock),
   `pip freeze` kept as evidence, `homeassistant == 2026.11.1` asserted. The lock is the vendor HA kit's lock (`name==version`
   lines only, the same rule as the harness); a line naming the integration's own distribution is dropped (its code comes
   from the signed zip only). `--ha-python` uses a prebuilt environment instead.
4. **Synthetic, empty HA config**: `configuration.yaml` with only `homeassistant:` (UTC, metric, lat/long 0), `logger:` and
   `http:` bound to `127.0.0.1:<free high port>` (no LAN listener; Landlock allows ports >= 1024); an empty
   `custom_components/`. Phase `boot` (HA's first start writes its first-run files) and phase `baseline` (second start,
   snapshot). Two starts so files HA writes only on a second start do not show up as leftovers.
5. **Install the Arx way** (`services/wiskey_package.py` `_install` without the Arx store/state): sweep old hidden folders,
   `extract_component()` into `custom_components/.wiskey-arx-staging-<hex>` - every file checked against the verified
   manifest while it is written - then a rename to `custom_components/<domain>`; tree integrity compared with the manifest.
   The staging/old prefixes are tested to match the service file.
6. Phase `install`: HA starts, the integration is added through its **config flow** with the operator's `FLOW.json`
   (`{"source": "user", "steps": [{"user_input": {...}}]}`; a form with required fields and no supplied step fails with the
   field names - nothing is guessed), the entry must reach `loaded`, settle, snapshot `installed`; then
   `config_entries.async_remove()` for every entry of the domain (its `require_restart` answer is recorded),
   `async_block_till_done(wait_background_tasks=True)` twice, snapshot `removed`; HA stops.
7. **Uninstall**: there is **no Arx uninstall path yet** (the vendor checklist notes the full-removal path is unverified);
   the check uses the install swap's pattern - sweep, rename `custom_components/<domain>` aside, delete it.
8. Phase `after_restart`: HA starts on the **same config**, snapshot, stops.
9. **Diff** against the empty baseline, one row per checklist surface; `RESULT.json`, `SUMMARY.md` (Hebrew + English
   per row), `VERIFY.txt`, `harness.log`, `phases/*.json` (driver snapshots), `files/*.json` (file snapshots), `ha-logs/`,
   `pip-freeze.txt`; every evidence file's sha256 is in `RESULT.json` and in the summary row.

Every HA phase and the venv build run through `run_vendor_acceptance.build_command`/`run_phase`: the same
`--isolation landlock` (systemd-run --user + Landlock/seccomp, TCP only to ports >= 1024) or `--isolation system-user`
(`wiskeyrun`, `ProtectHome=tmpfs`, `ProtectSystem=strict`, `NoNewPrivileges`, `RestrictSUIDSGID`, `IPAddressDeny=any` +
localhost; the run's `box/` is handed over before and taken back after every phase), `MemoryMax=4G` default, 15 min per
HA phase, 30 min for the venv. The RESOLVED Python 3.14.10 installation is mounted read-only (not the folder of the
`bin/python3.14.10` symlink, which would expose the whole harness folder; a prebuilt `--ha-python` venv is added), the wheelhouse read-only in the venv
phase only. Run ids `wkha-rm-...` (the sudoers rule wants `wkha-`). `PYTHONDONTWRITEBYTECODE=1` in the HA phases.

### What a row checks

| row | after removal (same process, drained) | after restart |
|---|---|---|
| entities | registry entries with platform = domain or of the removed entries, live entities of the domain's entity platforms, states of the entity ids created at install | same |
| devices | devices with an identifier of the domain or linked to the removed entries | same |
| config entries | entries of the domain (any state) | same |
| services | services registered under the domain | same |
| storage | new/changed files in the HA config (file snapshots taken by the harness after HA stopped) that name the domain or contain the domain, an entry id, a device id, an entity id or a (>= 8 chars) unique id; also new files under the run's HOME/TMPDIR | same, after the uninstall |
| code | (n/a: the files are still installed by design) | `custom_components/<domain>` gone, no `.wiskey-arx-staging-*` / `.wiskey-arx-old-*`, nothing else new under `custom_components`, the HA venv unchanged (metadata of every file vs. right after the build) |
| background tasks | asyncio tasks (HA's tracked, background and every loop task), loop timers, ready callbacks, bus listeners, threads and `hass.data` keys whose code (callback, coroutine chain, HassJob target, partial, bound method, class) lives in `custom_components/<domain>`; the counts of every inspected kind are listed | same + any module `custom_components.<domain>` imported |

Row results: `PASS` (clean in both), `PASS_AFTER_RESTART` (clean only after the restart - the checklist allows a restart
when the removal needs one; recorded), `REVIEW` (storage: a new file that has no reference to the integration and is not
the store of a core integration loaded in the baseline - a person decides), `FAIL` (a leftover after the restart),
`NOT_RUN` (no snapshot). Each leftover names the stage it first appeared in (`before_install` / `install` / `removal`).
Verdict: `REFUSED` (verification) / `NOT_RUN` / `ERROR` (a phase failed: venv, HA start, timeout) / `FAIL` (the
integration did not reach `loaded`, or a row `FAIL`) / `REVIEW` (a `REVIEW` row, no entity created, the drain timed out) /
`PASS`. Test mode (`--test-keys`, `--isolation none`, `--driver`) turns `PASS` into `TEST_PASS`: not acceptance evidence.

Recorded interpretations (for the owner / WisKey to confirm, not silently resolved):

- **HA's own deleted-entity / deleted-device records.** After a config entry is removed, HA core keeps a deleted record of
  each of its entities and devices in `core.entity_registry` / `core.device_registry` (so a re-added integration gets its
  ids back; core purges them later). The integration cannot remove them. The check lists them as notes per row and leaves
  them out of the storage scan; it does **not** count them as leftovers. The checklist row "zero records in the entity
  registry" may mean otherwise - open question to WisKey.
- `PASS_AFTER_RESTART` counts as passing (checklist wording "if a restart is required for the removal, repeat the checks
  after it").
- Python cannot unload modules: the integration's modules stay imported in the removal process until the restart (a note);
  after the restart an imported `custom_components.<domain>` module is a `FAIL`.

Residual gaps (honest list):

- The `installed` / `removed` runtime snapshots are produced inside the process that runs the integration; a hostile
  integration could falsify them. The file snapshots (taken by the harness after HA stopped) and the `after_restart`
  snapshot (the integration's files are gone) do not depend on its cooperation; a venv `.pth` planted by it would show in
  the code row. Isolation still bounds what it can reach.
- What counts as a "synthetic station" is up to the vendor: the check adds exactly what `FLOW.json` says. A station that
  must be reachable over the network can only be a local one on a port >= 1024 (landlock) / localhost (system-user).
- `arx_min` / `bridge_min` are not checked here (the Arx package screen does that against the running Arx).

Exit codes: 0 `PASS`/`TEST_PASS`/`VERIFIED_NOT_RUN` (`--verify-only`: verification + a trial extraction, no HA), 1
`FAIL`/`REVIEW`/`ERROR`, 2 `REFUSED`, 3 `NOT_RUN`, 64 usage.

### Self-test

`selftest_install_removal_check.py` builds a tiny **synthetic** integration (`config_flow`, one sensor with a device, one
service, a `Store` file, a background task; its leaks switched by a `fake_behaviour.json` in the package) with the Arx
reference builder `build_package()`, signed with an ed25519 key **generated in the test**; the keys file handed to the
check is a temp file holding only that test key (`--test-keys`). Default level: end to end with a **fake HA driver**
(same CLI and JSON as the real one, files instead of a real HA) and `--isolation none`: verification refusals (wrong
key, unpinned key id, a tampered file, empty `rollback_safe_to`, the pinned key missing), the Arx-style extraction,
clean removal (`TEST_PASS`, all 7 rows `PASS`, HA tombstones as notes, evidence hashes re-checked), a storage leak, a
persisted entity + device, runtime-only leaks (`PASS_AFTER_RESTART`), an unattributed file (`REVIEW`), a flow without
input, an integration that does not load; plus pieces (ownership of callbacks/partials/bound methods/timers/tasks,
tombstone stripping, core-store attribution, lock filter, the system-user command, the staging names). Real-HA level
(`WKA_REALHA_PYTHON` or `WKA_REALHA_BASE_PYTHON` + `WKA_REALHA_WHEELHOUSE` + `WKA_REALHA_LOCK`; runner, idle only):
the same synthetic integration, clean and leaky, on the real HA 2026.11.1 with the real driver.

Results (09.12, actually run):

- PC (Windows 11, Python 3.12.10, cryptography 50.0.2): `python scripts/wiskey_accept/selftest_install_removal_check.py`
  -> **25 run, 22 OK, 3 skipped** (the two real-HA tests: no HA on the PC; the read-only-mount test: POSIX symlinks). The existing harness self-test on the same
  branch: 33 run, OK, 4 skipped (unchanged by this work). A deliberate run of the real driver on the PC (no HA installed)
  ends `ERROR` "No module named 'homeassistant'" with every row `NOT_RUN` - the failure path, not an HA test.
- Runner: **NOT_RUN** - the runner was busy with the 2.60 Playwright work, and a vendor HA run is waiting for it.
- The real driver against a real HA 2026.11.1 (`ha_lifecycle_driver.py`): **NOT_RUN** anywhere yet. It uses HA's internal
  Python API (`bootstrap.async_setup_hass`, `config_entries.flow`, the registries, `async_block_till_done(
  wait_background_tasks=True)`), written against the HA API as known, with fallbacks where it changed between releases;
  the first runner run of the real-HA self-test is what validates it.

## Owner approval items

1. **Dedicated system user** (`setup_system_user.sh`, sudo once): user `wiskeyrun` (system, nologin, no password, no
   supplementary groups), `/srv/wiskey-accept` (layout above), a `/etc/sudoers.d/wiskey-accept` letting sw run only
   `systemd-run --uid=wiskeyrun --gid=wiskeyrun ...`, `systemctl show|stop|reset-failed wkha-*` and `chown -R` below
   `/srv/wiskey-accept/runs`. Closes the residual gaps of the landlock mode. Not done (needs sudo).
2. **`loginctl enable-linger sw`** (sudo once): today `Linger=no`, so the sw user manager - and a multi-hour landlock-mode
   run in it - stops when the last ssh session of sw closes. Until approved, a full run needs an open session.
3. **Network in phase 1**: pip reaches PyPI (and the hosts PyPI redirects to) while prefetching the lock. Approve PyPI as
   the vendor's package source for these runs (no other index is accepted: lock lines with index options are refused).
4. **Who may run it**: the harness refuses to start while a gate or Playwright runs; a full vendor HA run takes hours and
   up to `MemoryMax`. Approve running it only in idle windows (or set a lower `--memory-max` when sharing).

## Real results (09.12.2026; every line below was actually run)

### Tests

- PC (Windows 11, Python 3.12.10, Git for Windows bash):
  `python scripts/wiskey_accept/selftest_run_vendor_acceptance.py` -> **32 run, 29 OK, 3 skipped** (symlink refusal: no
  symlink privilege on Windows; Landlock probe and the systemd isolated run: Linux only). The fake end-to-end runs here use
  `--isolation none` (verdict REVIEW by design), the timeout path ends the msys/python tree through a Job Object.
- Runner (Ubuntu 24.04.5, kernel 6.8, systemd 255, Landlock ABI 4, Python 3.12.3):
  `WKA_SELFTEST_SYSTEMD=1 python3 selftest_run_vendor_acceptance.py` -> **32 run, 32 OK, 0 skipped** (incl. the sandbox
  probe and a real `systemd-run --user` + sandbox run that could not read a file in the home directory).

### Isolation, end to end on the runner (fake delivery, real path)

`--isolation landlock --network offline --python <uv 3.14.10> --arx-repo ~/wiskey-accept/arx-mirror.git --wheelhouse ...`,
a fake delivery whose script also probes from inside the sandbox:

| case | verdict | detail |
|---|---|---|
| passing suite | **PASS** (exit 0) | jobs full_ha=PASS previous_provider=NOT_RUN; junit 3 tests 0 failures; parity match; delivery unchanged; Python 3.14.10 |
| failing suite | **FAIL** (exit 1) | junit 4 tests, 1 failure; unit `Result=exit-code` |
| 1 GiB allocation, `--memory-max 128M` | **OOM** | unit `Result=oom-kill`, MemoryPeak 134217728 |
| sleeping suite, `--timeout-min 0.1` | **TIMEOUT** after 6.1 s | unit `Result=timeout` (RuntimeMaxSec) |

Probes printed by the vendor script inside phase 2 (both cases): offline `pip install` from the wheelhouse **ok**;
`pypi.org:443` **blocked**; `ls ~/smplwisebms` **denied**; `ls ~/gate2` **denied**; `ls ~/.ssh` **denied**; privilege
escalation (`sudo -n true`) **refused**; `connect(/var/run/docker.sock)` **denied**; the per-run Arx clone **readable**.
The harness also refused the first version of that probe script on its own, because its text contained `sudo`.

### The real WisKey deliveries (verify only: checks + unpack, no vendor code ran)

The three source deliveries of 08.12 (rc.21, rc.22, rc.23; delta bundles on an earlier verified base; commits, paths and
the private base repository are recorded only in the private run notes):
on the PC and on the runner each one is `VERIFIED_NOT_RUN` - 17-18 files all listed and matching, INBOX line
sha256 + commit + `SOURCE.bundle SHA256` matching, fresh checkout HEAD = commit, porcelain (incl. ignored/untracked)
empty, `tests.yml` and `arx-november-acceptance.yml` sha256 matching, **workflow parity `match`** (the pip install line,
the full-regression run line and both job `env:` values). The first PC attempt
was refused by Windows' 260-character path limit (vendor report paths); git now runs with `core.longpaths=true` on Windows.
The first runner attempt was refused because a RELATIVE `--base-repo` was resolved from inside the fresh checkout; all
path arguments are now made absolute (regression test in `test_delta_bundle_needs_the_base`). Runner verify-only after
the fix: about 10 s per delivery.

### First complete vendor run (09.12, system-user mode)

The first source delivery ran to the end in 23 minutes (HA 2026.11.1, Python 3.14.10, `MemoryMax=8G`, phase 2 offline,
crash telemetry beside it): the vendor's full regression job FAIL (8904 tests, 382 failures, 490 errors, 77 skipped), its
focused job PASS (14 groups, 214 tests, no failures), its rollback job not part of that delivery. No sandbox, network or
permission error appears in the vendor log; the vendor tests reference a macOS-only path hundreds of times. Result
published to the vendor INBOX. Collecting fix found on the way: files listed in the vendor's own
`SHA256SUMS` with an unrecognised type (e.g. `fixtures/SOURCES.json`) were not copied into the result; now every
vendor-listed file and `COMMAND_VECTORS.json` is collected (self-test extended).

### The full round (09.12, four vendor runs back to back, 23-25 min each)

Four deliveries ran one after another in system-user mode with the crash telemetry beside each run (one fsynced line
every 15 s: load, MemAvailable, SwapFree, PSI memory, package temperature; lowest MemAvailable 8.2 GB, no host fault).
In every run the full regression fails with the same pattern (382 failures, 490 errors), the focused groups all pass,
and test by test nothing went from pass to fail between consecutive deliveries; the last delivery's rollback job passes
(4 tests). Each result folder, with the telemetry log, went to the vendor's release folder and one line per run went to
its INBOX. Not supported by the harness in that round: the vendor's extra config-flow input (`FLOW.json`, reported NOT_RUN) and a
supplemental vendor script that must run inside the same sandbox after the main one - both added the same evening
(steps 9-11 above, results below); the "listed but not produced" notes were written by hand then and are now produced by
the harness.

### Post-step, FLOW group and SHA256SUMS report (09.12 evening; harness 1.1.0)

Tests actually run:

- PC (Windows 11, Python 3.12.10, Git for Windows bash): `python scripts/wiskey_accept/selftest_run_vendor_acceptance.py`
  -> **51 run, OK, 6 skipped** (symlink refusal and the setgid test: Windows; Landlock probe, the systemd isolated run and
  the two new `RunnerIsolated` tests: runner only). New on the PC, all with `--isolation none`: post-step + FLOW end to end
  (post-step outputs are exactly its own five files, its own SHA256SUMS checked, `POST_STEP_1_SHA256SUMS`, the FLOW test
  found by discovery and run as `ARX-FLOW` with `ARX_FLOW_JSON`), a failing post-step with a listed-but-missing file
  (verdict FAIL, `missing [wire/never.json]`), the main script's missing / changed / `|`-named entries (INBOX line keeps 5
  fields), missing artefacts turn PASS into REVIEW, post-step and flow NOT_RUN after a timeout, flow without a test
  (NOT_RUN with the reason, verdict unchanged), a failing flow test (FAIL), no vendor venv (NOT_RUN), FLOW from a verified
  addendum, addendum refusals (tampered, no INBOX line, sub-directory), the test named by FLOW.json `pytest` / `--flow-test`
  / rejected node ids / FLOW.json not an object, post-step refusals (not in the delivery, `sudo`), and units (argument
  parsing, manifest classification incl. outside / not a file, discovery). The removal-check self-test on the same branch:
  25 run, OK, 3 skipped (unchanged).
- Runner: **NOT_RUN** (the runner runs the 2.60 gate). To run when idle: `WKA_SELFTEST_SYSTEMD=1 python3
  selftest_run_vendor_acceptance.py` (all, incl. `RunnerIsolated.test_post_step_and_flow_landlock`), and with
  `WKA_SELFTEST_SYSTEM_USER` + `WKA_SELFTEST_WORK_ROOT` (+ `WKA_SELFTEST_TMP`) the dedicated-user case; exact commands in
  the private run notes. Until then the post-step and FLOW phases are proven through the real sandbox only by
  construction (the same `build_command` / `run_phase` as phase 2, unit-tested), not by a run.
- Real vendor data, PC, verify only (no vendor code ran): the capability follow-up delivery with `--post-step <its
  comparison script>` -> `VERIFIED_NOT_RUN`, the post-step script passes the contract, its FLOW.json verified by the
  delivery CHECKSUMS, flow NOT_RUN (no pytest test for FLOW.json in that commit yet); the first rev2a candidate with its
  addendum folder -> addendum verified (CHECKSUMS + its INBOX line), FLOW.json verified by it, flow NOT_RUN for the same
  reason. Paths and commits only in the private run notes.

### Runner selftests and the second round (09.12 evening; harness at 4d1f1d30b)

- Runner selftests, first attempt: `RunnerIsolated` failed. ARX-FLOW exited 2 with "exit: : numeric argument required"
  because systemd-run expands `${...}` in ExecStart arguments and emptied `${PIPESTATUS[0]}` in `FLOW_SCRIPT`. Fixed in
  4d1f1d30b: `exit $?` under `pipefail`, plus a unit test that no sandbox script contains `${`. After the fix, on the
  runner: 52 run, OK, 1 skipped; `RunnerIsolated` 2/2 (Landlock and system user); the removal check 25 run, OK, 3 skipped.
  No vendor code ran on the failing harness.
- Arx pin: the WisKey kit takes no Arx commit parameter. The per-run clone follows the mirror's symbolic HEAD, so a
  second mirror (`arx-mirror-v2590.git`, alternates to the main mirror) has HEAD -> a branch at the v2.59.0 commit. Run
  it with `ARX=arx-mirror-v2590.git` and `--ro` of the main mirror.
- Two vendor runs, both FAIL as full jobs, with no sandbox, network, permission or memory signatures. The lowest
  MemAvailable was 5.9 GB.
- ARX-FLOW ran for the first time on a real delivery. It FAILED before any test ran, because of how the harness invokes
  it.
  - The harness calls a bare `python -m pytest <flow test>`. The HA test plugin then refused to load: another pytest
    plugin had already imported the HTTP client it aliases.
  - The vendor's own test runner starts pytest through a bootstrap that imports HA first and disables that plugin.
    Through that runner the same test passed.
  - Open: let the flow group run through the delivery's own pytest entry point (a `--flow-runner` option or a FLOW.json
    key).
- The post-step exited 1 after a few seconds with no output, at its own clean-checkout precondition. The vendor's main
  script leaves untracked files in the same checkout, and the vendor's documented order runs the two scripts the same
  way, so this is not runner-specific. Not reproduced, because the checkout is removed after a run.
- Results, INBOX lines and telemetry are only in the private result folders.

### Third round: flow launcher, flow coverage, checkout before a post-step (09.12 night; harness 1.2.0, PC only)

The runner was running the 2.60 gate, so this round was built and tested on the PC only.
- ARX-FLOW launcher: see step 10 "Launcher". On the delivery that failed, the detection finds the vendor runner's
  `--full-regression` entry point in `run_ha_acceptance.sh` (text only, checked on the PC; no vendor code ran).
- ARX-FLOW coverage: see step 10 "Coverage". On the same run's collected evidence, the vendor's focused group for the
  config flow had already run the same test file and passed it (1 case), so the next run records `COVERED` with that
  JUnit case instead of running the test twice. The vendor's flow test hard-codes its steps (it does not read
  `ARX_FLOW_JSON`); the request that it read the verified FLOW.json goes into the next message to the vendor (private
  run notes).
- Post-step: see step 9. The checkout's `git status --porcelain` is recorded before each post-step.
- PC selftests (Windows, Python 3.12, `--isolation none`): `selftest_run_vendor_acceptance.py` 63 run, OK, 6 skipped
  (symlink, setgid, two Landlock tests, two `RunnerIsolated` tests: POSIX or runner only). It now covers 11 new tests:
  - a dirty checkout before a post-step (the post-step fails at its precondition and the evidence names `?? .leftover-x/`);
  - the flow through the entry point found in the main script, and declared by `--flow-entry` or FLOW.json, plus a
    declared entry point missing from the commit;
  - coverage: `COVERED`, `--flow-always-run`, a failed covering case (`FAIL`), a skipped case (run by the harness), and a
    test that reads `ARX_FLOW_JSON` (always run);
  - units: the launch arguments and a bootstrap smoke run, entry detection, entry parsing, node matching, top-level and
    own JUnit ignored, and the git-status reader.
  The fake pytest now fails like the real plugin set unless `-p no:respx` is given, so a bare `python -m pytest` would
  fail these tests. `selftest_install_removal_check.py` (it imports the harness): 25 run, OK, 3 skipped.
- Runner: **NOT_RUN** (2.60 gate). To do when idle: re-stage the harness, run `WKA_SELFTEST_SYSTEMD=1
  selftest_run_vendor_acceptance.py` (all) and the dedicated-user `RunnerIsolated` case. These prove that the extra
  `-post<n>-git` unit and the new flow launchers run through the real sandbox. The bootstrap has no `$`, `%` or `${`,
  which is unit-tested. Then run the next candidate with the new harness.

### Fourth round: flow discovery by `ARX_FLOW_JSON` (09.12 late evening; harness 1.2.1, PC only)

- The next deliveries' flow test reads `ARX_FLOW_JSON` and falls back to its own fixture path, so its text no longer
  contains the literal `FLOW.json`. Harness 1.2.0 discovery found no flow test (`NOT_RUN`) on the PC verify-only of both
  deliveries. 1.2.1 also discovers a `tests/ha/**/test_*.py` that reads `ARX_FLOW_JSON`. Such a test is never counted as
  covered by a focused group, so ARX-FLOW runs it with the verified FLOW.json through the entry point found in the main
  script.
- PC verify-only of both next deliveries with 1.2.1: the flow test is found, it reads `ARX_FLOW_JSON`, and the
  launcher is the vendor runner's `--full-regression` entry point found in the main script.
- `WKA_SELFTEST_ALLOW_BUSY=1` lets the two `RunnerIsolated` selftests (fake delivery, 1G, seconds) run while a release
  gate or Playwright is active; without it they stay `NOT_RUN` (skipped) on a busy runner.
- PC selftests (Windows, Python 3.12, `--isolation none`): `selftest_run_vendor_acceptance.py` 63 run, OK, 6 skipped
  (the discovery test gained the `ARX_FLOW_JSON` case); `selftest_install_removal_check.py` 25 run, OK, 3 skipped.
- Runner selftests (during the 2.60 gate, MemAvailable about 9 GB, `nice -n 19`): `WKA_SELFTEST_SYSTEMD=1` all 63 run, OK,
  2 skipped (landlock `RunnerIsolated` NOT_RUN: runner busy; dedicated-user case: no user given). Then
  `RunnerIsolated` with `WKA_SELFTEST_ALLOW_BUSY=1` and the dedicated user: 2 run, OK, both verdict PASS (post-step PASS,
  ARX-FLOW PASS, landlock and system-user).

### Installed on the runner (user sw, `~/wiskey-accept`, mode 700; no sudo used)

uv 0.13.13 (own venv, from PyPI), CPython 3.14.10 (uv-managed, `bin/python3.14.10`), `arx-mirror.git` (mirror of
`~/smplwisebms`, hard-linked objects, 1432 refs), wheelhouse of the HA 2026.11.1 lock (142 files, 327 MB, incl. 3 sdists
built in the sandbox at install time), the harness in `bin/`, the WisKey base repository in `base/` (private), the three
deliveries + INBOX copy in `inbox/`, `ENV.json` with versions and probe results. Disk free on `/` afterwards: about 25 GB.
uv also created `~/.local/bin/python3.14` (a shim, not on PATH); it was removed and the script now passes `--no-bin`.

## NOT_RUN

- **Post-step and FLOW group through the real sandbox** (landlock and system-user): `RunnerIsolated` self-tests and the
  first vendor post-step run - NOT_RUN, runner busy with the 2.60 gate (09.12). The harness 1.1.0 is not staged on the
  runner yet (`~/wiskey-accept/bin` still holds the version used for the 09.12 round).
- A vendor FLOW pytest test: the first one arrived on 09.12. ARX-FLOW failed to start it under harness 1.1.0 (bare
  pytest). Harness 1.2.0, with the entry-point launcher and coverage, has not run on the runner yet.

- **The full WisKey HA acceptance run (rc.21, rc.22, rc.23)** - NOT_RUN. It takes hours with up to 8 GB, and the 2.59
  release gate is due on the same runner; the harness refuses to start while a gate or Playwright runs, and this task did
  not start a multi-hour job in a short idle window. Exact commands: private `wiskey-accept/RUN_WISKEY_HA_ACCEPTANCE_ON_RUNNER.md`
  section 4 (one delivery at a time, rc.21 first). Expect a first-run issue: the vendor lock is "resolved on Windows for
  the Linux target"; if `pip install` in the offline phase misses a package, the run FAILs with the pip message - that is
  a lock defect to return to the vendor (diagnosis: `--network pip-online`).
- `--isolation system-user` - command construction tested only (unit test); NOT_RUN on the host (owner approval 1).
- **Install-from-zip and clean-removal check**: NOT_RUN on the runner (busy) and NOT_RUN against a real HA anywhere; no
  vendor package exists yet. Only the PC self-test with the fake driver ran (section above). Before the first vendor
  package: the real-HA self-test on the runner in an idle window, then the vendor's `FLOW.json` (how to add a synthetic
  station offline) - an open question to WisKey.
- Landlock-mode behaviour on a full HA suite (asyncio, ffmpeg, local test servers under the AF_UNIX and port rules) is
  untested until the first full run; a sandbox-caused failure shows as `Permission denied`/`EACCES` in `harness.log`.

## Rollback

Repository: revert the commit(s) of this branch (new files only). Runner: `rm -rf ~/wiskey-accept` (nothing outside it was
changed; the removed uv shim was created by this task).
