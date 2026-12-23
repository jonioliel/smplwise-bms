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
| The meters of a customer | `customer_parts` |
| The monthly report of the building, electricity and water; night consumption | `building_report`, `building_report_extra`, `insights_waste` |

## What did not change

- **Bills.** A bill lists its meters in the order of the account's calculation, which is what the person who set the account wrote. That order is not touched:
  not in a draft, not in an issued bill, not in a correction. An issued bill is a sealed copy and is not read from the list of meters at all.
- Nothing is stored. There is no migration, and a name stays as it was typed.
- Pages and selection. The screens receive the whole list and cut it into pages themselves, so a page and a selection of several meters work on the new order
  as they did on the old one.
- The search for a sensor cuts its list after the sort and not before it, so "the first 50" are the first 50 in counting order.
- Lists of accounts and of customers are ordered by name as before; they are not lists of meters.

## Tests

`smplwise_vms/backend/tests/test_meter_name_order_2800.py`: the order itself (one and two digits, a number in the middle, floors under the ground, spaces, a hidden
direction mark, a name with no number, no name), each of the lists above through its route, the cut of the sensor search, and a bill that keeps the order
of its calculation when it is a draft, issued and corrected.
