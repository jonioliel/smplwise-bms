# HA-TOKEN-ROTATION-2631 — Store the refresh token HA returns on a refresh (HA 2027.1, core#195110) - 2.63.x row

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

**Dependencies:** None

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
- **R-HA-TOKEN-ROTATION-2631-1 / AT-HA-TOKEN-ROTATION-2631-1:** When the sign-in service answers a refresh with refresh_token, the remote channel stores it in place of the old one in the same write as the access token (same storage, same protections), keeps working when no refresh_token comes back (HA up to 2026.12), never logs it, loses no newer token to concurrent refreshes (one page, several tabs, the WisKey frame) and never drops the session silently when the write fails - as scoped in docs/changes/HA-TOKEN-ROTATION-2631.md.

## Deliverables
- Branch pilot/HA-TOKEN-ROTATION-2631 (from origin/release/2630-all 0c348b87f), change note docs/changes/HA-TOKEN-ROTATION-2631.md, frontend/tests/unit-ha-token-rotation-2631.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
