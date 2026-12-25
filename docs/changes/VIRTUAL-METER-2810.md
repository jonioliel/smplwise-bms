# VIRTUAL-METER-2810 - a virtual meter: any sum of meters, with a name (the server)

Row `VIRTUAL-METER-2810`, version 2.81. Branch `pilot/VIRTUAL-METER-2810` on 2.79.0 (`274dab673`). Migration `0269` (provisional: 0266 to 0268 are of 2.80).

## State and next step
- **State (2026-12-24):** the server is built, and the branch holds the train of 2.80 (`36b7b0ebcb`, section "The merge with 2.80"). `10e3a23ac4` passed the tests of its own that are listed under
  "Tests"; what ran after the review and the merge stands in the same table.
- **What the review found (at `312a883cc6`), and where it stands:**
  1. A board nobody joined to the main meter, or a meter under it, was counted twice without a warning. Fixed in `virtual_meters.overlaps` with two tests.
  2. A chart by the day did not mark the day in which a meter stopped when it was the first day of the chart. Fixed in `virtual_meter_sums._days` with a test.
  3. The same for the hour in which a meter stopped, in a chart by the hour. Fixed in `_hours`, same test.
  4. `test_a_replaced_meter_goes_on_in_the_sum` was red on 2.80, where a replacement asks for the start reading. The test sends it now.
  5. The four conflicts with the train are solved here, and the nine routes are on the closed list of `test_customer_role_2800`.
- **The second reading (2026-12-24, at `6335659f89`):** nothing that blocks, and three low findings. Each one was shown red in a test first, and is fixed:
  1. `_hours`: an hour that ended just now is not held against a meter that reports slowly, while its next reading is not late. When it does not come, the hour is marked.
  2. `_days`: a meter that was connected today is named in the column of today, as the card says. Today is as long as the time until the last reading of the meter.
  3. `_hours`: every hour is asked how much of it is measured (`energy_store.hours_covered`, one read for each meter), so a hole between two known hours is marked too.
- **What the wide runs on the server found (at `f63503f677`):** ten constant refusals and one with a number had no English in the tables of the server (`error_text_en.json`, `error_text_tpl_en.json`), and
  the DELETE was not listed as a route without a body (`NO_JSON`; it answers 204, as the other deletes do, so there is nothing to model). Both are fixed.
  `test_the_built_ui_contains_no_secrets` fell because that copy is unpacked without `smplwise_vms/www` (`wtpy.sh` leaves it out), so there was no file to read. It is no fault of this row.
- **The independent review (2026-12-24, at `fa2c1a5640`):** approved on condition. The findings of the server:
  1. `new_meters` asked about a meter that the sum already holds through another one: a meter behind a unit that is subtracted, or a unit behind the board that replaced it. Fixed: a meter is asked about
     only when neither it nor a meter it feeds would be counted twice (`virtual_meters._twice`, the rule of `overlaps`).
  2. `_days`: just after midnight yesterday was held against a meter whose next reading was not late yet. Fixed as in `_hours`.
  3. A meter could take the name of a virtual meter (the other direction was refused). Fixed in `energy_meters.check_name_free`, with the refusal `meter_name_taken` as it is.
  4. `used` says "8 of 8" for a month in which a meter has unmeasured time in the middle, and the chart by the day marks that day. Not changed: see "Known limits".
- **Next step:** the merge into the train of 2.81, with the screens (`pilot/VIRTUAL-METER-UI-2810`, which holds this branch). 2.80.0 (`647109dc5`) is merged in; the wide runs passed after it.

## What it is
A name, a place (a building or a floor), the meters that are added and the meters that are subtracted. The owner approved the pictures of `VIRTUAL-METER-2800` on 2026-12-23,
and every open question goes by its recommendation:

| Question | What is built |
| --- | --- |
| A meter is added to the floor or to the type later. What happens to "all the shops"? | the system asks: `new_meters` |
| Does a changed definition change the charts of the past? | yes, and `formula_changed_at` says when it was changed |
| Virtual meters for water | after the electricity, not here |
| An alert on a virtual meter | not in the first version |

It is the formula of an account (`services/energy_formula.py`) with a name of its own. The tree (`services/meter_tree.py`) serves the warning about a meter that is counted twice
and the offers, and no number is computed from it.

## The contract

Models: `smplwise/wire/energy_virtual.py`; TypeScript: `frontend/src/api/generated/wire-consumption.ts`. All paths are below `/api/v1`. The examples are checked against
the models by `tests/test_virtual_meters_2810.py`.

| Method | Path | Permission | What it answers |
| --- | --- | --- | --- |
| GET | `/energy/virtual-meters?building=&meter_id=` | energy.view | all of them, each with its load now, today, yesterday until this hour and this month, and who is missing |
| POST | `/energy/virtual-meters` | energy.manage | makes one: 201 with the virtual meter |
| GET | `/energy/virtual-meters/offers?building=` | energy.manage | the sums the building offers by itself |
| POST | `/energy/virtual-meters/check` | energy.manage | what it would show and what would be counted twice; nothing is saved |
| GET | `/energy/virtual-meters/lines?hours=24\|48&building=` | energy.view | the load of each by quarter hour |
| GET | `/energy/virtual-meters/{id}` | energy.view | one, with every meter inside it and its formula for an account |
| PATCH | `/energy/virtual-meters/{id}` | energy.manage | the name, the place, the meters, or the answer about new meters |
| DELETE | `/energy/virtual-meters/{id}?revision=` | energy.manage | 204 |
| GET | `/energy/virtual-meters/{id}/history?key=&range=&from=&to=&by=` | energy.view | the line of its load, or its energy by the hour or the day |

### Rules for every answer
- **It is always virtual.** It is in no answer of any other route: not in `GET /energy/meters`, `/energy/control`, `/energy/control/lines`, `/energy/totals`, `/energy/meter-tree` or the
  monthly report. So it is in no sum of the building, not in the count of the meters that report and not in the diagram. A screen that shows it beside meters takes it from here and
  marks it "וירטואלי"; it must not add it to anything.
- Its id begins with `vm-`, so an address or a comparison can tell it from a meter. The routes of the meters answer 404 for it.
- It has no counter, no phases, no voltage and no alerts, and there is no key for them.
- **A meter that is missing is never 0 and never left out in silence.** `counted` of `of`, and everybody who is not counted is in `missing`, by name, with the reason and since when.
- `value: null` = nothing is known of any meter that is added. The screen shows a dash. The value can be below zero (a main meter less units that measured more): it is shown as it is.
- `actual` = the way the number is wrong: `higher` (a meter that is added is missing, so the true number is higher), `lower` (one that is subtracted is missing), `unknown` (both), null
  (nobody is missing, or there is no value).
- A virtual meter that holds a meter of a floor this person was denied is not there for them: not in the list, 404 by its id. Nobody learns of a meter from a sum. Like every route of the
  meters, these need the permission on the whole installation; a person with a permission on one floor alone gets 403, as in `GET /energy/meters`.
- `building` narrows as in `GET /energy/meters` (a site with several buildings), and then the answer carries `building_filter`. A virtual meter without a place is shown under every building.

### Who is missing
| `reason` | What it means | `since` |
| --- | --- | --- |
| `paused` | somebody paused the meter | its last report |
| `not_reporting` | it ceased to report (the setting "a meter does not report after") | its last report |
| `late` | the load only: its reading is delayed, which is no fault yet | the reading |
| `never_read` | it never reported | null |
| `not_measured` | the load only: it has a counter and does not measure power | null |
| `no_reading` | it reports, but nothing is known of this time | null |
| `removed` | it was taken out of use, or is not there any more (`name` can be null) | when it was taken out |
| `connected_later` | it was connected on a later day than the first of the meters, after this time began (or after it was over) | when it was connected |

`part: true` = what the meter did measure in this time is in `value`; only the rest is missing. A meter that went silent at 10:00 is in today's number until 10:00, is not in `counted`, and
stands in `missing` with `part: true` and `since` 10:00. In `now` `part` is always false.

`connected_later` is held against the first of the meters: in an installation whose meters were all connected on the 12th nobody is missing from the month.

### `GET /energy/virtual-meters`

By name. `new_meters` is empty for a person without `energy.manage`. `most` = how many an installation can have.

```json list
{"can_manage": true, "most": 200, "items": [
  {"id": "vm-0a1b2c3d4e5f6071", "name": "All the shops",
   "place": {"building_id": "b1", "building_name": "Tower A", "floor_id": "f0", "floor_name": "Ground"},
   "add": ["m1", "m2", "m3"], "subtract": [], "plain": true,
   "now": {"value": 11.42, "counted": 2, "of": 3, "actual": "higher", "read_at": "2026-12-24T08:55:10Z",
           "missing": [{"meter_id": "m3", "name": "Shop 3", "side": "add", "reason": "not_reporting", "since": "2026-12-24T07:40:00Z", "part": false}]},
   "today": {"value": 61.8, "counted": 2, "of": 3, "actual": "higher",
             "missing": [{"meter_id": "m3", "name": "Shop 3", "side": "add", "reason": "not_reporting", "since": "2026-12-24T07:40:00Z", "part": true}]},
   "yesterday": {"value": 64.1, "counted": 3, "of": 3, "actual": null, "missing": []},
   "month": {"value": 1903.4, "counted": 2, "of": 3, "actual": "higher",
             "missing": [{"meter_id": "m3", "name": "Shop 3", "side": "add", "reason": "not_reporting", "since": "2026-12-24T07:40:00Z", "part": true}]},
   "new_meters": [{"meter_id": "m9", "name": "Shop 9", "side": "add"}],
   "revision": 2, "created_at": "2026-12-20T09:00:00Z", "updated_at": "2026-12-21T10:30:00Z", "formula_changed_at": "2026-12-21T10:30:00Z"}]}
```

`meter_id` = only those that hold this meter. The dialog that removes a meter asks it to say in which sums the meter is; `add` or `subtract` tells the side.

### `POST /energy/virtual-meters`

```json create-body
{"name": "All the shops", "place": {"building_id": "b1", "floor_id": "f0"}, "add": ["m1", "m2", "m3"], "subtract": [], "source": {"kind": "unit_type", "ref": "b1:shop"}}
```

- `place`: null, or left out = no place; `floor_id` null = the whole building.
- The meters are either `add` with `subtract` (may be left out), or `formula` as an account has it: `{"formula": {"ast": <account.formula.ast>}}` (or `{"text": "[A] - [B]"}`). That is "show
  as a virtual meter" of an account. A formula that multiplies a meter gives `plain: false`.
- `source`: the offer it was made from, when it was. With it the system asks about new meters later.

Answers 201 with the virtual meter as `GET /energy/virtual-meters/{id}` has it.

### `GET /energy/virtual-meters/{id}`

Everything of the list, and:

- `terms`: every meter inside it with what it measures itself. `now_reason` says why `now_kw` is null.
- `overlaps`: a meter that is counted twice, with the meter above it. To take it out the screen sends the lists without `meter_id`.
- `formula`: for the formula editor of an account. **Choosing a virtual meter there copies `formula.ast` into the account** (`formula: {"ast": ...}` of the account routes, as today). The
  account holds meters and not the virtual meter, so a later change or a delete of the virtual meter changes no account. `refused` says why an account cannot take it.

```json one
{"id": "vm-0a1b2c3d4e5f6071", "name": "Main less the units", "place": {"building_id": "b1", "building_name": "Tower A", "floor_id": null, "floor_name": null},
 "add": ["m-main"], "subtract": ["m1", "m2"], "plain": true,
 "now": {"value": 4.1, "counted": 2, "of": 3, "actual": "lower", "read_at": "2026-12-24T08:55:10Z",
         "missing": [{"meter_id": "m2", "name": "Shop 2", "side": "subtract", "reason": "paused", "since": "2026-12-23T18:00:00Z", "part": false}]},
 "today": {"value": 40.2, "counted": 2, "of": 3, "actual": "lower",
           "missing": [{"meter_id": "m2", "name": "Shop 2", "side": "subtract", "reason": "paused", "since": "2026-12-23T18:00:00Z", "part": false}]},
 "yesterday": {"value": 38.0, "counted": 3, "of": 3, "actual": null, "missing": []},
 "month": {"value": 912.5, "counted": 2, "of": 3, "actual": "lower",
           "missing": [{"meter_id": "m2", "name": "Shop 2", "side": "subtract", "reason": "paused", "since": "2026-12-23T18:00:00Z", "part": true}]},
 "new_meters": [], "revision": 1, "created_at": "2026-12-20T09:00:00Z", "updated_at": "2026-12-20T09:00:00Z", "formula_changed_at": null,
 "can_manage": true,
 "terms": [
   {"meter_id": "m-main", "name": "Main meter", "side": "add", "factor": "1", "state": "reporting", "now_kw": 15.2, "now_reason": null, "today_kwh": 120.4, "month_kwh": 2904.1},
   {"meter_id": "m1", "name": "Shop 1", "side": "subtract", "factor": "1", "state": "reporting", "now_kw": 11.1, "now_reason": null, "today_kwh": 80.2, "month_kwh": 1701.3},
   {"meter_id": "m2", "name": "Shop 2", "side": "subtract", "factor": "1", "state": "paused", "now_kw": null, "now_reason": "paused", "today_kwh": null, "month_kwh": 290.3}],
 "overlaps": [],
 "formula": {"ast": {"op": "-", "args": [{"op": "-", "args": [{"m": "m-main"}, {"m": "m1"}]}, {"m": "m2"}]}, "sentence_he": "מונה ראשי פחות חנות 1 פחות חנות 2",
             "meter_ids": ["m-main", "m1", "m2"], "refused": null},
 "source": {"kind": "main_minus_units", "ref": "m-main"}, "created_by_name": "Example person", "formula_changed_by_name": null}
```

`side` comes from the sign of the whole multiplier: a formula `[A] - 30% x [B]` has B on `subtract` with `factor` "0.3".

### `PATCH /energy/virtual-meters/{id}`

`revision` always; any of `name`, `place` (null = no place), the meters as in the create, `leave_out`. What is not sent stays. `add` or `subtract` name **both** lists together: a list that is
left out is empty. A meter that is in it already and was removed since may stay in it.

```json patch-body
{"revision": 2, "add": ["m1", "m2", "m3", "m9"], "subtract": []}
```

`leave_out` = the new meters the answer was "no" about; the system does not ask about them again:

```json leave-out-body
{"revision": 2, "leave_out": ["m9"]}
```

A meter that a person took out is not a new one, and the system does not ask about it. In a sum that was made from a floor it asks about a new unit, and about a new shared meter only when the
sum holds a shared meter of that floor already.

### `POST /energy/virtual-meters/check`

The body has the meters as in the create, and `id` when an existing one is being changed. The refusals are those of the save.

```json check-body
{"id": null, "add": ["m-board", "m1"], "subtract": []}
```

```json check
{"now": {"value": 26.5, "counted": 2, "of": 2, "actual": null, "read_at": "2026-12-24T08:55:10Z", "missing": []},
 "today": {"value": 160.4, "counted": 2, "of": 2, "actual": null, "missing": []},
 "yesterday": {"value": 158.8, "counted": 2, "of": 2, "actual": null, "missing": []},
 "month": {"value": 4001.0, "counted": 2, "of": 2, "actual": null, "missing": []},
 "plain": true,
 "overlaps": [{"meter_id": "m1", "name": "Shop 1", "side": "add", "above_id": "m-board", "above_name": "Shops board", "sure": true}]}
```

`overlaps` is a warning and refuses nothing. The nearest meter above it that is in the sum decides: on the same side the meter is counted twice, on the other side it is right (a board less a
meter under it). `sure: false` = the diagram does not say it, and the meter stands behind a main meter of its building. So does a board that nobody joined to the main meter, with all
it feeds. A meter that stands behind one of several main meters is named only when all of them are in the sum; `above` is then the first of them.

### `GET /energy/virtual-meters/offers`

```json offers
{"items": [
  {"kind": "unit_type", "ref": "b1:shop", "label": {"he": "חנויות", "en": "Shops", "ar": "متاجر", "ru": "Магазины"}, "name": null,
   "place": {"building_id": "b1", "building_name": "Tower A", "floor_id": "f0", "floor_name": "Ground"}, "add": ["m1", "m2", "m3"], "subtract": [],
   "shared": [], "made_as": "vm-0a1b2c3d4e5f6071"},
  {"kind": "floor", "ref": "f3", "label": null, "name": "Floor 3",
   "place": {"building_id": "b1", "building_name": "Tower A", "floor_id": "f3", "floor_name": "Floor 3"}, "add": ["m31", "m32"], "subtract": [],
   "shared": [{"meter_id": "m-lift", "name": "Lift"}], "made_as": null},
  {"kind": "main_minus_units", "ref": "m-main", "label": null, "name": "Main meter",
   "place": {"building_id": "b1", "building_name": "Tower A", "floor_id": null, "floor_name": null}, "add": ["m-main"], "subtract": ["m1", "m2", "m3", "m31", "m32"],
   "shared": [], "made_as": null}]}
```

- `unit_type`: the units of one type, by the types of the installation, the ones the administrator added too. `label` is the plural in every
  language of the product; the screen writes "כל ה" + the word, or "all the ...". Only for a person who may see the units of the building (`tenants.view`). On a site with several buildings
  there is one for each building.
- `floor`: `add` has the meters of the units of the floor, and only them, as in the approved pictures. The other meters that were placed on the floor and feed no other (a lift, the stairs)
  are in `shared`, by name: the screen shows each as an addition with a tick of its own, not ticked. The ones that are ticked go into `add` of the check and of the save. A board is in
  neither: the meters under it are. A person who may not see the units of the building gets all of the floor in `shared` and an empty `add`, as the meters page shows it to them.
- `main_minus_units`: a main meter less the units behind it.
- `ref` is sent back as it is in `source`; the screen reads nothing from it.
- An offer has at least two meters together with `shared`, and never one that is counted twice, whatever is ticked. With fewer than two in `add` the save is refused until one is ticked. A dialog leaves out those with `made_as`.

### `GET /energy/virtual-meters/lines`

As `GET /energy/control/lines`, with the same `start` and step, so the two can stand in one list. `missing[i]` = how many meters were not read in that quarter hour.

```json lines
{"start": 1797859800, "step_seconds": 900, "unit": "kW", "reason": null, "items": [
  {"virtual_meter_id": "vm-0a1b2c3d4e5f6071", "of": 3, "values": [12.1, 11.9, 8.4, null], "missing": [0, 0, 1, 0]}]}
```

A virtual meter none of whose meters was read in these hours has no line. `reason`: `none` = there are no virtual meters, `no_history` = there is no line. The quarter hour that runs now is null, with `missing` 0, until everybody who was read in the one
before it was read in it too: it is not a fault.

### `GET /energy/virtual-meters/{id}/history`

`key=power` (default): the mean load, kW, from the measurements. `key=energy`: what was used, kWh, from the counters. `range` = `hour`, `day` (default), `week`, `month` up to now, or `from` and
`to` (ISO UTC).

| `key` | Length | Step |
| --- | --- | --- |
| `power` | up to 3 hours | 5 minutes: at each, the last reading of every meter that is not older than 20 minutes |
| `power` | longer | as `GET /energy/control/history`: 15 minutes up to 2 days, an hour up to 10, 6 hours up to 45, then a day |
| `energy` | `by=hour` (up to 10 days) | an hour |
| `energy` | `by=day` (up to 400 days) | a local day |

Without `by` the energy of up to 2 days is by the hour, and of longer by the day; `range=hour` has no energy (422). For the last 14 days ask `key=energy&by=day&from=&to=`. From 15 minutes up the steps
of the load are those of `GET /energy/control/history` for the same time, so a virtual meter and a meter can stand in one comparison.

`gaps` = the times in which somebody was missing; the screen tints them and names `meters[who]`. A meter of which nothing is known in the whole time is in `meters` with `whole: true` and in no gap. Before the
first time anything is known there are no gaps. The whole past is computed by the formula of today.

```json history
{"virtual_meter_id": "vm-0a1b2c3d4e5f6071", "key": "power", "unit": "kW", "start": 1797856200, "end": 1797859801, "step_seconds": 900, "kept_from": 1790166600,
 "t": [1797856200, 1797857100, 1797858000, 1797858900], "v": [12.1, 11.9, 8.4, 8.5], "min": {"t": 1797858000, "v": 8.4}, "max": {"t": 1797856200, "v": 12.1}, "mean": 10.225,
 "total": null, "of": 3, "meters": [{"meter_id": "m3", "name": "Shop 3", "side": "add", "whole": false}], "gaps": [{"start": 1797858000, "end": 1797859800, "who": [0]}], "reason": null}
```

```json history
{"virtual_meter_id": "vm-0a1b2c3d4e5f6071", "key": "energy", "unit": "kWh", "start": 1797717600, "end": 1797859801, "step_seconds": 86400, "kept_from": null,
 "t": [1797717600, 1797804000], "v": [64.1, 61.8], "min": {"t": 1797804000, "v": 61.8}, "max": {"t": 1797717600, "v": 64.1}, "mean": null, "total": 125.9, "of": 3,
 "meters": [], "gaps": [], "reason": null}
```

In the energy the hour and the day in which a meter stopped or came back belong to its gap: what it did measure is in `v`, and the step is not whole. It is the same wherever the chart begins or
ends. Only the hour and the day in which the first of the meters was connected are not held against anybody.

`reason`: `not_measured` = none of its meters measures power, `no_history` = nothing is known of this time. Then `t` and `v` are empty.

### Refusals

The Hebrew is the text of the answer, the English is what an English user gets. `details.meter_ids` where a meter is named, `details.fields` where a field is.

| Status | `code` | Hebrew | English |
| --- | --- | --- | --- |
| 404 | `not_found` | המונה הווירטואלי לא נמצא. | The virtual meter was not found. |
| 409 | `revision_conflict` (`details.current_revision`) | המונה הווירטואלי השתנה בינתיים. רעננו ונסו שוב. | The virtual meter changed in the meantime. Refresh and try again. |
| 409 | `virtual_name_taken` (`fields: ["name"]`) | קיים כבר מונה בשם הזה. בחרו שם אחר. | There is already a meter with this name. Choose another name. |
| 409 | `virtual_too_many` | הגעתם למספר המונים הווירטואליים המרבי (200). מחקו אחד כדי להוסיף. | You have reached the most virtual meters there can be (200). Delete one to add another. |
| 422 | `virtual_nothing_added` (`fields: ["add"]`) | בחרו לפחות מונה אחד שמתחבר. | Choose at least one meter to add. |
| 422 | `virtual_one_meter` (`fields: ["add"]`) | מונה וירטואלי הוא סכום של מונים. בחרו לפחות שני מונים. | A virtual meter is a sum of meters. Choose at least two. |
| 422 | `virtual_both_sides` (`meter_ids`) | אותו מונה גם מתחבר וגם מוחסר. השאירו אותו בצד אחד בלבד. | The same meter is both added and subtracted. Leave it on one side only. |
| 422 | `virtual_meter_missing` (`meter_ids`) | אחד המונים כבר לא קיים. רעננו ונסו שוב. | One of the meters is no longer there. Refresh and try again. |
| 422 | `virtual_offer_gone` (`fields: ["source"]`) | ההצעה כבר לא מתאימה לבניין. רעננו ובחרו שוב. | This offer no longer fits the building. Refresh and choose again. |
| 422 | `formula_invalid` | as the account formula | as the account formula |
| 422 | `place_missing` (`fields`) | המקום שנבחר לא נמצא. רעננו ובחרו שוב. | The chosen place was not found. |
| 422 | `range_too_large` | טווח הזמן ארוך מדי לרזולוציה הזו. | as today |
| 422 | `validation` (`fields`) | as today | as today |
| 403 | `forbidden` | as today | as today |

### Pages
`page_routes.json`: `#/infra/electricity/meters`, `#/infra/electricity/control`, `#/infra/electricity/accounts`. A page of its own for a virtual meter is not in the catalogue; if the screen adds an address, the
row of the screen adds it to `page_catalogue.json` and here.

### An example of the texts for a screen
`counted` and `of`: "נספרו 7 מתוך 8". `missing` + `actual`: "חנות 3 לא מדווחת מאז 07:40. בפועל המספר גבוה יותר". `part`: "מה שנמדד עד אז נכלל".

## The merge with 2.80
`pilot/TRAIN-2800` at `36b7b0ebcb` is merged into this branch. It changes how a counter is turned into energy (`METERS-RATIO-2790`), below the calls this row uses, so nothing here computes a ratio.

- Solved as "keep both": `db.GUARDED_MIGRATIONS` (0266 to 0268 of the train, 0269 here), `energy_formula.listed(...)` of the train beside `compile_formula(ast, known, limits)` of this row, the change log of
  `ELECTRICITY_INTERFACES.md`. `contracts/API_INVENTORY.md` and `wire-consumption.ts` were generated again.
- `test_customer_role_2800`: the nine routes of `/energy/virtual-meters` are closed to the role of the customers.
- The virtual meters are listed in the order a person counts (`natural_name.by_name`), as the meters are since `METER-NAME-ORDER-2800`.
- `EnergyProvider`: this row calls `consumption_live_many`, `hours`, `daily_rows` and `statuses`, and of its store `hours_covered` (how much of an hour was read) and `first_daily`. The numbers follow a
  corrected ratio, and so does every virtual meter. It must not call `_calibrated_by`, `segments` or `physical_at`.
- The number of the migration is provisional. The file is `CREATE TABLE IF NOT EXISTS`, so a rename is safe on a database that ran it under the old number.

The history of the load (`measure.db`) is what was measured at the time in both, so a corrected ratio changes the energy of the past and not the load of the past, for a meter and for a virtual meter alike.

## How it works
- `migrations/0269_virtual_meters.sql`: the table `energy_virtual_meters`. `services/virtual_meters.py`: who may see one, what may be saved, the offers, a meter that is counted twice.
  `services/virtual_meter_sums.py`: the numbers. `routers/energy_virtual.py`: the routes. Nothing else in the server reads the table, except the backup and the check that a
  name is free (a test walks the services).
- **One read for all.** A list reads each store once, however many virtual meters it holds: the counters in one `consumption_live_many`, the current values in one `of_meters`.
- **No third engine.** The formula is `energy_formula` with wider `Limits` (500 meters; an account stays at 64). A long sum is stored as short chains that are added in pairs, so it stays below the depth a formula may
  have and an account can take it up to 64 meters. The energy is that of `EnergyProvider`, the load that of `meter_measurements` and `meter_history`, the parts of a building those of `meter_parts`.
- **New meters.** The offer a virtual meter was made from is kept (`source`), with the meters that fit it and were left out (`known_json`). A new one fits it now, is not in the sum, is not measured inside it
  already, and was not left out.
- **Backup.** The table is in `energy_backup.MAIN_TABLES`: it travels with the meters, and an archive from before this version leaves the virtual meters as they are.
- `meter_control.asked_time` was taken out of `meter_control.history`, so both charts read a time in the same way. Nothing changed in it.

## Choices made here
1. A sum can hold a removed meter for as long as nobody changes it. The number says who is missing and since when, and the dialog that removes a meter can ask beforehand (`meter_id`).
2. A paused meter is missing from the load also when a value still arrives, as in the sums of the building.
3. A virtual meter cannot hold another virtual meter: a change of one would silently change the other.
4. A name is refused when another virtual meter or a meter in use has it: the two stand in the same lists.
5. The day everything was connected is not held against anybody: without this a new installation would open with a warning on every sum.
6. A sum of one meter is refused, unless it is multiplied ("30% of the stairs").

## Known limits
- `counted` of a period asks how the meter stands at the two ends of the period: connected in it, reporting at its end. Time in the middle that was not measured is not in it, while the chart by the day marks
  the day. To count it would turn a month into "7 of 8" for a hole of twenty minutes; from what length a month is not whole is a decision of the product, and the text for it does not exist yet.

## Tests
On the test server on 2026-12-23 unless a row says otherwise, with `SW_WIRE_STRICT=1`.

| Run | Result |
| --- | --- |
| `test_virtual_meters_2810`, `test_formula_text_2810`, `test_gate_always_run` on `10e3a23ac4` | 64 passed |
| The same file with the routes of the contract commit (every route answers 501) | 30 failed, 4 passed (the four that call no route or read only the code) |
| One rule broken at a time, eight times: a missing meter counts as 0; a sum is shown to who may not see its meters; an offer names, or a request takes, a meter of a closed floor; no word of a double count; a stale revision is taken; the last quarter hour is told at once; the table is not in the backup | red every time |
| `ruff` on the server code and on the test file | clean |
| Time of an answer with 12 virtual meters over 121 meters (median of five) | the list 149 ms, one 113 ms, the lines 62 ms, the offers 26 ms, a month by the day 115 ms; `GET /energy/control` beside them 115 ms |
| After 2.80.0 was merged in, on `0c43fbcfb5` (this branch at `ca35dddd0e` with the screens), test server, 2026-12-24: the electricity, the water, the backups and every test of `gate_always_run.json`, in three parts | no failure: 1742 passed, 3 skipped; 2272 passed, 1 skipped; 1530 passed, 10 skipped, 3 expected failures |
| There too: `test_customer_role_2800`, `test_virtual_meters_2810`, `test_formula_text_2810`, `test_energy_billing_engine` | 124 passed |
| There too: the tests of the files that were in conflict (meters connect, ratio, restore, totals) and `test_migrations` | 111 passed |
| The three parts before that, on `f63503f677` | two ran to their end with 8 failures, which are named above: fixed, or of the copy they ran in |
| The answer to the review, called directly with made-up meters and without a server: who stands behind whom, the hours and the days in which a meter stopped | right on this head; on `312a883cc6` the hour is never marked and the day only when the chart begins earlier |
| The tests of the three low findings on the code of `f910febc8f` (PC, 2026-12-24) | 3 failed, each with the fault the review described |
| `test_virtual_meters_2810`, `test_formula_text_2810` on `85e60d65fe` (PC, 2026-12-24): the answer to both readings and the merge | 49 passed, 2 failed. Both were expectations of before `f910febc8f`: one looked for the gap in the last column, which is today since that fix; one asked for the load of a day whose only reading stands exactly at the end of the chart |
| Those two after the expectations were corrected (PC, 2026-12-24) | passed |
| `test_i18n_errors_en_2520`, `test_i18n_runtime_errors_2520`, and of `test_remote_access`, `test_tenants_android_2690`, `test_no_ip_literals` the tests that fell on the server, on `85e60d65fe`; `test_wire_ratchet_2480` on `6ca19a57e6` (PC, 2026-12-24) | passed. The last three files fell on the server only because its copy has no built UI and no git |
| The three tests of the independent review on the code of `fa2c1a5640` (PC, 2026-12-24) | 3 failed, each with the fault the review described |
| The same three on the fix, with the tests of the offers, the new meters, the silent day and the closed list of readers (PC, 2026-12-24) | 8 passed. The whole file ran later, on `0c43fbcfb5` |
| `run_review.sh` of the reviewer on `6335659f89` merged with the train: his attacks, his example site, `test_formula_text_2810`, `test_customer_role_2800` | no failure |
| `test_virtual_meters_2810` in that run | 2 failed: the examples, because the copy had no change note, and the chart that begins where a meter stopped. That one was a fault in the code: the column of today was hidden all day while a meter that stopped yesterday was awaited. Fixed in `_settled` |
| TypeScript, a browser | not here: `VIRTUAL-METER-UI-2810.md` |

The code was written before its tests, except the examples of the contract; the second and the third row show that the tests see what they are for.

## Register
`VIRTUAL-METER-2810` (the server of the virtual meters, 2.81) and `FORMULA-TEXT-2810` (the brackets in the text of an account formula, 2.81). Both on `pilot/VIRTUAL-METER-2810`.
