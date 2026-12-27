# SHIFT-SCREENS-2820 - the pages of the shift area

Built from the mockup the owner approved on 2026-12-24, on SHIFT-NAV-2820 and against the wire contract of SHIFT-AREA-2820. The tests use
fake answers of that contract (`tests/shift-area-mocks.ts`).

## What changed

- **Now** (`#/shift/now`): who is on shift and until when, the backup, what comes next, the events of this shift, the summary, the alert that
  waits. A phone splits it into three parts. Without a team, and on a server without the area, the page is the summary as before 2.82; the
  full summary stays at `?view=full`. "Planned for this shift" (`shift/planned-row.ts`) shows the maintenance's rounds and tasks of `planned`; what
  is not done is proposed as an open item at the end of the shift.
- **Board** (`#/shift/board`): one week on a desktop and a tablet, one day on a phone; missing workers and swaps. One slot opens a dialog:
  assign, replace, change the number needed, once or from here on, or ask for a swap.
- **Team** (`#/shift/team`): the people, how alerts reach them, days off, leaving, WhatsApp; the page of a team (hours, team, alerts); the
  setup of a new team in three steps (five on a phone). Its last step names who stops and who starts being woken.
- **End of the shift**: the open events are listed, the marked ones are closed by the same request as the handover.
- **Settings** (Settings > Shift, `#/system/shift`, a page of its own under "users and security" and in the upper row; until 2.82 it was a page of Settings > Security called "סיכום ומסירת משמרת". Its old address leads there, and a page choice that was saved by the old address, `#/system/security/shift`, still opens or closes it: the page keeps that key in `page_catalogue.json`. A site that hid the tab in the row of Security sees it again in the settings row. The area's own settings come first. The
  search of the settings now has it, also by "סיכום", "מסירה", summary and handover; the switch of the summary keeps its name): the area, who records and who closes events, rest hours and their switch, telling workers about
  changes, which alerts go to a shift, the times until the backup.
- **Who has the area** (`shift/area-store.ts`): `GET /shift/access`, read once a minute while the page is visible. A 404 means a server without
  the area. The three pages need no permission of their own; until the server answered, the summary is for holders of `reports.shift`.
- Rows of parts are sections of `ui.tabs` (`shift.now`, `shift.board`, `shift.team`). Nothing scrolls: lists turn pages by the room they have.

## Rules worth knowing

- A 409 reads the slot, the team or the settings again and keeps what the person typed; the next save goes on the new version.
- New hours begin tomorrow at the earliest. They cancel one-time changes and waiting swaps from their first day; a change of one slot
  "from here on" leaves slots that were already changed by hand.
- Who leaves a team in the middle of a shift stays on it until it ends, and the dialog says until when; a mark takes the person off it too
  (`from_running`), and the dialog says when nobody else is on it (`running[].alone`).
- A read that fails after the page was drawn is said on the page with the time of what is shown, until one succeeds; "nothing waits for you"
  is said only when the shift and its alerts were read.
- `can_end` opens the end of the shift to everybody on it (setting `end_by`), without the right to the summary: the sheet then has notes and
  open events only, and the next shift reads the team's handovers (`teams[].handovers`, all of the last two shifts) on this page, each one whole in a dialog.
- A list of users is a page of the server's: with more of them the manager, the backup and the replacement are found by a search.
- An event is `open` or `done`. A handled event is opened again before it changes; the dialog names who changed it last.
- With overlapping hours (`also`) everybody of the running parts counts as on shift, once.
- An alert that was passed on shows until when it must be opened (`open_by`); after that the steps begin again.
- After a restore, a person without an account here (`unlinked`) reads differently from a disabled user, and a team without any active
  member (`covers: false`) says that its alerts go to whoever receives them without the team.

- The end of a shift can be written up to 60 minutes after its hour, by whoever was on it and only while nobody did. The sheet names the
  shift it ends and sends it (`slot`), so a sheet that stayed open never ends the next shift. Events with `can_close: false` are listed
  without a mark. An alert that the person took and that is still open is named in the sheet: close it, or pass it on.
- "The workers were told" is said only when the server says that messages went out (`told`); before the save the words follow `tells`.
- Days off that begin today name the shift that runs now (`running`); days off that begin later leave it alone.
- An event shows its photo, small beside the text and large in the same dialog. On a phone the board opens on the day of the shift that runs,
  so after midnight it is still last evening's.

## The steps of an alert (`shift/escalation.ts`)

Settings > Notifications > Escalation has two parts when teams exist. "Alerts of a team": three steps, each with its minutes and its people
(the shift, the backup, the alert managers, chosen users), which alerts go this way, two rules that do not change, and beside them how an
alert of this moment would go out, by name and for each team (`GET/PUT /shift/alerts/steps`). A change is saved at once; saves go one after
the other. A role stands in one step only, so choosing it elsewhere exchanges the two steps. "Other alerts": the card that was there before,
for alerts that no team takes; its "to" is also who the alert managers of a team are. Without teams, or on a server without the steps (404),
only that card is shown. A save that fails puts every control back to what the server holds, and says so; the switch never moves by itself.
Who may not read the steps (403) keeps that card, with a line saying that the teams have steps of their own and who sees them. How an alert
would go out is read again every minute. On a phone the steps and the way out are two parts. The minutes and the kinds of alerts left the shift's own settings page, which links here. A team's own take time stays.

## The first page

- Without a team, and with the summary of a shift switched off, whoever may set up a team finds "no team yet" with a button on the first page.
- In the page access of a person (PAGE-ACCESS-2770), a new page that an upgrade left closed is drawn closed and marked new, with the words
  "closed until you decide"; before this the mark was hidden behind "closed".
- On a phone the settings of the area are three parts (teams, events, rest and alerts), so the save button stays above the bottom bar.

## Not here

- The names before a team is saved (who stops being called, who starts, who may not see) are by the right to see such alerts at all, not by the
  camera, the device or the floor of one alert. The page says that whoever sees some of them receives theirs only. Judging it for each person is
  a row of 2.83 (SHIFT-ALERT-NAMES-SCOPE-2830).
- `evidence-nvr-cameras.spec.ts` has cases that do not fit a phone and a tablet (rows of a table where the page draws cards, a column that is hidden up
  to 1100 px). They are not of this change: a row of 2.83 (NVR-CAMERAS-SPEC-SIZES-2830).

- The hour and the team of a planned task came with SHIFT-MAINTENANCE-2820; a task without an hour leaves its place empty.
- Alerts of a shift need SHIFT-ALERT-2820. On a server without it the last step says that alerts arrive as today, and a team can be saved.

## Hebrew kept in the code

`keptTotal` of `docs/i18n/EN_RATCHET.json` goes up by one (1013 to 1014 on this branch, which starts from 2.80; a merged tree has its own
number). The one new text is the Hebrew search words (`keywords`) of the shift's row in `screens/system-index.ts`. They are never shown,
the English search words stand beside them (`keywordsEn`), and the label of the row is translated.

## Tests

`unit-shift-screens-2820.spec.ts`, `evidence-shift-screens-2820.spec.ts`. The tests were written after the screens. `unit-shift-nav-2820`
compares the pages with `page_catalogue.json`; the rows of the board and the team are on SHIFT-ROSTER-2820, so that comparison passes only
together with it. No migration.

## An alert that goes on waking everybody (owner, 2026-12-24)

Whoever receives a critical alert today and is not on shift sees it in the app without a sound. One alert, or one alert rule, can be marked
to go on waking everybody. The mark (`shift/ring-mark.ts`) stands beside the alert in Settings > Notifications and beside the rule in the
list of rules, off by default, for holders of `system.configure`, and only when a team exists. It is `alerts.ring_everyone` of the shift's
settings; a 412 is read again and the one mark is added to what stands there. The last step of a new team and the alerts page of a team name
the marked alerts, each a link to its row (`?mark=<key>`); a new team that was left through such a link is kept until the setup is opened again.

## One order, and where a row comes from (owner's pictures, 2026-12-25)

- The events of a shift stand in one order in the page, in "waiting for me" and in the end of the shift: the open ones first, then the handled
  ones, each part from the newest to the oldest. An event of the previous shift says so, and one of another day shows its date.
- Every row of the end of a shift says where it comes from: an event with its hour, an event of the previous shift, an item of the last
  handover, a planned task, or added now. The row keeps it after it is marked done. The same subject may stand twice, as an event and as an
  item of the last handover: the two are closed apart, so they are not joined.

## Two people at once, and what a worker sees (review of b441a5e597)

- The alert on the first page is the one that was read: a newer one never takes its place under the finger. A button says that another alert
  came, and the actions are always of the alert that is drawn. After an alert goes, the buttons of the next one rest for a moment.
- A save that the server refuses because somebody else saved first is read again, and only what was changed here stands on it. What both sides
  changed is named. An event sends only the fields that were changed, so a closed event is not opened again and an old event keeps its hour.
- "Add worker" and "new team" are of the team that is open: an answer that comes late for another team is not used.
- A worker may ask to exchange a shift of their own that did not begin. Of the others they see a name, free or busy, and the hours of rest; not
  why somebody is away, and not by which way they are told: the server answers null, and the page draws no mark at all rather than "not connected". Whoever is asked sees little rest, or a shift at the same hours, before the answer.
- A new event has a key (`client_request_id`): when its answer is lost and the press is repeated, the event is written once.
- Who may handle an event is whoever is on now in the event's team; the team is chosen when the writer may record in more than one.
- The first page reads again when the window comes back and when a shift ends, and says after ten seconds that there is no answer.

## Two people save the same thing (LOST-EDITS-2820)

The event, the team and the settings of the teams use the shared form (`components/shared-edit.ts`, `components/sw-edit-conflict.ts`). Only what was changed
here is sent. After a refusal (409/412) what is saved is read again: what only the other person changed enters the form and is said, and a field that both
changed keeps the saved value and shows both values until one is chosen; the save waits for the choice. The alerts of a team are a list, so the additions
and removals of both hold. The hours of a team (parts, days, turn, first day) are one thing, and so is the order of the rotation. What is typed while a
save is on its way stays in the form.

On a phone, and on a tablet in the settings, there is no room for both: the choice stands in place of the form (`shift/edit-conflict.ts`), and the form is
back after the last choice, or after "continue" when something only has to be known.

The first read of the handover also reads the figures, so it is the slow one: when a later read has answered, only its figures are drawn, and
figures that did not come at all are asked for again with the next read. While they are on their way they are not asked for a second time, so figures that
are slower than the refresh still come.

## The settings page, as in the approved picture

- The last card of Settings > Shift is "סיכום ומסירת משמרת" with "פתיחה". It opens the summary and the handover (`#/system/shift?pane=summary`), and
  the arrow beside the heading, or the browser's own "back", leads back. The settings of the teams stay in the page meanwhile, so what was
  changed and not saved is still there. Whoever may not configure the teams, and a server without the area, has the summary as the whole page.
- Who hid the tab of the shift in Settings > Security (`ui.tabs`, `system.security`) keeps it hidden: `normalizeTabsConfig` moves the mark to
  `system`, as it does from the live pages to the areas. Showing it again in the tabs editor is final.
- The names of the area and of its three pages are in `i18n/nav-labels.ts` in four languages. Arabic and Russian are an initial translation that
  needs a native review. The interface offers Hebrew and English only (`UI_LANGS`), so nobody sees the two until it offers them.
  `docs/i18n/EN_RATCHET.json` `keptTotal` 1019 -> 1023: the four Hebrew names of that table.

## A short window

The first full run in the three sizes (0155778715) found boxes that scrolled. The end of a shift holds one row less when it also says which team
reads the notes, the parts of a team stand closer, and the names of who stops and who starts being called turn in pages, so every name can be
read. The new area is one more row in Settings > access to pages: a window of 740 px or lower gives it the gaps between the rows.

The second full run (9d39610f08) and its pictures found rows that were cut without a scroll bar, which the specs did not see:

- A tablet holds two cards in a column of the page "now", not three: who is on shift had no whole row. What was planned, or the team's
  handover beside the one of the site, stands under the events. An open alert takes that room; the planned tasks then stand beside, and the
  handovers wait until it is taken care of. A handover that the reader has to acknowledge comes before the one of the team, and before the card
  of the planned tasks when that one is empty.
- A phone shows one list of names at a time (will stop, will start, no permission), chosen above it with its number. Before this the end of the
  part lay under the save button. The place and the manager of a team share a row there.
- The end of a shift with a team holds two rows less on a low tablet or laptop.
- A paged list measures its first row. Rows differ in height and the count decides which row is the first, so the lowest count holds until the
  box is higher again (`components/fit-rows.ts`): a count that followed every measure drew the list for ever and froze the page.
- On a phone and on a desktop the handovers of the team wait while the last one of the site has to be acknowledged: its button and theirs did not
  fit together. On a laptop or a desktop (a wide window of 1056 px or lower) the handovers of the team stand under the events, unless an alert is open there (then: 848 px).
- On a phone with a clock of twelve hours the hours of a shift were cut ("03:00 P"): the fields of the hours are wider now.
- `noScroll` of the two evidence specs also fails when a card or a list cuts what is inside it.

## What the pictures of the last run showed (SHIFT-FIXES-2820, on 7689dbf6c6)

- "Now" on a desktop of 900 px showed two of five people on shift, and one of five beside the planned tasks. The handovers of the team stand under
  the events up to a window of 1056 px (it was 848). While an alert is open the old limit holds, so a desktop keeps them in the first column. The column of the planned tasks is up to 24rem wide, so "nobody on shift" is read whole.
- The dialog of one slot was 4 px higher than a phone of 844 and scrolled. A person who is in the shift takes 2.75rem there.
- The mark of an area in the bottom bar stood 12 px from the edge of its place, far from the icon when few areas share the bar. It is on the corner
  of the icon now. The security area has the same mark, so it moves as well (`shell/sw-app.ts`).
- `text-align: match-parent` needs its `-webkit-` name in Chromium: a name in the other script stood at the far end of its line.
- The mark "rings for everybody" beside an alert drew nothing without teams and was still an item of its row, so every card of the notifications on a
  phone and a tablet had one gap too many. It hides itself until there is a mark to draw (`shift/ring-mark.ts`).
- A mark that could not be saved stayed drawn as it was pressed, and when the read after it failed too, the mark and its error went away
  together until the page was opened again. It now goes back to what the server last said, the error stays until it is closed or the mark
  is pressed again, and the next press reads again. When the answer to a save that was stored is lost and the read after it fails as
  well, the mark shows the state from before the save until the next read.
- After a rule was deleted, or when the order of the rules changed, the mark of one rule was drawn beside another. The list keeps every row with
  its rule (`screens/investigate-rules.ts`), and a mark that is given another alert starts again.
- Known limit: a rule that was just made has no mark until the page is opened again.
- The page of the notifications lists the alerts of its own catalogue (`api/notifications.ts`). 60 of the 85 alerts that can go to a shift had no
  row there (26 of them are of the generator, 23 are critical), so they could not be marked. Every critical alert that the page has no controls for
  now has a row with its name, as the server sends it, and the mark, and nothing else: it still cannot be switched off or sent to other people from
  here. The row is there only while there is something to mark. The list of the critical alerts comes from the server
  (`frontend/tests/fixtures/shift-critical-alerts.json`, compared by `tests/test_shift_alerts_2820.py`).
- Known limit: the other 37 have no row yet, so they cannot be marked from the screens.
- The mark of a generator alert did nothing: the alert is stored with its device (`generator.overspeed@<id>`) and was compared with the marked
  type. The type is compared now (`services/shifts/alerts.py`). No other source adds anything to its name. The alerts of a generator are
  offered only where there is one.
- Before a team is saved, the list of who stops being woken read the type of a generator alert and not the generators, so nobody whom a generator
  wakes was in it. It reads every generator now, and names a person once.
- Known limit: the row follows the severity of the type. An alert whose severity was lowered through the API has no row, and neither has a generator
  alert that was raised to critical on one generator only.
- "Notification managers" was cut in the steps of an alert: the field is 12rem wide.

Two failures were the test and not the page. After a conflict the save button is off until the team was read again; with that read held back for two
seconds the button was measured off, a press sent nothing, and the next press after it came on saved. The test pressed at once, and now waits for
the button (`again`). The other one read the request before it was sent.

Still so: on a tablet, while a handover of the site waits to be acknowledged, "now" shows one person on a page of the list.

## Who sees the area

The server decides and the menu only reads it: `GET /shift/access` (`show`, `tabs`, `teams`). There is no second rule on the screen.

- `shift.view` shows the area from the first team that the reader may see. On a site without a team, or when the teams are not theirs to see,
  it is not in the menu. A member of a team sees it without a role. Whoever may create a team (`shift.manage`) sees it from the start.
- Whoever has the summary and the handover today (`reports.shift`, while they are switched on) keeps them as in 2.80: one page, "now", with
  no board and no team.
