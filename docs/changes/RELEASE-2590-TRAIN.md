# RELEASE-2590-TRAIN - the 2.59.0 train (assembly, part 1)

Branch `release/2590-train`, worktree `C:\cloude\smplwise-2590train`, cut from `origin/release/2580-train` at `5f38a480f` (the 2.58.0
train, at its release gate on the runner while this was assembled). Release order (owner / lead, 08.12): 2.58.0 -> 2.58.1 (Provision
only) -> 2.58.2 (camera wall fixes) -> 2.59.0 (this train). Assembled on the PC only: the runner was busy with the 2.58.0 gate and
nothing ran on it. No version bump, no tag, no `main`, no `addon` branch, no install, no lab / Home Assistant / device / WisKey contact.

Rows still in progress and left out (they join later): LOGO-INSTALLER-2590, WEBRTC-REACH-2590, CAMWALL-SCALE-2590 (wider part).
Because 2.58.1 and 2.58.2 ship before 2.59.0, this train is re-merged onto the 2.58.2 head before its gate (expected).

## 1. Merge log

`--no-ff`, one merge commit each (`merge: RELEASE-2590-TRAIN - <ROW> (...)`).

| # | row | head | merge commit | conflicts | notes |
|---|---|---|---|---|---|
| 1 | `pilot/TOKENS-LASTUSED-2590` | `b95b0404f` | `49b5a85e7` | none | migration `0230_key_last_used_addr.sql` |
| 2 | `pilot/AUTOMATION-HA2612-2590` | `ec5204a10` | `70e4cb2ef` | none (generated `i18n/lang/en/i18n/msg/components.ts` auto-merged with row 1) | bridge 0.10.11 -> **0.10.12**; both bridge copies identical after the merge |
| 3 | `pilot/PLAYER-HA2612-2590` | `b68e08210` | `315fd0ac4` | `frontend/src/i18n/lang/en/i18n/msg/components.ts`, see 2.1 | |
| 4 | `pilot/SHADES-HOME-2590` | `037e3dc87` | `2e3bffd98` | none | new setting key `home.shade_positions` |
| 5 | `pilot/WISKEY-PKG-2590` | `fa1c94836` | `a1d85d1d5` | `smplwise_vms/backend/smplwise/error_text_en.json`, see 2.2 | pinned key `wiskey-2026-12` (public ed25519 key only) |

Train fixes (each its own commit):

| commit | fix |
|---|---|
| `4a3fed28a` | WISKEY-PKG-2590 left the English table of `frontend/src/i18n/wiskey-package.ts` inline (its runner i18n split was still queued); `unit-i18n-lang-packs-2443` refuses an inline non-Hebrew table. `node scripts/i18n-split-langs.mjs` moved exactly that one table (5412 bytes) to `src/i18n/lang/en/i18n/wiskey-package.ts` and regenerated `src/i18n/lang/en.ts`; nothing else moved (`--dry` first) |
| `43db4a13c` | `npm run typecheck`: TS2322 in `tests/evidence-wiskey-package-2590.spec.ts:54` - the mock `pkg()` declared `refused: null`, the view then assigned a refusal code. Typed `string \| null` (test only) |

Skipped: none.

## 2. Conflicts and resolutions

### 2.1 PLAYER-HA2612-2590 - generated English pack `msg/components.ts`

AUTOMATION-HA2612-2590 (one key, `'בחירה'`) and PLAYER-HA2612-2590 (its block of player words) each appended a block at the end of the
same object. Both kept (AUTOMATION first, then PLAYER). No key appears twice in the file (checked).

### 2.2 WISKEY-PKG-2590 - `error_text_en.json`

SHADES-HOME-2590 (10 shade favourite texts) and WISKEY-PKG-2590 (15 package texts) each appended their Hebrew -> English error texts at
the end of the object. Both kept (SHADES first, then WISKEY-PKG) with the separating comma; the file parses, 2404 keys, no duplicate.

No semantic conflict was found; no row was stopped.

## 3. Migrations

On the train: `... 0228`, `0229_cal_sync_error.sql` (2.58), `0230_key_last_used_addr.sql` (TOKENS-LASTUSED-2590, marked "provisional
number" in the file). No other 2.59 row adds a migration. **Risk:** 2.58.1 (PROVISION-V2-2590 / PROVISION-TEST-CLARITY-2590) and 2.58.2
ship first; if either adds a migration numbered 0230, this file must be renumbered at the re-merge (its content does not depend on the
number).

## 4. PC checks (real results)

Windows 11 PC, Python 3.12 (`C:\cloude\smplwisebms\.venv`), Node 24.21.0. Backend: one pytest process per step, `-p no:cacheprovider`;
counts from `--junitxml` (the project's pytest options hide the summary line). Each row's tests were run right after its merge.

| Check | When | Result |
|---|---|---|
| `test_tokens_lastused_2590.py` + `test_mfa_devicekey_2490.py` | after merge 1 | 44 passed (exit 0) |
| `test_automation_ha2612_2590.py`, `test_bridge_080.py`, `test_bridge_runnable.py`, `test_lovelace_card.py`, `test_bridge_config_drift.py` | after merge 2 | 145 tests: 144 passed, 1 skipped, 0 failed |
| `unit-automation-ha2612-2590.spec.ts` + `unit-player-ha2612-2590.spec.ts` (node-only unit config) | after merge 3 | 26 passed |
| `test_home_shades_2590.py` | after merge 4 | 6 passed |
| `test_home_interface.py` + `test_error_contract_inventory_2490.py` | after merge 4 | 36 passed |
| `unit-shades-home-2590.spec.ts` | after merge 4 | 14 passed |
| `test_wiskey_pkg_2590.py` | after merge 5 | 54 passed |
| `unit-i18n-lang-packs-2443.spec.ts` | after `4a3fed28a` | 10 passed |
| `tsc --noEmit -p tsconfig.json` (`npm run typecheck:app`) | after `4a3fed28a` | exit 0 |
| `npm run typecheck` (tests + scripts) | at `a1d85d1d5` + split | exit 2, 1 error (TS2322, fixed in `43db4a13c`); re-run after the fix: exit 0 |
| `npm run lint` (eslint) | at `43db4a13c` | exit 0 |
| `scripts/gate/lint_backend.py --gate` (ruff F over `smplwise/`, the gate's blocking lane) | at `43db4a13c` | 0 findings |
| ruff F on the rows' new test files | at `43db4a13c` | 13 findings, all in row test files outside the gate lane: `test_automation_ha2612_2590.py` 4x F811 (pytest fixture `autos_app` imported and used as a parameter), `test_tokens_lastused_2590.py` 8x F811 (fixtures) + 1x F401 (`TestClient` unused). Not merge-caused, not fixed |
| `scripts/wire_ratchet.py` | at `43db4a13c` | 897 unmodelled = baseline 897 |
| `scripts/gen_wire_types.py --check` | at `43db4a13c` | exit 0 |
| `test_migrations.py`, `test_migration_downgrade_check.py`, `test_migrations_263_upgrade.py` (one process each) | at `43db4a13c` | 4 + 29 + 2 = 35 passed |
| `test_wire_ratchet_2480.py`, `test_body_limit.py`, `test_wire_consumption_2450.py` (one process each) | at `43db4a13c` | 7 + 12 + 13 = 32 passed |
| `test_release_check.py` | at `43db4a13c` | 3 tests: 2 passed, **1 failed** (`test_repository_is_release_consistent`: `res["ok"] is False`), see the next row |
| `scripts/release_check.py` checks (run directly) | at `43db4a13c` | 3 FAIL: (a) shipped UI not built from these sources (expected on a train: the UI is rebuilt at release preparation); (b) **design-debt ratchet UP** - see section 6, a real gate blocker; (c) git tag `v2.58.0` not yet (not required) |

## 5. NOT_RUN - runner steps still needed before / in the gate

1. **Pixel baselines per row** - no row committed a PNG baseline (0 `.png` files in all five rows), and none has a before/after compare
   page in `private/planning`. Look changes: PLAYER (camera screen zoom group, arrival badge, wall tile badge), SHADES (home shades
   screen; `pixel-shades-home-2590.spec.ts` skips without a Linux baseline), AUTOMATION (selection keys in the automations list / cards,
   recycle-bin "restore all"), TOKENS (the masked address line in the four key lists), WISKEY-PKG (the new "גרסת WisKey" card under
   Settings > Security > WisKey). Each needs `--update-snapshots` on the runner for its new specs and a re-check of the existing pixel
   specs of those screens (home-simple / live camera / live wall / automations / security keys).
2. **WISKEY-PKG-2590 runner jobs** (from its change note; still queued behind the 2.58 gate, on the row branch, not on this train):
   - `~/work/p2590_wp_be.sh`: fail-before on the base, then the backend shards A (wire / ratchet / body limit / step-up / audit / error
     contract / i18n), B (release check / build guards / backup / bridge install / wire routers), C (every other `test_wiskey_*`).
   - `~/work/p2590_wp_fe.sh`: i18n split (**done on the train**, `4a3fed28a`), api_inventory, gen_wire_types --check (**exit 0 on the
     PC**), tsc / typecheck / eslint (**done on the PC, green after `43db4a13c`**), lazy-tags, unused-exports, api-client-check, build,
     the i18n / wire / WisKey unit specs, `evidence-wiskey-package-2590.spec.ts` desktop + phone with compare shots (light + dark,
     before + after), and `evidence-wiskey-managed-2382` / `evidence-switchui-295`.
   - The compare page (needs those shots).
   - Its change note is out of date in two places: it says the pinned keys file ships empty (`fa1c94836` pinned `wiskey-2026-12`), and
     the English text is still inline (moved by the train).
3. **The rows' page specs** (Playwright with the preview server): `evidence-tokens-lastused-2590`, `evidence-automation-ha2612-2590`,
   `evidence-player-ha2612-2590`, `evidence-remote-video`, `evidence-frigate-settings`, `shades-home-2590`, `home-simple-2420`,
   `evidence-wiskey-package-2590`.
4. **The full release gate** (`--full`): full backend suite in shards, evidence / layout / pixel suites, page-unit lane
   (`SW_UNIT_PAGES=1`), the full node unit lane, unused-exports `--enforce`, bundle budget, production build, release check; at release
   preparation the shipped UI is rebuilt (`npm run build:addon`) so the build-stamp check passes.

## 6. Open risks

- **RESOLVED by TRAIN-2590-CLEANUP (section 7) - was a BLOCKER: design-debt ratchet goes UP** (`scripts/design_ratchet.py`, a required check of `scripts/release_check.py`): px-literal
  25513 -> 25577, hand-switch 160 -> 161, scroll-container 13 -> 14. Per file: AUTOMATION-HA2612-2590 - `components/sw-automation-row.ts`
  px 23 -> 24, `screens/automation-ext-forms.ts` px 25 -> 29, `screens/devices-automations.ts` px 41 -> 47 and a new scroll container
  (0 -> 1; the owner's rule is no scrolling in control screens); WISKEY-PKG-2590 - `screens/system-security-wiskey-package.ts` px 0 -> 56
  and one hand-made switch (0 -> 1). The other three rows are clean on the ratchet. Not fixed on the train (design work inside the rows);
  recommendation: each row moves its sizes to the design tokens, uses the shared switch component and removes (or, if the owner allows,
  lists in `design_ratchet_scroll_allow.json`) the scroll container in its own branch, and the train re-merges the row. Raising the
  baseline (`--allow-raise`) is not recommended.
- **RESOLVED by TRAIN-2590-CLEANUP (section 7) - change notes missing on four rows.** Only WISKEY-PKG-2590 committed `docs/changes/<ROW>.md`. TOKENS-LASTUSED-2590 and
  SHADES-HOME-2590 have theirs untracked in their worktrees; AUTOMATION-HA2612-2590 has an uncommitted edit of
  `docs/architecture/AUTOMATIONS_API.md`; PLAYER-HA2612-2590 has none. The rows must commit them (and the train re-merge them) before
  the gate.
- **Bridge 0.10.12** (AUTOMATION-HA2612-2590): the new press words reach Home Assistant only after the bridge is loaded, which needs one
  Home Assistant restart at install; until then the backend refuses the new words with `bridge_too_old` (by design). Owner approval of
  that restart is needed at release time.
- **Migration 0230** may collide with a 2.58.1 / 2.58.2 migration (section 3).
- **WisKey packages**: the existing managed-install path and the manual-upgrade marker still write the same Home Assistant folder
  (open question in the row's note). Restart detection is manual by design.
- **Re-merge onto 2.58.2**: the generated English pack and `error_text_en.json` are append-at-end files; the 2.58.1 / 2.58.2 rows will
  likely conflict there again (keep both).

## 7. TRAIN-2590-CLEANUP - design debt and change notes fixed in the rows, rows re-merged

The fixes went into the rows, not onto the train, and the baseline was **not** raised. PC only (the runner was busy with a gate).

### 7.1 Row changes and re-merges (`--no-ff`, one merge commit each)

| row | new head | row commits | train merge |
|---|---|---|---|
| `pilot/TOKENS-LASTUSED-2590` | `cdcb84bd2` | change note committed (it was untracked), placeholder replaced with real results | `6a204daab` |
| `pilot/AUTOMATION-HA2612-2590` | `1823a8aae` | `52f805e21`: no new px literals (tokens), and the names lists of the two bulk dialogs are **paged** with `sw-pager` (8 names a page, 5 on a phone) instead of scrolled (`max-block-size: 40vh; overflow: auto` removed); unit + evidence specs follow. `1823a8aae`: `AUTOMATIONS_API.md` rows 25-26 (reviewed against the router and the wire models) | `4184bfb1f` |
| `pilot/PLAYER-HA2612-2590` | `deb69e11e` | new `docs/changes/PLAYER-HA2612-2590.md`, written from the row's diff | `df4694959` |
| `pilot/SHADES-HOME-2590` | `5fb74ecf2` | change note committed (it was untracked), placeholder replaced with real results | `1ab62e05c` |
| `pilot/WISKEY-PKG-2590` | `90d829693` | `fb0c02efa`: card styles on the tokens (0 px literals), and the older-version approval is `sw-toggle` (not a hand-made check box); evidence spec presses the switch. `7ad25dd29` / `7d4e03a79`: the train's `4a3fed28a` (i18n split) and `43db4a13c` (spec type) picked into the row. `bf6f80c21`: change note (pinned key `wiskey-2026-12`, English text in the pack). `90d829693`: Arx's two promises to WisKey (08.12), see 7.3 | `d58a1188a`, then `78a4d1c78` |

No conflicts in any re-merge (`error_text_en.json` auto-merged). The rows' worktrees had no other uncommitted work. The row
worktrees got a `frontend/node_modules` junction to the train's (git-ignored) to run their specs; SHADES already had one (to main's).

### 7.2 Design-debt ratchet (`scripts/design_ratchet.py`, baseline file unchanged)

| metric | baseline | train before (`bd91ce863`) | train after (`78a4d1c78`) |
|---|---|---|---|
| px-literal | 25513 | 25577 | **25510** |
| hand-switch | 160 | 161 | **160** |
| scroll-container | 13 | 14 | **13** |
| color-literal / undefined-token / native-dialog / native-select / native-table | 1984 / 0 / 3 / 262 / 58 | same | same |

Result: "no count above the baseline", exit 0 (px-literal is 3 below the baseline: `--update` may lower it; not done here).

### 7.3 WISKEY-PKG-2590 - the two promises to WisKey (coordinator, 08.12)

1. The verifier (shared by `scripts/wiskey_pkg_verify.py`, the upload and the install) refuses a `stable` package that carries
   `akuvox_lab_service.py`, `client/akuvox_lab.py` or `tools/akuvox_lab_write.py` (path suffix below
   `custom_components/hikvision_intercom/`, whole segments): finding `lab_file_in_stable_package`, Hebrew + English texts.
2. `hikvision_intercom.akuvox_lab_test`: `ha_client.call_service` (the add-on's one generic service-by-name path) refuses every name in
   `DENIED_SERVICES` with 403 `service_denied` before any request. The bridge was **not** changed (no version bump, no restart): its
   `execute` and automation-builder paths are allow-lists that never admit the name - a test holds both.

### 7.4 PC results at `78a4d1c78` (real; backend counts from `--junitxml`, one process per step)

| check | result |
|---|---|
| design ratchet | exit 0, table 7.2 |
| `test_tokens_lastused_2590.py` + `test_mfa_devicekey_2490.py` | 44 passed |
| `test_automation_ha2612_2590.py`, `test_bridge_080.py`, `test_bridge_runnable.py`, `test_lovelace_card.py`, `test_bridge_config_drift.py` | 145 tests: 144 passed, 1 skipped |
| `test_home_shades_2590.py` | 6 passed |
| `test_wiskey_pkg_2590.py` | 70 passed (54 before 7.3 at `d58a1188a`; 16 new) |
| `test_i18n_errors_en_2520.py`, `test_wiskey_nofallback_2_2530.py`, `test_error_contract_inventory_2490.py`, `test_home_interface.py` | 59 passed |
| `test_migrations.py`, `test_migration_downgrade_check.py`, `test_migrations_263_upgrade.py` (at `d58a1188a`) | 35 passed |
| unit specs `unit-automation-ha2612-2590`, `unit-player-ha2612-2590`, `unit-shades-home-2590`, `unit-i18n-lang-packs-2443` (at `d58a1188a`) | 50 passed (6 + 20 + 14 + 10); `unit-i18n-lang-packs-2443` again at `78a4d1c78`: 10 passed |
| `npm run typecheck`, `tsc -p tsconfig.json`, `npm run lint` | exit 0 / 0 / 0 |
| `scripts/gate/lint_backend.py --gate` (ruff F, system Python 3.12; the `.venv` has no ruff) | 0 findings |

Still NOT_RUN (runner): section 5 unchanged - pixel baselines per row (the AUTOMATION bulk dialogs now page; the WISKEY card's spacing
is on tokens and its approval is a switch, so both need their shots too), the rows' page specs (incl. the updated
`evidence-automation-ha2612-2590` and `evidence-wiskey-package-2590`), the WisKey runner jobs, the full gate.

### 7.5 Migration numbering

`0230_key_last_used_addr.sql` (TOKENS) does **not** collide: `origin/pilot/PROVISION-V2-2590` (`6b55c7c4f`),
`origin/pilot/CAMWALL-SCALE-2590` (`2c357b7f9`) and `origin/pilot/PROVISION-TEST-CLARITY-2590` (`d48836ce3`) end at `0229_cal_sync_error.sql`
and add no migration against `origin/release/2580-train`. Re-check at the re-merge onto 2.58.2.
