# ANNOUNCE-CARD-SAVE-2800 — Two choices one after the other on the announcements page are both kept; a build never replaces the source maps of a published version

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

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
- **R-ANNOUNCE-CARD-SAVE-2800-1 / AT-ANNOUNCE-CARD-SAVE-2800-1:** Two choices one after the other are both stored and shown, in whatever order the answers come; A save that failed, or got no answer in its time, does not hold or undo the others, and the screen says so; A build of a commit that is not the release never writes in the maps folder of a published version

## Deliverables
- frontend/src/screens/system-announcements.ts
- frontend/src/api/announcements.ts
- frontend/src/api/client.ts
- frontend/scripts/sourcemaps-archive.mjs
- docs/changes/ANNOUNCE-CARD-SAVE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
