# SPECS-SKIP-SILENT-2880 - no page spec skips itself in the gate without a written reason

Found on 2026-12-31 in the logs of the full gate of 2.87.0. For the version after 2.87.1. Nothing of the gate and no spec is changed by this document.

## 1. The 105 specs that wait for a live server with data (`SW_LIVE`)
Every one of them skips all its tests in the gate. Names below are without `evidence-`. Sorted from their conditions and headers, not run.

| Group | Files | Tests | State |
|---|---|---|---|
| Already in the nightly set of `NIGHTLY-SPECS-2850` | 7 | 12 | passed in the night of 31.12 on 2.85.0. On `main` only, so after a publish and not before it |
| The frozen bubble look | 10 | 32 | skipped by a written decision; nothing to run while it is frozen |
| In a group of `fixture_specs.json`, with neither flag | 11 | 86 | the server exists; the flag is missing |
| A fake server for them is in the repository, but they are in no group | 18 | 178 | a group is missing |
| An ordinary server with invented data is enough | 36 | 82 | a seed is missing (`seed_nightly_people.py` gives people, cameras and events of today) |
| Written for the recorder or the home system of the lab | 22 | 51 | a fake recorder is in the repository (`fake_devices.py`); what needs real video stays a check by hand |
| A measurement of speed | 1 | 1 | on request; not a check |

In the nightly: `access`, `camera-scope`, `custom-roles`, `groups-delegation`, `kiosk`, `kiosk-principal`, `review-fixes`.

In a group without a flag: `area-nav`, `area-redesign`, `camsuggest-live`, `devices`, `home-polish`, `hud-opaque-live`, `lat1-instant-toggle`, `plan-glass`, `plan-glass-entity`,
`plan-package`, `presence-2280-layout`.

With a fake server and no group: `area-cams-paging-2600`, `area-card-library`, `device-activity-live`, `devices-tiles`, `media-live`, `multi-nvr-live`, `notify-live`, `nvr-cameras-fixture`,
`nvr-connection-live`, `nvr-less`, `remote-video`, `shared-space-stations`, `wiskey-actions`, `wiskey-camera`, `wiskey-credentials`, `wiskey-embed`, `wiskey-embed-phone`, `wiskey-events`.

An ordinary server: `backup`, `bookmarks`, `bundle-import`, `correlation`, `crop`, `door-tool`, `dxf`, `editor-move`, `event-structure`, `event-windows`, `health`, `live`, `lovelace`,
`map-improvements`, `mobile`, `multiselect`, `multiselect-box`, `plan-skins`, `plan-studio`, `plan-studio-stairs`, `plan-versions`, `route`, `rules`, `search`, `semantic`, `shared-space`,
`signing`, `status-pill`, `stylize-options`, `sync`, `tabs-live`, `video`, `viewer`, `wiskey`, `zone-vertices`, `zones`.

Recorder or home system: `bundle`, `capabilities`, `cases`, `editor`, `event-detail`, `events`, `events-hover`, `frames`, `ha`, `ha-history`, `history-map`, `levels-setting`, `nvr-motion`,
`nvr-notify`, `nvr-record`, `plan-studio-2`, `plan-studio-3`, `plan-studio-4`, `spatial-search`, `speeds`, `storage`, `zones-nvr`.

Frozen: `evidence-bubble-foundation`, `evidence-bubble-lists`, `evidence-bubble-screens`, `evidence-bv1-tiles`, `evidence-material-dials`, `evidence-palettes`, `layout-bubble`,
`layout-bubble-lists`, `layout-bubble-screens`, `layout-material`. Speed: `perf-plan-3d`.

### The most important first
| Subject | Specs | Proposal |
|---|---|---|
| Permissions | `access`, `custom-roles`, `groups-delegation`, `camera-scope`, `kiosk-principal` | in the gate as well, so that they run before a publish. They passed in the night of 31.12. The part of `nvr-record` that hides the control from a person without the permission, with the fake recorder |
| Doors | `wiskey-actions`, `wiskey-credentials`, `wiskey-events`, `wiskey-camera`, `shared-space-stations` | nightly, in the group `wiskey` that the gate has already. They open our own access screens and not the embedded panel, which is the default since 28.9.2026: first see that these screens are still offered |
| Alarm | `notify-live` (alerts, with its fake server), `rules` (alarm rules) | nightly. None of the 105 opens the alarm panel itself; its spec, `evidence-alarm`, has a part with a server that runs in the nightly (4 tests): in the gate as well |

### How
1. Each file runs twice by hand on the test server, in its group. Many were written in September and may be stale. A stale spec is corrected, or goes to `tests/archive` with the name of the spec that covers it. No flag before two green runs.
2. The permissions and the alarm go to the gate. The groups of the nightly use a placeholder that only the job knows (`{data}`), so the engine of the gate has to learn it, or the group gets a seed that does without it.
3. Doors, alerts and rules go to the nightly; after them the 11 that lack a flag, the 18 with a fake server, the 36, and last the 22.
4. The nightly has 45 minutes for this set and uses 16. The important ones run every night. The rest is split in three parts, one a night in turn.
5. No real recorder, home system or door is ever reached: the fake servers refuse to run inside the add-on and use `.test` hosts.

### Decided on 2026-12-31
- For 2.87.1 the five specs of the permissions and the server part of `evidence-alarm` run as a step of their own between the green gate and the publish, on the commit that was gated, and once in the round before the gate. The publish
  script stops without their result. The gate itself is not changed: moving `evidence-alarm` to the fixture lane would end its runs on the other sizes, and the placeholder of point 2 is missing in the engine.
- After 2.87.1: doors, alerts and alarm rules, once it is known that their screens are still in use; and the widening of the rule together with the repair of the seven specs of section 2.
- After that: the rest, in three nights.

### How much time it adds
An estimate, except the seconds in the first line, which are of the night of 31.12. One size, one worker, 4 to 11 seconds a test as in the runs of 31.12.

| What | Added |
|---|---|
| Permissions and the alarm in the gate | about 1 minute of one place (48 s for the seven, 11 s for the alarm), and the start of two servers |
| Doors, alerts and rules in the nightly | 3 to 7 minutes |
| All the rest, about 360 tests | 25 to 65 minutes, so 10 to 20 a night in three parts |

The work itself is larger than the running: every file has to be read, and how many need a repair is not known.

## 2. Seven specs that need the development server and never reach it
They draw the invented building of the meters, which only the development server has. The gate sends a spec there when its header says, in the words it reads, that it needs the Vite dev server, or when it loads a
source file by its address (`DEV_HDR` and `SRC_IMPORT` in `scripts/gate/release_gate.py`). These seven say it in other words, so they run on the build and skip themselves. A skipped test does not make a gate red.

| Spec | In the gate of 2.87.0, on each size |
|---|---|
| `meter-sum-settings-2800` | 6 skipped, none ran |
| `unit-meter-now-fit-2790` | 14 skipped, none ran |
| `unit-meter-settings-pages-2790` | 3 skipped, none ran |
| `unit-meters-a11y-extreme-2790` | 10 skipped, none ran |
| `unit-meters-table-fit-2820` | 6 skipped, none ran |
| `unit-meter-control-pages-2780` | 1 passed, 11 skipped |
| `elec-one-number-2790` | 3 passed and 14 skipped; on the phone 5 and 12. Some of its cases are for one size only |

The same in the nightly runs of 2.83.1 and 2.85.0. Eight other specs with the same condition have the words; they ran, on the desktop size only.

To do:
- First correct what fails there, or the gate turns red: five cases of `unit-meter-control-pages-2780` on the tablet (a wrong test) and one of `meter-sum-settings-2800` on the desktop (the page ends at 925 of 900 pixels, as in 2.86).
- The words in the header of the seven.
- The sizes. A spec of the development server runs on the desktop size only, unless its header names others (`--project=tablet`, `--project=mobile`). Each of the fifteen names the sizes it is for.
- The rule `arx/on-request-spec` also stops a spec that skips itself without the invented building (`data-mockup`) and does not have the words. It is seen to fail on a spec without them.

## 3. The other 41 files that skipped every test in that gate
The rule `arx/on-request-spec` stops a NEW spec that an environment variable switches off and that is in no group; the older ones are in `tests/on-request-known.json`, a list that only gets shorter. It did not
see the seven of section 2, because they ask the page and not a variable. For each file here: a group, or a written reason beside its name in that list, which has names only today.

**Pictures and guides on request, 38 files.** By their conditions they only take pictures. Seven of them run in the nightly set: `evidence-bill-one-word-2810`, `evidence-customer-card-mockup-2780`,
`evidence-customer-resident-view-2810`, `evidence-customer-turnover-2780`, `evidence-customers-2790`, `evidence-page-access-2770`, `report-sticker-2820`. For the others a reason is enough, after a look that no
check hides in them.
`area-honest-count-2540-shots`, `data-rules-2-2550-shots`, `design-literals-2510-shots`, `evidence-bill-one-word-2810`, `evidence-customer-card-mockup-2780`,
`evidence-customer-card-today-2780`, `evidence-customer-resident-view-2810`, `evidence-customer-turnover-2780`, `evidence-customers-2790`, `evidence-diagram-all-2830`,
`evidence-fix-home-maps-2570`, `evidence-fix-maps2-2570`, `evidence-home-account-2530`, `evidence-insights-polish-2331`, `evidence-meters-easy-connect-2780`, `evidence-meters-ratio-2790`,
`evidence-onvif-ui-2500`, `evidence-page-access-2770`, `evidence-presence-round16`, `evidence-virtual-meters-2810`, `evidence-wiskey-relay-inv-2520`, `guide-screenshots`,
`guide-screenshots-live`, `home-next-2500-shots`, `home-v3-p2-shots`, `home-wall-night-2500-shots`, `honest-states-2540-shots`, `live-count-shots`, `lookdev-studio6`,
`medium-rest-2540-shots`, `p8-shoot`, `player-error-text-2530-shots`, `r5-devices-shoot`, `r5-investigate-shoot`, `r5-live-shoot`, `r5-media-energy-shoot`, `r5-security-shoot`,
`report-sticker-2820`.

**Another condition, 3 files.** `dropdown-bubble-specificity` is of a look that is frozen, and has its reason in the code. `page-access-server-2770` runs in the nightly set.
`evidence-system-update-fixture` needs a server of its own and is in no group.

## Accepted when
The permissions and the alarm run in the gate; the seven ran in a gate on the sizes they name; the rule stops a spec without the words; and every file that skips all its tests is in a group or has a written reason.
