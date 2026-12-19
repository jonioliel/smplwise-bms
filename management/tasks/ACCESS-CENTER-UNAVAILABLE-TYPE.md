# ACCESS-CENTER-UNAVAILABLE-TYPE — The entry center's frontend type IntercomCameraAccess lists 'unavailable', which the backend answers since AKUVOX-MEDIA-NOMEDIA-2700

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** AKUVOX-MEDIA-NOMEDIA-2700

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "balanced",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-ACCESS-CENTER-UNAVAILABLE-TYPE-1 / AT-ACCESS-CENTER-UNAVAILABLE-TYPE-1:** frontend/src/api/intercom.ts IntercomCameraAccess gains 'unavailable' (the backend's camera_access for a WisKey contract row without a published route); the entry center's text for it stays 'no picture from the camera right now' (wiskey-overview.ts STILL_TEXT, which already handles it); tsc app and tests clean; a unit spec pins the type's members against the backend's values. Done with the next frontend change of the entry center (AKUVOX-MEDIA-NOMEDIA-2700 open question 2, recommendation a).

## Deliverables
- Branch pilot/ACCESS-CENTER-UNAVAILABLE-2710 (cut from release/2700-all at 27002cb01; head 67002287a): frontend/src/api/intercom.ts (IntercomCameraAccess gains 'unavailable'), frontend/src/screens/wiskey-overview.ts (STILL_TEXT keyed by the type, so the compiler asks a text for every value; texts unchanged), frontend/tests/unit-access-center-unavailable-2710.spec.ts, change note docs/changes/ACCESS-CENTER-UNAVAILABLE-TYPE.md; no backend change

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
