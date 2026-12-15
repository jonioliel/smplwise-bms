# TENANTS-RESIDENTS-2690 - the residents tab of Tenant Relations (phase 1A, wave 2)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-RESIDENTS-2690`, rebased on `pilot/TENANTS-CORE-2690` at `a2852a0d9` (the core's category shell) |
| Design | `docs/changes/CR-TENANTS-2690.md` section 8.1 (the residents tab), 6 (settings), 12 (the building picture); look: the approved mockup, branch `mockup/TENANTS-2690` |
| Status | **Built; targeted tests green (see Tests); ready for review.** No migration. |
| Next step | 1. the lead registers the row and reviews; 2. the gate row plugs the paired phones in (`setDeviceSource`, or its routes as outlined below); 3. the row joins its train after the core |

## What changed

### Backend (`smplwise_vms/backend/smplwise`) - two reads the screen needs and the core does not have

* `services/tenants/residents.py` - the residents picture of a building and the filtered card list, on the core's model, `Viewer`,
  phone key and device counter (`registry.device_counts`). Status of a card: removed or past `lives_until` = former, `lives_from` in
  the future = incoming, `lives_until` set = leaving, else current (the site's calendar day). Channel: a paired device = app, else a
  number with WhatsApp consent = wa, else none. A unit's `phones` counts the distinct numbers of its live cards (what the core's
  per-apartment limit counts).
* `routers/tenants_residents.py`, `wire/tenants_residents.py`:

| Route | Who | Answer |
|---|---|---|
| `GET /tenants/buildings/{id}/residents` | `tenants.view` on the building | per unit: reach (app / wa / none / empty), current cards, distinct numbers, former; the counts; the effective limits X and Y; `sees_phones`, `can_manage`, `committee` of the caller |
| `GET /tenants/buildings/{id}/cards` | `tenants.view` on the building | one page (`offset`, `limit` 1-100, default 20) of the cards that match `q` (name, exact unit label, or a whole phone number - only for a caller who sees numbers there), `floor_id`, `unit_id`, `role` (or `committee_any`), `channel`, `consent`, `status` (`current` default / `former` / `all`); each row the core's card view plus unit, floor, status, channel; a removed card is a tombstone without number or app state |

  Both sit behind the core's module gate (404 while off, identity first) and answer the uniform 404 for a building the caller may not
  read. Reads write nothing. Numbers are masked (the core's `mask_phone`); a committee holder with "committee sees numbers" off gets
  none and cannot search by number.

### Frontend (`frontend/src/tenants`)

* `tenants-residents.ts` `<tenants-residents>` - the tab, drawn by the core's category page from `TENANTS_SCREENS.residents`. Three
  columns that never scroll: the building's tree (floors from the roof down, the open floor's units with a dot per channel, paged with
  the building row on every page); the building picture by channel beside the open floor's units, or - while a search or a filter is on
  - the matching cards, one server page at a time; the unit with its residents (paged pills) and the chosen card in full. Counters
  (current residents, paired %, WhatsApp-only %, no channel, former) - the channel and former counters are filter keys; the other
  filters (status, channel, consent, role, floor) in one dialog. Search waits 300 ms after typing. Below 1100 px the tree folds away;
  below 900 px one column at a time (the step keys "building" / "apartment").
* `residents-card.ts` `<tenants-resident-card>` - name, role, status; the number masked to its last two digits with "show" (the
  core's logged reveal route; the number goes back behind the dots after 20 s; a new "show" is a new log row); "shown by the settings"
  when the installation shows numbers; "hidden by the committee settings" when the caller may not see numbers; WhatsApp consent and
  where it came from; dates; the app: link never sent / sent on a date / the **paired phones** (two per page, newest first, kind,
  version, update, last use, pairing date, "end pairing" behind a confirmation); the internal note (managers only); edit / move /
  remove keys for a manager.
* `residents-editor.ts` `<tenants-resident-editor>` - create / edit on the core's routes; an edit sends only what changed with the
  card's revision; the stored number is never in the form (type a new one, or remove it); "numbers in the apartment: 2 of 4" and a save
  over the limit stopped before the server (the core refuses it too); the warning that a new number ends the paired phones and resets
  the consent (the core does both; a consent kept in the form is sent again with the new number); refusals at their field
  (number taken, limit, dates) or above the keys (the card changed meanwhile).
* `residents-picture.ts` `<tenants-residents-picture>` - the building picture read by contact channel (filled by channel, "no channel"
  dashed, never colour alone: every cell names its state); floors share the panel's height (no paging, no scrolling). The core's
  `<tenants-building>` reads unit state (occupied / empty / vacant), not channel - see question 2.
* `residents-api.ts` - the core's card routes, this row's two reads, and the **paired phones plug point** (`DeviceSource`,
  `setDeviceSource`, `deviceSource`). `residents-logic.ts` (pure rules, unit-tested), `residents-words.ts` (the server values in words),
  `residents-styles.ts` (one sheet, tokens only). Texts: `i18n/msg/tenants-residents.ts` with its English pack.
* The unit word follows the site kind (the core's `tenantsWord('unit', kind)`: apartment / unit).

### The paired phones plug point (for TENANTS-GATE-2690)

The screen asks for a card's devices only when the card counts one (`app.devices`, the core's device counter registry: 0 for every card
until the gate registers its counter), so nothing is fetched before the gate merges. The default source:

* `GET /tenants/cards/{id}/devices` -> `{ devices: TenantDevice[] }`, `TenantDevice = { id, kind: 'android' | 'browser', label,
  paired_at, last_seen_at, app_version, update_available, state: 'active' | 'pending_approval' | 'revoked' | 'ended' }` (CR 8.1);
* `DELETE /tenants/devices/{id}` (end the pairing; any 2xx).

If the gate row's routes differ, it calls `setDeviceSource({ list, revoke })` from its own client module (one line), or the default
source is adjusted in `residents-api.ts`. The live list shows active and awaiting-approval devices; "approve" for a device awaiting
the management (`POST /tenants/cards/{id}/devices/approve`) is the gate row's (the card shows the state "awaiting management approval").

## Interfaces other rows use

| Row | Uses |
|---|---|
| GATE / LINK | `setDeviceSource()`; the device shape above; `app.devices` drives the read |
| STRUCT | none (the picture reads the core's structure route; a structure change shows on the next read) |
| MSG / INBOX | the card panel has room for "message to the apartment" and "send the app link" keys (not built here: phase 1A rows MSG / LINK) |
| FILE (1B) | the card panel is where the resident file opens |

## Tests

| Run | Where | Result |
|---|---|---|
| `tests/test_tenants_residents_2690.py` before the implementation - **red first** | PC | 15 failed, 4 passed (the four "404" checks pass while the routes do not exist) |
| `tests/test_tenants_residents_2690.py` | PC | 19 passed |
| `frontend/tests/unit-tenants-residents-2690.spec.ts` with the logic module set aside - **red first** | PC | module not found, no test ran |
| `frontend/tests/unit-tenants-residents-2690.spec.ts` | PC | 11 passed |
| wire ratchet (`scripts/wire_ratchet.py`) | PC | 892 = baseline |
| design ratchet | PC | every count at its baseline except px-literal +2 (the screen's two breakpoints, 1099 px and 899 px) |
| unused exports (`--enforce`), lazy tags | PC | OK |
| `tsc` app and tests | PC | 0 errors each |
| eslint over `src/tenants` | PC | 0 errors |
| browser specs `evidence-tenants-residents-2690` (11 tests) and the core's `evidence-tenants-shell-2690`, three projects; red run on the core's head | test server | **NOT_RUN at the time of writing**: the job (`~/work/res2690_job.sh`, result file `~/work/TENANTS-RESIDENTS-2690-result.txt`) waits in the server's queue behind other rows' jobs |

NOT_RUN: the full backend and frontend suites (the release gate's job); pixel baselines (no pixel spec covers the new screen; none
refreshed); a lab check (no device is touched); the English interface by eye (texts written, checked only by the i18n unit specs).

## Merge notes

* Shared lines (one each): `routers/__init__.py` Mount `tenants_residents`; `scripts/gen_wire_types.py` family `TenantsResidents`
  (generated `frontend/src/api/generated/wire-tenants-residents.ts`); `tenants/shell.ts` `TENANTS_SCREENS.residents` now
  `tenants-residents` (the core's interim `tenants/tenants-overview.ts` is no longer drawn - delete it at the merge or keep it as the
  core decides); `scripts/design_ratchet_scroll_allow.json` one `long-lists-scroll` entry (`tenants/residents-styles.ts`).
* Generated files: `contracts/API_INVENTORY.md` (two routes), `frontend/src/i18n/lang/en.ts` (re-run `node scripts/i18n-split-langs.mjs`
  after merging other rows' packs: the file is regenerated, its numbering moves).
* `tests/evidence-tenants-shell-2690.spec.ts` (the core's spec): its two residents checks read the residents' screen now (two more
  mocked reads); nothing else of it changed.
* Design ratchet: px-literal +2 (two media queries); the lead raises the baseline at the train.

## Decisions and open questions (the recommended option was built)

1. **Former residents in the list** - removed cards and cards past their move-out date are "former"; the list shows current residents
   by default, former ones with the status filter or the former counter. Recommendation built: a removed card stays visible as a
   tombstone (no number) so the management sees who left.
2. **Two building pictures** - the core's `<tenants-building>` shows unit state; this tab needs the channel reading of the mockup.
   Built: an own element. Recommendation: at the train, give `<tenants-building>` an optional per-unit reach map and drop this one.
3. **Number search** - whole numbers only (no partial digits), so the search cannot be used to guess numbers digit by digit, and only
   for a caller who sees numbers. Recommendation built.
4. **The commercial vocabulary** - only the unit word follows the site kind on this screen; the rest reads "resident". Recommendation:
   a follow-up pass with the core's `tenantsWord` for "resident(s)".
