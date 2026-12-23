# METER-NAME-ORDER-2800 - meters in the order a person counts

Status: built, waiting for the 2.80 train.

## What was wrong

The lists of electricity and water meters were ordered by the text of the name, letter by letter: "Office 1, Office 10, Office 11, ... Office 2". In a building
with twenty offices on a floor nobody finds office 2.

## What changed

Meters are listed in counting order: 1, 2, 3 ... 9, 10, 11. A number inside a name is compared as a number, wherever it stands in the name, and the words
around it as words. Underground floors come in their order (-2, -1, 0, 1). Two meters with the same name keep a fixed order between them.

One helper decides it, `services/natural_name.py`, and the server uses it when it reads the list, so the screens did not need a sort of their own:

| Where | How it gets the order |
|---|---|
| Electricity and water meters, the control screens, the diagram, "which meter feeds which", the picker of a registered meter | `energy_meters.list_rows`, `water_meters.list_rows` |
| The picker of a sensor that is not registered yet | `candidates` of both; the likeliest sensors still come first, and inside each group by name |
| The meters found on a device | `meter_discovery.find`, which had an order like this of its own and now shares this one |
| The meters of a floor, of a unit, of a resident | `meter_places.placed_meters` |
| The meters of a customer, and the meters in the form of a new account | `customer_parts` |
| The monthly report of the building, electricity and water; night consumption | `building_report`, `building_report_extra`, `insights_waste` |

| The meters of a new bill, of "so far this month" and of the trial of a calculation, electricity and water | `energy_formula.listed`: the meters that are added, then the ones that are taken off, each of the two in counting order. "Main less the offices" stays the main meter first |

## What did not change

- **A bill that was issued.** It is a sealed copy with its meters inside it, and it is not built again: the same on the screen, on the paper and in the tables.
  A correction of it is a new bill, so its meters are in the new order; the sums are the same.
- **The calculation of an account.** It is shown and kept as the person wrote it. Only the list under it is ordered, and the order of the list has no part in
  the sum.
- Nothing is stored. There is no migration, and a name stays as it was typed.
- Pages and selection. The screens receive the whole list and cut it into pages themselves, so a page and a selection of several meters work on the new order
  as they did on the old one.
- The search for a sensor cuts its list after the sort and not before it, so "the first 50" are the first 50 in counting order.
- Lists of accounts and of customers are ordered by name as before; they are not lists of meters.

## Tests

`smplwise_vms/backend/tests/test_meter_name_order_2800.py`: the order itself (one and two digits, a number in the middle, floors under the ground, spaces, a hidden
direction mark, a name with no number, no name), each of the lists above through its route, the cut of the sensor search, new bills of electricity and water
(a sum, and a main meter less others), and a bill issued in the old order that stays the same to the last byte while its correction comes in the new one.
