# ACCESS-CENTER-UNAVAILABLE-TYPE - `unavailable` in the entry center's camera access type

## State and next step

- Branch `pilot/ACCESS-CENTER-UNAVAILABLE-2710`, cut from `origin/release/2700-all`. Not merged into a train.
- Done: the type and its label map. Next: the lead boards the branch on the next train.

## Problem

Since 2.70 the backend answers `camera_access: "unavailable"` for a station whose WisKey contract row publishes no media route
(`services/station_camera_source.py`, AKUVOX-MEDIA-NOMEDIA-2700). The entry center already rendered it correctly (the `STILL_TEXT` map had
the key, with Hebrew and English texts), but the hand-written type `IntercomCameraAccess` (`frontend/src/api/intercom.ts`) did not list it,
so the compiler could not see the value the server sends.

## Change

- `IntercomCameraAccess` now includes `'unavailable'`. The type is hand-written (not produced by `scripts/gen_wire_types.py`), so it is
  fixed at its source.
- `STILL_TEXT` in `screens/wiskey-overview.ts` is keyed by `Exclude<IntercomCameraAccess, 'ready'> | 'offline'`; the extra `| 'unavailable'`
  is gone, and the compiler now requires a text for every access value. The only other consumer of the values is `renderStill`, which
  indexes that map. The existing texts are unchanged: Hebrew `אין תמונה מהמצלמה כרגע`, English `No picture from the camera right now`.
- New spec `tests/unit-access-center-unavailable-2710.spec.ts` (mocked backend): `unavailable` shows its label, no image, no page error.

## Tests

Run on the PC through run_heavy.sh, no runner, no device.

| Check | Result |
| --- | --- |
| eslint src | PASS (exit 0) |
| tsc (app, tests) | PASS (both exit 0) |
| unused-exports --enforce | PASS (46 unreferenced / 51 file-local, equal to baseline) |
| npm run build | PASS (tsc + vite build) |
| new spec + existing entry center specs | PASS: 7 passed, 31 skipped (desktop + mobile projects: new spec, wiskey-camera, akuvox-media-2700, wiskey-credentials, wiskey-actions); tablet NOT_RUN |
| gen_wire_types --check | PASS (exit 0; the type is hand-written, so nothing to regenerate) |

## Rollback

Revert the commit; the type returns to six values and the screen behaves as before.
