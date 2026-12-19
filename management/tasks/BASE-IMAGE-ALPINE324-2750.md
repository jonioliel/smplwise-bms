# BASE-IMAGE-ALPINE324-2750 — A supported base image for the add-on (Alpine 3.24) with updated ffmpeg, poppler and openssl

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** devops | **Hardware:** False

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
- **R-BASE-IMAGE-ALPINE324-2750-1 / AT-BASE-IMAGE-ALPINE324-2750-1:** The add-on moves to a base image that is still supported, and ffmpeg, poppler and openssl come from the updated packages; the add-on builds, starts and passes its smoke checks and the media tests; the version differences of the three packages are listed in the change note; a real install is NOT_RUN until the owner approves.

## Deliverables
- A branch of its own, the image change, smoke results, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
