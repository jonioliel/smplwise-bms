# WHATS-NEW-2640 - a "What's new" card that really fills, from the bundled changelog

Branch `pilot/WHATS-NEW-2640` from `origin/release/2632-all` (`2d186436f`). Target: 2.64 (the small extra of the ideas page of 12.12,
`private/planning/ideas_2026-12-12_HE.html`: "`services/self_update.py` returns `"notes": []` for the update screen's What's new card;
fill it from the bundled CHANGELOG, no network"). Not merged, no tag.

## 1. What the user gets

Settings › Maintenance › **Updates** (`#/system/update`, holders of `system.update`):

| state | the card |
|---|---|
| no update | **"מה חדש בגרסה הזו"** - the running version's own notes: the version, its day, a badge "מותקנת", the summary, then the lines grouped as "חדש" / "שופר" / "תוקן" (and "השתנה" / "אבטחה" / a section's own heading where the changelog has one) |
| an update is offered | **"מה חדש"** - the newer versions' notes when the bundled file carries them (normally it does not, see 3), otherwise one line "הפירוט של גרסה X יוצג כאן אחרי העדכון."; the "עדכן" button; then the running version's notes as above |
| no notes and no update | no card (an image whose changelog has no section for its version) |

- **The reader's language.** Hebrew in the Hebrew interface, English in the English one; a line written only in the other language is
  shown as it is (never dropped), in its own direction: an English line in the Hebrew page reads left to right, isolated inside a
  line that keeps the page's direction, so its bullet and edge stay on the right like its neighbours' (and the reverse).
- **No scrolling inside the card.** A version with more than four lines shows four, then **"עוד (N)"**; "פחות" folds it again (44 px
  target on a phone). The page itself is the usual settings column.
- **Plain text only.** Markdown marks, links (their words stay), `[platform-restart]` and other `[tags]`, HTML tags, control and
  bidi-override characters and internal row ids (`NMC-VIDEO-2632`, `ABC-1234`, `CR-021 S4`, `(BULK-REBOOT-2631)`) are removed;
  standards and versions that look alike stay (`SHA-256`, `UTF-8`, `H-264`, `ISO-8601`, `CVE-2026-1234`, `2.63.2`). The browser renders
  every text as text, never HTML. A leading "topic:" (up to 48 characters, e.g. "וידאו חי:") is set in the heading ink.
- A version flagged `[platform-restart]` keeps the existing line "דורש הפעלה מחדש של תשתית המערכת".
- No new text names the platform (UI copy rule); the changelog's own wording is shown as written (this is a settings screen).

## 2. Where the text comes from

`smplwise_vms/CHANGELOG.md` is already in the image (`Dockerfile`: `COPY CHANGELOG.md /app/CHANGELOG.md`, added for the
`[platform-restart]` marker of CR-021 S4). The new `services/whats_new.py` reads it through `release_notes.changelog_path()` /
`read_head()` (the image path `/app/CHANGELOG.md`, the repository path in development, `SW_CHANGELOG` to override):

- **Bounded.** The file is read from its start, at most `release_notes.MAX_BYTES` (2 MB; the newest versions come first), its last
  partial line dropped; a line is cut at 8000 characters, a text at 900 (a summary at 1600, at a word, with "…"), an entry keeps 40 lines
  (`more` counts the rest), at most 5 newer entries. The parsed file is cached by path, size and modification time (one parse per
  process; ~50 ms for the whole 1.97 MB file, ~8 ms for the running version's entry).
- **Never an error.** A missing, unreadable, binary or malformed file, or any fault of the parser, gives `notes: []` (logged once as a
  warning) - the state route answers as before.
- **The forms the changelog took** (all 306 bundled sections parse; the 40 newest give both languages on every line):

| form (releases) | example | reading |
|---|---|---|
| one bullet "Hebrew - English" (2.43 and later) | `- וידאו חי: ... - Live video: ...` | cut at the one separator (` - `, ` – `, ` — `, ` / `) that leaves Hebrew on one side and English on the other with the fewest letters of the other script on each side; quoted labels and code do not count |
| labelled pairs (2.33 - 2.40) | `- **עברית:** ...` then `- **English:** ...` (either order, also `**English - what was added:**`) | the label decides; the two halves of a pair become one line |
| "English / Hebrew" (2.0 - 2.4) | `- [platform-restart] Bridge 0.9.8: ... / גשר 0.9.8: ...` | the same cut, English first |
| one language, no sections (0.1.x) | `- Cameras on the map.` | the language of its letters; bullets under the heading are untitled lines |

- **Summary:** the `תקציר:` / `Summary:` paragraphs; else the first plain paragraph before the sections (install notes such as
  `**אחרי ההתקנה:**` / `After installing:` are skipped); else the heading's own title (`## 2.63.2 (pilot) - 2026-12-12 - <title>`). The
  day is the heading's `YYYY-MM-DD` when there is one.
- **Sections kept:** new, improved, fixed, changed, security, and a section of no known kind under its own heading. **Left out:** the
  server API details (`שינוי בממשק השרת - API change`), install / migration / rollback, known limits / gaps, tests and the release
  gate, documents, developer / internal notes, "behind the scenes", the long English review details (`פירוט באנגלית - Details`) and the
  how-to / off-by-default sections. `## Unreleased` and any other `#` / `##` heading end a version's section; fenced code, tables,
  quotes and HTML comments are skipped.

## 3. Which versions, and why the newer text is not there

`GET /api/v1/system/update/state` (`self_update.view`) returns `notes` newest first:

1. while an update is offered (`update_available`, strictly newer by the existing downgrade guard), the bundled sections of the
   versions above the running one **up to the store's latest** (a bundled version above the latest is not shown);
2. the running version's own section (`installed: true`).

The running image was built before the newer release, so in production step 1 is normally empty and the card says the details come
with the update - which is true: after the update the card shows the new version's own notes. The newer text is **never fetched**: no
network, no infrastructure call (`/addons/self/changelog` stays unused - CR-021 security notes, "no upstream text echoed or stored";
`docs/security/CR021_SELF_UPDATE_SECURITY_NOTES.md` section 5 now says what was built). A caller without `system.update` still gets
`{update_available: false}` and nothing else.

## 4. API change (additive in practice)

`notes[]` of `GET /system/update/state` was always `[]`; each entry is now
`{version, date, installed, platform_restart, summary: {he, en}, items: [{kind, label, he, en}], more}`. `kind` is one of `new`,
`improved`, `fixed`, `changed`, `security`, `other`; `label` (`{he, en}` or null) names an "other" section; either language may be null.
The frontend type `UpdateNote` (`frontend/src/api/system-update.ts`) was a placeholder `{version, he?, en?, platform_restart?}` that no
server ever filled; it is replaced. No route, permission, migration or wire model is added or removed.

## 5. A fix on the way: the 2 MB cap of `release_notes`

`services/release_notes.py` refused a changelog above `MAX_BYTES` (2 MB) and returned None - the bundled file is **1.97 MB** at 2.63.2
and grows ~30-40 KB a release, so within a few releases the running version's `[platform-restart]` marker would have been lost
silently (no "restart required" reason after an update that needs one). `read_changelog` now reads the file's head (at most
`MAX_BYTES`, the partial last line dropped, a byte-order mark removed) instead of refusing it; the running version is the first
section, so the marker is always inside. Regression test:
`test_whats_new_2640.py::test_a_changelog_above_2_mb_still_flags_the_running_version` (a 2.7 MB file).

## 6. Files

- Backend: `services/whats_new.py` (new), `services/release_notes.py` (`changelog_path`, `read_head`, the bounded read),
  `services/self_update.py` (`view` fills `notes`).
- Frontend: `screens/system-update-notes.ts` (new, pure reading: language pick, topic, grouping, folding), `screens/system-update.ts`
  (the card), `api/system-update.ts` (the type), `i18n/lang/en/i18n/msg/system-b.ts` (9 English texts).
- Tests: `backend/tests/test_whats_new_2640.py` (new) with `tests/fixtures/whats_new_2640/` (`current.md`, `labelled.md`,
  `plain.md`: synthetic, one per form); `test_self_update.py` (the exact-shape state test points the notes at an empty path);
  `frontend/tests/unit-whats-new-2640.spec.ts`, `evidence-whats-new-2640.spec.ts` (new); `evidence-system-update.spec.ts`,
  `evidence-system-update-apply.spec.ts`, `layout-update-screens.spec.ts` (the mocks use the new shape; the empty line's new text).
- Docs: this note, `docs/user-guide/he/83-updates_HE.md` ("רואה מה חדש בגרסה"), `docs/security/CR021_SELF_UPDATE_SECURITY_NOTES.md`.

## 7. Tests and checks

All on the workstation (2026-12-13), Windows, Python 3.12.10 (the repository virtual environment: `py -3.12` lacks the backend
dependencies), Node 24.21.0; nothing on the runner, no lab, no device.

| check | command (from the folder named) | result |
|---|---|---|
| new backend suite | `backend`: `pytest tests/test_whats_new_2640.py` | **57 passed** |
| neighbouring backend suites | `backend`: `pytest tests/test_release_notes_marker.py tests/test_self_update.py tests/test_self_update_s3.py tests/test_self_update_s3_fixes.py tests/test_self_update_s4_downgrade.py tests/test_self_update_switch.py tests/test_singletons_registered.py` | **123 passed** |
| ruff | `py -3.12 -m ruff check` on `whats_new.py`, `release_notes.py`, `test_whats_new_2640.py` | clean |
| frontend unit | `frontend`: `npx playwright test -c playwright.unit.config.ts tests/unit-whats-new-2640.spec.ts` | **8 passed** |
| build | `frontend`: `npm run build` (`tsc --noEmit` + `vite build`) | exit 0 |
| typecheck tests / scripts | `frontend`: `tsc --noEmit -p tsconfig.tests.json`, `-p tsconfig.scripts.json` | exit 0 / exit 0 |
| eslint | `frontend`: `npx eslint` on the changed sources | clean |
| unused exports | `frontend`: `node scripts/unused-exports.mjs --enforce` | OK (no export outside the baseline) |
| English texts | repo: `node scripts/i18n_missing_keys.mjs --ratchet` | hard-coded 0, gap keys 4, placeholder keys 1 (unchanged) |
| design ratchet | repo: `py -3.12 scripts/design_ratchet.py` | no count above the baseline (scroll-container 13, color-literal 1984 unchanged) |
| evidence + the update screens' specs | `frontend`: `npx playwright test tests/evidence-whats-new-2640.spec.ts tests/evidence-system-update.spec.ts tests/evidence-system-update-apply.spec.ts tests/layout-update-screens.spec.ts --workers=2` (own preview port, desktop / tablet / phone) | **242 passed, 22 skipped** (the new spec: 12 passed on desktop + phone, 6 skipped on tablet by design; the other skips are the existing specs' own) |
| registry | `py -3.12 scripts/project_status.py --write` | PASS (registry links) |

Screenshots (`SW_SHOTS=1`, desktop 1440 and phone 390): `docs/evidence/WHATS-NEW-2640/` - `installed-folded`, `installed-open`,
`installed-en`, `update-offered`, `update-bundled-newer`, `page-installed` (each `-desktop` / `-mobile`).

**NOT_RUN:** the full backend suite and the full Playwright suite, the release gate on the runner, pixel baselines, an add-on image
build, the lab (the card was not seen on a real installation), the screen reader pass.

## 8. Known limits (honest)

- **The newer version's text is not shown before the update** (by design: no network, no upstream text). If the owner wants it, the
  option recorded in the CR-021 security notes (the infrastructure's changelog read as escaped, capped plain text, never stored) is a
  separate owner + security decision.
- The language split is a heuristic over the changelog's free text. On the 40 newest bundled versions every line splits into both
  languages; in releases before 2.20 some English lines name Hebrew screen labels without quotes and stay as written. Release notes
  keep the "Hebrew - English" bullet form (unchanged convention) - nothing else is required of their authors.
- Short review codes of old releases (`K-01`, `TP-02`) are not treated as row ids (too close to real words); the convention of the
  current releases does not use them in user-facing lines.
- The card shows the changelog's wording as written; it names the platform where a release note does (settings screen).

## 9. Rollback

Revert the branch's commits. No migration, no setting, no stored data; the state's `notes` returns to `[]` and the card to its old
"no details" form. The `release_notes` bounded read is independent and safe to keep.
