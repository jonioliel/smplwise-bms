/**
 * DOCS-ONBOARDING-2530 (T071): the one-tab cards of הגדרות › תמיכה - the redacted log export (T033), the same card as on
 * בריאות ועבודות. <system-diagnostics> fetches this module when the tab is first opened (TAB_CHUNKS there).
 * Imports only. SETTINGS-SPLIT-2640: the tab's rows come with this chunk too (./system-diagnostics-support-view, the last import); its
 * state, loaders and save stay in screens/system-diagnostics.ts.
 */
import '../components/health-log-export'; // T033: the redacted log export, with consent
import './system-diagnostics-support-view'; // SETTINGS-SPLIT-2640: the tab's rows (SystemDiagnostics.tabViews)
