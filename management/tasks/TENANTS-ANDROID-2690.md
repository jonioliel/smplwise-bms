# TENANTS-ANDROID-2690 — Tenant Relations: the residents' Android app - flavor, credential storage, single origin, self-update checks, signing configuration

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** TENANTS-GATE-2690, TENANTS-PAGE-2690, TENANTS-LINK-2690

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "deep",
  "review": "deep",
  "effort": "high",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-ANDROID-2690-1 / AT-TENANTS-ANDROID-2690-1:** A second flavor of the existing shell with its own application id, name, icon and signing configuration, installed beside the operator app; no server list and no operator source set; opens one origin and path only; holds the device credential in hardware-backed storage and gives the page only a short session through one frozen object; self-update refuses a package whose size, SHA-256, application id, version code (must be higher) or signing certificate does not match; a release build is impossible without the owner's key, which is never in the repository. The building hand-off experiment (address inside the package without breaking the signature) is recorded with its result; the app works without it. The three-phone install check is a recorded manual check. No migration. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-ANDROID-2690.md.

## Deliverables
- Branch pilot/TENANTS-ANDROID-2690, change note docs/changes/TENANTS-ANDROID-2690.md, JVM unit tests under mobile/android-shell (origin rule, update checks, credential store); build of both flavors on the test server; phone matrix NOT_RUN until phones are provided; areas: mobile/android-shell/ (flavors, resident source set, signing configuration from the environment), docs/operations guide; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
