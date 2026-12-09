# AREA-CAMS-LIMITS-2590 - the save limits an area of 128 camera cards needs (2.59)

Branch `pilot/AREA-CAMS-LIMITS-2590` from `origin/release/2590-all` (9ebf90742). release/2590-all already allows 128 camera cards an
area (`MAX_CAMERA_CARDS = 128`, owner 09.12), but two other limits of the area layout route still refused such a layout on save. This
is the minimal backport of those two fixes from AREA-CAMS-PAGING-2600; the picker (add many cameras), the paging of the area view and
the one-page mounting stay on that branch, for 2.60.

## What was broken

| Limit | Before | Effect at 128 camera cards |
| --- | --- | --- |
| `MAX_BODY` (layout PUT body) | 64 KiB | 128 camera items with long titles and long Home Assistant camera ids are ~60 KiB alone; with the domain cards and their tiles the PUT got **413 too_large**. |
| `MAX_ROW` (lowest row an item may start on) | 4000 | The phone layout stacks every card in one column: 128 cards of the default height (34 + 2 rows) reach row 4608 - the phone layout got **422**. The editor also clamped `y` at 4000. |

## What changed

- `smplwise_vms/backend/smplwise/routers/device_layouts.py`: `MAX_BODY` 64 KiB -> 256 KiB (still far below the app-wide 1 MiB JSON
  limit), `MAX_ROW` 4000 -> 9000 (8 px rows; `MAX_ROW + MAX_SPAN_ROWS` stays under the 10 000 CSS grid lines a browser allows). The
  validation is unchanged: a body over the cap is 413, a row over it 422.
- `frontend/src/screens/devices-layout.ts`: the editor's row clamp is a `MAX_ROW` constant equal to the server's (was a literal 4000).
- `smplwise_vms/backend/tests/test_area_cams_limits_2590.py` (new): a worst-case 128-camera desktop layout (60-character titles, 195-
  character camera ids, every built-in card with 60 tiles; > 64 KiB) saves, and so does its one-column phone layout; 128 default-size
  cameras stacked on the phone (rows past 4000) save; MAX_ITEMS holds 128 cameras + every built-in card + the most custom cards; the
  validation stays (cap + 1 cameras 422, a row past MAX_ROW 422, a body past MAX_BODY 413); the frontend clamp equals the server's
  MAX_ROW.

## Tests (PC only, one group at a time)

| Check | Result |
| --- | --- |
| pytest `test_area_cams_limits_2590.py`, `test_device_layouts.py`, `test_device_layout_cards.py`, `test_camera_card.py`, `test_area_redesign.py` | **78 passed** |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| eslint `src/screens/devices-layout.ts` | exit 0, no findings |
| Unit spec for the editor clamp | none exists; the pytest `test_the_limits_the_editor_relies_on` reads the frontend constant instead |

NOT_RUN: the runner gate, the full suites, a browser run of the editor (no frontend behaviour changes beyond the clamp value).

## Rollback

Revert the commit. A layout saved above 64 KiB or with rows past 4000 would then be refused on its next save (it still loads: the GET
does not validate).
