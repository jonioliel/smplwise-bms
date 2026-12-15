# SHIFT-AUTO-2670 - the shift summary and the camera viewing report send themselves

Branch `pilot/SHIFT-AUTO-2670` from `origin/release/2641-all` (`b7f874d92`). For a January version, **not** for 2.64.1. Migration **0242**
(reserved for this row; on the 2.67 train 0240 is EVIDENCE-LINK-2680, renumbered there from 0243, and 0241 is SUPPORT-WINDOW-2670).

## State and next step

Merged with `origin/main` (v2.64.1, `a7d31bcfc`) on 15.12; no conflicts. Merged into the 2.67 train (RELEASE-2670-ALL,
docs/changes/RELEASE-2670-ALL.md) after SUPPORT-WINDOW-2670; 0242 keeps its number there, and with EVIDENCE-LINK-2680's migration
renumbered to 0240 the sequence is contiguous. **Next step**: the train's release gate; the open questions in section 5 stay with the owner.

| stage | what | state |
|---|---|---|
| 1 | the shift summary by itself: model, migration, routes, janitor pass, tests | done (`750ac5b95`) |
| 2 | its part in the card "סיכום ומסירת משמרת" (he + en, desktop / tablet / phone) | done: built, opened in a browser, fixed (below) |
| 3 | the monthly camera viewing report through the monthly building report's mechanism | done: tests green after one fix (below) |
| 4 | its part in the existing "monthly delivery" card | done: built, opened in a browser, fixed (below) |
| 5 | pictures, ratchets, final numbers | done (see "What ran" below); pictures in `docs/evidence/SHIFT-AUTO-2670` |

**Fixed on 15.12** (each seen red first):

- *Stage 3, backend.* The runner's run on `2248a5cf9` had two red tests in `test_viewing_auto_2670.py`. Cause: `_deliver_viewing` gave a row
  back to the next pass (the pass's one heavy step was used) **before** the cheap checks, so a mail that could not go at all (no right, no
  mail set-up, no address) stayed `queued` and the result depended on the row order. Now the checks come first; only a report that would
  really be built waits (`f46624636`).
- *Stage 4, type-check.* The viewing part's data property was named `part`, the element's own CSS-parts list (TS1238 / TS2345 / TS2416);
  renamed `info`. The settings screen's helper no longer indexes the config with the viewing keys (TS2536) (`9b66116dc`).
- *Stage 4, text.* With no viewing mail sent yet the part said the building report's own line ("עדיין לא נשלח דוח") two lines above that
  same line; now "דוח הצפייה עדיין לא נשלח" / "No viewing report has been sent yet" (`e166a73d6`).
- *Stage 2, phone.* The "who gets it" sheet was 16 px (he) / 26 px (en) wider than a 390 px phone, its body scrolled sideways and the
  WhatsApp column was cut: the phone keeps the table's three columns with unbroken cells; narrower cells on a phone (`236ec4164`).
- *Stage 2, phone and tablet.* The card (on, people chosen, a past result) reached 53 px below the fold on a 390x844 phone (the save button
  hid behind the bottom bar) and 4 px on a 1024x768 tablet with the set-up banner. The test row now keeps its two short buttons beside its
  text, and in a window up to 864 px high both cards space their rows by 4 px instead of 8 (shared `shift/form-css.ts`) (`5558588ef`).
- *Stage 2, names.* In the two sheets a name's block carried `dir="auto"`, so a Latin name in the Hebrew table (and a Hebrew one in the
  English table) was aligned to the far side of its cell; the name is now isolated with `<bdi>` like the monthly card's lists (`7e8187ec4`).
- *Stage 4, look.* The viewing part took the insights screen's stylesheet whose `:host` carries the page padding and width cap: inside the
  monthly card it sat inset from the card's other sections (narrower on a phone) with an empty band below. Its own `:host` drops them
  (`877bbfad4`; the spec's alignment check was red first).
- *Gates.* `gate:unused-exports` failed on one new file-local export (`RowTone`) (`b8c99a80b`).
- *Specs.* The evidence spec read `toBeDisabled()` on the `sw-button` host (never disabled; the inner button is) (`824834e7e`). Its
  no-scroll check no longer reads the shell's main scroll height (see "Not this row's" below) but whether the card reaches below main
  (`dd463d15c`).

**Not this row's (left as found).** On this tab the page frame (`sw-page`, min-height 100%) sits below the sub-tab strip, so the shell's
main can always scroll by the strip's height (46 px) of empty room, even while loading or showing the error panel. The released 2.64.1 build
(before this row) measures the same 46 px on this tab. It holds no content and belongs to the page frame / security screen.

**Browser look (15.12, PC, Chromium against a local backend on 127.0.0.1 with fixture people and ledger rows; mail set-up pointed at a
closed local port, so nothing can leave).** Desktop 1440x900, tablet 1024x768, phone 390x844; Hebrew RTL and English; loading, error
(retry panel), empty / off, ready (on, people, a past shift with sent / waiting / failed / skipped rows, a viewing month with sent and
skipped rows). The result sheet pages its rows on a phone; the viewing part keeps the building part's table look. Role names in the people
lists come from the server in Hebrew also in the English UI - the same on the monthly card's existing list (not new).

**What ran, with its result (15.12).**

*Runner* (own worktree `~/work/SHIFT-AUTO-2670`, every command through `~/work/slotb.sh`):

- Backend, at `9b66116dc` (no backend file changed after it): 33 files (the row's two, monthly report, insights, hold / retry, shift
  handover, viewing report, janitors, messaging, WhatsApp policy, language, i18n errors, router table, onboarding, wire, error contract,
  request strict, migrations): **1156 passed, 1 skipped, 1 failed** - the expected migration test below.
- Frontend, at `5558588ef`: type-check app 0, tests 0; eslint `src` 0; vite build 0; the whole unit lane **6665 passed, 34 skipped**; pixel
  baselines of this row written (8: two cards x light / dark x desktop / phone; tablet skipped by the spec; Playwright counts each
  written baseline as a failure); then
  `evidence-shift-auto-2670`, `evidence-viewing-auto-2670`, `evidence-shift-handover-2640` and `pixel-shift-auto-2670` on desktop, tablet
  and phone, workers=2: **99 passed, 6 skipped**.
- After the last fixes, at `c3c5b85a4`: first the head specs' two new checks against the build made at `5558588ef` (before those fixes),
  tablet + phone: **8 failed**, as expected (names off their column edge by up to 244 px; the viewing part inset 30 px with 46 px of page
  padding). Then type-check app 0, tests 0; eslint `src` 0; vite build 0; the row's unit specs + `unit-shift-handover-2640` +
  `unit-insights` **46 passed**; the viewing part's baselines taken again; the four specs on the three projects **99 passed, 6 skipped**.
- At `c2de52603` (the viewing part's pixel test grows the window to hold the part whole; its first phone baseline had the phone's fixed top
  controls over its first rows): type-check tests 0; the viewing part's four baselines taken again; `pixel-shift-auto-2670` +
  `evidence-viewing-auto-2670` on the three projects **29 passed, 4 skipped** (tablet pixel skipped by the spec). The runner worktree was
  removed afterwards.

*PC*: `test_viewing_auto_2670.py` 19 passed (one failure reproduced before the fix); `test_shift_auto_2670.py` 54 passed; unit specs of the
row + `unit-insights` 24 passed (the new text seen red first: 1 failed, 4 passed); `gen_wire_types --check` 0; API inventory regenerated,
no diff (2049 routes); wire ratchet at its baseline (892); error contract 0 legacy sites; request strict 0; design ratchet no count above
its baseline; missing i18n keys none in shift-handover or insights; `gate:unused-exports` OK (after the fix); API client check 0; phone skip
list OK; bundle budget OK; lazy tags OK.

**NOT_RUN**: the full backend suite and the full browser lanes (not this row's to run; the release gate runs them); a check on a real
installation or with a real mail server (by rule: fixture data only; the local mail set-up pointed at a closed port); the 2.64 -> this
branch upgrade on a copy of a real database.

**Expected red on this branch alone**: `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final` - 0240 and 0241 are
other rows' migrations (green on the 2.67 train).

**Automatic actions, all off by default** (nothing reaches a device; nothing is sent until an administrator turns it on):

- the shift summary's sending (`shift.delivery`, `enabled: false`; a broken or missing setting reads as off; not retroactive: nothing from
  before it was turned on) - e-mail / WhatsApp to chosen people;
- the camera viewing report's mail (`viewing`, off; its own switch, its own readers, `audit.read` checked at every send);
- the test buttons send only to the person who pressed, on press.

## 1. What the user gets

**Settings > Security > סיכום ומסירת משמרת** gets the automatic sending, **off by default**:

- **When**: when a shift is handed over (each handover written with "סיום משמרת"), or every morning at a set hour (07:00 unless changed).
- **To whom**: chosen people, each by e-mail (his own address in Arx) and / or WhatsApp (his own number, with consent, through the
  installation's account). Only people who may open the summary (`reports.shift`) are offered; the others are a count.
- **Also when nobody worked** (off): without it a morning after a day nobody worked sends nothing, and a shift nobody closed sends nothing.
- **Send me a test now**: the last shift's summary to the person who pressed, by e-mail or WhatsApp.
- **The last result**: which shift, and what happened to each person's message, by name and reason.

## 2. The rules

**One message per shift.** Each shift is one row of `shift_deliveries` with a unique key, written in one transaction with the people's rows:

| case | key | what is sent |
|---|---|---|
| a shift handed over | `h:<handover id>` | the handover's own period |
| every morning | `d:<local day>` | from where the last message ended, normally yesterday's hour |
| a shift nobody closed (only when asked) | `e:<UTC instant>` | one hour after its usual end (the default shift length) |

- *Restart*: the plan is in the database; a message claimed but not handed over is tried again after 15 minutes, one that may have left is
  **never** sent again (the monthly report's rules, the same code).
- *Clock change*: the morning hour is a wall clock hour. 27.3.2026 at 02:30 (does not exist) goes out at 03:30; 25.10.2026 at 01:30
  (happens twice) goes out the first time; the periods are then 23 / 25 hours. A clock set back, or the hour moved on a day already sent,
  sends nothing more that day.
- *Late close*: if the message of a shift nobody had closed already went out and the operator closes it afterwards, nothing more is sent
  (`already_sent`); what happened in between opens the next message, so nothing is lost. A handover that reaches half a usual shift or more
  beyond the sent end is a further shift and gets its message, from where the last one ended.
- *Server down*: up to 12 hours late the message still goes out; after that the shift is `missed` (shown on the card) and its period opens
  the next message. A long silence never produces a pile of messages.
- *Not retroactive*: nothing from before the sending was turned on.

**"Nobody worked"** = no one who may read the shift summary did anything in Arx in that period, by the audit log. What a phone, a browser or a
schedule records by itself under a person's name does not count (presence reports, sign-in upkeep, push registration, partner calls,
scenarios and schedules). Watching live video counts.

**Who sees what.** Each message is built when it is sent, with the recipient's own rights at that moment and in the recipient's language. A
person who lost the right, was taken off the list, has no address or gave no consent gets nothing and the card says why. Counts only: no
name, no title, no camera, and **not** the handover's free text (notes, open items). WhatsApp leaves only in the installation's send hours
(07:00-21:00 by default); e-mail at any hour. A message that could not leave for a day is dropped.

## 3. Build

- `services/shift_delivery.py` (new): setup, which shifts, the message, the pass, the card. Settings keys `shift.delivery`,
  `shift.delivery.last_test`. WhatsApp use `shift.summary`, inheriting the notifications' account.
- `services/insights_delivery.py`: the delivery rules (claim, may have left, result, retry, hold, WhatsApp hand-over) take the ledger's table;
  `Ledger` is the small public face. No second copy of them, no change for the monthly report.
- `migrations/0242_shift_delivery.sql`: `shift_deliveries`, `shift_delivery_sends`; new tables only. Rollback: older code never reads them.
- `routers/shift_handover.py`: `GET` / `PUT /shift-handovers/delivery`, `POST /shift-handovers/delivery/test`. All `system.configure` at the
  installation; the test also needs `reports.shift`, 3 a minute (WhatsApp 3 an hour). Audited without addresses
  (`shift.delivery.update`, `shift.delivery.test`). Wire models, API inventory, English texts of the refusals.
- `services/janitors.py`: step "shift delivery", at most once a minute; a read first, so an installation that does not use it takes no lock.
- Rows older than the handover history setting (365 days) leave with it.

## 4. The camera viewing report by e-mail

One mechanism: the monthly building report's (`services/insights_delivery.py`, ledger `insights_report_sends`). The viewing report is its
second document, on the same day, hour and language, with **its own switch (off) and its own readers**; it works with the building delivery
off, and the report switch (`reports.building.enabled`) stops both.

- **Who**: people who may open the report in the product, `audit.read` at the installation, each at his own e-mail. Never a shared
  notification address, never WhatsApp. Checked when the list is saved **and again for every mail**, right before it is built; a person who
  lost the right is skipped (`viewing_not_permitted`) whatever the list says.
- **What**: the previous calendar month, built with the reader's own reach (a camera he is denied is not in it) and language. A mail of its
  own, never attached to the building report. The text holds totals only, no name and no camera; the PDF is the one the screen downloads.
- **Same rules as the building report**: once a month, not retroactive, a missed hour goes out in the first week, retries, "may have
  arrived" is never sent again by itself. A file that cannot be made: the text goes alone and the log says why. More audit rows than one
  report reads: `viewing_too_large`, nothing is sent.
- **The card**: the part exists only for a caller with `audit.read`; for others `viewing` is null and its log rows are left out. Changing
  it needs `audit.read`, turning it on also `system.configure`. The test goes to the caller alone.
- **Trail**: `reports.viewing.mail` for every mail sent (user id, period, counts, digest); no name, no address.
- **Rollback**: its rows are `viewing:<user id>` with no user id column, so the 2.64 code finds no recipient for one and sends nothing.
- New module `services/viewing_delivery.py` (the right, the model, the PDF, the mail). No migration.

## 5. Open questions (recommended option first; it is the one built)

1. Should the shift message carry the handover's notes and open items? **No: counts only, with a link**; the notes may name people.
   Other option: yes, by a switch.
2. What is "nobody worked"? **No action in Arx by a person who may read the shift summary** (background noise excluded). Other option: no
   sign-in at all.
3. A shift nobody closed, when the manager asked for it: **one hour after its usual end**. Other option: at the usual end.
4. The viewing report: **a separate mail, only to people who may open it, at their own address**. Other option: attach it to the building
   report (then its readers would get it without the right).
5. A shift message that failed: **automatic retries only, no "send again" button**. Other option: a button as on the monthly card.
