# MONTHLY-REPORT-EMAIL-2650 - the full monthly building-manager report, by e-mail

Branch `pilot/MONTHLY-REPORT-EMAIL-2650`, from `origin/release/2632-all` at `2d186436f`. Not merged, no tag. Targets the combined 2.64.0 release (lead, 13.12; first planned for 2.65). The train merges it; the branch is not
rebased here.
PC only: no runner, no device, no lab, no real e-mail (every send in the tests goes to a fake SMTP sender).

Source: ideas page 12.12, idea 5 ("דוח חודשי מלא למנהל הבניין, במייל"). The owner left the page unanswered, so its recommendations
apply. The report itself, its PDF child and the monthly delivery ledger already existed (CR-INSIGHT215, UTIL3-2571, INSIGHTS-HOLD-2580).
This row adds the missing sections, the printed design, the e-mail with the PDF attached, the per-person recipients, a test send, the
delivery log and the retry.

## 1. What a manager gets

On the chosen day and time (site time zone), every chosen person receives one e-mail:

- subject `Arx · <report title> <month> · <site name>`;
- a short text: the summary lines, then one short line naming the sections with nothing to report this month (10.12);
- the full report as a PDF attachment (a setting: on for a delivery first set up from 2.64.0 on, off for one stored by 2.63; see 10.2). When
  RECORDING-CERT-2650 is in the build, the month's signed recording certificate goes along as a second attachment (10.13).

The PDF has these parts:

- **Cover:** the site name, the month, the period, the time zone, and up to six headline figures.
- **Contents:** in two columns, with page numbers.
- **Omitted list:** the sections left out for a reason other than "nothing to report" (permission, module or switch off, not measurable),
  each with its reason. A section with nothing to report gets no row and no box (10.12).
- **Sections:** one per chosen section.
- **Page furniture:** a running band with the site and the title from page 2 on, and "page X of Y" on every page.

## 2. Sections

The new sections use only data Arx already keeps:

| section | permission (on top of `reports.building`) | source | content |
|---|---|---|---|
| `costs` (service costs) | tickets module on + `tickets.costs.view` | `costs_report.visible_rows`, the caller's own view | approved / waiting per currency, split by kind (labor, parts, travel, other), per department; the month by approval date |
| `water` | water module on + `water.view` | the water store (litres, shown in m³) | per meter: this month, previous month, same month last year, data coverage; the daily column chart; water alerts by kind |
| `incidents` | incidents module on + `events.read` | `incidents` | opened / closed / open at month end; median time to acknowledge and to close; by source and by floor. Titles are never printed |
| `uptime` (camera and recorder availability) | `events.read` | the offline notifications, clipped to the month and to the span the notification retention still holds (10.3) | average availability, cameras fully up, outages, time down; the lowest cameras and every recorder, each with an availability bar; "measured from <date>" when the kept span starts after the month start |

A section with nothing measured in the month is **omitted** with the reason `no_data`. It is never printed as an empty table, and
(owner decision 13.12, 10.12) it gets no row or box anywhere. The empty sections are named once, in one short line at the end of the
report and of the e-mail. Service requests are the exception: zero requests is a real answer.

This applies to the sections that existed before 2.64.0 too:

- A configured device with a quiet month still shows, for example a generator with no alerts.
- A site with nothing configured for a section gets `no_data`.
- When no section has data, the summary is omitted with `no_data` too. Before, it simply disappeared.

Omitted reasons: `not_permitted`, `module_off`, `switch_off`, `no_data`, and for the availability section `source_off` (the camera
disconnection alerts are off) and `short_history` (the kept alert history covers under half of the month). See 10.3.

Charts are inline SVG and support the numbers; they do not replace them:

- daily columns for electricity and water, with the month's peak day marked and a dashed average line;
- availability bars for the uptime section.

**Sections added later.** A section added in a later version joins a site's saved choice automatically **on the screen**. A section the
site removed on purpose stays removed. The monthly **e-mail** holds the new sections back until a manager saves the section choice
(10.2). The rules:

- `insights.report.known_sections` records the section list the choice was made from;
- `LEGACY_SECTIONS` is the pre-2.64.0 list (the 2.63 sections), used when no record exists. This is the frontend's `storedPicks` rule too.

## 3. The PDF

- **Primary engine:** WeasyPrint over `building_report_layout.html_of`. It renders in the isolated render child that already existed
  (`building_report_pdf.render`, with no network and with page and size limits). The bundled Heebo fonts are embedded.
- **Page numbers:** `counter(page)` / `counter(pages)` in the page margin. The contents page numbers come from
  `target-counter(attr(href), page)`.
- **Direction:** the HTML is `dir="rtl"` for Hebrew. Numbers inside a Hebrew line are isolated left to right, so "+3.6%" no longer
  prints as "3.6%+". A figure with a Hebrew unit keeps the line's direction (number first, then the unit). The fallback engine does the
  same with a left-to-right mark (10.4).
- **Fallback engine:** fpdf2 over `plain_lines`, used when WeasyPrint or Pango cannot load. It now has:
  - the cover lines;
  - a running band from page 2;
  - "page X of Y" (two passes);
  - bold headings.
- **Fallback fixes:**
  - The Latin and Hebrew faces now fall back to each other. Before, an English report dropped Hebrew names and the shekel sign.
  - On an English page, a left-to-right mark ends each Hebrew run. Before, "אחזקה: 21 / 19" printed as ":אחזקה21 / 19".
- **Branding:** the PDF shows no Home Assistant name or mark (a test checks this). The cover carries the SmplWise logo that the bill PDF
  already ships.

## 4. Delivery

### 4.1 Channel (decision for the lead)

E-mail goes through the **existing outgoing-mail channel** (`services/notify_email.py`, the SMTP settings of the notifications
screen). No new transport, no Home Assistant notify service.

- **Secrets:** the SMTP password stays in its secret file. It is never in a setting, a log line, an audit row or a ledger row. A test
  checks the logs and the audit for the password and for the addresses.
- **Attachments:** `notify_email` gained attachments (`Attachment`, at most 8 MB, `application/pdf`).
- **When the PDF cannot be attached:**
  - a render timeout is retried with the row;
  - any other PDF failure, or a file over the limit, sends the text alone, and the reason is recorded on the sent row.

### 4.2 Recipients and permissions

The settings card has a recipients table. It lists only the people who may read the report (`reports.building`), with their roles.
The server answers only those people. Everyone else is a count with no name, address hint or roles. The one exception is a person who
was chosen and has since lost the permission: they are listed by name only, so a manager can take them off the list (10.6).
For each person there are two choices:

- **their own e-mail:** the address from their profile, shown masked as `d***@example.com`;
- **WhatsApp:** the existing channel.

The notification-group addresses stay available as before. A person's own e-mail that is also a group address gets one e-mail, not two.
That e-mail is the person's **own view**, built with their permissions (10.11). If the person has lost the permission, the address gets
the group copy, as before.

Who may do what:

- To see or change the setup: `insights.manage`.
- To turn the delivery on: also `system.configure`, and a complete setup (422 `setup_incomplete`).
- A person picked without `reports.building` is refused (422 on the field).
- When the month's mail is built, each person's own report uses their own permissions. A person who lost the permission is skipped
  with the reason `not_permitted`.

### 4.3 Schedule (DST)

The schedule is a day of the month (1-28) and a local time, in the site's IANA zone. Everything is stored and compared in UTC. The
local instant comes from `temperature.local_instant`:

- A time that does not exist (the spring-forward night) moves forward by the gap. Example: 02:30 on 27.03.2026 in Israel is sent at
  03:30 summer time.
- A time that occurs twice (the fall-back night) takes its first occurrence.

The card shows the next send. Tests cover January, July and the two DST nights, plus `America/New_York`.

### 4.4 Log, retry, test, audit

- **Ledger:** `insights_report_sends`, one row per recipient per month. It already existed, with the claim / recover / unknown-outcome
  rules.
- **Automatic retry:** a failed attempt waits 5, 20 and then 60 minutes. After 4 attempts the row is `failed`. A failure is retried
  only when nothing can have left. Once the whole message was written, a timeout or a reset is `failed / unknown_outcome`, and that is
  never retried automatically (10.1).
- **Delivery log:** the card shows the latest ledger rows (`LOG_ROWS`): month, recipient (a person by name, an address masked), channel, status, reason, attempts and time.
  Six rows are shown, with "show all".
- **Manual retry:** `POST /reports/building/delivery/retry` with `{month, include_unknown}`. It queues the month's rows again from
  their first attempt:
  - failed rows;
  - rows skipped for a reason that may be fixed since;
  - `unknown_outcome` rows, only with the flag, because they may already have arrived.

  The delivery must be on, or the answer is 409 `delivery_off`.
- **Send test now:** `POST /reports/building/delivery/test` with `{to: "me" | <address key>}`. It needs `insights.manage` **and**
  `reports.building`. The address key is an HMAC under the installation's messaging key (10.6). The test:
  - it sends the previous month's report now, with the caller's permissions and the PDF when attaching is on;
  - it is never written to the monthly ledger, and the card shows it as the last test;
  - its rate limit is shared with the mail test: 3 a minute per user (429 + Retry-After);
  - refusals: 409 `email_not_configured`, 422 `no_address`, 403 `not_permitted`.
- **Audit:** every change, test and retry writes an audit row:
  - `reports.building.delivery.update`;
  - `reports.building.delivery.test` (denied when 403);
  - `reports.building.delivery.retry`.

  No audit row holds an address or a number.

### 4.5 Switches and defaults

- Both switches are off by default, like every insight module:
  - the report: `reports.building.enabled`;
  - the delivery: `enabled: false`.
- The recording certificate has its own switch on the delivery, `attach_certificate`, off by default (re-review M3, 11.3).
- A delivery first set up from 2.64.0 on attaches the PDF by default. A delivery stored by 2.63 reads "attach" as off. Either way it is
  a switch on the card.
- Nothing new is sent on a site until a manager turns it on:
  - a site whose delivery was off sends nothing;
  - a site whose delivery was already on keeps exactly its 2.63 mail (the same sections, no attachment) until a manager saves the
    section choice or turns on the attachment (10.2, test `test_an_upgraded_delivery_sends_exactly_what_2_63_sent_until_the_section_choice_is_saved`).

## 5. UI (settings card, report preview)

Everything is built from the real shared components, in the insights module's existing look:

- `sw-table` for the recipients, the log and the new preview tables;
- `sw-checkbox` for the selection lists;
- `sw-toggle` for single on/off settings.

There is no new palette, no permanent banner and no inner scroll box (the old scroll box was removed and replaced by "show all"). The
design ratchet is at its baseline: native-table 58, hand-switch 158, scroll-container 13.

On a wide window (1180 px and up) the settings cards flow in two columns. The delivery card spans both columns
(`column-span: all`), because its recipients table and delivery log need the full width; in half a column the log was cut.

The report preview shows the four new sections. Hebrew is the default; every new string also has its English text.

## 6. Migration

**None.** The ledger, settings and audit tables already existed.

If a later change needs one, take the next free number after the other 2.64.0 rows:

| number | row |
|---|---|
| 0234 | RECORDING-PROOF-2640 |
| 0234 | SITE-HANDOVER-2640 (to be renumbered by the train builder) |
| 0237 | RECORDING-CERT-2650 (renumbered from 0236 on its branch) |

So the next number is **0238**.

## 7. Merge notes (for the train builder)

- **RECORDING-PROOF-2640 / RECORDING-CERT-2650** add a `recording` section in the same files (`insights_common.SECTIONS`,
  `insights_access`, `building_report.py`). Keep both lists:
  - add `recording` to `SECTIONS` (for example after `uptime`) and to the frontend `SECTION_IDS`.
  - **Do not add `recording` to `LEGACY_SECTIONS` or `LEGACY_SECTION_IDS`.** These lists are "the sections of the last release before
    this one" (2.63). `recording` and this row now ship in the same 2.64.0 release, so `recording` is a new section like costs or water:
    an upgraded delivery holds it until a manager saves the section choice (10.2). (Earlier text said to add it if 2.64 shipped it
    first; with one combined release that case no longer exists.)
  - The new layout prints any section it has no own body for through `building_report.section_html`, so `recording` needs no layout
    change. A month with no recording data must be omitted with reason `no_data`: the owner rule of 10.12 then names it in the end line
    and prints no box.
- **RECORDING-CERT-2650 attachment hook:** nothing to resolve. `insights_delivery.certificate_of` imports
  `services.recording_certificate` lazily and calls its `attachment(db, settings, month, lang)`; on a build without that module the
  report goes alone (10.13). Since the re-review it also reads that module's public `newest_for_month(conn, month)` (its `complete`
  field) to know whether the month's final certificate exists (11.4); a module without it means "unknown", and nothing is waited for.
  After the merge, run `tests/test_monthly_report_review_2650.py -k "certificate or switch"` and
  `tests/test_recording_certificate_2650.py` together once.
- **Shared files:**
  - `error_text_en.json`: two lines appended at the end. Keep both sides.
  - `scripts/gen_wire_types.py`: one family (`Insights`) added. Keep both sides.
  - `wire_ratchet_baseline.json`: insights 9 -> 7. Re-run `scripts/wire_ratchet.py --ratchet` after the merge.

## 8. Evidence

All under `docs/evidence/MONTHLY-REPORT-EMAIL-2650/`, made from invented data (example names, no real site):

- **`pdf/fallback-fpdf2-{he,en}.pdf` + `-p1/-p2.png`:** the fallback engine, rendered on this PC. This is a real product render.
- **`pdf/weasyprint-{he,en}.pdf` + `-p1..p5.png`:** the **real WeasyPrint render**, made on the runner inside the built add-on image
  (review fix 10.5).
- **`pdf/layout-approx-chromium-{he,en}-p1..p5.png`:** the same HTML printed by Chromium on the PC, an approximation that is kept for
  comparison. Chromium has no running band and no target-counter.
- **`ui/`:** the delivery card (on, with a log) and the new preview sections at 1440, 1920, 1024 and 390, light and dark. These come
  from `tests/evidence-insights.spec.ts -g "shots 2650"` with `SW_SHOTS_DIR` set.

## 9. Checks

See the row report in the registry and section 9.1 below. Runs are on the PC, not the runner.

### 9.1 Results

All runs are on the workstation, 13.12.2026, against the code in this commit unless a line says otherwise.

| check | result |
|---|---|
| `pytest tests/test_monthly_report_email_2650.py` | 28 passed, 0 failed, 0 skipped (junit counts) |
| related backend suite, 25 files, at `bcb674755` | 541 tests: 505 passed, 6 failed, 2 errors, 28 skipped. Triage below |
| the 11 report files again, after the fixes (see the triage) | 3 files: 80 passed; 8 files: 89 tests, 88 passed + 1 expectation fixed, then that file 4 / 4 |
| frontend unit `tests/unit-insights.spec.ts` | 13 passed |
| final frontend pass, after the full-width delivery card (CSS) and the screenshot-test fix | `tsc` app + tests exit 0; `eslint src/insights/styles.ts` 0; `vite build` exit 0 |
| evidence `tests/evidence-insights.spec.ts`, desktop + mobile, 2 workers (final pass) | 54 tests: 50 passed, 4 skipped (the two screenshot tests in both projects, without `SW_SHOTS_DIR`) |
| screenshots `-g "shots 2650"` with `SW_SHOTS_DIR` (final pass) | 1 passed, 25 pictures in `ui/` |
| `ruff check` on the changed backend files and tests | all checks passed |
| `tsc --noEmit` (app, tests, scripts) | exit 0, 0 errors |
| `eslint` on the 8 changed source files | 0 errors. The two spec files are outside the lint config (ignored pattern) |
| `node scripts/i18n_missing_keys.mjs` | exit 0. The `i18n/insights` catalogue has 354 keys and 0 missing / gap / placeholder |
| `scripts/i18n_backend_errors.py` | Hebrew refusals without English: 0 (the two new texts are in `error_text_en.json`) |
| `scripts/design_ratchet.py` | no count above the baseline: native-table 58, hand-switch 158, scroll-container 13, color-literal 1984, undefined-token 0 |
| `scripts/gen_wire_types.py --check` | exit 0 (`wire-insights.ts` up to date) |
| `scripts/wire_ratchet.py` | 895 unmodelled JSON routes (baseline 895; insights 9 -> 7, lowered with `--ratchet`) |
| `error_contract_inventory.py`, `request_strict_ratchet.py`, `wire_route_coverage.py` | exit 0 |
| impeccable detector on the changed UI and the PDF layout | no findings |

NOT_RUN here:

- the WeasyPrint render (not installed on the PC);
- the runner gate;
- the lab;
- a real SMTP server (every send goes to a fake sender).

Triage of the first suite run (every item is fixed or explained):

- **Fixed in the code:** `test_every_requested_section_is_shown_or_omitted_with_a_reason`. When every section was `no_data`, the
  summary vanished without a reason. It is now omitted with `no_data`.
- **Fixed in the tests**, because `no_data` changed what they assumed:
  - `test_the_runs_follow_the_setting` x3 seeded no generator, so the section is now left out. The test now seeds one generator.
  - `test_the_report_states_the_covered_span_of_the_state_history` now also expects the summary in the omitted list.
- **Workstation only:** `test_a_real_pdf_renders_through_the_child_with_hebrew[None|fpdf2]`.
  - The render child runs with a scrubbed environment, and this PC's virtualenv has no fpdf2 (the add-on image has it).
  - With a local fpdf2 put on the child's path by a scratch pytest plugin (not in the repository), both pass. They are in the 80 above.
- **Not from this change:** `tests/test_bill_pdf.py::test_logo_refusals` x2 ERROR at setup.
  - The test id holds a large PNG byte string, and pytest's `PYTEST_CURRENT_TEST` variable passes the Windows limit of 32767
    characters.
  - The file is unchanged here; this is Windows only.
- **Skips:** all 28 are in `test_bill_pdf.py`: 25 need WeasyPrint, 2 need poppler (neither is on this PC), and 1 is POSIX only.

## 10. Review fixes (Fable review of `761677cc1`: 1 HIGH, 5 MEDIUM, 5 LOW)

The lead's decisions, item by item. New tests are in `tests/test_monthly_report_review_2650.py` unless a line says otherwise.

### 10.1 HIGH: a month mailed again after a timeout

- `notify_email.smtp_send` now reports how far the session got (`MailError.may_have_left`):
  - it watches smtplib's DATA step: the DATA command, the message upload, and the closing `\r\n.\r\n`;
  - once the whole message, closing dot included, has been written, a timeout or a reset means the server may have the mail, so
    `may_have_left = True`;
  - a reply to the dot (4xx / 5xx), or any failure before the dot, can never have left.
- `insights_delivery._deliver_email`:
  - `may_have_left` -> `failed / unknown_outcome`, with no automatic retry;
  - the row is only offered by "did not arrive - send again" (`include_unknown`), and that button now asks for confirmation;
  - only a failure where nothing can have left is retried (5 / 20 / 60 minutes).
- A test send that may have arrived answers `unknown_outcome`.
- **Size-aware DATA timeout:** `data_timeout(size) = min(120, TIMEOUT_S + size / 100 KB)` seconds, so 10 s + 1 s per 100 KB, at most
  120 s. The overall deadline of a test send still caps it.
- **Tests, all against the in-process fake SMTP server** (`tests/fake_smtp.py` gained `after_dot` = hang / drop / a reply line, and
  `after_dot_delay`):
  - hang and reset after the dot: `may_have_left`, and the server holds the message;
  - 451 and 554 to the dot, 450 to RCPT, 451 to DATA: never `may_have_left`;
  - an upload broken before the dot: not handed;
  - a server that scans for 1.5 s passes with the size-aware timeout and fails with the plain one;
  - the formula values.
- **The reviewer's probe as a regression test:** `test_a_report_the_server_may_have_taken_is_never_resent_automatically`. Each address is
  handed over **once** across five passes, and the rows end `failed / unknown_outcome / 1 attempt`. The probe showed 4 hand-overs per
  address.

### 10.2 Upgrade widening

- A stored delivery document without `attach_pdf` (stored before 2.64.0) reads as `False`. A delivery first set up from 2.64.0 on stores
  its choice (`True` by default).
- New key `sections_known` in the delivery document:
  - a document stored before 2.64.0 lacks it and reads as the sections 2.63 had (`LEGACY_SECTIONS`);
  - a save from 2.64.0 on writes the full list.
- `delivery_sections(conn)`:
  - the delivery sends the saved choice minus any section that neither the delivery nor the section choice has seen;
  - those sections are *held* (`held_sections` in `GET /reports/building/delivery`);
  - they join once a manager saves the section choice, and this version's screen sends every section it lists as `known`.
- The card shows one quiet line above the sections, with no banner: "נוספו חלקים חדשים לדוח - בחרו אם לכלול אותם".
- Tests:
  - a document stored before 2.64.0 (no `attach_pdf`, no `email_users`, no `sections_known`, a two-section choice, no known mark) sends
    exactly those two sections without a file;
  - after a settings save with `known`, nothing is held;
  - a never-saved choice keeps the 2.63 default (the sections 2.63 had);
  - a fresh delivery sends every section with the file.

### 10.3 Availability: only what was measured

- The covered span starts at `max(month start, now - retention_days)` (`notify_settings`, default 30).
- If the span starts after the month start, the percentages are computed over the span, and the section, the summary line and both
  PDFs say "נמדד מ־<date>" / "Measured from <date>". This is the `history_cover` pattern of doors and waste.
- The section is omitted with a reason in two cases:
  - `source_off`: `camera.offline` is disabled;
  - `short_history`: the kept span is under half of the month.
- A recorder is listed only while `recorder.unreachable` is on.
- No camera is ever printed at 100% without a measurement.
- The existing clipping test now sets retention to 90 days.

### 10.4 Fallback engine bidi

- `building_report_engine._rtl_numbers` puts a left-to-right mark (U+200E) before a signed number, a percentage or an amount of money
  in a right-to-left line.
- A probe on this PC measured fpdf2 ignoring LRI / PDI: the PDI was drawn as a glyph. The mark works: the glyph positions put "-" left
  of "6".
- Read-back test: the rendered Hebrew fallback PDF contains "+3.6%" and "-6.8%", and never "3.6%+" or "6.8%-".
- The fallback evidence is regenerated. The sample now also shows "נמדד מ־04.09.2026" on the availability line.

### 10.5 Real WeasyPrint render (run on the runner, 13.12.2026)

- **Where:** inside the built add-on image on the runner (`smplwise-gate/amd64-addon-smplwise_vms:gate`: WeasyPrint 70.0, Python
  3.12.16), with this branch's `smplwise` package mounted, `--network none`.
- **When:** the runner was idle (no release gate, Playwright, vendor acceptance or nightly running). It was checked right before.
- **How:** through the product path, `building_report_pdf.render(model, engine="weasyprint")`. That is the isolated render child with
  its limits. `LAST_ENGINE` confirmed `weasyprint`, not the fallback.
- **Model:** the invented sample model of the evidence (he and en).
- **Result, both languages:** 5 pages. Proven on the real engine:
  - the cover;
  - the two-column contents with real page numbers (`target-counter` works);
  - the running band from page 2;
  - "page X of Y";
  - the availability bars and the "נמדד מ־04.09.2026" note.
- **Fonts:** `pdffonts` lists HeeboHe / HeeboLa (regular and bold) embedded as subsets.
- **Text read-back** (`pdftotext`): "+3.6%" and "-6.8%" three times in each language, never "3.6%+" or "6.8%-", and no "Home
  Assistant".
- **Files:** `pdf/weasyprint-{he,en}.pdf` and `pdf/weasyprint-{he,en}-p1..p5.png` (80 dpi, `pdftoppm` in the same image). The runner
  copy was removed afterwards.

### 10.6 Masking and keys

- `recipients()` answers only people who may read the report, plus `ineligible`, a count.
- A chosen person who lost the permission is listed with `no_permission`, no hint and no roles.
- The test picker key is `HMAC(installation messaging key, address)[:16]`. The ledger key stays the plain hash, which is never sent to
  a client by the picker. The old hash is refused (422 `no_address`).

### 10.7 Missed month

- On a pass, if the previous month's send time fell after `enabled_at` and that month was never planned:
  - within the first 7 days of the next month it is sent late, and the log marks it "נשלח באיחור" (`late` on the row);
  - after day 7 its rows are recorded `skipped / missed`, which "send again" can still queue.
- The search reaches at most one month back.
- Re-review L2 (11.5): only when the delivery was on with a complete setup since before that month's send time.

### 10.8 Cost split

- `split_within` scales labour / parts / travel / other to the approved amount, with largest-remainder rounding, when they add up to
  more than the approved amount.
- The heading then reads "Split by kind (pro rata to the approved amount)".

### 10.9 Subject

`ne.oneline(..., MAX_SUBJECT)`. A site name with CR/LF can no longer fail every row as `invalid`.

### 10.10 Log texts

- New texts (he + en): `no_user`, `restart_before_send`, `not_sent`, `claimed`, `missed`, and `channel_unavailable` (found by the new
  test).
- A row in flight (`failed / claimed`) shows "בשליחה" ("Sending"), not failed.
- A backend test checks that every reason the ledger can hold has words in both languages and is in `LOG_REASONS`.

### 10.11 Smaller points

- The test send also requires `reports.building` (403, no mail).
- A person whose own address is also a group address gets their own view, once. The group row is not planned. The address match
  ignores case.
- A stale client that saves without `known` cannot drop the new sections. Sections the client did not know keep their state.
- The layout and the plain lines print a generic label for an unknown water-alert kind or incident source, instead of raising
  `KeyError`.
- "Did not arrive - send again" asks for confirmation.
- Not changed: the claim owner token (review 11, first bullet). It is theoretical with one worker, and not in the lead's decisions.

### 10.12 Owner decision 13.12: empty sections are left out completely

- A section with nothing to report this month (`no_data`) gets no row, no box and no "no data" text:
  - not in the PDF's "not included" list;
  - not in the fallback PDF's lines;
  - not in the e-mail;
  - not in the screen's "not included" card.
- **The one exception:** a single short line at the very end names the empty modules, for example
  "אין מה לדווח החודש: מים, אירועים" / "Nothing to report this month: Water, Incidents". It appears:
  - in the WeasyPrint PDF, after the last section (`data-nothing`);
  - as the last line of the fallback PDF;
  - in the e-mail body, as the last row after the summary, in the text and in the HTML;
  - in the WhatsApp text;
  - on the screen, under the report.
- The summary is not a module and is never named.
- Sections left out for another reason (no permission, module or switch off, not measurable) keep their row with the reason.
- If every left-out section was empty, there is no "not included" list at all.
- The model still records `no_data`, because the screen's section picker reads it.
- Code: `building_report.listed_omitted` / `nothing_parts` / `nothing_line`, the layout cover and end, `plain_lines`,
  `insights_delivery.email_message` / `whatsapp_text`, and the frontend `splitOmitted` in `insights/model.ts` used by
  `screens/infra-report.ts`.
- Tests:
  - backend, he + en: `test_an_empty_section_gets_no_box_and_is_named_once_in_one_line_at_the_end`;
  - backend: `test_only_empty_sections_left_out_means_no_not_included_list_and_none_empty_means_no_line`;
  - backend, a fallback-PDF read-back: `test_the_fallback_pdf_names_the_empty_sections_once_and_prints_no_no_data_row`;
  - frontend unit: `splitOmitted`;
  - frontend evidence: the "not included" card and the line.
- Evidence, from invented data with water and incidents empty, in `docs/evidence/MONTHLY-REPORT-EMAIL-2650/pdf/`:
  - `owner-rule-fallback-{he,en}-p1.png`: the cover, whose "not included" list now holds only the switched-off section;
  - `owner-rule-fallback-{he,en}-last.png`: the end line;
  - `owner-rule-email-{he,en}.txt`: the e-mail text, whose last row is the end line.

### 10.13 2.64.0: the recording certificate goes along (lead, 13.12)

The lead moved this row into the combined 2.64.0 release, together with RECORDING-CERT-2650. The feature stays behind its switches
(the report switch and the delivery's `enabled`, both off by default; 4.5).

- **The pull.** When the delivery attaches the report PDF, `insights_delivery.certificate_of(db, settings, month, lang, room)` asks
  RECORDING-CERT-2650's hook `recording_certificate.attachment(db, settings, month, lang)` for the month's newest signed certificate and
  adds it as a second attachment. The mail's note then says so: "גם תעודת ההקלטה החתומה של החודש מצורפת." / "The month's signed
  recording certificate is attached too."
- **Clean degrade.** The report goes alone, with no error and no ledger reason, when:
  - the module is not in the build (ImportError);
  - the module has no `attachment`;
  - the hook answers None (no certificate yet, or its PDF cannot be made now);
  - the hook raises (logged as a warning, never a failed row);
  - the answer is not a PDF, or its name is not ASCII;
  - report and certificate together would pass the one attachment cap (`MAX_ATTACHMENT_BYTES`), so the message never grows past the
    size the mail channel accepts or the size-aware DATA timeout was set for.
- **Scope.**
  - The certificate is asked for only when the report PDF is attached. A delivery without the file sends no certificate either.
  - The pull happens once per (month, language) in a pass.
  - Monthly mail and test send carry the same files.
  - The janitor now passes `settings` to `process`, and the test-send route passes it to `send_test`.
  - Reading a certificate needs `reports.building`, which every recipient of the report already holds (10.6).
- **Tests:** in `tests/test_monthly_report_review_2650.py`, 8 tests:
  - `test_the_months_recording_certificate_goes_along_when_that_row_is_in_the_build`;
  - `test_without_a_usable_certificate_the_report_goes_alone`, over 6 variants: absent, no_hook, none, raises, not_pdf, too_big;
  - `test_with_the_file_off_the_certificate_is_not_asked_for`.
  - They stand a module in for RECORDING-CERT-2650, so they pass with or without that row merged.
- **Version wording.** "before 2.65" now reads "before 2.64.0", and "stored by 2.64" now reads "stored by 2.63", in code comments,
  test names and this note. `LEGACY_SECTIONS` itself is unchanged: it was always the 2.63 list.

### 10.14 The report's own render budget

- `building_report_pdf.render` used the bill's 20 s child timeout (`SW_BILL_PDF_TIMEOUT_S`), which was set for a one-page bill. The
  report is now a five-page Hebrew document with a cover, contents and charts, and the fallback engine lays it out twice for "page X
  of Y". On this loaded PC the real-child test `test_insight215_report.py::test_a_real_pdf_renders_through_the_child_with_hebrew`
  overran 20 s inside a full suite and passed alone. In production, an overrun meant a month mailed without its PDF.
- The report now has its own budget: 60 s by default, set by `SW_REPORT_PDF_TIMEOUT_S` and clamped to 10-120 s. The CPU cap stays
  5 s above the budget. The bill keeps its 20 s.
- The fallback's counting pass no longer writes a file: it returns the page count only. Font subsetting was measured at about a
  quarter of a pass (he 3.1 s for two passes, of which 0.7 s was output). The footer is drawn inside the bottom margin, so both passes
  break the pages alike.
- Test: `test_the_report_child_gets_its_own_time_budget_not_the_bills`. It checks 60 s by default, the clamp at both ends, and one
  `output()` per fallback render.
- Not measured: the render time on the installation's own hardware. The real WeasyPrint render on the runner (10.5) finished inside
  the old 20 s.

### 10.15 Hebrew mail and WhatsApp text keep the sign before the number

- A mail or chat client applies the same bidirectional algorithm as the PDF. A Hebrew summary line printed "6.8%-" there too.
- The fallback's left-to-right mark (10.4, `_rtl_numbers`) is now applied to the Hebrew summary lines of:
  - the e-mail text body;
  - the e-mail HTML body;
  - the WhatsApp text (after `clean`, which strips bidi marks).
- English lines are unchanged.
- Test: `test_the_hebrew_mail_and_whatsapp_text_keep_the_sign_before_the_number`.
- Evidence: `docs/evidence/MONTHLY-REPORT-EMAIL-2650/pdf/owner-rule-email-{he,en}.txt` (the owner-rule sample, 10.12).

### 10.16 Results of the review round (13.12.2026, workstation unless stated)

Backend, junit counts:

| run | code | result |
|---|---|---|
| related suite, 31 files (limiter) | review fixes, before 10.12 | 619 tests: 618 passed, 1 failed, 0 skipped. The failure was `test_insight215_report.py::test_a_real_pdf_renders_through_the_child_with_hebrew[fpdf2]`, `pdf_timeout` at 20 s under load. Alone, 2 / 2 passed. Answered by 10.14 |
| 8 files: review, email, insight215_report, util3_report, util3_delivery, notify_lang_senders, insights_hold, fix_core3 | + 10.12, 10.13 | 124 tests: 122 passed, 2 failed (the same real-child test, both engines, `pdf_timeout` at 20 s) |
| the 8 files + `test_pdf_child_2440.py` + `test_insight215_slice3.py` | + 10.14 | 182 tests: 182 passed, 0 failed, 0 skipped |
| review, email, notify_lang_senders, insight215_slice3, util3_delivery | + 10.15 (final code) | 127 tests: 127 passed, 0 failed, 0 skipped. Of these, `test_monthly_report_review_2650.py` ran 44 |

`ruff check` on every changed backend file and test: all checks passed (final code).

Frontend (owner-rule code; later edits there were comments only):

| check | result |
|---|---|
| `tsc` app + tests | exit 0 |
| `vite build` | exit 0 |
| evidence `tests/evidence-insights.spec.ts`, desktop + mobile, 2 workers | 62 tests: 58 passed, 4 skipped (the screenshot tests without `SW_SHOTS_DIR`). Includes the owner-rule test in both projects |
| screenshots `-g "shots 2650"` | 1 passed. 25 pictures; 2 changed (`delivery-card-1440/1920-light.png`) |
| unit `tests/unit-insights.spec.ts` | 16 passed (including `splitOmitted`) |
| `eslint` on the 8 changed source files | 0 errors. The two spec files are ignored by the lint config |

Static checks (after 10.12 and 10.13), all exit 0:

- `design_ratchet.py`: no count above baseline (px-literal 25497 against 25509);
- `i18n_missing_keys.mjs`;
- `i18n_backend_errors.py --check` (0 without English);
- `gen_wire_types.py --check`;
- `wire_ratchet.py`;
- `error_contract_inventory.py --check`;
- `request_strict_ratchet.py --check` (144);
- `wire_route_coverage.py`;
- `ruff --select F smplwise`.

Done earlier in this round:

- the real WeasyPrint render on the runner, inside the add-on image (10.5);
- the fallback evidence read-back (10.4).

NOT_RUN:

- the runner gate;
- the lab;
- a real SMTP server;
- a WeasyPrint re-render after 10.12. The runner sample has no empty section, so its pages would not change; the end line is covered by
  the layout test and the fallback read-back;
- the hook tests against the real RECORDING-CERT-2650 module (they use a stand-in; see the merge note in section 7);
- the render time on the installation's own hardware.

## 11. Re-review fixes (Fable re-review of `0770f711d`: 0 CRITICAL, 0 HIGH, 3 MEDIUM, 5 LOW)

The re-review confirmed HIGH #1 (no automatic resend of a report the server may have taken) fixed on every path. The lead decided each
finding; all are fixed on this branch except L5 (out of scope).

### 11.1 M1: one file-name rule for every attachment

- `notify_email.attachment_name_ok(name)` is the one rule: a non-empty ASCII string of at most 120 characters (`MAX_ATTACHMENT_NAME`),
  with no `/`, `\`, `"`, CR, LF or NUL.
- `build_message` refuses a file with a bad name (`MailError("invalid")`) by this rule, as before.
- `certificate_of` now checks the same rule. A bad name is logged and the certificate is dropped, so the report goes alone. Before, a
  bad name passed `certificate_of`, then `build_message` refused the whole message and the month failed for every recipient.
- Tests: `test_one_file_name_rule_for_every_attachment` (the rule, and that the send refuses exactly what is dropped) and
  `test_without_a_usable_certificate_the_report_goes_alone_and_says_so[name0..name7]`: empty, `a/b.pdf`, `a\b.pdf`, `a"b.pdf`,
  `a\r\nb.pdf`, NUL, a 125-character name, a Hebrew name.

### 11.2 M2: the janitor pass has a budget

- One pass makes at most **one row's heavy step**: a report render, or a certificate pull, that the pass has not made yet. The next
  row that needs another one is handed back exactly as it was before the claim (`_release`: status, reason, `finished_at`; `attempts`
  untouched) and counted as `deferred`. The next pass takes it first (its `not_before` is unchanged).
- A pass takes **no further row after 90 s** (`PASS_BUDGET_S`). The rows left are not touched and stay due.
- Rows that reuse this pass's render and pull still go out in the same pass (the notification addresses share one report).
- Nothing is lost: a handed-back row is `queued` / `held` / `retry` as before. Nothing is sent twice: the row is released only while
  it is still this pass's claim, before `_begin_send`.
- Tests: `test_one_pass_makes_one_heavy_step_and_hands_the_next_row_back_untouched` (two distinct reports: pass 1 renders one and
  defers the other, pass 2 sends it; every recipient once) and `test_a_pass_takes_no_more_rows_once_it_has_run_its_time` (a stand-in
  clock).
- The janitor runs the delivery once a minute, so ten distinct reports (people with other permissions or another language) go out
  over about ten minutes. `test_notify_lang_senders_2520.py::test_the_report_language_may_be_each_recipients_own` now runs two passes
  (an English and a Hebrew report).

### 11.3 M3: the certificate is its own switch, off by default

- New delivery setting `attach_certificate`, "צרף תעודת הקלטה חודשית" / "Attach the monthly recording certificate". It is off by
  default and stored as a boolean; anything other than `true` reads as off.
- The switch's note says what it means: "התעודה החתומה מפרטת את כל המצלמות באתר, גם מצלמות שהדוח לא כולל." / "The signed certificate
  lists every camera on the site, including cameras the report leaves out."
- **Who may turn it on:** only a holder of `reports.building` (403 otherwise, audited as denied). Turning it off needs only the card's
  own permission (`insights.manage`). The card shows the switch locked, with the reason, to someone without the permission
  (`can_certificate` in the view).
- **Where it is offered:** only in a build that has the recording certificate (`certificate_available` in the view). A build without it
  refuses to turn it on (422 on `attach_certificate`), and a switch left on there sends the report alone with no note.
- It goes only with the report PDF. With the PDF off, the switch is locked and says why, and nothing is pulled.
- The test send follows the switch.
- Wire: `DeliveryConfig.attach_certificate`, `DeliveryView.certificate_available`, `DeliveryView.can_certificate` (generated types
  regenerated).
- Tests: `test_the_certificate_is_its_own_switch_off_by_default_and_only_a_report_reader_turns_it_on`,
  `test_without_the_certificate_in_the_build_the_switch_is_not_offered_and_cannot_be_turned_on`,
  `test_a_switch_left_on_in_a_build_without_the_certificate_sends_the_report_alone_without_a_note[absent|no_hook]`; frontend unit
  "re-review M3 / L1 ..." and three evidence tests "re-review M3: ..." (hidden without the certificate; off by default, says every
  camera, saves `attach_certificate: true`, locked with the PDF off; locked without the permission).
- Evidence: `docs/evidence/MONTHLY-REPORT-EMAIL-2650/ui/delivery-certificate-{1440-light,390-light,390-dark}.png` (the PDF row and
  the certificate row).

### 11.4 L1: the month waits for its final certificate, then decides once

- **Ready** means the month has a final certificate: `recording_certificate.newest_for_month(conn, month)` answers a row with
  `complete` set. The automatic job issues it after the month's last checked night. A final one a manager issued by hand counts too,
  because it is the one the pull attaches (the module orders final before interim).
- With the switch on and the month not yet decided:
  - not ready and less than 6 h (`CERT_WAIT_S`) after the month's scheduled send time: the row is held `certificate_wait` and looked at
    again every 15 min (`CERT_LOOK_S`), the last look exactly at the end of the 6 h. Nothing is rendered or sent; no attempt counts;
  - otherwise the month is **decided once**: `attach` if the final certificate was pulled and fits, else not. The decision is stored
    in the settings key `insights.delivery.certificate` (`{month: {attach, why, at}}`, the newest 6 months kept). The first decision
    stored wins.
- Every later row of the month follows the decision, so every recipient gets the same attachments:
  - decided "attach" but this row's pull fails: the row is tried again (`retry / certificate_unavailable`); on its last attempt it
    goes without the certificate, and the mail says so;
  - decided "not attached": no pull; the mail says the certificate was not ready yet (`why = not_ready`), or that it is not attached
    this time (`why = unusable`, it existed but could not go along). Both add "אפשר להוריד אותה ב-Arx." / "it can be downloaded in
    Arx."
- Readiness unknown (a certificate module without `newest_for_month`, or an unreadable state): nothing is waited for; the pull
  decides.
- The test send never waits; it attaches the certificate if one can be pulled now, else it says so.
- New ledger reasons with words (he + en): `certificate_wait`, `certificate_unavailable`.
- Tests: `test_the_month_waits_for_its_final_certificate_then_every_recipient_gets_it`,
  `test_after_six_hours_without_its_certificate_the_month_goes_without_it_and_says_so_once_for_all` (a row of the same month sent
  later, after the certificate arrived, still goes without it), `test_a_failed_pull_in_a_month_that_carries_the_certificate_is_tried_again_not_sent_different`.

### 11.5 L2: no late month for a setup finished later

- New settings key `insights.delivery.ready_since`: since when the delivery has been on (`enabled` with `enabled_at`) with a complete
  setup (`setup_problems` empty: channel, mail, recipients, the report switch). Every pass notes it before `missed()`; it is written
  only when the state changes and cleared when the setup stops being complete.
- `missed()` catches a month up only if `ready_since` is set and not later than that month's send time. A month the site could not send
  at its time is never sent late, and is not recorded `missed` either.
- An existing site keeps its behaviour after the first pass of the new code: the stamp starts then. A month whose send time fell
  before the first pass of the upgraded add-on is not caught up (at most one month, only when the server was down over the send time
  across the upgrade).
- Tests: `test_a_month_is_never_sent_late_because_the_setup_was_completed_after_its_send_time`,
  `test_a_month_is_caught_up_only_if_the_delivery_was_ready_before_its_send_time`; the three missed-month tests of 10.7 seed the stamp.

### 11.6 L3: one shared sign helper

- `_NUM`, `_LEADS` and `rtl_numbers` moved to `building_report_extra.py` (pure text). The fallback engine imports it (under its old
  name `_rtl_numbers`), and the mail and WhatsApp text (`_signs_ltr`) import it from there; no private import across modules.
- Test: `test_the_sign_helper_is_one_shared_function`.

### 11.7 L4: a broken render-time setting falls back safely

- `bill_pdf._env_number` (used by both the bill and the report time budgets) returns the default for an empty, unreadable, nan or
  infinite value. Before, `nan` passed the clamp. This changes the bill's reading too: `inf` used to clamp to the upper bound, it now
  reads as the default.
- Test: `test_a_broken_render_time_setting_falls_back_to_60_s[nan|NaN|inf|-inf|1e999|empty|spaces|abc|60s]`.

### 11.8 L5: out of scope

- The installation's notification-mail queue (`notify_email` outbox) does not honour `MailError.may_have_left`, so a timeout after the
  closing dot can resend an alert mail. It does not touch the monthly report; follow-up row for the notification queue.

### 11.9 Results (13.12.2026, workstation)

Backend (final code):

| run | result |
|---|---|
| limiter run, 9 files: review, email, notify_lang_senders, insight215_slice3, util3_delivery, insights_hold, fix_core3, insight215_report, bill_pdf | 279 test entries: 248 passed, 28 skipped (WeasyPrint and poppler not on this PC, one POSIX-only limit), 1 failed, 2 errors. The failure was `test_notify_lang_senders_2520.py::test_the_report_language_may_be_each_recipients_own`: two languages are two reports, and M2 now sends the second one on the next pass. The test was changed to say so (two passes); rerun 15 / 15 passed. The 2 errors are one `test_bill_pdf.py::test_logo_refusals[...logo_too_large]` case, at setup and teardown: its test id is longer than the Windows environment limit (`PYTEST_CURRENT_TEST`, 32767 characters). That test file is unchanged; the error is Windows-only and not caused by this round |
| `test_monthly_report_review_2650.py` alone | 73 passed |
| `test_janitor.py` + `test_notify_email.py` | 67 passed |
| `test_notify_lang_senders_2520.py` after the test change | 15 passed |
| final rerun (limiter, 13.12 22:02): review, email, notify_lang_senders | 116 passed (73 + 28 + 15), 0 failed, 0 skipped |

`ruff check` on every changed backend file and test: all checks passed.

Train pre-gate rule `unit-uxfix-rtl.spec.ts` (no Hebrew source line with U+203A): checked with a script that applies the same rule to `frontend/src`. This branch adds one U+203A, in an English JSDoc comment (`api/insights.ts`), which the rule allows; the only hits are in the two exempt WisKey mirror files. The spec itself was not run (the lead narrowed the final runs). `tests/test_get_routes_read_conn.py`: NOT_RUN for the same reason; this branch adds no GET route (`GET /reports/building/delivery` exists on `main` and still uses `current_principal_ro` + `get_read_conn`; it only gained its wire model).

Static checks, exit 0: `gen_wire_types.py --check` (after regenerating `wire-insights.ts`), `wire_ratchet.py` (895, equal to the
baseline), `i18n_missing_keys.mjs`.

Frontend:

| check | result |
|---|---|
| `tsc` app + tests (limiter) | exit 0, exit 0 |
| `eslint` on the 6 changed source files | exit 0 |
| unit `tests/unit-insights.spec.ts` | 17 passed (including "re-review M3 / L1") |
| `vite build` | exit 0 |
| evidence `tests/evidence-insights.spec.ts`, desktop + mobile, 2 workers (11.4 min under load) | 70 tests: 60 passed, 6 skipped (screenshot tests without `SW_SHOTS_DIR`), 4 failed. The 3 new "re-review M3" tests passed in both projects. The 4 failures are older delivery-card tests, each in one project only (desktop: "the PDF attachment is a choice", "send a test now", "without system.configure the switch stays locked"; mobile: "the monthly delivery stays off until it is set up"). In all four, the delivery card was not on the page within the 5 s wait ("element(s) not found"); each passed in the other project. Rerun alone on 13.12 at 22:07 (own port 4729, desktop + mobile, 2 workers): 8 passed in 1.1 min, so the failures were the 5 s wait under load, not the code |
| screenshots `-g "shots 2650 certificate switch"` | 1 passed; 3 new pictures `ui/delivery-certificate-*.png` |

NOT_RUN: the runner gate; the lab; a real SMTP server; the hook against the real RECORDING-CERT-2650 module (stand-ins are used; see
section 7).

### 11.10 State at 13.12 17:35, closed at 22:10

- At 17:35 (PC offline): every fix and test was in (WIP head `952499250`); 4 older evidence tests waited for a rerun.
- 22:10: the rerun passed (8 / 8, 11.9), the final backend rerun passed (116 / 116), and section 10.2 now says "before 2.64.0" like the
  code. Nothing is left on this row; it goes to the 2.64.0 train with no further review (lead).
