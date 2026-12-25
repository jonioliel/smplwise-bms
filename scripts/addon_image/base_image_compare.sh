#!/usr/bin/env bash
# BASE-IMAGE-2810: the new base beside the old one, on the runner, after base_image_smoke.sh --keep has left wt-base-image:amd64. It builds the same
# tree on the previous base (wt-base-image:old), then measures both and walks the way back:
#   size       docker's image size and the size of a gzip'ed export (about what a site's add-on backup grows by)
#   start      three starts of `python3 -m smplwise` on an empty data folder: seconds to the first GET /healthz 200, memory (VmRSS)
#   openapi    the API document of both interpreters, as a hash (the order inside an `enum` aside)
#   rollback   one data folder: created by the old image, opened by the new one, then by the old one again; /healthz each time and
#              PRAGMA integrity_check + the migration count by the old image at the end
#   site       the same on a database of the size of a real site, with limits that fail: base_image_site.py (SITE_ARGS: its options)
# Usage: base_image_compare.sh OUT      Cleanup: base_image_compare.sh --cleanup OUT, then base_image_smoke.sh --cleanup-only
# The last line is "BASE_IMAGE_COMPARE: PASS|FAIL". Nothing of other people is named; it refuses beside a gate.
set -uo pipefail
OLD_BASE="${OLD_BASE:-ghcr.io/home-assistant/amd64-base-python:3.12-alpine3.22}"
NEW=wt-base-image:amd64; OLD=wt-base-image:old
if [ "${1:-}" = --cleanup ]; then docker rmi "$OLD" 2>&1 | tail -n 1; rm -rf "${2:?}/data" "${2:?}/site"; exit 0; fi
OUT="${1:?usage: base_image_compare.sh OUT}"; mkdir -p "$OUT/s" && OUT="$(cd "$OUT" && pwd)" || exit 2
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; ADDON="$REPO/smplwise_vms"
VER="$(sed -nE 's/^version:[[:space:]]*"([^"]+)".*/\1/p' "$ADDON/config.yaml" | head -n 1)"
if [ -e "$HOME/.gate-pending" ] || grep -qE '"state": *"running"' "$HOME/smplwise-results/gate_status.json" 2>/dev/null; then
  echo "BASE_IMAGE_COMPARE: REFUSED - a release gate is running or pending"; exit 2
fi
docker image inspect "$NEW" > /dev/null 2>&1 || { echo "BASE_IMAGE_COMPARE: REFUSED - $NEW is not here (base_image_smoke.sh --keep)"; exit 2; }
FAILS=0
bad() { echo "FAIL: $*"; FAILS=$((FAILS + 1)); }
docker build --progress=plain -f "$ADDON/Dockerfile" --build-arg "BUILD_FROM=$OLD_BASE" --build-arg "BUILD_VERSION=$VER" --build-arg BUILD_ARCH=amd64 \
  --label smplwise.row=BASE-IMAGE-ALPINE324-2750 -t "$OLD" "$ADDON" > "$OUT/old_build.log" 2>&1 || { bad "the old base did not build"; exit 1; }

cat > "$OUT/s/start.py" <<'P'
"""start.py DATA [check]: start the server on DATA, wait for /healthz, print seconds and memory, stop it; `check` reads the database."""
import os, sqlite3, subprocess, sys, time, urllib.request
data = sys.argv[1]
os.makedirs(data, exist_ok=True)
env = dict(os.environ, SW_HOST="127.0.0.1", SW_PORT="8099", SW_LOG_LEVEL="warning", SW_DATA_DIR=data)
t0 = time.monotonic()
p = subprocess.Popen([sys.executable, "-m", "smplwise"], cwd="/app", env=env)
ok = False
while time.monotonic() - t0 < 180 and p.poll() is None:
    try:
        with urllib.request.urlopen("http://127.0.0.1:8099/healthz", timeout=3) as r:
            ok = r.status == 200
        break
    except Exception:
        time.sleep(0.1)
took = time.monotonic() - t0
time.sleep(5)
mem = {x.split(":")[0]: int(x.split()[1]) // 1024 for x in open(f"/proc/{p.pid}/status") if x.startswith(("VmRSS", "VmHWM"))} if p.poll() is None else {}
p.terminate()
rc = p.wait(30)
line = f"python {sys.version.split()[0]} sqlite {sqlite3.sqlite_version}: healthz {'200' if ok else 'NO'} after {took:.1f} s, memory MB {mem}, exit {rc}"
if "check" in sys.argv:
    dbs = [os.path.join(d, f) for d, _, fs in os.walk(data) for f in fs if f.endswith((".db", ".sqlite", ".sqlite3"))]
    for f in dbs:
        c = sqlite3.connect(f)
        res = c.execute("PRAGMA integrity_check").fetchone()[0]
        names = {r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        mig = next((f"{t}: {c.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0]} rows" for t in sorted(names) if "migration" in t), "-")
        line += f"\n  {os.path.basename(f)}: integrity {res}; {len(names)} tables; {mig}"
        ok = ok and res == "ok"
        c.close()
    ok = ok and bool(dbs)
print(line, flush=True)
sys.exit(0 if ok else 4)
P
cat > "$OUT/s/openapi.py" <<'P'
import hashlib, json, sys
sys.path.insert(0, "/app")
from smplwise.main import create_app
def same(n):
    if isinstance(n, dict): return {k: sorted(v, key=repr) if k == "enum" and isinstance(v, list) else same(v) for k, v in n.items()}
    return [same(v) for v in n] if isinstance(n, list) else n
doc = same(create_app().openapi())
text = json.dumps(doc, sort_keys=True, ensure_ascii=False, indent=1)
open(sys.argv[1], "w", encoding="utf-8").write(text)
print(len(doc["paths"]), "paths", len(doc.get("components", {}).get("schemas", {})), "schemas", hashlib.sha256(text.encode()).hexdigest()[:16])
P
run() { local image=$1; shift; docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -e SW_DATA_DIR=/tmp/d -e PYTHONDONTWRITEBYTECODE=1 -v "$OUT:$OUT" -w /app --entrypoint python3 "$image" "$@"; }

echo "== size"
for i in "$OLD" "$NEW"; do
  echo "$i: $(docker image inspect -f '{{.Size}}' "$i") bytes; gzip'ed export $(docker save "$i" | gzip -1 | wc -c) bytes"
done
echo "== start"
for n in 1 2 3; do for i in "$OLD" "$NEW"; do run "$i" "$OUT/s/start.py" /tmp/data || bad "start $n of $i"; done; done
echo "== openapi"
for i in old amd64; do run "wt-base-image:$i" -W ignore "$OUT/s/openapi.py" "$OUT/openapi_$i.json" 2> "$OUT/openapi_$i.err" | tail -n 1 | sed "s/^/$i: /"; done
if cmp -s "$OUT/openapi_old.json" "$OUT/openapi_amd64.json"; then echo "the same document"; else bad "the API documents differ"; diff "$OUT/openapi_old.json" "$OUT/openapi_amd64.json" | head -n 20; fi
echo "== rollback"
rm -rf "$OUT/data"; mkdir "$OUT/data"
run "$OLD" "$OUT/s/start.py" "$OUT/data" check || bad "the old image on its own data"
run "$NEW" "$OUT/s/start.py" "$OUT/data" check || bad "the new image on the old image's data"
run "$OLD" "$OUT/s/start.py" "$OUT/data" check || bad "the old image on data the new one wrote"
echo "== site"
# shellcheck disable=SC2086
python3 "$REPO/scripts/addon_image/base_image_site.py" --out "$OUT/site" ${SITE_ARGS:-} || bad "the comparison on a full database"
echo "BASE_IMAGE_COMPARE: $([ "$FAILS" = 0 ] && echo PASS || echo FAIL) - $FAILS failure(s)"
[ "$FAILS" = 0 ]
