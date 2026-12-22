# CUSTOMER-TWO-DOORS-2780 - one creation form, two doors

A customer who is created in the electricity or the water bills, or in the residents and businesses screen, is the same customer from the
moment he is created: the customer, his place, his billing number, his contact and his accounts are saved together or not at all.
Behind `customers.enabled` (off). Base: CUSTOMER-CARD-2780 (tables of migration 0261); no migration here.

## 1. The contract

Examples, picture by picture of the approved mockup (06 to 11): `contracts/examples/customer-two-doors.example.json`. Answer types:
`frontend/src/api/generated/wire-customers.ts` (`CustomerPreview`, `CustomerDone`, `CustomerSame`). Requests: `routers/customer_doors.py`.

### 1.1 Saving: the three routes of today, with one more key

| Door | Route | The key | The place |
|---|---|---|---|
| Electricity | `POST /energy/customers` | `customer` (`BillsSaid`) | `customer.place` |
| Water | `POST /infra/water/customers` | `customer` (`BillsSaid`) | `customer.place` |
| Residents and businesses | `POST /tenants/cards` | `customer` (`ResidentSaid`) | the card's `unit_id`, from its `lives_from` |

Every other field is as it is today, and so is the answer, with one more key `customer` (`CustomerDone`: the whole customer card, `did`,
`made`, `replaced`). While the switch is off the key is unknown (the 422 of any unknown key) and no answer carries it.

| In the form | In the request |
|---|---|
| Business / private person | `customer.kind`: `company` / `person` |
| Name, telephone, tax number, e-mail | the route's own `name`, `phone`, `tax_id`, `email` |
| A unit, several units | `customer.place.unit_ids` |
| A whole floor | `customer.place.floor_id` (one stay on the floor: a unit added later is his too) |
| No unit | no `customer.place` |
| From (day) | `customer.place.starts_on`; from the residents `lives_from`. Null: nobody knows |
| "This is the customer" on a registered resident | `customer.contacts: [card_id]` |
| A new contact (from the bills) | `customer.contact: {}` (his own name and number), or `{name, phone, role}` |
| Open an account | `customer.accounts: [{medium, meter_ids, tariff_id, name}]`; one item = one account that sums its meters |
| Joins the unit's customer | nothing (one customer in the unit), or `customer.join: id` when several share it |
| A new customer instead | `customer.replace: id`, with `lives_from` |
| "Yes, the same customer" | `customer.same_as: id` |
| "No, another customer" | `customer.not_same: [id, ...]` (everybody the question named) |
| Two customers share the place | `customer.place.together: true` |

An account starts on the first day (today when it is unknown), monthly, with automatic drafts, as the account wizard proposes. `name` is
the site's own words for the place; without it the customer's name.

### 1.2 Before saving: `POST /customers/preview`

The same choices (`door`, what was typed, `customer`), at any moment of filling in the form. It saves nothing and answers:

- `makes`: the list "will be created", in its order: `customer`, `place` (a known customer gets one more), `contact`, `resident` (a link to
  a registered resident), `electricity_account`, `water_account`. A choice this caller may not make is not in the list.
- `customers`: who holds the place from the first day on. `people`: who is registered there, and to which customers they belong.
  `more`: somebody is there whom this caller may not see. `can_contact`: a new contact may be registered there.
- `accounts`: one line for each medium - the meters one account would sum (with the last reading), the meters it leaves out and why, the
  tariffs and the proposed one. Empty for a caller who may not open accounts, and until the unit of a meter is known
  (METERS-EASY-CONNECT-2780).
- `same`: who may already be this customer.

### 1.3 Refusals

| Code | When |
|---|---|
| 409 `customer_same` | Somebody who may be this customer was not answered about (`details.same`). Nothing was saved |
| 409 `customer_unit_held` | The place belongs to another customer in the same period (`details.held_by`) |
| 409 `customer_choose` | Several customers share the unit: `join` or `replace` has to name one (`details.customers`) |
| 409 `customer_moved` | `join` or `replace` names somebody who does not hold the unit any more |
| 409 `customer_holds_floor` | `replace` names a customer who holds the whole floor: his stay is changed on his own card |
| 409 `customer_meter_taken` | A meter of `accounts` is not offered in this place any more (`details.meter_ids`) |
| 422 `customer_start_needed` | The first day is needed: another customer held the place before, or one is replaced |
| 422 `customer_tariff_needed` | There is no tariff, or more than one and none was chosen |

Every refusal of today's routes stays as it is (a used customer number, a telephone that is already in the unit and so on).
