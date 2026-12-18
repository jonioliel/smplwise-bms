# BASE-IMAGE-ALPINE324-2750 - add-on base image: CPython 3.14 on Alpine 3.24 (preparation)

Branch `pilot/BASE-IMAGE-ALPINE324-2750`, cut from `v2.71.0` (57d805184). Target release 2.75. No database migration.
Scope of this row: research, risk list, the draft change and the runner test plan. **No image was built** (by instruction: the build
runs on the runner when no full gate is running).

## State and next step

State (18.12.2026): the draft is on the branch - the base image tag in `smplwise_vms/Dockerfile` and `smplwise_vms/build.yaml`, the
Python lock tooling retargeted to CPython 3.14 / Alpine 3.24, the notices. The offline and PyPI checks pass on the workstation; of the
row's test files 97 pass, 3 fail only on Windows (`os.killpg` in the gate script, not this row), 9 are Linux-only (section 6). Every image build and every test inside the new image is NOT_RUN.
Next: the runner steps of section 4 (A, B, C, then D) when the lead says the runner is free; then the owner's answers (section 7);
then the 2.75 train. If step A finds a different 3.14 resolution, `lock_python.py --write --exclude-newer 2026-11-08` regenerates
`constraints.txt` (and replaces the hand-edited header note) before step B.

## 1. Research (18.12.2026)

Sources: the README, release notes, workflow and Dockerfiles of `home-assistant/docker-base` (tag 2026.11.1 and `master`); the
registry `ghcr.io/home-assistant` (tag lists and manifests, read only, no layer pulled); the app developer docs
(contributors.home-assistant.io: `apps/reference/configuration`, `apps/guides/dockerfile`); the Supervisor source on `main`
(`supervisor/apps/build.py`, `supervisor/apps/app.py`); alpinelinux.org/releases; pkgs.alpinelinux.org (x86_64 package pages);
the FFmpeg 8.1 `Changelog` and the poppler `NEWS`.

### 1.1 Which HA base images are supported today

| Image | Supported tags | Latest | Notes |
|---|---|---|---|
| `ghcr.io/home-assistant/base` (Alpine) | `3.22`, `3.23`, `3.24` | `3.24` | "We support versions that are not EOL" |
| `ghcr.io/home-assistant/base-python` | `3.13`, `3.14`, `3.15` x `alpine3.22`, `alpine3.23`, `alpine3.24` | `3.14-alpine3.24` | "the latest 3 releases with the latest 3 Alpine versions" |
| `base-debian` / `base-ubuntu` | `bookworm`, `trixie` / `22.04`, `24.04`, `26.04` | `trixie` / `26.04` | glibc; not relevant here |

- Every tag is also published with the release appended (`3.14-alpine3.24-2026.11.1`), an immutable-by-convention name.
- Since docker-base 2026.03.1 the images are multi-arch (linux/amd64 + linux/arm64). The per-arch names (`amd64-base-python`,
  `aarch64-base-python`) are "still available": for `3.14-alpine3.24` they resolve to the same image digests as the multi-arch
  name (checked in the registry).
- Latest docker-base release: **2026.11.1** (25.11.2026); the `3.14-alpine3.24` image was built 2026-11-25. On `master`, not yet
  released: Python 3.15.3 / 3.14.11 (#424, 09.12) and pip 26.3.1.
- **Python 3.12 was dropped in 2026.11.0** (06.11). Our tag `3.12-alpine3.22` still downloads, but its last build is
  `3.12-alpine3.22-2026.10.3` (27.10, Python 3.12.16) and it will not be rebuilt.
- **Alpine 3.25 was released on 03.12.2026.** HA has no 3.25 image yet and no open pull request for one (checked 18.12).
- The HA docs use `FROM ghcr.io/home-assistant/base-python:3.14-alpine3.24` as the Python example and ask for a pinned version,
  not `latest`. Supported `arch` values are `amd64` and `aarch64` only (`armhf`, `armv7`, `i386` are accepted with a warning).
- **`build.yaml` is deprecated, but still read.** The docs say so; the Supervisor source confirms it: while `build.yaml` exists, every
  current Supervisor logs a deprecation warning and passes `BUILD_FROM` = the image of its arch from `build.yaml`
  (`supervisor/apps/build.py`); only without the file does it build FROM the Dockerfile default ("BUILD_FROM is not passed by default
  since Supervisor 2026.04.0" refers to that case). Our old comments said the opposite (that 2026.04+ Supervisors read the
  Dockerfile default); they are corrected in this change. Both paths stay on one tag (release_check.py), and the gate's
  `addon_build` stage builds both, so nothing was untested.
- **Rollback aid in the Supervisor:** a backup of an app that is built locally (no `image:` key, our case) stores the built image
  (`image.tar`), and a restore imports it (`supervisor/apps/app.py`, `backup()` / `restore()`).

### 1.2 What each candidate contains

Python from the docker-base Dockerfiles at tag 2026.11.1 (3.12 from #410). Alpine package versions from pkgs.alpinelinux.org on
18.12.2026 - this is what an image built **today** gets, because our Dockerfile runs `apk upgrade` and `apk add` against the live
index (the base image's own build date does not decide them). The versions inside a really built image are NOT_RUN (no build).

| | **today: `3.12-alpine3.22`** | `3.13-alpine3.23` | **proposed: `3.14-alpine3.24`** | `3.13-alpine3.24` / `3.15-alpine3.24` | Alpine 3.25 (no HA image yet) |
|---|---|---|---|---|---|
| CPython | 3.12.16 (final build) | 3.13.18 | **3.14.10** | 3.13.18 / 3.15.2 | - |
| Alpine `main` supported until | 2027-05-01 | 2027-11-01 | **2028-06-01** | 2028-06-01 | 2028-11-01 |
| Alpine `community` (ffmpeg) | no longer updated | no longer updated | last routine update 02.12 (3.25 is out) | same | supported |
| ffmpeg (`community`) | **6.1.2-r2** (built 2025-04-11) | 8.0.1-r1 | **8.1.4-r0** (built 2026-12-02) | 8.1.4-r0 | 9.1-r0 |
| poppler-utils (`main`) | 25.04.0 | 25.12.0 | **25.12.0-r1** | 25.12.0-r1 | 25.12.0-r1 |
| openssl / libssl3 (`main`) | 3.5.10 (via `apk upgrade`) | 3.5.10 | **3.5.10** | 3.5.10 | 3.5.10 |
| sqlite-libs (Python's `sqlite3`) | 3.49.2 | 3.54.1 | **3.54.1** | 3.54.1 | 3.54.1 |
| musl | 1.2.5 | 1.2.5 | **1.2.6** | 1.2.6 | 1.2.6 |
| pango / harfbuzz / freetype / fontconfig | 1.56.3 / 11.2.1 / 2.13.3 / 2.15.0 | 1.56.4 / - / - / - | **1.57.1 / 13.2.1 / 2.14.3 / 2.17.1** | same | 1.58.2 / - / - / - |
| apk-tools | 2.14.14 | - | **3.0.12** | 3.0.12 | - |
| base image, compressed (amd64 / arm64) | 36.1 / 36.0 MB | - | **42.6 / 42.7 MB** | 41.9 / 42.0 MB (3.13) | - |

("-" = not looked up.)

### 1.3 What the move changes against today's image

- **Python 3.12.16 -> 3.14.10** - two minor versions (section 2.2). The 3.12 base no longer gets base-image fixes.
- **ffmpeg 6.1.2 -> 8.1.4.** Today's image has none of the ffmpeg fixes after April 2025 (the upstream watch of 14.12 names
  CVE-2026-8461 among them). Caveat: Alpine fixes `community` only for the newest release, so 3.24's ffmpeg gets no routine updates
  after 03.12; the step to 3.25 is a follow-up once HA publishes it (question 2).
- **poppler 25.04 -> 25.12**: crash fixes for malformed documents (users upload PDFs); the upstream watch lists CVE-2025-52885 /
  CVE-2025-52886.
- **openssl: no change.** Both get 3.5.10 from `main`, thanks to HARDEN-2660's `apk upgrade`.
- SQLite 3.49.2 -> 3.54.1 under Python's `sqlite3`; musl 1.2.6; apk-tools 3; newer text stack under WeasyPrint.
- The first build after the update downloads a new base (about 43 MB compressed) and every package again: no layer is shared with
  the old image.

## 2. Risk list

### 2.1 Python packages (`requirements.txt` / `constraints.txt`, 49 pins)

- `scripts/lock_python.py --verify-wheels` (retargeted, run 18.12): **every pin has an installable wheel for CPython 3.14 musllinux
  on amd64 and aarch64**; no sdist-only pin, so the image build compiles nothing. 16 install a binary wheel per arch.
- **websockets 15.0.1 has no cp314 binary wheel**: pip installs its pure-Python wheel (same version, same API, without the C
  speed-up for frame masking). Effect expected small - the server sends unmasked frames and receives small client frames; the
  relay's large video frames arrive unmasked - but it is a measurable change (question 5). websockets 16.1 and later have cp314
  wheels; moving it is a separate change.
- 3.13 would keep all 17 binary wheels; **3.15 is not possible**: httptools 0.8.0, pydantic-core 2.46.5, pyyaml 6.0.3 and
  uvloop 0.22.1 have no cp315 wheel (a source build fails without a compiler in the image).
- The pins stay as they are, so the gate's test venv stays valid. **Coverage gap:** the gate runs the backend suite on the runner's
  CPython 3.12 (Ubuntu 24.04); after the move the product runs on 3.14 and only the `addon_build` smoke steps exercise 3.14 (import,
  `create_app`, `/healthz`). Runner step C3 closes this for the release; question 6 is about keeping it closed.

### 2.2 Python 3.13 / 3.14 changes - static scan of `smplwise_vms/backend/smplwise` (1,370 files)

| Change | Finding |
|---|---|
| PEP 594 modules removed in 3.13 (`cgi`, `crypt`, `imghdr`, `telnetlib`, `uu`, ...), `Logger.warn` removed | none used |
| `asyncio.get_event_loop()` raises without a running loop (3.14) | 10 calls (`ha_sync`, `ha_client`, `routers/events`, `automation_ext`), all inside coroutines: unaffected |
| asyncio policy API deprecated (3.14) | not used |
| `sqlite3`: named placeholders with a sequence of parameters is an error (3.14) | AST scan of 6,204 `execute()` calls with literal SQL: none. Dynamic SQL is not covered by the scan (step C3 is) |
| `sqlite3.version` removed (3.14) | `crashguard` reads `sqlite3.sqlite_version` (kept) |
| `return` / `break` / `continue` leaving `finally` (SyntaxWarning, 3.14) | none |
| `multiprocessing` default start method `forkserver` (3.14) | not used |
| `tarfile` default extraction filter `data` (3.14) | `legacy_source.py` reads tar streams without `extract` / `extractall`: unaffected |
| `ssl.create_default_context()` sets `VERIFY_X509_STRICT` and `VERIFY_X509_PARTIAL_CHAIN` (3.13) | contexts with `CERT_NONE` or the pin (`trust` / `pin` modes, HA, WisKey sockets, Frigate) are unaffected. Verifying connections - `connection_probe` in `verify` mode, e-mail, notice sources, the tickets address probe, httpx defaults - could reject a certificate that chains to a trusted CA but breaks RFC 5280. Low |
| deferred annotations (PEP 649, 3.14) | no direct `__annotations__` reads; pydantic 2.13 and FastAPI 0.141 support 3.14 |
| incremental garbage collector (3.14) | memory profile may change: watch it in the soak (step E) |
| `pyproject.toml` (`requires-python >= 3.12`, ruff `py312`) | unchanged: the workstation and the runner still run 3.12 |

The pyproject's `filterwarnings = ignore::DeprecationWarning` hides 3.12 deprecation warnings in every test run, so a removal could
pass the 3.12 gate silently. Step C3 runs the suite on 3.14 itself.

### 2.3 ffmpeg 6.1.2 -> 8.1.4

What the add-on runs itself (go2rtc's ffmpeg is a different binary and not affected):

| Where | Command (options) | What the code reads |
|---|---|---|
| `services/thumbnails.py` `_grab` | `-rtsp_transport tcp -i <rtsp> -frames:v 1 -vf scale=480:-2 -q:v 5 -f image2 <file>` | return code and the file; stderr tail only as error text |
| `services/recorders/provision_playback.py` `to_jpeg` | `-f h264|hevc -i pipe:0 -frames:v 1 -vf scale -q:v 5 -f image2 -c:v mjpeg pipe:1` | return code and the JPEG start bytes |
| `provision_playback.py` `rtsp_download` | `-rtsp_transport tcp -timeout 15000000 -protocol_whitelist rtsp,rtp,tcp,udp -i <rtsp> -map 0 -c copy -f mpegts` | return code and file size; 160 characters of stderr as error text |
| `services/exports.py` | `-f mpegts|mpeg -i <src> -map 0:v:0 -map 0:a:0? -c:v copy [-bsf:v <colour chain>] -c:a aac -ar 8000 -b:a 32k -movflags +faststart`; `-f concat -safe 0 ... -c copy`; `-ss/-to ... -c copy` | return code; stderr tail in the exception |
| `services/wiskey_runtime_preflight.py` | `ffmpeg -version` | the first line, stored as text |

- **No code parses ffmpeg's output for values**, so a changed log or banner format breaks nothing; only options could.
- FFmpeg 7.0-8.1 removed or deprecated: `-psnr`, `-map_channel`, the old HLS protocol handler, OpenMAX encoders, `vf_scale2ref` -
  none used. 7.0 made the CLI multi-threaded (order of log lines; not read). 8.1.x hardened RTSP (CR/LF in request URLs rejected,
  redirect limit, credentials dropped on a cross-origin redirect): our URLs are built by code; a recorder that redirects RTSP to
  another origin would now fail - not seen.
- The colour-fix bitstream chain used by the export remux (`filter_units`, `h264_metadata`, `hevc_metadata`) was already verified
  on ffmpeg 8.1.3 from Alpine 3.24.4 (go2rtc 1.10.0 image, runner, 13.12, private evidence).
- Behaviour risks: decoder changes on Hikvision / Provision H.264 / H.265 streams over two major versions; AAC at 8 kHz; the
  mpegts muxer. The real-ffmpeg tests (step C1) cover the pipelines; the lab covers real streams (step E).
- ffmpeg 8 on Alpine 3.24 links more libraries: expect the image to grow (measured in step B).

### 2.4 poppler 25.04 -> 25.12

- Uses: `pdfinfo` (`Pages:` line, `services/plan_render.py`), `pdftoppm -f -l -png -scale-to -singlefile` (plan pages),
  `pdftotext -layout -enc UTF-8 -q -f 1 -l N -- <file> -` (`services/docread/pdftext.py`: pages counted by form feeds, exit codes 1
  and 3 mapped); the bill PDF tests also use `pdffonts`.
- poppler NEWS 25.05-25.12: no option change in `pdftotext`, `pdftoppm` or `pdfinfo`. 25.12 makes `\n` the default line ending of
  the text output (already `\n` on Linux); 25.07 renders malformed documents the way Adobe Reader does (an uploaded plan may
  rasterize differently); crash fixes.
- Risk: `-layout` spacing could move the text the docread rules match (`docread/certificate_rules.py`). Covered by the docread tests
  with the real `pdftotext` in step C1.

### 2.5 The bill PDF (WeasyPrint)

pango 1.56.3 -> 1.57.1, HarfBuzz 11.2.1 -> 13.2.1, FreeType, fontconfig and cairo move too. Hebrew shaping, bidi and line breaks can
shift; the golden tests of `test_bill_pdf.py` check text order, digits and page counts through `pdftotext`. Fonts are bundled, so
font fallback does not change. Step C2.

### 2.6 Build and tooling

- apk-tools 3 (Alpine 3.24): `apk upgrade --no-cache` and `apk add --no-cache` keep working; the informational `apk info -v` listing
  in `scripts/addon_image/check_bill_pdf.sh` may print a different format.
- The per-arch names in `build.yaml` are kept by HA for compatibility only. If HA stops publishing them, `build.yaml` would point
  to a stale tag while every Supervisor still reads it (question 3).
- `scripts/gate/addon_build_check.sh`: its header still says Supervisors from 2026.04 pass no BUILD_FROM, and its lock steps say
  "CPython 3.12". Comments only - the steps call `lock_python.py`, which now targets 3.14. Not edited here (gate engine file); a
  one-line follow-up for the gate's owner.
- SQLite file compatibility on a rollback: the code is the same, and a file written by SQLite 3.54.1 opens with 3.49.2 (same file
  format).

## 3. The draft change (this branch)

| File | Change |
|---|---|
| `smplwise_vms/Dockerfile` | `ARG BUILD_FROM=ghcr.io/home-assistant/base-python:3.14-alpine3.24`; comments corrected (who reads `build.yaml`; `community` vs `main`; the lock's CPython) |
| `smplwise_vms/build.yaml` | `amd64-base-python:3.14-alpine3.24`, `aarch64-base-python:3.14-alpine3.24`; comment corrected |
| `scripts/lock_python.py` | `PYTHON_VERSION = "3.14"`, new `ALPINE_VERSION = "3.24"`; the wheel tags (`cp314`, abi3 up to 3.14) and pip's `--abi` derive from them; new `--exclude-newer <date>` for `--write` / `--diff` (retarget the Python without moving pins); `--verify-wheels` reports a pure-Python fallback (binary wheels for other CPythons only) instead of counting it as a binary wheel |
| `smplwise_vms/backend/constraints.txt` | pins unchanged; the header names CPython 3.14 / Alpine 3.24 and says by hand that the pins are the 3.12 resolution of 2026-11-07 and the 3.14 re-resolution is NOT_RUN |
| `smplwise_vms/backend/tests/test_supervisor_build_check.py` | the shipped-base constants: 3.14-alpine3.24 (the 2.31.0 fixtures keep 3.12-alpine3.22) |
| `smplwise_vms/backend/tests/test_python_constraints_2407.py` | wheel-tag cases for cp314 (cp312 / cp313 / cp314t / cp315-abi3 / musllinux_1_3 refused); new: the lock targets the Dockerfile's and build.yaml's tag; `--exclude-newer` reaches every uv call; the pure-fallback report |
| `THIRD_PARTY_NOTICES.md`, `smplwise_vms/THIRD_PARTY_NOTICES.md` | the base image name (both copies identical) |

Not changed: `requirements.txt` and every pin, `pyproject.toml`, `config.yaml`, `run.sh`, product code, the gate scripts.
Historical documents that name 3.12-alpine3.22 (release notes, the 2026-11-06 audit, `ELECTRICITY_BILL_PDF.md` evidence) describe
what was verified then and stay as they are.

## 4. Test plan on the runner (all NOT_RUN)

Preconditions: no gate, soak or WisKey run on the runner; at least 25 GB free; own worktree `~/work/BASE-IMAGE-ALPINE324-2750` at
the branch head; every command through `~/work/slotb.sh`; pytest with `-o tmp_path_retention_policy=failed
-o tmp_path_retention_count=1`. Keep the v2.71.0 gate image (`smplwise-gate/amd64-addon-smplwise_vms:gate`, if present) as the
"before" image until 2.75 is accepted.

**A. The lock (no docker, a few minutes)**
1. `python3 scripts/lock_python.py --check` and `--verify-wheels` (expect PASS, `pure-Python instead of a binary: ['websockets']`).
2. `python3 scripts/lock_python.py --pip-resolve --arch amd64` (exact on the runner) and `--pip-resolve --arch aarch64 --force`.
3. If uv is installed: `python3 scripts/lock_python.py --diff --exclude-newer 2026-11-08` - expect "49 pins unchanged". Then
   `--write --exclude-newer 2026-11-08`, which replaces the hand-written header note; commit it.

**B. amd64, built the way the Supervisor builds it (about 10 minutes)**
1. `bash scripts/gate/addon_build_check.sh --root ~/work/BASE-IMAGE-ALPINE324-2750 --json ~/work/out/addon_build_2750.json` -
   expect PASS on `base_platforms`, `build` (Dockerfile default), `import_smplwise`, `import_server`, `server_healthz`,
   `system_tools`, `constraints_match`, `run_sh_in_image`, `run_sh_is_cmd`, `build_yaml_base`, `import_yaml_base`.
2. Record the real versions: `docker run --rm --network none --entrypoint sh <image> -c 'cat /etc/alpine-release; python3 -VV;
   ffmpeg -hide_banner -version | head -1; pdftoppm -v 2>&1 | head -1; apk list -I 2>/dev/null | grep -E
   "^(ffmpeg|poppler-utils|libssl3|sqlite-libs|pango|harfbuzz|musl)-[0-9]"'`.
3. Size: `docker image inspect --format '{{.Size}}'` of the new image and of the v2.71.0 image.

**C. Tests inside the 3.14 image (amd64, `--network none`)**
A throw-away test image `FROM` the step-B image adds pytest (the gate venv's version) and `smplwise_vms/backend/tests` +
`pyproject.toml`; run as the gate does (`-m 'not timing_lane'`).
1. Real ffmpeg / poppler files - none may be SKIPPED for a missing tool: `test_exports.py test_provision_playback.py
   test_provision_p3_wiring.py test_color_followup_2621.py test_colorfix_frame_2633.py test_docread_297.py test_docread_f4_297.py
   test_energy_bill_opening_reading.py`.
2. The bill PDF: `scripts/addon_image/check_bill_pdf.sh` (or `SW_REQUIRE_BILL_PDF=1` on `test_bill_pdf.py
   test_energy_bill_pdf_pipeline.py test_energy_integration.py test_energy_billing_api.py test_energy_billing_engine.py`).
3. The whole backend suite on CPython 3.14, three shards, once more with `-W default::DeprecationWarning` to list the 3.14
   deprecations. Compare with the green v2.71.0 gate (3.12): every new failure is a 3.14 finding for this row.

**D. aarch64**
1. If the runner has arm64 emulation (`ls /proc/sys/fs/binfmt_misc | grep -i aarch64`): `docker buildx build --platform linux/arm64
   --build-arg BUILD_FROM=ghcr.io/home-assistant/aarch64-base-python:3.14-alpine3.24 --load -t smplwise-test/aarch64-addon:2750
   smplwise_vms`, then in it (`--network none`): `import smplwise`, `create_app()`, `ffmpeg -version`, `pdftoppm -v`, and the step-C1
   files. Slow under emulation; run outside the gate window.
2. Without emulation: question 4 (installing it on the runner, or a real aarch64 device).

**E. The lab (owner approval, after A-D)**: the branch build as a test add-on on the lab HA (amd64): thumbnails, an export from each
recorder type, a Provision snapshot, the bill PDF, a plan upload, document reading; memory and CPU watched for 24 hours.

**F. The 2.75 full gate**: its `addon_build` stage builds the new image.

Cleanup after each step: `docker rmi` of the test images (never the gate's tagged cache images), the worktree, the basetemp.

## 5. Rollback

- Before the merge: nothing to do - the change exists only on this branch.
- In the repository: revert this row's commit (Dockerfile, build.yaml, `lock_python.py`, the constraints header, notices, tests)
  and release a patch. The `3.12-alpine3.22` tag still downloads (checked 18.12; last build 2026.10.3), so the Supervisor
  rebuilds the old image on update. The pins did not change, so the lock needs no change back.
- On a site: the add-on backup taken before the update (HA's "back up before updating", or a manual partial backup) holds the
  built image and `/data`; restoring it brings the old image back without a rebuild. Data written after the update is lost.
- Database: no migration in this row; the SQLite file written under 3.54.1 opens under 3.49.2.

## 6. Tests run on the workstation (18.12.2026, Windows, CPython 3.12)

| Check | Result |
|---|---|
| `scripts/lock_python.py --check` | PASS - 49 pins agree with requirements.txt |
| `scripts/lock_python.py --verify-wheels` (PyPI, read only) | PASS - 49 pins, wheels for amd64 and aarch64 (cp314); 16 binary per arch; pure-Python instead of a binary: websockets; sdist-only: none |
| the same wheel check for cp313 / cp315 (a scratch copy of the logic) | 3.13: all 49, 17 binary. 3.15: 4 pins without a wheel (httptools, pydantic-core, pyyaml, uvloop) |
| `release_check.supervisor_build_checks` on the branch | 6 of 6 PASS (tag form, HA python base per arch, Python stages, arch list, Dockerfile syntax, labels) |
| pytest: `test_python_constraints_2407.py test_supervisor_build_check.py test_release_check.py test_gate_addon_build.py test_third_party_notices.py test_version.py test_gate_trust_2570.py` | see below |
| static scans (sqlite named parameters, `finally`, removed APIs) | section 2.2 |

pytest, through `run_heavy.sh`, the seven files above: **96 passed, 4 failed, 9 skipped** (260 s).
- `test_supervisor_build_check.py::test_the_shipped_dockerfile_default_is_the_multi_arch_base` - its base-name constants still named
  3.12-alpine3.22. Fixed (constants moved to 3.14-alpine3.24; the 2.31.0 fixtures keep their historical tag); the file alone
  afterwards: **20 passed**.
- `test_gate_trust_2570.py` (3 tests: missing requirement, skipped requirement, version other than the pin) - `AttributeError:
  module 'os' has no attribute 'killpg'` in `scripts/gate/release_gate.py` `reap()`: Windows-only (the gate runs on the Linux
  runner); that file is not changed by this row, so these fail the same way without it. Not a finding of this row.
- 9 skipped: Linux / bash-only tests (fake docker, the nightly arm64 check).
- `test_python_constraints_2407.py` alone, after the last edit: **42 passed**.
So on the branch head: 97 passed, 3 failed (Windows-only, above), 9 skipped.

NOT_RUN: every step of section 4 - the lock re-resolution for 3.14 (no uv on the workstation), pip's own 3.14 resolution, both
image builds, the tests inside the image, aarch64, the lab, the gate.

## 7. Questions for the owner (recommendation first)

1. Python version: **a. 3.14** (HA's own recommendation and "latest"; supported by HA's images until about 2028) - b. 3.13 (every
   binary wheel, including websockets; dropped by HA images about a year earlier).
2. Alpine 3.25: **a. move to 3.24 now and to 3.25 in a follow-up row once HA publishes it** (only the newest Alpine keeps getting
   ffmpeg fixes) - b. wait for 3.25 and skip 3.24.
3. `build.yaml` (deprecated, still read by every Supervisor): **a. keep it in this row, on the same tag; remove it in its own row
   after checking the oldest Supervisor in the field** - b. remove it now (every Supervisor then builds from the Dockerfile default).
4. The aarch64 check: **a. arm64 emulation on the runner** (needs a one-time install by the owner) - b. a real aarch64 HA device -
   c. wheels only, as today.
5. websockets on 3.14 (pure-Python wheel): **a. keep 15.0.1 and measure in the soak** - b. move to 17.x in this row.
6. Tests on 3.14: **a. for 2.75, the in-image suite run of step C3; then a 3.14 lane in the gate** - b. move the runner's gate venv to
   3.14 now (needs a Python install on the runner) - c. keep testing 3.12 only.
7. Pin the dated tag (`3.14-alpine3.24-2026.11.1`)? **a. no - keep the moving tag** (matches the HA docs, picks up base fixes;
   `release_check.py` would need a change for the dated form) - b. yes, for reproducible builds.

## Registry lines (for the lead; management/*.json not edited)

- tasks.json: `BASE-IMAGE-ALPINE324-2750` - "Add-on base image: CPython 3.14 on Alpine 3.24 (preparation)"; state IN_PROGRESS
  (draft on the branch, image build and in-image tests NOT_RUN); branch `pilot/BASE-IMAGE-ALPINE324-2750`; release 2.75; no migration.
- test_catalog.json: `BASE-IMAGE-2750-LOCK` (`test_python_constraints_2407.py`, workstation PASS); `BASE-IMAGE-2750-BUILD-AMD64`
  (step B, NOT_RUN); `BASE-IMAGE-2750-IMAGE-TESTS` (steps C1-C3, NOT_RUN); `BASE-IMAGE-2750-AARCH64` (step D, NOT_RUN);
  `BASE-IMAGE-2750-LAB` (step E, NOT_RUN, needs approval).
