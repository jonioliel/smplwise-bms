/**
 * CR-DIAG-TABS-2440 (review 06:BUNDLE-2): the one-tab cards of הגדרות › מפה.
 * <system-diagnostics> fetches this module when the tab is first opened (TAB_CHUNKS there) and draws the tab only once it landed.
 * Imports only. SETTINGS-SPLIT-2640: the tab's rows come with this chunk too (./system-diagnostics-map-view, the last import); its
 * state, loaders and save stay in screens/system-diagnostics.ts.
 */
import './system-plan-view'; // CR-029 ST7 UI: הגדרות › מפה › תצוגה ריאליסטית (plan.view, the person's own dials, the site location)
import './plan-area-links-admin';
import './system-diagnostics-map-view'; // SETTINGS-SPLIT-2640: the tab's rows (SystemDiagnostics.tabViews)
