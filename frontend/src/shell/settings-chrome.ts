/**
 * ENTRY-DIET-2610: what the shell draws only on the הגדרות pages, as one on-demand chunk - the settings' own navigation column and
 * search (screens/system-nav.ts with its index, screens/system-index.ts, and the ticket words the index carries). The shell loads it
 * through shell/settings-chrome-lazy.ts when a settings page is first drawn; the other areas never fetch it.
 * REVIEW-2610-LOWS (review 2.61 L2): the bridge-key notice line (components/sw-bridge-key-banner.ts) left this chunk for a loader of its
 * own (settings-chrome-lazy.ts `loadBridgeKeyBanner`), so a column that did not load no longer hides the security notice.
 */
import '../screens/system-nav';
