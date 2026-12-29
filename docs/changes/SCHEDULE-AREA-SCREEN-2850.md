# SCHEDULE-AREA-SCREEN-2850: a schedule on a whole floor, sub-area or room (the screens)

Base: `local/TRAIN-2850-DRAFT` at 7b25b63a63. The server side is `local/SCHEDULE-AREA-TARGET-2850`. The owner approved the mockup on 29.12.

## What changes for the person

- The device picker of the schedule editor has a switch: "התקנים" (as before) or "אזור שלם". With a whole area the person chooses kinds of devices and places. A device of
  these kinds that is added there later joins the schedule by itself; one that moves to another room leaves it.
- "מי נכלל" lists who is in now by room, who joined since the save, and who is not in and why. A device can be left out and put back.
- Televisions, amplifiers, speakers and players of the place turn off with a slot that turns off. They are named beside the count before the save, have a group of their own in the
  list of who is in, and each can be left out. A slot that turns on does not take them.
- Each slot turns on or off. A kind that the server marks as turned off only (air conditioners, heating, televisions and players) is not turned on by a slot; when only such kinds
  are chosen, a slot that turns on is an error.
- The editor says before the save how many devices the schedule applies to and what it would do now. A place that was deleted is shown with a button that removes it.
- The details say of each run what was sent and, when it was not done, why (deleted place, no permission, too late, another action, no connection). The numbers are only of devices that
  the viewer may see.
- The list, the week, the table and the details show the name of the place. A schedule on a floor is found also when the list is filtered by a room of that floor.
- When the connection component cannot do it yet (`capabilities.area_target` is not true), the switch stays on devices and the reason is written beside it.

## How it is built

- `api/schedule-targets.ts`: the types of the contract and three calls (`targets/places`, `targets/preview`, `{id}/target`). The kinds, their labels and `off_only` come from the server.
- `screens/schedule-target-logic.ts`: the rules without a DOM. `screens/schedule-target-panel.ts`: the choice and the list of who is in. `screens/schedule-target-section.ts`: the
  summary, shared by the editor and the details.
- The draft carries `target: { places, kinds, excluded, slots }`, its slots have no actions, and a schedule on devices is sent without the field. An unchanged target is sent back as
  it was received, so the server does not count it as a new save of the target.
- A slot of the editor has `turn` ("on" / "off"). Moving from devices to a place and back keeps it.
- Sub-areas: the tree, the texts and the types have the level. It appears when the server lists sub-areas among the places.
- The home screen's schedules run scenes only and are not touched. The quick create is not changed in this version.

## Checks

See the end of the file.
