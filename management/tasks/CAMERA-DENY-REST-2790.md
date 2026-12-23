# CAMERA-DENY-REST-2790 — A deny that takes a camera out of the camera list takes the camera

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CAMERA-DENY-REPORTS-2780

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
- **R-CAMERA-DENY-REST-2790-1 / AT-CAMERA-DENY-REST-2790-1:** A deny whose role carries the camera list closes the camera for every permission; a deny of another permission alone takes that one; One camera, all the cameras and the preview of permissions give the same answer; A person's own entry says that a camera is closed to him and not which; whoever gives permissions reads every entry whole; A message about several cameras shows a person the open ones and says how many more there are; Whoever has no deny, and a system administrator, reads exactly what he had

## Deliverables
- smplwise_vms/backend/smplwise/rbac.py
- smplwise_vms/backend/smplwise/services/notify_shared.py
- smplwise_vms/backend/smplwise/services/closed_names.py
- docs/changes/CAMERA-DENY-REST-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
