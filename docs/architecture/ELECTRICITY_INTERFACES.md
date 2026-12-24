# Electricity module (CR-023) - internal interfaces between the parallel branches

Status: LIVING CONTRACT, owned by the meters-and-readings branch `pilot/elec-server`. The billing branch
(`pilot/elec-billing`), the PDF branch and the two UI branches code against this file. `git fetch origin pilot/elec-server`
and read `docs/architecture/ELECTRICITY_INTERFACES.md` there for the latest version. A change is recorded in the change log
at the end, never silently.

Precedence: approved CR-023 and the owner decisions (`private/nn3-electricity/OWNER_DECISIONS_2026-10-04.md`, rounds 1-3)
win over this file; this file wins over the plan where it is more specific.

Binding owner decisions that shape this interface:
- First release: a fixed price per kWh only (no time-of-use). The readings store keeps 15-minute data so TOU can come later.
- Consumption that crosses a period boundary is **allocated by time** (round 2, answer 5 = b). A cumulative counter never
  loses consumption in a gap: the delta between two readings is spread linearly over the time between them.
- A meter that does not report at issue time is allowed; the bill states the date of its last report (round 2, answer 6 = a).
- No history import (backfill) step (round 2, answer 9). Not built.
- Permissions: exactly three - `energy.view`, `energy.bills`, `energy.manage`.
- Round 3: the bill shows consumption of previous periods and of the same period last year, only where data exists
  (never invented; partial coverage flagged). Daily totals are kept as long as bills (7 years by default).

## 1. Ownership of storage

| Store | Owner branch | Objects |
|---|---|---|
| main DB `smplwise.db`, migration `0053_electricity_meters.sql` (number set at integration) | elec-server | `energy_meters`, `energy_meter_epochs` |
| main DB, migration `0054_electricity_billing.sql` | elec-billing | customers, accounts, `energy_account_meters`, tariffs, VAT, bills, bill lines |
| main DB `settings` table, keys `energy.*` | elec-server owns the registry (`services/energy_settings.py`); billing registers its own keys there (section 5) | |
| `energy.db` (own file next to `smplwise.db`, own migration series `migrations_energy/E001_*.sql`, own write gate) | elec-server | `meter_map`, `readings`, `intervals`, `daily`, `cursor`, `energy_schema_migrations` |

Rule: **nothing outside `services/energy_store.py` opens `energy.db`.** Billing reads energy only through the provider
below. The provider never writes.

### 1.1 `energy_meters` (main DB)

| Column | Type | Meaning |
|---|---|---|
| `id` | TEXT PK | `new_id()` (16 hex). Formulas and bills reference this id, never the entity id or the name |
| `source_kind` | TEXT | `'ha_entity'` (only kind; `'satec'` is reserved and not needed: SATEC meters arrive as `'ha_entity'`, see 3.6) |
| `source_ref` | TEXT | the entity id. Never printed on a bill or a PDF (security: no sensor ids on documents) |
| `display_name` | TEXT | what bills and screens show |
| `unit` | TEXT | the unit at registration: `kWh`, `Wh` or `MWh` |
| `unit_factor` | INTEGER | Wh per source unit: 1000 / 1 / 1000000 |
| `area_id` | TEXT NULL | override of the entity's area |
| `status` | TEXT | `'active'`, `'paused'`, `'retired'` |
| `status_reason` | TEXT NULL | `'manual'`, `'unit_changed'`, `'source_missing'`, null |
| `max_kw` | REAL | plausibility cap for the jump rule (default 100) |
| `ratio` | REAL | 0261: the transformer ratio in force now, which every reading is multiplied by (default 1). For a meter that counts on the secondary side only |
| `is_main` | INTEGER | 0261: 1 = a main or feeder meter; the meters behind it are counted by it too, so a sum never takes both |
| `stale_after_minutes` | INTEGER NULL | METER-SETTINGS-2790: the meter's own time until it is not reporting, 15-20160; NULL = `energy.stale_after_minutes` |
| `floor_id`, `unit_id` | TEXT NULL | 0261: the place, `floors.id` and `tenant_units.id`. NULL unit = a shared meter, a normal state |
| `revision` | INTEGER | optimistic concurrency, starts at 1 |
| `created_at`, `created_by`, `updated_at`, `retired_at` | TEXT | UTC ISO |

### 1.2 `energy_meter_epochs` (main DB)

One row per counter life: `id`, `meter_id`, `started_at`, `ended_at` (NULL = current), `start_reading_wh`,
`end_reading_wh`, `reason` (`'first'`, `'replaced'`, `'source_changed'`), `source_ref` (the entity of that epoch), `note`,
`created_by`, `ratio` (0261: the transformer ratio the readings of the life are counted with; NULL = the meter's. 0266: also of the life that is
still open, from its first correction on), `counted` (0266: what its readings are multiplied by before they are stored, where that is not `ratio`: a meter
that replaces a corrected one is counted on the scale of the one before it), `before_quarter_wh`, `before_day_wh`, `before_estimated` (0266: what the
quarter hour and the local day of `started_at` held when the life began, that is the part of the meters before it; NULL = not known, which is not 0;
`before_estimated` = 1: worked out later, without the readings of that quarter hour). `start_reading_wh` and `end_reading_wh` are energy: what
was typed times the ratio. Bills show both segments of a replaced meter from this table (via `EnergyReadingsProvider.epochs`).

### 1.3 `energy_meter_sensors` (main DB, 0261)

The other measurements of a meter: `(meter_id, role, slot)` -> `source_ref`. `role`: `power`, `reactive_power`, `apparent_power`,
`power_factor`, `voltage`, `current`, `frequency`, `energy_import`, `energy_export`, `tariff`, `diagnostics` (the sensor that tells when the
meter was read). `slot`: `''` = the whole meter, `1` `2` `3` `n` = a phase, `12` `23` `31` = between phases, the name of a tariff register.

### 1.4 `energy_meter_ratio_changes` (main DB, 0266)

"From the local midnight of `effective_date` on the transformer ratio is `ratio`", for one counter life (`epoch_id`): `id`, `meter_id`, `epoch_id`,
`effective_date`, `effective_from` (UTC), `ratio`, `ratio_before`, `note`, `created_by`, `created_at`, `voided_at`, `voided_by`, `void_reason`. A later
correction from an earlier or the same date voids the ones it takes the place of; a row is never edited or deleted.

Stored readings and intervals are never rewritten: a life goes on being counted with the ratio it began with, and a reading or a consumption is brought to
the ratio of its own time when it is read (`services/meter_ratio.py`), as a calibration is. `energy_meter_calibrations.ratio` (0266) is the ratio at
`effective_from` when the calibration was saved, because its offset is energy at that ratio (NULL = the ratio the life is counted with).

A quarter hour or a day in which a meter was replaced holds the energy of both meters. Read it through `energy_calibration.quarter_energy` and `day_energy`
(or the provider), which divide it by `before_*`; multiplying the whole bucket with one factor is wrong. Where `before_*` is NULL, all of it is read
with the factor of the meter it began with.

## 2. Python protocol for billing: `EnergyReadingsProvider`

Module: `smplwise/services/energy_provider.py`. Obtain one per request / job:

```python
from smplwise.services.energy_provider import provider_for
p = provider_for(conn, settings)      # conn: an open main-DB connection (read or write mode); settings: config.Settings
```

All instants are aware UTC `datetime`s; local dates are `datetime.date` with an explicit IANA zone. Energy is **integer
Wh** everywhere (convert to kWh with `Decimal(wh) / 1000` in billing). `None` always means "no data", never zero.

```python
from dataclasses import dataclass
import datetime as dt
from typing import Literal, Protocol, Sequence

Coverage = Literal["full", "partial", "none"]
MeterState = Literal["reporting", "not_reporting", "paused", "retired"]

@dataclass(frozen=True)
class MeterInfo:
    id: str
    display_name: str
    source_kind: str            # 'ha_entity'
    source_ref: str             # entity id - internal only, never on a document
    unit: str                   # 'kWh' | 'Wh' | 'MWh'
    unit_factor: int
    area_id: str | None
    area_name: str | None
    status: str                 # 'active' | 'paused' | 'retired'
    status_reason: str | None
    max_kw: float
    revision: int
    created_at: str             # UTC ISO
    retired_at: str | None

@dataclass(frozen=True)
class MeterStatus:
    meter_id: str
    state: MeterState
    last_report_at: dt.datetime | None   # last time a valid numeric value was seen (None = never)
    last_value_wh: int | None            # the counter value at last_report_at
    stale_after_minutes: int             # what decides reporting / not_reporting: the meter's own time, or the setting

@dataclass(frozen=True)
class MeterEvent:
    at: dt.datetime
    kind: Literal["reset", "rebase", "spike_dropped", "jump_accepted", "noise_ignored", "replaced", "unit_changed", "maybe_reset"]
    detail_wh: int | None       # e.g. the energy counted at a reset (the value after it), the dropped spike size, the energy a jump added; of a rebase
                                # what the meter showed above P and was not counted (None after a drop); of maybe_reset what is missing if it was one

@dataclass(frozen=True)
class Consumption:
    meter_id: str
    start: dt.datetime
    end: dt.datetime            # exclusive
    wh: int | None              # None when nothing at all is known in [start, end)
    coverage: Coverage          # 'full' = every second of the range lies between two accepted readings
    covered_seconds: int
    total_seconds: int
    source: Literal["intervals", "daily"]   # intervals while within quarter-hour retention, daily (local-midnight edges only) after it
    events: tuple[MeterEvent, ...]          # resets / replacements etc. inside the range (from raw readings while retained)

@dataclass(frozen=True)
class BoundaryReading:
    meter_id: str
    at: dt.datetime             # the requested instant (e.g. a period edge)
    before_at: dt.datetime | None
    before_wh: int | None       # last accepted reading at or before `at`
    after_at: dt.datetime | None
    after_wh: int | None        # first accepted reading after `at`
    value_wh: int | None        # counter value interpolated at `at` (by time, same rule as the allocation); None if unknown
    exact: bool                 # True when a reading lies within 15 minutes of `at`
    epoch_id: str | None

@dataclass(frozen=True)
class EpochInfo:
    id: str
    started_at: dt.datetime
    ended_at: dt.datetime | None
    start_reading_wh: int | None
    end_reading_wh: int | None
    reason: str                 # 'first' | 'replaced' | 'source_changed'
    note: str | None

@dataclass(frozen=True)
class HistoryWindow:
    start: dt.date              # local date, inclusive
    end: dt.date                # local date, exclusive
    wh: int | None              # None = no data at all in the window (omit the bar; never invent)
    coverage: Coverage          # 'partial' must be flagged on the chart/bill
    days_with_data: int
    days_total: int

@dataclass(frozen=True)
class MeterHistory:
    meter_id: str
    previous: tuple[HistoryWindow, ...]     # newest first: window 1 = the period just before, ... up to `count`
    same_period_last_year: HistoryWindow    # the same window shifted 12 months back (Feb 29 -> Feb 28)

class EnergyReadingsProvider(Protocol):
    def get_meter(self, meter_id: str) -> MeterInfo | None: ...
    def list_meters(self, *, include_retired: bool = False) -> list[MeterInfo]: ...
    def find_meters(self, query: str, *, include_retired: bool = False) -> list[MeterInfo]: ...  # by display name (formula text mode)
    def meter_status(self, meter_id: str) -> MeterStatus: ...
    def last_report_at(self, meter_id: str) -> dt.datetime | None: ...
    def consumption(self, meter_id: str, start: dt.datetime, end: dt.datetime) -> Consumption: ...
    def consumption_many(self, meter_ids: Sequence[str], start: dt.datetime, end: dt.datetime) -> dict[str, Consumption]: ...
    def reading_at(self, meter_id: str, at: dt.datetime) -> BoundaryReading: ...
    def epochs(self, meter_id: str, start: dt.datetime | None = None, end: dt.datetime | None = None) -> list[EpochInfo]: ...
    def daily(self, meter_id: str, start: dt.date, end: dt.date) -> list[tuple[dt.date, int | None]]: ...   # installation zone
    def monthly(self, meter_id: str, start: dt.date, end: dt.date) -> list[tuple[dt.date, int | None, Coverage]]: ...  # first day of each month
    def history_windows(self, meter_ids: Sequence[str], period_start: dt.date, period_end: dt.date, tz: str, count: int = 12) -> dict[str, MeterHistory]: ...
```

### 2.1 Semantics billing relies on

1. **Allocation by time.** Each accepted delta between readings at t0 and t1 is spread linearly over [t0, t1] into
   15-minute buckets with an exact-sum integer split on the cumulative line (any run of whole buckets is within 1 Wh of
   its exact linear share), so `consumption(a, b) + consumption(b, c) == consumption(a, c)` exactly for
   quarter-hour-aligned instants, and local midnights in `Asia/Jerusalem` are always quarter-hour aligned. Non-aligned
   edges are prorated inside the edge bucket.
2. **Linear formula support.** Because `consumption` is additive and per meter, the billing formula is applied to the
   per-meter results (CR-023 section 6). The provider has no notion of accounts.
3. **Coverage.** `coverage == 'full'` means no unknown time in the range. A meter that started reporting inside the range,
   or has not reported since some instant inside the range, gives `'partial'` and `wh` counts only the covered part (bill
   only what was measured, D7). A long gap between two readings is covered (the counter closes it), so it is `'full'`.
4. **Not reporting.** `meter_status(...).state == 'not_reporting'` when `now - last_report_at >` the meter's own time, or `energy.stale_after_minutes` when it has none
   (default 60) or never reported. Billing allows issuing and prints `last_report_at` (owner round 2, answer 6). Energy after
   the last report lands in a later period when the meter reports again (allocated by time across the gap).
   A meter with a reading sensor of its own (role `diagnostics`) reports as of its last detail read: `last_report_at` is that time (METERS-EASY-CONNECT-2780).
5. **Resets / spikes / replacement** are already resolved in the store (section 4). Billing just reads `events` for notes
   ("כולל איפוס מונה ב-...") and `epochs` for the replaced-meter segments.
6. **Retention.** Raw readings 90 days (so `reading_at` and `events` are exact for recent periods only), 15-minute data
   26 months, daily totals as long as bills (default 7 years). After interval retention `consumption` uses `daily` and
   requires local-midnight edges in the installation zone; any other edge raises `ValueError("edge_not_day_aligned")`.
7. **History windows (round 3).** For a period [ps, pe): if both edges fall on the same day of month and differ by whole
   months (N), window k is [ps - kN months, pe - kN months) (day clamped to the month end); otherwise windows step back
   by the period length in days. `same_period_last_year` = [ps - 12 months, pe - 12 months). A window before the meter
   existed or with no daily data is `wh=None, coverage='none'`; a window partly before the meter's first report is
   `'partial'`. Computed from `daily` (kept 7 years), so it survives raw/quarter-hour retention.
8. **Thread safety.** A provider is bound to the caller's connection; create one per request/job. It never writes and
   never takes the main write gate; its `energy.db` reads are WAL readers.

### 2.2 Test double for the billing branch

`smplwise_vms/backend/tests/energy_fake.py` provides `FakeEnergyProvider` (in-memory, implements the protocol; add meters
with a list of `(utc_instant, counter_wh)` readings and it answers with the same allocation rule). Billing tests can also
use the real store: `tests/test_energy_store.py::make_store` shows how to feed readings directly.

### 2.3 Hooks billing provides to this branch

- **Meter in use.** Retiring a meter is refused (409 `meter_in_use`, with the account names) when it appears in
  `energy_account_meters` of an account whose `deleted_at` is null (status is `'active'` or `'paused'` only; a paused account
  still uses its meters) (the query is
  in `services/energy_meters.accounts_using(conn, meter_id)` - keep the table and column names `energy_account_meters
  (account_id, meter_id)`, `energy_accounts (id, name, deleted_at, status)` or tell me).
- **Retention guard.** Quarter-hour pruning never deletes buckets inside an open draft's period: `energy_retention`
  calls `energy_bills` with `state = 'draft'` (`period_start`, `period_end`, `account_id`) if that table exists.
  Bill and PDF retention (7 years) is executed by the billing branch; the setting key is owned here (section 5).

### 2.4 The seam billing uses

Billing obtains its provider through `services/energy_billing_provider.get_provider(conn, settings)`, which asks
`services/energy_billing_adapter.provider(conn, settings)` (configured in `main.create_app`); the adapter answers with
`energy_provider.provider_for(conn, settings)` - this protocol, bound to the caller's connection - or None when the store is not
configured or no connection is given (billing then uses its `NullReadings`: nothing billed, nothing invented). Billing uses the
subset `get_meter`, `list_meters`, `last_report_at`, `consumption`, `reading_at` (docs/architecture/ELECTRICITY_BILLING_PROVIDER.md).
Integration note (2026-10-04): an earlier draft of this section described a billing-specific adapter (`meters()`, `segments()`,
`history_wh()`); billing moved to the shared protocol before the merge, so that adapter was removed. Tested end to end against the
real store in `tests/test_energy_integration.py` and `tests/test_energy_store.py::test_billing_adapter_answers_with_the_readings_provider`.

### 2.5 Navigation id

`services/user_prefs.NAV_TAB_IDS` includes `"infra"` (the Infrastructure area, after WisKey), so a saved personal menu order
keeps it; `ui.tabs` accepts any slug section id (`infra`, `infra.electricity`).

### 2.6 Not provided

- Manual meter readings and calibration: built in EL6 (`docs/changes/EL6-MANUAL-READING-CALIBRATION.md`). The provider applies
  the calibration (`physical = factor x counter + offset`, from a local midnight) to `consumption`, `consumption_windows`,
  `reading_at`, `daily` / `monthly` / `history_windows` and the status value; it adds `data_until(meter_id)` (the last report or a
  later manual reading - billing bills up to here), `calibrations(...)` and `manual_readings(...)` for bill notes. Providers without
  them (test doubles, `NullReadings`) keep working: billing reads them with `getattr`.
- The corrections of the transformer ratio (METERS-RATIO-2790) are applied in the same methods, before the calibration. `ratios(meter_id, from, to)` names
  the corrections inside a period for the notes of a bill; `face_of(meter_id, at, wh)` is the number written on the meter for a reading.
- History import (backfill): not built (owner round 2, answer 9).

## 3. REST API of this branch (`/api/v1/energy/...`, router `routers/energy_meters.py`)

Conventions: JSON only (415 otherwise); errors in the shared `ApiError` envelope with Hebrew `user_message`; every write
route checks the permission on a read connection **before** the body is read (`read_gate`, audited 403), then opens the
write connection; energy in responses as `kwh` numbers with 3 decimals plus `wh` integers; instants UTC ISO with `Z`. No
money anywhere in these routes. All routes work on the remote channel with the same RBAC (no machine-to-machine route).

| Method | Path | Permission | Request | Response |
|---|---|---|---|---|
| GET | `/energy/candidates?q=&area_id=&include_rejected=true&limit=50` | energy.manage | - | `{items: [Candidate]}` |
| GET | `/energy/meters?include_retired=false` | energy.view | - | `{items: [Meter], stale_after_minutes}` |
| GET | `/energy/meters/{id}` | energy.view | - | `Meter` + `epochs: [Epoch]`, `used_in: [{account_id, name}]` |
| POST | `/energy/meters` | energy.manage | `{source_ref, display_name?, area_id?, max_kw?}` | 201 `Meter` |
| PATCH | `/energy/meters/{id}` | energy.manage | `{revision, display_name?, area_id?, max_kw?, status?: 'active'\|'paused'}` | `Meter` |
| DELETE | `/energy/meters/{id}?revision=N` | energy.manage | - | `Meter` (status `retired`; data kept) |
| POST | `/energy/meters/{id}/replace` | energy.manage | `{revision, at?, old_final_reading_kwh?, new_start_reading_kwh, new_source_ref?, note?}` | `Meter` + `epochs`; without the start reading 422 `start_reading_required` (METER-REPLACE-START-2800) |
| GET | `/energy/meters/{id}/manual-readings` | energy.view | - | EL6 log: `{items, calibrations, calibration, suggestion, billed_until, first_calibration_date, undo_window_hours, units}` |
| POST | `/energy/meters/{id}/manual-readings` | energy.manage | `{read_at, value, unit, note?, dry_run?}` | `{dry_run, reading, log?}` |
| POST | `/energy/meters/{id}/manual-readings/{rid}/undo` | energy.manage | `{reason?}` | the log |
| POST | `/energy/meters/{id}/calibrations` | energy.manage | `{effective_date, factor, offset_kwh? \| anchor_reading_id?, note?, dry_run?}` | `{dry_run, calibration, log?}` |
| POST | `/energy/meters/{id}/calibrations/{cid}/undo` | energy.manage | `{reason?}` | the log |
| GET | `/energy/meters/{id}/series?from=&to=&step=15m\|1h\|1d` | energy.view | - | `{meter_id, step, unit: 'kWh', items: [{start, end, kwh, wh, coverage}]}` (max 3000 points) |
| GET | `/energy/meters/{id}/readings?from=&to=&limit=500` | energy.view | - | `{items: [{at, kwh, wh, flags: [..]}], truncated}` |
| GET | `/energy/consumption?meter_ids=a,b&from=&to=` | energy.view | - | `{from, to, items: [{meter_id, wh, kwh, coverage, covered_seconds, total_seconds, last_report_at}]}` |
| GET | `/energy/settings` | energy.view (values) | - | `{values: {...}, editable: {key: bool}, ranges: {...}, storage: Storage}` |
| PATCH | `/energy/settings` | energy.manage; retention keys need system.configure | `{key: value, ...}` (only known keys) | same as GET |

`Candidate`: `{ref, name, device_id, device_name, entity_name, area_id, area_name, floor_id, floor_name, unit, device_class, state_class, state, verdict: 'ok'|'warning'|'rejected',
code, message, already_meter_id}`. Codes: `ok`, `domain_rejected`, `power_unit`, `unit_rejected`, `unit_missing`,
`device_class_rejected`, `measurement`, `state_not_numeric`, `state_negative`, `returned_energy`, `warn_total`,
`warn_no_device_class`, `warn_unavailable`, `warn_same_device`. Rejected items carry the CR-023 section 5 Hebrew message.

`Meter`: `{id, display_name, source_kind, source_ref, unit, device_id, device_name, entity_name, area_id, area_name, floor_id, floor_name, status, status_reason,
max_kw, revision, created_at, retired_at, state: 'reporting'|'not_reporting'|'paused'|'retired', last_report_at, value_kwh,
today_kwh, month_kwh, accounts_count}` (floor/area come from the meter's own area override or the sensor's area, so the UI
needs no devices permission; `month_kwh` = from local midnight of the 1st of this month to now; `accounts_count` = active
accounts whose formula uses the meter). `device_name` is the device's name as the platform shows it (the user's own name when set, else the device's), null when the sensor has no device or the device was removed; `entity_name` is the sensor's own name; `name` / `display_name` are unchanged. The candidates search `q` also matches the device name. `Epoch`: `{id, started_at, ended_at, start_reading_kwh, end_reading_kwh,
start_reading_wh, end_reading_wh, reason, note}`.

`Storage`: `{energy_db_bytes, classes: {raw: {rows, bytes_estimate}, intervals: {...}, daily: {...}, drafts: {rows, bytes_estimate}}, estimate:
{meters, raw_bytes, intervals_bytes, daily_bytes, total_bytes}}` - the estimate is for the current meter count at the
current retention values (formula in section 6).

Errors: `meter_unit_rejected` 422 (with `details.code` from the candidate codes), `meter_duplicate` 409 (that entity is
already an active or paused meter), `meter_in_use` 409 (`details.accounts`), `meter_retired` 409, `revision_conflict` 409,
`not_found` 404, `validation` 422, `range_too_large` 422.

### 3.6 Finding, connecting and measuring meters (METERS-EASY-CONNECT-2780, router `routers/energy_connect.py`)

| Method | Path | Permission | Request | Response |
|---|---|---|---|---|
| GET | `/energy/connect` | energy.manage | - | `{items: [FoundMeter], truncated, floors, units, clocks: [{meter_id, name, read_at, state, state_after}]}` |
| GET | `/energy/connect/places` | energy.manage | - | `{floors, units}` |
| POST | `/energy/connect/check` | energy.manage | `{items: [ConnectItem]}` (1..200) | `{items: [ConnectCheck]}`; nothing is written |
| POST | `/energy/connect` | energy.manage | `{items: [ConnectItem]}` (1..200) | `{items: [{ref, status: 'created'\|'exists'\|'failed', meter_id, problem}], created, existing, failed}` |
| POST | `/energy/connect/clocks` | energy.manage | `{meter_ids: [string]}` (1..500) | `{items: [{meter_id, status: 'completed'\|'skipped'}], completed}`; the reading clock of meters connected earlier |
| GET | `/energy/measurements?meter_ids=a,b` | energy.view | - (no ids = every active and paused meter; up to 500) | `{connected, fresh_for_seconds, not_reporting_after_seconds, items: [MeterMeasurements]}`; each meter with its `state` as in the list, each value `ok`, `late`, `stale` or `missing` |

`ConnectItem`: `{ref, medium, name, floor_id?, unit_id?, ratio?, main?, sensors?, accept_no_reading?, seen?}`. A meter is saved whole or not at
all; a counter that is a meter already answers `exists`. The models are `wire/energy_connect.py`; the rules and the meaning of every field are
in `docs/changes/METERS-EASY-CONNECT-2780.md`.

`Meter` gains `ratio`, `main` and `place` (`{floor_id, floor_name, building_id, building_name, unit_id, unit_label, unit_kind} | null`);
`PATCH /energy/meters/{id}` gains `main`, `floor_id`, `unit_id`; `POST /energy/meters/{id}/replace` gains `ratio`, the ratio of the
new meter. A larger one also raises `max_kw`, the power a reading is judged by, as connecting a meter does; it is never lowered.

The ratio of a meter that goes on counting is corrected from a date on (METERS-RATIO-2790):

| Method | Path | Permission | Body | Answer |
|---|---|---|---|---|
| GET | `/energy/meters/{id}/ratio` | energy.manage | - | `{ratio, included, first_date, bills, changes, stays}`: the first date a correction can start on, the issued bills that stand before it, the corrections (newest first), and the day of the replacement when it cannot be corrected any more |
| POST | `/energy/meters/{id}/ratio` | energy.manage | `{revision, ratio, effective_date, note?, dry_run?}` | `{dry_run, preview, drafts?}`; the preview has the consumption since the date and of each of its months, before and after, the last reading, `max_kw`, how many drafts are computed again, `estimated` (how the quarter hour of a replacement is divided is an estimate) and `calibration` (one in force after the date, which may stand for the same mistake) |

Refused, and nothing is saved: `ratio_billed` (409, the date is inside an issued bill: the message names the bill, the account and the period, `details.first_date`),
`ratio_before_counter` (422, before the present counter), `ratio_day_gone` (422, the day of the replacement cannot be divided any more: `details.first_date` is the day after), `ratio_same` (409), `ratio_included` (the readings already carry the ratio), `meter_retired`,
`revision_conflict`. An issued bill is never changed; drafts are computed again.

In the snapshot of a bill `meters[].start` and `meters[].end` have `face_kwh` and `ratio` beside `reading_kwh`, only for a meter with a transformer ratio:
the number that is written on the meter. Without a ratio the snapshot, the paper and the PDF are byte for byte what they were.

Every reading a person types (`old_final_reading_kwh`, `new_start_reading_kwh`, `manual-readings` `value`) is the number on the face of the meter;
the server multiplies it by the ratio of that meter, and every reading it answers is energy. `typed_value` keeps what was typed. The
preview of a replacement has `start` (`{ratio, reading_kwh, shown_kwh, added_kwh, old_meter_shown}`) and may have the warning `start_jump`, and the
dry run of a manual reading has `ratio`. `new_meter_kwh` of one meter is a number on the face too: what the source shows once it is not a number of
the registered meter any more, to be offered as the start reading of the new one (METER-REPLACE-START-2800; water has `new_meter_l`).
A replacement whose preview has warnings needs `confirm: true` (409 `replacement_needs_confirm` with the preview), and `seen`, the codes of the warnings
that were shown: one that is not among them asks again. Without `seen` the confirmation is for all of them (METER-REPLACE-REFUSED-READING-2810, water too).

Other modules in the server ask `services.meter_places.placed_meters(conn, unit_id=..., floor_id=...)` for the meters of a unit or a floor.

### 3.7 The meter control page (METER-CONTROL-SERVER-2780)

`GET / PUT /energy/meter-tree`, `GET /energy/control`, `/energy/control/lines`, `/energy/control/history`, `/energy/control/alerts`: the contract with an
example of every answer is in `docs/changes/METER-CONTROL-SERVER-2780.md`, the models in `smplwise/wire/energy_control.py`.

| Module | What it knows |
|---|---|
| `services/meter_tree.py` | which meter feeds which (`energy_meter_feeds`, 0262), and what to propose for a meter nobody placed |
| `services/meter_history.py` | the only code that opens `measure.db`: the readings of power, voltage, current and power factor, their hours, the lines of a chart |
| `services/meter_alerts.py` | the alerts (`energy_meter_alerts`, 0262): when each kind begins and ends, and the messages |
| `services/meter_watch.py` | the look every five minutes, after the counters of that minute, in the thread of `energy_sampler`; the retention |
| `services/meter_control.py` | the reads of the page: the part of each meter, its load against the meters it feeds |
| `services/meter_parts.py`, `services/meter_totals.py` | the rule of a sum of meters, and the sums, section 3.8 |

Rules: `energy.db` and everything a bill is computed from are not touched, and a failure of the look never costs a counter reading. Only a
current value (`state: ok` of `GET /energy/measurements`) is stored, once, at the time the meter was read. A late, old or missing value is no 0, is in no
mean and decides no alert. While the infrastructure is disconnected nothing is stored and nothing is judged.

### 3.8 The sum of the meters (METER-TOTALS-2790)

`services/meter_totals.py` is the only code that adds the electricity meters of a building together (the sums a person defines are section 3.9). It answers `summary.totals` in
`GET /energy/control`, `GET /energy/totals` (a building, a chosen place, a time, by the hour or the day) and the electricity of the monthly report. The
shapes and every field: `docs/changes/METER-TOTALS-2790.md`, `smplwise/wire/energy_totals.py`. A new screen that shows a sum reads it from there and adds nothing
itself. Bills are of a meter: `services/energy_billing*.py`, `energy_provider.py` and `energy_store.py` do not know these modules.

### 3.9 Virtual meters (VIRTUAL-METER-2810)

A sum of meters with a name and a place: `GET / POST /energy/virtual-meters`, `/offers`, `/check`, `/lines`, `GET / PATCH / DELETE /energy/virtual-meters/{id}` and its `/history`. The contract with an
example of every answer is in `docs/changes/VIRTUAL-METER-2810.md`, the models in `smplwise/wire/energy_virtual.py`.

| Module | What it knows |
|---|---|
| `services/virtual_meters.py` | the table `energy_virtual_meters` (0269), who may see one, what may be saved, the sums a building offers, a meter that is counted twice |
| `services/virtual_meter_sums.py` | what one shows: now, the periods, the lines and the history, and who is missing from each number |

Rules: the formula is the tree of an account's formula (`energy_formula`, with the wider `Limits` `SUM`), and the values are those of `EnergyProvider`, `meter_measurements` and `meter_history`. Nothing else in the server
reads the table: a virtual meter is in no sum of the building, no count, no diagram and no bill, and an account that takes its formula gets a copy. A meter that is missing is never 0: every number names who is not
counted. The table has no foreign keys, so a removed meter stays in the sum as a missing one.

## 4. Counter rules implemented in the store (for reference)

Per meter, per epoch; P = last accepted reading (t0), R = new reading (t1); cap = `max_kw` x hours(t1 - t0) x 1.5 x 1000 + 50 Wh.
- `0 <= R - P <= cap`: accept, spread over [t0, t1].
- A drop under 10% of P and under 1000 Wh that is no restart: **noise**, ignored (P stays the reference).
- Any other R is **held** (flag glitch): no energy, no event, and the last accepted reading stands until a **different** reading N decides
  (METER-FALSE-READING-2790). The same number once more decides nothing, however long it stays; the one exception is a jump of up to 10% of P,
  accepted when the time since P explains it.
  - N is back at the level of P (0 <= N - P <= cap over [t0, tN]): R was false, `spike_dropped`. When R can have been a counter that began again (near
    zero both look alike) nothing is added, and the bill says how much is missing then (`maybe_reset`, METER-LEVEL-MEMORY-2800).
  - N continues from R: 0 < N - R <= cap over [tR, tN], or N - R is between half and twice the pace of the jump itself (a load above `max_kw`, however
    far above it; a P that stood still may have jumped at any time since it last moved). A jump to more than a hundred times P that is also more than
    ten times the cap is **not believable**, and is confirmed by a pace only when R came six hours after t0.
    A jump is then real (`jump_accepted`, spread over [t0, tR]), up to fifty times the cap since the number last moved, or further when its own pace
    explains it. Above that, and from P = 0 exactly at more than ten times the pace after it, it is a **rebase**: not counted, and told.
    A drop to 10% of P or to 1000 Wh is a **reset**: R counts, when it is at most ten times the cap or at most twice the pace after it. Any other
    drop is a **rebase**: zero energy for that step, never invented, and told with its size (`level_down`).
  - N is the third reading in a row above P that rises, at paces of one size (within ten times), and the jump before them is at most ten times that pace:
    `jump_accepted`, whatever the load did meanwhile. The first of the three and the last one before N have to be believable: on a register that has only
    just begun a thousand times too much rises like a load.
  - Otherwise N becomes the held reading.
- **What a meter proved** (METER-LEVEL-MEMORY-2800): a jump that counts because of the pace after it says that the limit is too low. For seven days that pace
  is the limit of the rules, so the meter does not wait again. It is kept beside the meter (`energy_meters.measured_kw`, `water_meters.measured_lph`) until a
  person sets the limit, and the alert `limit` stands as long.
- **The level before**: the level that a reset or a rebase left is remembered for seven days, four of them at most. A reading that is no step from P since
  that number last moved, and is a step from such a level, brings the counter back to it (`spike_dropped`, flag `returned`): it adds what is missing up to there
  and was not counted since. What was counted beyond that stays and is told (`overcounted`); the steps in between are not told any more. When the counter can have
  begun again and come that far since, what is missing then is told too (`maybe_reset`).
- The store finds the levels, the readings that wait, the proven pace and a clock that went back in its own readings (`EnergyStore._remembered`), so a
  restart of the server changes nothing. The state on the disk is the one of 2.78.
- `state_class: total` with a `last_reset` change: a reset at once when R is within the cap over [t0, t1]. Otherwise the field says nothing, and R is judged as above.
- While a reading is held the meter is known only up to P: `data_until` is t0, a bill whose period ends there says that the meter does not report, and the
  alert of a silent meter comes after the usual time. `EnergyStore.steps` finds every jump that was counted and every one that was not in the stored
  readings, at the time of the reading that jumped; the bill tells each of them (`jump_counted`, `jump_not_counted`, `reset_in_doubt`, `overcounted`). A reset has the time of
  the reading that showed it too, and not of the one that confirmed it. `EnergyStore.odd_steps` gives the same steps to the dialog before a bill is issued, as `jump`, `uncounted`,
  `reset`, `held`, `level_down` (by how much it fell; it always waits, as a reset), `maybe_reset` and `overcounted`. The last two have no pace to be compared with, so their whole amount counts towards what makes a bill wait for a person.
- Replacement (`/replace`): closes the epoch; the typed final reading adds `final - P` (if >= 0 and within the cap) over [t0, at]; the new
  epoch starts at the typed start reading (or the first reading seen, contributing nothing).
- A final reading that is not counted (above the cap, below P, or while P is not one clean reading) needs a confirmation (warning `final_not_counted` with
  `not_counted_kwh`, and `possible_kwh` above the cap) and is kept as a manual reading with the effect `record`. What it shows above P is told by the bill
  (`final_not_counted`) and by the issue dialog, in electricity and in water (METER-REPLACE-REFUSED-READING-2810, `services/final_reading.py`).
- A meter that has a reading sensor (`diagnostics`) and was not read for 20 minutes gives no sample: what the mirror still shows is an old
  reading. A constant value of a fresh reading is a sample like any other. A reading sensor that was disabled or removed is ignored
  (METERS-EASY-CONNECT-2780).
- Readings are stored at most once a minute per meter, when the value changes, and as a 15-minute heartbeat when it does
  not (so boundary readings are never more than 15 minutes apart while the meter reports).
- A reading in another unit never stops a meter (`services/meter_unit.py`, METER-UNIT-FLIP-2810). Another unit of energy that is written beside the
  number is converted, and the number is used when it goes on from the last accepted reading, less one step of its last digit; otherwise, and for a
  unit that measures no energy (W), the reading is refused and the next one that can be used closes the gap. While readings are refused the meter
  is not reporting after its usual time, and the alert names the unit (`other_unit`). `status_reason = 'unit_changed'` was written up to 2.80;
  such a meter goes on with the first look of the sampler.

## 5. Settings keys (`services/energy_settings.py`)

| Key | Default | Range | Who edits |
|---|---|---|---|
| `energy.raw_retention_days` | 90 | 7-366 | system.configure |
| `energy.interval_retention_months` | 26 | 3-120 | system.configure |
| `energy.bill_retention_years` | 7 | 1-15 | system.configure (also the retention of `daily` totals) |
| `energy.draft_retention_days` | 30 | 7-365 | energy.manage |
| `energy.stale_after_minutes` | 60 | 15-1440 | energy.manage (one meter: `energy_meters.stale_after_minutes`) |
| `energy.include_history_in_backup` | false | bool | backup.manage |

Billing registers its key at import time: `energy.billing` (one JSON document - price mode default, payment terms, business
details, numbering, automatic delay, logo - with its own revision), `kind='json'`, `permission='energy.manage'`,
`read_permission='energy.bills'`, `own_route='/energy/billing-settings'`. A key with `own_route` is known to the registry (one list of
every `energy.*` key with its default and permissions) but is neither shown nor accepted by the generic GET/PATCH
`/energy/settings`; it is read and written only through its own route with its own validation (integration decision 2026-10-04;
nothing to migrate, the module was unreleased). Billing reads `energy.draft_retention_days`, `energy.bill_retention_years` and
`energy.stale_after_minutes` (the not-reporting threshold of bill notes and the account status) through this registry.

METER-CONTROL-SERVER-2780 adds the times the measurements are kept (`energy.measure_detail_days` 90, 1-366 and `energy.measure_summary_months` 26,
1-120, both system.configure) and the limits of the alerts (`energy.alert_*`, energy.manage): the table is in
`docs/changes/METER-CONTROL-SERVER-2780.md`.

METER-SUM-SETTINGS-2800 adds two words, both energy.manage: `energy.unplaced_mains` (`units`, or `dash`) and `energy.place_sums` (`place`, or `building`). They say how a sum
is shown and never what is counted: `docs/changes/METER-SUM-SETTINGS-2800.md`. `values` of `/energy/settings` may therefore be text.

## 6. Storage estimate formula (shown in Settings)

Per meter: raw ≤ 1440 rows/day (once a minute when changing; ~96/day when idle), ~32 bytes/row; intervals 96 rows/day,
~24 bytes/row; daily 1 row/day, ~40 bytes/row. Estimate = meters x (raw rows/day x raw days x 32 + 96 x 30.44 x months x 24
+ 365 x years x 40). For 200 meters at the defaults: raw ≈ 0.83 GB worst case (every minute changes), intervals ≈ 0.37 GB,
daily ≈ 20 MB. Typical sites (10-30 meters) need tens of MB.

The history of the measurements (`measure.db`, 3.7) is added to it: meters x (288 readings a day x detail days x DETAIL_ROW_BYTES + 24 x 30.44 x
months x HOUR_ROW_BYTES), the two constants measured (`services/meter_history.py`).

## 7. Backup and restore

- Every electricity table of the main DB (meters and billing) is listed once in `services/energy_backup`: `MAIN_TABLES` (joined to
  `backup.PROJECT_TABLES`), `KEEP_WHEN_ABSENT` (a `replace` restore of an archive written before the module keeps the current rows:
  issued bills are financial records and accounts reference meters by id) and `FILE_COLUMNS` (stored bill PDFs, logos).
  `energy_bill_numbers` is deliberately not in the backup (a restore can never make a bill number reusable).
- Every backup carries `energy/daily.json` (daily totals keyed by meter id, small). With `energy.include_history_in_backup`
  the archive also carries `energy/energy.db` (a consistent copy made with the SQLite backup API).
- Restore follows the allow-list pattern of `services/backup.py`: only the allow-listed tables and columns
  (`readings`, `intervals`, `daily`, `cursor`, `meter_map`) are copied from the archived file into the live `energy.db`, only
  for meter ids that exist in the restored main DB, inside one `energy.db` transaction; the archived file is opened
  read-only from a temp copy and must carry the expected schema version; anything else in it is ignored.
- The tree of the meters, their alerts and the virtual meters (`energy_meter_feeds`, `energy_meter_alerts`, `energy_virtual_meters`) are in `MAIN_TABLES`. The history of the measurements
  (`energy/measure.db`) is in the archive with the same setting as `energy.db`, and is restored the same way.
- An archive written before the tree, the other measurements, the places, the main mark and the ratio (2.77 and older) leaves them as they are now, for every meter it
  brings; the ratio and the measurements only while the meter reads the same source (METER-RESTORE-KEEP-2790).

## Change log
- 2026-12-23 (VIRTUAL-METER-2810): section 3.9, migration `0269_virtual_meters.sql`, the wider limits of a formula that is not of an account.
- 2026-12-23 (METER-SUM-SETTINGS-2800): settings `energy.unplaced_mains` and `energy.place_sums`, `unplaced_dash`, `as_set` and `whole_building` of `GET /energy/totals`.
- 2026-12-23 (METERS-RATIO-2790): migration `0266_meters_ratio_changes.sql`, section 1.4, correcting the transformer ratio of a running meter, the two parts of a day in which a meter was replaced, the number
  written on the meter in a bill.
- 2026-12-23 (METER-SETTINGS-2790): migration `meter_own_time`; `stale_after_minutes` on a meter and `not_reporting_after_seconds` on each measured
  meter; `storage` of the settings adds `oldest_at` per class, `disk_free_bytes` and `state_history`.
- 2026-12-23 (METER-TOTALS-2790): section 3.8, `GET /energy/totals`, `summary.totals` in `GET /energy/control`.
- 2026-12-23 (METER-RESTORE-KEEP-2790): section 7, a restore of an archive from before the meter page.
- 2026-12-22 (METER-CONTROL-SERVER-2780): migration `0262_meter_control.sql`, the file `measure.db`, section 3.7, settings `energy.measure_*` and
  `energy.alert_*`, notification sources `meters.*`.
- 2026-12-22 (METERS-EASY-CONNECT-2780): migration `0261_meters_easy_connect.sql`, sections 1.3 and 3.6, transformer ratio (also of every typed reading), main
  meters, the place of a meter, freshness by the meter's own reading time.
- 2026-10-05 (EL6, `pilot/EL6-manual-reading`): manual readings and calibration - migration `0058_energy_manual_readings.sql`, the
  routes above, `Meter.calibration`, the provider applies the calibration (2.6), reading flag 512 `manual_reading`, billing bills
  up to `data_until`. Design: `docs/changes/EL6-MANUAL-READING-CALIBRATION.md`.
- 2026-10-04 (integration, `integ/electricity`): migrations are `0053_electricity_meters.sql` and
  `0054_electricity_billing.sql` (after 0.1.159's 0052); section 2.4 is the shared-provider seam (the segments adapter was removed); billing's settings key
  is registered with `own_route` (section 5); one backup table list (section 7); a paused account still uses its meters (2.3).
- 2026-10-04: first version (elec-server).
- 2026-10-04: meters list adds floor_id/floor_name, month_kwh, accounts_count; epochs add the Wh readings; candidates add
  the floor; storage adds drafts; section 2.4 (billing adapter), 2.5 (nav id "infra"), 2.6 (not provided). The split into
  buckets is on the cumulative line (section 2.1).
