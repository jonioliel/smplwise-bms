# TENANTS-FORMER-RESIDENT-UI-2730 - the management picks a resident who left (screen for question 3a)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-FORMER-RESIDENT-UI-2730`, from `origin/pilot/TENANTS-PRIVACY-DEPARTED-2730` (`dd5bf5f7a`). It builds on that branch and must merge after it. |
| Row | **TENANTS-FORMER-RESIDENT-UI-2730** - the follow-up row that question 3 of `TENANTS-PRIVACY-DEPARTED-2730.md` recommended (option a). |
| Status | **Built and pushed for the 2.73 train.** Frontend only. Red first (unit: 3 new tests failed to load against the base, the import of the new helpers was missing), then the screen. Checks on this PC, results below. The test server is off (lead's wave 3 note), so the server-side items are NOT_RUN. |
| Backend | **No change.** `POST /api/v1/tenants/privacy/requests` already takes a former resident's card (TENANTS-FORMER-RESIDENT-REQUESTS-2730), and the existing residents search (`POST /tenants/buildings/{id}/cards/search`) already lists removed cards for a manager with `status: "former"`. No new endpoint, no migration. |
| Next step | 1. The lead merges after TENANTS-PRIVACY-DEPARTED-2730. 2. The train's gate refreshes the pixel baselines of the privacy tab if it has any (this change adds a segmented control to the dialog and a tag to the list row). 3. Question 1 below. |

## What changed

* **The dialog "request on behalf of a resident"** (`privacy-behalf.ts`) gains a second list above the search: *Residents* (as before) and
  *Former residents* (words of the site kind's vocabulary: "business" sites read "Businesses" / "Former businesses"). Former residents are
  the building's **removed cards**, purged ones included. The search is the existing residents search with `status: "former"` - a body,
  never an address - and the same five-rows limit ("narrow the search" for more), so the dialog still never scrolls.
  * A row of a removed card carries the tag "Former resident"; a purged card has no name left, so the row reads "Former resident" with the
    tag "Details erased". The "has the app" tag is for current residents only.
  * **A purged card offers only an erasure.** The copy option is disabled, an erasure is picked on its own, and a note says nothing is left to
    copy and only an erasure of what is left (inquiries, messages, sends) can be requested - the server's 409 `tenants_privacy_card_purged`
    is never reached from the screen.
  * **No wait and no notice**, as in the API: for a removed card the erasure note and the transparency note say so ("no wait and no
    notice, because a former resident has no page"; "another manager carries it out after typing ERASE") instead of the current resident's
    "told and can cancel it". The channel and the manager's confirmation are asked as before.
  * Switching the list clears the picked card, the confirmation and the kind.
* **The list of requests** (`tenants-privacy.ts`): a request whose card was removed carries the tag "Former resident" (or "Details erased"
  for a purged card). Its notice line says "No notice was sent: a former resident has no page" instead of "has no channel". A former
  resident's request has no wait, so the row shows no wait line; it still shows "another manager carries it out".
* **Pure logic** (`privacy-behalf-logic.ts`): `BehalfScope`, `behalfSearchBody(q, scope)`, `behalfIsFormer`, `behalfIsPurged`, and
  `BehalfDraft.purged` (a copy of a purged card is "kind missing"). Hebrew and English texts: `i18n/msg/tenants-privacy.ts` and its English pack.
* **Look:** the existing dialog and row styles only (the same `sw-segmented` as the kind and channel pickers, the existing `.tag`).

## Limits (known, small)

* The picker lists removed cards of **live** apartments. A card of a **deleted** apartment, floor or building is accepted by the API
  (`privacy.former_card`) but the residents search skips deleted places, so the picker cannot reach it. Recommended follow-up only if the
  owner needs it (question 2).
* "Former" in the residents search also includes a card whose "lives until" date has passed but which was not removed. Such a row is a
  current card for the server (a wait and a notice apply), so the screen treats it as a current resident (no former tag, the usual notes).

## Tests

All on this PC, through `run_heavy.sh`, `--workers=2`. Results are copied from the runs.

| What | Result |
|---|---|
| Red: `unit-tenants-privacy-behalf.spec.ts` with the three new tests, against the base logic | failed to load: `behalfIsFormer` not exported (no test could run) |
| `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json` | both exit 0 |
| `eslint` on the 4 changed source files (`--pass-on-unpruned-suppressions`) | exit 0 |
| Unit: `unit-tenants-privacy-behalf.spec.ts` + `unit-tenants-privacy-phone-swap-2730.spec.ts` | 12 passed (7 older + 3 new in the behalf file, 2 in the phone-swap file) |
| Evidence, desktop 1440x900, tablet 1024x768, phone 390x844 (`vite build`, preview on its own port): the new `evidence-tenants-former-resident-2730.spec.ts` + `evidence-tenants-privacy-behalf.spec.ts` + `evidence-tenants-privacy-2690.spec.ts` | run 1 (all three files): 39 passed, 6 failed - the 6 were test-code slips of the new spec (the segmented key reports `aria-pressed`, not `aria-checked`; a second `install` on one page), none a product failure; every test of the two existing privacy specs (behalf, 2690) passed on all three sizes |

Run 2 (the new spec only, after fixing those slips; split into 5 tests x 3 sizes = 15): **12 passed, 3 failed**. The 3 failures are the
English test on all three sizes: the page reloaded in a loop because the mock did not return the user's language preference
(`me/prefs`) while the browser held `en`. Fixed in the test (a `me/prefs` route); **the English test's re-run was still waiting in the
`run_heavy` queue (12 jobs ahead) when this note was written and is NOT_RUN** (`tsc -p tsconfig.tests.json` exit 0 on the run-2 code).
The Hebrew tests of all five scenarios passed on desktop, tablet and phone, including the no-scroll check of the page and of the dialog
(body and box) at each size.

**NOT_RUN**

* The re-run of the English evidence test (`evidence-tenants-former-resident-2730.spec.ts`, test "English: ...") after the `me/prefs` fix, 3 sizes: `npm run build` then `SW_BASE_URL=<free port> npx playwright test tests/evidence-tenants-former-resident-2730.spec.ts --workers=2`. The English texts exist in the pack and the `tsc` of the test passes; only the picture check is missing.

* The full unit and evidence suites, the pixel run, `npm run lint` over everything, `npm run gate:unused-exports`, `build:resident`
  (the resident page is untouched): for the train's gate on the server. Exact commands: `npm run lint`, `npm run gate:unused-exports`,
  `npx playwright test tests/evidence-tenants-former-resident-2730.spec.ts tests/evidence-tenants-privacy-behalf.spec.ts tests/evidence-tenants-privacy-2690.spec.ts --workers=2` after `npm run build`.
* A live check against a real backend: no server. The request body is the one the API tests of TENANTS-FORMER-RESIDENT-REQUESTS-2730 cover.
* Backend tests: no backend file changed.
* Red evidence on a base build: not made (a second `vite build` of the base was not worth the disk); the red proof is the unit run above.

## Pictures

`docs/design/evidence/TENANTS-FORMER-RESIDENT-UI-2730/` (three sizes each): the dialog with a former resident picked, the list after
recording, the purged card, an empty list (the English dialog's picture comes with the re-run below).

## Registry lines (for the lead; `management/*.json` not edited)

* Row `TENANTS-FORMER-RESIDENT-UI-2730`, version 2.73, status built; evidence: the unit and evidence results above; follow-up of
  `TENANTS-FORMER-RESIDENT-REQUESTS-2730` question 3.
* Test catalog: `unit-tenants-privacy-behalf.spec.ts` (3 new), `evidence-tenants-former-resident-2730.spec.ts` (new, 5 tests x 3 sizes).
* Migration: none.

## Questions (built as recommended)

1. **Pixel baselines.** The privacy tab's dialog and rows changed a little (a segmented control, a tag). Recommended (built): the gate's
   usual pixel run refreshes any baseline on the runner when it is back; none was refreshed here.
2. **Cards of deleted apartments, floors or buildings.** Recommended: leave them to the API only (rare; the retention pass purges them).
   Option b: a small backend list of such cards for the picker.
3. **A removed card inside the building's list of residents** (the residents tab's "former" filter) could also offer "record a request" on
   its row. Recommended: not now; the privacy tab is where requests live.
