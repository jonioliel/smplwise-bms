# SITE-HANDOVER-2640 - one-click site handover report (PDF) and the equipment register

Branch `pilot/SITE-HANDOVER-2640`, cut from `origin/release/2631-all` at `1c3ab802e`. Owner ideas page 12.12
(`private/planning/ideas_2026-12-12_HE.html`, card 2 "דוח מסירה ופנקס ציוד"); merged only after the owner's choice, no train
merge, no tag. PC only: no runner, no lab, no device, no Home Assistant, NVR, go2rtc or WisKey contact - fakes and the static demo.

## 1. What the user gets, and where

| Asked | Where |
|---|---|
| One-click site acceptance PDF | Settings > Readiness and handover, the second tab (`הגדרות › מוכנות ומסירה`, `#/system/readiness?tab=handover`; the first address `#/system/handover` lands there - section 7): the report card and ONE "הורדת PDF" button; `GET /api/v1/reports/handover.pdf?copy=installer\|customer&lang=he\|en`. Also linked from the readiness screen's hand-over card |
| Site name and date | the cover line: `handover.site_name`, else the names of the sites of the map; the local date of the installation's time zone; the customer name recorded with the readiness hand-over and the installer company's name (white label) when present |
| Every recorder and camera: current snapshot, name, area / room, stream settings, retention, firmware and model where known, online state | recorders: name, make, model, firmware, cameras, state (from the recorder's last camera sync), last seen; cameras (enabled only; disabled ones are counted in a note): name, recorder and channel, floor (map anchor) and room (the camera room rule of WALL-ROOMS-2630), state, last seen, main / sub stream (codec, resolution, fps from the stored encoding; bitrate from the storage report), retention (measured days and configured expiry from the storage report already in memory; "not measured" otherwise), model / firmware where the camera described itself (network scan), a current picture |
| The readiness score with its explanation | score, level, the advice line (met / below, the hand-over is still allowed), how the score is calculated, every check with its status and summary |
| Open issues | the readiness checks not done, then open device-fault / system notifications in the document's language (`handover.include_issues`) |
| Signature lines for installer and customer | the last section, with the names filled where known |
| Equipment register | the same screen: every recorder, camera and intercom station Arx knows, with install date, warranty end, supplier / invoice note and serial number; edit dialog; 8 rows a page (5 on a phone), a filter (all / recorders / cameras / stations / warranty ending); printed in the PDF (`handover.include_register`) |
| Warranty ending soon = orange health notice, with a days setting | health report check `warranty` (status warn = level warning: orange, never the top banner, HEALTH-WARN-2620) when a warranty ends within `handover.warranty_notice_days` (default 30, 0 = off); the screen marks the rows and offers the filter |
| Every behaviour is a setting | 11 `handover.*` settings (below), edited in the screen's settings dialog, `PUT /reports/handover/settings` |
| Generating the PDF needs the reports right | new permission `reports.handover` (site_admin, system_admin; next to `reports.building`) |
| Editing the register needs system.configure, audited like other config changes | `PUT /equipment-register/{kind}/{id}` and `PUT /reports/handover/settings` need system.configure at the installation (and pass the step-up gate like every system.configure write); audited `equipment_register.changed` and `settings.changed` |

### Settings (`handover.*`, system.configure, audited)

| key | default | meaning |
|---|---|---|
| `handover.site_name` | empty | the site name on the cover (empty = the map's site names) |
| `handover.include_snapshots` | true | a current picture of every camera the caller may watch live |
| `handover.refresh_snapshots` | true | ask for a new picture when the stored one is older than: |
| `handover.snapshot_max_age_min` | 60 (1-1440) | |
| `handover.snapshot_budget_s` | 30 (5-120) | all the refreshes of one PDF together |
| `handover.serial_installer` | true | serial numbers in the installer's copy |
| `handover.serial_customer` | false | serial numbers in the customer's copy |
| `handover.show_network` | false | recorders' network addresses (both copies) |
| `handover.include_register` | true | the register section |
| `handover.include_issues` | true | the open issues section |
| `handover.warranty_notice_days` | 30 (0-365) | the orange health notice before a warranty ends (0 = off) |

## 2. Privacy and export rules (docs/security)

* The PDF is a deliberate export by an authorised user (`reports.handover`), audited (`reports.handover.pdf`: copy, language, counts,
  whether serials / addresses were printed, the digest - never a serial, an address or a name). `Cache-Control: private, no-store`.
* **Serial numbers**: printed only when the copy's setting allows (installer's copy on, customer's copy off, by default). Answered by
  `GET /equipment-register` only to a caller who may edit the register. Never written to the audit log (the row says `set` /
  `changed` / `cleared`). They travel with a project backup, like every other project row.
* **Network addresses**: a recorder's host[:port] only when `handover.show_network` is on (default off); never a user name, a password,
  a stream address or a token. **MAC addresses**: Arx stores none, so none can be printed (the setting covers what exists).
* **Pictures**: only of cameras the caller holds `video.live` on (the snapshot route's rule; the others read "no permission to view
  this camera"). Every picture is re-encoded to at most 640x360 JPEG without metadata before it reaches the render child; the child's
  fetcher resolves only this job's `handover-snap:` references plus the bundled fonts and logo, and refuses everything else.
* **Device access stays read-only.** The only device call is the optional picture refresh, through the snapshot route's own path
  (`routers/cameras.refresh_still`: the camera's source rule, the disabled-recorder rule, the per-camera single flight and the
  per-recorder slot, no queue), inside `handover.snapshot_budget_s`; an offline camera is not asked; a failure falls back to the stored
  picture or "no picture". The log line of a failed refresh names the camera id and the error's kind only.

**Contradiction recorded (question for the owner):** the ideas page card says serial numbers are hidden in the document unless you
choose otherwise; the brief for this row says "default ON for the installer's copy". Built: two settings - the installer's copy shows
them (brief), the customer's copy hides them (ideas page). One switch flips either.

**Owner decision 2026-12-12 (amends CR-024, recorded there as section 7.4):** "תאשר שמירה של המספרים הסידוריים במערכת, זה מאושר".
The register stores the serial Arx already reads from a device on its existing read-only paths (Hikvision recorder deviceInfo,
the camera behind a Hikvision channel, Provision-ISR GetDeviceInfo `<sn>`) as "read from the device" with its read time; a typed
serial stays possible as an override and wins; the screen shows which one is in use. The PDF switches are unchanged (installer's
copy on, customer's copy off). The serial is never logged or audited; fixtures carry obviously fake serials only.
(Before this decision the branch kept CR-024 and stored typed serials only.)

## 3. What changed

Backend (`smplwise_vms/backend/smplwise`):

* `services/site_handover.py` (new): settings registry + `update_settings` (validate all, store, audit), the model builder (`build`),
  the words (Hebrew / English), the WeasyPrint HTML (`html_of`, RTL / LTR, bundled fonts, pictures by reference), the fallback
  engine's lines, the digest, the file name, `reencode` (the picture sanitiser).
* `services/site_handover_pdf.py` + `services/site_handover_engine.py` (new): the isolated render child of the other report PDFs
  (`bill_pdf.run_report_child`: scrubbed environment, own process group, timeout at least 45 s, memory / CPU / file caps, no network),
  WeasyPrint first with a fetcher that adds exactly the job's pictures to the closed bill fetcher; fpdf2 fallback (Heebo, RTL shaping
  for the Hebrew copy, each camera's picture beside its facts). 80 pages, 10 MB caps. The English copy prints Hebrew names; fpdf2's
  shaping engine put a number that ends a Hebrew run on the wrong side of it (it merges a level-2 number with the English after it),
  so the English copy puts each line in drawing order itself (`visual_ltr`: fpdf2's own Unicode bidi levels, rule L2, brackets
  mirrored) and draws without the shaping engine.
* `services/equipment_register.py` (new) + migration `0234_equipment_register.sql` (new table, additive): known devices
  (recorders not removed, enabled cameras, the intercom stations of the served copy), validation (local days 2000-01-01..2100-12-31,
  the warranty not before the install date, note <= 200, serial <= 64, no control characters), upsert / forget, audit, `warranty_soon`.
* Owner decision 2026-12-12 (device serials): 0234 gains `device_serial` / `device_serial_at` (`updated_at` = the typed fields' edit
  time, NULL when nothing was typed). `equipment_register.note_device_serial` (no audit, no log line; at most 128 characters, no
  control characters; the same value rewrites its read time at most hourly; a device that stops reporting keeps the last value) is
  called by `services/autosync.sync_cameras` for the recorder (`info["serial"]`) and every camera row (`DiscoveredChannel.device_serial`).
  Provision-ISR: `provision_isr_xml.parse_device_serial` reads `<sn>` apart from `parse_device_info`; the adapter keeps it in
  `_serial` (`device_serial()`), never in the cached info that health / kind / capabilities answer from; `vendor_io.discover` returns
  it for discovery only. `devices(with_serial=True)`: `serial` (typed wins), `serial_source`, `typed_serial`, `device_serial`,
  `device_serial_at`; forgetting the typed fields keeps a row that holds a device serial. `site_handover.build` drops every serial key
  when the copy's switch is off, and a row whose only entry was such a serial is not printed.
* PDF look (owner 2026-12-12), both engines: a band on every page (the SmplWise logo `assets/bill/brand/smplwise-word.png` - the one
  the building report prints - on the left in Hebrew / right in English, the site name, the title, the copy and the date), "עמוד X
  מתוך Y" / "Page X of Y" with the digest in the foot, section titles with a rule, KPI tiles, tables on the full text width with a
  light heading row (repeated after a page break) and thin row rules, each camera a bordered card (picture beside a label / value
  grid) that is never split across pages, the signature boxes kept together on the last page. fpdf2: two passes (the first counts the
  pages), `rtl_value` leads an LTR-only value of the Hebrew copy with an invisible left-to-right mark ("12.12.2026 14:46" in reading
  order), `camera_facts` replaces the old text-line helpers. WeasyPrint: running band (`@top-center element(band)`), `@bottom-center`
  page counter built from the same label (`page_counter`), `break-inside: avoid` on the cards and the signatures section.
* `db.GUARDED_MIGRATIONS` += `0234`: a database that recorded 234 for another 2.64 migration still gets the table at start-up
  (`ensure_migration_objects`), in either upgrade order - the REVIEW-FIXES-2631 pattern for 0232 / 0233. If another 2.64 branch also
  takes 0234, the train renumbers one of them and guards both numbers (the second order test shows the register surviving that).
* `routers/site_handover.py` (new, mounted in the `reports` area) + `wire/site_handover.py` (response models; the PDF route is
  `NO_JSON`), generated `frontend/src/api/generated/wire-site-handover.ts` (`scripts/gen_wire_types.py` family `SiteHandover`).
* `routers/cameras.refresh_still` (new helper, the snapshot route's own path for a report).
* `services/health_report.py`: the `warranty` check among the optional checks (only when there is something to say).
* `services/backup.py`: `equipment_register` in the project tables and `KEEP_WHEN_ABSENT` (an older archive keeps the register).
* RBAC: `reports.handover` in `roles.json` (site_admin, system_admin), `contracts/examples/role-catalog.design.json`, its Hebrew and
  English descriptions (`services/rbac_admin.py`, `services/rbac_admin_text.py`).
* `contracts/API_INVENTORY.md` regenerated (it also picked up an older docstring change of `POST /cameras/standalone`).
* `tests/test_migrations.py`: the two 0232 / 0233 order tests compared the WHOLE list of migrations a second `migrate()` ran; 0234 now
  runs there too, so they compare the part up to 0233 (what they are about).

Frontend (`frontend/src`):

* `screens/system-handover.ts` (new): the report card (KPIs, the copy and language choice, "what this copy prints", ONE download
  button), the register (`sw-table` + `sw-pager` + `sw-segmented` filter, warranty chips), the edit dialog (`sw-field` inputs,
  the server's validation mirrored before the request) and the settings dialog (`sw-toggle`, `sw-field`). Module look, tokens only.
  The register fits its card without a sideways scroll (two-line name cell, the warranty chip under its date, an icon-only pencil);
  on a phone each row is the table's compact card row and an editor taps the row to edit it (a report-only user's rows open nothing).
* `api/handover.ts` (calls + pure helpers), `api/handover-demo.ts` (the static demo, loaded on demand), `i18n/handover.ts` + English
  pack (`i18n/lang/en/i18n/handover.ts`, moved by `scripts/i18n-split-langs.mjs`); the tab label in `i18n/nav-labels.ts` (`navHo`).
* Shell: settings tab `handover` (last in the row), `TAB_PERMISSIONS` `['reports.handover', 'system.configure']`, installation only,
  lazy screen, route, settings search row; a link on the readiness screen's hand-over card.
* Device serial on the screen: the serial column says "מהמכשיר · <day>" or "הוקלד ידנית" (`serialInUse`); the edit dialog's serial field is
  the typed override (`draftOf` takes `typed_serial`), its hint shows what the device reported and when (`momentText`).
* `docs/i18n/EN_RATCHET.json`: kept-on-purpose Hebrew 873 -> 875 (`--allow-raise`, reviewed): the Hebrew side of the new tab label in
  `i18n/nav-labels.ts` (the file's pattern for every table) and the Hebrew search words of the new settings search row
  (`screens/system-index.ts`, inside its existing keep block). No gap or placeholder key was added.

## 4. Tests (real results, PC)

Run on the PC under heavy load (other agents' suites beside it), one suite at a time, Playwright at most 2 workers. fpdf2 and
uharfbuzz are NOT installed in the PC's venv; the in-process fpdf2 renders below loaded them from a scratch path (the venv was not
changed).

| check | result |
|---|---|
| `tests/test_site_handover_2640.py` (24: permission refusals and their audit, settings validation / audit, offline camera, missing / broken / not permitted picture, the refresh path and the offline camera never asked, Provision-ISR with partial data, serials and addresses per copy, renderer failures as 503 / 422, register validation / audit / forget, warranty warning, migration 0234 in both orders, a real fpdf2 Hebrew render with a picture and a real English render read back with pymupdf, the English copy's bidi order) + `tests/test_migrations.py` (7) | 31 passed |
| the same file + `tests/test_wire_routers_d_2470.py` after the SQL boundary fix (`SW_WIRE_STRICT=1`) | 218 passed |
| Neighbours: `test_singletons_registered`, `test_migrations`, `test_backup`, `test_health_report`, `test_health_report_char_2450`, `test_health_warn_2620`, `test_custom_roles`, `test_i18n_backend_2490c`, `test_i18n_backend_2490b`, `test_pdf_child_2440`, `test_me_permissions`, `test_insight215_report`, `test_alarm` (`-k "not risco"`) | 142 passed, 4 FAILED: the two 0232 / 0233 order tests of `test_migrations` (they compared every migration a second run applied; fixed, green above) and `test_insight215_report::test_a_real_pdf_renders_through_the_child_with_hebrew[None / fpdf2]` (`ModuleNotFoundError: fpdf` in the render CHILD: fpdf2 is not installed in this PC's venv and the child's scrubbed environment does not see the scratch path - environment, not this row; the runner has fpdf2) |
| Route-wide: `test_mfa_stepup_gates_2490`, `test_audited_refusals_sa2_04`, `test_get_routes_read_conn`, `test_routers_table_2440`, `test_wire_consumption_2450`, `test_wire_ratchet_2480`, `test_error_contract_inventory_2490`, `test_request_strict_f123_2520`, `test_wire_routers_b/c/d/e`, `test_rbac_matrix`, `test_rbac` (`SW_WIRE_STRICT=1`) | 1287 passed, 1 FAILED: `test_wire_routers_d_2470::test_no_raw_sql_came_back_into_the_router[site_handover]` (two camera reads in the router; moved into the service, re-run green above) |
| `scripts/gen_wire_types.py --check` | exit 0 |
| `scripts/wire_ratchet.py` | 897 unmodelled = baseline |
| `scripts/request_strict_ratchet.py --check` | holds at 144 |
| `scripts/error_contract_inventory.py --check` | holds at 0 |
| `scripts/i18n_backend_errors.py --missing` | 0 without English |
| `scripts/i18n_system_notes.py` | 4 sites (unchanged modules) |
| `scripts/design_ratchet.py` | no count above the baseline |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `tsc --noEmit -p tsconfig.tests.json` | 1 error, inherited: `tests/unit-small-fixes-2631.spec.ts(25,9)` - `relay_not_restored` missing from a `Record<DoorOutcome, ...>` (the base `release/2631-all` added the outcome; this branch touches neither file) |
| `tsc --noEmit -p tsconfig.scripts.json` | exit 0 |
| ESLint on the changed / new frontend files | exit 0 |
| `node scripts/unused-exports.mjs --enforce` | OK (no export outside the baseline) |
| `node scripts/i18n_missing_keys.mjs --ratchet` | refused 873 -> 875 kept literals (section 3), then written with `--allow-raise`; no new gap / placeholder key |
| Unit (`playwright.unit.config.ts`, 2 workers): `unit-site-handover-2640` (9), `unit-nav-labels-2436`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490` | 31 passed |
| Evidence `tests/evidence-site-handover-2640.spec.ts`, fresh `vite build`, own port (`SW_BASE_URL=http://127.0.0.1:4391/`), desktop + mobile, 2 workers | 8 passed |
| Frontend fail-before | NOT_RUN (the new helpers and screen do not exist before the row) |
| WeasyPrint render, ruff, the pixel suites, the full gate, the lab / NMC check | NOT_RUN (PC only; WeasyPrint is not installed here) |

After the owner's two changes (2026-12-12; same load rules, one suite at a time):

| check | result |
|---|---|
| `tests/test_equipment_serials_2640.py` written first (Hikvision recorder + channel camera serials stored with a read time, the rediscovery / refresh / change / stop-reporting rules, a value that is not a plain serial refused, typed wins, clearing falls back, forgetting keeps the device value, editor-only answers and no serial in `/recorders`, `/cameras`, `/reports/handover`, `/health`, the PDF switches per copy, Provision `<sn>` stored but never in the adapter's cached info, no serial in the audit log or any log line, read-only) | red first (`KeyError` - nothing stored), then 7 passed |
| `tests/test_site_handover_2640.py` (24, the HTML band / page counter asserted, real fpdf2 Hebrew and English renders with the new layout) + `tests/test_equipment_serials_2640.py` (7) | 31 passed |
| Neighbours: `test_autosync`, `test_multi_nvr_identity`, `test_multi_nvr`, `test_multi_nvr_live`, `test_frigate_forbidden_2341`, `test_provision_isr`, `test_provision_isr_live_shape`, `test_provision_wiring`, `test_provision_v2_2590`, `test_provision_p3_wiring`, `test_provision_test_clarity_2590`, `test_migrations`, `test_backup`, `test_health_report`, `test_wire_routers_d_2470` (`SW_WIRE_STRICT=1`) | 393 passed |
| `gen_wire_types.py --check`, `wire_ratchet.py`, `request_strict_ratchet.py --check`, `error_contract_inventory.py --check`, `api_inventory.py`, `design_ratchet.py` | exit 0 / 897 = baseline / holds 144 / holds 0 / inventory unchanged / no count above the baseline |
| `tsc --noEmit -p tsconfig.tests.json` | the same 1 inherited error (`unit-small-fixes-2631.spec.ts(25,9)`), nothing new |
| `tsc --noEmit -p tsconfig.json` (app), ESLint on the changed frontend files | exit 0 / exit 0 |
| `unused-exports.mjs --enforce`, `i18n_missing_keys.mjs --ratchet` | OK / holds (875 kept, no new gap or placeholder key) |
| Unit: `unit-site-handover-2640` (10, the serial precedence test added), `unit-nav-labels-2436`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490` (2 workers) | 32 passed |
| Evidence spec (fresh `vite build`, desktop + mobile, 2 workers; the serial column's source per row, the dialog's device hint, still no sideways scroll) | 8 passed (a first run found the table 10 px too wide on desktop: the source line was shortened to the day, re-run green) |
| Sample PDFs regenerated (fpdf2), every page looked at; scanned | Hebrew installer's copy 3 pages (DEMO serials typed and device-read), English customer's copy 3 pages (no serial); no IPv4- or MAC-like string; "עמוד X מתוך Y" / "Page X of Y" on every page |

Evidence (`docs/evidence/SITE-HANDOVER-2640/`, invented data only - demo names, `DEMO-...` serials):

* screenshots, desktop and phone: `report-installer-*`, `report-customer-downloaded-*`, `register-*` (the warranty chip, no sideways
  scroll), `register-edit-refused-*` (the warranty before the install date, refused before any request), `register-saved-*`,
  `settings-*`, `report-only-*` (the report right alone);
* sample PDFs from the fpdf2 engine (`scratchpad` seed of invented devices, pictures drawn by the script): `sample-handover-he-installer.pdf`
  (Hebrew, installer's copy: serials shown, no addresses) and `sample-handover-en-customer.pdf` (English, customer's copy: no serials,
  no addresses; Hebrew names in bidi order). Scanned: no IPv4-like or MAC-like string in either.

## 5. Known limits and follow-ups

* **WeasyPrint not rendered on this PC** (not installed in the PC environment): the sample PDFs are the fpdf2 fallback engine. The
  WeasyPrint HTML (`html_of`) is covered by the model / HTML tests only (direction, fonts, picture references, no address / serial
  when off); the add-on image renders it with WeasyPrint. Runner / lab check: produce one PDF on the add-on and look at it.
* **Retention** comes from the storage report already in memory (`services/storage` cache, built when the storage screen or its job
  ran in the last 10 minutes); the PDF never starts that ~50 s build. Without it a camera reads "not measured". Follow-up: a
  "measure first" option.
* **Model / firmware of a camera** behind a recorder are not known to Arx (only the recorder's, and a camera's own when it was added
  from the network scan); Provision-ISR recorders report no model / firmware - the PDF says "—", never a guess.
* **Serial read from the device** (owner 2026-12-12, CR-024 section 7.4): built for the Hikvision recorder, the Hikvision cameras
  behind it and the Provision-ISR recorder - the paths discovery already reads. Not covered: a camera with its own address (added
  from the network scan: the ONVIF serial of that scan is not kept), Frigate cameras and Provision cameras (no serial on those paths).
  Proven on fakes only; the first discovery on the lab / NMC recorder fills the real values. A typed serial keeps winning after the
  physical device in that slot changes (the screen shows both values, so the installer sees the difference).
* **PDF look on WeasyPrint**: the band, counters and cards are in the HTML / CSS and asserted by the HTML tests, but the WeasyPrint
  render itself was not looked at on this PC (not installed); the sample PDFs show the fpdf2 engine's layout. Runner / lab check.
* **Intercom stations**: listed from the served intercom copy (memory); when the intercom is not connected they are absent from the
  register and the PDF (their recorded rows stay in the table and come back with the stations).
* fpdf2 fallback, English copy: a Hebrew name is drawn in visual order, so copying or searching it in that PDF reads it reversed, and
  a Hebrew run long enough to wrap inside one line would print its words across the two lines in reverse order (names are short).
  The Hebrew copy and the WeasyPrint engine keep logical text.
* Rollback: revert the branch. The table `equipment_register` and the `handover.*` settings stay unread by older code (harmless); the
  permission `reports.handover` disappears from the roles with the code.

## 6. State (2026-12-12, after the owner's two changes)

Both changes are built: the device serial (section 3, tests `tests/test_equipment_serials_2640.py`) and the PDF look (section 3;
samples regenerated and looked at page by page). Open: the WeasyPrint look and the real devices' serials (runner / lab, section 5),
the train merge (not part of this row).

## 7. One settings row with two tabs (SITE-HANDOVER-TABS-2640, lead decision 2026-12-13, per owner rule 402)

The train RELEASE-2640-ALL found that this row's own settings column row made "תחזוקה ואבחון" 10 rows, which broke the 8-row headroom
of owner decision 402 (SETTINGS-NAV-ROOM-2610): `unit-settings-index.spec.ts:99` and `layout-settings-nav-fit-402.spec.ts:83` at
1440x900 (-6 px). The lead chose option (a): the handover report is the second tab of the readiness page. Branch
`fix/SITE-HANDOVER-TABS-2640`, cut from this row's head `f656c116e`. Both specs keep their thresholds (9 rows, 8 more rows of room).

- **One row, two tabs.** The settings column row is "מוכנות ומסירה" / "Readiness and handover" (`#/system/readiness`, `ownTabs`), the
  readiness row's place; the group is 9 rows again. Its tab strip (`sw-tabs`, underline, like the calendars settings) is drawn by both
  screens under the page header: "מוכנות ההתקנה" (`#/system/readiness`) and "דוח מסירה ופנקס ציוד" (`#/system/readiness?tab=handover`);
  on a phone "מוכנות" / "מסירה". With both tabs the page heading is the row's name; with one tab it is that screen's own title.
  `screens/readiness-tabs.ts` (the strip, words from the handover dictionary), `shell/readiness-route.ts` (which tab, no words, so the
  shell's entry chunk takes no dictionary).
- **Who gets which tab.** The two settings tabs of the shell stay (`AREA_TABS.system` `readiness`: system.configure; `handover`:
  reports.handover or system.configure; both installation-only): they decide the tabs offered, and an installation can still hide either
  in its tab settings. A site administrator (the report right, not system.configure; `roles.json`) gets the row with the one handover tab
  and no strip (`SettingsEntry.alsoTabs`: the row is offered while either tab is). The shell routes `#/system/readiness` to
  `<system-handover>` when the handover tab is asked for (or is the only one offered), else to `<system-readiness>`.
- **Old address.** `#/system/handover` lands on `#/system/readiness?tab=handover` (`legacyRedirect`; the query travels), so links in
  notes and documents keep working. The readiness hand-over card links the tab. The breadcrumb names the handover tab on it.
- **Search.** The handover tab is a search-only sub-entry under the row (like the access-control operations views); "פנקס ציוד" /
  "equipment register" finds it first, and the row's own words cover both tabs.
- **No page scroll at 1440x900.** The strip (37 px and the page gap) made the handover tab scroll the shell by 52 px (the row's page
  fitted before with nothing to spare). With the strip the header is the row's, as the calendars row: no "הגדרות" crumbs line (the
  readiness page has none) and no description line (the report card lists what the document holds; in demo mode the "נתוני הדגמה"
  marker moves to the report card's site line), and a desktop register page under the strip holds `TAB_ROWS` = 7 rows (8 without the
  strip). Measured on `release/2640-all`: header 100 -> 58 px, register card 701 -> 650 px, report card 676 px (the column unchanged:
  a wider one, tried first, made the register's table scroll sideways); the shell's overflow 52 -> 0 px. A site administrator's
  single-tab page is unchanged (crumbs, description, 8 rows). The phone keeps the row's approved layout (the register under the report
  card, 5 rows a page; the page scrolls there as before).
- **Specs.** `unit-settings-index.spec.ts`: the "maintenance" hrefs list the new sub-entry, and `handover` joins the search-only
  settings tabs (the 9-row bound and the 8-row headroom unchanged). `unit-site-handover-2640.spec.ts`: four tests for the row, the tabs
  offered, the redirect and the screens (with `TAB_ROWS` and the row's header). `evidence-site-handover-2640.spec.ts`: three tests
  (screenshots `tabs-*.png`; the column check counts the rows the session is offered - 8 in the mock, at most 9), and the earlier ones
  open the tab address.

**Results (PC, 2026-12-13; run on `release/2640-all` after the merges, at `29e1fda90` for the last pass; heavy runs through the PC
limiter).** On the fix branch: `unit-site-handover-2640` 14 passed, `unit-settings-index` + `unit-readiness-96` with it 30 passed; eslint
on the changed files 0, `unused-exports --enforce` OK, `lazy-tags-check` OK, `i18n_missing_keys --ratchet` 0 (hard-coded 0). On the
train: `tsc` app / tests / scripts 0; `npm run lint` 0; 16 neighbouring unit specs (settings index / split / search, nav labels, shell
lazy, entry diet, no-branding, tab settings, onboarding, recording proof, the English packs, the readiness and this row) 119 passed; vite
build 0, bundle budget 0; `layout-settings-nav-fit-402` (desktop) passed - "תחזוקה ואבחון" 9 rows, with 8 more rows +25 px at 1440x900,
+51 px at 1366x768, +83 px at 1280x800 (it was -6 px at 1440x900 with the row of its own); `evidence-site-handover-2640` desktop 7 /
mobile 6 passed (1 skipped: the column search is desktop-only); the desktop run with it and `evidence-readiness-96`: 32 passed. Found
and fixed on the way: a duplicate `phone` member (the train's tsc), the 52 px page scroll on the handover tab (above), and the evidence
column count (8 rows offered in the mock). Screenshots: `docs/evidence/SITE-HANDOVER-2640/tabs-{readiness,handover,report-only}-{desktop,
mobile}.png`, `tabs-search-desktop.png`; the row's earlier screenshots are retaken on the tab address (with the strip). NOT_RUN: the
tablet project, the pixel comparisons (Linux baselines, the gate), the committed `www` rebuild (phase B on the runner).
