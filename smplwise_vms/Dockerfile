# The default is the MULTI-ARCHITECTURE HA python base (linux/amd64 + linux/arm64, the same per-arch images as build.yaml's
# {arch}-base-python of the same tag), so an aarch64 host never gets an amd64-only image here (review CD2-08). A Supervisor passes
# BUILD_FROM only while build.yaml exists (every Supervisor still reads it, from 2026.04 with a deprecation warning); without
# build.yaml it builds FROM this default. release_check.py holds the two in step (same tag).
# BASE-IMAGE-ALPINE324-2750: CPython 3.14 on Alpine 3.24 (was 3.12 on Alpine 3.22: HA stopped building 3.12 images in 2026.11 and
# Alpine 3.22 ships ffmpeg 6.1.2 without the later fixes). scripts/lock_python.py targets the same pair (a test checks it).
ARG BUILD_FROM=ghcr.io/home-assistant/base-python:3.14-alpine3.24
FROM ${BUILD_FROM}

# poppler-utils provides pdftoppm/pdfinfo: PDF pages are rasterized in a separate, time-bounded process.
# pango: text shaping (HarfBuzz) and bidi (FriBidi) for the electricity bill PDF (WeasyPrint); with poppler-utils already
# present it adds only pango + libxft (~1 MB). Fonts are bundled in the package (assets/bill/fonts), none are installed.
# Verified on the 3.12-alpine3.22 image for amd64 (EL8: scripts/addon_image/check_bill_pdf.sh, docs/architecture/ELECTRICITY_BILL_PDF.md
# section 8.0); aarch64 checked for wheels only. On 3.14-alpine3.24: scripts/addon_image/base_image_smoke.sh (BASE-IMAGE-ALPINE324-2750). The add-on logs the active PDF engine at start-up ("bill pdf engine: ...") and
# shows it in the billing settings. The image has no system fonts on purpose: every bill font is bundled.
# HARDEN-2660: `apk upgrade` first brings the base image's own packages up to the current fixes in the supported Alpine
# repository (`main` is maintained for this release) before our own packages are added and resolved against the same index.
# ffmpeg (and x264-libs under it) come from Alpine's `community` repository, which gets fixes only until the next Alpine
# release; poppler-utils, pango and openssl come from `main`.
RUN apk upgrade --no-cache && apk add --no-cache poppler-utils jpeg zlib libpng ffmpeg pango

WORKDIR /app
COPY backend/requirements.txt /app/requirements.txt
# PY-CONSTRAINTS-LOCK-2407: constraints.txt pins every package of the resolved set (direct and transitive) for the base image's
# CPython (3.14) on musl, amd64 and aarch64 alike, so the Supervisor's install-time resolution installs exactly the locked versions.
# Regenerate with scripts/lock_python.py; scripts/gate/addon_build_check.sh compares the installed set with it.
COPY backend/constraints.txt /app/constraints.txt
RUN pip install --no-cache-dir -r /app/requirements.txt -c /app/constraints.txt

COPY backend/smplwise /app/smplwise
COPY www /app/www
# CR-038 S4: the handler page's own small bundle, served ONLY by the public listener (never inside www/, never by the main app).
COPY www-public /app/www-public
# TENANTS-PAGE-2690: the residents' page, its own bundle, served ONLY by the residents' gate on the public listener (sibling of www-public).
COPY www-resident /app/www-resident
# CR-021 S4: the running version's `[platform-restart]` marker is read from the add-on's own notes (services/release_notes.py).
COPY CHANGELOG.md /app/CHANGELOG.md
# LICENSE-2310 (2.40.6): the third-party notices (WisKey MIT among them) ship with the add-on, a copy of the repository root file.
COPY THIRD_PARTY_NOTICES.md /app/THIRD_PARTY_NOTICES.md
# The bridge integration ships in the image and is copied into Home Assistant's custom_components at start-up.
# WISKEY-ADOPT-2272: the same folder carries the source-pinned WisKey native integration (integration/hikvision_intercom, pin
# file integration/hikvision_intercom.pin.json); services/wiskey_auto_install.py stages it next to the bridge.
COPY integration /app/integration
# The signed release APK (owner decision 2026-10-06) ships inside the image: scripts/stage_apk.py places SmplWiseArx.apk and
# SmplWiseArx.apk.json in downloads/ of the build context before a release. downloads/ always exists (a tracked README), so
# this COPY works with or without an APK - when none was staged the add-on offers nothing at the login screen.
COPY downloads/ /app/downloads/
# WISKEY-BUNDLE-2631 (owner decision 11.12): the WisKey package included in this release - the slot holds its NOTICE.txt and at most one
# signed stable package + its checksum line. Arx verifies it with the same checks and pinned key as an upload before it offers it
# (services/wiskey_package.py); release_check.py refuses an unverifiable slot. The NOTICE.txt is tracked, so the folder exists in every
# checkout, tag and addon-branch refresh and this COPY always finds it (release_check.py: every COPY source must be tracked).
COPY wiskey_bundled/ /app/wiskey_bundled/
RUN chmod -R a-w /app/downloads
COPY run.sh /run.sh
RUN chmod a+x /run.sh

ENV SW_WWW_DIR=/app/www \
    SW_WWW_PUBLIC_DIR=/app/www-public \
    SW_DOWNLOADS_DIR=/app/downloads \
    SW_DATA_DIR=/data \
    SW_HOST=0.0.0.0 \
    SW_PORT=8099 \
    PYTHONUNBUFFERED=1 \
    PYTHONFAULTHANDLER=1

LABEL io.hass.version="2.73.0" io.hass.type="addon" io.hass.arch="amd64|aarch64"

CMD [ "/run.sh" ]
