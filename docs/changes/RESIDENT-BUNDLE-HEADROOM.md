# RESIDENT-BUNDLE-HEADROOM - room under the residents' page size budget (version 2.72)

| | |
|---|---|
| Branch | `pilot/RESIDENT-BUNDLE-HEADROOM-2720`, cut from `origin/release/2710-all` at 6e65fd33c |
| Task | the lead's row prompt of 2026-12-18. The row card `management/tasks/RESIDENT-BUNDLE-HEADROOM.md` does not exist on `origin/release/2710-all` (nor in the main checkout); the row was worked from the prompt. |
| Rule | the same page, the same look and the same behaviour; the ceiling (`unit-resident-2690.spec.ts`, 42 KB gzip) is NOT raised |

## State and next step

**State:** done and pushed. The page's bundle is 39,890 bytes gzip (was 42,495): 3,118 bytes of headroom under the 43,008-byte ceiling
(was 513). The PC checks are green (section 5); the evidence pictures of the new build match the old build's (section 5).

**Next step:** the lead merges the row into the 2.72 train; the server-side checks of section 5 (NOT_RUN here) run with the train's gate.

## 1. The numbers

Measured the way the budget test measures (`frontend/tests/unit-resident-2690.spec.ts`, "a built resident bundle ... within 42 KB
gzip": Node's default gzip of every `.js` and `.css` file of the built `assets/`), on `npm run build:resident` (Vite 6.4.5, this PC):

| | JS (raw / gzip) | CSS (raw / gzip) | Total gzip | Headroom under 43,008 |
|---|---|---|---|---|
| Before (6e65fd33c) | 111,297 / 39,204 | 13,351 / 3,291 | **42,495** | **513** |
| After | 104,594 / 36,599 | 13,351 / 3,291 | **39,890** | **3,118** |
| Change | -6,703 / -2,605 | 0 / 0 | **-2,605** | **+2,605** |

The budget test reads the first of `SW_RESIDENT_BUNDLE`, `smplwise_vms/www-resident` and `frontend/dist-resident` that has an
`index.html`. The tracked add-on copy (`smplwise_vms/www-resident`) is the release's build and was not rebuilt here, so a run without
`SW_RESIDENT_BUNDLE` still measures the old copy until the train's `npm run build:addon`.

## 2. What was saved, and where

Per change, measured with esbuild on the same sources (the same minifier Vite uses; esbuild's total is 58 bytes under Vite's, the
differences are the same):

| Change | Files | Saved (gzip) |
|---|---|---|
| The logo's two outlines kept **packed** instead of as plain SVG path text (section 3) | `src/resident/logo.ts` | **2,436** (the module: 5,914 -> 3,807 with its decoder) |
| One `{name}` place filler (`fill()` in `text.ts`) for the page's six word tables - each had its own copy of the same regular expression and replacer; two keys no code reads (`firstHello` in `text.ts`, `cancel` in `inquiries-logic.ts`) removed | `text.ts`, `download-page.ts`, `inquiries-logic.ts`, `section-messages-text.ts` (its own `Words` interface replaced by `text.ts`'s), `section-payments.ts`, `section-privacy.ts` | 87 |
| The messages part's own copy of the DOM builder now calls the page's `h()` (`dom.ts`): text nodes only, the same attribute rules; every attribute the part sets (`type`, `role`, `disabled`, `aria-busy`, `aria-expanded`, `data-*`) is on `dom.ts`'s allow list | `section-messages.ts` | 45 |

CSS was not touched (3,291 bytes).

## 3. The packed logo

The two outlines of the approved logo (`design/sw-logo-art.ts` `SYMBOL_D`, `WORDMARK_D`, copied into `src/resident/logo.ts` by
TENANTS-ANSWERS-A-2690) were 11,600 characters of `C x y x y x y` text with three decimals - 6,000 of the bundle's gzip bytes, a seventh
of the page. They are now kept as:

- `shape`: the command letters in order (`M`, `C`, `L`, `Z`); `+` is one more pair of numbers without a letter (the kit's `L x y x y`);
- `numbers`: every number in thousandths, as its difference from the previous number of the same axis, zig-zag folded, in three digits
  of a 32-character alphabet, or `w` and five digits when wider. The alphabet (`OUTLINE_DIGITS`) is the 32 commonest characters of the
  page's own minified code, so the numbers share gzip's table with the code (measured: 270 bytes smaller than the digits `0-9a-v`).

`unpackOutline()` rebuilds the kit's path text **number for number** (three decimals, one space apart; the kit's single `-0.000` comes
back as `0.000`, the same point), once per page load, and `swLogo()` sets it as the `d` of the same two `<path>` elements as before:
the browser draws the same path. Nothing is rounded.

`tests/unit-resident-answers-a-2690.spec.ts` (Q35) packs `design/sw-logo-art.ts` again with its own packer and checks both ways: the
packed copy in `logo.ts` is the packer's output of the kit, and `unpackOutline()` gives back the kit's text; plus a hand-made example
of the format and the alphabet's rules (32 different characters, no `w`, quote, backslash or line end). When the kit changes, pack
it with that `packOutline()` and paste the two results (the test fails until then, as before).

## 4. Measured and not done

| Idea | Why not |
|---|---|
| Round the logo to 2 or 1 decimals (a further 400 / 1,300 bytes on top of the packing) | It changes the artwork's numbers (invisible at the page's 112 px, but no longer "the approved artwork" the Q35 test checks). A question for the owner (section 7). |
| Load parts of the page later (a lazy chunk) | The budget counts every `.js` file of the build, so a chunk saves nothing against it; it would add a request on a slow phone. |
| Move the download page's styles into `styles.css` | The download page builds its sheet in code (`CSSStyleSheet`); moving it changes which engines show it styled (section 6). |
| Terser / lightningcss / property mangling, another build target | Not installed (no `npm install` in this row) or a change to the build's behaviour. |
| Smaller word tables (`{he, en}` pairs as arrays: about 120 bytes) | The tables' shape is read by tests and the i18n report; not worth the churn for the size. |
| A smarter predictor for the curves' control points | About 30 more bytes for a harder decoder. |

## 5. Checks

PC (this workstation; heavy commands through `run_heavy.sh`):

| Check | Result |
|---|---|
| `npm run build:resident` + the budget measurement | 39,890 / 43,008 (section 1) |
| ESLint `src/resident` (every changed source file; the specs are outside the lint's scope) | 0 errors, 0 warnings |
| `npm run typecheck:app` (`tsconfig.json`), `npm run typecheck` (`tsconfig.tests.json`, `tsconfig.scripts.json`) | both exit 0 |
| `node scripts/unused-exports.mjs --enforce` | OK, no export outside the baseline |
| Unit, `-c playwright.unit.config.ts --workers=2`, `SW_RESIDENT_BUNDLE` = the new build: `unit-resident-2690` (the budget test included), `unit-resident-answers-a-2690`, `unit-resident-payments-2690`, `unit-swlogo-295` and the eleven `unit-tenants-*` specs | **156 passed** (15 files) |
| Evidence, all six `evidence-resident-*` specs at the three sizes (a temporary config: `playwright.resident.config.ts` with `testMatch` widened to them; no server), `--workers=2`, on the OLD build (6e65fd33c) | **99 passed** |
| The same 99 on the NEW build | **99 passed** |
| The 117 pictures of the two runs compared (bytes, then pixels) | 110 byte-identical - every picture with the logo among them (the first screens of `resident-2690` and all 21 of `answers-a-2690`); 7 differ, none from this change: 3 show the run's wall-clock time (the offline screen's "14:40" / "16:32"), 2 caught a confirm button's colour transition mid-way (one each way: blue before and purple after on one picture, the reverse on the other), 2 differ by one anti-aliased pixel of a rounded corner (the inquiry form, the same spot at two sizes) |

NOT_RUN:

- The server (runner) is busy with the 2.71 gate and was not touched: no runner spec job, no pixel baselines, no server screenshots.
  The lead runs them with the train.
- The full gate.
- ESLint over the whole of `src` (`npm run lint`): only `src/resident`, where every changed source file is, was linted.
- `evidence-tenants-invite-2690` (the download page in a browser): it runs on the operator app's preview server, which this worktree
  has no build of. `download-page.ts` changed only inside its `text()` (the same place rule, now `fill()`); its unit cover
  (`unit-tenants-link-2690`, `unit-resident-answers-a-2690`, `unit-resident-2690`) passed, and `evidence-resident-2690` draws it.
- A real iPhone / Android browser (the evidence runs Chromium at the three sizes).

The evidence runs rewrite tracked pictures under `docs/`; they were put back (`git restore`) and the run's own untracked pictures
removed, so the branch carries no picture.

## 6. Observed, not changed

The download page (`src/resident/download-page.ts`) adds its styles with `new CSSStyleSheet()` and `adoptedStyleSheets`. Safari
supports constructable sheets from 16.4 (March 2023); on an older iPhone the page renders without its own styles (the code says so:
"an older engine shows the page unstyled"). Not a size matter, so left as it is; recorded for the lead.

## 7. Questions

1. The logo's numbers: (a, recommended) keep them exact as now; (b) round to 2 decimals (about 400 more bytes; the Q35 test would check
   "the kit rounded" instead of "the kit").
2. The row card: (a, recommended) the lead adds `management/tasks/RESIDENT-BUNDLE-HEADROOM.md` from this note when registering the row;
   (b) no card for a size-only row.

## 8. Registry (for the lead; `management/*.json` not edited here)

- `tasks.json`: `RESIDENT-BUNDLE-HEADROOM` - "Residents' page: room under the bundle budget (3,118 bytes) without raising it - packed
  logo outlines, one place filler, one DOM builder"; epic `TENANTS`, phase `V2`, `owner_role` `frontend`, status `REVIEW`,
  dependencies `TENANTS-ANSWERS-A-2690`, deliverables: this note, the branch and its head; test `AT-RESIDENT-BUNDLE-HEADROOM-1`.
- `test_catalog.json`: `AT-RESIDENT-BUNDLE-HEADROOM-1` - test files `frontend/tests/unit-resident-2690.spec.ts` (the budget, with
  `SW_RESIDENT_BUNDLE`), `frontend/tests/unit-resident-answers-a-2690.spec.ts` (Q35, the packed logo), the `evidence-resident-*` specs.
