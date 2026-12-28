# LOAD-FAILED-REST-A-2830 - four more places that turned a failed read into something else

Base: the first commit of `pilot/LOAD-FAILED-2820` (`478c499930`, the shared `components/load-state.ts`). Target version 2.83. Frontend only: no
migration, no permission, no setting.

| Place | What a failed read looked like | Now |
|---|---|---|
| Users and permissions › permission log | an empty log ("no records") | "not loaded" with a key to try again; what was read before stays |
| the same log, two reads cut at 100 and 50 rows | a whole log; from the end of the one read on, only the rows of the other were there | the log ends where the first read is cut, and says how many actions it shows and from when |
| the form that asks for an entry: the approvers, and the privacy notice | "loading" for as long as the form was open | "not loaded" with a key; a notice that did not come cannot be confirmed as read |
| My account › security, the overview | the line was left out; for the recovery codes: "none", in the warning colour | the missing lines are named, with a key |
| the caller's own confirmation (the policy tab of the second factor) | an empty line | "not loaded" with a key |
| my own WhatsApp row (settings › notifications) | the row was gone | the title with "not loaded" and a key |

A server that does not know the address (404) or a person it is closed to (403) still gets no line: that is not a failure.

## What ran

On the workstation, 2026-12-27, at `850fc2f972`: the unit spec 3 passed; the page spec 26 passed, 2 skipped, 2 failed. The two waited for an answer that had already come; since `dcc204c066` the wait starts
before the reload, and what is expected did not change. After that, and merged onto 2.82 (`local/LOAD-FAILED-REST-A-2830`): NOT_RUN.

Before that: NOT_RUN yet: `unit-load-failed-rest-a-2830.spec.ts`, `load-failed-rest-a-2830.spec.ts` (red run on the first commit of the branch, then green),
the types and the lint, and the existing specs of the four places.
