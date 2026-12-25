#!/usr/bin/env bash
# BASE-IMAGE-2820: one build of the add-on for aarch64, the way an aarch64 Supervisor builds it (BUILD_FROM = build.yaml's aarch64 image), and a short
# look inside: the versions, the product's import, its start on an empty folder, one key frame decoded by ffmpeg, one page of a PDF.
# On an amd64 machine this needs the emulation of aarch64, which is a setting of the MACHINE: the owner installs it, this script never does. Without it
# the answer is BLOCKED, not PASS. Emulation is slow and says nothing about speed or memory: those are read on a real device.
# Usage: base_image_arm64.sh OUT      Cleanup: base_image_arm64.sh --cleanup
# The last line is "BASE_IMAGE_ARM64: PASS|FAIL|BLOCKED|REFUSED". Exit 0 PASS, 1 FAIL, 2 refused (a gate, no OUT), 3 BLOCKED.
set -uo pipefail
IMG=wt-base-image:arm64; P=linux/arm64
if [ "${1:-}" = --cleanup ]; then docker rmi "$IMG" 2>&1 | tail -n 1; exit 0; fi
OUT="${1:?usage: base_image_arm64.sh OUT}"; mkdir -p "$OUT" && OUT="$(cd "$OUT" && pwd)" || exit 2
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; ADDON="$REPO/smplwise_vms"
BASE="$(sed -nE 's/^[[:space:]]+aarch64:[[:space:]]*([^[:space:]]+).*/\1/p' "$ADDON/build.yaml" | head -n 1)"
VER="$(sed -nE 's/^version:[[:space:]]*"([^"]+)".*/\1/p' "$ADDON/config.yaml" | head -n 1)"
if [ -e "$HOME/.gate-pending" ] || grep -qE '"state": *"running"' "$HOME/smplwise-results/gate_status.json" 2>/dev/null; then
  echo "BASE_IMAGE_ARM64: REFUSED - a release gate is running or pending"; exit 2
fi
case "$(uname -m)" in
  aarch64|arm64) ;;
  *) [ -e /proc/sys/fs/binfmt_misc/qemu-aarch64 ] || { echo "BASE_IMAGE_ARM64: BLOCKED - this machine does not run aarch64 programs; the owner installs the emulation"; exit 3; } ;;
esac
[ -n "$BASE" ] || { echo "BASE_IMAGE_ARM64: FAIL - build.yaml names no aarch64 base"; exit 1; }
FAILS=0
bad() { echo "FAIL: $*"; FAILS=$((FAILS + 1)); }
docker buildx build --load --progress=plain --platform "$P" -f "$ADDON/Dockerfile" --build-arg "BUILD_FROM=$BASE" --build-arg "BUILD_VERSION=$VER" --build-arg BUILD_ARCH=aarch64 \
  --label smplwise.row=BASE-IMAGE-ALPINE324-2750 -t "$IMG" "$ADDON" > "$OUT/arm64_build.log" 2>&1 || { bad "the image did not build, see arm64_build.log"; echo "BASE_IMAGE_ARM64: FAIL"; exit 1; }
if grep -qiE 'Building wheel|Running setup.py' "$OUT/arm64_build.log"; then bad "pip built a package from source"; fi
cat > "$OUT/look.py" <<'P'
import os, platform, sqlite3, ssl, subprocess, sys, time, urllib.request
print(platform.machine(), "python", sys.version.split()[0], "sqlite", sqlite3.sqlite_version, ssl.OPENSSL_VERSION)
assert platform.machine() == "aarch64"
frame = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=640x360", "-frames:v", "1", "-f", "image2", "-c:v", "mjpeg", "pipe:1"], capture_output=True, check=True).stdout
assert frame[:2] == b"\xff\xd8", "no picture"
from weasyprint import HTML
assert HTML(string="<p>Example</p>").write_pdf()[:5] == b"%PDF-", "no PDF"
print("a picture and a PDF: ok")
p = subprocess.Popen([sys.executable, "-m", "smplwise"], env=dict(os.environ, SW_HOST="127.0.0.1", SW_PORT="8099", SW_DATA_DIR="/tmp/data", SW_LOG_LEVEL="warning"))
t0, ok = time.monotonic(), False
while not ok and time.monotonic() - t0 < 900 and p.poll() is None:
    try:
        ok = urllib.request.urlopen("http://127.0.0.1:8099/healthz", timeout=30).status == 200
    except OSError:
        time.sleep(1)
print("healthz", "200" if ok else "NO", f"after {time.monotonic() - t0:.0f} s (emulated: not a measure)")
p.terminate()
p.wait(120)
sys.exit(0 if ok else 4)
P
docker run --rm --platform "$P" --network none -e HOME=/tmp -e PYTHONDONTWRITEBYTECODE=1 -e PYTHONPATH=/app -v "$OUT/look.py:/look.py:ro" -w /app --entrypoint python3 "$IMG" /look.py || bad "the look inside"
echo "BASE_IMAGE_ARM64: $([ "$FAILS" = 0 ] && echo PASS || echo FAIL) - $FAILS failure(s)"
[ "$FAILS" = 0 ]
