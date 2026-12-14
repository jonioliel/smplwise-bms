/**
 * CR-DIAG-TABS-2440 (review 06:BUNDLE-2): the one-tab cards of הגדרות › גיבוי ושחזור.
 * <system-diagnostics> fetches this module when the tab is first opened (TAB_CHUNKS there) and draws the tab only once it landed.
 * Imports only. SETTINGS-SPLIT-2640: the tab's rows come with this chunk too (./system-diagnostics-backup-view, the last import); its
 * state, loaders and save stay in screens/system-diagnostics.ts.
 */
import '../components/sw-offbox-backup'; // DATASTORE-295 phase 2: off-box copies, encryption key, restore drill
import '../components/sw-legacy-import'; // LEGACY-IMPORT-UI-2550 (T070): the import from the legacy NVR add-on (dry run, apply)
import './system-diagnostics-backup-view'; // SETTINGS-SPLIT-2640: the tab's rows (SystemDiagnostics.tabViews)
