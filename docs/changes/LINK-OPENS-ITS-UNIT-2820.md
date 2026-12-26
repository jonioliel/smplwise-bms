# LINK-OPENS-ITS-UNIT-2820 - a link to a unit opens that unit, and reads nobody else

Row `LINK-OPENS-ITS-UNIT-2820`, version 2.82. Branch `pilot/LINK-OPENS-ITS-UNIT-2820`, on `a6c5aca472` (2.81.0). Interface only: `frontend/src/tenants/tenants-residents.ts` and two new texts. No migration.

## 1. What was wrong

The residents screen can be opened with a unit in its address (`#/tenants/residents?building=...&unit=...&card=...`, the links of the customer's card, since 2.78). `pickBuilding` always opened the first unit of
the building that has a resident, waited for its list and for the card of its first resident, and only then did `openAsked` go on to the unit of the address. So

- on a slow line the card of another resident stood on the screen until the right one came;
- every such opening read the card, the phones and the state of the bills of a resident nobody asked for.

Seen in the recordings of `bills-new-number-2800.spec.ts` line 125 in the phone size: `units/u501/cards`, `cards/u501-0`, `cards/u501-0/devices` and `new-number/u501-0` before anything of `u412`.

## 2. The change

`pickBuilding(id, true)` opens the unit of the address as soon as the building is there. The first unit opens only when the address names none. The address is read when the
building has arrived, so an address that changed in the meantime is followed. "Try again" after a building that was not read follows the address too. A building picked by hand opens its first unit, as before.

What the link names and is not here is said, and nobody opens in its place (review of aa2d, decided by the lead on 26.12): whoever follows a link takes the card that opens for the one he asked for.

- The unit or the building is not there: no unit opens and no resident is read. "היחידה שבקישור לא נמצאה" / "The unit in the link was not found". The same when another unit was already open: it is closed.
- The resident is no longer in the unit: the list of the unit without a choice, and no card is read. "הדייר שבקישור כבר לא רשום ביחידה הזאת" / "The resident in the link is no longer registered in this unit".
- A card, or a list, of the unit or the building that was open before and is still on its way is not drawn under the new one.
- "Try again" after a unit that did not load asks for the resident of the link again, not for the first one.

The owner approved the two texts as they are (26.12, morning).

## 3. Other screens that are opened from a link (read in the code, not run)

The customer's card, the meters of electricity and water, the meter's page, the inquiries, the tickets, the generator, the temperature units, the alarm panel, the building diagram and the door stations take the
item from the address before they read one. None of them opens another item on its way.

## 4. The test that was not stable

`bills-new-number-2800.spec.ts`, "no number was replaced...": it fell 2 times of 6 on the released 2.81.0 and 2 of 6 with RETRY-KEEPS-FOCUS-2820, in turns, phone size, on a busy PC. After `page.reload()` it did not
wait for the application, so the start of the whole application was counted in the 5 seconds of the screen (3 of the 4). It waits for `appReady` now, as `gotoApp` does, and it counts only the reads of its own
resident: before, a read of the first unit of the building was enough for it.

## 5. Checks

| Check | Result |
| --- | --- |
| `link-opens-its-unit-2820.spec.ts` on the old code (the released 2.81.0 build), desktop, with the longer wait for the first card | 26.12, `eddce387bb`: 14 failed as they must, 2 passed (the data, and an address without a unit). 11 fail on their own question (what was read, what is said, whose card stands there); 3 stop while waiting for the card itself (lines 44, 127, 144), so for them the proof is partial |
| The same with the change, three sizes | 26.12, on the shared tree of 2.82 (`7689dbf6c6`, the runner): 48 passed. On the PC under load, `eddce387bb`: 47 passed, 1 failed ("try again" after the list of the unit failed, desktop: the card did not come in the usual five seconds; the whole test took 38 seconds there) |
| `bills-new-number-2800.spec.ts` line 125, phone, six times | 26.12, `77adf3740a`: 6 passed |
| The test of a card that is still on its way, on `d450e40642`: must fail | 26.12: 4 failed of 4, on the count of the cards itself |
| The other tests that open a unit by its address (`customer-amounts-2790`, `customer-card-on-2780`, `customer-card-off-2780`, `customer-figures-2800`, `customer-role-2800`, `customers-2790`, `evidence-tenants-residents-2690`), three sizes | On the PC under load, `eddce387bb`: 245 passed, 10 failed, all while waiting the usual five seconds for something to be drawn. 26.12, on the shared tree of 2.82 (`7689dbf6c6`, the runner): the four files with those failures (`customer-amounts`, `customer-card-on`, `customer-figures`, `evidence-tenants-residents`) and `customers-2790` have no failure |
| Types of the app and of the tests, ESLint of the four changed files | 26.12, `77adf3740a`: clean; the types of the tests and ESLint again on `eddce387bb`: clean |
| Units: `unit-tenants-residents-2690`, `unit-unit-types-2780`, `unit-gate-join-code-edges`, `unit-gate-join-code-exhausted-hint-2750` | 26.12, `77adf3740a`: 35 passed. `unit-strip-restless-2810` is a screen test: 12 passed on the shared tree of 2.82 (`7689dbf6c6`, the runner) |

Reviewed by reading (aa2d, 26.12, `f56e6dd02c`): yes, once the checks are green. Two rare cases have no test: a link that arrives while a building picked by hand is still read, and the open floor when another
building was picked in the meantime (the invented data has one building). The test of a card that is still on its way must also be seen to fail on `d450e40642`.

## 6. Release notes

- HE: קישור מכרטיס לקוח אל יחידה פותח אותה ישר. קודם נפתחה לרגע היחידה הראשונה בבניין, עם כרטיס של דייר אחר. אם היחידה או הדייר שבקישור כבר לא שם, המסך אומר זאת ולא פותח דייר אחר במקומם.
- EN: A link from a customer's card to a unit opens that unit at once. Before, the first unit of the building opened for a moment, with the card of another resident. When the unit or the resident of the link is no longer there, the screen says so and opens nobody else instead.
