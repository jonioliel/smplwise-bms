# DEEP-REVIEW-2573 - FRONTEND-CORE, fifth pass (id prefix `FE5`)

Reviewed head: `4a0548a07` (origin/release/2570-train; read-only worktree, branch `review/DEEP5-2573-FRONTEND-CORE` carries only this
file). Scope: the "still not covered" list at the end of `DEEP-REVIEW-2572-FRONTEND-CORE.md` - enum values and nested shapes of the
hand-written types against the backend, the rest of the tab-permission table, the alarm zone-bypass answers, the interim intercom
transport's failure codes, the dropdown / menu / kiosk styling, the missing-keys script, the he / en-only tables under an ar / ru
interface, and the water pages `page-usage` / `page-meters` / `page-customers`. Findings of the first four passes (FE-01..06,
FE2-01..17, FE3-01..16, FE4-01..08) are not re-reported. No fix row was in scope for this pass.

No sub-agents were used. Nothing was run on the PC except git, grep and one small text script (Python, section 4).

## 1. Summary

| Id | Severity | Status | Title | File:line (4a0548a07) |
|---|---|---|---|---|
| FE5-01 | low | CONFIRMED by reading (shipped roles checked in `roles.json`) | Rest of the tab table: "חיבורי יומן" and "חוקים והתראות" are offered at any scope while every route asks installation scope; inside two screens the edit controls follow "held anywhere" while the write asks installation scope (the door holiday calendar, the calendars settings) | `frontend/src/shell/nav.ts:1496,1577,1607`; `door-windows/holidays.ts:146,169`, `screens/door-windows.ts:464`; server `routers/calendar_sync.py:91-92,132-134`, `routers/rules.py:119-121`, `routers/door_windows.py:487-492,124`, `routers/calendar.py:107-112,126` |
| FE5-02 | low | CONFIRMED by reading | Privacy-mask copy: the server's preview status `conflict` (too many regions on the target, or a region the target already holds is invalid) is unknown to the client - the card says "לא ייכתב" and gives no reason | `frontend/src/api/nvr-privacy-mask.ts:48`; `screens/system-security-privacy-masks.ts:1535,1549`; server `services/mask_copy.py:92,97`, `routers/mask_copy.py:73` |
| FE5-03 | low | CONFIRMED by reading | Multimedia administration, the connections of a device: "עונה על:" has no word for three of the ten controls the server lists (`sound_mode`, `music`, `group`) - they come out as empty items | `frontend/src/api/media-admin.ts:17,304-306`; `screens/system-multimedia.ts:383`; server `services/media_model.py:51`, `services/media_store.py:937` |
| FE5-04 | low | CONFIRMED by reading | The water usage CSV is the one export that leaves through a bare link, not through the API client: no session refresh, and a refusal (401 / 403 / 429 / module off) shows nothing in the application | `frontend/src/screens/water/page-usage.ts:190-196`; `api/water.ts:67`; server `routers/water.py:494-501` |
| FE5-05 | low | CONFIRMED by reading | New customer (water and electricity): the late answer of "next customer number" overwrites the number the person already typed, and lands in ANOTHER customer's form when the person moved on - Save then changes that customer's number | `frontend/src/screens/water/page-customers.ts:83-90`; `electricity/elec-customers.ts:53-58`; `components/customer-form.ts:79-83` |
| FE5-06 | low | CONFIRMED by reading (group) | Water usage / meters pages: the red "leak day" marks come from the newest 200 alerts of every kind and count `night_flow` only; hours without a reading are drawn as zero; the night flows are read once per opening of the meters page although the list refreshes itself | `screens/water/page-usage.ts:44-63,169,174`; `api/water.ts:72-77`; `screens/water/page-meters.ts:111-122`; `screens/meters-page-base.ts:282,292-305`; server `routers/water.py:763-771` |
| FE5-07 | low | PLAUSIBLE (may be a design decision) | The consumption charts of water and electricity keep the Hebrew direction in the English interface: the oldest bar at the right, the newest at the left | `frontend/src/water/ui.ts:104-109`; `electricity/meter-card.ts:26,44`; `electricity/elec-chart.ts:5,260-261` |

Counts: critical 0, high 0, medium 0, low 7 (1 PLAUSIBLE).

## 2. Findings

### FE5-01 (low) - the rest of the tab table, and two edit gates inside screens

`TAB_PERMISSIONS` rows not named by FE4-05, compared with the first request of each screen:

| Tab | Client | Server | Verdict |
|---|---|---|---|
| "חיבורי יומן" `#/system/calendar-sync` (`nav.ts:1496`) | `calendar.connect`, any scope (not in `INSTALLATION_ONLY_HREFS`, `:1607`) | every route `require(PERM_CONNECT, INSTALLATION)` (`calendar_sync.py:91-92`, `calendar_feeds.py:90-91`) | mismatch |
| "חוקים והתראות" `#/investigate/rules` (`nav.ts:1577`) | `rules.manage`, any scope | `GET /rules` and every write `require("rules.manage", INSTALLATION)` (`rules.py:121-222`) | mismatch (the screen falls back to the alerts tab on the 403, `investigate-rules.ts:92-104`) |
| handlers and vendors, vendors account | `tickets.configure` / `tickets.manage`; `tickets.costs.view` | held anywhere (`tickets_contacts.py:71,84`; `tickets_costs.py:134-136`) | consistent |
| manager overview / board | `tickets.manage` | also a manager membership - the screens show a deliberate "managers only" panel (`tickets-overview.ts:1228`, `tickets-board.ts:672`) | accepted |
| multimedia screens / players / groups | `media.read` any scope | `media.read` somewhere (`multimedia.py:83-85`) | consistent |
| calendars (home tab) | `calendar.view` | `permissions_anywhere` (`calendar.py:70-71`) | consistent |
| door windows | five permissions, any scope | `GET /doors/windows/state` never refuses, filters by door (`door_windows.py:97-130`) | consistent |
| events, live incidents | `events.read` | camera / floor scope (`incidents.py:103-108`) | consistent |
| cases | `cases.manage`, any scope | per-camera scope (`cases.py:79-96`) | consistent |

Shipped roles that meet the two mismatches (`smplwise_vms/backend/smplwise/roles.json`): `calendar_connect` holds only
`calendar.connect`; `site_admin` holds `rules.manage`; both can be bound to a site, a building or a floor.
Scenario: a building manager bound as `site_admin` of one building sees "חוקים והתראות"; every opening of the page sends
`GET /rules`, gets 403 and writes a `denied` audit row (the screen then shows the alerts only). A person given `calendar_connect` on one
floor gets the "חיבורי יומן" settings page and a "no permission" panel (`system-calendar-sync.ts:179,215`).

Inside screens that are offered correctly:

- Door windows, the holiday calendar: the add form and the per-day actions follow `can.manage`
  (`holidays.ts:146,169`, passed from `door-windows.ts:464`), which the server sets to "may manage at least one door"
  (`door_windows.py:124`: `bool(manage)`); `PUT /doors/windows/calendar` needs `access.windows.manage` at the installation
  (`:492`, CR-039 10.4). `door_windows_manager` and `site_admin` bound to one station or building fill the form and get a 403.
- Calendars settings: `can_configure` is "held anywhere" (`calendar.py:113`), `PUT /calendar/settings` asks installation scope
  (`:126`). Only `system_admin` holds `calendar.configure` among the shipped roles, so this needs a custom role or a scoped binding.

Navigation and form gates only - the server decides every time. Fix: add the two hrefs to `INSTALLATION_ONLY_HREFS`; send
`can.calendar` (installation scope) with the door-windows state and `can_configure` at installation scope with the calendar settings.

### FE5-02 (low) - the mask-copy preview does not know `conflict`

`services/mask_copy.py:92` answers a target whose own regions plus the copied ones exceed the device limit with
`status: "conflict", reason: "too_many_regions"` (and `details` with the numbers); `:97` does the same when a region the target already
holds fails the device rules. `routers/mask_copy.py:73` counts five statuses. The client type has four
(`api/nvr-privacy-mask.ts:48`); `statusText` (`system-security-privacy-masks.ts:1535`) falls through to `st_skipped` ("לא ייכתב") and
the reason line is drawn only for `invalid` / `skipped` (`:1549`).
Scenario: an administrator copies two privacy regions from the lobby camera onto six cameras in "add" mode. Two of them already hold
three of four regions. Their cards say "לא ייכתב" with nothing else; the administrator cannot tell "would exceed the device's four
regions" from a camera that was offline. Nothing is written to those cameras (only `ready` rows are applied, `:1325`), so the gap is the
missing explanation. The route has no response model (`wire-*` has no mask-copy family), so the generated types could not have caught it.
Fix: add `conflict` to the type, give it its own chip word and show `pmError(reason)` (with `details.max_regions` / `needed`).

### FE5-03 (low) - three controls without a word in the connections list

`media_store.py:937` lists, per connection, `primary_for: [c for c in mm.CONTROLS if prim.get(c) == ep.ref]`; `CONTROLS`
(`media_model.py:51`) has ten ids. The client knows seven (`media-admin.ts:17`), `CONTROL_LABEL` has seven entries (`:304-306`) and
`system-multimedia.ts:383` joins `CONTROL_LABEL[c]` without a fallback - `Array.join` writes an unknown one as an empty string.
Scenario: a receiver whose vendor integration is primary for the sound mode, or a speaker whose Music Assistant connection is primary for
`music` / `group`: the row reads "עונה על: עוצמה, השתקה, , " or just "עונה על: " - on the page where an installer decides which
connection to hide. The remote editor already has the fallback (`multimedia-remote-editor.ts:520`: `CONTROL_LABEL[p] ?? p`). This route
has no response model either.
Fix: the three missing ids in `Control` and `CONTROL_LABEL` (Hebrew and the English pack), and `?? c` at the join.

### FE5-04 (low) - the usage CSV bypasses the API client

`page-usage.ts:190-196` builds a link (`water.consumptionCsvUrl`, `api/water.ts:67`), sets `download` and clicks it. Every other export
goes through `apiBlob` + `saveBlob` (`api/temperature.ts:302-305`, `api/insights.ts`, `api/brand.ts`, `api/health.ts`), i.e. through
`fetchApi`: the 401 refresh-and-retry of the remote channel, the server-clock sample and an `ApiError` the screen can show
(CR-API-BLOB-2436: "the one place a request leaves").
Scenario 1: a manager on the remote channel leaves the usage page open over lunch and presses "ייצוא CSV": the access cookie has
expired, the link gets 401, the browser's own download shelf says the download failed and the page shows nothing. Any other button on the
page would have refreshed the session silently. Scenario 2: the eleventh export within a minute (`CSV_LIMIT`, `water.py:500`) or a role
that lost `water.view`: the same silent failure, the server's sentence is never seen.
Fix: `downloadConsumptionCsv()` with `apiBlob` + `saveBlob` + `dispositionName`, a busy state on the button and the error in a toast.

### FE5-05 (low) - "next customer number" lands late

`page-customers.ts:83-90` (and the same lines in `electricity/elec-customers.ts:53-58`): opening "new customer" blanks the form and
starts `nextCustomerNumber()`; its `then` writes `customer_number` into whatever `this.form` is when it answers - no check that the
form is still the "new" one and that the field is still empty.

- Slow link (the remote channel on a phone): the person types the customer number from a paper list while the request is on its way; the
  answer replaces what was typed with the next free number. The field shows it, but nobody re-reads a field they just filled.
- The person closes the sheet and opens an existing customer before the answer arrives: `loadCard` fills the form with that customer, then
  the late answer puts the next free number into it. Save sends `customer_number` because it now differs from the stored one
  (`customer-form.ts:81`), and the existing customer is renumbered - bills and exports carry the number.

Both need the answer to be slower than the person (hundreds of milliseconds to seconds); same family as FE3-11, on a write path.
Fix: `const my = this.shown; ... .then((r) => { if (this.shown === 'new' && my === 'new' && !this.form.customer_number) ... })`.

### FE5-06 (low, group) - usage and meters pages

- Leak days (`page-usage.ts:169,174`): the page asks `water.events('all')` without a kind or a range; the route answers the newest
  200 rows of every kind (`water.py:765,771`: `limit: int = Query(200)`, the client sends none) and the page keeps `night_flow` only.
  On an installation with many meters a week of `offline` / `abnormal` rows fills the 200, and the 30-day and previous-month charts lose
  their red days without any sign. A `burst` alert - a leak in every other place (`water/ui.ts:27` `LEAK_KINDS`) - never colours its day.
  Fix: pass `kind` (the route accepts it) and a higher `limit`, or let the server mark the days in the consumption answer.
- Unmeasured hours (`page-usage.ts:53,58-59`): an hour the server sends as `litres: null` (no reading, `water.py:487`) is drawn as a
  zero bar and added as zero to its day. A day with a six-hour gateway outage looks like a day of low use; the page's own header says
  "measured values only". The per-meter rows carry `coverage`, the series does not. Fix: draw a gap (no bar, a hatched mark) and name
  partial days in the bar title.
- Night flows (`page-meters.ts:111-122`): read only when `initial` is true. The list refreshes itself on a timer
  (`meters-page-base.ts:282`), so a page left open on the operator's screen keeps the night flow of the night before it was opened, and a
  meter added from this page shows "-" until a reload. Fix: read again when the night window ends (or when `meters` grows).

Display only; nothing here writes.

### FE5-07 (low, PLAUSIBLE) - charts read right-to-left in English

`water/ui.ts:104-109` places bar `i` at `W - pad - (i + 1) * bw`: the first (oldest) value at the right edge. The electricity meter card
(`meter-card.ts:44`) and the electricity account chart (`elec-chart.ts:260-261`, with the comment "the oldest period at the right, as the
text reads") do the same. The direction is fixed in the drawing, not taken from the document, so under the English interface (offered
by the language switch) the 24-hour chart runs 23 .. 00 from left to right and the monthly chart has today at the left edge, against the
page's own reading direction and the reason the code gives. Not a wrong number, but the first reading of "is it rising?" is inverted
for an English reader. It may be an owner decision (the pixel baselines hold it); recorded for a decision, not as a defect to fix blind.
Fix (if wanted): mirror `bandX` when `document.documentElement.dir === 'ltr'`.

## 3. Fix rows

None in scope for this pass (the prompt named none). `origin/pilot/FIX-FE4-2572` exists (`bec0c9735`), is not merged into the reviewed
head and was NOT read by this pass; FE4-01..08 were not re-verified here.

## 4. Tests and scans (real results)

| What | How | Result |
|---|---|---|
| Enum values, client against backend | PC, Python text script (not committed): every string-literal union of two or more members in `frontend/src` outside `api/generated`, mocks, demo data and `i18n`, against (a) every quoted string of `smplwise_vms/backend/smplwise/**/*.py` and (b) every `Literal[...]` / tuple / set of strings there with at least two shared members | `api/`: 58 unions with a member the backend never writes and 96 near sets with extra backend members; the other folders: 858 report lines. Read by hand: all but two are client-only UI states (`loading`, tones, phases), keys of generated types, values the backend keeps in JSON, names kept for older servers (`stopped_unknown`, `nvr-batch-logic.ts:301-303`), or backend values the screen never needs a word for (RFQ quote states `fix_requested` / `rejected` are compared, never labelled; call state `ending`; calendar cancel scope `following`). The two real ones are FE5-02 and FE5-03 |
| Nested shapes of the 45 not-imported families | read of the generated files | not comparable through the generated types: roughly 10-25 % of the fields of the larger families are `unknown` / `unknown[]` / `Record<string, unknown>` (e.g. `wire-access-grants` 102 of 616, `wire-access-control-reads` 60 of 636, door-tech `locks` / `history` / `online`), and the two routes of FE5-02 / FE5-03 have no model at all. A nested drift can only be found route by route against the service code; done for mask copy, the multimedia administration list, the door release, the alarm routes and the water routes |
| Confirming tests | - | NOT_RUN. Every finding is display or navigation logic confirmed by reading both sides; no runner job was queued |
| `tsc`, lint, unit lanes, page-unit lane, evidence / pixel suites, a build, backend tests, any browser run | - | NOT_RUN (PC memory rule) |

## 5. Checked and fine

- Alarm zone bypass and arm / disarm, `routers/alarm.py:521-684` against `screens/security-alarm.ts:1159-1202` and `api/alarm.ts`:
  every refusal code has a reading (`code_required` reopens the keypad with the server's `prompt`; `wrong_code` / `code_locked` /
  `rate_limited` / `code_rejected` stay in the keypad; `attempt_pending`, `no_bypass_control`, `control_unavailable`,
  `no_bypass_option`, the remote blocks, `identity_unmapped`, `bridge_not_paired`, `code_unreadable` close the dialog and show the
  server's sentence). `confirmed` is sent where the server asks it (disarm, every bypass); arming with the bypass set and a bypass are
  `alarm.bypass` for the step-up replay (`api/client.ts:109`), a restore is never gated; a new `client_request_id` per press, the
  server de-duplicates by it (`alarm.py:554-556`). The 202 record's `failed` / `denied` reach the "sent" banner through `awaitAction`.
  Only FE4-07's wording of a lost answer remains.
- Interim intercom transport: `services/intercom_sync.py:758-803` `action_error` puts `details.outcome` on every failure
  (`not_sent`: 409 `expired`, 429 `intercom_rate_limited` / `intercom_busy`, 409 `intercom_outcome_pending`, 503
  `intercom_unavailable`; `unknown`: 504 `intercom_outcome_unknown`; `refused`: 429 / 422 / 502); `act.refuse`
  (`access_control_command.py:239-244`) marks every pre-send refusal `not_sent`, the relay-busy 409 and the "no WisKey copy" 503 among
  them; a non-API exception is a 500 without the mark, read as `unknown`. `actionOutcome` (`api/intercom.ts:609-620`) reads all of them
  correctly; the signed transport (`access_control_door.py:134-180`) and the station operations (`access_control_station_ops.py:300-318`)
  follow the same marking.
- `components/dd-style.ts` against `services/dd_style.py`: the same ids and defaults for style, size, ring, panel, search and picker.
  `sw-dropdown.ts` styles: logical properties only (the two physical `left` values are computed positions), 8 focus-visible rules,
  4 forced-colors rules, phone sheets bounded by `dvh` and the safe area. `styles/menu-surface.ts` is a checked registry (three specs
  read it); nothing to add.
- `screens/kiosk-wall.ts` styles: the header / counters `flex: none` fix holds, motion goes through the shared reduced-motion sheet.
  One trivial note: `padding-inline: max(20px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-left))` (`:144`) pairs the
  right inset with the START side, right only in Hebrew; in English on a notched landscape phone the two insets swap.
- `scripts/i18n_missing_keys.mjs`: none of the 158 files that register a catalogue renders anything, so skipping them in the
  hard-coded scan hides no screen text; a key passed through a variable or a ternary is counted as hard-coded (not lost); the ratchet
  only lowers. Limits of its hand-written lexer, none met by today's sources: a regular-expression literal holding `\/\/` hides the rest
  of its line, one holding a backtick flips text and code until the next backtick; an empty translation is not reported (four exist in
  the English pack: `access-diag` `tmp_unknown` / `cat_unknown`, `access-parity` `why_match`, one symbol-only key of `msg/plan-studio`; not
  compared with their Hebrew).
- He / en-only tables under an ar / ru interface: not reachable in the product - `UI_LANGS` is `['he', 'en']`
  (`i18n/ui-lang-boot.ts:7`), `uiLangFromPref` turns any other stored value into Hebrew, and `uiLocale()` reads `docLang(['en'])`. Under
  a forced `lang="ar"` the 35 catalogues with an Arabic table (`i18n/lang/ar/i18n/*`) would show Arabic, every source-text table
  (`i18n/msg/*`, 32 tables, English only) and the module tables (`water/i18n.ts` and the like) Hebrew, with Hebrew date formats. Latent,
  as FE2-15 already says; no new finding.
- `screens/water/page-usage.ts` load sequence (`seq`), the range store, the resize observer, the per-meter table and the phone rows;
  `page-meters.ts` add dialog (a rejected or already-used candidate cannot be picked; the name is required; the list is re-read);
  `page-customers.ts` save / delete (revision sent, a blocked delete says why, a failed card read offers no form).

## 6. Still not covered

- Nested shapes of the not-imported families route by route (only the routes named in section 4 were read against their services);
  the 96 "near set" lines of the enum scan were read by context, not each against its route.
- The tab rows of the settings area that ask `system.configure` at any scope (`#/system/diagnostics`, `#/system/storage`,
  `#/system/setup`, `#/screens`, the NVR page) - only `system_admin` holds it among the shipped roles; custom roles not examined.
- `home/home-alarm.ts`, `home/home-scene-2500.ts`, `home/sw-home.ts:1124` (the home interface's arm / disarm callers) beyond their
  call shape - area MAPS-HOME.
- `pilot/FIX-FE4-2572` (`bec0c9735`), the fix row of the fourth pass - not in this pass's scope.
- `bubble-demo.ts`, `styleguide-screen.ts`; the CSS of `sw-dropdown` in the eight styles was scanned, not read rule by rule.
- `screens/water/page-bills.ts`, `page-alerts.ts`, `page-settings.ts` beyond what FE3 / FE4 name; the electricity twins of FE5-05 /
  FE5-07 were confirmed by the matching lines only.
- No test was run and no browser was opened in this pass.
