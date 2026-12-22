#!/usr/bin/env bash
# BASE-IMAGE-ALPINE324-2750: run the backend test suite on the add-on image's own CPython (the gate's venv is 3.12, the image is
# 3.14), from a checkout mounted read-only. One call runs ONE part, so a long suite can share the runner's queue with other jobs.
#
# Usage: backend_suite_in_image.sh IMAGE PART/PARTS OUT [SHARDS]     e.g.  wt-base-image:tests 1/6 ~/work/base-image/suite 4
#        backend_suite_in_image.sh IMAGE only OUT 1 tests/test_a.py tests/test_b.py::test_c     (a control run of named tests)
# IMAGE is the smoke's test image (base_image_smoke.sh --keep): the add-on image plus pytest. No network, no root, no docker socket.
# The image has no git, node or repository tools, so tests that need them fail or skip here whatever the Python is: compare the
# failures with the same tests in an image built on the previous base before blaming the new one.
# The last line is "SUITE <part>: rc=<worst> <passed / failed / skipped totals>". Exit = the worst pytest exit code.
set -uo pipefail
[ $# -ge 3 ] || { sed -n 2,12p "$0"; exit 2; }
IMAGE="$1"; PART="$2"; OUT="$3"; SHARDS="${4:-4}"; shift $(( $# < 4 ? $# : 4 ))
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
if [ -e "$HOME/.gate-pending" ] || grep -qE '"state": *"running"' "$HOME/smplwise-results/gate_status.json" 2>/dev/null; then
  echo "SUITE $PART: REFUSED - a release gate is running or pending"; exit 2
fi
mkdir -p "$OUT" || exit 2
TAG="${PART//\//of}"
if [ "$PART" = only ]; then
  printf '%s\n' "$@" > "$OUT/$TAG.s1.files"; SHARDS=1
else
  # longest first into the lightest bin (gate_durations.json; file size stands in for an unknown file)
  python3 - "$REPO" "$PART" "$SHARDS" "$OUT/$TAG" <<'P'
import glob, json, os, sys
repo, part, shards, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
k, n = map(int, part.split("/"))
sec = json.load(open(repo + "/scripts/gate/gate_durations.json"))["backend_seconds"]
files = sorted(glob.glob(repo + "/smplwise_vms/backend/tests/test_*.py"))
w = {f: sec.get(os.path.basename(f), os.path.getsize(f) / 1500) for f in files}
bins = [[0.0, i, []] for i in range(n * shards)]
for f in sorted(files, key=lambda f: (-w[f], f)):
    b = min(bins)
    b[0] += w[f]
    b[2].append("tests/" + os.path.basename(f))
for s in range(shards):
    open(f"{out}.s{s + 1}.files", "w").write("\n".join(sorted(bins[(k - 1) * shards + s][2])) + "\n")
P
fi
pids=()
for s in $(seq 1 "$SHARDS"); do
  # shellcheck disable=SC2046
  docker run --rm --name "wt-base-image-suite-$TAG-s$s" --network none --memory 3g --cpus 2 --user "$(id -u):$(id -g)" \
    --tmpfs /tmp:size=2g,exec,mode=1777 -e HOME=/tmp -e PYTHONDONTWRITEBYTECODE=1 -v "$REPO:/repo:ro" -w /repo/smplwise_vms/backend \
    --entrypoint python3 "$IMAGE" -m pytest -o addopts= -q -p no:cacheprovider -rfE -m "not timing_lane" --basetemp=/tmp/pt \
    -o tmp_path_retention_policy=failed $(cat "$OUT/$TAG.s$s.files") > "$OUT/$TAG.s$s.log" 2>&1 &
  pids+=($!)
done
worst=0
for p in "${pids[@]}"; do wait "$p"; rc=$?; [ "$rc" -gt "$worst" ] && worst=$rc; done
echo "SUITE $PART: rc=$worst $(tail -qn 1 "$OUT/$TAG".s*.log | grep -oE '[0-9]+ (passed|failed|skipped|errors?)' | awk '{a[$2] += $1} END {for (k in a) printf "%d %s  ", a[k], k}')"
exit "$worst"
