# ADDON-OPTION-TRANSLATIONS-2730 - the add-on's configuration screen shows readable option names

Row for release 2.73. Branch `pilot/ADDON-OPTION-TRANSLATIONS-2730`, cut from `origin/release/2720-all` (8449ef1a9). Add-on files and one test only:
no backend code, no UI file, no migration, no device or site contact. `management/*.json` is not edited (registry lines are in the lead's report).

## State and next step

**State: done and pushed; not merged.** Next step: the lead merges the branch into the 2.73 train.

## Problem

The add-on had no `translations/` folder, so the Home Assistant configuration screen of the add-on showed the raw option keys
(`tickets_public`, `db_conn_pool`, ...) with no explanation.

## Change

- `smplwise_vms/translations/en.yaml` and `smplwise_vms/translations/he.yaml` in the Home Assistant add-on format: `configuration.<option>.name`
  and `.description` for all 22 options of `config.yaml` (the 6 deprecated secret options and the 4 deprecated recorder options included, each
  marked as deprecated), and `network.<port>` text for the four declared ports (the same text as `ports_description`, with 18093 now naming
  both public pages).
- Wording comes from the existing add-on guides (`DOCS.md`, `DOCS_HE.md`). `tickets_public` follows
  `docs/changes/GATE-PUBLIC-HARDEN-2730.md` section 4 (ADDON-OPTION-TEXT): the option opens the public listener of the handler page AND the
  residents' page, which also needs Tenant Relations and its own switch. No address, host name or secret appears in the files.
- `DOCS.md` and `DOCS_HE.md`: a short note under the Configuration step names the translation files and lists every option key with the name the
  screen shows. The existing per-option bullets are untouched, so this does not collide with the GATE-PUBLIC-HARDEN-2730 edit of the
  `tickets_public` bullet.

## Packaging check

The Supervisor reads `translations/` from the add-on folder (the tracked tree of the tag or of the `addon` branch); nothing is copied into the image.
Checked and no change needed:

- `smplwise_vms/Dockerfile`: copies named folders (`backend/smplwise`, `www`, `www-public`, `www-resident`, `integration`, `downloads`,
  `wiskey_bundled`) and files; `translations/` is not needed in the image.
- `release_check.py` (`dockerfile_copy_sources_check`) verifies the COPY sources only; it has no list of add-on files to copy.
- `npm run build:addon` writes only `www`, `www-public`, `www-resident`; it does not touch `translations/`.
- `.dockerignore` does not exclude the folder.

## Tests

New file `smplwise_vms/backend/tests/test_addon_option_translations_2730.py`: both files exist; every option of `config.yaml` (options and schema)
has a name and a description in both languages; no key that `config.yaml` no longer has; only `name` and `description` per entry; every declared
port is described; Hebrew names are Hebrew and English files hold no Hebrew; `tickets_public` names both pages (18093, residents); both guides
mention `translations/` and show the displayed names.

| Run | Where | Result |
|---|---|---|
| New file + `test_docs_config_consistency.py`, `test_docs_settings_2550.py`, `test_release_check.py`, `test_gate_addon_build.py`, `test_release_check_green_2560.py`, one run through run_heavy | PC | 55 passed, 7 skipped (skips are in the existing release-check files), 0 failed |

The new file was written together with the files and run once, green; it was not run red first (the files did not exist, so it could only fail on a missing file).

## NOT_RUN

- Viewing the screen in a real Home Assistant (the server is off; not attempted). To check after install: add-on > Configuration tab shows the names
  and descriptions in English and Hebrew profiles.

## Open questions (recommendation first)

1. Should the Hebrew file be added at all, given Home Assistant picks it by the user's language? Recommendation: yes (built so).
2. A guard in `release_check.py` that fails when `translations/` lacks an option? Recommendation: not now; the pytest test covers it.
