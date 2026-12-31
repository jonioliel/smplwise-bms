# SPECS-SKIP-SILENT-2880 - no page spec skips itself in the gate without a written reason

Found on 2026-12-31 in the logs of the full gate of 2.87.0. For the version after 2.87.1. Nothing of the gate and no spec is changed by this document.

## Seven specs that need the development server and never reach it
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
- A static check that stops a spec which skips itself without the invented building (`data-mockup`) and does not have the words. It is seen to fail on a spec without them.

## The other 146 files that skipped every test in that gate
Sorted by the condition that is written in each file, not yet read one by one. For each: a written reason in one list that the gate reads, or a run. A file that is in neither stops the gate.

**A live server with data (`SW_LIVE`), 105 files.** To find out: which of them the fixture lane can run, and which are covered by a newer spec and can be retired.
`evidence-access`, `evidence-area-cams-paging-2600`, `evidence-area-card-library`, `evidence-area-nav`, `evidence-area-redesign`, `evidence-backup`, `evidence-bookmarks`,
`evidence-bubble-foundation`, `evidence-bubble-lists`, `evidence-bubble-screens`, `evidence-bundle`, `evidence-bundle-import`, `evidence-bv1-tiles`, `evidence-camera-scope`,
`evidence-camsuggest-live`, `evidence-capabilities`, `evidence-cases`, `evidence-correlation`, `evidence-crop`, `evidence-custom-roles`, `evidence-device-activity-live`, `evidence-devices`,
`evidence-devices-tiles`, `evidence-door-tool`, `evidence-dxf`, `evidence-editor`, `evidence-editor-move`, `evidence-event-detail`, `evidence-event-structure`, `evidence-event-windows`,
`evidence-events`, `evidence-events-hover`, `evidence-frames`, `evidence-groups-delegation`, `evidence-ha`, `evidence-ha-history`, `evidence-health`, `evidence-history-map`,
`evidence-home-polish`, `evidence-hud-opaque-live`, `evidence-kiosk`, `evidence-kiosk-principal`, `evidence-lat1-instant-toggle`, `evidence-levels-setting`, `evidence-live`,
`evidence-lovelace`, `evidence-map-improvements`, `evidence-material-dials`, `evidence-media-live`, `evidence-mobile`, `evidence-multi-nvr-live`, `evidence-multiselect`,
`evidence-multiselect-box`, `evidence-notify-live`, `evidence-nvr-cameras-fixture`, `evidence-nvr-connection-live`, `evidence-nvr-less`, `evidence-nvr-motion`, `evidence-nvr-notify`,
`evidence-nvr-record`, `evidence-palettes`, `evidence-plan-glass`, `evidence-plan-glass-entity`, `evidence-plan-package`, `evidence-plan-skins`, `evidence-plan-studio`,
`evidence-plan-studio-2`, `evidence-plan-studio-3`, `evidence-plan-studio-4`, `evidence-plan-studio-stairs`, `evidence-plan-versions`, `evidence-presence-2280-layout`,
`evidence-remote-video`, `evidence-review-fixes`, `evidence-route`, `evidence-rules`, `evidence-search`, `evidence-semantic`, `evidence-shared-space`, `evidence-shared-space-stations`,
`evidence-signing`, `evidence-spatial-search`, `evidence-speeds`, `evidence-status-pill`, `evidence-storage`, `evidence-stylize-options`, `evidence-sync`, `evidence-tabs-live`,
`evidence-video`, `evidence-viewer`, `evidence-wiskey`, `evidence-wiskey-actions`, `evidence-wiskey-camera`, `evidence-wiskey-credentials`, `evidence-wiskey-embed`,
`evidence-wiskey-embed-phone`, `evidence-wiskey-events`, `evidence-zone-vertices`, `evidence-zones`, `evidence-zones-nvr`, `layout-bubble`, `layout-bubble-lists`, `layout-bubble-screens`,
`layout-material`, `perf-plan-3d`.

**Pictures and guides on request, 38 files.** By their conditions they only take pictures. A reason is enough, after a look that no check hides in them.
`area-honest-count-2540-shots`, `data-rules-2-2550-shots`, `design-literals-2510-shots`, `evidence-bill-one-word-2810`, `evidence-customer-card-mockup-2780`,
`evidence-customer-card-today-2780`, `evidence-customer-resident-view-2810`, `evidence-customer-turnover-2780`, `evidence-customers-2790`, `evidence-diagram-all-2830`,
`evidence-fix-home-maps-2570`, `evidence-fix-maps2-2570`, `evidence-home-account-2530`, `evidence-insights-polish-2331`, `evidence-meters-easy-connect-2780`, `evidence-meters-ratio-2790`,
`evidence-onvif-ui-2500`, `evidence-page-access-2770`, `evidence-presence-round16`, `evidence-virtual-meters-2810`, `evidence-wiskey-relay-inv-2520`, `guide-screenshots`,
`guide-screenshots-live`, `home-next-2500-shots`, `home-v3-p2-shots`, `home-wall-night-2500-shots`, `honest-states-2540-shots`, `live-count-shots`, `lookdev-studio6`,
`medium-rest-2540-shots`, `p8-shoot`, `player-error-text-2530-shots`, `r5-devices-shoot`, `r5-investigate-shoot`, `r5-live-shoot`, `r5-media-energy-shoot`, `r5-security-shoot`,
`report-sticker-2820`.

**Another condition, 3 files.** `dropdown-bubble-specificity` is of a look that is frozen, and has its reason in the code. `evidence-system-update-fixture` and `page-access-server-2770` need a server of their own.

## Accepted when
The seven ran in a gate on the sizes they name; the check stops a spec without the words; every file that skips all its tests has a written reason in the list, and a new one without a reason stops the gate.
