# PRESENCE-COUNT-2850 - "who is in the building": the people in a place that is closed to the viewer are counted

Release 2.85, over the 2.83 train. The server and two screens. No migration, no new permission, no new setting. One new sentence in Hebrew and English.

## The rule
The total of the building is the same for everybody who sees the whole building, because an evacuation is run by it. A viewer to whom a floor, a building or a site is
closed reads how many people are there, in one line and without a name or a floor: "3 people are in a place that is closed to you". The names are read by somebody
who sees that place.

## The change
- `services/presence_people`: every floor is `open`, `closed` (a deny inside what the viewer holds) or not theirs. The people on a closed floor are in `totals.inside` and
  in the new `totals.closed`; the floor is not in `floors`. The key is in the answer only when it counts somebody, so every other viewer gets the answer of before.
  A person who asked not to appear stays in `hidden`, and is not counted twice.
- A viewer who holds one floor only is told about that floor only, as before.
- `services/area_presence`: the line of a room whose floors are all closed has no people part. It never says 0.
- The audit row of the reading has the same count, and no name.
- `screens/explore-presence`: the line stands under the numbers, so it is seen in the map, in the list and in the counts-only mode.
- `xsection/xs-model` (the section of the building): a floor that is not in the answer has no number instead of 0, and there is no sum of the people when a floor has none.

## Texts
| Place | Hebrew | English |
|---|---|---|
| The line on the screen | {n} אנשים נמצאים במקום שחסום לך | {n} people are in a place that is closed to you |

For one person the counted-text rules write "אדם אחד נמצא במקום שחסום לך" and "1 person is in a place that is closed to you". Arabic and Russian show the Hebrew line until they are translated.

## Release notes
- עברית: במסך "מי במבנה", מי שקומה חסומה לו רואה כמה אנשים נמצאים שם, בלי שמות ובלי קומה. הסך הכול במבנה נשאר מלא.
- English: On "who is in the building", a viewer to whom a floor is closed reads how many people are there, without names and without the floor. The total of the building stays whole.

## Tests
A workstation, 2026-12-28, one run at a time. The screen cases run at the size of a desktop, a tablet and a phone.

| What | Result |
|---|---|
| Before (442c16bc07): `test_presence_count_2850.py` | 6 failed as expected, 2 passed (nothing is closed; a person who asked not to appear) |
| fb9ef750b1: the same file | 8 passed |
| fb9ef750b1: `test_whoin034_295`, `test_area_presence_line_2351`, `test_building_presence_2271`, `test_presence`, `test_person_projection_parity_2440`, `test_area_rule_doors_2830`, `test_place_deny_2830` | 9, 12, 27, 21, 179, 9 and 48 passed, whole files |
| Before: `unit-presence-count-2850.spec.ts` | 8 failed as expected, 3 passed (nothing is closed) |
| 6f20027374: the same spec with `unit-whoin034-295`, `unit-syn-columns-2321`, `unit-xs-floor-match`, `unit-synoptic-mobile-2342`, `unit-synoptic-phone-settings-2360`, `unit-xs-mini-widget-2351`, `unit-count-forms-2660`, `unit-textkey-2435`, `unit-cx-match-floors-2450` | 95 passed (11 + the nine whole files) |
| Types of the source and of the tests; eslint on the changed files | clean |

NOT_RUN: the evidence and pixel specs of these screens, the whole suites, the static check of the backend (ruff is not installed on the workstation) and the full gate.

## For the register
PRESENCE-COUNT-2850, release 2.85. To REVIEW once merged. Tests: `test_presence_count_2850.py`, `unit-presence-count-2850.spec.ts` (`npx playwright test -c playwright.unit.config.ts`).
