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
| `scripts/wiskey_accept/selftest_run_vendor_acceptance.py` | tests on fake deliveries (PC + Linux) |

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

Verdicts: `PASS` (exit 0, every job 0, at least one JUnit, no failures/errors, parity `match`, vendor `SHA256SUMS` intact,
isolation on, delivery unchanged) / `REVIEW` / `FAIL` / `TIMEOUT` (systemd `RuntimeMaxSec` or the harness's wall clock) /
`OOM` (systemd `Result=oom-kill`) / `ERROR` (sandbox could not be applied) / `REFUSED` (malformed; nothing ran) /
`NOT_RUN` (runner busy / environment missing) / `VERIFIED_NOT_RUN` (`--verify-only`). Exit codes 0 / 1 / 2 refused /
3 not run / 64 usage. Every outcome, a refusal included, writes `RESULT.json` and an INBOX line.

INBOX line written by Arx: `<date> | arx-ha-accept-<vendor version> | ha-acceptance | sha256(RESULT.json) | run <id>;
commit <sha>; verdict <V>; jobs <job>=<PASS|FAIL|NOT_RUN> ...; junit <file> <sha256> (tests= failures= errors= skipped=)
...; junit-manifest <sha256> (<n> more JUnit files); log <file> <sha256> ...; full log harness.log <sha256>; isolation ...;
Python 3.14.10`.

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
time limits. The run's `box/` is handed to the user (`sudo -n chown -R`) and taken back after the run. The Python,
wheelhouse and Arx mirror must then live below the work root (e.g. `WKA_ROOT=/srv/wiskey-accept/shared`), because sw's
home is mode 700.

### `--isolation none --insecure-no-isolation` (tests only)

Runs the script directly (Windows: inside a Job Object so a timeout ends the whole msys/python tree). The verdict can
never be `PASS` (`REVIEW` at best, "not acceptance evidence") and the INBOX line says `TEST MODE`.

## Owner approval items

1. **Dedicated system user** (`setup_system_user.sh`, sudo once): user `wiskeyrun` (system, nologin, no password, no
   supplementary groups), `/srv/wiskey-accept` (750), a narrow `/etc/sudoers.d/wiskey-accept` letting sw run only
   `systemd-run --uid=wiskeyrun --gid=wiskeyrun ...`, `systemctl show|stop|reset-failed wkha-*` and `chown -R` below
   `/srv/wiskey-accept/runs`. Closes the residual gaps of the landlock mode. Not done (needs sudo).
2. **`loginctl enable-linger sw`** (sudo once): today `Linger=no`, so the sw user manager - and a multi-hour landlock-mode
   run in it - stops when the last ssh session of sw closes. Until approved, a full run needs an open session.
3. **Network in phase 1**: pip reaches PyPI (and the hosts PyPI redirects to) while prefetching the lock. Approve PyPI as
   the vendor's package source for these runs (no other index is accepted: lock lines with index options are refused).
4. **Who may run it**: the harness refuses to start while a gate or Playwright runs; a full vendor HA run takes hours and
   up to `MemoryMax`. Approve running it only in idle windows (or set a lower `--memory-max` when sharing).

## Results

See "Real results" below; every line there was actually run. Items not run are listed as NOT_RUN with the reason.
