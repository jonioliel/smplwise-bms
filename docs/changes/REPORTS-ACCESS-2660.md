# REPORTS-ACCESS-2660 - a compact handover report card, and the recording certificates for building-report readers

Branch `pilot/REPORTS-ACCESS-2660`, cut from `origin/release/2641-all` at `7f07ba70e` and, before the first push, put on `7affcd666` (with
PROOF-FIX-2641, which changed the same certificates card). For the version AFTER the WisKey package, not for
2.64.1. Two follow-ups recorded when 2.64.0 was built:

- `RELEASE-2640-ALL.md` section 7.1: a compact report card for short screens, which removes the scroll of the handover report's column;
- `RECORDING-CERT-2650.md` section 3: a person who holds `reports.building` without `system.configure` had no screen for the certificates.

No site, recorder, home system or WisKey was touched. All data below is invented.

## 1. The handover report card

**Root cause.** The card drew everything the report knows (six counts, the advice, the copy, the language, the five lines of "what this copy
prints", the hint): 676 px on a 900 px screen. On 1024x768 and 1366x768 it was taller than its column, so the column scrolled inside
itself (`.rcol[data-scrolls]`, an allowed exception of the scroll rule).

**Now** (הגדרות › מוכנות ומסירה › דוח מסירה) the card is the settings' own fact rows (`.check` / `.val`, `styles/settings.ts`) and a button row:

| Row | What it says |
|---|---|
| site readiness | the level and the score, orange below the recommended level, green from it |
| last report | the date, and which copy; "none on record" when there is none |
| copy to download | the copy and the language the button gives - so nobody hands out a copy with serial numbers without seeing it |
| **Download PDF** · Copy and details | the main action; the rest one tap away |

"Copy and details" is the shared dialog with everything the card held, word for word, and its own download button. Nothing scrolls: not
the card, not the column, not the dialog. The inner scroll, its measurement and its entry in `scripts/design_ratchet_scroll_allow.json`
are removed. The message after a download stands in the dialog while it is open and over the register otherwise, once.

**The date of the last report** is read from the audit row of the PDF that was handed out (`GET /reports/handover` gains `last_report`
`{at, copy, lang}` or `null`). Nothing new is stored and the answer never says who made the report. A report that failed, or was refused,
does not count. The audit log keeps 365 days by default (`audit.retention_days`), so `null` means "none on record", not "never made".

## 2. The recording certificates for building-report readers

### 2.1 What the server allowed before this row

| Who | List, details, PDF, verify | Issue, settings |
|---|---|---|
| `system.configure` at the installation (system administrator) | yes | yes |
| `reports.building` at the installation (site administrator; a custom role) | yes - but no screen | no (403) |
| `reports.building` at one site, building or floor | no (403) | no |
| operator, viewer, editor, nobody | no (403) | no |

So **no wider permission was needed** and none was added. One gap was found in the other direction: a reader of the installation from whom a
"deny" takes away a camera, a floor or a site still received the whole document, with the names, recorder and gaps of the cameras taken
from him.

### 2.2 What changed

- **Server, narrower** (`routers/recording_certificate.py` `_reader`, one rule for all six read and verify routes): the reader holds
  `reports.building` at the installation AND no deny takes a camera away from that right. A certificate is one signed document about every
  camera - its totals, its PDF and its signature cannot be cut to some of them - so it is refused, not trimmed: 403 `forbidden`,
  `details.reason` `camera_denied`, audited, naming no camera. A deny of another right (live video), or of a place with no camera, changes
  nothing.
- **A page**: ניהול שירות › סקירה ודוחות › **תעודות הקלטה** (`#/tickets/recordings`), beside "דוחות בניין". It is offered exactly to whoever the
  server answers: `reports.building` at the installation, a recorder on the installation, the service-management module on; not in the
  static demo. It is the certificates card of Settings › Storage in a reading form (`<recording-certificates-card reader>`): the list in
  pages, the details, the PDF. No issuing, no verification, no settings - also for a system administrator, who has them on the Storage
  page. The page never scrolls: it holds as many certificates as the window has room for.
- With the automatic issue off, the reader's page says only that; the Storage card goes on to say that a certificate can be issued by hand,
  which a reader cannot do.
- A refusal of the server reads as one plain sentence (a certificate is about every camera), instead of an empty page.

### 2.3 Not built: proposals, they need more than exists today

A certificate **per site** (or per building) for a site administrator. Today he holds `reports.building` at his site only and is refused,
as before. Cutting the installation's document is not possible (one signature over all cameras). It would take: a certificate issued and
signed per site (a `scope` in the document and in its code), a new unique key per month and site, the routes asking `reports.building` at
that site, and cameras on no map belonging to no site. This widens who reads recording facts, so it is the owner's decision.

## 3. Files

- Server: `routers/recording_certificate.py` (`_reader`), `services/site_handover.py` (`last_report`, `PDF_ACTION`), `routers/site_handover.py`,
  `wire/site_handover.py` (`HandoverLastReport`) and the generated `wire-site-handover.ts`.
- Screens: `screens/system-handover.ts`, `screens/reports-recordings.ts` (new), `components/recording-certificates-card.ts` (`reader`),
  `shell/nav.ts`, `shell/nav-capabilities.ts`, `shell/lazy-screens.ts`, `shell/sw-app.ts`, the words in both languages.
- No route, permission, role, setting or migration is added. `last_report` is an added field of an existing answer.

## 4. Checks

Red first:

- `tests/test_reports_access_2660.py` on the code before the change: 5 of its 15 tests fail (a denied camera, floor and site; the two of the last
  report). The other 10 describe what the server already did.
- The test of the "automatic issue is off" line fails in both languages on the build before that fix.
- The test of the page title beside the section chips fails on the desktop in both languages on the build before the header fix (the chips stood
  on the title for anybody with more than one section of this area).

On the branch, merged with `7affcd666`:

| Check | Where | Result |
|---|---|---|
| 18 backend files (this row's, certificates, handover, recording proof, audited refusals, error contract, wire and route inventories, access permissions), `SW_WIRE_STRICT=1` | runner | 1433 passed |
| the certificate files with the new proof tests of PROOF-FIX-2641 (6 files) | runner / PC | 281 passed / 269 passed, 12 skipped (they need the PDF engine) |
| wire types, design ratchet, wire ratchet, strict-request ratchet, ruff | runner | no count above its baseline; clean |
| tsc (app and tests), eslint, unused exports, lazy tags, build, bundle budget | runner | all exit 0 |
| unit lane, all files (6690 tests), before the header fix | PC | 6654 passed, 34 skipped, 2 failed, both from this row: the new page did not keep the start of its header free for the section chips (`unit-lead-reserve`, a real fault, fixed); `unit-tickets-naming` expected that nobody without a ticket permission sees the area (changed on purpose, see below) |
| after it: the files of those two tests, this row's unit file and the catalogue ratchet | runner and PC | 25 passed on each |
| after it: this row's evidence file, `layout-dd-place`, `layout-header-logo-295`, three sizes | runner | 275 passed, 16 skipped |
| after it: this row's evidence file on a new build, three sizes, two languages | PC | 38 passed, 4 skipped (menu rows and section chips do not exist on the phone) |
| after it: tsc (app and tests), eslint, build; on the runner also unused exports, lazy tags and the bundle budget | runner and PC | exit 0 |
| evidence and page-fit specs: this row's, handover, certificates, insights, the two no-scroll suites, overview pages, tickets overview; desktop 1440x900, tablet 1024x768, phone 390x844 | runner | 285 passed, 195 skipped (specs that run on one size only) |
| the same evidence after the wording fix, with the recording proof and the pixel specs of the service module and the glass bridge | runner | 107 passed, 16 skipped; no baseline changed |

**One expectation of an existing test changed on purpose.** Whoever holds `reports.building` and no ticket permission now sees the area "ניהול שירות",
because it has a page for him, the certificates. Until now it showed up for him only once the building report was switched on. Without
`reports.building` and without a ticket permission it stays hidden; the test asserts both sides.

The three roles asked for, and more: a system administrator reads and issues; a site administrator of the installation and a custom role with
`reports.building` only read (issuing and settings 403); an operator, a viewer, an editor, a site administrator of one site or floor and a user
without a role are refused.

One ratchet was raised, and it needs the lead's eye: `docs/i18n/EN_RATCHET.json` `keptTotal` 876 -> 877. It is the Hebrew label of the new page in
`i18n/nav-labels.ts`, a table that keeps the Hebrew beside its English on purpose (`i18n-keep`).

Pictures: `docs/evidence/REPORTS-ACCESS-2660/` - the card, its dialog, the list, one certificate and the refusal, each in Hebrew and English on the
three sizes (30 files), all looked at. On the phone a page holds three certificates, on the tablet and the desktop six.

NOT_RUN: the whole unit lane a second time after the header fix (its two red files and this row's ran again); a release gate on this branch; a real add-on, a real recorder, a real phone; the light and dark variants beyond the default one; the
Arabic and Russian texts (they fall back to the Hebrew, as the rest of these screens).

## 5. Open questions (the recommendation first; it is what was built)

1. **A site without the service-management module.** The building reports and the certificates stand in the same menu, and the whole menu is
   hidden while the module is off. (a) **recommended, built**: keep them together, the certificates follow the building reports; (b) show the
   certificates also without the module, as the maintenance page is; (c) a second entry in Settings › Storage for readers.
2. **"Verify a certificate" for readers.** The server already allows it, the page does not offer it, because the task named the list, the
   details and the download. (a) **recommended**: leave it out until somebody asks; (b) add the button, one line of code.
3. **A certificate per site** (section 2.3). (a) **recommended**: wait for a customer with several sites and separate administrators; (b) build it
   as a row of its own.
4. **The same rule for the other documents about every camera.** The recording section of the building report (its screen, its PDF, the
   monthly e-mail) and `GET /recording-proof` / `/recording-proof/month` still answer a reader from whom a camera is denied. Other rows own
   those files, so they were not changed. (a) **recommended**: one small row that applies the rule of 2.2 to all of them - the building
   report can leave the section out with the reason "no permission", which it already knows how to say; (b) leave as is.
5. **The wording of the permission.** Its label speaks of the monthly building report only, and it also opens the certificates (since 2.64.0).
   (a) **recommended**: add "and the recording certificates" to the label; (b) a separate permission for the certificates.

## 6. For the lead

Registry lines (not edited here):

- `management/tasks.json`: `REPORTS-ACCESS-2660` - compact handover report card; recording certificates page for building-report readers;
  status done on the branch, target the version after the WisKey package.
- `management/test_catalog.json`: `tests/test_reports_access_2660.py` (backend), `unit-reports-access-2660.spec.ts` (unit),
  `evidence-reports-access-2660.spec.ts` (evidence, all three sizes, both languages).

Release lines (the changelog has no section for that version yet):

- שופר: דוח מסירת אתר: הכרטיס בהגדרות קצר, ומציג את מוכנות האתר, את תאריך הדוח האחרון ואת העותק שיורד. כל השאר נפתח בלחיצה אחת. - Improved: site
  handover report: the settings card is short and shows the site's readiness, the date of the last report and the copy that will be
  downloaded; the rest opens with one tap.
- חדש: מי שרואה את דוחות הבניין ואינו מנהל מערכת רואה עכשיו גם את תעודות ההקלטה החודשיות: רשימה, פרטים והורדה, לקריאה בלבד. - New: whoever
  reads the building reports without being a system administrator now sees the monthly recording certificates too: the list, the
  details and the download, read only.
- תוקן: תעודת הקלטה לא נפתחת למי שמצלמה אחת או יותר נחסמה לו, כי היא מסמך אחד על כל המצלמות. - Fixed: a recording certificate does not open
  for a user from whom a camera is blocked, because it is one document about every camera.
- API: `GET /reports/handover` gains `last_report` (`{at, copy, lang}` or `null`); the certificate routes of `/recording-proof` answer 403
  `forbidden` (`reason: camera_denied`) to a reader with a denied camera. No route added or removed.
