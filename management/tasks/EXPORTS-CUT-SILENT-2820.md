# EXPORTS-CUT-SILENT-2820 — A file has everything that its filter shows

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-EXPORTS-CUT-SILENT-2820-1 / AT-EXPORTS-CUT-SILENT-2820-1:** The export file of a resident or of an apartment has all the rows; until now it stopped after 2,000 rows of each part, or 1,000 of one resident, and did not say so.; The export files of the audit log and of the water alerts have everything that fits the filter, and not only the rows that the screen had loaded.; The export file of the temperature log has the whole chosen period, without the limit of 100,000 rows.; In the file of the water alerts each time now has the year too, by the clock of the site.; Every download of the file of the audit log, of the water alerts or of the temperature log is written in the log, with the number of rows.; The files of the audit log, of the water alerts and of the temperature log: each person downloads one at a time, and up to ten a minute.

## Deliverables
- docs/changes/EXPORTS-CUT-SILENT-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
