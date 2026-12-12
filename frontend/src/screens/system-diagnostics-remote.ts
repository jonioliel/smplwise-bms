/**
 * CR-DIAG-TABS-2440 (review 06:BUNDLE-2): the one-tab cards of הגדרות › גישה מרחוק.
 * <system-diagnostics> fetches this module when the tab is first opened (TAB_CHUNKS there) and draws the tab only once it landed.
 * Imports only. SETTINGS-SPLIT-2640: the tab's rows come with this chunk too (./system-diagnostics-remote-view, the last import); its
 * state, loaders and save stay in screens/system-diagnostics.ts.
 */
import '../components/sw-remote-sessions';
import '../components/sw-csp-reports';
import './system-app-signin'; // release/2380-train: the phone app's two sign-in switches (auth/app/settings), system administrators
import './system-video-conn-test'; // owner 2026-10-01: הגדרות › גישה מרחוק › בדיקת חיבור וידאו
import './system-diagnostics-remote-view'; // SETTINGS-SPLIT-2640: the tab's rows (SystemDiagnostics.tabViews)
