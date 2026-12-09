/**
 * ENTRY-DIET-2610: what the shell draws only on the הגדרות pages, as one on-demand chunk - the settings' own navigation column and
 * search (screens/system-nav.ts with its index, screens/system-index.ts, and the ticket words the index carries) and the bridge-key
 * notice line (components/sw-bridge-key-banner.ts). The shell loads it through shell/settings-chrome-lazy.ts when a settings page is
 * first drawn; the other areas never fetch it.
 */
import '../screens/system-nav';
import '../components/sw-bridge-key-banner';
