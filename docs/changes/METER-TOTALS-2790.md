# METER-TOTALS-2790 - the same number on every screen

Row `METER-TOTALS-2790`, version 2.79, the server side. Branch `pilot/METER-TOTALS-2790` on `pilot/METER-RESTORE-KEEP-2790` (`70d5a5986`). No migration.
The screens and the mockup are row `ELEC-ONE-PLACE-2790`.

The electricity of a building was added up in several places, each by a rule of its own: the meters page added the units, the control page read the
main meter, the home page added the twelve biggest meters, the monthly report rounded each meter first. So one building could show 290 on one page
and 300 on the next. Now one place on the server computes the sum, and shows both numbers and the difference.

## The contract

Two shapes (`smplwise/wire/energy_totals.py`), the same wherever a sum is shown.

`EnergyTotal`, one period of some meters:

```json
{"total": 350.0, "of": "main", "main": 300.0, "units": 340.0, "gap": 10.0, "missing": 0, "units_missing": 0, "behind": 0}
```

Two buildings: one has a main meter (300) with units behind it (290), the other has no main meter and one shop (50).

| field | what it says |
|---|---|
| `total` | the number a screen shows |
| `of` | `main`: what the main meters measured, and the meters no main meter covers. `units`: the meters that feed no other. null: nothing is known |
| `main` | the main meters alone; null when one of them has no number |
| `units` | the known ones of the meters that feed no other meter. A board that feeds flats is not one of them |
| `gap` | `total - units`, only when `of` is `main`. It can be below zero (a main meter connected in the middle of the month) |
| `missing` | how many meters that belong in `total` have no number, a silent main meter among them |
| `units_missing` | the same for `units`. What these meters used is inside `gap` |
| `behind` | how many meters in `total` stopped reporting. Their number is in it, up to their last report |

A paused meter is never counted as missing. If it has a number for the period, that number is in the sum.

`EnergyTotals`, the sums of some meters:

```json
{"reason": null, "main_ids": ["m1"], "unit_ids": ["m2", "m3"],
 "now": {"total": 20.0, "of": "main", "main": 20.0, "units": 18.5, "gap": 1.5, "missing": 0, "units_missing": 0, "behind": 0},
 "today": {"total": 300.0, "of": "main", "main": 300.0, "units": 290.0, "gap": 10.0, "missing": 0, "units_missing": 0, "behind": 0},
 "yesterday": {"total": 285.0, "of": "main", "main": 285.0, "units": 276.0, "gap": 9.0, "missing": 0, "units_missing": 0, "behind": 0},
 "month": {"total": 6100.0, "of": "main", "main": 6100.0, "units": 5890.0, "gap": 210.0, "missing": 0, "units_missing": 0, "behind": 0}}
```

- `now` is the load in kW, null when no meter measures power. The others are kWh.
- Each period stands on its own: `today.of` and `month.of` can differ (a main meter that is silent today and has a number for the month).
- `yesterday` is yesterday until this time of day, of the same meters that made `today`, so the two can be compared.
- `reason`: `no_meters`, or `several_mains`: main meters of one building that the tree does not put above or beside one another. Nobody knows what they
  measured together, so `main` and `gap` are null and `total` is the sum of the units.

### Where it is

| request | new | permission and pages |
|---|---|---|
| `GET /energy/meters` | `totals`: of the meters listed (the whole site, or the chosen `building`) | as before |
| `GET /energy/control` | `summary.totals`: the same. `power_kw`, `missing`, `today_kwh`, `yesterday_kwh` are the ones in it | as before |
| `GET /energy/totals` | new, below | `energy.view`; home, meters, control |
| the monthly report | `energy.totals`, `energy.prev_totals`; `total_kwh`, `prev_total_kwh` are their `total` | as before |

`GET /energy/totals?building=&area=&from=&to=&by=`

- `area`: a chosen place, by the key the meters page has in its address: `floor:<id>`, `unit:<id>`, `shared:<id>`, the id of an area, `_none`. A meter that feeds
  others is in the sum of a place only when everything it feeds stands there too: the main meter in the electricity room does not measure that room. Where
  nothing else stands, it is shown as what the place has.
- `from`, `to`: ISO UTC instants; without `to`, until now. With them the answer has `range`.
- `by=hour` (at most 10 days) or `by=day` (at most 400 days): `points`, of the same meters that made `range.total`.

```json
{"reason": null, "main_ids": ["m1"], "unit_ids": ["m2", "m3"], "now": {}, "today": {}, "yesterday": {}, "month": {},
 "area": null,
 "range": {"start": "2026-12-21T22:00:00Z", "end": "2026-12-22T12:45:00Z", "total": 300.0, "of": "main", "main": 300.0, "units": 290.0, "gap": 10.0,
           "missing": 0, "units_missing": 0, "behind": 0},
 "points": [{"t": "2026-12-21T22:00:00Z", "total": 12.4, "main": 12.4, "units": 12.0, "gap": 0.4, "missing": 0}],
 "areas": [{"id": "unit:u1", "name": null, "floor_id": "f1", "unit_kind": "apartment", "unit_label": "1", "today": 150.0, "missing": 0},
           {"id": "shared:f1", "name": null, "floor_id": "f1", "unit_kind": null, "unit_label": null, "today": 140.0, "missing": 0}]}
```

`areas` is what the units of each place used today; together they are `today.units`. A person who may not see the units of a building gets their floor.
