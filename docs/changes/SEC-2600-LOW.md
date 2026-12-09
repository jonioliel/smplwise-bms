# SEC-2600-LOW - three LOW findings of the 2.59 security review

Branch `pilot/SEC-2600-LOW`, base `origin/release/2590-all` (65412ec02). Source: the 2.59 security review (Fable), findings 7, 8
and 9 (all LOW). No other finding is touched. One commit per finding, each with regression tests that were checked to FAIL on the
pre-fix source (the three source files put back to 65412ec02, the new tests run, the source restored). PC only: no runner, no lab,
no device, no Home Assistant.

## Finding 7 - the WisKey folder swap was not crash-safe (commit 508fca315)

The swap is two renames (old folder aside, staged folder in). If the add-on stopped between them, the integration folder was absent
and the old tree sat in `.wiskey-arx-old-*`; the next `GET /wiskey/package` (status) or install swept it away - the only in-place
copy. `_sweep` (services/wiskey_package.py) now:
- target missing and exactly one `.wiskey-arx-old-*` folder: renames it back (logged as a warning; a failed rename keeps it aside);
- target missing and more than one old folder: keeps them all (which one was the integration last is not known; nothing is guessed);
- old folders are deleted only while the integration folder exists; staging folders are removed as before.

The backup under `<data>/wiskey/backups` is unchanged and stays the administrator's rollback.

Tests (`tests/test_wiskey_pkg_2590.py`): a stop simulated between the two renames (a `BaseException` raised on the staged folder's
rename, which nothing in the module catches - like a kill), then a status read: rc.12 is back with integrity `match`, no hidden
folder left, rc.13 then installs; the same crash state found by the next install (the put-back version is what the downgrade rule
compares with); two old folders and no target keep both; an old folder beside a present target is still removed.

## Finding 8 - WisKey packages: version floor and the directory size (commit 3129e28b5)

a. Replay. A pinned-key row in `services/wiskey_package_keys.json` may carry an optional `"min_version": "<semver>"`.
`wiskey_package_verify.load_key_floors()` reads it; `verify(..., min_versions=)` refuses a package signed with that key whose version
is below it with the closed finding `below_min_version` (only for a package whose signature holds). The add-on applies it at upload,
for bundled packages and again at install; the status view marks a stored package below the floor `refused: "below_min_version"`.
The developer tool `scripts/wiskey_pkg_verify.py` applies the same floors with the pinned file.
- Not set (absent or `null`): today's behaviour, no floor. The shipped key `wiskey-2026-12` has no floor (unchanged).
- Set but not a semantic version: the row pins nothing (fail closed, never "no floor").
- Texts: `f_below_min_version` (finding) and `ref_below_min_version` (package row), Hebrew in `frontend/src/i18n/wiskey-package.ts`,
  English in `frontend/src/i18n/lang/en/i18n/wiskey-package.ts`. The refusal's top-level code stays `package_refused` (its Hebrew
  and English texts exist).
- Documented in `docs/wiskey/PACKAGE_CONTRACT_v1.md` section 4 and in the key file's `about`. Setting a floor on the real key is a
  reviewed commit with the owner's approval, like a key change.

b. Cost. `ZipFile()` built one entry per directory record before `MAX_ENTRIES` was checked. `directory_entries(data)` now runs first:
it reads the end-of-central-directory counts (the Zip64 record's when there is one, found the way `zipfile` finds it) and counts
the central-directory signatures inside the region `zipfile` will walk - `zipfile` walks the directory by its byte size, not by
the count, so a small count in front of a huge directory is caught too. Above `MAX_ENTRIES` the package is refused with
`too_many_files` before `ZipFile()` runs. The later `infolist()` check stays.

Measured on this PC (Python 3.12.10), a 35.25 MB file that is only a directory of 750,000 entries: `ZipFile()` alone 12.71 s; the
fixed `verify()` refuses it in 0.67 s (mostly reading and hashing the file).

Tests (`tests/test_wiskey_pkg_2590.py`): crafted directories of 750,000 entries (classic end record, and a lying count of 1) and
200,000 entries (Zip64, and a lying Zip64 count of 2) are refused with `too_many_files`, with `zipfile.ZipFile` patched to fail if
called, in under 2 s; `directory_entries` on real packages, a commented zip and a non-zip; the floor in the verifier (below / equal /
above, another key's floor, a bad signature), the key-file loader (null, absent, unreadable, numeric, revoked rows; the shipped file
has no floor), and the service in the review's replay case (no WisKey folder: refused at install and upload, marked in the status
view, an equal version installs).

## Finding 9 - one viewer could tilt the "WebRTC from outside" verdict (commit 94d8bf935)

`transport_fallback=ice_timeout` is the player's own report. `webrtc_reach.Observed.note_ice_timeout` now takes the viewer - the live
socket's signed-in user, passed by both live sockets (`/media/live/{camera}/ws` and `/media/live-ha/{entity}/ws`) - and counts that
viewer's misses at most once per `VIEWER_MISS_INTERVAL_S` (600 s), whatever the number of sockets, sign-in sessions or channels. The
bound is per user, which is at least as strict as per session (`Principal` carries no session id). Viewers past the interval are
pruned, so the table stays small. Every socket's audit row still carries its `transport_fallback` detail.

Tests (`tests/test_webrtc_reach_2590.py`): the bound and its 600 s edge, another viewer still counts, pruning and reset; the audit
detail per socket with one count; five `ice_timeout` sockets of one user through the real NVR live socket (fake go2rtc, scripted
relay) count once and all five start rows keep the reason; both sockets pass the viewer.

## Results (real runs, this PC, `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, `SW_WIRE_STRICT=1`)

All at code head 94d8bf935, from `smplwise_vms/backend`, each a real run:

| Command | Result |
|---|---|
| `pytest tests/test_wiskey_pkg_2590.py` (the WisKey package tests; no other test imports the package module) | 82 passed |
| `pytest tests/test_webrtc_reach_2590.py tests/test_video_sub_fallback_2402.py tests/test_live_h265.py` (WebRTC reach + the live sockets) | 78 passed |
| `pytest tests/test_i18n_backend_2490.py tests/test_i18n_backend_2490b.py tests/test_i18n_backend_2490c.py tests/test_i18n_errors_en_2520.py tests/test_i18n_runtime_errors_2520.py tests/test_wire_drift_2550.py tests/test_wire_ratchet_2480.py tests/test_wire_route_coverage_2460.py` | 90 passed |
| `python scripts/wire_ratchet.py` | every count equals its baseline (897 unmodelled JSON routes, unchanged) |
| `python scripts/i18n_backend_errors.py` | without English: 0; run-time Hebrew f-strings: 0 |
| `node scripts/i18n_missing_keys.mjs --json` (Node 24) | catalogue `i18n/wiskey-package`: 105 keys, missing 0, gap 0, placeholder 0 |
| `npx tsc --noEmit -p tsconfig.json` (frontend, Node 24) | exit 0 |
| Regression check: the 6 new key tests (finding 7 stop test, the four 8b directory cases, the finding 9 bound) on the pre-fix source of 65412ec02 | 6 failed (as expected), source restored |

Every pytest run printed one warning, the existing `StarletteDeprecationWarning` of `fastapi.testclient`.

## Not run

- `ruff` (the venv has no ruff; `[tool.ruff.lint]` selects `F` only): NOT_RUN.
- Frontend unit tests and pixel baselines: NOT_RUN (no UI layout change: two text keys per language in an existing table).
- The full backend suite and the runner gate: NOT_RUN (PC only, by instruction; for the 2.60 train gate).

## Rollback

Revert the three commits. No migration, no stored state: the `viewer_last` table is in memory; a key file without `min_version`
behaves as before.
