# SHIFT-FOLLOWUPS-2850 - the screens of what the shift area left

Version: the one that carries its server (`SHIFT-FOLLOWUPS-2830`), always together: 2.83 when both are green before its cut, else 2.85. Branch `pilot/SHIFT-REMIND-SCREENS-2850`: the tree of 2.82 (`7689dbf6c6`) with `pilot/SHIFT-FOLLOWUPS-2830` (`41d2e0db76`), whose server rules are in
`SHIFT-FOLLOWUPS-2830.md`. No migration and no new permission.

| Where | What |
| --- | --- |
| Settings of the shift, teams | A switch: a worker without a right to the maintenance hears the reminders of the own team (`tasks.remind_workers`, on) |
| The same | A number: open requests to swap for a worker (`swaps.max_open`, 10, 1 to 100) |
| One slot, for who can change it | "The date is more than a year from today" before the save and after it. Before, it stands in place of the line about the history, so the dialog of a phone is not higher. Never a refusal |
| A new swap | 409 `shift_swap_limit` is said in the dialog, which stays open with what was chosen and written |

- Each setting is saved alone: only what was changed on the page is sent (LOST-EDITS-2820). A server without the two fields shows no row for them.
- The line "somebody without permission for the maintenance sees the task and gets no reminder" stays as it is. It is now shown only when that is so: the setting is off, or the person was
  denied the maintenance on purpose.
- The three texts of the warning, the limit and its refusal were approved by the owner word by word on 2026-12-26. The words of the switch were approved by the coordinator.

## Checks

| Check | Result |
| --- | --- |
| Server tests on the joined tree | NOT_RUN |
| Types, eslint | NOT_RUN |
| `shift-followups-2850.spec.ts`, `evidence-shift-screens-2820.spec.ts`, three sizes | NOT_RUN |
