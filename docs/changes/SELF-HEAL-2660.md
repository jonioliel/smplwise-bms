# SELF-HEAL-2660 - self-healing cameras: a dropped camera is restarted by the system, a ticket only if that did not help

Branch `pilot/SELF-HEAL-2660` from `origin/release/2632-all` (`2d186436f`; BULK-REBOOT-2631 is already in it), worktree
`C:\cloude\wt-selfheal-2660`. Idea 3 of the ideas page of 12.12 ("מצלמה שנפלה חוזרת לבד"), planned for 2.66; the owner left the page
unanswered, so its recommendations apply (owner rule 14.11). Code and tests only: no recorder, camera or other device was contacted and
nothing was restarted. The tests use a fake Hikvision NVR (`httpx.MockTransport`), a hand-filled recorder health cache and a fake clock.
The runner was not used.

## Safety (short)

- **Off by default.** Nothing reads a device or sends a command until an installer turns it on. Turning it on needs `system.configure`
  AND the sensitive `nvr.camera.reboot`, plus `confirm: true` (the screen asks first and names every limit). A refused attempt is
  audited. Turning it off is immediate and asks nothing (a safety action), and it forgets the live state.
- **Only the existing restart.** The engine sends only the CAMERA-REBOOT-2407 request through the recorder (Hikvision ISAPI GET, plus the
  one documented PUT step). Every send is a change-log row and an `nvr.write` audit row (`self_heal: true`, the system as the actor, plus
  who turned the feature on).
- **When it never restarts:**
  - a vendor without a per-camera restart (Provision-ISR: shown as "not supported");
  - the recorder's switch "אפשר שינויי הגדרות ב־NVR" is off;
  - the camera was opted out;
  - the recorder is unreachable, or its reading is stale or does not mention the channel;
  - the recorder itself is restarting, or a bulk reboot of it runs;
  - the camera is inside its reboot window or the 5-minute cooldown (a person restarted it);
  - 3 or more cameras, and at least half of a recorder's cameras, are down at once (a switch, PoE or power fault);
  - quiet hours;
  - a playback or an export of that camera is running.
- **Positive, fresh evidence only.** A camera counts as down only when the recorder answered and said the channel is not connected.
  Time that was not observed never counts: the offline clock restarts after a gap of more than 5 minutes between readings.
- **Hard limits** (installer settings, server-checked ranges):
  - minutes offline before a restart: 10 (5-240);
  - wait before judging a restart: 10 (5-60);
  - restarts per camera in any 24 hours: 2 (1-5);
  - restarts on the whole site in any hour: 4 (1-20).
  Each restart is claimed again in its own write transaction, every limit re-checked, and the change-log row is written before the
  request. One pass runs at a time, under a process lock; two passes racing send one command. A refused command stops the attempts. A
  command that never left Arx counts nothing.
- **Gives up once and loudly:**
  - one `camera.self_heal` notification;
  - one service ticket, only while the tickets module is on (owner rule 20.10) and a department is chosen. It is absorbed into an
    already open ticket of the same camera: its own earlier one, or one a `camera.offline` ticket rule opened.
  Nothing more is tried until the camera comes back. Then the notification resolves and the ticket gets a note.

## What changed

### 1. The engine (`services/self_heal.py`, new)

- **Worker.** `ENGINE` is a `PeriodicWorker` (`SW_SELF_HEAL`, every 60 s, first pass after 90 s), started only outside the HA-only mode.
  `tick()` takes a non-blocking process lock. It reads `enabled` in a read connection and returns at once when the feature is off.
- **Planning, in one write transaction:**
  1. stale `sending` rows become `unknown`, and the history is pruned hourly (90 days);
  2. each watched camera is observed (`observe`: online / offline / recorder_offline / no_reading);
  3. the mass outage is computed per recorder.
  Each camera then goes through the pure `decide(Facts, cfg)`: hold (with the reason), escalate (with the reason), or restart.
- **Restarts** run after the transaction, one at a time, 3 s apart. Each one is claimed again (`_claim` re-runs `decide`). The device
  call runs with no database lock, and the outcome is settled from `bulk_reboot.classify`.
- **Outcomes:**
  - `sent`, `timeout` or `unknown` count as an attempt and wait `verify_min`;
  - `refused` escalates at once;
  - `not_sent` reverts the attempt and holds with the recorder's reason.
- **Verdict.** After `verify_min` the camera is either back (`recovered`) or not (`not_recovered`). Then the next attempt follows, or the
  escalation.
- **State** (`self_heal_cameras`) survives an add-on restart. A camera that is `rebooting` is verified after the restart like any other.
  `recorder_health.recorder_reachable()` is new: a fresh verdict on the recorder, or `None` when there is none.

### 2. Settings, API and permissions (`routers/self_heal.py`, `wire/self_heal.py`, new)

Settings live in the stored setting `self_heal.settings`. Each change is partial and audited (`self_heal.settings`).

| Route | What it does | Who may call it |
|---|---|---|
| `GET /api/v1/self-heal` | the policy, each recorder's support and writes switch, the cameras, the counts, the engine, the limits | a recorder-configuration reader, cameras limited to `video.live` scope; departments only for an editor |
| `PUT /api/v1/self-heal` | changes the policy | `system.configure` + `nvr.camera.reboot`; strict body (`extra="forbid"`, strict types, the ranges, `HH:MM`, start ≠ end, a known active department, known cameras); turning on needs `confirm` (422 `confirm_required`, audited) |
| `GET /api/v1/self-heal/history` | newest first, `before=at\|id` paging, 1-100 per page | the reader's cameras only; `camera_id` needs that camera |
| `GET /api/v1/cameras/{id}/self-heal` | one camera: its opt-out, the limits, the live state | a reader of that camera |
| `PUT /api/v1/cameras/{id}/self-heal` | `{excluded}` | `nvr.camera.reboot` on that camera; audited `self_heal.camera` |

### 3. Notification, ticket, health

- **Notification source** `camera.self_heal` ("מצלמה לא חזרה אחרי אתחול אוטומטי"; device faults, managers, resolves when the camera is
  back). Hebrew and English texts are in the notification policy tables. The source is left out of the ticket-rule triggers
  (`rules_doc.EXCLUDED_SOURCES`), because the engine opens its own ticket.
- **Ticket.** Created by `tickets.create.create_by_rule` (`origin=rule`, `rule_ref=self_heal:<camera>`), with the dedupe key
  `self_heal:camera:<hash>`. Before creating, the engine looks for an open ticket with its own key or a `camera.offline` rule's key.
  Titles and notes are system notes (`ticket.self_heal_*`, `bell.self_heal_*`) in Hebrew and English.
- **Health line** `self_heal`: shown only while the setting is on (off, the default, has nothing to say, like the other optional
  checks), then ok or warn. It warns when cameras were handed over, when a ticket is expected but no department
  is chosen, or when no recorder can be acted on. `module_health` lists the worker under video.

### 4. UI

- `components/self-heal-panel.ts` sits in Settings › system › health, after the camera picture check:
  - the switch, controlled: on only after the confirmation, with the focus on cancel; off at once;
  - the status line (who turned it on and when), the recorders the system cannot act on, and the counts;
  - the cameras that are now offline, restarting or handed over;
  - the four limits, quiet hours and the ticket department, as a draft with field checks that match the server;
  - the opted-out cameras, on demand;
  - "מה המערכת ניסתה לבד": ten lines at a time; "עוד" adds the next ten to the page, so there is no inner scrolling.
  States: loading, error with retry, empty, ready. It is read-only without the edit permissions and draws nothing on 403.
- `components/self-heal-camera.ts` is the camera's own line in its settings drawer, under the manual restart: what the system does with
  this camera now, and the switch that leaves it out.
- `components/self-heal-logic.ts` holds the words, pure. The result words are reused from the bulk reboot: "נשלחה", never "אותחלה".
  `api/self-heal.ts` is new, and the wire types are generated into `api/generated/wire-self-heal.ts`. English is in the components pack.

### Migration

`migrations/0238_self_heal.sql` creates two tables and two indexes, all `IF NOT EXISTS`. It is listed in `db.GUARDED_MIGRATIONS`.
**The number 0238 is provisional:**
- the 2.64 train holds 0234 (recording proof), 0235 (equipment register) and 0236 (shift handovers);
- the 2.65 RECORDING-CERT branch carries 0236 (probably 0237 at integration);
- the 2.66 alarm-procedure branch has none yet.

The train builder renumbers the file if needed. Nothing else refers to the number.

### Wire, inventory, texts

`scripts/gen_wire_types.py` gains the `SelfHeal` family. `contracts/API_INVENTORY.md` was regenerated (2007 routes, five new lines). Five
new server refusal texts have English in `error_text_en.json`. The wire ratchet holds (897 unmodelled, unchanged), and so do the
request-strictness ratchet (144) and the error-contract ratchet (0).

## Tests

All runs on the workstation, under the slot limiter, on 2026-12-13. Nothing ran against a real device.

**Backend**
- `tests/test_self_heal_2660.py` (new): **38 tests** (25 functions, two of them parametrized). They cover:
  - the policy order and quiet-hours windows;
  - off by default;
  - threshold, restart, verify and recovery;
  - the per-camera and site caps, quiet hours, the recorder unreachable / stale / disabled, the writes switch off, Provision unsupported,
    mass outage, playback and export holds, the manual-restart window;
  - a refused command, a command that never left, an unknown outcome;
  - one ticket and one notification, dedupe with an open `camera.offline` rule ticket, the tickets module off, no department;
  - opt-out, turning off, state across a restart, one pass at a time (busy and a threaded race);
  - the settings API validation and confirmation, permissions with denied cases and their audit, history paging and scope, the health
    line.
  The adapter is a fake Hikvision NVR (`httpx.MockTransport`) and a fake clock.
- The related suites (33 files: camera and bulk reboot, singletons, routers table, i18n, notify, wire, migrations, janitor, request
  strictness, error contract, health, module health, recorder health, ticket rules, release check):
  - run 1: 832 passed, 7 failed;
  - fixed in `7f70c21d3`: raw SQL in the router, the health line when off, the two 2630 M4 migration-history tests;
  - rerun of the 10 affected files: **300 passed, 2 failed**. The two failures are expected on this branch alone:
    `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final` and
    `test_release_check::test_repository_is_release_consistent` ("migrations contiguous"). Both fail because the provisional 0238 sits
    after 0234-0237, which are on the 2.64/2.65 branches and not here. SHIFT-HANDOVER-2640 recorded the same failure. The numbers are
    contiguous once the train holds them.
- Static checks:
  - `api_inventory.py`: 2007 routes;
  - `request_strict_ratchet.py --check`: holds, 144;
  - `error_contract_inventory.py --check`: holds, 0;
  - `gen_wire_types.py --check`: OK;
  - `wire_ratchet.py`: 897 unmodelled (baseline 897).

**Frontend**
- `npm run build` (tsc on src and the vite build): exit 0. `npm run typecheck` (tests and scripts): exit 0, no TS errors.
- `tests/unit-self-heal-2660.spec.ts`: **14 passed**. It covers:
  - the wording, states, field checks and confirmation lines;
  - an English string for every key, with the same placeholders and no Hebrew;
  - placement: Settings › health, and the camera drawer;
  - the controlled switch with the focus on cancel, no inner scrolling, no hand-built switch.
- `tests/evidence-self-heal-2660.spec.ts`: **12 passed** (6 tests × desktop and mobile). The six tests:
  - ready, with "עוד" and no inner scrollers or page errors;
  - turning on with confirm and cancel, then off;
  - the draft and its field checks;
  - read-only, and Provision;
  - loading and error;
  - English (LTR).
  It wrote 20 screenshots (desktop and mobile; RTL and English; loading, empty, error and ready).
- Light gates:
  - eslint on src: 0 errors;
  - `i18n_missing_keys`: no gap in the components pack (the overall gap of 4 was there before);
  - design ratchet: no count above the baseline;
  - `unused-exports --enforce`: OK;
  - `lazy-tags-check`: OK;
  - `gate:budget`: OK;
  - `impeccable detect` on the new components: no findings.
- NOT_RUN:
  - the Linux pixel suite on the runner (no runner in this task);
  - any real recorder or camera.

## Decisions (the ideas page left them to the recommendation)

1. **The daily cap is a rolling 24 hours**, not a calendar day, so there is no burst at midnight.
2. **A refused command escalates at once.** A command that never left counts nothing and holds with the recorder's reason.
3. **The ticket needs a department chosen in the setting.** Without one, only the notification goes out. The history says why, and the
   health line warns.
4. **Mass outage:** at least 3 cameras, and at least half of one recorder's cameras, down together. Then nothing is restarted.
5. **The HA power-socket restart** from the ideas page (a camera on a smart plug) is not in this slice.
6. **Provision-ISR is "not supported"**, because its API has no per-channel restart (BULK-REBOOT-2631).

## Not done / known limits

- NOT_RUN: everything against a real recorder or camera. The restart request is the CAMERA-REBOOT-2407 one, verified against fakes
  only here. A lab check needs the owner's task-specific approval.
- "In use" is known only inside this process: the playback registry and export jobs. A person watching the recorder's own UI is not
  seen.
- A `camera.offline` ticket rule that fires *after* the engine opened its own ticket opens its own ticket, because the rule engine
  dedupes by its own key. Before that, the engine absorbs into the rule's ticket.
- Found, not changed (a shared component, there before this row): in English (LTR), the checked `sw-toggle` thumb is drawn outside its
  track on the left. `:host-context([dir='ltr'][checked])` never matches, because `[checked]` is on the host, not on an ancestor. It
  shows on every switch in English, including this card.
- The Linux pixel baselines of the Settings › health tab may need a runner refresh. The card is new on that tab, so a page baseline
  that shows the whole tab will differ.

## CHANGELOG (DRAFT, for the 2.66 section)

- מצלמה שנפלה חוזרת לבד: בהגדרות › בריאות ועבודות יש הגדרה חדשה, כבויה כברירת מחדל. כשמפעילים אותה (מנהל מערכת עם הרשאת אתחול מצלמות, אחרי אישור), מצלמה שהמקליט מדווח שהיא מנותקת יותר מ־10 דקות מקבלת פקודת אתחול דרך המקליט. המערכת ממתינה 10 דקות ובודקת אם המצלמה חזרה. עד 2 אתחולים למצלמה ב־24 שעות, ועד 4 באתר בשעה. כל המספרים ניתנים לשינוי. אין אתחול כשהמקליט לא זמין, כשכמה מצלמות נפלו יחד, בשעות שקטות, בזמן צפייה בהקלטה או ייצוא, או כשהמתג „אפשר שינויי הגדרות ב־NVR” כבוי. אפשר להוציא מצלמה מהאתחול האוטומטי. אם האתחול לא עזר, נשלחת התראה אחת, ואם מודול הקריאות פעיל ונבחרה מחלקה נפתחת קריאת שירות אחת (או שמתווסף עדכון לקריאה פתוחה על המצלמה). „מה המערכת ניסתה לבד” מציג כל ניסיון, וכל פקודה נרשמת ביומן השינויים ובאודיט. במקליטי Provision-ISR האפשרות אינה נתמכת. - A dropped camera comes back by itself: Settings › health has a new setting, off by default. Once turned on (a system administrator with the camera-restart permission, after a confirmation), a camera that the recorder reports disconnected for more than 10 minutes gets a restart command through the recorder. The system waits 10 minutes and checks whether it came back. There are up to 2 restarts per camera in 24 hours and up to 4 per hour on the site; every number can be changed. There is no restart while the recorder is unreachable, when several cameras dropped together, in quiet hours, while recordings are watched or exported, or while "Allow setting changes on the NVR" is off. A camera can be left out. If the restart did not help, one notification goes out, and, when the tickets module is on and a department is chosen, one service ticket is opened (or an update is added to an open ticket on that camera). "What the system tried by itself" lists every attempt, and every command is recorded in the change log and the audit. Not supported on Provision-ISR recorders.
- API: `GET`/`PUT /api/v1/self-heal`, `GET /api/v1/self-heal/history`, `GET`/`PUT /api/v1/cameras/{id}/self-heal` (new). Notification source `camera.self_heal`. Health check `self_heal`. Migration 0238 (provisional number).

## Rollback

Revert the branch's commits. The two tables can stay; they are read by nothing else. To drop them:
`DROP TABLE self_heal_events; DROP TABLE self_heal_cameras;` and delete the `self_heal.settings` row. Turning the setting off stops every
action at once without a rollback.
