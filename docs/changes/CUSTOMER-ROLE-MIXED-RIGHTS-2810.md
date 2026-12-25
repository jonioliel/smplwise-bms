# CUSTOMER-ROLE-MIXED-RIGHTS-2810 - the button of a turnover for whoever holds a mix of permissions

Until now three screens worked out by themselves whether to draw "customer turnover", each from the names of permissions held somewhere. For
somebody with a mix - residents of one building, bills of another, or the role beside older permissions - the button could be there and be
refused, or be missing for somebody the server would have let.

## The rule

`services/customer_turnover.turns(reach, customer, stays)` returns the stays this caller may turn over. It asks what the turnover itself asks:

1. the residents' side and the bills' side in the building of the stay (`_may`);
2. the permissions of each utility whose account would pass on (`_passes`, which the plan of the turnover asks too), also for a customer who already left;
3. that no account counts a meter of this place together with one of a building that is not the caller's (`_split`).

Whether somebody still holds a place is one question (`_stays_on`), with the hour in it: whoever left at an hour of today is gone, for the button, for the
plan and for his other places.

A day, a bill or a reading that stands in the way is not a permission: it is said in the dialog, as before.

## Where it is said

| Answer | Field | Used by |
|---|---|---|
| `GET /customers/{id}` (and every answer with the card) | `may.turns`: ids of stays | the card, the dialog, the row of a turnover that was made |
| `GET /customers/units/{unit_id}` | `turns`: ids of customers of the unit | the customer beside the unit in the residents' screen |
| `POST /customers/preview` | `customers[].turns`: the only stay in the chosen place, and it may be turned over | the two forms of a new customer |

The three rules in the screens (`mayTurnOver`, `canTurnover`, the attribute `manages` of the strip) are gone. The dialog opens for a stay in
`may.turns`, or for a turnover that was made and whose undo the server did not refuse for lack of a permission; otherwise it says that there is no permission.

The fields are new and required. The screens and the server are released together.

## Tests

`test_the_button_of_a_turnover_is_shown_to_whoever_the_server_lets_and_to_nobody_else`: for eight mixes, the administrator, the older permissions
together and apart, a viewer and the residents' manager, every stay they can read is asked for a turnover, with and without a next customer, and
the answer is compared with the three fields. `test_the_button_asks_of_every_utility_that_passes_on_also_after_the_customer_left` asks the same of a
customer who is still there, who left on a day, and who left at an hour of today. Results: `CUSTOMER-ROLE-BUILDING-2810.md`, section 6.
