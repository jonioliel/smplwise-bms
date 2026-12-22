#!/usr/bin/env bash
# BASE-IMAGE-ALPINE324-2750: build the add-on image under a row tag and smoke-test the base image's tools inside it, in a runner
# window the lead approved. It names only its own things: the tags wt-base-image:{amd64,tests} (label
# smplwise.row=BASE-IMAGE-ALPINE324-2750), the base image only when it was not on the host before, and the build-cache records this
# run created (their ids are listed before and after). go2rtc, Home Assistant, the gate's images and caches and other people's
# files are never named. It refuses to start beside a release gate (running, or announced by ~/.gate-pending), a Playwright run or a
# WisKey run, and with less than MIN_FREE_GB (40) free on the docker disk; the disk is read again before the test image.
#
# Steps (each PASS / FAIL, a log per step in the output folder):
#   build         docker build of smplwise_vms the way a Supervisor builds it while build.yaml exists: BUILD_FROM = build.yaml
#                 amd64, BUILD_VERSION, BUILD_ARCH (no compiler: a "Building wheel" line fails the step)
#   versions      Alpine, CPython, ffmpeg, poppler, openssl (CLI if present, and the library Python links), SQLite, apk list
#   ffmpeg        the product's command shapes: an H.265 and an H.264 key frame to JPEG on stdin/stdout (snapshot), the export
#                 remux of H.265 to MPEG-TS with the colour chain (vendor_io.color_fix_chain), AAC at 8 kHz, frames decoded back
#   pdf           a 2-page PDF (fpdf2, in the image): pdfinfo page count, pdftoppm page raster, pdftotext -layout text
#   openssl       the library version (>= 3.5) and a TLS 1.3 handshake on loopback with a throw-away certificate
#   constraints   the installed Python set = constraints.txt (as the gate's constraints_match)
#   server_import  import smplwise (= config.yaml version), create_app()
#   server_healthz python3 -m smplwise on 127.0.0.1 in a container of its own, GET /healthz within 90 s; its memory (VmRSS / VmHWM)
#   media_tests   pytest inside a throw-away test image (the image + pytest + the backend tests): the real ffmpeg / poppler /
#                 bill-PDF test files and the old-recorder logins (TLS 1.2 with a 1024-bit DH group, Digest MD5) with SW_REQUIRE_MEDIA_TOOLS=1 and SW_REQUIRE_BILL_PDF=1 (a missing tool fails, never skips)
#   size          the image size
# then the cleanup (always, unless --keep).
#
# Usage (from a checkout of the row branch; the build context is <checkout>/smplwise_vms):
#   bash scripts/addon_image/base_image_smoke.sh [--out DIR] [--keep] [--beside-tests]     (--beside-tests: through the queue, beside the
#   branches' own browser tests; never beside a gate or a WisKey run)
#   bash scripts/addon_image/base_image_smoke.sh --cleanup-only [--out DIR]     (after a --keep run)
# Output: DIR (default ~/work/alpine324-2750/out): report.txt, <step>.log, cache_{before,mine,after,final}.txt.
# The last line is "BASE_IMAGE_SMOKE: PASS|FAIL - ...". Exit 0 PASS, 1 FAIL, 2 refused (usage, busy runner, no docker).
set -uo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
ADDON="$REPO/smplwise_vms"
OUT="$HOME/work/alpine324-2750/out"
KEEP=0
BESIDE=0
CLEAN_ONLY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT="${2:-}"; shift 2 ;;
    --keep) KEEP=1; shift ;;
    --beside-tests) BESIDE=1; shift ;;
    --cleanup-only) CLEAN_ONLY=1; shift ;;
    *) echo "usage: $0 [--out DIR] [--keep] [--beside-tests] [--cleanup-only]"; exit 2 ;;
  esac
done
ROW="BASE-IMAGE-ALPINE324-2750"
IMG="wt-base-image:amd64"
TIMG="wt-base-image:tests"
MIN_FREE_GB="${MIN_FREE_GB:-40}"
PYTEST_PIN="pytest==9.1.1"   # the workstation venv's pytest
MEDIA_TESTS="tests/test_base_image_media_2750.py tests/test_exports.py tests/test_provision_playback.py tests/test_provision_p3_wiring.py
 tests/test_color_followup_2621.py tests/test_colorfix_frame_2633.py tests/test_docread_297.py tests/test_docread_f4_297.py
 tests/test_energy_bill_opening_reading.py tests/test_bill_pdf.py tests/test_energy_bill_pdf_pipeline.py
 tests/test_base_image_recorder_auth_2750.py tests/test_provision_tls_pin.py tests/test_provision_test_clarity_2590.py"
mkdir -p "$OUT/snippets" || exit 2
REPORT="$OUT/report.txt"
log() { echo "$*" | tee -a "$REPORT"; }
FAILS=0
step() {
  local name="$1"; shift
  log "== $name"
  if "$@" > "$OUT/$name.log" 2>&1; then log "   PASS"; else log "   FAIL (exit $?, see $name.log)"; FAILS=$((FAILS + 1)); fi
  tail -n 15 "$OUT/$name.log" | sed 's/^/   | /' >> "$REPORT"
}
free_gb() { df -BG --output=avail "$(docker info -f '{{.DockerRootDir}}' 2>/dev/null || echo /)" 2>/dev/null | tail -n 1 | tr -dc 0-9; }
disk_ok() { local g; g="$(free_gb)"; [ -n "$g" ] && [ "$g" -ge "$MIN_FREE_GB" ]; }
gate_active() {
  [ -e "$HOME/.gate-pending" ] || pgrep -f "release_gate.py" > /dev/null 2>&1 \
    || grep -qE '"state": *"running"' "$HOME/smplwise-results/gate_status.json" 2>/dev/null
}
# the build-cache records of this run: what appeared between the list before the build and the list right after the last build, so
# a cleanup that comes later (--keep, then --cleanup-only) never takes a record another build made in between
mine_left() { comm -12 "$OUT/cache_mine.txt" "$OUT/cache_after.txt"; }
cache_built() { [ -f "$OUT/cache_listed" ] && cache_ids | comm -13 "$OUT/cache_before.txt" - > "$OUT/cache_mine.txt"; }
cache_ids() { docker buildx du --verbose 2>/dev/null | awk '$1 == "ID:" {print $2}' | sort -u; }
BASE="$(awk '/^build_from:/ {f = 1; next} f && /^[^ #]/ {f = 0} f && $1 == "amd64:" {print $2}' "$ADDON/build.yaml")"
VER="$(sed -nE 's/^version:[[:space:]]*"([^"]+)".*/\1/p' "$ADDON/config.yaml" | head -n 1)"

cleanup() {
  [ "$KEEP" = 1 ] && { log "== cleanup skipped (--keep): run again with --cleanup-only"; return; }
  log "== cleanup"
  for i in wt-base-image:suite "$TIMG" "$IMG"; do   # :suite = backend_suite_in_image.sh
    if docker image inspect "$i" > /dev/null 2>&1; then docker rmi "$i" >> "$OUT/cleanup.log" 2>&1 && log "   removed $i"; fi
  done
  if [ -f "$OUT/base_was_absent" ] && docker image inspect "$BASE" > /dev/null 2>&1; then
    docker rmi "$BASE" >> "$OUT/cleanup.log" 2>&1 && log "   removed $BASE (it was not on the host before this run)"
  fi
  if [ -f "$OUT/cache_listed" ]; then
    [ -f "$OUT/cache_mine.txt" ] || cache_built   # the run stopped before its last build
    local pass id n=0 left prev=-1
    # a parent record is freed only after its children, one level per pass (the image has about 20 build steps): pass again
    # while a pass frees something, at most 40 times (19.12 runner: 4 fixed passes left 18 records of the run)
    for pass in $(seq 1 40); do
      cache_ids > "$OUT/cache_after.txt"
      left="$(mine_left | wc -l)"
      if [ "$left" = 0 ] || [ "$left" = "$prev" ]; then break; fi
      prev="$left"
      for id in $(mine_left); do
        # prune by id only where the daemon honours the filter (exactly one record listed): never a prune of the whole cache
        [ "$(docker buildx du --verbose --filter "id=$id" 2>/dev/null | awk '$1 == "ID:"' | wc -l)" = 1 ] || continue
        docker buildx prune -f --filter "id=$id" >> "$OUT/cleanup.log" 2>&1 && n=$((n + 1))
      done
    done
    cache_ids > "$OUT/cache_final.txt"
    log "   build cache: prune called for $n record(s) of this run; left of this run: $(comm -12 "$OUT/cache_mine.txt" "$OUT/cache_final.txt" | wc -l)"
  else
    log "   build cache: no list from before the build (buildx missing?) - nothing pruned; check 'docker buildx du' by hand"
  fi
  log "   images with label smplwise.row=$ROW left: $(docker images -q --filter "label=smplwise.row=$ROW" | wc -l)"
}

if [ "$CLEAN_ONLY" = 1 ]; then KEEP=0; cleanup; exit 0; fi
: > "$REPORT"
log "base image smoke ($ROW) - repo $(git -C "$REPO" rev-parse --short HEAD 2>/dev/null) - $(date -u +%Y-%m-%dT%H:%M:%SZ) - host $(uname -m)"
if gate_active || pgrep -f "wkha" > /dev/null 2>&1 || { [ "$BESIDE" = 0 ] && pgrep -f "playwright" > /dev/null 2>&1; }; then
  log "BASE_IMAGE_SMOKE: REFUSED - a release gate (running or pending), a WisKey run or (without --beside-tests) a Playwright run is active on this host"; exit 2
fi
docker version > "$OUT/docker_version.log" 2>&1 || { log "BASE_IMAGE_SMOKE: REFUSED - docker does not answer"; exit 2; }
disk_ok || { log "BASE_IMAGE_SMOKE: REFUSED - $(free_gb) GB free on the docker disk, $MIN_FREE_GB needed"; exit 2; }
[ -n "$BASE" ] && [ -n "$VER" ] || { log "BASE_IMAGE_SMOKE: REFUSED - no build.yaml amd64 base or config.yaml version"; exit 2; }
log "   base (build.yaml amd64): $BASE; version $VER; free on the docker disk: $(free_gb) GB"
rm -f "$OUT/base_was_absent" "$OUT/cache_listed" "$OUT/cache_mine.txt"
docker image inspect "$BASE" > /dev/null 2>&1 || : > "$OUT/base_was_absent"
if docker buildx version > /dev/null 2>&1; then cache_ids > "$OUT/cache_before.txt" && : > "$OUT/cache_listed"; fi
trap cleanup EXIT

# ---------------------------------------------------------------- build
step build docker build --progress=plain -f "$ADDON/Dockerfile" --build-arg "BUILD_FROM=$BASE" --build-arg "BUILD_VERSION=$VER" \
  --build-arg "BUILD_ARCH=amd64" --label "smplwise.row=$ROW" -t "$IMG" "$ADDON"
if grep -qiE 'Building wheel|Running setup.py' "$OUT/build.log"; then log "   FAIL: pip built a package from source"; FAILS=$((FAILS + 1)); fi
if ! docker image inspect "$IMG" > /dev/null 2>&1; then log "BASE_IMAGE_SMOKE: FAIL - the image was not built"; exit 1; fi
# the snippets are mounted read-only and run as files - never fed on stdin, which ffmpeg would read
IN=(docker run --rm --network none -v "$OUT/snippets:/snippets:ro" -e SW_DATA_DIR=/tmp/swdata -e PYTHONDONTWRITEBYTECODE=1 -w /app)

# ---------------------------------------------------------------- inside the image (no network, s6 bypassed)
cat > "$OUT/snippets/versions.sh" <<'EOF'
cat /etc/alpine-release
python3 -VV
ffmpeg -hide_banner -version | head -n 1
pdftoppm -v 2>&1 | head -n 1
if command -v openssl > /dev/null 2>&1; then openssl version; else echo "openssl CLI: not in the image (the libraries are: see below)"; fi
python3 -c 'import ssl, sqlite3; print("python ssl:", ssl.OPENSSL_VERSION, "| sqlite3:", sqlite3.sqlite_version)'
pat='^(ffmpeg|ffmpeg-libavcodec|x264-libs|x265-libs|poppler|poppler-utils|libssl3|libcrypto3|sqlite-libs|musl|pango|harfbuzz|cairo|freetype|fontconfig|jpeg|libpng|zlib)-[0-9]'
apk list -I 2>/dev/null | grep -E "$pat" || apk info -v 2>/dev/null | grep -E "$pat"
EOF
step versions "${IN[@]}" --entrypoint sh "$IMG" /snippets/versions.sh

cat > "$OUT/snippets/ffmpeg.sh" <<'EOF'
set -e
cd /tmp
jpeg_ok() { [ "$(head -c 2 "$1" | od -An -tx1 | tr -d ' \n')" = "ffd8" ]; }
for spec in libx265:hevc:h265 libx264:h264:h264; do
  enc=${spec%%:*}; rest=${spec#*:}; fmt=${rest%%:*}; name=${rest#*:}
  quiet=""; [ "$enc" = libx265 ] && quiet="-x265-params log-level=error"
  # shellcheck disable=SC2086
  ffmpeg -nostdin -hide_banner -loglevel error -f lavfi -i testsrc=size=640x360:rate=25 -frames:v 50 -pix_fmt yuv420p -c:v "$enc" $quiet \
    -f "$fmt" "clip.$name"
  # provision_playback.to_jpeg: a key frame on stdin, a JPEG on stdout
  ffmpeg -hide_banner -loglevel error -protocol_whitelist pipe -f "$fmt" -i pipe:0 -frames:v 1 -vf scale=480:-2 -q:v 5 -f image2 \
    -c:v mjpeg pipe:1 < "clip.$name" > "snap_$name.jpg"
  jpeg_ok "snap_$name.jpg" && echo "snapshot $name: JPEG $(wc -c < "snap_$name.jpg") bytes"
  # thumbnails._grab shape (a file instead of RTSP): one decoded frame, 480 px wide, image2
  ffmpeg -nostdin -hide_banner -loglevel error -y -f "$fmt" -i "clip.$name" -frames:v 1 -vf scale=480:-2 -q:v 5 -f image2 "thumb_$name.jpg"
  jpeg_ok "thumb_$name.jpg" && echo "thumbnail $name: ok"
done
# exports (services/exports.py): an MPEG-TS recording (H.265 + 8 kHz audio, 2 s = 50 frames) remuxed to MP4 - video copied
# through the product's colour chain, AAC 8 kHz 32 kbit/s, faststart - then a -ss/-to clip of it; every frame decoded back
chain=$(cd /app && python3 -c 'from smplwise.services.recorders import vendor_io; print(vendor_io.color_fix_chain("h265") or "")')
echo "colour chain: $chain"
ffmpeg -nostdin -hide_banner -loglevel error -f lavfi -i testsrc=size=640x360:rate=25 -f lavfi -i sine=frequency=1000:sample_rate=8000 \
  -t 2 -pix_fmt yuv420p -c:v libx265 -x265-params log-level=error -c:a aac -ar 8000 -f mpegts rec.ts
ffmpeg -nostdin -hide_banner -loglevel error -f mpegts -i rec.ts -map 0:v:0 -map 0:a:0? -c:v copy ${chain:+-bsf:v "$chain"} \
  -c:a aac -ar 8000 -b:a 32k -movflags +faststart export.mp4
n=$(ffmpeg -nostdin -hide_banner -loglevel error -i export.mp4 -map 0:v:0 -f framemd5 - | grep -vc '^#')
echo "export: $n of 50 frames decode"; [ "$n" = 50 ]
ffmpeg -nostdin -hide_banner -loglevel error -i export.mp4 -map 0:a:0 -f null - && echo "export audio (aac 8 kHz): decodes"
ffmpeg -nostdin -hide_banner -loglevel error -ss 0.5 -to 1.5 -i export.mp4 -c copy -movflags +faststart clip.mp4 && [ -s clip.mp4 ] \
  && echo "export clip (-ss/-to, copy): ok"
EOF
step ffmpeg "${IN[@]}" --entrypoint sh "$IMG" /snippets/ffmpeg.sh

cat > "$OUT/snippets/pdf.sh" <<'EOF'
set -e
cd /tmp
python3 - <<'P'
from fpdf import FPDF
pdf = FPDF()
for n in (1, 2):
    pdf.add_page()
    pdf.set_font("helvetica", size=24)
    pdf.cell(text=f"Plan page {n}")
pdf.output("/tmp/plan.pdf")
P
pdfinfo plan.pdf | grep -E '^Pages: +2$'
pdftoppm -f 2 -l 2 -png -scale-to 800 -singlefile plan.pdf page2 && [ -s page2.png ] && echo "pdftoppm: page2.png $(wc -c < page2.png) bytes"
pdftotext -layout -enc UTF-8 -q -f 1 -l 2 -- plan.pdf - | grep -q 'Plan page 2' && echo "pdftotext: text layer read"
EOF
step pdf "${IN[@]}" --entrypoint sh "$IMG" /snippets/pdf.sh

cat > "$OUT/snippets/openssl.sh" <<'EOF'
set -e
if command -v openssl > /dev/null 2>&1; then openssl version; else echo "openssl CLI: not in the image"; fi
cd /tmp
python3 - <<'P'
import datetime as dt, socket, ssl, threading
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

print(ssl.OPENSSL_VERSION)
assert ssl.OPENSSL_VERSION_INFO[:2] >= (3, 5), ssl.OPENSSL_VERSION
key = ec.generate_private_key(ec.SECP256R1())
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "localhost")])
now = dt.datetime.now(dt.timezone.utc)
cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number())
        .not_valid_before(now - dt.timedelta(minutes=5)).not_valid_after(now + dt.timedelta(hours=1))
        .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
        .add_extension(x509.KeyUsage(True, False, False, False, False, True, False, False, False), critical=True)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()), critical=False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(key.public_key()), critical=False)
        .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost")]), critical=False)
        .sign(key, hashes.SHA256()))
open("/tmp/c.pem", "wb").write(cert.public_bytes(serialization.Encoding.PEM))
open("/tmp/k.pem", "wb").write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
srv = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
srv.load_cert_chain("/tmp/c.pem", "/tmp/k.pem")
lsock = socket.create_server(("127.0.0.1", 0))
port = lsock.getsockname()[1]

def serve():
    conn, _ = lsock.accept()
    with srv.wrap_socket(conn, server_side=True) as s:
        s.sendall(s.recv(5))

t = threading.Thread(target=serve, daemon=True)
t.start()
cli = ssl.create_default_context(cafile="/tmp/c.pem")   # the 3.13+ defaults: VERIFY_X509_STRICT and PARTIAL_CHAIN
with socket.create_connection(("127.0.0.1", port), timeout=10) as raw, cli.wrap_socket(raw, server_hostname="localhost") as s:
    s.sendall(b"hello")
    assert s.recv(5) == b"hello"
    print("TLS handshake on loopback:", s.version(), s.cipher()[0])
    assert s.version() == "TLSv1.3"
t.join(5)
P
EOF
step openssl "${IN[@]}" --entrypoint sh "$IMG" /snippets/openssl.sh

cat > "$OUT/snippets/constraints.py" <<'EOF'
import re, sys
from importlib import metadata
norm = lambda n: re.sub(r"[-_.]+", "-", n).lower()
pins = {}
for raw in open("/app/constraints.txt", encoding="utf-8"):
    line = raw.split("#", 1)[0].strip()
    if line:
        n, _, v = line.partition("==")
        pins[norm(n)] = v
have = {norm(d.metadata["Name"]): d.version for d in metadata.distributions() if d.metadata["Name"]}
bad = [f"{n}: installed {have.get(n, '-')}, pinned {v}" for n, v in sorted(pins.items()) if have.get(n) != v]
extra = sorted(set(have) - set(pins) - {"pip", "setuptools", "wheel", "smplwise"})
print(len(pins), "pins;", len(have), "distributions; extra (not in the lock):", extra or "none")
for b in bad:
    print("MISMATCH", b)
sys.exit(1 if bad else 0)
EOF
step constraints "${IN[@]}" --entrypoint python3 "$IMG" /snippets/constraints.py

cat > "$OUT/snippets/server_import.py" <<EOF
import sys
sys.path.insert(0, "/app")
import smplwise
print("smplwise", smplwise.__version__)
assert smplwise.__version__ == "$VER", "the image's version is not config.yaml's"
from smplwise.main import create_app
create_app()
print("create_app ok")
EOF
step server_import "${IN[@]}" --entrypoint python3 "$IMG" /snippets/server_import.py

# the server in a container of its own (as the gate's server_healthz: no app object of the import step around)
cat > "$OUT/snippets/server.py" <<'EOF'
import os, subprocess, sys, time, urllib.request
os.makedirs("/tmp/swdata", exist_ok=True)
env = dict(os.environ, SW_HOST="127.0.0.1", SW_PORT="8099", SW_LOG_LEVEL="warning", SW_DATA_DIR="/tmp/swdata")
p = subprocess.Popen([sys.executable, "-m", "smplwise"], cwd="/app", env=env)
ok = False
for _ in range(90):
    if p.poll() is not None:
        break
    try:
        with urllib.request.urlopen("http://127.0.0.1:8099/healthz", timeout=3) as r:
            ok = r.status == 200
            print("healthz", r.status, r.read(200))
            with open(f"/proc/{p.pid}/status") as f:
                print("server memory:", ", ".join(" ".join(x.split()) for x in f if x.startswith(("VmRSS", "VmHWM", "Threads"))))
            break
    except Exception:
        time.sleep(1)
p.terminate()
try:
    p.wait(15)
except Exception:
    p.kill()
sys.exit(0 if ok else 4)
EOF
step server_healthz "${IN[@]}" --entrypoint python3 "$IMG" /snippets/server.py

# ---------------------------------------------------------------- the media test files inside a throw-away test image
disk_ok || { log "BASE_IMAGE_SMOKE: FAIL - stopped: $(free_gb) GB free on the docker disk, $MIN_FREE_GB needed"; exit 1; }
cat > "$OUT/snippets/Dockerfile.tests" <<EOF
FROM $IMG
RUN pip install --no-cache-dir --root-user-action=ignore $PYTEST_PIN
COPY tests /app/tests
COPY pyproject.toml /app/pyproject.toml
EOF
step test_image docker build --progress=plain -f "$OUT/snippets/Dockerfile.tests" --label "smplwise.row=$ROW" -t "$TIMG" "$ADDON/backend"
cache_built
# shellcheck disable=SC2086
step media_tests docker run --rm --network none --entrypoint sh -e SW_REQUIRE_MEDIA_TOOLS=1 -e SW_REQUIRE_BILL_PDF=1 -w /app "$TIMG" \
  -c "python3 -m pytest -rs -s -p no:cacheprovider -m 'not timing_lane' --basetemp=/tmp/pt $(echo $MEDIA_TESTS)"
if grep -qE '^SKIPPED' "$OUT/media_tests.log"; then log "   NOTE: a media test was skipped (see media_tests.log)"; fi

log "== size"
log "   $IMG: $(docker image inspect --format '{{.Size}}' "$IMG" 2>/dev/null) bytes"

log "BASE_IMAGE_SMOKE: $([ "$FAILS" = 0 ] && echo PASS || echo FAIL) - $FAILS step(s) failed; logs in $OUT"
[ "$FAILS" = 0 ]
