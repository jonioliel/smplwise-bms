# AUTOMATION-HA2612-2590 - bulk delete / restore all of automations; new press kinds in the builder (2.59)

Base: origin/release/2580-train at 299bda15a. Plan: private/planning/ha_2612_capabilities_plan_2026-12-07_HE.md, items 2 and 3
(owner approved, all answers = recommendation).

## 1. Bulk delete and "restore all"

Backend (`services/automation_ops.py`, `routers/automations.py`, `wire/automations.py`):

- `POST /automations/bulk-delete` `{items: [{kind, id, base_revision}] (1-25), confirm, client_request_id}` ->
  `{results: [{kind, id, ok, trash_id?, expires_at?, error?, message?}], deleted, skipped}`. Every item goes through the single delete
  path itself (`delete(...)`): to the recycle bin, its own audit row, its own permission and revision check, the per-minute write limit per
  item, the same bridge gate. Single delete asks for no step-up, so the bulk route asks for none. A refused item is a result row with its
  code and localized message - never dropped. Without `confirm`: 409 `confirmation_required`, audited (`automation.bulk_delete`).
  Duplicates are folded. A retry with the same `client_request_id` replays each item (`<crid>#<i>`), also after the item is already
  in the trash (`_bulk_delete_one` checks the stored outcome before reading the item).
- `POST /automations/trash/restore-all` `{trash_ids (1-25), client_request_id}` -> `{results: [{trash_id, ok, status?, restored_id?,
  id_changed?, error?, message?}], restored, skipped}`; each id is the single restore (comes back switched off).
- No SAVEPOINT per item: `db.unlocked()` commits around the bridge calls; each item is its own unit (an ApiError of one item is its row).
- Wire models `AutomationsBulkDelete(Result)` / `AutomationsRestoreAll(Result)`; `frontend/src/api/generated/wire-automations.ts`
  regenerated; the response-model ratchet stays at its baseline (897). API table rows 25 / 26 in docs/architecture/AUTOMATIONS_API.md.

Frontend:

- `api/automations.ts`: `bulkDelete` / `restoreAll` on the adapter (HTTP and the demo store), `deleteMany` / `restoreMany` (25 a request;
  an item without a revision and every item of a request that fails as a whole are reported with a reason).
- `screens/devices-automations.ts`: a "בחירה" icon key in the automations toolbar (only where the caller may delete at least one).
  While picking, the toolbar's own line becomes the selection bar ("N נבחרו", select / clear the page, "מחק נבחרים", cancel) - no new row,
  no scroll. The confirmation names the items that will be skipped (no delete right); after the delete a toast with "שחזור" (all
  deleted come back) or, when something was skipped, a result dialog that lists each skipped item with its reason and offers "שחזור".
  The name lists are paged (sw-pager), never scrolled. Picking ends on another kind, the drawer or the editor.
- `components/sw-automation-row.ts`, `sw-automation-card.ts`: `selecting` / `selected`; a check box (sw-checkbox) instead of the switch,
  a press on the item picks it (event `select`), no menu; the picked item carries the accent ring. `data-deletable` marks what the caller
  may delete.
- `screens/automation-drawer.ts`: "שחזר הכל" in the recycle bin footer (two or more restorable rows); what could not be restored stays in
  the list and is named with its reason in a banner above it.

## 2. New press kinds

- `PressKind` adds `triple`, `quadruple`, `release` (release after hold, `remote_button_long_release`), in `services/wall_buttons.py`,
  the bridge's `config_policy.py` (identical families; the drift test compares both) and `frontend/src/api/automations.ts`.
- Every other press trigger the device reports is typed: press `other`, its integration word kept verbatim (`ha_type`); the label is the
  Hebrew word when known (`press_label` / `pressLabel`), else the raw word. A button that is not numbered (`turn_on`, `dim_up`) keeps its
  own subtype (`button` null) and shows its Hebrew name (`button_label` / `buttonLabel`).
- What is a press: a family word, or a press word in the type or the subtype. `device_offline`, a subtype out of range (`button_99`) or
  anything not a plain word stays locked, as before.
- Saved automations: unchanged blocks emit the stored trigger byte for byte (tests below). The bridge is bumped to 0.10.12; with an older
  paired bridge a NEW or changed press of the new vocabulary is refused before saving (`bridge_too_old`, 422), and unchanged typed blocks
  of the new vocabulary ride in the `preserved` fingerprints, so the old bridge accepts saving the rest of the automation.
- Picker (`automation-ext-forms.ts`): the presses the device reports, in the known order, then the others; a named button is a key with
  its name. The test plan dialog matches by the stored words.
- Hebrew and English texts for every new string (backend `automation_text_i18n.py`; frontend English packs api-automation, automation,
  devices, components).

## 3. Tests (real results)

Backend, runner slot B (`p2590_automation_be.sh`, head 1823a8aae):

- `tests/test_automation_ha2612_2590.py` (12 tests): before (base 299bda15a + the new file) **10 failed, 2 passed** (the two that pass check
  behaviour kept: a press the family does not have is refused, a non-press stays locked); after **12 passed**.
- Neighbours after: automation model / text / policy / char corpora 9989 passed; automations API group 52 passed; preview / probe / scope /
  writes / trash runs / door automation 179 passed; kav079 + fix-automation 102 passed; bridge config 72 passed; the 21 files whose
  bridge version pin moved 827 passed, 1 skipped; wire group 449 passed. `gen_wire_types --check` 0, `sync_integration --check` up to date,
  `wire_ratchet` 897 = baseline, `lint_backend --strict` 0 findings.
- Changed expectations: `test_kav079_model.py` (`turn_on` now types; the refused press is now `quintuple`; families compared whole),
  `fixtures/automation_validate_draft_char_2450.json` (cases 181, 708, 709, 710: the triple press is valid now - only those four).
- On the PC (one file at a time): test_automations_api 7, test_wire_ratchet_2480 7, test_wire_routers_e_2480 95, test_bridge_080 3,
  test_lovelace_card 6 passed.

Frontend, runner slot B (`p2590_automation_fe.sh` at 1823a8aae, re-check `p2590_automation_fe2.sh`):

- tsc app + tests: 0 errors; eslint on the changed files: 0 errors; lazy-tags OK; i18n split OK; build OK.
- `unit-automation-ha2612-2590.spec.ts`: before (base) fails to load (`BULK_MAX` / the new helpers do not exist); after: the automation /
  kavarnit / i18n unit set 253 passed.
- `evidence-automation-ha2612-2590.spec.ts` (8 tests): before (base build) 8 failed; after 7 passed, 1 failed (the cards view on a phone shows
  one card a page - the spec asked for two; fixed in f4e8bdc12, see the re-check below).
- Neighbour specs (automations list, no-scroll, polish2, layout 1366, kavarnit, kavarnit-ext, fix-automation2, builder), desktop + mobile:
  266 passed, 178 skipped (project-filtered), 0 failed.
- unused-exports at 1823a8aae: 2 new exports (`BulkDeleteRow`, `RestoreAllRow`) -> made file-local in f4e8bdc12.
- Re-check: section 5.

Compare page: private/planning/automation_ha2612_2590_compare_2026-11-28.html (desktop 1440 and phone 390, light and dark; the list
before / after, picking, the confirmation, the recycle bin with "שחזר הכל").

Pixel baselines: no pixel spec covers the automations list (checked: the glass-bridge pixel spec covers tickets only), so none to refresh.

## 4. NOT_RUN

- The builder's press picker with the new kinds has no page spec or picture (needs a device trigger list in the demo); covered by the
  backend and frontend unit tests only.
- No lab / Home Assistant run (no lab access for this row); the bridge 0.10.12 needs one Home Assistant restart where it is installed.

## 5. Re-check after f4e8bdc12

Runner slot B (`p2590_automation_fe2.sh`, head f4e8bdc12): tsc app + tests 0 errors; unused-exports OK (no export outside the baseline);
unit `unit-automation-ha2612-2590` + `unit-kavarnit-ext` + `unit-automations` 75 passed; build OK; `evidence-automation-ha2612-2590.spec.ts`
**8 passed**.
