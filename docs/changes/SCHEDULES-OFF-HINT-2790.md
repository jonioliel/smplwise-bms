# SCHEDULES-OFF-HINT-2790 - the schedules settings say that the schedules are off (release 2.79)

Branch `pilot/SCHEDULES-OFF-HINT-2790`, on top of the 2.79 train at `a5cd8a401`. The screen only: no server change, no migration, no setting.

## The fault

`schedules.enabled` is off on every new installation. While it is off the server does not ask the scheduler component, so Settings, Schedules
showed "לא נבדק" for a component that was installed and loaded. "בדיקה מחדש" beside it read the same stored answer again, and the
installation steps ended by sending the administrator to that button. The switch was not mentioned.

## What changed (`frontend/src/screens/system-schedules.ts`)

- While the switch is off the component line reads: התזמונים כבויים. מדליקים בכרטיס "הפעלה" ושומרים.
  This also holds for a component that was found before the switch was turned off.
- "בדיקה מחדש" is not shown while the switch is off. After saving with the switch on, the component is found and the button is back.
- The installation steps have a step for the switch, before the last one.
- "בדיקה מחדש" asks the server for a new check (`GET /schedules/status?recheck=true`). It reads the status only: it used to load the whole page
  again and drop changes that were not saved yet.
- Both new texts go through the translation, with English.

Left for 2.80 (server): `status_payload` in `services/schedule_view.py` could tell an administrator that the component is loaded while the
switch is off.

## Tests

`frontend/tests/unit-schedules-off-hint-2790.spec.ts`, 13 cases: per size (390, 1024, 1440) switched off in Hebrew and in English, switched on and
saved, "בדיקה מחדש"; and one for a component that was found before the switch was turned off. Run on the workstation on 2026-12-23, project
`desktop` of `playwright.unit.config.ts` with `SW_UNIT_PAGES=1`, one worker, on a quick bundle of the application's own modules (not a Vite build)
with a mocked server:

| Code | Result |
| --- | --- |
| before the fix (`a5cd8a401`, tests of `288eb1525`) | 6 failed, 7 did not run (cut by the time limit): all four cases at 390 and both languages at 1024 |
| after the fix | 13 passed |

The six failures are the fault itself: "לא נבדק" / "Not tested" instead of the new text, and "לא נמצא" after "בדיקה מחדש".

Pictures: `docs/design/evidence/SCHEDULES-OFF-HINT-2790/off-390.png`, `off-1024.png`, `off-1440.png`. The English picture is not included: the quick
bundle does not wait for the language pack, so the menus around the card stay in Hebrew there. The spec writes it on a real build.

NOT_RUN:

- Types and lint: cut by a limit of seven minutes each on the loaded workstation, with no result. From `frontend/`: `npx tsc --noEmit` and
  `npx eslint src/screens/system-schedules.ts src/i18n/lang/en/i18n/msg/system-b.ts tests/unit-schedules-off-hint-2790.spec.ts`.
- The spec on a real build in the gate's configuration.
- A real installation.

## Rollback

Revert the commits. Nothing is stored.

## Registry lines for the lead (management/*.json not edited)

- task `SCHEDULES-OFF-HINT-2790`: REVIEW, release 2.79, module schedules.
- test catalogue `AT-SCHEDULES-OFF-HINT-2790`: `frontend/tests/unit-schedules-off-hint-2790.spec.ts` (13 cases, three sizes, Hebrew and English).
- release notes 2.79: Settings, Schedules says when the schedules are switched off and how to turn them on; "check again" really checks again.
