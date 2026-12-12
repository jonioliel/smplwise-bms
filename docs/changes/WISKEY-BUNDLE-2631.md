# WISKEY-BUNDLE-2631 - WisKey's signed package ships inside the Arx add-on

Branch `pilot/WISKEY-BUNDLE-2631`, from `origin/release/2630-all` at `4f964ee0a`. Not merged, no tag. PC only (the runner was busy
and was not used; no device, cloud or external service was touched).

## 1. Decision

Owner decision, 11.12: the owner of Arx also owns WisKey. He approves shipping WisKey's SIGNED package inside the public add-on, so
installing WisKey becomes part of installing Arx, as simple as possible. This replaces the earlier stance (WISKEY-ONECLICK-2630
section 0, WISKEY-PKG-2590 "bundled = git-ignored vendor folder") that WisKey's code may not be in the public repository.

What stays as it was:
- the manual signed upload (2.59) - unchanged;
- the one-click download route (2.63, WISKEY-ONECLICK-2630) - unchanged, now an alternative path; the separate download service is no
  longer required;
- the pinned publisher key, the verifier, the store, the install (staging, backup, atomic swap), the restart notice, the rollback.

## 2. Design

### 2.1 The bundle slot

`smplwise_vms/wiskey_bundled/` is a TRACKED folder of the add-on tree (it replaces the git-ignored `smplwise_vms/vendor/wiskey/`, which
is retired; `smplwise_vms/vendor/` stays ignored). The Dockerfile copies it to `/app/wiskey_bundled/`. It may hold exactly:

| file | what |
|---|---|
| `NOTICE.txt` | always. The WisKey package is proprietary to its owner, distributed in this add-on by the owner's permission (11.12.2026), and NOT covered by the repository LICENSE. |
| `wiskey-ha-<version>.zip` | at most one: the signed stable package, byte-exact as WisKey delivered it. Its signed manifest is the package's own `wiskey-package.json` + `wiskey-package.sig` inside the zip. |
| `CHECKSUMS.sha256` | with the zip only: one line `<sha256>  wiskey-ha-<version>.zip`, written by the lead's tool. |

Anything else (a second zip, a stray file, a folder, a link, a checksum file without a package, a missing or wrong checksum line, a lab
build) makes the WHOLE slot invalid. A feed index envelope is deliberately not included: it expires in 14 days and the add-on would ship
an expired one.

`.gitattributes`: `smplwise_vms/wiskey_bundled/*.zip binary` and `CHECKSUMS.sha256 -text` (no line-ending change can touch them).

Today the slot holds `NOTICE.txt` only: no signed stable WisKey package has been delivered yet (`C:\cloude\wiskey-releases` has no
`wiskey-ha-*.zip`). Everything works with the slot empty and the card shows nothing about it.

### 2.2 One verifier

`services/wiskey_package_verify.py` (the standalone core used by the add-on, `scripts/wiskey_pkg_verify.py` and the release check) gains
`scan_bundle_slot(slot, verify_package=...)` and `parse_checksums()`. The slot rules are checked there; the package itself is verified
by the caller's `verify_package`, which is ALWAYS the existing `verify()` with the keys pinned in `wiskey_package_keys.json` and their
version floors - the same call as a manual upload. Finding codes: `bundle_unreadable`, `bundle_unexpected_entry`,
`bundle_multiple_packages`, `bundle_checksums_without_package`, `bundle_checksums_missing`, `bundle_checksums_invalid`,
`bundle_checksum_mismatch`, `bundle_not_stable`, plus every finding of `verify()` (`signature_bad`, `unknown_key_id`, `hash_mismatch`,
`lab_package_at_customer_site`, `arx_too_old`, ...).

### 2.3 Backend

- `wiskey_package.bundle_dir()`: `SW_WISKEY_BUNDLE_DIR` (or the legacy `SW_WISKEY_VENDOR_DIR`, kept for the 2.60 / 2.63 tests and the
  fake download service), else `/app/wiskey_bundled`, else the checkout's `smplwise_vms/wiskey_bundled`.
- `bundle_scan()`: the verdict, cached on the slot's (name, type, size, mtime) - the package is verified once, not on every view.
- `GET /api/v1/wiskey/package` (and every answer of the card's routes) carries `bundle`:
  `{state, file, version, channel, installed_version, codes, blocked, auto_install}`. States:
  - `none` - the slot holds nothing (or there is no slot);
  - `included_newer` - a valid package, newer than the installed WisKey, or WisKey is not installed;
  - `included_same`, `included_older` - a valid package, the same / an older version than the installed one;
  - `included_blocked` - a valid package, but this site cannot compare or install it (`blocked`: `ha_config_not_mapped`,
    `installed_not_a_folder`, `installed_version_unknown`). ADDED to the lead's five states, so a site whose config folder is not
    mapped never shows an install button that can only fail;
  - `invalid` - the slot was refused; `codes` lists why.
- Install: the existing `POST /api/v1/wiskey/package/install {version}` - the same system-administrator check, the same step-up rule,
  the same audit (`wiskey.package.installed`, now with `source: bundled|upload|feed`), the same staging / backup / swap, the same
  `restart_needed` notice (Arx never restarts the platform). Installing stores the package like any other.
- A refused slot is never installed: the install of its version answers 422 `bundle_invalid` with the findings, audited as denied.
- Downgrade is never automatic. The generic package list still shows an older included version behind the existing explicit
  "install an older version" approval, as for any package.
- Setting `wiskey.package.bundle.auto_install` ("install the included WisKey automatically on first setup / when newer"), default OFF,
  `PUT /api/v1/wiskey/package/bundle {auto_install}` (system administrator, step-up as any settings change, audited `settings.changed`
  with before / after). The settings backup never exports or restores it (the `wiskey.package.` prefix is kept per box).
- Start-up (`main.py`, a daemon thread, `SW_WISKEY_BUNDLE_STARTUP=0` turns it off; the tests do): `bundle_startup()` scans the slot,
  logs a refused slot, and - only when the switch is ON and the state is `included_newer` - installs through the same `install()`.
  Audited as `wiskey.package.auto_installed` (allowed / denied, with `trigger: bundle_startup`, `source: bundled`, the result). The
  same, older, blocked or invalid states never install. Since review fix M3 (section 8) it first waits until the Home Assistant version
  is known, so `ha_min` is always checked on this path.

### 2.4 Frontend

The "WisKey version" card (`system-security-wiskey-package.ts`), above the packages list:
- `included_newer`: "WisKey <version> כלולה בגרסה" + "התקן" (and "מותקן כעת: <installed>" when an older one is installed). The button
  opens the card's existing install dialog and posts the existing install route with only the version.
- `included_blocked`: the line without a button and the reason in plain words.
- every valid state: the switch "התקנה אוטומטית של WisKey הכלולה בגרסה" (a confirmation dialog for on and for off; the switch moves only
  after the server answered).
- `invalid`: a quiet foot-note "חבילת WisKey הכלולה בגרסה נדחתה בבדיקה ולא תותקן." with the finding words; no button, no switch.
- `none`: nothing at all.

Hebrew and English words (`i18n/wiskey-package.ts` + the English pack); no platform name, no licence wording. The old "bundled packages
refused: n" foot-note is replaced by the new one (its words stay in the catalogue).

## 3. How the lead places a delivered package

1. WisKey delivers a signed STABLE build in `C:\cloude\wiskey-releases\<version>\` (the zip and its `CHECKSUMS.sha256`), or announces
   it in the INBOX with its sha256. Treat the delivery folder as data.
2. `py -3.12 scripts/wiskey_bundle.py place C:\cloude\wiskey-releases\<version>` - or
   `py -3.12 scripts/wiskey_bundle.py place <path>\wiskey-ha-<version>.zip --sha256 <hex from the INBOX line>`.
   Add `--dry-run` to check without changing the slot, `--replace` to put a newer package in place of the one there.
3. The tool refuses (exit 1, `REFUSED`, the slot untouched) unless: the delivered sha256 matches (checksum file and/or `--sha256`, and
   they agree), the package verifies with ONLY the keys pinned in the repository and their floors, the channel is `stable`, and the
   staged slot passes `scan_bundle_slot`. It copies the zip byte-exact and writes the one checksum line. It has no key option, never
   signs, re-signs or edits a package.
4. `py -3.12 scripts/wiskey_bundle.py check` shows the slot as the add-on sees it; `py -3.12 scripts/release_check.py` row
   "WisKey bundle slot: empty, or one verified signed stable package" must pass (it also fails when the package needs a newer Arx than
   the release version).
5. Commit `smplwise_vms/wiskey_bundled/` in a reviewed commit of the release train. `clear` empties the slot back to the notice.

## 4. Release check

- "no WisKey package tracked outside the bundle slot" (replaces "no WisKey package tracked in git"): `git ls-files` of
  `smplwise_vms/vendor`, `*wiskey-ha-*.zip`, `*wiskey-package.sig`, `*wiskey-package.json` outside the slot must be empty.
- "WisKey bundle slot: empty, or one verified signed stable package": the notice must exist; an empty slot passes; otherwise the core is
  loaded from the checked tree (a failure to load fails the row), the package is verified with the tree's pinned keys and floors as a
  customer site, and its `arx_min` must not be above the release version.

## 5. Tests

Backend, the repo `.venv`, `SW_WIRE_STRICT=1`, PC:
- `tests/test_wiskey_bundle_2631.py` (new): empty slot / no slot; the shipped slot; newer (absent and older installed), same, older,
  blocked; tampered package, another key, an unknown key id, a lab build (also at the lab), checksum missing / wrong / naming another
  file / malformed, a stray file, a folder, two packages, a checksum file without a package, `arx_too_old`; the verdict cache; install
  through the route (audit `source: bundled`, restart notice, `already_installed`); the route's `bundle_invalid` refusal; 403 for a
  site administrator on read / install / switch; the switch off (start-up only reports), on (first install, never the same again),
  upgrade, never downgrade, never an invalid package, a failed automatic install audited; the backup prefix; the start-up thread off in
  tests and safe; the tool (`place` / `--dry-run` / `check` / `--replace` / `clear`, refusals: lab, another key, wrong checksum, no
  checksum, disagreeing sha256; the INBOX sha256 path; no key option); the release check row on a fake tree and on the repository; the
  Dockerfile and `.gitattributes`; the Hebrew / English words. Synthetic package and a key made at test time (the 2.59 approach).
- `tests/test_wiskey_pkg_2590.py`: two tests updated for the slot semantics (one package + its checksum line; the vendor folder is
  retired and ignored, the slot is tracked).

Frontend: `tests/unit-wiskey-bundle-2631.spec.ts` (the state rule and the words), `tests/evidence-wiskey-bundle-2631.spec.ts` (the card
states against a mocked backend), `tests/evidence-wiskey-package-2590.spec.ts` (its mock gains an empty `bundle`; nothing shows).

The counts and what was NOT_RUN are in section 7.

## 6. Owner decisions / notes

1. The automatic switch is OFF by default, so "first setup" installs by itself only if someone turned the switch on before; with the
   default the installer presses "התקן" once. ANSWERED by the owner (11.12): installing the included WisKey is ONE CLICK and
   `wiskey.package.bundle.auto_install` stays default OFF - no change to the default.
2. Each bundled WisKey version adds its zip (about 4-5 MB) to the public repository's history for good. A release that replaces it
   adds another.
3. `THIRD_PARTY_NOTICES` is not changed: the slot carries its own NOTICE. If the owner wants the repository-level notice to name it too,
   that is one paragraph.
4. `included_blocked` is a sixth state beyond the five asked for (section 2.3).

## 7. Results (PC, 2026-12-11; commits b63c7bf7e backend, 87592f466 UI)

Backend (repo `.venv`, `SW_WIRE_STRICT=1`), one run of 22 files, 1535 tests: **1534 passed, 1 failed**.
- `test_wiskey_bundle_2631.py` 37 passed; `test_wiskey_pkg_2590.py` 83 passed; `test_wiskey_feed_2600.py` 45, `test_wiskey_feed_ssrf_2600.py`
  50, `test_wiskey_oneclick_2630.py` 28 passed.
- Ratchets passed: wire (ratchet, consumption, routers b / c / d / e, access), request strict, MFA step-up gates, i18n errors (English),
  body limit, GET routes read connection, async routes, local auth inventory, unique plan routes, raw body order.
- `test_release_check.py`: 2 passed, 1 failed - `test_repository_is_release_consistent`, PRE-EXISTING on the base `4f964ee0a`: the
  shipped UI in `smplwise_vms/www` is the 2.62.0 build while `config.yaml` says 2.63.0 (rows "shipped UI bundle built for this version"
  and "... from these sources"), and there is no `v2.63.0` tag yet. Both are the release train's steps; this branch does not touch
  `www/` or the version. The two WisKey rows pass (`scripts/release_check.py`: "no WisKey package tracked outside the bundle slot: none",
  "WisKey bundle slot ...: empty").
- `py -3.12 scripts/wiskey_bundle.py check` on the repository: `slot: none`, `OK`.

Frontend (Node 24): `tsc -p tsconfig.json` 0 errors; `tsc -p tsconfig.tests.json` 0 errors; eslint on the changed sources 0 problems
(the spec files are outside eslint's patterns); unit specs (`playwright.unit.config.ts`): the new `unit-wiskey-bundle-2631`, every
`unit-wiskey-*` spec and the i18n ratchet `unit-i18n-en-ratchet-2490` - **281 passed**. Evidence on a local preview of this worktree
(`vite build`, `SW_BASE_URL=http://127.0.0.1:4197/`, desktop + mobile): `evidence-wiskey-bundle-2631` **12 passed** (after one fix to
the spec: the dialog host has no box, so it asserts on its confirm button), `evidence-wiskey-package-2590` **12 passed, 8 skipped**
(the compare-shot tests without `WP_SHOTS`).

NOT_RUN: the full backend suite and the full frontend gate (the runner was not used); the add-on image build (`docker build`); an
install with a REAL signed WisKey package (none has been delivered - the slot ships empty); `scripts/wiskey_bundle.py place` against a
real delivery folder (only synthetic deliveries in the tests).

## 8. Review fixes (private/review/REVIEW_2630_FABLE_2026-12-11.md: M3, L7, L8) and the owner's one-click decision

Owner decision 11.12: installing the WisKey included in a release is ONE CLICK ("WisKey <version> כלולה בגרסה - התקן" on the WisKey
version card); `wiskey.package.bundle.auto_install` stays default OFF (section 6 note 1). Nothing in this section changes the click.

The branch first merged `origin/fix/2630-onbytes` (the relay stand-ins accept `on_bytes`; the known base failure of
`test_rbac_camera_scope`). Each fix below was written test-first (the new tests failed before the change) and is one commit.

### 8.1 M3 - automatic installs wait for the Home Assistant version

The start-up install (and the updates source's automatic install, whose first check runs 2 minutes after boot) ran before HA sync had
told the Home Assistant version, so `ha_min` was skipped (`_ha_version()` unknown -> rule not checked).

- `wiskey_package.auto_wait_reason()`: `ha_version_unknown` while `ha_sync.STATE.ha_version` is unknown, `bridge_version_unknown` while
  the shipped bridge's version is unknown, else None. On the AUTOMATIC paths that is "not yet": nothing is installed, the package is
  not verified for an install, and no denied audit row is written.
- `bundle_startup()` (its own daemon thread) waits until HA sync has told the version (polls every `VERSION_POLL_S` = 5 s; no time
  limit by default, `wait_s` for tests), then reads the switch, the slot and the installed WisKey AGAIN (the administrator may have
  turned the switch off or clicked install meanwhile) and installs through `install(..., automatic=True)`. An unknown bridge version
  is answered at once (it is the image's own; no wait can change it). `auto_result` carries the wait reason when it gives up.
- `install()` / `check()` / `arx_findings()` take `automatic`: with it an unknown version is a refusal finding (`ha_version_unknown`,
  `bridge_version_unknown`) instead of an unchecked rule - the second line behind the wait.
- Updates source: the scheduler's install of a stored package goes through `_auto_install()`. While a version is unknown the package
  stays downloaded and `feed.json` keeps `auto_wait: {version, reason}`; `tick()` runs ONE check with trigger `versions_known` as soon
  as `auto_wait_reason()` is None (only while automatic installation is on and the schedule is on). Every run rewrites `auto_wait`,
  so a failed retry never turns into a check every minute; the schedule's own retry takes over.
- The administrator's click (the install route, "install the latest") keeps its rules: a version that is not known is not checked.

### 8.2 L7 - a refused automatic install is not retried on every scheduled check

An automatic install of a stored package that is refused is remembered in `feed.json` as `auto_refused`: version, sha256, code, the
error codes, the time, and `context` = what the verdict depended on (`arx` version - its pinned keys and floors come with it -, `ha`,
`bridge`, the `installed` WisKey version, `lab_site`). The next scheduled checks skip that package - no re-verification of the zip, no
new denied row - until the context changes, another package (version / sha256) is the one to install, or a setting of the updates
source changes (`update_settings` forgets it). Not remembered: passing failures (`busy`, `extract_failed`, `swap_failed`,
`store_failed`) - the disk may be fixed. The administrator's click always tries; any successful install forgets it.

### 8.3 L8 - the add-on image build cannot stop at a COPY

- Confirmed: `COPY wiskey_bundled/ /app/wiskey_bundled/` has a source in every build: `smplwise_vms/wiskey_bundled/NOTICE.txt` is
  tracked, so the folder exists in a fresh checkout, at the tag, and in the addon-branch refresh. The refresh (the tag's `smplwise_vms`
  tree minus `*.map`) was simulated with `git archive HEAD smplwise_vms`: it carries `smplwise_vms/wiskey_bundled/NOTICE.txt`, no
  `smplwise_vms/vendor/`, no `.map`. The `addon` branch today (2.62.0, `4af761ead`) still carries `smplwise_vms/vendor/wiskey/README.txt`
  and no `wiskey_bundled/`: the 2.63.0 refresh must REPLACE `smplwise_vms` (remove it, then copy the tag's tree), not copy over it.
- New release-check row "every Dockerfile COPY source is in the add-on tree (tracked, not docker-ignored)"
  (`release_check.dockerfile_copy_sources_check`): every COPY / ADD build-context source (stage copies `--from=` and flags left out,
  the JSON form read) must match a file that is tracked in git (`git ls-files`) and present, after `smplwise_vms/.dockerignore`; an
  empty or untracked folder fails (git would not carry it and the Supervisor build would stop there). Outside a git checkout (a
  test tree) the files on disk count.
- `python scripts/release_check.py --addon-ref origin/addon` runs only that row against a COMMIT's own Dockerfile, `.dockerignore` and
  tree - the check for the addon branch right after its refresh (exit 0 / 1). Today it passes for 2.62.0's addon commit (its
  Dockerfile does not copy `wiskey_bundled/` yet).
- The stale `vendor/wiskey` mention in the Dockerfile comment is gone. Kept on purpose: the `.gitignore` entry for the retired
  `smplwise_vms/vendor/` (it stops an accidental add) and the legacy `SW_WISKEY_VENDOR_DIR` alias of `SW_WISKEY_BUNDLE_DIR` (tests and
  `scripts/wiskey_fake_download_service.py` set it; no image or run script does).
- `docker build`: NOT_RUN - no Docker (nor WSL) on this PC, and the runner was not to be used.

### 8.4 Results

PC, repo `.venv`, `SW_WIRE_STRICT=1`, one run of 32 files at `e5eed17e4`, 1823 tests: **1822 passed, 1 failed** (54 min).
- WisKey: `test_wiskey_bundle_2631.py` 47 (37 + M3 6 + L8 4), `test_wiskey_pkg_2590.py` 83, `test_wiskey_feed_2600.py` 51 (45 + M3 3 +
  L7 3), `test_wiskey_feed_ssrf_2600.py` 50, `test_wiskey_oneclick_2630.py` 28 - all passed.
- `test_release_check_green_2560.py` 14 passed; `test_release_check.py` 2 passed, 1 failed - `test_repository_is_release_consistent`,
  the same PRE-EXISTING failure as in section 7 (the shipped UI is the 2.62.0 build, no `v2.63.0` tag yet). The new COPY row passes on
  the repository (`scripts/release_check.py`: "11 COPY source(s), each tracked in git: ..., wiskey_bundled/, run.sh");
  `--addon-ref origin/addon` and `--addon-ref HEAD` both exit 0.
- Merged `fix/2630-onbytes`: `test_rbac_camera_scope.py` 101, `test_ha_camera_live.py` 86, `test_intercom_media.py` 35 - all passed.
- Ratchets passed: singletons registered 4; wire ratchet 7, consumption 13, routers b 66 / c 58 / d 190 / e 101, access 3, drift 15,
  route coverage 5; request strict 28; MFA step-up gates 21; i18n errors (English) 9; body limit 12; GET routes read connection 757;
  async routes (no write connection 3, no inline db 4); local auth inventory 4; unique plan routes 1; raw body order 16; router SQL 4;
  Akuvox read-only 4.
- Test-first evidence: M3 8 of the 9 new tests failed before the fix (the click-not-held-back test passed before, as it should); L7 2
  of 3 (the transient-failure test passed before, as it should); L8 4 of 4.

NOT_RUN: `docker build` of `smplwise_vms` (no Docker / WSL on this PC; the runner was not used); the full backend suite and the
frontend gate (no frontend change in these fixes); an automatic install against a real Home Assistant start-up and a real signed
WisKey package. Known, not changed: the bundle card's verdict cache is keyed by the slot and the lab mark, not by the Home Assistant
version, so the card can show `included_newer` for a package whose `ha_min` a later Home Assistant check refuses; the install itself
always verifies again (`_install`), so nothing is installed on that stale view.

## 9. Draft CHANGELOG line (2.63.0)

- EN: WisKey can now ship inside Arx: a signed stable WisKey package included in the add-on is verified with the pinned key and offered
  as "WisKey <version> included - Install" in Settings > Security > WisKey (optional automatic install of a newer included version,
  off by default; never a downgrade). The download service and the manual signed upload stay.
- HE: WisKey יכולה להגיע כחלק מ-Arx: חבילת WisKey יציבה וחתומה שכלולה בתוסף נבדקת מול המפתח המוצמד ומוצעת כ"WisKey <גרסה> כלולה בגרסה —
  התקן" בהגדרות > אבטחה > WisKey (התקנה אוטומטית של גרסה כלולה חדשה יותר - אופציונלית, כבויה כברירת מחדל; אף פעם לא לגרסה ישנה).
  שירות ההורדות וההעלאה הידנית של חבילה חתומה נשארים.
