# TENANTS-LOBBY-POSTER-WARNING-2750 - the old-poster warning stays until a manager marks the posters replaced

Branch `pilot/TENANTS-LOBBY-POSTER-WARNING-2750` (worktree `C:\cloude\wt-lobby-warning`), cut from `origin/pilot/TENANTS-LOBBY-QR-2750`
(`aaa4b9792`). Row for 2.75, from the independent review `private/review/REVIEW_GATE_JOIN_LOBBY_2750_2026-12-20.md`, finding L1-3,
owner answer 2a. Backend (one route, one activity action), the link dialog's poster line, documents and tests: **no migration**, no new
setting, no device or site contact. `management/*.json` is not edited (section 7).

## State and next step

**State: done and pushed; not merged.** Section 5 lists what ran, where, and what did not.

Next step: the lead merges the branch into the 2.75 train after `pilot/TENANTS-LOBBY-QR-2750` (its base). Beside that row it touches
`docs/security/TENANTS_RESIDENT_GATE.md` (5.5, item 13 of section 14 and one row of the section 10 table) and
`contracts/API_INVENTORY.md` (one route).

**Merging into the train (security review P-2).** The train was not merged into this branch (as asked). The merge is expected to
conflict in `smplwise_vms/backend/smplwise/services/tenants/activity.py` (`ACTIONS` and the `AUDITED_ACTIONS` expression), in
`docs/security/TENANTS_RESIDENT_GATE.md` and in `contracts/API_INVENTORY.md`. In the resolution keep both sides:
- `AUDITED_ACTIONS` keeps this branch's `"link.posters_replaced"` in the explicit set **and** the train's
  `- {"committee.change_requested"}` subtraction; `ACTIONS` keeps both new actions;
- the security document keeps both paragraphs and both table rows; `contracts/API_INVENTORY.md` is regenerated after the merge
  (`python scripts/api_inventory.py`), not hand-merged.
After the merge run at least `python -m pytest
"tests/test_tenants_lobby_poster_warning_2750.py::test_the_mark_is_logged_content_free_and_audited"` (the mark is still audited), and
the whole `tests/test_tenants_lobby_poster_warning_2750.py`.

## 1. The gap (review L1-3)

After the building link is replaced, every lobby poster printed before opens nothing. TENANTS-LOBBY-QR-2750 warned about it on the link
dialog, but the warning went as soon as any poster was made - and opening the print view records a poster even when the print dialog is
cancelled - while the old sheets still hung at the entrances. The owner chose (2a): the warning stays until a manager marks that the
posters were replaced.

## 2. Change

- **The rule** (`services/tenants/lobby_poster.py`, `state` / `_stale`): `stale` is true while a poster made since the building's last
  "posters replaced" mark (since ever, without one) carries another code than the live one, or the last mark itself was for another code
  (the link was replaced, or the module key changed, after it). A new poster - print view or PDF - no longer clears it.
- **The mark** (`mark_replaced`): one activity row `link.posters_replaced` with the live poster code only (never the link), written only
  while the warning is up (a second press, or a screen read before another manager marked, writes nothing). `activity.ACTIONS` and,
  explicitly, `AUDITED_ACTIONS` (mirrored to the audit log as `tenants.link.posters_replaced`: it ends a warning for every manager of the
  building, so who ended it is on record). Labels in the residents' file (`services/tenants/file.py`, Hebrew and English).
- **The route** (`routers/tenants_link.py`): `POST /tenants/buildings/{id}/link/posters-replaced`, body `{"code": "<poster code>"}`
  (StrictStr, 1-32 characters, unknown fields refused). The building's managers only - `tenants.manage` on that building, the poster
  routes' own check (`_manageable_building`): a building the caller cannot see is the uniform 404, a committee member the audited 403,
  the module off 404. The code must be the live poster code: when the link was replaced again since the screen was read, 409
  `tenants_poster_code_changed` (a new registered message, Hebrew and English) and nothing is written. Answers the poster line
  (`TenantLinkPoster`). `frontend/src/api/generated/wire-tenants-link.ts` and `contracts/API_INVENTORY.md` regenerated.
- **No migration**: the mark lives in the existing activity log beside `link.poster` (no `db.GUARDED_MIGRATIONS` change, no number used).
- **The screen** (`frontend/src/tenants/tenants-invite.ts`, `invite-logic.ts`): the poster line's warning reads "הקישור הוחלף. כרזות עם
  קוד קודם כבר לא פותחות דבר." / "The link was replaced. Posters with an earlier code open nothing." (it no longer names "the last
  poster", which a new poster does not end), and in the line's title, right after the poster code it confirms, a small key
  "סימון שהוחלפו" / "Mark replaced" (`data-poster-replaced`), only while the warning is up. It asks first (the app's own confirm dialog: "mark only once a poster with
  code {code} hangs at every entrance of the building; the warning goes for every manager, and the mark is logged"), sends the code the
  line shows, and draws the answer. A refusal keeps the warning and shows the server's message in the line's error place. A poster made
  on the screen moves the line's date only (`posterAfterMade`). English in `frontend/src/i18n/lang/en/i18n/msg/tenants-link.ts`; no
  Arabic or Russian (a management screen).
- `docs/security/TENANTS_RESIDENT_GATE.md` section 5.5: the new rule, the mark, who may mark, what is logged and the known limits.

Design (impeccable, Operate mode refinement of the incumbent dialog; no PRODUCT.md / DESIGN.md): the app's existing small key
(`pill mini`, the resident card's), the `check` icon, in the poster line's title beside the code - not a third key beside print and PDF:
on a phone that third key took a row of its own, and right after a replacement (the dialog's fullest state) the dialog then scrolled
(seen in the first evidence run, section 4). No new row and no scrolling, measured in the evidence at three sizes. The detector on
`tenants-invite.ts`: `[]`.

## 3. Tests

- `smplwise_vms/backend/tests/test_tenants_lobby_poster_warning_2750.py` (10, new): a new poster or PDF keeps the warning, the mark
  clears it, and a poster with the live code after the mark keeps it clear; a cancelled print view (three of them) does not clear it; a
  replacement after the mark raises it again; so does a new module key; no poster ever made, no warning; the mark carries the code the
  manager saw (409 for an old code, 422 for an empty, long or extra-field body, nothing written); without a warning nothing is written
  (no activity, no audit row); the mark is logged content-free and audited; only the building's managers mark (403 committee, 404
  another building, unknown building, module off); another building's mark does not touch the warning.
- `smplwise_vms/backend/tests/test_tenants_lobby_poster_2750.py` (updated): its two tests that expected a new poster to clear the
  warning now expect it to stay, and one of them marks the posters to clear it.
- `frontend/tests/unit-tenants-lobby-poster-warning-2750.spec.ts` (2, new): `posterAfterMade` keeps the warning; the new texts have
  their English with the same placeholders, and the old text is gone.
- `frontend/tests/evidence-tenants-lobby-poster-warning-2750.spec.ts` (6 x 3 sizes, new): the warning and its key (picture `stale-*`);
  print and PDF keep the warning; the key asks first, a cancel sends nothing, the mark sends the line's code and the warning goes
  (`marked-*`); a refused mark says why and keeps it; right after a replacement - the fullest dialog - the warning, the key and the note
  fit (`replaced-*`); English (`stale-en-*`). Review round (P-5): after a mark the focus is on the print key; a refused mark (409)
  reads the link again and shows the new live code beside the reason. Each checks that nothing scrolls and no key is cut. Pictures:
  `docs/design/evidence/TENANTS-LOBBY-POSTER-WARNING-2750/`.
- `frontend/tests/evidence-tenants-lobby-poster-2750.spec.ts` (updated): after a replacement, a new poster keeps the warning.

## 4. What ran, and what did not

All on this PC (the test server was unavailable and was not touched), through the shared heavy-run queue, Playwright `--workers=1`.

**Red, at `6f792e2f8` (the tests alone on the base code):**
- backend, the new file and `test_tenants_lobby_poster_2750.py`: 11 failed, 14 passed, 1 skipped. The 11 are the new file's 9 that need
  the mark or the new rule, and the two updated LOBBY-QR tests; the new file's `test_no_poster_ever_made_means_no_warning` passes on the
  base (it pins the behaviour kept). The skip is LOBBY-QR's `test_the_real_poster_is_one_a4_page_with_both_languages` (it needs
  `fpdf` and `pymupdf`; this PC's venv lacks at least one).
- unit: the spec does not load (`posterAfterMade` is not exported) - 0 ran.
- evidence: NOT_RUN on the base (it needs a build of the base; the spec waits for `[data-poster-replaced]`, which the base never draws).

**Green (code `97ba7b754`):**
- `scripts/gen_wire_types.py --check`: exit 0. `ruff check` (ruff 0.17.5 under Python 3.12; the worktree's venv has no ruff) on the
  seven Python files: all checks passed - after the new test file takes the poster world fixture by assignment (`g = lobby_qr.g`)
  rather than by import (ruff F811), in the code commit.
- pytest, the two files with their neighbours `test_tenants_link_2690.py`, `test_routers_table_2440.py`, `test_wire_route_coverage_2460.py`,
  `test_tenants_file_2690.py` and `test_tenants_core_2690.py`: 217 passed, 2 skipped.
- unit: 18 passed - the new spec, `unit-tenants-lobby-poster-2750`, `unit-i18n-en-ratchet-2490`, `unit-no-native-dialogs`.
- eslint on the changed sources: 0 errors. `tsc --noEmit -p tsconfig.tests.json`: exit 0.
- `npm run build`: exit 0. First page (entry): gzip 680,915 B of 699,000 (-18,085), raw 2,323,896 B of 2,396,000 (`bundle-budget.mjs`).
- evidence, the new spec with `evidence-tenants-lobby-poster-2750` and `evidence-tenants-invite-2690`, three sizes: first run 85 passed,
  2 failed - on the phone, right after a replacement, the third key took a row of its own and the dialog scrolled (the new spec and
  LOBBY-QR's own); the key moved to the title line (section 2) - then 87 passed.

**Mutations (each applied alone, then restored; all caught):**
1. the old rule (the last poster's code decides) -> 6 failed.
2. the last mark's own code is not checked -> 2 failed (a replacement, and a new module key, after the mark).
3. no 409 for a code that is not the live one -> 1 failed.
4. no permission check on the mark (any viewer of the building) -> 1 failed (`test_only_the_building_managers_mark`).
5. the mark is written even without a warning -> 1 failed.
6. the mark is not audited -> 1 failed.
7. a poster made on the screen clears the warning (`posterAfterMade`) -> unit 1 failed, 1 passed.
8. the screen never draws the "mark replaced" key -> evidence (desktop) 6 failed.

**NOT_RUN (the test server; exact commands for the lead):**
- the full backend suite: `cd smplwise_vms/backend && python -m pytest -q`;
- the real poster test skipped here (`fpdf` and `pymupdf`): `python -m pytest
  "tests/test_tenants_lobby_poster_2750.py::test_the_real_poster_is_one_a4_page_with_both_languages" -q -rs`;
- the runner entry check of the branch and the release gate's evidence with the pixel baselines refreshed on the runner (the pictures
  here are PC renders): `bash ~/gate_clean.sh` then the usual gate run for the 2.75 train with this branch merged;
- the evidence red on the base, in a scratch worktree of `aaa4b9792` with this branch's spec copied into `frontend/tests/`:
  `npm run build && npx playwright test tests/evidence-tenants-lobby-poster-warning-2750.spec.ts --workers=1`.

## 5. Open points (decided by the recommendation; for the owner)

1. **May a manager mark before any poster with the live code was made?** Built: (a) yes - the mark is the manager's statement that the
   paper at every entrance carries the live code (it may have been printed elsewhere, or from an older copy of the PDF). Not built: (b)
   require a `link.poster` row with the live code first. **Answered 1a** with the security review (P-3, 2026-12-20); written into
   `docs/security/TENANTS_RESIDENT_GATE.md` 5.5: the mark is the manager's statement, and the audit row holds it to account.
2. **The note after a replacement.** Built: (a) unchanged ("print a new poster for every entrance"); the warning and its key stand right
   above it. Not built: (b) add "and then mark the posters replaced" - the dialog is nearly full on a phone.
3. **Who may mark.** Built: (a) the building's managers (`tenants.manage`, as the poster itself). Not built: (b) `tenants.configure`
   only, as the replacement - the mark ends a warning, it changes no link.

## 6. Known limits

The server cannot know that the paper was really replaced: the mark is the manager's statement, and it is on record (audited). The
state reads the activity log, so after the log's retention removes the rows there is no warning; sheets printed before 2.75 (the old
"printable sheet") wrote no row.

## 7. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, new row `TENANTS-LOBBY-POSTER-WARNING-2750`: `status` REVIEW; `priority` P3; `acceptance` "target version
  2.75: the link dialog's old-poster warning stays until a manager marks the posters replaced (tenants.manage, audited); a new poster
  does not clear it"; `commit` the branch head; `evidence` "2026-12-20: review L1-3, owner answer 2a. pilot/TENANTS-LOBBY-POSTER-WARNING-2750
  (6f792e2f8 tests first, 97ba7b754 code); see docs/changes/TENANTS-LOBBY-POSTER-WARNING-2750.md".
- `management/test_catalog.json`, new entry `AT-TENANTS-LOBBY-POSTER-WARNING-2750-1`: "the old-poster warning stays until a manager
  marks the posters replaced; the mark is the building managers' only, carries the live code, is audited"; evidence files
  `smplwise_vms/backend/tests/test_tenants_lobby_poster_warning_2750.py`, `frontend/tests/unit-tenants-lobby-poster-warning-2750.spec.ts`,
  `frontend/tests/evidence-tenants-lobby-poster-warning-2750.spec.ts`; `notes` "2026-12-20, this PC (the test server was unavailable):
  see section 4 of the change note; the test server run is still due".

## 8. Migration and rollback

No migration and no setting; one new activity action. Rollback: revert the branch's commits. Rows `link.posters_replaced` already
written stay in the activity log and the audit log; an older server's `activity.ACTIONS` does not list the action, so the residents'
file shows its raw name for those rows, and the warning goes back to clearing on a new poster.

## 9. Security review round (2026-12-20): approved with fixes, no high finding

The review approved the row with fixes. Done here, each with a test that failed before it where a test applies:

- **P-1** (documents): `docs/security/TENANTS_RESIDENT_GATE.md` section 14, item 13 said the warning ends when a new poster is made and
  called the mark a follow-up row; it now says the warning ends with the manager's mark, a statement on record. Section 10 lists
  `link.posters_replaced` (audited, the live poster code only).
- **P-3** (owner answer 1a, documents): the behaviour stays; 5.5 says a mark needs no poster made here - it is the manager's statement,
  and the audit row holds it to account.
- **P-5** (`frontend/src/tenants/tenants-invite.ts`): after a successful mark the focus moves to the print key (the mark key disappears
  with the warning, and the focus no longer falls to the page); after a 409 the dialog reads the link again, so the line shows the new
  live code with the reason beside it. The 409 message no longer says to open the window again (`routers/tenants_link.py`, he/en).
- **P-2** (for the train merge): the "Merging into the train" paragraph at the top of this note. The train was not merged here.

Runs (this PC, the heavy-run queue, Playwright `--workers=1`):
- red, at `0cdd85cb2` (the evidence spec alone, on the code before the fix), desktop: 2 failed, 4 passed - "the focus is on the print
  key" and "the link is read again after the 409";
- green, at `7b560a666`: ruff clean; pytest (the new file, `test_tenants_lobby_poster_2750.py`, `test_tenants_link_2690.py`): 132
  passed, 2 skipped; unit (the new spec, `unit-tenants-lobby-poster-2750`, `unit-no-native-dialogs`): 12 passed; eslint 0 errors;
  `tsc -p tsconfig.tests.json` exit 0; build exit 0, first page gzip 680,921 B of 699,000 (-18,079); evidence (the new spec,
  `evidence-tenants-lobby-poster-2750`, `evidence-tenants-invite-2690`, three sizes): 87 passed;
- mutation: both P-5 changes removed in one build (the reload after the 409, and the focus move) -> evidence (desktop) 2 failed, 4
  passed: each of the two new checks fails on its own change. P-1 and P-3 are documents: no test.
