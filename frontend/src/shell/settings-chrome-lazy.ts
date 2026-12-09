import { html, type TemplateResult } from 'lit';
import '../components/sw-state-panel';
import { chunkLoader, reloadPage } from '../components/chunk-loader';
import { tr } from '../i18n/msg/components';

/**
 * ENTRY-DIET-2610: the one loader of the settings chrome (shell/settings-chrome.ts: the settings navigation column and the bridge-key
 * notice line), out of the entry chunk. sw-app asks for it when it first draws a הגדרות page - the settings screens are lazy chunks
 * themselves, so the column arrives with them - and draws <system-nav> / <sw-bridge-key-banner> only once it landed (never upgraded in
 * place). The loader settles (components/chunk-loader.ts): when the chunk did not load (an add-on update under an open tab, a brief
 * offline moment) the column's place shows `settingsNavFailedPanel()` with "רענן את הדף" instead of a silent empty column, and the page
 * itself still renders. The shell is not "ready" (data-shell-ready) while the chunk is in flight.
 */
export const loadSettingsChrome = chunkLoader(() => import('./settings-chrome'), 'settings navigation');

/** The column's failed state (sw-app keeps it at the column's width on a wide screen, a row above the page on a narrow one). */
export function settingsNavFailedPanel(): TemplateResult {
  return html`<sw-state-panel compact state="error" class="settings-nav-failed" data-settings-nav-failed heading=${tr('ניווט ההגדרות לא נטען')} hint=${tr('רעננו את הדף ונסו שוב')} actionLabel=${tr('רענן את הדף')} @action=${reloadPage}></sw-state-panel>`;
}
