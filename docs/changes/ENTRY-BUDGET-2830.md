# ENTRY-BUDGET-2830 - the entry chunk back under its budget

2.83 row. Branch `local/ENTRY-BUDGET-2830`, base `local/UNUSED-EXPORTS-2830` at `52d14235e7`. Merged in `31eaa88525`. The budget
(`scripts/gates-baseline.json`: 699,000 B gzip / 2,396,000 B raw) did not change.

## 1. Why

`bundle-budget --enforce` failed on the assembled 2.83 head: the entry chunk was 2,970 B over the budget.

| entry chunk | raw | gzip | under the budget |
|---|---|---|---|
| 2.82.0 | 2,383,709 | 698,533 | 467 |
| 2.83 at `f863e92c67` | within the budget | 701,970 | -2,970 |
| this branch, server build of `798fca0f3d` (the product code of the head) | 2,364,211 | **693,734** | **5,266** |

What 2.83 added to the entry, from the static imports of `main.ts` (source characters without comments, not chunk bytes; about 14,750):

| module | characters | row |
|---|---|---|
| `components/first-fault.ts` (new) | 6,045 | REQUIRED-FIELD-SEEN-2830 |
| the incoming call card (`sw-incoming-call`, `intercom-calls`, `incoming-call-logic`, its texts) and `sw-app` | 5,306 | CALL-ON-WALL-KIOSK-2830 |
| `ask-once.ts` (new) | 950 | ONCE-REST-2830 |
| `api/maintenance.ts` | 760 | STICKER-SCREENS-2820, STICKER-DANGER-SCREENS-2830 |
| `api/mapping.ts` | 394 | AREA-RULE-2830 |
| `i18n/he.ts` | 363 | LOAD-FAILED-REST-B-2830 |
| `api/insights.ts` | 342 | LOST-EDITS-REST-2830, LOST-EDITS-REST-B-2830 |

The new code stays where it is; the room was made with older code that nobody needs before "my account" opens.

## 2. What left the entry

- The language, video, WisKey, sign-ins and device sections of the user menu's "my account" level: one chunk
  (`shell/account-sections.ts`), fetched when that level opens.
- The demo's sites tree (`api/catalog-demo.ts` with the demo fixtures): fetched only where no session answers.

`scripts/lazy-tags-check.mjs` keeps them out (`NOT_IN_ENTRY`).

The remote sign-out (`arx/auth.ts`) stays in the entry: signing out never waits for a file.

## 3. What the user sees

- A section pressed before the chunk landed stays closed with "loading" at the end of its row, at the same height, and the focus stays
  on the row. It opens when the chunk landed.
- A chunk that did not come (no network, or a new release under an open page): the section opens on an error with "try again"; when that
  fails too, the button reloads the page.
- Every text is one that the catalogue already had.

## 4. Tests

`tests/entry-budget-2830.spec.ts`: nothing is fetched before "my account" opens and all five sections open; a slow answer; an answer that did
not come, and "try again"; the language changes the whole page; the remote entry signs out while the chunk is blocked.

Results on the workstation, on the product code of `798fca0f3d`: 15 of 15 (desktop, tablet, phone). The per-module numbers of section 1 were
not measured in chunk bytes: NOT_RUN. The remote specs that need the fixture backend (`evidence-arx-*`): NOT_RUN on this branch.
