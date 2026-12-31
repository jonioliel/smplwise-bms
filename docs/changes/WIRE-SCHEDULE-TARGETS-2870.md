# WIRE-SCHEDULE-TARGETS-2870 - the schedule on a place is compared with the server at compile time

`api/generated/wire-schedule-targets.ts` came with the air conditioners of a schedule on a place and no screen imported it, so `unit-fix-fe2-2570` (FE2-14) failed: nothing compared what the
server sends with what the screens read. `api/schedule-targets.ts` now declares its `WireContract` for the three routes: the places, the preview and the target of a saved schedule. Types only, no change of
behavior. Nothing was added to the list of families that nobody imports.

## Release notes
None.
