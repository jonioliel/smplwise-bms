# MONTHLY-REPORT-EMAIL-2650 - the full monthly building-manager report, by e-mail

Branch `pilot/MONTHLY-REPORT-EMAIL-2650`, from `origin/release/2632-all` at `2d186436f`. Not merged, no tag. Planned for 2.65.
PC only: no runner, no device, no lab, no real e-mail (every send in the tests goes to a fake SMTP sender).

Source: ideas page 12.12, idea 5 ("דוח חודשי מלא למנהל הבניין, במייל"). The owner left the page unanswered, so its recommendations
apply. The report itself, its PDF child and the monthly delivery ledger already existed (CR-INSIGHT215, UTIL3-2571, INSIGHTS-HOLD-2580).
This row adds the missing sections, the printed design, the e-mail with the PDF attached, the per-person recipients, a test send, the
delivery log and the retry.

## 1. What a manager gets

On the chosen day and time (site time zone), every chosen person receives one e-mail:

- subject `Arx · <report title> <month> · <site name>`;
- a short text: the summary lines and the omitted sections;
- the full report as a PDF attachment (a setting, default on).

The PDF has these parts:

- **Cover:** the site name, the month, the period, the time zone, and up to six headline figures.
- **Contents:** in two columns, with page numbers.
- **Omitted list:** the sections that are not in the report, each with its reason.
- **Sections:** one per chosen section.
- **Page furniture:** a running band with the site and the title from page 2 on, and "page X of Y" on every page.

## 2. Sections

The new sections use only data Arx already keeps:

| section | permission (on top of `reports.building`) | source | content |
|---|---|---|---|
| `costs` (service costs) | tickets module on + `tickets.costs.view` | `costs_report.visible_rows`, the caller's own view | approved / waiting per currency, split by kind (labor, parts, travel, other), per department; the month by approval date |
| `water` | water module on + `water.view` | the water store (litres, shown in m³) | per meter: this month, previous month, same month last year, data coverage; the daily column chart; water alerts by kind |
| `incidents` | incidents module on + `events.read` | `incidents` | opened / closed / open at month end; median time to acknowledge and to close; by source and by floor. Titles are never printed |
| `uptime` (camera and recorder availability) | `events.read` | the offline notifications, clipped to the month | average availability, cameras fully up, outages, time down; the lowest cameras and every recorder, each with an availability bar |

A section with nothing measured in the month is **omitted** with the reason `no_data` ("no data this month"). It is never printed
as an empty table. Service requests are the exception: zero requests is a real answer.

This applies to the sections that existed before 2.65 too:

- A configured device with a quiet month still shows, for example a generator with no alerts.
- A site with nothing configured for a section gets `no_data`.
- When no section has data, the summary is omitted with `no_data` too. Before, it simply disappeared.

Omitted reasons: `not_permitted`, `module_off`, `switch_off`, `no_data`.

Charts are inline SVG and support the numbers; they do not replace them:

- daily columns for electricity and water, with the month's peak day marked and a dashed average line;
- availability bars for the uptime section.

**Sections added later.** A section added in a later version joins a site's saved choice automatically. A section the site removed on
purpose stays removed:

- `insights.report.known_sections` records the section list the choice was made from;
- `LEGACY_SECTIONS` is the pre-2.65 list, used when no record exists. This is the frontend's `storedPicks` rule too.

## 3. The PDF

- **Primary engine:** WeasyPrint over `building_report_layout.html_of`. It renders in the isolated render child that already existed
  (`building_report_pdf.render`, with no network and with page and size limits). The bundled Heebo fonts are embedded.
- **Page numbers:** `counter(page)` / `counter(pages)` in the page margin. The contents page numbers come from
  `target-counter(attr(href), page)`.
- **Direction:** the HTML is `dir="rtl"` for Hebrew. Numbers inside a Hebrew line are isolated left to right, so "+3.6%" no longer
  prints as "3.6%+". A figure with a Hebrew unit keeps the line's direction (number first, then the unit).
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
For each person there are two choices:

- **their own e-mail:** the address from their profile, shown masked as `d***@example.com`;
- **WhatsApp:** the existing channel.

The notification-group addresses stay available as before. A person's own e-mail that is also a group address gets one e-mail, not two.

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
- **Automatic retry:** a failed attempt waits 5, 20 and then 60 minutes. After 4 attempts the row is `failed`.
- **Delivery log:** the card shows the latest ledger rows (`LOG_ROWS`): month, recipient (a person by name, an address masked), channel, status, reason, attempts and time.
  Six rows are shown, with "show all".
- **Manual retry:** `POST /reports/building/delivery/retry` with `{month, include_unknown}`. It queues the month's rows again from
  their first attempt:
  - failed rows;
  - rows skipped for a reason that may be fixed since;
  - `unknown_outcome` rows, only with the flag, because they may already have arrived.

  The delivery must be on, or the answer is 409 `delivery_off`.
- **Send test now:** `POST /reports/building/delivery/test` with `{to: "me" | <address key>}`:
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
- Once the delivery is on, attaching the PDF is on by default; it is a switch on the card.
- Nothing new is sent on a site until a manager turns the delivery on.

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

If a later change needs one, take the next free number after the 2.64 and 2.65 rows:

| number | row |
|---|---|
| 0234 | RECORDING-PROOF-2640 |
| 0234 | SITE-HANDOVER-2640 (to be renumbered by the 2.64 train builder) |
| 0236 | RECORDING-CERT-2650 |

So the next number is **0237**.

## 7. Merge notes (for the train builder)

- **RECORDING-PROOF-2640 / RECORDING-CERT-2650** add a `recording` section in the same files (`insights_common.SECTIONS`,
  `insights_access`, `building_report.py`). Keep both lists:
  - add `recording` to `SECTIONS` (for example after `uptime`) and to the frontend `SECTION_IDS`.
  - **If 2.64 ships `recording`, add it to `LEGACY_SECTIONS` and `LEGACY_SECTION_IDS` too.** These lists are "the sections of the last
    release before 2.65". Without this, a site that unticked `recording` in 2.64 would see it come back.
  - The new layout prints any section it has no own body for through `building_report.section_html`, so `recording` needs no layout
    change.
- **Shared files:**
  - `error_text_en.json`: two lines appended at the end. Keep both sides.
  - `scripts/gen_wire_types.py`: one family (`Insights`) added. Keep both sides.
  - `wire_ratchet_baseline.json`: insights 9 -> 7. Re-run `scripts/wire_ratchet.py --ratchet` after the merge.

## 8. Evidence

All under `docs/evidence/MONTHLY-REPORT-EMAIL-2650/`, made from invented data (example names, no real site):

- **`pdf/fallback-fpdf2-{he,en}.pdf` + `-p1/-p2.png`:** the fallback engine, rendered on this PC. This is a real product render.
- **`pdf/layout-approx-chromium-{he,en}-p1..p5.png`:** the WeasyPrint HTML printed by Chromium as an **approximation**:
  - WeasyPrint is not installed on this PC (only in the add-on image), and nothing is downloaded for this row;
  - Chromium has no running band and no target-counter, so the contents page numbers and the band are missing in these pictures only;
  - the real WeasyPrint render is NOT_RUN here; the runner is the proof.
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
