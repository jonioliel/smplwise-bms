# ADDON-OPTION-TEXT - the `tickets_public` option text names the residents' page too

Row for release 2.74 train review. Branch `pilot/ADDON-OPTION-TEXT`, cut from `origin/pilot/TRAIN-2740`. No code, UI, migration, device or site
contact; `management/*.json` is not edited.

## State and next step

**State: nothing left to change; the row is already satisfied on the base.** Next step: the lead closes the row (and its registry commit field,
which already reads 935d17395) without a code branch.

## Finding

The wording this row asks for was delivered by two earlier rows that shipped in 2.73.0 (tag v2.73.0):

- `GATE-PUBLIC-HARDEN-2730` section 4 (ADDON-OPTION-TEXT) changed the `tickets_public` bullets in `DOCS.md` and `DOCS_HE.md` and the
  comment in `config.yaml` to name the residents' page.
- `ADDON-OPTION-TRANSLATIONS-2730` created `smplwise_vms/translations/en.yaml` and `he.yaml` (the add-on had no translations folder before,
  see its own change note), with `tickets_public` described as the public listener of the service-ticket handler page AND the residents' page,
  and port 18093 described the same way, in both languages.

Checked on this base: `translations/en.yaml`, `translations/he.yaml`, `config.yaml` (comment and `ports_description` for 18093), `DOCS.md`,
`DOCS_HE.md` all name the residents' page for `tickets_public`. The 2.73.0 CHANGELOG line under "Fixed" says so too. The add-on ships exactly two
language files (en, he); there is no third.

## Test

Already present: `smplwise_vms/backend/tests/test_addon_option_translations_2730.py::test_tickets_public_names_the_residents_page_too` checks
both languages (port 18093, "residents" in English, the Hebrew word for residents in Hebrew). No new test was written.

## Registry lines (for the lead)

- Task `ADDON-OPTION-TEXT`: status REVIEW; evidence: already delivered in 2.73.0 by GATE-PUBLIC-HARDEN-2730 and ADDON-OPTION-TRANSLATIONS-2730; no code change.
- Catalog `AT-ADDON-OPTION-TEXT-1`: PASS by the existing test above once it runs in the train gate (not run on this branch, see the report).
