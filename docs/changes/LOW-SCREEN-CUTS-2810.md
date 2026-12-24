# LOW-SCREEN-CUTS-2810 - the resident's card fits a low window, and the figures stay in one row

Branch `pilot/LOW-SCREEN-CUTS-2810`, base `pilot/TRAIN-2800` (38fd56f7c1). Version 2.81. Interface only.

In the residents screen (`#/tenants/residents`) the card of a resident was cut at its end when the window is low, and the lines under the cut could not be
reached: a control screen does not scroll. The row of six figures above it lost words, or its sixth figure, in a narrow window.

## 1. What was cut

Measured at three sizes, with an ordinary card (two paired phones and a note) and with a card that has every line a card can have:

| Size | Before, ordinary card | Before, every line |
|---|---|---|
| 1280x720 | whole | 189 px over, 6 lines cut |
| 1024x700 | whole, the words of three figures cut | 201 px over, 7 lines cut |
| 390x700 | 92 px over, 3 lines cut | 320 px over, 9 lines cut |

## 2. The card

The card measures the height it is given and takes the first of these that fits:

1. as it is designed;
2. lower lines and less space around them;
3. still lower lines, a note of one line;
4. the lines in pages, with the pager every list of the system has. It replaces the pager of the phones, so a card never has two.

On a phone the keys keep their touch size, so there steps 2 and 3 take only the space between the lines. A new size of the window is fitted before it is
painted, so no cut card is seen in between. A card that has room again goes back to step 1.

With the setting "long lists scroll" the card scrolls inside itself in place of step 4, like the lists.

The strip of the unit's customer above the card takes one line while the card is short of room. Until now it compared its own height with the card's lines
only, and could open while the card was already tight.

The same card stands in the resident's file, and fits there the same way.

## 3. The row of figures

The figures stand in one row at every width, whatever their number. Under 1100 px each takes the width of its words, with less space around them. Before,
every figure had the same width of at least 140 px, and one that found no room went to a second row. The payments screen has the same row and the same fix.

## 4. Runs

On the PC, `evidence-tenants-residents-2690`, the tests "LOW-SCREEN-CUTS-2810", over the built app.

| What | Result |
|---|---|
| Base, Hebrew | red as expected: the table of section 1 |
| 12e9db6f07, the ordinary card in Hebrew at 1280x720 and 1024x700, "hides no line" in three sizes, the width sweep in Hebrew, Russian and Arabic | passed |
| be30f982fa, all of them, with the card of every line and English | NOT_RUN yet: in the queue of the PC |
| The neighbours in three sizes | NOT_RUN yet: in the queue of the server |
| `tsc -p tsconfig.tests.json`, `eslint` | passed on the state before the last change of the test; on be30f982fa NOT_RUN yet |
