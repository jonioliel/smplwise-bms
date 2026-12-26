# DANGER-SETTINGS-2820 - the manager chooses which requests are urgent

Branch `pilot/DANGER-SETTINGS-2820`, over `pilot/DANGER-WORDS-2820` (`e65a9202ff`) with the shared form of LOST-EDITS-2820. Target 2.82.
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

NOT_RUN yet; the results are in the next commit of this document.
