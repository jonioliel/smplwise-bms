import { html, type TemplateResult } from 'lit';
import '../components/sw-state-panel';
import { chunkLoader, reloadPage } from '../components/chunk-loader';
import { tr } from '../i18n/msg/components';

/**
 * ENTRY-DIET-2610: the one loader of the settings chrome (shell/settings-chrome.ts: the settings navigation column), out of the entry
 * chunk. sw-app asks for it when it first draws a הגדרות page - the settings screens are lazy chunks themselves, so the column arrives
 * with them - and draws <system-nav> only once it landed (never upgraded in place). The loader settles (components/chunk-loader.ts):
 * when the chunk did not load (an add-on update under an open tab, a brief offline moment) the column's place shows
 * `settingsNavFailedPanel()` instead of a silent empty column, and the page itself still renders. The shell is not "ready"
 * (data-shell-ready) while the chunk is in flight.
 * REVIEW-2610-LOWS (review 2.61 L1, L2):
 * - while the chunk is in flight the column's place holds `settingsNavSlot()`, an empty box of the column's size, so the page does not
 *   jump when the column lands (L1);
 * - the bridge-key notice line (components/sw-bridge-key-banner.ts) has a loader of its own, so a failed column does not take the
 *   security notice with it (L2);
 * - the failed state's action first asks for the chunk again ("נסו שוב", no page reload - chunk-loader forgets a failure and, given
 *   the `landed` check below, asks for the failed address afresh past the browser's module map), and sw-app
 *   asks again once on the next move into הגדרות while the browser is online; only after a retry failed too (most likely an add-on
 *   update: the old hashed chunk is gone) the action is "רענן את הדף" (L2).
 */
export const loadSettingsChrome = chunkLoader(() => import('./settings-chrome'), 'settings navigation', () => customElements.get('system-nav') !== undefined);

/** REVIEW-2610-LOWS (review 2.61 L2): the bridge-key notice line, a chunk of its own (asked for by sw-app on a הגדרות page). */
export const loadBridgeKeyBanner = chunkLoader(() => import('../components/sw-bridge-key-banner'), 'bridge-key notice', () => customElements.get('sw-bridge-key-banner') !== undefined);

/** Whether a retry of the settings chrome failed again: from then on the failed state offers the page reload. */
let retryFailed = false;

/**
 * REVIEW-2610-LOWS (review 2.61 L2): ask again for whichever settings chrome chunk did not land. Resolves true when nothing was
 * asked or everything asked landed; a failed retry switches the failed state's action to the page reload. Never rejects.
 */
export function retrySettingsChrome(): Promise<boolean> {
  const asks = [loadSettingsChrome, loadBridgeKeyBanner].filter((l) => l.state() === 'failed').map((l) => l());
  return Promise.all(asks).then((landed) => {
    const ok = landed.every(Boolean);
    if (!ok) retryFailed = true;
    return ok;
  });
}

/**
 * The column's place while its chunk is in flight (REVIEW-2610-LOWS L1): an empty, hidden-from-assistive-tech box of the column's
 * width on a wide screen and of the search row's height up to 1100 px (sw-app's `.settings-nav-slot` rules), so nothing shifts when
 * <system-nav> replaces it.
 */
export function settingsNavSlot(compact: boolean): TemplateResult {
  return html`<div class="settings-nav-slot" ?data-compact=${compact} aria-hidden="true" data-settings-nav-slot></div>`;
}

/**
 * The column's failed state (sw-app keeps it at the column's width on a wide screen, a row above the page on a narrow one).
 * `noticeHidden`: the bridge-key notice could not load either and this user is one it is for - the hint says so.
 * `settled`: re-render after a retry settled.
 */
export function settingsNavFailedPanel(noticeHidden: boolean, settled: () => void): TemplateResult {
  const again = !retryFailed;
  const first = again ? tr('ייתכן שהחיבור נקטע לרגע') : tr('רעננו את הדף ונסו שוב');
  const hint = noticeHidden ? `${first}. ${tr('הודעות האבטחה של ההגדרות לא מוצגות עד שהניווט ייטען.')}` : first;
  const retry = (): void => void retrySettingsChrome().then(settled);
  return html`<sw-state-panel compact state="error" class="settings-nav-failed" data-settings-nav-failed heading=${tr('ניווט ההגדרות לא נטען')} hint=${hint} actionLabel=${again ? tr('נסו שוב') : tr('רענן את הדף')} @action=${again ? retry : reloadPage}></sw-state-panel>`;
}
