# BASE-IMAGE-ALPINE324-2750 - add-on base image: CPython 3.14 on Alpine 3.24 (ffmpeg 8.1, poppler 25.12, openssl 3.5)

Branch `pilot/BASE-IMAGE-ALPINE324-2750`. Draft cut from `v2.71.0` (57d805184, 18.12); on 19.12 `origin/release/2730-all` at
935d17395 was merged into it, and on 21.12 `origin/pilot/TRAIN-2750-VERSION-BUMP` at 50b538b90 (no conflict either time), so the
branch is now the 2.75.0 train plus this row. It missed 2.75; section 8 question 10 asks which release takes it. No database
migration. Owner role devops; no hardware.

## State and next step

**21.12.2026, on the 2.75.0 base (929f7243d): the amd64 image builds and BASE_IMAGE_SMOKE is PASS, 375 tests passed inside it**
(section 6.3). NOT_RUN: the whole backend suite on CPython 3.14, the control image on the old base (memory comparison), aarch64, a real
install. The runner still holds `wt-base-image:amd64` and `:tests` for the suite; section 6.4 has the commands and the cleanup.

The state of 19.12, on the 2.73 train:

State (19.12.2026): the image change is on the branch (base tag, Python lock target, release check, gate and runner script
comments, docs); a new release-check rule holds the lock on the base image's CPython; a new test file drives the image's media and
PDF tools; a runner smoke script builds the image under its own tag and removes what it built. Workstation checks: section 6.
**Built and checked on the runner (19.12, 21:51-22:00 UTC, after the 2.73 full gate and its cleanup): BASE_IMAGE_SMOKE PASS**, every
step green, 334 media / PDF tests passed inside the image, the cleanup verified (section 6.2). Still NOT_RUN: the whole suite on
3.14, aarch64, the lab.
Decisions (19.12, the lead, by the owner's standing rule that an open question takes the recommended option): questions 1-3
and 5-9 = a; question 4 = c for now (aarch64 rests on the wheel check; the emulation install is the owner's, the lead passes the
question on). The runner window is approved in principle, after the 2.73 full gate and its cleanup.
Next: (1) the 2.75 train, whose full gate builds the image again in `addon_build` (from the Dockerfile default and from
build.yaml); (2) the whole backend suite on 3.14 inside the image once (decision 6 = a); (3) the lab with the owner's approval.

## 1. What changed

| File | Change |
|---|---|
| `smplwise_vms/Dockerfile` | `ARG BUILD_FROM=ghcr.io/home-assistant/base-python:3.14-alpine3.24` (was `3.12-alpine3.22`); comments corrected (who passes BUILD_FROM; `community` vs `main`; the lock's CPython). The `apk upgrade` + `apk add poppler-utils jpeg zlib libpng ffmpeg pango` line is unchanged: same package names, still resolved against the live index of the base's Alpine (no apk pins, as before - question 8) |
| `smplwise_vms/build.yaml` | `amd64-base-python:3.14-alpine3.24`, `aarch64-base-python:3.14-alpine3.24`; comment corrected |
| `scripts/lock_python.py` | `PYTHON_VERSION = "3.14"`, new `ALPINE_VERSION = "3.24"`; wheel tags (`cp314`, abi3 up to 3.14) and pip's `--abi` derive from them; new `--exclude-newer <date>` for `--write` / `--diff`; `--verify-wheels` reports a pure-Python fallback |
| `smplwise_vms/backend/constraints.txt` | **all 49 pins unchanged** (the Python package versions stay locked as they were); the header names CPython 3.14 / Alpine 3.24 and records by hand what was checked for 3.14 and what is NOT_RUN |
| `scripts/release_check.py` | **new rule** `Python lock targets the base image's CPython and Alpine (lock_python.py, constraints.txt)`: the `<py>-alpine<ver>` of the Dockerfile default and build.yaml = `PYTHON_VERSION` / `ALPINE_VERSION` of `lock_python.py` = the constraints header, else FAIL; comments on BUILD_FROM corrected |
| `scripts/gate/addon_build_check.sh` | comments only: BUILD_FROM is passed while build.yaml exists (the old text had the two cases the other way round); the lock steps name the image's CPython instead of a fixed 3.12 |
| `scripts/gate/INSTALL_ON_RUNNER.md` | the lock paragraph: the image's CPython (3.14), not 3.12 |
| `scripts/addon_image/check_bill_pdf.sh` | the aarch64 wheel check asks for the image's own CPython (was a fixed `--python-version 3.12`, which would have checked the wrong wheels after this row); the library listing adds ffmpeg, libssl3, libcrypto3, sqlite-libs, musl |
| `scripts/addon_image/base_image_smoke.sh` | **new**: the runner smoke of section 5 (tags `wt-base-image:amd64` / `:tests`, own label, cleanup of only what it built). 21.12: refuses while a gate runs or is announced and under 40 GB free; the old-recorder login files run in the image; the server's memory is read |
| `scripts/addon_image/backend_suite_in_image.sh` | **new** (21.12): the backend suite on the image's own CPython, in parts (decision 6 = a) |
| `smplwise_vms/backend/tests/test_base_image_recorder_auth_2750.py` | **new** (21.12): a Digest MD5 login over http (`nvr._client`) and over a TLS 1.2 server with a 1024-bit DH group (refused by default, accepted with the pin and `tls_legacy`); the server recomputes the answer |
| `management/upstream_watch.json` | the component registry: base image, Alpine, Python, SQLite, ffmpeg and poppler name 3.14-alpine3.24; the base entry said "pinned by digest", which stopped being true with SUPERVISOR-BUILD-GATE-2341 |
| `smplwise_vms/backend/tests/test_base_image_media_2750.py` | **new**: an H.265 key frame to JPEG through `provision_playback.to_jpeg`, a PDF counted and rasterized through `plan_render` (pdfinfo, pdftoppm), Python's OpenSSL 3 + TLS 1.3; with `SW_REQUIRE_MEDIA_TOOLS=1` (inside the image) a missing tool fails and the package floors are asserted (Python 3.14, Alpine 3.24, ffmpeg 8.1, poppler 25.12, OpenSSL 3.5) |
| `smplwise_vms/backend/tests/test_supervisor_build_check.py` | the shipped-base constants 3.14-alpine3.24 (the 2.31.0 fixtures keep their tag); three tests for the new rule; the repository test asserts it; a docstring corrected |
| `smplwise_vms/backend/tests/test_python_constraints_2407.py` | cp314 wheel-tag cases; the lock targets the Dockerfile's and build.yaml's tag; `--exclude-newer` reaches every uv call; the pure-fallback report |
| `smplwise_vms/backend/tests/test_gate_trust_2570.py` | the nightly arm64 fixture's base tag (any tag works; now the shipped one) |
| `THIRD_PARTY_NOTICES.md`, `smplwise_vms/THIRD_PARTY_NOTICES.md` | the base image name (both copies identical) |
| `docs/security/DEPENDENCY_AND_SECRETS_AUDIT.md` (+ `_HE`), `docs/release/RELEASE_PACKAGE_V1.md` (+ `_HE`), `docs/architecture/ELECTRICITY_BILL_PDF.md` | the base image they describe as current; the measured tables of the bill-PDF note stay as measured (they say 3.12-alpine3.22) |
| `services/local_passwords.py`, `services/webauthn.py` | docstrings only: "Alpine 3.22" -> "Alpine" |

Not changed: `requirements.txt` and every pin, `pyproject.toml` (the workstation and the runner still run 3.12), `config.yaml`,
`run.sh`, product behaviour, migrations. Historical documents (release notes, the 2026-11-06 audit, change notes of other rows,
evidence folders, `CHANGELOG.md`) describe what was true then and stay as they are.

## 2. Package versions (Alpine's own package index, x86_64 and aarch64)

Read again on 21.12.2026 from `https://dl-cdn.alpinelinux.org/alpine/v3.22|v3.24/{main,community}/{x86_64,aarch64}/APKINDEX.tar.gz`:
the versions below are unchanged since 19.12 and **identical on both architectures**.

Our Dockerfile runs `apk upgrade` and `apk add` against the live index, so these are what an image built today gets. The image
built on the runner on 19.12 carries exactly these (section 6.2: Alpine 3.24.4, Python 3.14.10, ffmpeg 8.1.4-r0, poppler-utils
25.12.0-r1, libssl3 / libcrypto3 3.5.10-r0, pango 1.57.1-r0, harfbuzz 13.2.1-r0, sqlite-libs 3.54.1-r1, musl 1.2.6-r3).

| Package (repository) | today: Alpine 3.22 | after: Alpine 3.24 | Note |
|---|---|---|---|
| CPython (HA base-python) | 3.12.16 (last build 2026.10.3; 3.12 dropped in docker-base 2026.11.0) | **3.14.10** | the base image itself |
| `ffmpeg` (community) | **6.1.2-r2** (built 2025-04-11) | **8.1.4-r0** (built 2026-12-02; aarch64 the same) | two major versions |
| `poppler-utils` (main) | **25.04.0-r0** | **25.12.0-r1** (aarch64 the same) | pdfinfo, pdftoppm, pdftotext |
| `libssl3` / `libcrypto3` (main) | **3.5.10-r0** | **3.5.10-r0** | no change (both rebuilt 2026-12-01) |
| `pango` (main) | 1.56.3-r0 | 1.57.1-r0 | WeasyPrint (bill PDF) |
| `jpeg` (main) | 9f-r0 | 9f-r0 | unchanged |
| `zlib` (main) | 1.4-r0 | 1.4-r0 | unchanged |
| `libpng` (main) | 1.6.59-r0 | 1.6.59-r0 | unchanged |
| `x264-libs` / `x265-libs` (under ffmpeg) | 0.164.3108-r0 / 3.6-r0 | 0.164.3108-r1 / 4.1-r0 | the product encodes with neither; the tests do |
| libraries under the PDF tools and Python | sqlite-libs 3.49.2-r2, musl 1.2.5-r13, harfbuzz 11.2.1-r0, freetype 2.13.3-r0, fontconfig 2.15.0-r3, cairo 1.18.4-r0 | sqlite-libs 3.54.1-r1, musl 1.2.6-r3, harfbuzz 13.2.1-r0, freetype 2.14.3-r0, fontconfig 2.17.1-r1, cairo 1.18.4-r1 | |
| apk-tools (18.12 research, not re-read) | 2.14 | 3.0 | |

**Names and packaging between 3.22 and 3.24** (Alpine release notes 3.23.0 / 3.24.0, the `ffmpeg` APKBUILD of both branches):
- Every package we install keeps its name in 3.24 (`poppler-utils`, `jpeg`, `zlib`, `libpng`, `ffmpeg`, `pango`); nothing to rename.
- `ffmpeg`: the `ffmpeg-libpostproc` subpackage is gone (FFmpeg 8.0 removed libpostproc; the APKBUILD dropped `--enable-postproc`).
  We use no `pp` filter (searched). New in the 3.24 build: libdvdnav / libdvdread, libshaderc (Vulkan); libjxl on every arch. Kept:
  `--enable-gpl --enable-version3 --enable-libx264 --enable-libx265 --enable-libdav1d --enable-openssl --enable-vaapi`. So the image
  grows a little (measured in section 5).
- apk-tools 3 since Alpine 3.23, with the v2 index and package format kept; `apk upgrade --no-cache` / `apk add --no-cache` unchanged.
- Alpine 3.24: `py3-setuptools` 82 dropped `pkg_resources` - Alpine's own py3 packages, which we do not use (the HA base ships its
  own CPython and pip). No product module and no dependency in the lock imports `pkg_resources` (searched; pytest only, guarded).
- The HA base image installs `bash bind-tools ca-certificates curl jq libstdc++ tzdata xz` on top of Alpine: **no `openssl` command
  line tool**. The library is there (curl, Python's `ssl`, ffmpeg link libssl3); the smoke reads its version through Python and
  `apk list` (question 9).
- Alpine keeps `community` (ffmpeg) fixed only for the newest release: 3.25 came out on 03.12.2026, so 3.24's ffmpeg gets no routine
  updates from now on (`main` - poppler, openssl - is maintained until 2028-06-01). HA has no 3.25 base yet (question 2).

**The base image in the official registry** (`ghcr.io`, manifests read 21.12.2026, nothing pulled). Both architectures exist, version
2026.11.1, built 25.11.2026; the per-arch names of build.yaml carry the same images as the multi-arch name:

| Image (tag `3.14-alpine3.24`) | Digest | Compressed |
|---|---|---|
| `base-python` (multi-arch index, the Dockerfile default) | `sha256:46e6dcc59946421e1b6e3736cde545dab88d53f72654824230a38cbbaf0088ab` | |
| - linux/amd64 | `sha256:d5e4f6e637bd670c6aac1da68174f5510a2822e33b95e29e2e1359b565b4cf30` | 42.6 MB |
| - linux/arm64 | `sha256:58c2709b65955b03a71f312ece27b0c615687c93bb6320b57fca3cae000dfd6b` | 42.7 MB |
| `amd64-base-python` (index; holds the amd64 image above) | `sha256:3117bae3d2c6134ae3e47e668a855027b7dba6fa8e29224e3e96879e0fa4d5fd` | |
| `aarch64-base-python` (index; holds the arm64 image above) | `sha256:b8fcbcaddcf6fb5e665478f6747e33a48b55c3b9fc5d43f350592e882887cb61` | |
| today: `base-python:3.12-alpine3.22` (2026.10.3, 27.10.2026) | `sha256:3d6d90b18cfb700c138b185e736a01a3ea049873bc3df6d8dbc725c31e7dc8ab` | 36.1 MB |

**No digest in the files, on purpose:** 2.31.0 pinned `name:tag@sha256:...` and the Supervisor build failed on site
(`docs/changes/SUPERVISOR-BUILD-GATE-2341.md`); `release_check.py` refuses a digest since. The table is the record instead.
`3.14-alpine3.25` does not exist yet (404 on all three names), so 3.24 is the newest Alpine Home Assistant offers.

**Support dates**

| | Today | After | Source |
|---|---|---|---|
| Alpine `main` (openssl, poppler, pango, SQLite) | 3.22: 2027-05-01 | 3.24: **2028-06-01** | [alpinelinux.org/releases.json](https://alpinelinux.org/releases.json) |
| Alpine `community` (ffmpeg) | 3.22: ended 2025-11-01 | 3.24: ended 2026-11-01 | the same; only 3.25 (2027-05-01) is still open |
| CPython | 3.12: 2028-10, security fixes only | 3.14: **2030-10**, bug fixes | [peps.python.org release cycle](https://peps.python.org/api/release-cycle.json) |
| Home Assistant's image | 3.12: no longer built since 2026.11.0 | 3.14: built | [docker-base 2026.11.0](https://github.com/home-assistant/docker-base/releases/tag/2026.11.0) |

CPython 3.14.11 is out (tag read 21.12); the image carries 3.14.10 until Home Assistant rebuilds it, and our moving tag then picks it up.

**HA base images** (docker-base, releases page read 19.12): latest release 2026.11.1 (25.11); 2026.11.0 added Python 3.15 and
removed 3.12. Supported: `base-python` 3.13 / 3.14 / 3.15 x alpine3.22 / 3.23 / 3.24. The per-arch names still exist and resolve to the
multi-arch images (18.12, registry manifests). The Supervisor source (`supervisor/apps/build.py`, read 19.12): while `build.yaml` exists
it logs a deprecation warning and passes `BUILD_FROM` = the image of its arch; without the file it passes none and the Dockerfile
default is used. So today every site builds FROM `build.yaml`'s per-arch name - the Dockerfile default and build.yaml stay on one tag.

**Python lock for 3.14** (PyPI metadata, read only, no file downloaded):
- `lock_python.py --verify-wheels` (19.12): PASS - all 49 pins have a CPython 3.14 musllinux (or abi3 / pure) wheel for amd64 and
  aarch64; 16 binary per arch; no sdist-only pin, so the build compiles nothing. `websockets 15.0.1` has no cp314 binary wheel: pip
  installs its pure-Python wheel (same version and API, no C speed-up for frame masking - question 5).
- Requires-Python of every pin admits 3.14 (19.12).
- The dependency closure of `requirements.txt` under the CPython 3.14 / linux-musl markers, walked through each pin's
  `requires_dist`: exactly the 49 pinned packages on x86_64 and aarch64 - no pin falls away and no unpinned package is added. The same
  walk for 3.12 reproduces the lock (49/49), which validates the method (scratch script, not in the repository).
- NOT_RUN: uv's own re-resolution (`--diff --exclude-newer 2026-11-08`; no uv on the workstation) and pip's resolution in a clean
  venv (`--pip-resolve`, exact only on the Linux runner: the gate's `lock_pip` step runs it).

## 3. Risks

### 3.1 ffmpeg 6.1.2 -> 8.1.4, and go2rtc

**go2rtc is not touched by this row.** The add-on image contains no go2rtc and never runs go2rtc's ffmpeg. Live view, WebRTC, the
H.265 -> H.264 transcode variants (`<stream>_h264`) and the `ffmpeg:` sources with the add-on's `#raw=-bsf:v <colour chain>` all run
in the external go2rtc with its own ffmpeg (go2rtc 1.10.0 image: ffmpeg 8.1.3 on Alpine 3.24, runner 13.12). No stream, config or
version of go2rtc changes. One coupling: the colour chain (`vendor_io.color_fix_chain`) is a constant used by both ffmpegs; after the
move ours is 8.1.x as well, so the export remux and the live path run the same filter generation.

What the add-on's own ffmpeg runs (unchanged commands):

| Where | Command (options) | What the code reads |
|---|---|---|
| `services/thumbnails.py` `_grab` | `-rtsp_transport tcp -i <rtsp> -frames:v 1 -vf scale=480:-2 -q:v 5 -f image2 <file>` | return code and the file |
| `recorders/provision_playback.py` `to_jpeg` | `-f h264|hevc -i pipe:0 -frames:v 1 -vf scale -q:v 5 -f image2 -c:v mjpeg pipe:1` | return code and the JPEG start bytes |
| `provision_playback.py` `rtsp_download` | `-rtsp_transport tcp -timeout 15000000 -protocol_whitelist rtsp,rtp,tcp,udp -i <rtsp> -map 0 -c copy -f mpegts` | return code and size |
| `services/exports.py` | `-f mpegts|mpeg -i <src> -map 0:v:0 -map 0:a:0? -c:v copy [-bsf:v <colour chain>] -c:a aac -ar 8000 -b:a 32k -movflags +faststart`; `-f concat -safe 0 ... -c copy`; `-ss/-to ... -c copy` | return code; stderr tail as error text |
| `services/wiskey_runtime_preflight.py` | `ffmpeg -version` | the first line as text |

- No code parses ffmpeg output for values, so a changed log format breaks nothing; only options could. FFmpeg 7.0-8.1 removed
  `-psnr`, `-map_channel`, libpostproc, OpenMAX, `vf_scale2ref`: none used (searched). 7.0 made the CLI multi-threaded (log order).
- The image2 muxer warns about a file name without a sequence pattern (`-update` hint) on newer ffmpeg; the thumbnail command writes
  one frame and hides warnings (`-loglevel error`). Checked with ffmpeg 9.0.1 on the workstation (section 6) and in the smoke.
- RTSP (8.1.2-8.1.4): CR/LF in request URLs rejected, a redirect limit, credentials dropped on a cross-origin redirect, a bound on
  ANNOUNCE. Our URLs are built by code; a recorder that redirects RTSP to another origin would now fail without credentials - not seen.
- MPEG-TS / mjpeg / img2 hardening fixes in 8.1.3-8.1.4; no option change. AAC at 8 kHz: the native encoder, no change found.
- Low: the colour chain (`filter_units` guard + `h264_metadata` / `hevc_metadata`) has no 8.1.x change and was verified on 8.1.3
  (go2rtc image, 13.12). `test_colorfix_frame_2633.py` keeps the defect as a characterization that SKIPS (never passes silently) if
  ffmpeg's metadata filter became tolerant.

### 3.2 H.265 decoding

Our ffmpeg decodes H.265 for the Provision snapshot (`to_jpeg -f hevc`) and the event thumbnail (the first frame of an RTSP
playback); exports copy H.265 without decoding. The decoder is libavcodec's native HEVC decoder in both versions (no hardware
decoding is used). Between 6.1 and 8.1 it was restructured for multi-layer HEVC (7.1, MV-HEVC), and 8.1.1-8.1.4 add validation
(VPS / SPS window and layer checks, a WPP entry-point overflow fix, missing-reference generation, a deblocking fix).
- Risk: a camera stream with odd parameter sets that 6.1 accepted may be refused now - the code then reports the snapshot /
  thumbnail as unavailable (no crash, no retry storm). Hikvision H.265 / H.265+ and Provision streams are single-layer Main profile:
  low risk, but only real recorders prove it (the lab step of section 5).
- Covered here: `test_base_image_media_2750.py` (a Main-profile H.265 key frame through `to_jpeg`, the JPEG's size checked), the
  colour-fix tests (every H.265 frame decoded back, `framemd5`), and the smoke's H.265 snapshot, thumbnail and export steps.

### 3.3 PDF libraries

- poppler 25.04 -> 25.12 (`pdfinfo` page count in `plan_render.py`; `pdftoppm -f -l -png -scale-to -singlefile` for plan pages;
  `pdftotext -layout -enc UTF-8 -q -f 1 -l N` in `docread/pdftext.py`): no option change in these tools; 25.12 makes `\n` the
  default line ending of text output (already so on Linux); 25.07 renders malformed documents the way Adobe Reader does (an uploaded
  plan may rasterize differently); crash fixes for malformed files (users upload PDFs).
- Risk: `-layout` spacing could move text that the document-reading rules match (`docread/certificate_rules.py`). Covered by
  `test_docread_297.py` / `test_docread_f4_297.py` with the real `pdftotext` inside the image (section 5).
- The bill PDF (WeasyPrint 70.0): pango 1.56.3 -> 1.57.1, HarfBuzz 11.2.1 -> 13.2.1, FreeType, fontconfig and cairo move. Hebrew
  shaping, bidi and line breaks can shift; the golden tests of `test_bill_pdf.py` check text order, digits and page counts through
  `pdftotext`. Fonts are bundled, so font fallback does not change. Inside the image with `SW_REQUIRE_BILL_PDF=1` (section 5).

### 3.4 openssl

No version change (3.5.10 on both), so the acceptance's "updated openssl" is already met today: the images differ in the CPython
that uses it, not in the library.

**Old recorders.** Hikvision ISAPI is plain http with Digest MD5; OpenSSL 3.5 still offers MD5 outside FIPS mode. A Provision recorder
over HTTPS with an old TLS stack needs `tls_legacy` + a pinned certificate (security level 1, TLS 1.2 minimum); TLS 1.0 / 1.1 stays
refused, before and after. Both logins run over real sockets inside the image (`test_base_image_recorder_auth_2750.py`,
`test_provision_test_clarity_2590.py`, `test_provision_tls_pin.py`; section 6.3). A real old recorder is a lab step: NOT_RUN.

Python 3.13+ `ssl.create_default_context()` adds `VERIFY_X509_STRICT` and
`VERIFY_X509_PARTIAL_CHAIN`: contexts with `CERT_NONE` or the pin (trust / pin modes, HA, WisKey sockets, Frigate) are unaffected;
verifying connections (`connection_probe` in verify mode, e-mail, notice sources, the tickets address probe, httpx defaults) could
refuse a certificate that chains to a trusted CA but breaks RFC 5280. Low. The smoke runs a TLS 1.3 handshake under these defaults.

### 3.5 Python 3.12 -> 3.14 (static scan of `smplwise_vms/backend/smplwise`, 18.12)

| Change | Finding |
|---|---|
| PEP 594 modules removed in 3.13, `Logger.warn` removed | none used |
| `asyncio.get_event_loop()` without a running loop raises (3.14) | 10 calls, all inside coroutines: unaffected |
| `sqlite3`: named placeholders with a sequence is an error (3.14) | AST scan of 6,204 literal `execute()` calls: none; dynamic SQL only by the in-image suite (NOT_RUN) |
| `return` / `break` / `continue` leaving `finally` (3.14 SyntaxWarning) | none |
| `multiprocessing` default `forkserver`, `tarfile` filter `data` (3.14) | not used / no extraction |
| deferred annotations (PEP 649) | no direct `__annotations__` reads; pydantic 2.13 and FastAPI 0.141 support 3.14 |
| incremental garbage collector (3.14) | memory profile may change: watch it in the soak |

The gate runs the backend suite on the runner's CPython 3.12; after the move the product runs on 3.14 and only the image smoke
exercises 3.14 (import, `create_app`, `/healthz`, the media tests of section 5). The whole suite on 3.14 is NOT_RUN (question 6).
`pyproject.toml` ignores DeprecationWarning in tests, so a 3.14 removal could pass the 3.12 gate silently.

### 3.6 Build

- The first build after the update downloads a new base (about 43 MB compressed) and every package: no layer is shared with the old
  image. pip compiles nothing (wheels only).
- `build.yaml` is deprecated but read by every Supervisor; if HA stopped publishing the per-arch names, build.yaml would point to a
  stale tag (question 3).
- SQLite file compatibility on a rollback: a file written by SQLite 3.54.1 opens with 3.49.2 (same file format).

## 4. Release check

`release_check.py` already accepted any `<py>-alpine<ver>` tag of the HA python base (one tag on every path, no digest); nothing in
it named 3.12 or 3.22. New: the lock rule of section 1, so a base moved without the lock (or the lock without the base) fails the
release instead of a site's build. A whole-row revert removes the rule with the rest; a partial rollback of the base must move the
lock back too (`PYTHON_VERSION` / `ALPINE_VERSION` and the constraints header), which the rule enforces.

## 5. The runner step (run 19.12 in the window the lead approved; results in section 6.2)

Allowed there: build an image under this row's name, run it for a moment, remove what was built. Not touched: go2rtc, Home
Assistant, other tests, the gate's images and caches, other people's files. The script refuses to start while `release_gate.py`, a
Playwright run or a WisKey run (`wkha`) is running; a branch entry check (`push_watch`) that is running is waited for, never stopped.
At most 60 minutes; past that, stop and ask the lead.

Preconditions: the lead's approval with a time window; no gate, soak or WisKey run; at least 40 GB free on the docker disk; the
branch head pushed. Time: about 30 minutes (build 10-15, test image 1, media tests 3-5, cleanup 1). The commands run on the
runner; the long one is wrapped in `~/work/slotb.sh` as the common rules ask.

```bash
# 1. a sparse clone of the row branch (only smplwise_vms and scripts/addon_image); nothing else on the host is used
mkdir -p ~/work/alpine324-2750
git clone --depth 1 --filter=blob:none --sparse --branch pilot/BASE-IMAGE-ALPINE324-2750 \
  https://github.com/jonioliel/smplwise-bms.git ~/work/alpine324-2750/src
git -C ~/work/alpine324-2750/src sparse-checkout set smplwise_vms scripts/addon_image
git -C ~/work/alpine324-2750/src rev-parse --short HEAD          # = the head in the row report

# 2. build + smoke + media tests + cleanup (one script; the last line is BASE_IMAGE_SMOKE: PASS|FAIL)
cd ~/work/alpine324-2750/src && ~/work/slotb.sh nice -n 10 bash scripts/addon_image/base_image_smoke.sh --out ~/work/alpine324-2750/out

# 3. read the results (no secrets in them: versions, step results, test counts)
cat ~/work/alpine324-2750/out/report.txt ~/work/alpine324-2750/out/versions.log
tail -n 40 ~/work/alpine324-2750/out/media_tests.log

# 4. verify the cleanup, then remove the clone and the output (after the report is copied into this note)
docker images -q --filter label=smplwise.row=BASE-IMAGE-ALPINE324-2750 | wc -l                          # 0
comm -13 ~/work/alpine324-2750/out/cache_before.txt ~/work/alpine324-2750/out/cache_final.txt | wc -l   # 0
rm -rf ~/work/alpine324-2750
```

What the script does (header of `scripts/addon_image/base_image_smoke.sh`):
- `build`: `docker build` of `smplwise_vms` the way a Supervisor builds it while build.yaml exists (`BUILD_FROM` = build.yaml amd64,
  `BUILD_VERSION`, `BUILD_ARCH`), tag `wt-base-image:amd64`, label `smplwise.row=BASE-IMAGE-ALPINE324-2750`; a
  "Building wheel" line fails it.
- `versions`: `/etc/alpine-release`, `python3 -VV`, `ffmpeg -version`, `pdftoppm -v`, `openssl version` (or "not in the image"),
  Python's `ssl.OPENSSL_VERSION` and SQLite, `apk list -I` of ffmpeg / poppler / libssl3 / libcrypto3 / sqlite-libs / musl / pango /
  harfbuzz / cairo / freetype / fontconfig / jpeg / libpng / zlib.
- `ffmpeg` (inside the image, `--network none`): an H.265 and an H.264 key frame to JPEG on stdin / stdout (the `to_jpeg` command),
  the thumbnail command shape (one frame, image2), an MPEG-TS H.265 recording remuxed to MP4 through the colour chain with AAC 8 kHz
  and faststart (50 of 50 frames decoded back), a `-ss/-to` copy clip.
- `pdf`: a 2-page PDF made in the image (fpdf2): `pdfinfo` 2 pages, `pdftoppm` page 2 at 800 px, `pdftotext -layout` reads it.
- `openssl`: the library is 3.5 or newer and a TLS 1.3 handshake on loopback succeeds under Python 3.14's default verification.
- `constraints`: the installed Python set = `constraints.txt` (the gate's `constraints_match`).
- `server_import`: `import smplwise` (= config.yaml version) and `create_app()`; `server_healthz`: in a container of its own,
  `python3 -m smplwise` on 127.0.0.1 and `GET /healthz` within 90 s (the backend start).
- `media_tests`: a throw-away test image (`wt-base-image:tests` = the image + `pytest==9.1.1` + the backend tests), then
  with `SW_REQUIRE_MEDIA_TOOLS=1 SW_REQUIRE_BILL_PDF=1` (a missing tool fails, never skips): `test_base_image_media_2750.py
  test_exports.py test_provision_playback.py test_provision_p3_wiring.py test_color_followup_2621.py test_colorfix_frame_2633.py
  test_docread_297.py test_docread_f4_297.py test_energy_bill_opening_reading.py test_bill_pdf.py test_energy_bill_pdf_pipeline.py
  test_base_image_recorder_auth_2750.py test_provision_tls_pin.py test_provision_test_clarity_2590.py`.
- `size`: the image size (compare with the 2.73 gate image when the lead reads it).
- cleanup (always, unless `--keep`): both row tags; the base image if it was not on the host before; the build-cache records this
  run created (ids listed before and after; each pruned by id only where the daemon lists exactly that one record for the filter,
  never a prune of the whole cache).

Later steps, each NOT_RUN and outside this window:
- **The whole backend suite on CPython 3.14** inside the test image (three shards, once more with `-W default::DeprecationWarning`),
  compared with the green 2.73 gate (question 6).
- **aarch64**: no arm64 emulation on the runner today; `docker buildx build --platform linux/arm64` needs qemu-user + binfmt (an
  owner install, question 4). Until then aarch64 rests on the wheel check (section 2) and the identical Alpine packages.
- **The lab (owner approval)**: the branch build as a test add-on on the lab HA (amd64): thumbnails, an export from each recorder
  type, a Provision snapshot, the bill PDF, a plan upload, document reading; memory and CPU watched for 24 hours.
- **The 2.75 full gate**: its `addon_build` stage builds the image from the Dockerfile default and from build.yaml.

## 6. Results

### 6.1 Workstation (19.12.2026, Windows, CPython 3.12)

| Check | Result |
|---|---|
| `scripts/lock_python.py --check` | PASS - 49 pinned packages agree with requirements.txt |
| `scripts/lock_python.py --verify-wheels` (PyPI JSON, read only) | PASS - 49 pins, wheels for amd64 and aarch64 (cp314); 16 with per-arch binary wheels; pure-Python instead of a binary: websockets; sdist-only: none |
| dependency closure under CPython 3.14 markers (scratch script, PyPI `requires_dist`) | 3.14 x86_64 and aarch64: 49 packages = the 49 pins, none missing, none unpinned; control 3.12: 49 = 49 |
| Requires-Python of every pin for 3.14.10 (scratch script) | none refuses |
| `release_check.base_lock_check` and `supervisor_build_checks` on the branch (direct call) | the lock rule PASS (`base 3.14-alpine3.24 = lock_python.py 3.14 / 3.24 = constraints.txt header`); the 6 Supervisor rules PASS |
| `ruff check --select F` on the changed Python files | PASS |
| `bash -n` on `base_image_smoke.sh`, `check_bill_pdf.sh`, `addon_build_check.sh` | PASS |
| the smoke's `ffmpeg` snippet, extracted and run with the workstation's ffmpeg 9.0.1 (Windows; `/app` and `/tmp` replaced by local paths) | PASS - H.265 and H.264 snapshot JPEG and thumbnail; colour chain `filter_units=pass_types=0-34,hevc_metadata=...`; export 50 of 50 frames decode; AAC 8 kHz decodes; `-ss/-to` clip. (A first version remuxed a raw HEVC stream without timestamps and failed - "first pts and dts value must be set"; the snippet now uses an MPEG-TS recording as `exports.py` does) |
| the smoke's TLS snippet on the workstation's Python 3.12 / OpenSSL 3.0.16 (floor lowered to 3.0, `VERIFY_X509_STRICT` + `PARTIAL_CHAIN` set by hand as 3.13+ does) | PASS - TLSv1.3 handshake on loopback |
| the smoke's PDF snippet | NOT_RUN on the workstation (no pdfinfo / pdftoppm, no fpdf2 in the workstation venv); PASS in the image (section 6.2) |
| `release_check.py --json` (through `run_heavy.sh`, at 2318314cf) | `RESULT: ready for the owner's approval`, exit 0; 28 ok, among them the new lock rule (`base 3.14-alpine3.24 = lock_python.py 3.14 / 3.24 = constraints.txt header`) and the six Supervisor rules on 3.14-alpine3.24; the only FAIL is the expected `git tag v2.73.0 not yet`, the only WARN the expected TR-03 `NOT_CHECKED` (no runner results on a workstation) |
| pytest (through `run_heavy.sh`, at 2318314cf): `test_base_image_media_2750 test_supervisor_build_check test_release_check test_python_constraints_2407 test_gate_addon_build test_gate_trust_2570 test_third_party_notices test_version test_provision_playback` | 172 tests: **158 passed, 11 skipped, 3 failed**. Skipped: the PDF media test (no pdfinfo on the workstation), the in-image floor test (`SW_REQUIRE_MEDIA_TOOLS=1` only), 7 gate-engine and 2 nightly tests (Linux runner only). Passed among them: the H.265 key frame to JPEG with the workstation's ffmpeg 9.0.1 (libx265) and the OpenSSL / TLS 1.3 test. Failed: 3 in `test_gate_trust_2570.py` (`test_a_missing_or_unimportable_product_requirement_fails_the_gate`, `test_a_version_other_than_the_constraints_pin_is_a_hard_failure`: `os.killpg` does not exist on Windows; `test_a_test_skipped_for_a_missing_product_requirement_is_a_fail`: the Windows `tests\` path in pytest's skip lines). Not this row: `release_gate.py` is unchanged and the row's only change in that file is the tag of a nightly fixture (skipped on Windows); the same three fail on Windows in the draft's run of 18.12; on the runner they belong to the gate |

### 6.2 Runner (19.12.2026, 21:51-22:00 UTC, amd64; branch head 5badacb, cleanup fix c525a6a)

Started after the 2.73 full gate, its publication and `auto-clean` had finished; no release gate, Playwright or WisKey process; a
`push_watch` entry check (another branch, `tsc`) ran beside it with 13-14 GB of memory available (the lead's floor: 6 GB).
`BASE_IMAGE_SMOKE: PASS - 0 step(s) failed`; the script itself ran 4 minutes (build about 2 minutes: the base download and pip from
wheels only, no "Building wheel").

| Step | Result |
|---|---|
| `build` | PASS - FROM build.yaml's `amd64-base-python:3.14-alpine3.24`, 18 Dockerfile steps, no package compiled |
| `versions` | Alpine 3.24.4; Python 3.14.10 (GCC 15.2.0); ffmpeg 8.1.4; pdftoppm 25.12.0; Python's ssl: OpenSSL 3.5.10 1 Dec 2026; SQLite 3.54.1; apk: ffmpeg / ffmpeg-libavcodec 8.1.4-r0, x264-libs 0.164.3108-r1, x265-libs 4.1-r0, poppler / poppler-utils 25.12.0-r1, libssl3 / libcrypto3 3.5.10-r0, pango 1.57.1-r0, harfbuzz 13.2.1-r0, cairo 1.18.4-r1, freetype 2.14.3-r0, fontconfig 2.17.1-r1, jpeg 9f-r0, libpng 1.6.59-r0, zlib 1.4-r0, sqlite-libs 3.54.1-r1, musl 1.2.6-r3; no `openssl` command line tool (as expected, question 9) |
| `ffmpeg` | PASS - H.265 and H.264 key frame to JPEG (the `to_jpeg` command), the thumbnail command, colour chain `filter_units=pass_types=0-34,hevc_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1`, MPEG-TS H.265 export to MP4: 50 of 50 frames decode, AAC 8 kHz decodes, `-ss/-to` copy clip |
| `pdf` | PASS - `pdfinfo` 2 pages, `pdftoppm` page 2 rendered, `pdftotext -layout` read the text. Poppler printed `Couldn't find a font for 'Helvetica'`: the test PDF uses a non-embedded core font and the image has no system fonts on purpose (as on 3.22); rendering went on |
| `openssl` | PASS - OpenSSL 3.5.10; TLS 1.3 handshake on loopback (`TLS_AES_256_GCM_SHA384`) under Python 3.14's default verification |
| `constraints` | PASS - 49 pins installed exactly; nothing outside the lock |
| `server_import` | PASS - `smplwise 2.73.0` (= config.yaml), migrations 1-255 applied on a fresh data folder, `create_app()` |
| `server_healthz` | PASS - `python3 -m smplwise` in its own container: `GET /healthz` 200 `{"status":"ok"}` |
| `test_image` + `media_tests` | PASS - the 11 files with `SW_REQUIRE_MEDIA_TOOLS=1 SW_REQUIRE_BILL_PDF=1`: **334 passed, 1 skipped, 0 failed** (counted from pytest's progress line: the script's own `-q` plus pyproject's `-q` hid the count line - fixed in c525a6a). The skip: `test_docread_f4_297.py:113` (Windows Job Object, workstation only). The floor test confirmed Python 3.14, Alpine 3.24, ffmpeg 8.1, poppler 25.12, OpenSSL 3.5. The WeasyPrint stack works and is the active bill engine (`test_energy_bill_pdf_pipeline.py`); the one `weasyprint failed (OSError); using fpdf2` line is the fallback test's own simulated failure (`test_bill_pdf.py` line 739). WeasyPrint warns `No fonts configured in FontConfig` (no system fonts; the bill fonts are bundled) |
| `size` | 202,816,752 bytes, against 206,883,931 bytes for the 2.73.0 gate image on 3.12-alpine3.22 measured the same way (`docker image inspect .Size`): 4.1 MB smaller |
| cleanup | both row tags removed; the base image was not registered as an image on the host (BuildKit kept it as cache records only); the first cleanup left 18 build-cache records of this run (4 fixed passes, fewer than the chain of build steps) - fixed in c525a6a (passes until a pass frees nothing, at most 40) and `--cleanup-only` run with the fix: 0 left. Verified: images and containers with the row label 0, base image absent as before, cache records 1,123 before and 1,123 after with none of the earlier list gone, `~/work/alpine324-2750` removed |

### 6.3 The 2.75.0 base (21.12.2026)

**Runner, amd64, 16:44-16:50 UTC, head 929f7243d** (`base_image_smoke.sh --keep`, through `slotb.sh`; the 2.75 gate had ended, the next
one started one minute into the run, so the times are not a measurement): `BASE_IMAGE_SMOKE: PASS - 0 step(s) failed`.

| Step | Result |
|---|---|
| `build` | PASS, wheels only |
| `versions` | as on 19.12: Alpine 3.24.4, Python 3.14.10, ffmpeg 8.1.4-r0, poppler-utils 25.12.0-r1, OpenSSL 3.5.10, SQLite 3.54.1, musl 1.2.6 |
| `ffmpeg` | PASS: H.265 and H.264 snapshot and thumbnail, H.265 export 50 of 50 frames, AAC 8 kHz, `-ss/-to` clip |
| `pdf` | PASS: `pdfinfo`, `pdftoppm`, `pdftotext` |
| `openssl` | PASS: TLS 1.3 handshake on loopback under Python 3.14's default verification |
| `constraints` | PASS: 49 pins installed exactly, nothing outside the lock |
| `server_import`, `server_healthz` | PASS: `smplwise 2.75.0`, migrations on a fresh data folder, `create_app()`, `/healthz` 200; server memory right after start: 442 MB RSS (no figure for the old image: NOT_RUN) |
| `media_tests` (14 files) | **375 passed, 1 skipped, 0 failed**; the skip is the Windows Job Object test. New here: the old-recorder logins - Digest MD5 over http, TLS 1.2 with a 1024-bit DH group refused by default and accepted with the pin and `tls_legacy` |
| `size` | 203,008,970 bytes, against 207,268,015 for the 2.75 gate image on 3.12-alpine3.22 (`docker image inspect .Size`): 4.3 MB smaller |

**Workstation (Windows, CPython 3.12):** `lock_python.py --check` and `--verify-wheels` PASS (49 pins, cp314 wheels for amd64 and aarch64);
pytest of the row's 12 files: 202 passed, 11 skipped, 4 failed. Three failures are the Windows-only ones of section 6.1. The fourth,
`test_repository_is_release_consistent`, comes from the base: `www/` is still the 2.74.0 build beside version 2.75.0 (the train builds
it; this row does not touch it). `release_check.py` reports the same two stale-`www` lines and the missing tag; the lock rule and the
base-image rules pass. The 3.14 source scan of section 3.5 repeated on this base: 1,390 files, no finding.

### 6.4 Left to run on the runner (each needs a time without a gate; the lead's order: the WisKey cycle first)

```bash
S=~/work/base-image-929f7243d; O=~/work/base-image-out
# the whole suite on CPython 3.14, one part per queue slot (6 parts of 4 shards; the script refuses beside a gate)
cd $S && for k in 1 2 3 4 5 6; do ~/work/slotb.sh bash scripts/addon_image/backend_suite_in_image.sh wt-base-image:tests $k/6 $O/suite 4; done
# cleanup: both images and only the build-cache records of that build; then the folders
bash $S/scripts/addon_image/base_image_smoke.sh --cleanup-only --out $O/new
git -C ~/smplwisebms worktree remove --force $S && rm -rf $O
```

A failure in the suite is compared with the same test in an image built with
`--build-arg BUILD_FROM=ghcr.io/home-assistant/amd64-base-python:3.12-alpine3.22` before it counts against the new base.

## 7. Rollback

- Before the merge: nothing to do - the change exists only on this branch.
- In the repository: revert this row's commits (Dockerfile, build.yaml, `lock_python.py`, the constraints header, release check,
  scripts, tests, notices, docs) and release a patch. The `3.12-alpine3.22` tag still downloads (checked 18.12; last build
  2026.10.3, it will not be rebuilt), so the Supervisor rebuilds the old image on update. The pins did not change, so the lock needs no
  change back. A partial rollback (only the base) must set `lock_python.py` and the constraints header back too - the new release
  rule fails otherwise.
- On a site: the add-on backup taken before the update (HA's "back up before updating", or a manual partial backup) holds the built
  image (`image.tar`, the add-on has no `image:` key) and `/data`; restoring it brings the old image back without a rebuild. Data
  written after the update is lost.
- Database: no migration; a SQLite file written under 3.54.1 opens under 3.49.2.
- On the runner: the smoke script removes what it built; `--cleanup-only` repeats the cleanup after a `--keep` run.

## 8. Questions for the owner (recommendation first)

Decided 19.12 by the lead: 1-3 and 5-9 = a (the recommendation); 4 = c for now (wheels only), the emulation install is passed
to the owner.

1. Python version: **a. 3.14** (HA's own example and latest; supported by HA images until about 2028) - b. 3.13 (all 17 binary
   wheels, websockets included; dropped by HA a year earlier).
2. Alpine 3.25 (out 03.12; only the newest Alpine keeps getting ffmpeg fixes): **a. move to 3.24 now, to 3.25 in a follow-up row once
   HA publishes a 3.25 base** - b. wait for 3.25.
3. `build.yaml` (deprecated, read by every Supervisor): **a. keep it on the same tag in this row; remove it in its own row after
   checking the oldest Supervisor in the field** - b. remove it now.
4. The aarch64 check: **a. arm64 emulation on the runner** (a one-time owner install) - b. a real aarch64 HA device - c. wheels only.
5. websockets on 3.14 (pure-Python wheel): **a. keep 15.0.1 and measure in the soak** - b. move to 17.x in this row.
6. Tests on 3.14: **a. for 2.75 the in-image suite run once; then a 3.14 lane in the gate** - b. move the gate venv to 3.14 now -
   c. 3.12 only.
7. The dated tag (`3.14-alpine3.24-2026.11.1`): **a. no, keep the moving tag** (the HA docs' form, picks up base fixes) - b. yes.
8. apk package pins (`ffmpeg=8.1.4-r0` ...): **a. no pins, as today** (Alpine's index keeps only the newest build of a package, so an
   exact pin breaks every site's build the day a fix lands; the versions are recorded by the smoke and the gate) - b. pin.
9. The `openssl` command line tool in the image: **a. no** (the product uses the library; the version is read through Python and
   apk) - b. add the `openssl` package (about 1 MB) for field diagnostics.

10. Which release takes it: **a. a version of its own, after the whole suite on 3.14 and a day on the lab** (the gate tests on 3.12 while
    the product would run on 3.14, and a fault after the update is then traced and rolled back without other changes) - b. 2.76,
    once the suite on 3.14 is green - c. wait for a 3.25 base.

## Registry lines (for the lead; tasks.json and test_catalog.json not edited)

- tasks.json `BASE-IMAGE-ALPINE324-2750`: state REVIEW (was BACKLOG); branch `pilot/BASE-IMAGE-ALPINE324-2750`; release: question 10;
  no migration; note "image change, lock rule and runner smoke script on the branch; amd64 image built and smoke-tested on the
  runner 19.12 and 21.12 (PASS); whole suite on 3.14, aarch64 and the lab NOT_RUN".
- test_catalog.json:
  - `BASE-IMAGE-2750-LOCK` - `test_python_constraints_2407.py`, `lock_python.py --check --verify-wheels`: workstation (section 6).
  - `BASE-IMAGE-2750-RELEASE-RULE` - `test_supervisor_build_check.py`, `test_release_check.py`, `release_check.py`: workstation (section 6).
  - `BASE-IMAGE-2750-MEDIA` - `test_base_image_media_2750.py` and the 10 other media / PDF files: workstation (section 6.1); in the
    image PASS (334 passed, 1 skipped, section 6.2).
  - `BASE-IMAGE-2750-SMOKE-AMD64` - `scripts/addon_image/base_image_smoke.sh` on the runner: PASS 19.12 (section 6.2) and 21.12 (section 6.3).
  - `BASE-IMAGE-2750-SUITE-314` - the whole backend suite on CPython 3.14: NOT_RUN.
  - `BASE-IMAGE-2750-AARCH64` - arm64 build: NOT_RUN (question 4 = c for now: wheels only; emulation is the owner's install).
  - `BASE-IMAGE-2750-LAB` - the lab test add-on: NOT_RUN (owner approval).
