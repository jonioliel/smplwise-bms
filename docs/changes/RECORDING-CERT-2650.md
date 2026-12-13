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
  added on the 17th is judged on 17..30, the days before are "not in service" and in no total. A camera no longer in the system counts
  until its last checked night. A camera excluded from the check with no night in the month is **named** as excluded, not counted;
- a month still running (issued by hand) is an **interim** certificate up to yesterday and says so in the list, the details and the PDF;
- the DST night: a gap in the repeated hour of the autumn change prints its UTC offset (`(UTC+03:00)` / `(UTC+02:00)`), the 23- and
  25-hour days are counted as their real length;
- names only: a camera name that looks like an IPv4 or MAC address is masked (`•••`); no address, serial, credential or picture.

**Signed** (`services/signing.py`, the installation's Ed25519 evidence key, the manifest pattern of the evidence bundles):

- a statement line `SWRC1|id|month|first|last|complete|issued at|cameras|camera days|fine days|percent|gaps|gap seconds|not checked|
  unknown|below|model sha256` is signed with `signing.sign_manifest`; the SHA-256 of the stored document inside it ties every number of the
  certificate to the signature;
- a **verification code** of 16 characters (`XXXX-XXXX-XXXX-XXXX`, Crockford base 32 of SHA-256(signature); case, spaces, dashes, O/0
  and I/L/1 forgiven when typed);
- a **QR code** (a new pure-Python encoder, `services/qr_code.py` - the backend had none) with the statement, the key id and the
  signature: it can be checked **offline** with the public key from Settings > Storage > Evidence signing (snippet below);
- the PDF handed out is stored (`/data/recording_certificates/{id}-{lang}.pdf`) and its SHA-256 recorded, so a PDF someone sends back is
  checked **byte for byte**; the next download is the same file. The file record is **signed** too (`SWRCF1|id|lang|sha256|bytes`, the
  same key): only a record with this installation's signature makes a file "handed out here" - a record written straight into the
  database or brought by a restore never does (the download is made again from the signed model, an uploaded copy reads "unknown file").

**Where:**

- **Storage and recording plan** (אחסון ותוכנית הקלטה), a new card under the nightly proof card: the history (month, period, the result
  with a green / orange badge - never red, the certificate reports, it does not alarm -, gaps, days not checked, the code, automatic or by
  whom, "interim", "a newer certificate exists"), six rows per page; **PDF** in the page's language; **details** (a dialog: signature
  state, six counts, a legend, per camera a strip of one square per day - fine, gap, below the target, both, unknown, not checked, not in
  service - and its gap table, paged), problems first, the camera pager in the dialog footer: three cameras and six gaps per page on a
  900-pixel-high window, **one camera and three gaps per page on a phone**; a lower window gets smaller pages, measured (a camera fewer,
  down to one, then a gap fewer, down to two) - the dialog never scrolls; "Code" and the code stay together on one line (the code an LTR
  isolate), the same for the key id); **issue now** (a month that has checked nights; a manager only);
  **verify** (a dialog: the code, the text of the QR code, or the PDF file - "genuine", "genuine, and a newer one exists", "not found here",
  "changed after it was issued" in plain words). No inner scroll: pages, never a scrolling list. No banner.
- **Health and jobs** settings card (stage 1's): two new fields - "issue the certificate automatically on the 1st" (on by default) and the
  site name printed on the certificate (empty = the handover form's site name, else the site names).

**Automatic on the 1st:** the housekeeping pass (`services/janitors.py`, a new step "recording certificate", recorder installations only,
looks at most every 5 minutes) issues the previous month's certificate once the night of its last day was checked for every camera, or 3
hours after the check hour of the 1st, whichever comes first - only while the check and `cert_auto` are on and only when at least one night
of that month was checked. One automatic certificate per month (a unique index); certificates issued again by hand keep the earlier ones
(history of 60 months, files pruned with them).

**PDF:** fpdf2 in the existing render child (`bill_pdf.run_report_child`, the building report's engine and fonts; WeasyPrint not used),
A4, Hebrew right to left first and English: the band with the installer's logo (`white_label`), the site and the month on every page; the
headline percentage with a plain sentence; the counts; per recorder; per camera; the daily detail per camera (strip + gaps); the legend;
**how it was checked** (what the nightly check reads, the thresholds, what "not checked" and "unknown" mean, what the signature proves and
what it does not); the verification block (QR, code, key id, public key). Page X of Y and the code in every footer. No Home Assistant name.
Rendered on the first download (not when issued: a Hebrew document takes 5-20 s on a loaded PC), with a 90 s child timeout and 120 pages
at most.

**E-mail:** no transport here (pilot/MONTHLY-REPORT-EMAIL-2650 builds the monthly report e-mail). The hook is a pull:
`services.recording_certificate.attachment(db, settings, month, lang="he") -> (file_name, pdf_bytes) | None` - the newest certificate of
the month, None when none was issued yet or its PDF cannot be made now (the mail then goes without it).

Offline check of the QR text (`SWRC1|...|kid|signature`), with the public key (raw 32-byte Ed25519, base 64) from Settings > Storage:

```python
import base64
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
text = "<the QR text>"; public_key_b64 = "<from Settings > Storage > Evidence signing>"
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
Migration **0237** `recording_certificates` (+ unique automatic certificate per month, `trigger` CHECK) and `recording_certificate_files`
(guarded like 0232/0233; the number follows the coordinator's plan of 13.12: 0236 is SHIFT-HANDOVER in the 2.64 train, 0238 / 0239 are
SELF-HEAL-2660 / ALARM-PROCEDURE-2660). Five new refusal texts with English (`error_text_en.json`).

**In the project backup** (lead 13.12; `services/backup.py`): stage 1's `recording_proof_days` and both certificate tables are project
tables, and the stored PDFs travel as files (`files/recording_certificates/<id>-<lang>.pdf`, one per certificate and language with a
file record). An archive written before the tables keeps the current rows (`KEEP_WHEN_ABSENT`): an older backup never erases the evidence.
A restore writes only well-formed rows (a certificate id of 16 hex characters - it names the PDF -, a known language and trigger; anything
else is skipped as unsafe) and only files under `recording_certificates/` that a restored record names; a `replace` restore removes the
stored PDFs of certificates the restored project no longer has (logged; the restore answer's wire model is closed). On the same
installation a restored certificate verifies by code, QR text and file, and its PDF is served from the archive's copy. **On another
installation** (keys/ never travels, so the evidence key differs) the certificate is found but reads "signed with a key this system does
not know", and its file records are not trusted - see section 5.

## 3. Rights, audit, load

- Read, download and verify: `reports.building` (whoever may read the building report and the stage-1 recording section). Issue and
  settings: `system.configure` (stage 1's manage right). A reader without the right does not see the card (403 hides it).
- Audited: issue (who / automatic, month, code), every download (language, code, SHA-256), every verification (how, found, valid).
- Load: issuing reads one month of local rows (no device); the PDF is one render child at a time (a lock: two downloads of a new
  certificate make one file), then served from disk.

## 4. Tests and checks (PC, 13.12, under load, heavy jobs through the shared limiter)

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
- `tests/evidence-recording-cert-2650.spec.ts` (mocked backend, fresh `vite build` preview on port 4653, 2 workers, desktop + phone)
  together with stage 1's `evidence-recording-proof-2640.spec.ts` (its certificate block removed, the settings card's new fields):
  **12 passed** (8 + 4, desktop + phone, 2.4 min; the final run on the build of `858302988` - three cameras per details page, the pager in
  the dialog footer; an earlier run on the four-per-page build: 12 passed too). Screenshots `docs/evidence/RECORDING-CERT-2650/`: `card-*` (the history), `details-*` (one certificate, a gap list
  open), `verify-ok-*`, `verify-changed-*`, `card-en-*`, `details-en-*`, `settings-*` (each `-desktop` / `-mobile`); stage 1's shots in
  `docs/evidence/RECORDING-PROOF-2640/` refreshed (no certificate block on the proof card).
- PDF pages: `pdf-he-p1..p4.png`, `pdf-en-p1..p4.png` and the PDFs `pdf-sample-he.pdf` / `pdf-sample-en.pdf` - rendered with the real
  engine (fpdf2 2.8.9, in-process) from a synthetic 12-camera, 2-recorder month (no real site data): Hebrew 4 pages 98 437 bytes, English
  4 pages 71 287 bytes, byte-identical on a second render (deterministic).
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
- **A restore onto another installation** brings the certificates and their PDFs back, but they verify only where the evidence key that
  signed them is in the key ring - keys/ never travels in a backup (T067). There they read "signed with a key this system does not know";
  the QR text still checks offline against the original installation's public key. Open question for the owner: carry the public part of
  the old key (recommendation: in the encrypted section of the backup, imported as a retired key on an explicit restore choice) - not built.
- **The real PDF in the add-on was not rendered**: on the PC fpdf2 2.8.9 runs from a side folder (the venv has no fpdf2); the add-on image
  has fpdf2 2.8.9 + uharfbuzz 0.56.2. The PDF tests render with fpdf2 in-process; the render child itself is covered by a launch test with a
  stub and a child-job test. The runner gate is the proof for the image.
- **Byte-for-byte file check** recognises only files handed out by this installation. A PDF re-saved by a viewer is "unknown file" - the code
  or the QR text still verifies it.
- **A certificate signed with a key that was later rotated** stays valid while the old key is in the key ring (retired keys are kept);
  a certificate pruned from the history (or a copy of the database without it) still reads "genuine, not in this history" by its QR text.
- The QR encoder was checked against eight reference matrices from the frontend's `qrcode-generator` 1.4.4 (versions 1-21, the same
  modules under the same mask); no phone camera scan was done (NOT_RUN).
- The measured page size steps down on the first render of a page (one frame at the larger size on a low window) and grows back only when
  the window is resized or the dialog is opened again.
- NOT_RUN: the runner gate, the full backend suite, pixel baselines, any lab / NMC check, a real recorder (none is touched by this change).
