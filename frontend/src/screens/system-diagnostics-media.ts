/**
 * CR-DIAG-TABS-2440 (review 06:BUNDLE-2): the one-tab cards of הגדרות › וידאו ומדיה.
 * <system-diagnostics> fetches this module when the tab is first opened (TAB_CHUNKS there) and draws the tab only once it landed.
 * Imports only. SETTINGS-SPLIT-2640: the tab's rows come with this chunk too (./system-diagnostics-media-view, the last import); its
 * state, loaders and save stay in screens/system-diagnostics.ts.
 */
import '../components/sw-search-access';
import './system-timeline-colors'; // owner 2026-10-01: הגדרות › וידאו ומדיה › צבעי ציר הזמן
import '../components/sw-video-service-picker';
import '../components/sw-webrtc-reach'; // WEBRTC-REACH-2590: "WebRTC מחוץ לאתר" inside the video service card
import './system-diagnostics-media-view'; // SETTINGS-SPLIT-2640: the tab's rows (SystemDiagnostics.tabViews)
