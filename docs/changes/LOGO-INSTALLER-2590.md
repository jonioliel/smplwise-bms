# LOGO-INSTALLER-2590 - the installer logo's own placement and screens

Target: 2.59. Branch `pilot/LOGO-INSTALLER-2590` from `origin/release/2580-train`.

## Why

Owner decision (2026-12-08): the installer (white-label) logo needs its own placement and its own screens, independent of the
developer (company) logo. Until now `<sw-brand kind="installer">` was drawn wherever the developer logo was drawn (the shell's top
row on the side chosen by `brand.logo_side`, the phone home row) on every screen.

## What changed

Two installer settings, next to the other `brand.wl.*` fields:

| Key | Values | Default |
|---|---|---|
| `brand.wl.placement` | `with_company` (beside the developer logo, follows its side) / `with_product` (beside the SmplWise logo in the corner row) | `with_company` |
| `brand.wl.screens` | `all` / `signin_home` (the sign-in page and the main / home screen only; inner screens draw no installer logo) | `all` |

The defaults are the behaviour before 2.59, so an existing installation looks exactly as before until an administrator changes them.
No site is changed by this row (the owner's NMC choice, `with_company` + `signin_home`, is now selectable, not applied).

Backend
- `services/white_label.py`: the two keys, `normalise_field` validation (exact value only), `placement()` / `screens()` readers (a corrupt
  stored value reads as the default), both in `profile()` - so in `GET /brand/white-label`, and in `GET /brand/public` and `/me.brand`
  only while the profile is on (the public view is still `{"enabled": false}` while it is off).
- Customer pack: schema version 2 carries `placement` and `screens`; import reads versions 1 and 2. A version 1 pack (exported before 2.59)
  never carries or applies them - the installation keeps its own values; a version 2 pack without one of them keeps that one too. A bad
  value refuses the whole pack (nothing written). Versions other than 1 / 2 (and `true`, `"2"`) are refused. README_HE.txt mentions both.
  Note: a 2.59 pack (version 2) is refused by an installation before 2.59, which only reads version 1 (that is the old code's rule).
- `routers/white_label.py`: `PUT /brand/white-label` accepts `placement` / `screens`; a bad value is 422 with a Hebrew field name. The
  `brand.installer.update` audit row names the new value of each (`placement`, `screens`) next to `keys`; `brand.installer.pack.import`
  names the values a pack applied.
- `wire/brand.py`: `BrandBrandPublicInstaller` declares `placement` and `screens`; `frontend/src/api/generated/wire-brand.ts` regenerated.

Frontend
- `design/brand-logo.ts`: `InstallerPlacement`, `InstallerScreens`, `INSTALLER_PLACEMENTS`, `INSTALLER_SCREENS`; `InstallerState` carries both
  (read from the server block, unknown values read as the default, cached in `sw.ui.brandlogo`); the pure rule
  `installerSlot(state, home)` -> `'company' | 'product' | null` and `installerHasLogo(state)`.
- `shell/sw-app.ts`: the desktop / tablet strip draws the installer logo beside the developer logo (`with_company`, at the start row or
  in the corner row as `logo_side` says) or immediately before the SmplWise logo in the corner row (`with_product`), and not at all on a
  non-home screen when `signin_home` (the element is then `hidden`: no box, no gap). With the profile off the element stays where it always
  was and draws nothing, so the row spacing (and the pixel baselines) of an installation without installer branding do not change.
  The start row (`data-lead-brand`) and the corner hairline appear only for a logo that is drawn.
  The phone home row puts the installer logo after the developer logo or before the SmplWise logo. The installer logo element carries
  `data-installer-slot`.
- The sign-in card (`arx/arx-login.ts`) is unchanged: it shows the installer block (logo, name, contact) under the SmplWise logo while the
  profile is on, under both placement values and both screen values (see open question 1).
- Settings › General › System appearance › Installer branding (`screens/system-brand-installer.ts`): a new tab "מיקום" with two
  `sw-segmented` keys ("ליד לוגו היזם" / "ליד לוגו SmplWise"; "בכל המסכים" / "כניסה ומסך הבית"), each with a one-line hint that
  describes the selected option, and a live preview of the top row of the home screen and of an inner screen from the unsaved draft
  (in the preview column on a wide screen, under the keys below 900 px). The draft saves with the other fields (only changed fields are sent).
- Hebrew and English strings (`whiteLabel.*`); the import note mentions placement and screens.

## Tests (real results)

Run on the workstation (PC), one file at a time:

| Command | Result |
|---|---|
| `python -m pytest -p no:cacheprovider tests/test_logo_installer_2590.py` (backend) | 12 passed |
| `python -m pytest -p no:cacheprovider tests/test_white_label_097.py` (backend; updated for version 2 and the new keys) | 18 passed |
| `py -3.12 -m ruff check` on the 5 changed / new Python files | All checks passed |
| `python scripts/gen_wire_types.py --check` | exit 0 (generated types current) |
| `npx playwright test -c playwright.unit.config.ts tests/unit-logo-installer-2590.spec.ts tests/unit-white-label.spec.ts tests/unit-brand-logo.spec.ts` | 22 passed |

NOT_RUN (memory rule on the PC; runner work). A runner job that runs all of the following is prepared on the runner
(`~/work/p2590_logoinst_run.sh` + `~/work/p2590-logoinst-shots.spec.ts`, results to `~/work/logoinst2590-out/summary.txt`) but was NOT
started (starting a background job on the runner was not permitted to this agent); start it with
`nohup ~/work/slotb.sh ~/work/p2590_logoinst_run.sh > ~/work/p2590_logoinst_nohup.log 2>&1 &`. It leaves its two worktrees
(`~/work/logoinst2590`, `~/work/logoinst2590-base`) for removal afterwards.
- `tsc` / eslint of the frontend, `vite build`.
- `tests/evidence-logo-installer-2590.spec.ts` (new: shell placement on desktop / tablet, phone home row, settings card tab without
  scroll, live preview and demo save), `tests/evidence-white-label.spec.ts`, `tests/unit-brand-load-2570.spec.ts` (page spec).
- Backend: `tests/test_brand_logos_295.py`, the wire tests (`tests/test_wire_routers_e_2480.py` and siblings run `gen_wire_types --check`).
- Pixel baselines: NOT refreshed. The installer card has a new tab (the tab row changes on every width) - any pixel spec that shoots
  this card needs a baseline refresh on the runner in this branch before it joins a train. The shell strip is pixel-identical by default
  (with_company + all, the behaviour before 2.59).
- Before / after compare page (desktop + phone, light + dark) - runner screenshots.

## Open questions (built to the recommendation)

1. The sign-in card: should the placement also move the installer block there? (a) no - the card is one centred column and the block
   already sits under the SmplWise logo; both settings leave it as before (recommended, built); (b) `with_company` moves it under the
   developer logo, above the separator.
2. The developer-logo card's side label still reads "מיקום לוגו היזם והמתקין"; with `with_product` the installer no longer follows it.
   (a) leave it (true for the default; avoids a baseline refresh of that card) (recommended, built); (b) rename it to "מיקום לוגו היזם".

## Rollback

Revert the branch merge. The two settings rows are ignored by the earlier version (unknown `brand.wl.*` keys are never read); a version 2
pack cannot be imported by the earlier version.
