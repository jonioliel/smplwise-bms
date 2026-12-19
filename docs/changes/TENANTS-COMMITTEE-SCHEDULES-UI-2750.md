# TENANTS-COMMITTEE-SCHEDULES-UI-2750 - the schedule values: the management board and the committee's phone (Tenant Relations 1B, 2.75)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750`, from `origin/pilot/TENANTS-COMMITTEE-SCHEDULES-2740` fe5418dc8, with `origin/pilot/TENANTS-COMMITTEE-MODE-2740` 8dfdf414e merged in (`4c01542b8`) |
| Design | `docs/changes/CR-TENANTS-1B-2740.md` sections 5.5, 8 and 9; row SCHEDULES' change note `docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md` and its security review (`private/review/REVIEW_TENANTS_COMMITTEE_SCHEDULES_2740_2026-12-19.md`: F2 (c), F3 and the opinion on question 3); the card `management/tasks/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md` |
| Status | **Built, red first** (`502018f39` tests, `fec777258` code). **Needs its own security review before merge** (the card says so; section "Security" below is written for it) |
| Migration | **None.** Nothing new is stored; one answer field is added (the preview's `warnings`) |
| Next step | 1. the security review of this row; 2. the train merges it after SCHEDULES and MODE (merge notes below); 3. the registry lines at the end go into `management/*.json` |

## What changed

### Server (information only - no rule, no authority check, no route changed)

* **`services/committee_schedules.py`** - `preview_warnings()` and `PREVIEW_WARNINGS`: the exposure preview (`POST
  /api/v1/tenants/committee/items/preview`, unchanged route and permissions) answers `warnings`, closed words in a fixed order:
  * `relay` - an action of the schedule is on a plain switch (`schedule_policy` class `switch`): the system cannot see what a relay
    drives, so a lock, a siren or a gate wired to it would move with the committee's change (review F2 (c)). A helper never reaches a
    preview: `judge()` refuses `input_*`, `counter`, `timer`, `automation`, scripts and scenes as opaque, before any answer;
  * `protected` - a device of the schedule carries the switch-protection mark (`device_bulk_protected`): every change waits for a manager;
  * `door` - a door, gate or garage action (class `door`): every change waits for a manager;
  * `lowering` - the classifier's own flag (a change may open, unlock or disarm): the approver confirms it explicitly;
  * `disabled` - the schedule is off (review F3): every change waits for a manager, and an item stops when a change left it on;
  * `other_building` - a device of the schedule is placed, by the home mapping (`building_scope.entity_targets`), in another building
    than the committee's (the review's opinion on question 3: said, not refused - the exposer holds the rights over every device).
  What decides is unchanged: `check_exposure` still refuses the forbidden classes, `content_sensitive` still holds every change of a
  sensitive, lowering or protected schedule for a manager, the executor still re-checks everything.
* **`routers/tenants_committee_items.py`** - the preview passes the building it already resolved (`building_id=building`) to the
  service; nothing else.
* **`wire/tenants_committee_items.py`** - `TenantCommitteePreview.warnings: list[PreviewWarning]`; the generated
  `frontend/src/api/generated/wire-tenants-committee-items.ts` follows (`scripts/gen_wire_types.py`).
* **No new read route.** Every screen reads routes that exist: the board reads row SCHEDULES' operator routes, the phone reads the gate's
  `api/c/items`. Nothing of the security rules was changed.

### The management board (third column of "committee and permissions", `#/tenants/committee`)

* **`frontend/src/tenants/committee-items-register.ts`** - registers the panel in the column's registry (`committee-panels.ts`, id
  `schedules`, shown to a holder of `expose` or `approve` on the building); `tenants-committee.ts` imports the registration (one line)
  and passes the building's members (`.members`) so a request names who asked. The panel's own module loads only when the column is drawn.
* **`committee-items-panel.ts`** (`<tenants-committee-items>`):
  * the list: name, field and value, and the state tag - **active**, **paused**, **stopped** (with why: `broken_reason` in words),
    **waiting** (a request waits for a manager, `from ← to`), **in progress** (queued, applying, unknown); a count with the waiting
    ones; paged by the window's height (`itemRowsFor`), so the control screen never scrolls; read again every five seconds for two
    minutes while a request is in progress;
  * an item's dialog, **request**: the value now and the bound, the last request (from, to, who - the member's name or "a manager" -,
    when, its state and reason); for a holder of `approve` and a waiting request: **approve** / **decline** with a reason (not now,
    against the policy, safety, other); a manager's **undo** of the last applied change while its value is current; a change of a
    lowering item asks for an explicit confirmation (`confirm_lowering`) before approve or undo can be pressed;
  * an item's dialog, **setting** (a holder of `expose`): the bound (from / to, a 24 h clock or minutes), the step (1, 5, 10, 15, 30,
    60), the Hebrew and English names, **pause changes**, **remove the item** (a second press). A stopped item is not edited: remove and
    expose again;
  * **expose a value** in three steps: *what* (a schedule the server offers - one already exposed is not offered, a disabled or a
    sensitive one is marked -, a slot, the field), with the standing line that alarm, siren, lock, script, scene or helper schedules are
    never offered; *bound and names* (a first bound an hour each side on the value's step, judged before sending by the server's own
    closed rules); *check* - the server's preview: the value now, whether every change waits for a manager, and **its warnings in
    words**. A `relay` warning asks the administrator to confirm, with a check box, that what the relay drives has no lock, siren or gate
    before "expose to the committee" can be pressed;
  * every write passes the server's step-up guard: the API client turns `403 step_up_required` into the shell's step-up dialog and sends
    the request again once (`api/client.ts`), so the panel has no step-up code of its own.
* **`committee-items-logic.ts`** (pure, Node-tested), **`committee-items-words.ts`** (every closed word of the server in words: the wait,
  fail, decline and stop reasons, the warnings; Hebrew first through the tab's `tr()`, so a commercial site says נציגות), **`committee-items-api.ts`**.
* English: 134 new texts in `frontend/src/i18n/lang/en/i18n/msg/tenants-committee.ts`.

### The committee's phone (the residents' page, committee mode)

* **`frontend/src/resident/committee-mode.ts`** - a **schedule changes** row on the committee home when the gate's home says
  `can.schedules`; the view `items` loads the part by a dynamic import the first time (a retry when it does not load). No call of its own
  was added (the part reads the gate).
* **`frontend/src/resident/committee-schedules.ts`** - a part of its own (`committee-schedules-<hash>.js`):
  * one exposed value to a screen with a pager: the name, the field, the value now in large figures with **less / more** buttons that stay
    inside the bound and on the step (a value the schedule left off the step comes back onto it), the bound line, the changes left today;
  * **review before sending**: from and to, "waits for the management's approval" or "is made right away", the undo window, the changes
    left today; **send** or **change**;
  * the last request in four words - **pending** (queued, waiting for the management, being made), **done** (made, made and undone),
    **failed** (not made, not approved, expired, withdrawn), **unknown** - with its reason from the gate's closed words; **withdraw** a
    request nothing carried out yet (a second press); **undo to …** while the gate offers it;
  * while a request is being carried out (queued, applying, unknown) the gate is read again every four seconds, at most 45 times (the
    gate's own three-minute hold for an unclear outcome), only while the screen is shown;
  * a 404 asks for `me` again: a seat that may no longer change schedules goes back to the committee home (committee mode then draws what
    `me` says); a seat that still may, answered 404 again, is a phone the building does not let change schedules (`committee.
    schedules_devices = app` and a browser): the screen says it works only from the residents' app;
  * nothing is saved on the phone; no style file (a constructed sheet); only modules of the entry are imported (`dom`, `text`,
    `inquiries-logic`), so the part stays one chunk of its own. Every screen fits 360 x 640.

## Security

For the row's own review. Nothing here changes who may do what; the server decides and checks everything again.

| Screen | Shown to | Route it reads / writes | What it shows |
|---|---|---|---|
| Board, the list and an item | an operator holding `tenants.committee.expose` or `tenants.committee.approve` on a live building (`_building` + `_any_of`, row SCHEDULES; anyone else: the audited 403 or the uniform not-found) - the panel is not even loaded otherwise | `GET /api/v1/tenants/committee/items?building_id=` | the building's exposed values: names, field, value, bound, step, state and stop reason, the last request (from, to, member id, time, state, reason) |
| Board, a member's name on a request | the same operator | the screen's own `GET /api/v1/tenants/committee` (already loaded; the members list) | the name of the member who asked, never a phone number |
| Board, deciding | `tenants.committee.approve` + step-up | `POST .../changes/{id}/approve` `{confirm_lowering}`, `/decline` `{reason}`, `/undo` `{confirm_lowering}` | - |
| Board, the item's setting | `tenants.committee.expose` + step-up | `PATCH .../items/{id}` `{revision, min, max, step, name_he, name_en}` or `{revision, paused}`, `DELETE .../items/{id}?revision=` | - |
| Board, exposing | `tenants.committee.expose` (the candidates and the preview check it too) + step-up for the preview and the write | `GET .../items/candidates?building_id=`, `POST .../items/preview`, `POST .../items` | candidate schedules the exposer may change (names, slots and their values, enabled, sensitive, taken), the preview (value now, sensitive, lowering, enabled, revision, **warnings**) |
| Phone, schedule changes | a committee member's phone with an open seat whose capacity may change schedules (`committee.schedules`, `schedules_by`), and - with `committee.schedules_devices = app` - an attested app device; anything else is the gate's uniform 404 | `GET /r/api/c/items`, `POST /r/api/c/items/{id}/value` `{client_request_id, from, to}`, `/undo` and `/withdraw` `{client_request_id}` | the seat's buildings' exposed values: the names, field, value, bound, step, state, whether a change waits, changes left today, the last request (from, to, state, reason, whether by the committee) and the undo offer; never a member's name, a phone number or a schedule's real name |

* The warnings are words, not controls: an operator could skip the relay check box only by not exposing; the server never trusts it.
* `other_building` reads the home mapping (area -> floor -> building) already used by the building scope; it names no device in the answer.
* The phone's 404 path asks for `me` once and then reads once more; it never loops (a second 404 shows the app-only note).

## Bundle measurements

RESULTS PENDING

## Tests

RESULTS PENDING

## Not run

RESULTS PENDING

## Merge notes

* The branch holds `origin/pilot/TENANTS-COMMITTEE-MODE-2740` (merge `4c01542b8`, which brings `origin/release/2720-all` 8449ef1a9).
  Conflicts: `services/tenants/backup_lists.py` (both hooks kept - the committee items' `after_restore` and the privacy-on-behalf audit
  counts), `tests/test_tenants_core_2690.py` (both committee gate modules in the router list), `tests/test_tenants_gate_attacks_2690.py`
  (both per-file allowances: SCHEDULES' full module names for `gate_committee_items.py`, MODE's short names for `gate_committee.py` and
  `gate_committee_store.py`), and `contracts/API_INVENTORY.md` (regenerated with `scripts/api_inventory.py`: 2161 routes).
* MODE's newer head (`f057fe381`: the link setting and the RM1-RM3 fixes) is **not** merged here, by the lead's instruction: the train
  merges it when it boards.
* MODE's own merge condition carries over: row TENANTS-COMMITTEE-STEPUP-2740's S1 fix lands before or with MODE.
* Shared files touched: `frontend/src/tenants/tenants-committee.ts` (an import line and the panel's `.members`), `frontend/src/resident/
  committee-mode.ts` (the row, the view, the part's loader), the English pack of the committee tab, the generated wire types (re-run
  `scripts/gen_wire_types.py` on a conflict).
* `smplwise_vms/www-resident` is not rebuilt here (the train rebuilds the UI at release).

## Questions (built on the recommendation, first option)

Answered 2026-12-20 through the lead: 1a, 2a, 3a, 4a, 5a - as built.

1. **A schedule on a plain relay**: (a) recommended - the preview says it in words and the administrator confirms, with a check box,
   that no lock, siren or gate hangs on the relay before exposing (the server's rules unchanged: it already holds a protected relay
   for a manager); (b) the server refuses every relay schedule (a rule change, not in this row).
2. **A device placed in another building than the committee's**: (a) recommended - said in the preview, not refused (the exposer holds
   the rights over every device; the security review's opinion on question 3); (b) refused.
3. **The phone while a request is being carried out**: (a) recommended - read the gate again every four seconds, only while the screen
   is open, at most three minutes; (b) no automatic reading, a "refresh" button.
4. **Who asked, on the management board**: (a) recommended - the member's name from the committee's member list on the same screen;
   (b) "the committee" only.
5. **A manager's undo on the board**: (a) recommended - offered for the last applied change while its value is current, as the server
   allows, with the lowering confirmation; (b) the committee alone undoes, from the phone.

## Registry lines (for `management/*.json`; this row does not edit them)

RESULTS PENDING
