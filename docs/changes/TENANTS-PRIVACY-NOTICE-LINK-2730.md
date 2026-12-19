# TENANTS-PRIVACY-NOTICE-LINK-2730 - a privacy notice link the management sets (version 2.73)

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-NOTICE-LINK-2730`, cut from `origin/release/2720-all` at bc0652bb2 |
| Task | `management/tasks.json` row TENANTS-PRIVACY-NOTICE-LINK-2730 (requirement R-TENANTS-PRIVACY-NOTICE-LINK-2730-1) |
| Migration | none (the value lives in the `tenants.settings` document) |

## State and next step

**State:** done and pushed. The checks of section 4 ran on this PC; what did not run is in section 5.
**Next step:** the lead merges the row into the 2.73 train and runs `npm run build:addon` (the tracked `smplwise_vms/www-resident` copy
is NOT rebuilt here); the runner checks of section 5 run with the train's gate.

## 1. What it does

* New setting `page.privacy_notice_url` (group "Resident page and invitation", management key, installation-wide, default empty).
  Only an `https://` address, plain ASCII, a host (no user name, no spaces, no quotes, angle or curly brackets), at most 200 characters;
  anything else is refused with `tenants_settings_invalid` (it is judged as written, never silently cleaned). A stored value that no
  longer validates reads as empty. Hebrew and English labels and hint are in the settings screen.
* Residents' first screen (sign-in): the gate's building face carries `privacy_notice_url` ('' = none). The page keeps it only when it
  passes the same rule again (`base.ts` `noticeAddress`, also on the saved copy), and draws one small link "הודעת פרטיות" /
  "Privacy notice" under the form (`target=_blank`, `rel="noopener noreferrer"`). No link when none is set. The page has no other link.
* Printed join sheet (`printSheet`): the app-link view (`GET /tenants/buildings/{id}/link`) carries `privacy_notice_url`; the sheet prints
  the address in words as its last line ("הודעת פרטיות: <address>", the address left-to-right). No line when none is set.
* `dom.ts` gets one link builder (`noticeLink`); the page's old guard "no link is built from anything a person wrote"
  (`unit-resident-2690.spec.ts`) now exempts `dom.ts` only, and `unit-resident-notice-link-2730.spec.ts` pins the one builder.

## 2. The page's size budget (cap 43,008 bytes gzip, not raised)

Measured the way the budget test measures (Node gzip of every `.js` and `.css` of the built `assets/`), `npm run build:resident`:

| | JS gzip | CSS gzip | Total | Headroom |
|---|---|---|---|---|
| Before (the tracked release build at bc0652bb2) | - | - | 39,917 | 3,091 |
| After | 36,876 | 3,323 | **40,199** | **2,809** |
| Change | | | **+282** | -282 |

The budget test (`unit-resident-2690.spec.ts`, "within 42 KB gzip") passed on the new build (`SW_RESIDENT_BUNDLE`).

## 3. Open points (recommendation first)

1. The link is one value for the installation (not per building). Recommendation: keep; make it per building only if asked.
2. The notice link is not shown on later screens (home, settings), only on the sign-in screen and the printed sheet, as the row says.

## 4. Tests, run on this PC (18.12, through `run_heavy.sh`)

Red first: the new unit spec failed at import (`noticeAddress` did not exist). The new pytest file was written before the code but its red
run was NOT executed against the old code (the queue was long and the code was in place when its turn came).

| Check | Result |
|---|---|
| `gen_wire_types.py --check` | clean (the two generated files were regenerated) |
| pytest: `test_tenants_privacy_notice_link_2730`, `test_tenants_gate_attacks_2690`, `test_tenants_answers_a_2690`, `test_tenants_link_2690`, `test_tenants_core_2690` | 291 tests (one skipped by its own condition), no failure |
| eslint (`src/resident`, `tenants-invite.ts`), `tsc --noEmit`, `tsc -p tsconfig.tests.json` | exit 0 each |
| unit (`unit-resident-notice-link-2730`, `unit-resident-2690`, `unit-resident-answers-a-2690`, `unit-tenants-link-2690`) | 62 passed |
| evidence, residents' page, 3 sizes (desktop 1440, tablet 1024x768, phone 390): `evidence-resident-notice-link-2730` + `evidence-resident-answers-a-2690` | 15 passed (set link in Hebrew and English, safe attributes, no link for none / http / javascript / a number, nothing scrolls) |
| evidence, operator, 3 sizes: `evidence-tenants-invite-2690` (with two new tests for the sheet) | 48 passed |
| budget | section 2 |

Pictures: `docs/design/evidence/notice-link-2730/` (invented data). No pixel baseline of an existing screen changed.

## 5. NOT_RUN

* The release gate / runner lanes (full pytest, full unit, pixel). The runner's watch (tsc + mapped backend tests) runs after the push.
* Not run: `smplwise_vms/www-resident` rebuild (`npm run build:addon`, the lead's step), a real device, a real gate on a network.
