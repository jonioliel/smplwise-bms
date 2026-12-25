# RESULTS-FIT-2830 - a page of a list is what its panel holds

Found beside SEARCH-FILTER-COUNT-2810, for 2.83. Frontend only: no route, no setting, no new text.

## The fault

The residents screen and the payments screen give their columns the height that is left, and a column never scrolls. Three lists in them had a fixed number of rows. Where the column was lower than the rows, the last rows lay under the pager or
were cut. Measured on the residents' results at 1024 x 768: 541 px of content in a panel of 487. The pager itself (`sw-pager`) is not at fault.

## The change

`tenants/fit-rows.ts` already shortens a list that makes its page too tall. It now also takes a list inside a panel of its own (`rowsIn`): the most rows are drawn, measured before they are painted, and shortened by those that do not fit. A
taller window brings them back. In a list that the server pages, the first row that was seen stays in sight. The installation's "long lists scroll" is unchanged.

| List | At most | Needed by calculation, with the heading and the pager | Too low when the window is lower than about |
|---|---|---|---|
| Residents, results of a search or a filter | 7 rows of 55 px | 160 + 381 = 541 px | 820 px |
| Payments, demands (from 1100 px wide) | 6 rows of 63 px | 128 + 372 = 500 px | 780 px |
| Payments, what waits | 5 rows of 55 px | 160 + 269 = 429 px | 710 px |

The last column takes 281 px for what is above and around the columns, as measured at 1024 x 768. The rows of the payments screen are computed from its styles, not measured.

## The other screens with a pager

58 files draw the pager. 26 of them name neither a measuring helper nor an observer, and were read one by one; the payments screen is the only one of them where the rows can run under the pager.

- They measure by themselves: `meter-control/overview`, `diagram` and `alerts`, `virtual-meters/page`, `screens/devices-automations`, `screens/tickets-board`, `screens/tickets-list`.
- Their list has no fixed height, so the pager stands after the last row: `tenants-inbox`, `tenants-committee`, `committee-items-panel`, `tenants-privacy`, `tenants-invite`, `system-live-logs`, `system-unmapped`, `system-viewing-report`,
  `system-building-presence`, `electricity/settings-tree`, `module-health-panel`, `camera-discovery-dialog`, `recording-certificates-card`, `sw-legacy-import`, `shift/history-sheet`, `end-shift-sheet`, `delivery-sheets`, `turnover-dialog`.

This was read in the code, not seen on a screen. Whether such a page or dialog then needs a scroll of its own was not checked.

## Not a fault that was shown

The document of SEARCH-FILTER-COUNT-2810 said that a search text typed before the building was chosen is cleared by that choice. The code does not do that: the search field is drawn only after the building was chosen. One test had failed in a
busy run and the cause was guessed. A test now types while the building is still loading; nothing was changed for it.

## Verification

NOT_RUN: everything. The tests were written and wait for a free computer.
