#!/usr/bin/env bash
# WISKEY-HA-ACCEPT-2600 - prepare the Arx Linux test runner for vendor HA acceptance runs. Idempotent: a second run only
# checks, refreshes the Arx mirror and copies the harness again. Runs as the normal runner user (sw). Never uses sudo.
#
#   bash scripts/wiskey_accept/install_runner_env.sh [--check] [--force-busy] [--lock FILE]... [--no-arx-mirror]
#
#   --check          read-only: report what is installed and what is missing, change nothing (allowed while a gate runs)
#   --force-busy     install even while a gate unit or Playwright runs (default: refuse, the runner has OOM-killed before)
#   --lock FILE      prefetch these locked requirements (name==version) into the shared wheelhouse (network: PyPI)
#   --no-arx-mirror  do not create / refresh the Arx git mirror
#
# Environment (defaults):  WKA_ROOT=$HOME/wiskey-accept   WKA_PYTHON=3.14.10   WKA_ARX_SRC=$HOME/smplwisebms
#
# Layout under $WKA_ROOT (mode 700; nothing in here is in git):
#   bin/            run_vendor_acceptance.py + sandbox_exec.py copied from this checkout; python3.14 -> the uv interpreter
#   tools/uv-venv/  uv, installed from PyPI into its own venv (system Python is PEP 668 managed, no pip --user)
#   python/         uv-managed CPython builds (UV_PYTHON_INSTALL_DIR)
#   cache/wheelhouse/  shared pip download cache (read-only inside vendor runs)     cache/pip/  pip HTTP cache
#   arx-mirror.git  bare mirror of the Arx repository (hard-linked objects) - the 2nd argument of run_ha_acceptance.sh;
#                   vendor runs get it read-only and never see $HOME/smplwisebms itself
#   base/           vendor base repositories for delta bundles (filled per vendor, see the doc)
#   runs/           one directory per run;   inbox/  delivery folders copied from the PC
#   ENV.json        what this script found / installed (versions, probes)
set -Eeuo pipefail

CHECK=0; FORCE_BUSY=0; MIRROR=1; LOCKS=()
while (( $# )); do
  case "$1" in
    --check) CHECK=1 ;;
    --force-busy) FORCE_BUSY=1 ;;
    --no-arx-mirror) MIRROR=0 ;;
    --lock) shift; LOCKS+=("$(realpath -e -- "$1")") ;;
    -h|--help) sed -n '2,24p' "$0"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 64 ;;
  esac
  shift
done

ROOT=${WKA_ROOT:-$HOME/wiskey-accept}
PYV=${WKA_PYTHON:-3.14.10}
ARX_SRC=${WKA_ARX_SRC:-$HOME/smplwisebms}
HERE=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
UV="$ROOT/tools/uv-venv/bin/uv"
export UV_PYTHON_INSTALL_DIR="$ROOT/python" UV_NO_CONFIG=1
problems=()
say() { printf '%-26s %s\n' "$1" "$2"; }

busy() {
  local units procs
  units=$( { systemctl list-units 'gate*' --state=active,activating --no-legend --plain 2>/dev/null;
             systemctl --user list-units 'gate*' --state=active,activating --no-legend --plain 2>/dev/null; } | awk '{print $1}')
  procs=$(pgrep -af playwright 2>/dev/null | grep -v -e pgrep -e install_runner_env || true)
  [[ -n "$units$procs" ]] && { echo "$units $procs" | tr '\n' ' '; return 0; }
  return 1
}

# ---- 1. read-only facts ----------------------------------------------------------------------------------------------------
say "os" "$(. /etc/os-release && echo "$PRETTY_NAME") $(uname -r) $(uname -m)"
for t in git ffmpeg patch systemd-run systemctl python3 sha256sum; do
  if command -v "$t" >/dev/null; then say "$t" "$(command -v "$t")"; else say "$t" "MISSING"; problems+=("$t missing (apt install, owner approval)"); fi
done
python3 -c 'import venv, ensurepip' 2>/dev/null && say "python3 venv" "ok" || { say "python3 venv" "MISSING"; problems+=("python3-venv missing"); }
LL=$(cd -- "$HERE" && python3 -c 'import sandbox_exec; print(sandbox_exec.landlock_abi())' 2>/dev/null) || LL=0
say "landlock ABI" "$LL"
(( LL >= 4 )) || problems+=("Landlock ABI >= 4 needed for --isolation landlock (have $LL)")
say "user cgroup controllers" "$(cat "/sys/fs/cgroup/user.slice/user-$(id -u).slice/user@$(id -u).service/cgroup.controllers" 2>/dev/null || echo unknown)"
say "linger" "$(loginctl show-user "$(id -un)" -p Linger --value 2>/dev/null || echo unknown)"
say "uv" "$([[ -x $UV ]] && "$UV" --version || echo 'not installed')"
PYBIN=""
if [[ -x $UV ]]; then PYBIN=$("$UV" python find --managed-python "$PYV" 2>/dev/null || true); fi
say "python $PYV" "${PYBIN:-not installed}"
say "arx mirror" "$([[ -d $ROOT/arx-mirror.git ]] && git --git-dir="$ROOT/arx-mirror.git" rev-parse --verify -q HEAD || echo 'not created')"
say "wheelhouse" "$(ls "$ROOT/cache/wheelhouse" 2>/dev/null | wc -l) files"
say "disk free (home)" "$(df -h --output=avail "$HOME" | tail -1 | tr -d ' ')"
if b=$(busy); then say "runner" "BUSY: $b"; else say "runner" "idle"; fi

if (( CHECK )); then
  (( ${#problems[@]} )) && printf 'PROBLEM: %s\n' "${problems[@]}"
  exit 0
fi
if (( ${#problems[@]} )); then printf 'PROBLEM: %s\n' "${problems[@]}" >&2; exit 3; fi
if (( ! FORCE_BUSY )) && b=$(busy); then echo "runner busy ($b) - not installing. Re-run when idle, or --force-busy." >&2; exit 3; fi

# ---- 2. layout -------------------------------------------------------------------------------------------------------------
mkdir -p "$ROOT"/{bin,tools,python,cache/wheelhouse,cache/pip,base,runs,inbox}
chmod 700 "$ROOT"
install -m 0644 "$HERE/run_vendor_acceptance.py" "$ROOT/bin/run_vendor_acceptance.py"
install -m 0644 "$HERE/sandbox_exec.py" "$ROOT/bin/sandbox_exec.py"
say "harness" "copied to $ROOT/bin ($(sha256sum "$ROOT/bin/run_vendor_acceptance.py" | cut -c1-12))"

# ---- 3. uv + Python ----------------------------------------------------------------------------------------------------------
if [[ ! -x $UV ]]; then
  nice -n 10 python3 -m venv "$ROOT/tools/uv-venv"
  nice -n 10 "$ROOT/tools/uv-venv/bin/python" -m pip install --quiet --disable-pip-version-check uv
fi
say "uv" "$("$UV" --version)"
if ! PYBIN=$("$UV" python find --managed-python "$PYV" 2>/dev/null); then
  # --no-bin: no python3.x shim in ~/.local/bin (older uv without the flag falls back)
  nice -n 10 "$UV" python install --no-bin "$PYV" || nice -n 10 "$UV" python install "$PYV"
  PYBIN=$("$UV" python find --managed-python "$PYV")
fi
GOT=$("$PYBIN" -c 'import sys; print("%d.%d.%d" % sys.version_info[:3])')
[[ "$GOT" == "$PYV" ]] || { echo "uv gave Python $GOT, wanted $PYV" >&2; exit 3; }
ln -sfn "$PYBIN" "$ROOT/bin/python$PYV"
say "python $PYV" "$PYBIN"

# ---- 4. Arx mirror (read-only input of vendor runs) ----------------------------------------------------------------------------
if (( MIRROR )); then
  if [[ ! -d $ROOT/arx-mirror.git ]]; then
    nice -n 10 git clone --quiet --mirror "$ARX_SRC" "$ROOT/arx-mirror.git"
  else
    nice -n 10 git --git-dir="$ROOT/arx-mirror.git" fetch --quiet --prune
  fi
  git --git-dir="$ROOT/arx-mirror.git" config core.hooksPath /dev/null
  say "arx mirror" "$(git --git-dir="$ROOT/arx-mirror.git" for-each-ref | wc -l) refs"
fi

# ---- 5. wheelhouse prefetch (optional) ----------------------------------------------------------------------------------------
if (( ${#LOCKS[@]} )); then
  PV="$ROOT/tools/prefetch-venv-$PYV"
  [[ -x $PV/bin/python ]] || "$PYBIN" -m venv "$PV"
  args=()
  for l in "${LOCKS[@]}"; do args+=(-r "$l"); done
  PIP_CACHE_DIR="$ROOT/cache/pip" nice -n 10 "$PV/bin/python" -m pip download --quiet --disable-pip-version-check \
    --no-deps --dest "$ROOT/cache/wheelhouse" "${args[@]}"
  say "wheelhouse" "$(ls "$ROOT/cache/wheelhouse" | wc -l) files"
fi

# ---- 6. probes ---------------------------------------------------------------------------------------------------------------
mkdir -p "$ROOT/runs/.probe"
PROBE=$(python3 "$ROOT/bin/sandbox_exec.py" --probe --rw "$ROOT/runs/.probe" --deny "$ARX_SRC" || true)
say "sandbox probe" "$PROBE"
SDR=$(systemd-run --user --wait --pipe --quiet -p MemoryMax=64M -p MemorySwapMax=0 -p RuntimeMaxSec=30 \
      /usr/bin/python3 "$ROOT/bin/sandbox_exec.py" --rw "$ROOT/runs/.probe" --env PATH=/usr/bin:/bin -- \
      /bin/sh -c "ls '$ARX_SRC' >/dev/null 2>&1 && echo HOME-READABLE || echo home-denied" 2>&1 || true)
say "systemd-run + sandbox" "$SDR"
rmdir "$ROOT/runs/.probe" 2>/dev/null || true

python3 - "$ROOT/ENV.json" "$PYBIN" "$PYV" "$LL" "$PROBE" "$SDR" <<'EOF'
import json, subprocess, sys, datetime
out, pybin, pyv, ll, probe, sdr = sys.argv[1:7]
def v(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout.strip().splitlines()[0]
    except Exception as e:  # noqa: BLE001
        return f"unknown ({e})"
try:
    probe = json.loads(probe)
except ValueError:
    pass
json.dump({"written_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(), "python": pybin, "python_version": pyv,
           "landlock_abi": int(ll), "git": v(["git", "--version"]), "ffmpeg": v(["ffmpeg", "-version"]),
           "systemd": v(["systemctl", "--version"]), "sandbox_probe": probe, "systemd_run_probe": sdr},
          open(out, "w"), indent=2, sort_keys=True)
print("wrote", out)
EOF
[[ "$SDR" == *home-denied* ]] || { echo "the systemd-run + sandbox probe did not deny the home checkout" >&2; exit 3; }
echo "ready"
