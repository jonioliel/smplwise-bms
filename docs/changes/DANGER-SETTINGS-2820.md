# DANGER-SETTINGS-2820 - the manager chooses which requests are urgent

Branch `pilot/DANGER-SETTINGS-2820`, over the first part of `pilot/DANGER-WORDS-2820` (`c1615e6cf7`, only added dangers) with the shared form of LOST-EDITS-2820. Target 2.82.
No migration. Approved by the owner on 2026-12-25, together with the words of DANGER-WORDS-2820.

## What changed

Settings > the requests module > message channel has one more card, "אילו פניות נחשבות דחופות", with eight switches:

| Switch | Group of words | May endanger life |
|---|---|---|
| Fire and smoke | `U-fire` | yes |
| Gas | `U-gas` | yes |
| A trapped person | `U-trapped` | yes |
| Injury or medical distress | `U-medical` | yes |
| Electric shock and sparks | `U-electric` | yes |
| A cry for help | `U-help` | yes |
| A sticker report marked "dangerous" (since 2.83, REPORT-STICKER-2820) | `U-marked`, no words | yes |
| Flooding | `U-flood` | no |
| A break-in or a suspicious person | `U-security` | no |

- All eight are on until somebody changes them, which is the list that was approved. "Back to the defaults" turns all of them on.
- A request about a kind that is off comes in as any other request. A text with two dangers is urgent by the one that is on.
- Turning off a kind that may endanger life asks for a confirmation that names it. The server asks for it too (409 `confirm_life_types`).
- Only who holds `system.configure` reads and changes the switches. Every change is in the audit log (`ticket.intake.urgent_types`).
- The form sends only the switches that were changed, so two people who change different switches both hold.
- Words that the installation added by itself as urgent are urgent always.
- Beside the switches there is a link to the severity of every alert (Settings > notifications > sources).
- The words of the card are in Hebrew, English, Arabic and Russian. The Arabic and the Russian were not reviewed by a native speaker.

## For whoever reads the words

- `intake.danger_off(conn)`: the kinds that are off. `intake.build_lexicon(conn)` has them already.
- `danger_words.is_danger(kind, words, off)`: the report stickers give it `intake.danger_off(conn)`.
- What is stored is the list of the kinds that are off, so a kind that is added in a later version is urgent at first.

## Routes

`GET` and `PATCH` `/tickets/intake/urgent-types` (`{changes, was, confirm_life}`). The switches are kept with the settings of the module, and a save of
them does not move the revision that the other forms of the page were opened with.

## Verification

On the PC, at `fa72bfb151`:

| Check | Result |
|---|---|
| `tests/test_danger_settings_2820.py` | 37 passed (in two runs, 25 and 12) |
| `tests/test_danger_words_2820.py` | 2021 passed |
| `tsc` of the sources and of the tests, `eslint` of the changed files | exit 0 |
| `unit-intake.spec.ts` and `unit-urgent-types-2820.spec.ts` | 22 passed |
| `tests/test_i18n_errors_en_2520.py` | NOT_RUN. Two English texts of the shared form are missing here; they are in LOST-EDITS-2820 (`7897dd447d`) and come with the merge |
| `urgent-types-2820.spec.ts` (the card in the browser) | NOT_RUN |
