# RECORDING-CERT-2650 - the signed monthly recording certificate per site

Branch `pilot/RECORDING-CERT-2650` from `origin/pilot/RECORDING-PROOF-2640` (`9d6545b87`, stage 1). Target: **2.64.0** (one combined release, owner decision of 13.12; first planned for 2.65) (idea 1 of the ideas
page of 12.12, "הוכחת הקלטה", stage 2 "תעודת הקלטה חודשית"; the page is unanswered, so its recommendations apply). Not merged, no tag.

**Integration:** the 2.64.0 train merges this branch on top of stage 1 (the lead's instruction: no rebase on the branch). The migration
stays 0237 (section 5).

## 1. What the user gets

A **monthly certificate per site** (the installation), built only from the stage-1 nightly results (`recording_proof_days`; nothing is
asked from a recorder here), with detail per recorder and per camera:

- per camera: the days of the month it was in service, the nights checked, the **fine days** (checked, no gap AND the days-kept target
  met), the days the target was met, the days below the target, every **gap** (day, start and end in local time of the installation's IANA
  zone, length; a whole day without recording says so), the oldest recording at the last check, and the share of fine days;
- per recorder and for the site: the same totals; the headline is **fine camera-days / camera-days in service**, floored to 0.1 % (99.96 %
  is printed 99.9 %, never rounded up to 100 %).

**Honest counting** (AGENTS: partial coverage is not empty coverage):

- a night that was not checked (the check did not run, the camera was not on the list) is **"not checked"**; a night the recorder answered
  in part or not at all is **"unknown"**. Neither is ever counted as fine - both are printed as their own counts and their own marks;
- days in service start on the 1st or on the day the camera was added (its `created_at`, or its first checked night if earlier): a camera
  added on the 17th is judged on 17..30, the days before are "not in service" and in no total. A camera no longer in the system, switched
  off or excluded during the month counts until its last checked night, and is **named** on page 1 ("מצלמות שהוצאו מהבדיקה במהלך החודש:
  ..."); the green "every camera, every day" sentence is printed only when no camera left the check that month (review 13.12 M1). A camera
  excluded from the check with no night in the month is named as excluded, not counted;
- **the period ends at the last fully checked night**: before the check hour, or while that night's check is still running, the last day
  is the night before (review 13.12 L5). A month still running (issued by hand) is an **interim** certificate up to that night and says so
  in the list, the details and the PDF;
- the DST night: a gap in the repeated hour of the autumn change prints its UTC offset (`(UTC+03:00)` / `(UTC+02:00)`), the 23- and
  25-hour days are counted as their real length;
- names only: a camera name that looks like an IPv4, IPv6 or MAC address is masked (`•••`); no address, serial, credential or picture.

**Signed** (`services/signing.py`, the installation's Ed25519 evidence key, the manifest pattern of the evidence bundles):

- a statement line `SWRC1|id|month|first|last|complete|issued at|cameras|camera days|fine days|percent|gaps|gap seconds|not checked|
  unknown|below|cameras left|model sha256` is signed with `signing.sign_manifest`; the SHA-256 of the stored document inside it ties every
  number of the certificate to the signature;
- **one integrity check** (`integrity(row, ring)`, review 13.12 H2) is used by every path - the history, the details, verify by code, by
  QR text and by file, the PDF download and the mail pull: the signature is valid and by a key of this installation; the statement's id,
  month, days, complete flag, issue time, key id and code equal the stored row; the SHA-256 of the stored document equals the signed one;
  the document's own id / month / days / trigger equal the row. Totals and percentages shown come only from the signed statement or the
  validated document, never from the `totals_json` column. A row that fails reads **"not valid"** everywhere, shows no numbers, and no PDF
  is made from it (409 `certificate_invalid`);
- a **verification code** of 16 characters (`XXXX-XXXX-XXXX-XXXX`, Crockford base 32 of SHA-256(signature); case, spaces, dashes, O/0
  and I/L/1 forgiven when typed);
- a **QR code** (a new pure-Python encoder, `services/qr_code.py` - the backend had none) with the statement, the key id and the
  signature: it can be checked **offline** with the site's public key **obtained from the installer through a separate channel** (on the
  site itself: Settings > Storage > Evidence signing) - never with a key printed in the document (snippet below; review 13.12 H1);
- the PDF handed out is stored (`/data/recording_certificates/{id}-{lang}.pdf`) and its SHA-256 recorded, so a PDF someone sends back is
  checked **byte for byte**; the next download is the same file. The file record is **signed** too (`SWRCF1|id|lang|sha256|bytes`, the
  same key): only a record with this installation's signature makes a file "handed out here" - a record written straight into the
  database never does (a restore does not write them at all, section 2; the download is made again from the signed model, an uploaded copy reads "unknown file").

**Where:**

- **Storage and recording plan** (אחסון ותוכנית הקלטה), a new card under the nightly proof card: the history (month, period, the result
  with a green / orange badge - never red, the certificate reports, it does not alarm -, gaps, days not checked, the code, automatic or by
  whom, "interim", "a newer certificate exists"), six rows per page; **PDF** in the page's language; **details** (a dialog: signature
  state, six counts, a legend, per camera a strip of one square per day - fine, gap, below the target, both, unknown, not checked, not in
  service - and its gap table, paged), problems first, the camera pager in the dialog footer: three cameras and six gaps per page on a
  900-pixel-high window, **one camera and three gaps per page on a phone**; a lower window gets smaller pages, measured in one step
  (the cameras whose height covers the overflow leave the page, down to one, then the gap rows that overflow, down to one; the camera
  whose gap list is open stays on the page; a phone's URL bar showing or hiding does not reset the pages) - the dialog never scrolls; "Code" and the code stay together on one line (the code an LTR
  isolate), the same for the key id); **issue now** (a month that has checked nights; a manager only);
  **verify** (a dialog: the code, the text of the QR code, or the PDF file - "genuine", "genuine, and a newer one exists", "not found here",
  "changed after it was issued" in plain words). No inner scroll: pages, never a scrolling list. No banner.
- **Health and jobs** settings card (stage 1's): two new fields - "issue the certificate automatically on the 1st" (on by default) and the
  site name printed on the certificate (empty = the handover form's site name, else the site names).

**Automatic on the 1st:** the housekeeping pass (`services/janitors.py`, a new step "recording certificate", recorder installations only,
looks at most every 5 minutes) issues the previous month's **final** certificate once that night's sweep has finished (every camera of the
check has a row for the month's last day) - review 13.12 M3. If the sweep has not finished 6 hours after the check hour (or 6 hours after
the add-on came back, if it was down then), it issues an **interim** automatic certificate up to the last fully checked night, and the
final one when the sweep completes, or on the 2nd when the last night can no longer be checked. At most one final and one interim
automatic certificate per month (a unique index on month and complete flag); only while the check and `cert_auto` are on and only when at
least one night of that month was checked. Certificates issued again by hand keep the earlier ones (history of 60 months, files pruned with
them); the history and the PDF of the month prefer a final certificate over an interim one. A month whose nightly rows were already pruned
(older than the rows' 400 days) is refused with 409 `certificate_rows_pruned` - the accurate certificate is never replaced by a worse
one (review 13.12 M4).

**PDF:** fpdf2 in the existing render child (`bill_pdf.run_report_child`, the building report's engine and fonts; WeasyPrint not used),
A4, Hebrew right to left first and English: the band with the SmplWise logo and, when white label is on and the installer uploaded a
logo, **the installer's logo beside it** (the light PNG, `white_label`; CR-LOGOS295 section 8: the installer's logo is an addition and never
replaces the SmplWise mark or the "SmplWise Arx" name - see section 5), the site and the month on every page; the headline percentage with
a plain sentence; the counts; per recorder; per camera; the daily detail per camera (strip + gaps); the legend; **how it was checked**
(what the nightly check reads, the thresholds, what "not checked" and "unknown" mean, what the signature proves and what it does not); the
verification block (QR, code, the signing key id "for comparison only", and how to verify: the site's own verification screen, or the
site's public key obtained from the installer through a separate channel - **no public key is printed**, review 13.12 H1). Page X of Y
and the code in every footer. No Home Assistant name. Rendered on the first download (not when issued: a Hebrew document takes 5-20 s on
a loaded PC), in **one pass** (the page count of "page X of Y" is fpdf2's alias, filled in when the file is written; two passes doubled
the shaping time), with a 90 s child timeout plus half a second per camera above 60. The page limit is 120, or 30 + one page per camera on a larger site, and it never refuses a
month: the gap listing is compressed (the first 40, 20, 10, 5 or 2 gaps per camera plus "ועוד X חורים", said once under the legend) until
the document fits (review 13.12 M6). One render at a time: a download waits at most 15 s for the render slot, then answers 503 "busy, try
again shortly" (`retryable`); a failed render is remembered per certificate and language for 5 minutes (review 13.12 M5).

**E-mail:** no transport here (pilot/MONTHLY-REPORT-EMAIL-2650 builds the monthly report e-mail). The hook is a pull:
`services.recording_certificate.attachment(db, settings, month, lang="he") -> (file_name, pdf_bytes) | None` - the newest certificate of
the month, None when none was issued yet or its PDF cannot be made now (the mail then goes without it).

Offline check of the QR text (`SWRC1|...|kid|signature`), with the site's public key (raw 32-byte Ed25519, base 64) **obtained from the
installer through a separate channel** (the installer reads it in Settings > Storage > Evidence signing; never a key printed in a PDF):

```python
import base64
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
text = "<the QR text>"; public_key_b64 = "<the site's public key, from the installer>"
statement, kid, sig = text.rsplit("|", 2)
sig = base64.urlsafe_b64decode(sig + "=" * (-len(sig) % 4))
Ed25519PublicKey.from_public_bytes(base64.b64decode(public_key_b64)).verify(sig, statement.encode())  # raises if changed
```

## 2. API (all under `/api/v1`, wire-modelled, strict)

| Method | Path | Right | What |
|---|---|---|---|
| GET | `/recording-proof/certificates` | reports.building | history (newest month first), the months with checked nights, the next automatic one, `can_issue` |
| GET | `/recording-proof/certificates/{id}` | reports.building | one certificate: the stored document, the QR text, the signature against this installation's keys, the files |
| GET | `/recording-proof/certificates/{id}/pdf?lang=he\|en` | reports.building | the PDF; audited `recording_certificate.download`; `X-Certificate-Code`, `X-Certificate-Sha256` |
| GET | `/recording-proof/certificate.pdf?month&lang` | reports.building | stage 1's address, now the month's newest signed certificate (404 `certificate_not_issued` before one exists) |
| POST | `/recording-proof/certificates` `{month}` | system.configure | issue now (201); audited `recording_certificate.issue`; one every 30 s; 409 no checked night, 422 month not finished |
| POST | `/recording-proof/certificates/verify` `{code}` or `{qr}` | reports.building | check a code or the QR text; audited `recording_certificate.verify` |
| POST | `/recording-proof/certificates/verify-file` (raw PDF, 12 MiB) | reports.building | byte-for-byte check of a PDF handed out, and that certificate's signature |

Settings (`/recording-proof/settings`, system.configure, stage 1's): `cert_auto` (bool, default true), `cert_site_name` (up to 80).
Migration **0237** `recording_certificates` (+ unique automatic certificate per month and complete flag, `trigger` CHECK) and
`recording_certificate_files` (+ `signature_json`, added by an `ALTER TABLE` so the start-up guard adds it to a database that ran an
earlier 0237; every `CREATE` is `IF NOT EXISTS`; guarded like 0232/0233; the number follows the coordinator's plan of 13.12: 0236 is SHIFT-HANDOVER in the 2.64 train, 0238 / 0239 are
SELF-HEAL-2660 / ALARM-PROCEDURE-2660). Eight refusal texts with English (`error_text_en.json`; review 13.12 added
`certificate_rows_pruned`, `certificate_invalid`, 503 `pdf_busy`).

**In the project backup - export only** (lead 13.12, re-review 13.12 N1; `services/backup.py` `EXPORT_ONLY_TABLES`): stage 1's
`recording_proof_days` and both certificate tables are written into every project archive, and the stored PDFs travel as files
(`files/recording_certificates/<id>-<lang>.pdf`, one per certificate and language with a file record) - an off-box copy of the evidence;
each certificate and PDF in it checks offline against the site's public key (the QR text). **A restore never writes them and never
empties them**, in `replace` and in `merge` mode: the live nightly rows, certificates, file records and PDFs stay exactly as they are, and
`recording_certificates/` is not a restorable folder. Why (N1): the nightly rows are not signed, so an archive whose rows were edited to
"every night fine" would let the next certificate - signed by the live key - vouch for a month that never happened, and a `replace`
restore of an older archive would delete certificates a customer already holds. The restore drill lists the three tables as "not restored
by design". See section 8 for the choice and its cost.

## 3. Rights, audit, load

- **The API:** read, download and verify (`GET /recording-proof/certificates`, `.../{id}`, `.../{id}/pdf`, `GET /recording-proof/certificate.pdf`,
  `POST .../verify`, `POST .../verify-file`) need `reports.building` at installation scope; issue (`POST /recording-proof/certificates`)
  and the two settings need `system.configure` (stage 1's manage right).
- **The screens in 2.64:** the certificate card lives only on Settings › Storage and recording plan (`#/system/storage`), and that page
  opens only for `system.configure` (`frontend/src/shell/nav.ts`). So in this version only a system administrator reaches the certificates
  in the UI. A site administrator who holds `reports.building` but not `system.configure` has **no screen** for them - not the building
  report (`screens/infra-report.ts` has no certificate link), no link, no separate verify page; the API answers such a user, but nothing in
  the product calls it for him. The monthly report e-mail (pilot/MONTHLY-REPORT-EMAIL-2650, another branch) attaches the PDF to its
  recipients. Nothing was widened in this version (lead 13.12); a place for building-report readers (for example a "certificates" block in
  the building report) is a follow-up for the owner. A reader without the right does not see the card (403 hides it).
- Audited: issue (who / automatic, month, code), every download (language, code, SHA-256), every verification (how, found, valid).
- Load: issuing reads one month of local rows (no device); the PDF is one render child at a time (a lock: two downloads of a new
  certificate make one file), then served from disk.

## 4. Tests and checks (PC, 13.12, under load, heavy jobs through the shared limiter)

**After the review fixes (13.12 afternoon, head of the fixes `732320233` + the code-pair style fix):**

- `tests/test_recording_certificate_2650.py` (49 tests with parameters, among them the review's probes: an edited `totals_json`, a
  statement copied from another month, an edited `model_json` with the details, an unsigned column changed; a camera excluded mid-month;
  the period before the check hour; interim then final automatic certificate, the add-on back after the check hour, the final one on the
  2nd; the old 0237 database gets the new column and the file runs again harmlessly; a month past the rows' retention refused; the render
  slot waited for at most a short while and a failed render remembered; 120 cameras x 40 gaps within the page limit and inside the render
  budget (42-44 s on this loaded PC, one pass); the gap cap steps; the installer's logo beside the SmplWise logo; no public key in the
  document and the separate-channel wording; "page X of Y" read back on every page in Hebrew and English) with `tests/test_qr_code_2650.py`
  (10), fpdf2 on `PYTHONPATH`, `SW_WIRE_STRICT=1`: **59 tests, 59 passed**.
- One backend run of 31 files through the limiter (the two above, stage 1, the backup and restore files, migrations x2, janitor, wire
  ratchet / route coverage / drift, singletons, signing, white label, English errors, PDF child): **419 tests - 417 passed, 1 failed,
  1 skipped**. The failure is the expected `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final` (237 after
  234 on this branch alone; passes once the 2.64 train merges the branch).
- `ruff` on the changed backend files: clean. `gen_wire_types.py --check`: exit 0. `migration_downgrade_check.py --from 9d6545b87`: PASS.
- Frontend (one limiter slot): eslint on the changed files exit 0; `tsc -p tsconfig.json` exit 0; `tsc -p tsconfig.tests.json` only the
  pre-existing `unit-small-fixes-2631.spec.ts(25,9)` error (not this branch); unit specs **17 passed** (10 + stage 1's 7); `vite build`
  exit 0; evidence (stage 1's spec + this one, desktop + phone): 14 passed, 2 failed - the history test on both projects, at the check
  that "Code" and the code form one box: an inline run of mixed directions is split into three boxes by the bidi order, so the pair is
  now one atomic box (`display: inline-block`). Re-run of this spec after a fresh `vite build` (eslint on the card exit 0, build exit 0): **12 passed** (6 + 6, desktop + phone, 5.1 min). Honest note: the re-run's own preview could not start (port 4653 still held by the first run's preview, my own, left running by the run script's trap); the specs ran against that server, which serves `dist/` from disk - the rebuilt files were served (the code-pair check that failed on the old build passed). The leftover preview was stopped by its process id.
- i18n ratchet exit 0 (`EN_RATCHET.json` unchanged); design ratchet PASS; unused exports `--enforce` OK; impeccable detector on the card:
  no finding.

The earlier rounds' results follow.

Backend, new: `tests/test_recording_certificate_2650.py` **28 tests** (honest counting: fine needs a checked night without gap and with
the target; never-checked nights are "not checked"; a camera gone mid-month counts until its last night, an excluded one is named; the
interim month up to yesterday; gap times local on both DST days of Asia/Jerusalem; address-like names masked, site name fallback; the
site-name setting validated; signature, code and QR verify; the QR checked offline with the public key alone; a changed stored model no
longer verifies; the PDF stored once and an uploaded copy checked byte for byte, a tampered stored file made again; two downloads of a new
certificate render once; a newer certificate of the month; no checked night = no certificate (409); the automatic certificate waits for the
last night, then comes once, stops waiting after the grace and obeys both switches; the janitor throttle; the unique automatic index and the
trigger CHECK; the guard list holds the migration file's real number and the start-up guard recreates both tables; pruning with files; the mail pull; routes - rights, audit of issue / download / verify, rate limit, the stage-1 alias; the
real fpdf2 PDF read back with PyMuPDF in Hebrew and English (numbers, names, code, deterministic bytes, creation date = issue date); the
document's lines and plural words; the render child launched with its own module and limits; the child job with fpdf2 and its page limit).
After the renumbering to 0237 both new files were run again alone (fpdf2 on `PYTHONPATH`, `SW_WIRE_STRICT=1`): **38 tests, 38 passed**.
`tests/test_qr_code_2650.py` **10 tests** (eight reference matrices of `qrcode-generator` 1.4.4, versions 1-21, each equal to ours under
exactly one mask; the chosen mask has the lowest penalty and the size follows the version; a certificate's QR text fits, too much is refused).

Backend, one run of 26 files through the limiter (the two above, stage 1, janitor, body limit, singletons, raw body order, English errors,
step-up gates, migrations x2, plan routes, wire ratchet / route coverage / drift, request strictness, error contract inventory, PDF child,
routers table, building report 215 + slice 3, util3 report, signing, schema probes, gate hygiene, white label), `SW_WIRE_STRICT=1`, fpdf2
on `PYTHONPATH`: **502 tests, 498 passed, 4 failed**:

- `test_mfa_stepup_gates_2490::test_every_listed_exception_names_a_live_route_or_reference` - this branch had listed the GET certificate
  list as an exception, but the scanner walks write routes only. Removed (`599af42e7`); the file re-run alone: **21 passed**.
- `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final` - **expected on this branch alone**: 0237 follows 0234
  here; 0235 and 0236 (SHIFT-HANDOVER) are the 2.64 train's. Passes once the train merges the branch. Re-run after the renumbering to 0237
  (`test_migrations.py` + `test_migrations_263_upgrade.py`): **9 tests, 8 passed, 1 failed** - the same expected failure (237 after 234).
- `test_insight215_report::test_a_real_pdf_renders_through_the_child_with_hebrew` [None] and [fpdf2] - the building report's real render
  child runs with a scrubbed environment and the PC venv has no fpdf2 (`ModuleNotFoundError: No module named 'fpdf'`): BLOCKED on the PC
  (environment, the same 2 as stage 1's run; not this change).

Scripts: `migration_downgrade_check.py --from 9d6545b87` (working tree, after the renumbering) PASS (0237 additive, rollback note); `gen_wire_types.py --check` exit 0
(the `RecordingProof` family now also reads `wire/recording_certificate.py`); wire ratchet PASS (897 = baseline); `api_inventory.py`
2009 routes, unchanged after regeneration (6 new rows + the stage-1 alias line); `wire_route_coverage.py` exit 0; error contract
inventory holds (0 legacy 422 sites); request strictness ratchet 144; backend English errors: 0 without English (5 new texts).

Frontend:

- `tests/unit-recording-cert-2650.spec.ts` (Node, `playwright.unit.config.ts`): **10 passed**, with stage 1's
  `unit-recording-proof-2640.spec.ts` **7 passed** (17 in one run, re-run after the last logic change: 17 passed).
- Shots added by the review round: `details-invalid-*` (a certificate that failed the integrity check), `details-left-*` (a camera
  taken out of the check during the month), `details-low-desktop` (a 640-pixel-high window: fewer cameras per page, no scroll),
  `details-first-mobile`; the others re-shot.
- `tests/evidence-recording-cert-2650.spec.ts` (mocked backend, fresh `vite build` preview on port 4653, 2 workers, desktop + phone)
  together with stage 1's `evidence-recording-proof-2640.spec.ts` (its certificate block removed, the settings card's new fields):
  **12 passed** (8 + 4, desktop + phone, 2.4 min; the final run on the build of `858302988` - three cameras per details page, the pager in
  the dialog footer; an earlier run on the four-per-page build: 12 passed too). Screenshots `docs/evidence/RECORDING-CERT-2650/`: `card-*` (the history), `details-*` (one certificate, a gap list
  open), `verify-ok-*`, `verify-changed-*`, `card-en-*`, `details-en-*`, `settings-*` (each `-desktop` / `-mobile`); stage 1's shots in
  `docs/evidence/RECORDING-PROOF-2640/` refreshed (no certificate block on the proof card).
- PDF pages: `pdf-he-p1..p4.png`, `pdf-en-p1..p4.png` and the PDFs `pdf-sample-he.pdf` / `pdf-sample-en.pdf` - re-rendered after the
  review with the real engine (fpdf2 2.8.9, in-process, one pass) from a synthetic 12-camera month issued automatically (no real site
  data): one camera excluded from the 21st (named on page 1, the orange sentence), white label on with a synthetic installer logo beside
  the SmplWise logo, no public key, the new verification wording, "page X of Y" filled in: Hebrew 4 pages 99 453 bytes, English 4 pages
  72 412 bytes, byte-identical on a second render (deterministic). Found while checking the pages and fixed: the Hebrew page count was
  blank with fpdf2's alias in shaped text and in the Hebrew cut (it has no digits) - that one foot line is now drawn unshaped in the Latin
  cut; fpdf2 garbled the last word of a wrapped Hebrew bullet line - the long method line is now two short ones.
- `tsc -p tsconfig.json`: exit 0. `tsc -p tsconfig.tests.json`: one error, `tests/unit-small-fixes-2631.spec.ts(25,9)`
  (`relay_not_restored`, SMALL-FIXES-2631 on the base - the same one stage 1 reported; none of this branch's files). An earlier run caught
  the card's private `lang` getter shadowing `HTMLElement.lang` (TS2415) - renamed (`58dbcf578`).
- eslint on the changed files: 0 problems. Unused exports `--enforce`: OK (four types made file-local). i18n ratchet
  (`i18n_missing_keys.mjs --ratchet`): exit 0, `EN_RATCHET.json` unchanged, no missing key in this module. Design ratchet: PASS (no count
  above the baseline). impeccable detector on the card and the settings card: no finding.
- `vite build`: exit 0 (the final build for the evidence run: 3 min 40 s). eslint on the card after the last change: 0 errors.

## 5. Known limits (honest)

- **Migration number 0237** comes from the coordinator's plan of 13.12 (0236 = SHIFT-HANDOVER in the 2.64 train, 0238 / 0239 =
  SELF-HEAL-2660 / ALARM-PROCEDURE-2660). The branch is still based before the train, so the contiguity test fails here until the train merges it.
  `GUARDED_MIGRATIONS` names 0237, and `test_the_guard_list_holds_this_migrations_real_number` reads the file's real number, so a later
  rename that forgets the guard list fails.
- **A restore does not bring the evidence back** (N1, section 8): after a disk loss the new installation starts its nightly rows and its
  certificate history afresh (and has its own evidence key - keys/ never travels, T067). The archive still holds the old rows,
  certificates and PDFs, and a customer's PDF or QR text still checks offline against the original installation's public key. Restorable
  evidence would need signed nightly rows and a verified import of old certificates (the old public key as a retired key) - not built,
  open for the owner.
- **The real PDF in the add-on was not rendered**: on the PC fpdf2 2.8.9 runs from a side folder (the venv has no fpdf2); the add-on image
  has fpdf2 2.8.9 + uharfbuzz 0.56.2. The PDF tests render with fpdf2 in-process; the render child itself is covered by a launch test with a
  stub and a child-job test. The runner gate is the proof for the image.
- **Byte-for-byte file check** recognises only files handed out by this installation. A PDF re-saved by a viewer is "unknown file" - the code
  or the QR text still verifies it.
- **A certificate signed with a key that was later rotated** stays valid while the old key is in the key ring (retired keys are kept);
  a certificate pruned from the history (or a copy of the database without it) still reads "genuine, not in this history" by its QR text.
- The QR encoder was checked against eight reference matrices from the frontend's `qrcode-generator` 1.4.4 (versions 1-21, the same
  modules under the same mask); no phone camera scan was done (NOT_RUN).
- The measured page size steps down on the first render of a page (one frame at the larger size on a low window) and grows back when
  the window grows by more than 96 px or the dialog is opened again.
- NOT_RUN: the runner gate, the full backend suite, pixel baselines, any lab / NMC check, a real recorder (none is touched by this change).

## 6. Review of 13.12 (Fable, head `5a9910bab`): 0 critical, 2 high, 7 medium, 16 low - what changed

The lead's decisions, finding by finding (the round-A work of the same day - the backup, the paged phone details, the code kept with its
label - is in `dec29dca3`).

- **H1** The PDF no longer prints the public key and never tells the reader to verify with a key printed in the document. The verification
  block prints the key id "for comparison only" and says, in Hebrew and English: verify on the site's own verification screen, or with the
  site's public key obtained from the installer through a separate channel (`v_how`). The offline snippet above says the same.
- **H2** One integrity function, `recording_certificate.integrity(row, ring, model=None)`, used by the history, the details, verify by
  code / QR text / file, the PDF download, the stage-1 month PDF address and the mail pull. It recomputes the stored document's SHA-256 and
  compares it with the signed statement; it checks that the statement's id, month, first and last day, complete flag and issue time, the
  key id and the code equal the row; with the document, that its id, month, days, trigger and issue time equal the row. Totals and
  percentages come only from the signed statement (the history, the verify answers) or the validated document (the details, the PDF),
  never from `totals_json`. A failing row is "not valid" everywhere (`valid: false`, `problem` = `statement_changed` / `row_changed` /
  `model_changed` / `unknown_key` / the signature's reason), carries no numbers, and no PDF is rendered or served from it (409
  `certificate_invalid`). The card shows a red "לא תקינה" badge, a dash for the share, no PDF button; its details say why and show nothing
  else. Tests: the review's three probes (an edited `totals_json`, a statement copied from another month, an edited `model_json` with the
  details), plus an unsigned column changed in the row.
- **M1** A camera switched off, removed or excluded during the month counts until its last checked night (`left: true`), page 1 names
  it in amber ("מצלמות שהוצאו מהבדיקה במהלך החודש: ..."), the signed statement carries `cameras_left`, and the green "every camera, every
  day" sentence appears only when no camera left (otherwise a separate sentence: every counted day fine, but cameras left). The card's
  details name them too, and the tone is orange.
- **M2** The file records are signed (`SWRCF1|id|lang|sha256|bytes`); byte-for-byte verify checks that signature too.
- **M3** The automatic certificate waits for the sweep of the month's last night to finish; after 6 hours (from the check hour, or from
  the add-on's return) it issues an interim automatic one, then the final one when the sweep completes or on the 2nd. At most one final
  automatic certificate per month (unique index on `(month, complete)` for `trigger = 'auto'`).
- **M4** A month whose first day is older than the nightly rows' retention (400 days) is refused with 409 `certificate_rows_pruned`; the
  month picker offers only months whose nightly rows are still whole, so the accurate certificate is never marked as replaced by a worse one.
- **M5** The render slot is waited for at most 15 s (the mail pull: 120 s), then 503 `pdf_busy` "התעודה בהכנה כרגע. נסו שוב בעוד רגע."
  (retryable); a failed render is remembered per certificate and language for 5 minutes.
- **M6** The page limit never blocks: the gap listing is compressed (first 40 / 20 / 10 / 5 / 2 / 0 gaps per camera plus "ועוד X חורים",
  one note under the legend) until the document fits; the limit is 120 pages or 30 + one per camera. Test: 120 cameras x 40 gaps.
- **M7** The details fit is measured in one step (the cameras whose height covers the overflow leave the page; at one camera, the gap rows
  that overflow), keeps the camera whose gap list is open, does not reset when a phone's URL bar changes the height (only a window that
  grows by more than 96 px, or changes between phone and desktop, chooses again, keeping the first camera of the page). Evidence re-shot:
  the 900-pixel desktop, a 640-pixel desktop, the phone with its URL bar shown.
- **L1 / L2** 0237: every `CREATE` is `IF NOT EXISTS`; `signature_json` is added with `ALTER TABLE`, which the start-up guard
  (`ensure_migration_objects`) runs on a database that ran the earlier 0237 (test).
- **L5** The period ends at the last fully checked night: before the check hour (or while that night's sweep runs) the last day is the
  night before.
- **L8** "Genuine" now adds "compare them with the copy in your hand" (Hebrew and English).
- **L9** (part) IPv6 addresses are masked too.
- **L12** The band draws the white-label installer's logo beside the SmplWise logo when one is set. **Recorded contradiction:** the lead
  asked for "the installer logo and name, with SmplWise as the fallback"; the approved change request CR-LOGOS295 section 8 (which ranks
  above the lead's decision, CLAUDE.md precedence) says the installer's logo is additional and never replaces the SmplWise mark or the
  "SmplWise Arx" name (the `white_label` module says the same). Built per the CR: both logos, the installer's first in reading order; the
  footer keeps "SmplWise Arx". To replace the SmplWise mark the CR must change first - a question for the owner.
- **L13** The details show "excluded now" and "more than 48 gaps on one night: 48 kept", as the PDF does.
- **L14** The PDF routes answer 503 when the database is not open.

**Left as they are (listed):** L3 the `trigger` column name (an SQL keyword SQLite accepts; renaming is churn in a signed field); L4 the
contiguity test until the train merges the branch; L6 no certificate for a month with no checked night (the history simply has no row);
L7 the automatic certificate only for the previous month (a month missed by a long outage is issued by hand); L9 host names, DDNS names
and serials typed into a camera name are printed, and a hard-deleted camera prints its internal id as its name (the nightly rows keep no
name); L10 fonts (Heebo he/la only, like the building report); L11 no cap on manual certificates per month, `LIST_MAX = 72`, no rate limit
on verify; L15 no QR decoder test (reference matrices only, no phone scan); L16 losing `keyring.json` makes every earlier certificate read
"unknown key" (keys must travel with a backup that carries certificates). Also: a development database that ran the earlier 0237 keeps
its old unique index (one automatic certificate per month); the janitor tolerates it (catches the IntegrityError). To my knowledge no
persistent database ran the pilot migration. A very large site renders slowly on its first download: the 120 x 40 test month took about
147 s in two passes on this loaded PC (87 s in one), so the render is now one pass, aims at 50 pages, and the child's timeout grows with the camera count
(120 s for 120 cameras); the test measures it against that budget.

## 7. State at 13.12 17:35 (the PC goes offline for a few hours)

- **Done:** every finding of the 13.12 review answered as the lead decided (section 6: H1, H2, M1-M7 and the cheap lows), plus the two
  PDF defects found on the re-rendered pages; tests and checks in section 4 (backend 59/59 on the two certificate files, 417 of 419 in the
  31-file run with only the expected contiguity failure and 1 skip; frontend eslint, tsc, unit 17/17, build, evidence 12/12 after the
  code-pair fix); change note, evidence shots and PDF pages refreshed; registry row updated; pushed.
- **Left:** the lead's short re-review of the H1 / H2 fixes; the owner's answer on the installer logo (CR-LOGOS295 vs "SmplWise as the
  fallback", section 6 L12); the train merge onto stage 1 (contiguity then passes). The lows listed in section 6 stay open by decision.
- **Next command** (after a resume, from the worktree `C:\cloude\wt-reccert-2650`): `git fetch origin && git status` - then nothing is
  pending on this branch until the re-review answers; a re-run of the certificate tests is
  `cd smplwise_vms/backend && PYTHONPATH=<pdfdeps> python -m pytest tests/test_recording_certificate_2650.py tests/test_qr_code_2650.py`.

## 8. Re-review of 13.12 (Fable, head `11a541636`: MERGE-WITH-NOTES) - N1, N2 and the pre-gate checks

- **N1 (medium) - a restore could forge a "100 %" certificate.** Two fixes were offered: (a) leave the nightly rows and the certificate
  tables out of a restore, keeping the live ones; (b) sign every nightly row and check it when a certificate is built. **Chosen: (a)**,
  the smaller safe fix - one exclusion in `services/backup.py` (`EXPORT_ONLY_TABLES`, out of the restore's table list, out of
  `KEEP_WHEN_ABSENT`, `recording_certificates/` out of `RESTORABLE_ROOTS`; the round-A unsafe-row check and the PDF sweep after a restore
  are gone with it, the drill reports the three tables as "not restored by design"). Nothing in stage 1's writer, no migration, no new
  signed format. (b) would change stage 1's row format, need a migration and a signature check per row and still leave a `replace`
  restore able to delete certificates a customer holds. Cost of (a), said in section 5: a restore onto a new box does not bring the
  evidence back; the archive keeps it. Tests: `test_a_restore_cannot_forge_a_full_month` (an archive with every night "fine", a forged
  100 % certificate, its file record and PDF; restored in `replace` and `merge`: nothing of it is written, the next certificate still
  reads 93.2 %), `test_a_restore_keeps_the_live_evidence_and_the_archive_carries_a_copy` (the archive carries rows and PDF; a later
  certificate and its PDF survive a `replace` restore of the older archive; all verify by code, QR and file),
  `test_an_archive_cannot_vouch_for_a_changed_pdf`, `test_unsafe_certificate_rows_of_an_archive_are_never_read`,
  `test_a_new_installation_restored_from_an_archive_starts_its_evidence_afresh` (the QR text still checks with the old public key), and
  `test_the_evidence_travels_in_every_archive_but_a_restore_never_writes_it`. The forgery and keep-live tests were run against the old
  `backup.py` too: both fail there, so they probe the hole.
- **N2 (low) - the old unique index on (month) survives on pilot databases.** `Database.ensure_migration_objects` (`smplwise/db.py`)
  now compares the stored definition of each index named in `REDEFINED_INDEXES` (only `idx_recording_certificates_auto`) with the
  guarded file's and, when they differ or the index is missing, drops and creates it in one transaction (reported as `index <name>`);
  a second start changes nothing. Test `test_a_pilot_database_with_the_old_auto_index_gets_the_new_one`: a database with the old
  `(month) WHERE trigger = 'auto'` index refuses the month's final automatic certificate after the interim one (IntegrityError); after
  the guard it holds both; idempotent; a missing index is built too. Run against the old `db.py` it fails.
- **Pre-gate: GET routes on the read connection.** `tests/test_get_routes_read_conn.py` on this branch: all four certificate GET routes
  (`/recording-proof/certificates`, `.../{cert_id}`, `.../{cert_id}/pdf`, `/recording-proof/certificate.pdf`) answer while another
  connection holds the write lock (PASSED, together with stage 1's recording-proof routes).
- **Pre-gate: U+203A in Hebrew.** The only Hebrew source line with the forward chevron was stage 1's "switched off" text in
  `frontend/src/i18n/recording-proof.ts` ("בהגדרות › בריאות ועבודות"); it now uses the shared separator ‹ (`CRUMB_SEP`). None of the
  certificate's own strings had it (the PDF's labels are backend text, outside that check).
- **Rights wording (lead's release-notes pass):** section 3 now says what the UI offers - the card only on Settings › Storage, which
  opens for `system.configure` - and that the API itself grants read, download and verify to `reports.building`. No right was widened.
- **Checks of round D** (PC, 13.12 evening, fix `cc9c40cc4`; the lead trimmed the list to this branch's own files because the overnight
  runner gate covers the broad suites): `test_recording_certificate_2650.py` 50 + `test_qr_code_2650.py` 10 + `test_get_routes_read_conn.py`
  764 + `test_migrations.py` 7 = **831 passed, 0 failed, 0 skipped** (`SW_WIRE_STRICT=1`, fpdf2 on `PYTHONPATH`); ruff clean;
  `gen_wire_types --check` exit 0. Through the limiter: eslint exit 0; tsc app exit 0, tsc tests only the pre-existing
  `unit-small-fixes-2631` error (not this branch's); `unit-uxfix-rtl` + `unit-recording-cert-2650` **24 passed**; vite build exit 0;
  `evidence-recording-cert-2650` **12 passed** (desktop + phone, a fresh preview on a private port; the UI did not change, so the committed
  shots were kept). **NOT_RUN in round D:** the broad backup / restore files and `test_migrations_263_upgrade.py` (the contiguity test,
  expected to fail until the train merges the branch) - a queued run was cancelled on the lead's instruction; the full backend and
  frontend suites; pixel baselines; the runner gate; lab / NMC; the migration downgrade check (no migration changed since its PASS).

## 9. Release gate 2640r1 (14.12 night): the tablet failure of the history test

- **What failed:** `evidence-recording-cert-2650.spec.ts:240` on the tablet project only (1024x768), also when run alone: after c0's gap
  list was opened, page 2 of the details showed 2 cameras where the spec expected 3.
- **Cause: the spec, not the product.** The details dialog measures its page size (section 1, `fitDetail`): a 1440x900 laptop holds three
  cameras with an open list of four gaps; at 768 pixels that does not fit, so the camera at the end of the page leaves it in one step (c0,
  whose list is open, stays). The dialog does not scroll, and every camera is still reachable, now on 5 pages instead of 3
  (`docs/evidence/RECORDING-CERT-2650/details-tablet.png`: two cameras, the open list of four gaps, "1 / 5" in the footer). The later pages
  keep the measured size until the dialog opens again or the window grows (section 5). The spec had the desktop's counts written in.
  Without an open list the tablet holds three cameras (the low-window test already checked that and passed in the gate).
- **Fix** (branch `fix/2640r1-CERT` from `release/2640-all`, spec only): after the list opens, the spec waits until the dialog fits,
  reads the page size, requires 3 on the desktop project and 1-3 elsewhere, and then works out c4's page and the last page's count from it.
- **Checks** (PC, through the limiter, a fresh preview on a private port): eslint 0; tsc tests 0; vite build 0;
  `evidence-recording-cert-2650` on desktop + tablet + mobile **18 passed**. NOT_RUN: the other gate suites (the train reruns the gate).
