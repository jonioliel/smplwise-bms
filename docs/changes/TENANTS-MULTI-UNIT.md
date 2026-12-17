# TENANTS-MULTI-UNIT - one person, several units (version 2.70)

| | |
|---|---|
| Branch | `pilot/TENANTS-MULTI-UNIT`, cut from `origin/release/2690-all` at 872f55cd5 |
| Source | the owner's answer to question 25 of 2026-12-16 (follow-up row: one owner or resident may hold several units); the proposal in `docs/changes/TENANTS-ANSWERS-B-2690.md` ("TENANTS-MULTI-UNIT"); design `docs/changes/CR-TENANTS-2690.md` sections 5.1, 7, 8 |
| Migration | `0252_tenants_card_units.sql` (one new table; the number follows the train: 0249 privacy, 0250 join codes, 0251 answers B - see the merge notes) |

## State and next step

**State:** built, tested and pushed on `pilot/TENANTS-MULTI-UNIT` (merged with `origin/release/2690-all` at c1785102f). Backend,
gate, operator screens, residents' page, privacy, resident file and import are done; the row's tests are green (section 5).

**Next step:** the lead merges the row into the 2.70 train. Two notes there: the residents' page size budget is already red at the
train head (section 5), and the five owner questions (section 7) are built with the recommendation.

## 1. What it is

One person who holds several units: an owner of two apartments, a business with two shops. Until now a number could hold one card per
unit, so the same person was two cards: two people in every count, two files, two consents, two privacy requests. Now a card keeps
its **home unit** and gains a list of **extra units**.

| Area | Rule |
|---|---|
| Messages | counted and sent **once per person**: a card is one recipient, however many of its units the audience covers |
| Payments | charged and reported **once per unit**: every unit has its own row of a demand; the person sees and reports each one; the resident's file shows all of them |
| Structure and search | the person appears in **each** of their units, marked "extra unit" where it is not the home unit |
| File and privacy | still **one card**: the reveal, "my data", the erasure and the activity log cover every unit of the card |
| WhatsApp, gate, residents' page | know every unit of the person; the page shows a unit picker only when the person has more than one |

## 2. Data model

New table `tenant_card_units` (migration 0252):

| Column | Notes |
|---|---|
| `id` | primary key |
| `card_id` | references `tenant_cards(id)` |
| `unit_id` | references `tenant_units(id)` - an extra unit of the card |
| `lives_from` | optional local date; the payments of this unit start at its month (the home unit keeps the card's own `lives_from`) |
| `created_at` | UTC |

Unique `(card_id, unit_id)`; index on `unit_id`. A link row is never served to the gate by id and holds no personal column of its own
beyond the date. History is the activity log (`card.unit_added`, `card.unit_removed`), not the table: a removed link is deleted.

Rules (held in `services/tenants/card_units.py`, inside the caller's write transaction):

1. **Same building.** An extra unit is a live unit of the card's home building. A person with a unit in another building keeps a
   second card there, as before (open question 2).
2. Not the home unit, not twice, not a vacant unit (a vacant unit takes no card), at most `EXTRA_UNITS_MAX` = 20 per card.
3. **The number rules of the apartment count the person.** "A number once per apartment" and "at most X numbers per apartment"
   (`pairing.phones_per_unit`) count the live cards of a unit **and** the live cards linked to it. They hold when a unit is added,
   when a card is created in a unit, when a card's number changes (for every unit of the card) and when a card moves.
4. A link counts only while its card is live. A removed card keeps its links until the purge (the former resident reads in the home
   unit only); the purge and the erasure delete them.
5. Every add and remove bumps the card's revision (a stale revision answers 409), writes an activity row (`card.unit_added`,
   `card.unit_removed`, with the unit id and `via`) and its audit row.

## 3. Every surface

| Surface | Change |
|---|---|
| Card read (`TenantCard`) | `extra_units: [{unit_id, label, floor_id, lives_from}]` for every reader who may see the card; `lives_from` is the management's (null otherwise). `extra_unit: true` on a card shown in a list of one of its extra units |
| Card routes | `POST /tenants/cards/{id}/units` `{revision, unit_id, lives_from?}` and `DELETE /tenants/cards/{id}/units/{unit_id}?revision=` - `tenants.manage` on the building |
| Unit list (`GET /tenants/units/{id}/cards`) | the unit's own cards, then the cards linked to it (`extra_unit: true`) |
| Structure | a unit's `cards` count includes its linked cards (a unit held only as an extra unit reads "occupied"); a unit with links is not removed without a target, as a unit with cards |
| Merge / remove with a target | the links move with the unit: a link to the closed unit points to the target; it is dropped when the target is the card's home unit or already linked; the target's number rules hold (a refusal names the card) |
| Wizard removal | a unit with linked cards is `blocked`, as a unit with cards |
| Card move | to one of its extra units: that unit becomes home and its link is dropped; to another building: refused while the card has extra units (`tenants_card_has_units`) |
| Residents overview | a unit's current residents and its numbers include the linked cards |
| Residents list and search | one row per unit of the person; the extra-unit row carries `extra_unit: true` and that unit's place; a search by unit label finds the person under the extra unit too |
| Messages | the audience is the live cards whose home unit **or** extra unit is in the chosen places; each card once (the recipient row keeps the first unit of the person that the rule covers, the home unit first) |
| Payments | the demand's rows stay per unit; the treasurer's reminders reach the cards of the unit and the cards linked to it; the resident's file's payments part lists the rows of every unit of the card |
| Import | a column "extra units" / "יחידות נוספות": unit labels separated by commas; a label that is not an existing unit of the building refuses the row (`extra_unit_unknown`), as a vacant one (`extra_unit_vacant`), a number already in that unit (`extra_unit_phone_taken`), the unit's number limit (`phone_limit`) or more than 20 (`extra_units_full`); a caller without card rights is refused the column (`cards_not_allowed`); the import adds links, never removes one (`totals.links`, `sets: extra_units`) |
| Residents' gate | `/api/me` gives each card its `units` (home first, then the extra units, `extra: true`); `/api/charges` covers every unit of the session's cards, each row with its unit; "I paid" on a row of an extra unit is accepted; a new inquiry may name `unit_id` among the card's units (stored on the inquiry) |
| Residents' page | the header and the settings list every unit; the inquiry form and the payments list show a unit picker only when the person has more than one unit |
| WhatsApp | a broadcast is one message per person (it follows the recipients); opt-out by the agreed word already covers every card of the number |
| Privacy | "my data" has a section `extra_units` (the date and the unit's label, kind and entrance - never an id) and its payments section covers every unit (an extra unit from its own "lives from", else the month it was added); the purge - and so the erasure and the re-purge after a restore - deletes the links; retention rule `purge` |
| Resident file | the payments part covers every unit of the card; a row names its unit (`unit_label`) only when the card holds more than one. The apartment file stays the unit's home residents (a linked person is reached through their own file - see the merge notes) |
| Backup | `tenant_card_units` is exported and restored with the cards |
| Residents tab (operator) | the card shows "extra units" (only when it holds one; a manager removes one after a confirmation); a manager adds one with the link button in the card's header - a dialog offers only the units the card may take and says a refusal at its field; the person appears in each extra unit marked "extra unit" (the unit's people, the card's header, the list row) |

## 4. Permissions and privacy

* **Who adds or removes an extra unit:** `tenants.manage` on the building - the management company and the system administrator.
  The committee roles never hold it (owner question 1). A committee caller gets the audited 403.
* **Who sees the list:** anyone who may see the card (`tenants.view` on the building) sees its units - the committee and the chairperson
  included. The list carries labels and ids only; the phone, the consent and the dates follow the existing rules unchanged (owner
  question 3). `lives_from` of a link is the management's.
* **One card, one file.** The reveal of the number, the export, "my data", the erasure and the activity log stay per card; an extra
  unit adds no second copy of any personal value. An activity row of a link names the unit id only.
* **Scope.** Rule 1 keeps every unit of a card in one building, so every permission check stays on that building: a caller of another
  building never sees the card through a link.
* **The gate.** The session decides whose units are served; a `unit_id` from the page only picks among the card's own units
  (another unit is refused at the field, 422 `unit_id`, without saying whose it is).

## 5. Results

Real runs only.

* **Red first** (the backend file on the base 872f55cd5, a copy of the backend with only the new test file): 16 failed, 1 passed (the
  module-off guard also answers the uniform 404 when the route is missing).
* **Runner, at c07a34ba0** (every file on its own): `test_tenants_multi_unit_2700` 22 passed / 1 failed (the file part's row lost
  its unit in `file.py`'s mapping) and `test_tenants_import_2690` 1 failed (its exact totals saw the new `links` key) - both fixed in
  fb28e77af. Green on the runner: tenants core, structure, residents, messages, payments, gate, gate attacks, inquiries, privacy,
  file, answers A, answers B (struct, pay, msg, inbox), board, link, wa, `test_migrations`, `test_backup`, the wire ratchet,
  consumption, drift, route coverage, routers E; the wire types check; the app build; the residents' page build; eslint; unit specs
  `unit-tenants-multi-unit-2700` 6, inbox 11, resident payments 5, resident answers A 7, residents 12, structure 11, file 4, i18n packs
  10, i18n ratchet 6; evidence (three sizes each) `evidence-tenants-multi-unit-2700` 15, `evidence-resident-multi-unit-2700` 9,
  structure 21, file 33, resident 45, resident payments 12, resident inquiries 12, resident privacy 12. Two reds there:
  `evidence-tenants-residents-2690` on the phone (the "extra units" row made every card taller, so the phones pager covered the
  "end pairing" button) - fixed: the row shows only when the card holds an extra unit, and the add is a link button in the card's
  header; `unit-resident-2690` "within 40 KB gzip" - see below. `tsc -p tsconfig.tests.json` hit its 900 s limit there.
* **This PC, at the final head** (through run_heavy): `test_tenants_multi_unit_2700` 23 passed, `test_tenants_import_2690` and
  `test_tenants_file_2690` green; eslint on the touched files, `tsc` (app and tests), the app build, `evidence-tenants-multi-unit-2700`
  15 passed, `evidence-tenants-residents-2690` 36 passed, unit specs (multi-unit and residents) 18 passed.
* **Residents' page size budget** (`unit-resident-2690`, 40 KB gzip of js+css): the train head c1785102f already builds 41,280 bytes
  (red before this row); this row adds 548 bytes (41,828). The budget or the train's page needs the lead's decision.
* **NOT_RUN:** the residents' page evidence again after the last operator-only change (the page's files did not change after the
  runner run); the full backend suite (never on this PC); pixel baselines (this row adds no pixel spec).

## 6. Merge notes

* **Base.** Cut from `origin/release/2690-all` at 872f55cd5; the train head c1785102f (FILE, PRIVACY, 2.67, ANSWERS-A, ANSWERS-B) is
  merged in - it was the train's local head when merged and is `origin/release/2690-all` since. Conflicts resolved: `structure.py` (`_move_all` answers
  `(moved, merged)`; the links follow after it, also after ANSWERS-B's duplicate merge), `wire/tenants_resident.py` (MODELS: the
  train's models and `ResidentCardUnit`), `residents-card.ts` / `tenants-residents.ts` (the file link and the extra-unit marks side by
  side), the English catalogue (both lists). Generated wire types regenerated.
* **Migration** `0252_tenants_card_units.sql` - the train ends at 0251 (answers B). Re-checked before the push; if the train takes
  0252 first, this file is renumbered (one new table, no data change).
* **Shared registrations (one-line additions):** `activity.ACTIONS` (`card.unit_added`, `card.unit_removed`), `backup_lists.PROJECT`
  (`tenant_card_units` after the cards), `retention.RULES` (`tenant_card_units`: purge), `gate_privacy_data` (`EXPORT_COLUMNS` /
  `EXCLUDED_COLUMNS` for the table and the copy section `extra_units`), `privacy.purge_card` (one call, `card_units.delete_for_card`).
* **Wire:** `TenantCard.extra_units` / `extra_unit` (defaults: older readers unchanged), `ResidentCard.units` (default empty),
  `TenantFileRow.unit_label`, the import's `extra_units` column / `sets` word and `totals.links` (default 0).
* **Gate allow-list:** the gate modules read the links through `gate_card_units.py` (a `gate_*` module, read-only); `card_units.py`
  holds the rules and the writes and is never imported by a gate module.
* **Not changed on purpose:** the apartment file (row FILE) shows the unit's home residents only - a linked person's parts would carry
  the rows of their other units into it; the person is reached through their own file, which covers every unit. A follow-up can add
  linked residents with per-unit filtering if the owner wants it.

## 7. Questions for the owner (built with the recommendation)

1. Who adds a unit to a card: (a, built) the management and the system administrator only; (b) also the committee chairperson.
2. A unit in another building: (a, built) same building only - another building keeps a second card, as today; (b) a follow-up row for
   several buildings of one site.
3. The committee: (a, built) sees the person's list of units, without contact details beyond what it already may see; (b) sees only
   the unit it is looking at.
4. Import: (a, built) a column "extra units" with labels separated by commas; an unknown label refuses the row; (b) a row per unit with
   the same phone number.
5. Merging units: (a, built) a card's link to an extra unit moves with the unit; (b) the link is dropped and the management re-adds it.

## 8. Train gate tr2700r1 (17.12)
`evidence-resident-multi-unit-2700.spec.ts:100` and `:131` failed in all three views on the train's full gate (`583dfd457`), also
alone: the header showed only "דירה 23" and the inquiry form had no unit choices. **Not a product defect.** The spec reads the BUILT
residents' page (`SW_RESIDENT_BUNDLE`, else `frontend/dist-resident`, else the committed `smplwise_vms/www-resident`); the gate builds
only `frontend/dist`, so it read `www-resident`, last built for 2.69 (`399bc5b1c`) without this row's code (no `data-unit-picker` in
the bundle). The release step `npm run build:addon` rebuilds `www-resident` from the train's sources; the specs were re-run on the
runner on that tree (results in `docs/changes/RELEASE-2700-TRAIN.md` section 10).
