#!/usr/bin/env bash
# BASE-IMAGE-ALPINE324-2750 / BASE-IMAGE-2810: run the backend test suite on the add-on image's own CPython (the gate's venv is 3.12,
# the image is 3.14), from a throw-away checkout on the runner. One call runs ONE part, so a long suite shares the queue with other jobs.
#
# Usage: backend_suite_in_image.sh image OUT                          build wt-base-image:suite from wt-base-image:amd64 (once)
#        backend_suite_in_image.sh PART/PARTS OUT [SHARDS]            e.g.  7/36 ~/work/base-image-2810/suite 2
#        backend_suite_in_image.sh only OUT NAME tests/test_a.py tests/test_b.py::test_c      named tests in one process
# Environment: SUITE_IMAGE (wt-base-image:suite), SUITE_LIMIT_S (240: a process past it is CUT, neither passed nor failed),
#   SUITE_DURATIONS (a JSON {"test_x.py": seconds} of a recent run; default scripts/gate/gate_durations.json).
# wt-base-image:amd64 is the smoke's image (base_image_smoke.sh --keep). The suite image adds only what the gate's machine has around
# the same locked packages: pytest, PyMuPDF and ruff at the gate venv's versions, and git, node, util-linux. No network at run time, no
# root, no docker socket; the variables the Dockerfile sets for the product (SW_WWW_DIR ...) are removed, as the gate has none of them.
# The last line is "SUITE <part>: PASS|FAIL|CUT rc=<..> <totals>". Exit 0 PASS, 1 FAIL, 3 CUT, 2 refused.
set -uo pipefail
[ $# -ge 2 ] || { sed -n 2,16p "$0"; exit 2; }
PART="$1"; OUT="$2"; shift 2
IMAGE="${SUITE_IMAGE:-wt-base-image:suite}"
LIMIT="${SUITE_LIMIT_S:-240}"
ROW="BASE-IMAGE-ALPINE324-2750"
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
if [ -e "$HOME/.gate-pending" ] || grep -qE '"state": *"running"' "$HOME/smplwise-results/gate_status.json" 2>/dev/null; then
  echo "SUITE $PART: REFUSED - a release gate is running or pending"; exit 2
fi
mkdir -p "$OUT" || exit 2
OUT="$(cd "$OUT" && pwd)"

if [ "$PART" = image ]; then
  mkdir -p "$OUT/context"
  cat > "$OUT/context/Dockerfile" <<'D'
FROM wt-base-image:amd64
ARG RUN_UID=1000
RUN apk add --no-cache git nodejs util-linux && { getent passwd "$RUN_UID" || adduser -D -H -u "$RUN_UID" suite; }
RUN pip install --no-cache-dir --root-user-action=ignore --only-binary=:all: pytest==9.1.1 pymupdf==1.28.2 ruff==0.17.5
D
  docker build --progress=plain --label "smplwise.row=$ROW" --build-arg "RUN_UID=$(id -u)" -t wt-base-image:suite "$OUT/context" > "$OUT/image.log" 2>&1
  rc=$?; tail -n 3 "$OUT/image.log"; echo "SUITE image: $([ $rc = 0 ] && echo PASS || echo FAIL) rc=$rc"; exit $(( rc != 0 ))
fi

SHARDS=1
if [ "$PART" = only ]; then
  TAG="only-$1"; shift; printf '%s\n' "$@" > "$OUT/$TAG.s1.files"
else
  SHARDS="${1:-2}"; TAG="$(printf 'p%02dof%s' "${PART%/*}" "${PART#*/}")"
  # longest first into the lightest bin; an unknown file counts by its size
  python3 - "$REPO" "$PART" "$SHARDS" "$OUT/$TAG" "${SUITE_DURATIONS:-}" <<'P' || exit 2
import glob, json, os, sys
repo, part, shards, out, own = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5]
k, n = map(int, part.split("/"))
sec = json.load(open(own)) if own else json.load(open(repo + "/scripts/gate/gate_durations.json"))["backend_seconds"]
files = sorted(glob.glob(repo + "/smplwise_vms/backend/tests/test_*.py"))
w = {f: 0.5 + float(sec.get(os.path.basename(f), os.path.getsize(f) / 4000)) for f in files}
bins = [[0.0, i, []] for i in range(n * shards)]
for f in sorted(files, key=lambda f: (-w[f], f)):
    b = min(bins)
    b[0] += w[f]
    b[2].append("tests/" + os.path.basename(f))
for s in range(shards):
    b = bins[(k - 1) * shards + s]
    open(f"{out}.s{s + 1}.files", "w").write("\n".join(sorted(b[2])) + "\n")
    print(f"shard {s + 1}: {len(b[2])} files, {b[0]:.0f} s expected")
P
fi
# a worktree's .git names a folder of the main repository: that folder is mounted at its own path, read-only
GIT=()
if [ -f "$REPO/.git" ]; then
  common="$(git -C "$REPO" rev-parse --path-format=absolute --git-common-dir)" && GIT=(-v "$common:$common:ro")
fi
# DeprecationWarnings are ignored as in pyproject.toml, but not those raised by the product's own lines: they name the next removals
WARN=$'filterwarnings=ignore::DeprecationWarning\ndefault::DeprecationWarning:smplwise'
pids=()
for s in $(seq 1 "$SHARDS"); do
  # shellcheck disable=SC2046
  docker run --rm --name "wt-base-image-suite-$TAG-s$s" --label "smplwise.row=$ROW" --network none --memory 4g --cpus 2 \
    --user "$(id -u):$(id -g)" --tmpfs /tmp:size=2g,exec,mode=1777 -v "$REPO:$REPO" "${GIT[@]}" -v "$OUT:$OUT" -w "$REPO/smplwise_vms/backend" \
    -e HOME=/tmp -e PYTHONDONTWRITEBYTECODE=1 --entrypoint env "$IMAGE" \
    -u SW_WWW_DIR -u SW_WWW_PUBLIC_DIR -u SW_DOWNLOADS_DIR -u SW_DATA_DIR -u SW_HOST -u SW_PORT -u PYTHONUNBUFFERED -u PYTHONFAULTHANDLER \
    timeout -k 10 "$LIMIT" python3 -m pytest -o addopts= -o "$WARN" -q -p no:cacheprovider -rfEs -m "not timing_lane" \
    --basetemp=/tmp/pt -o tmp_path_retention_policy=failed --junitxml="$OUT/$TAG.s$s.xml" $(cat "$OUT/$TAG.s$s.files") \
    > "$OUT/$TAG.s$s.log" 2>&1 &
  pids+=($!)
done
verdict=PASS; rcs=""
for s in $(seq 1 "$SHARDS"); do
  wait "${pids[$((s - 1))]}"; rc=$?; rcs="$rcs $rc"
  if ! tail -n 1 "$OUT/$TAG.s$s.log" | grep -qE '[0-9]+ (passed|failed|skipped|errors?|deselected).* in [0-9.]+s'; then
    # no summary: the time limit (124) or a kill; anything else without a summary is a failure
    case $rc in 124|137|143) [ $verdict = PASS ] && verdict=CUT;; *) verdict=FAIL;; esac
  elif [ "$rc" != 0 ]; then verdict=FAIL; fi
done
echo "SUITE $PART $TAG: $verdict rc=${rcs# } $(tail -qn 1 "$OUT/$TAG".s*.log | grep -oE '[0-9]+ (passed|failed|skipped|errors?|xfailed|deselected)' | awk '{a[$2] += $1} END {for (k in a) printf "%d %s  ", a[k], k}')"
case $verdict in PASS) exit 0;; CUT) exit 3;; *) exit 1;; esac
