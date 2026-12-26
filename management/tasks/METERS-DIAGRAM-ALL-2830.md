# METERS-DIAGRAM-ALL-2830 — The electrical diagram with every meter at once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-METERS-DIAGRAM-ALL-2830-1 / AT-METERS-DIAGRAM-ALL-2830-1:** Line diagram, in meter control: a new view, "Whole tree". Every meter on one screen, without scrolling, and what feeds it. Each board says its load, its percent of the board above it, how many meters are under it and how many of them to check.; Meters for which it is not known what feeds them stand outside the tree, under "Not placed yet". Whoever may manage the electricity has the button "Place them" beside them.; When there are too many meters for one screen, the tree is divided into pages by floors. On a phone the boards stand one under the other, and a press on a board opens its meters.; The previous view stays, as "One board". The diagram now opens on "Whole tree" until something else is chosen, and the device remembers the choice. An old link to a certain board still opens that board.; A board that does not report is marked in the diagram, and the sum of the meters under it is shown in place of its load, with the word "computed", or a warning sign when there is no room for it. When only a part of the meters under it is measured, it says how many of how many. The board no longer makes a false difference in the board above it, nor an alert about one, as long as the meters under it report.; "To check" now counts every meter under the board, on all levels. Until now only those right under it were counted, so the number may grow after the update.; Who sees it: an operator of the whole installation and the administrators, and also a role you made with a view of the electricity of the whole installation. An operator of one building, residents, committee members and customers do not see it. To limit an operator, close the page "Meter control" to that person or role in the page permissions.; Closing the page "Meter control" closes all of its views, not the diagram alone.; In a very low window or on a phone on its side, the page of meter control itself scrolls, as before.; A virtual meter is a sum and feeds nothing, so it is not in the tree.; The diagram was tested on invented buildings and meters, and not yet at a real site.; Open the line diagram. It opens on "Whole tree". See that every meter stands in its right place or under "Not placed yet".

## Deliverables
- docs/changes/METERS-DIAGRAM-ALL-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
