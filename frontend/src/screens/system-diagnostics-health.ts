/**
 * CR-DIAG-TABS-2440 (review 06:BUNDLE-2): the one-tab cards of הגדרות › בריאות ועבודות.
 * <system-diagnostics> fetches this module when the tab is first opened (TAB_CHUNKS there) and draws the tab only once it landed.
 * Imports only. SETTINGS-SPLIT-2640: the tab's rows come with this chunk too (./system-diagnostics-health-view, the last import); its
 * state, loaders and save stay in screens/system-diagnostics.ts.
 */
import '../components/recorder-health-panel'; // CR-026: per-recorder health cards and thresholds (בריאות ועבודות)
import '../components/camera-image-health-settings'; // CAMHEALTH091: the camera picture check (off by default), its thresholds and recipients
import '../components/recording-proof-settings'; // RECORDING-PROOF-2640: the nightly recording proof, its targets and recipients
import '../components/self-heal-panel'; // SELF-HEAL-2660: a camera that dropped off is restarted by the system (off by default), its limits and history
import '../components/health-log-export'; // CR-FE-LOGEXPORT-TARIFF-EN-2440 (T033): the redacted log export, with consent
import '../components/module-health-panel'; // MODULE-HEALTH-2610: health by module, start-up times, the home system components (system.configure)
import './system-diagnostics-health-view'; // SETTINGS-SPLIT-2640: the tab's rows (SystemDiagnostics.tabViews)
