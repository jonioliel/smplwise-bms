# LINK-OPENS-ITS-UNIT-2820 - a link to a unit opens that unit, and reads nobody else

Row `LINK-OPENS-ITS-UNIT-2820`, version 2.82. Branch `pilot/LINK-OPENS-ITS-UNIT-2820`, on `a6c5aca472` (2.81.0). Interface only: `frontend/src/tenants/tenants-residents.ts`. No migration, no new text.

## 1. What was wrong

The residents screen can be opened with a unit in its address (`#/tenants/residents?building=...&unit=...&card=...`, the links of the customer's card, since 2.78). `pickBuilding` always opened the first unit of
the building that has a resident, waited for its list and for the card of its first resident, and only then did `openAsked` go on to the unit of the address. So

- on a slow line the card of another resident stood on the screen until the right one came;
- every such opening read the card, the phones and the state of the bills of a resident nobody asked for.

Seen in the recordings of `bills-new-number-2800.spec.ts` line 125 in the phone size: `units/u501/cards`, `cards/u501-0`, `cards/u501-0/devices` and `new-number/u501-0` before anything of `u412`.

## 2. The change

`pickBuilding(id, true)` opens the unit of the address as soon as the building is there. The first unit opens only when the address names none, or one that is not in the building. The address is read when the
building has arrived, so an address that changed in the meantime is followed. "Try again" after a building that was not read follows the address too. A building picked by hand opens its first unit, as before.

A link that names a resident who is no longer in the unit opens the first resident of that unit, as before: that is the unit that was asked for.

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
| `link-opens-its-unit-2820.spec.ts` on the old code (the commit before the change): the tests of a link must fail | NOT_RUN |
| The same with the change, three sizes | NOT_RUN |
| `bills-new-number-2800.spec.ts` line 125, phone, repeated | NOT_RUN |
| The other tests that open a unit by its address (`customer-amounts-2790`, `customer-card-on-2780`, `customer-card-off-2780`, `customer-figures-2800`, `customer-role-2800`, `customers-2790`, `unit-strip-restless-2810`, `evidence-tenants-residents-2690`) | NOT_RUN |
| Types, ESLint | NOT_RUN |

## 6. Release notes

- HE: קישור מכרטיס לקוח אל יחידה פותח אותה ישר. קודם נפתחה לרגע היחידה הראשונה בבניין, עם כרטיס של דייר אחר.
- EN: A link from a customer's card to a unit opens that unit at once. Before, the first unit of the building opened for a moment, with the card of another resident.
