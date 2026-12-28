/**
 * ENTRY-BUDGET-2830: the sections of the user menu's "החשבון שלי" that nobody sees before that level is opened, as one chunk: the interface
 * language, the video transport, the WisKey start choices, the sign-ins and the native device card. sw-user-menu.ts fetches it when the level
 * opens and draws a section once it landed. Kept out of the entry chunk by scripts/lazy-tags-check.mjs (NOT_IN_ENTRY).
 */
import './sw-lang-prefs';
import './sw-video-prefs';
import './sw-wiskey-prefs';
import '../components/sw-remote-sessions';
import '../components/sw-native-device-card';
