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
 * REVIEW-2610-LOWS (review 2.61 L1, L2; branch review 2620 M1, M2, L1, L2):
 * - on the first load the column's place holds `settingsNavSlot()`, an empty box of the column's size (the design tokens the column
 *   reads), so the page does not jump when the column lands;
 * - the bridge-key notice line (components/sw-bridge-key-banner.ts) has a loader and a failed line of its own
 *   (`bridgeKeyNoticeFailedLine()`, for the users the line is for), so neither chunk hides the other's failure;
 * - a failed state's action first asks for its chunk again ("נסו שוב", no page reload; chunk-loader asks for the failed file afresh,
 *   past the browser's module map). Only after that press failed too the action is "רענן את הדף" - which is also the only way back when
 *   a DEPENDENCY of the chunk failed (the browser keeps it failed) or after an add-on update (the old hashed chunk is gone);
 * - sw-app asks again by itself on a move into / within הגדרות while online, but only until one retry failed (`retryOnRoute()`): a
 *   failed automatic retry never changes the button, and no request is repeated on every navigation;
 * - while a retry after a failure is in flight the failed state stays drawn (not the first-load box), so nothing jumps back and forth.
 */
export const loadSettingsChrome = chunkLoader(() => import('./settings-chrome'), 'settings navigation', () => customElements.get('system-nav') !== undefined);

/** REVIEW-2610-LOWS (review 2.61 L2): the bridge-key notice line, a chunk of its own (asked for by sw-app only for the users it is for). */
export const loadBridgeKeyBanner = chunkLoader(() => import('../components/sw-bridge-key-banner'), 'bridge-key notice', () => customElements.get('sw-bridge-key-banner') !== undefined);

type Loader = typeof loadSettingsChrome;

/** Per loader: a retry is in flight; the user's "נסו שוב" failed (the action becomes the reload); any retry failed (no more automatic ones). */
interface Retry {
  retrying: boolean;
  pressFailed: boolean;
  anyFailed: boolean;
}

const NAV: Retry = { retrying: false, pressFailed: false, anyFailed: false };
const NOTICE: Retry = { retrying: false, pressFailed: false, anyFailed: false };

function retry(load: Loader, r: Retry, pressed: boolean): Promise<boolean> {
  if (load.state() !== 'failed') return Promise.resolve(load.state() === 'ok');
  r.retrying = true;
  return load().then((ok) => {
    r.retrying = false;
    if (!ok) {
      r.anyFailed = true;
      if (pressed) r.pressFailed = true;
    }
    return ok;
  });
}

/**
 * The route-change retry (sw-app, on a move into / within הגדרות while online): asks again for each failed chunk whose retries have
 * not failed yet; null when there is nothing to ask (no re-render needed). Never changes a failed state's button.
 */
export function retryOnRoute(): Promise<unknown> | null {
  const pairs: [Loader, Retry][] = [
    [loadSettingsChrome, NAV],
    [loadBridgeKeyBanner, NOTICE],
  ];
  const asks = pairs.filter(([load, r]) => load.state() === 'failed' && !r.anyFailed).map(([load, r]) => retry(load, r, false));
  return asks.length ? Promise.all(asks) : null;
}

/** The column's first-load box: empty, hidden from assistive technology, the column's size (sw-app's `.settings-nav-slot` rules). */
export function settingsNavSlot(compact: boolean): TemplateResult {
  return html`<div class="settings-nav-slot" ?data-compact=${compact} aria-hidden="true" data-settings-nav-slot></div>`;
}

/** Whether the column's place shows its failed state: the chunk failed, or a retry after a failure is in flight (never the box then). */
export function settingsNavFailed(): boolean {
  return loadSettingsChrome.state() === 'failed' || NAV.retrying;
}

/** Whether the notice line's place shows its failed line (as for the column). */
export function bridgeKeyNoticeFailed(): boolean {
  return loadBridgeKeyBanner.state() === 'failed' || NOTICE.retrying;
}

function failedPanel(r: Retry, load: Loader, settled: () => void, notice: boolean, heading: string, hint: string): TemplateResult {
  const again = !r.pressFailed;
  const press = (): void => {
    if (r.retrying) return; // one retry at a time; the state stays drawn meanwhile
    void retry(load, r, true).then(settled);
    settled();
  };
  return html`<sw-state-panel compact state="error" class=${notice ? 'bridge-key-failed' : 'settings-nav-failed'} ?data-settings-nav-failed=${!notice}
    ?data-bridge-key-failed=${notice} heading=${heading} hint=${again ? hint : tr('רעננו את הדף ונסו שוב')}
    actionLabel=${again ? tr('נסו שוב') : tr('רענן את הדף')} @action=${again ? press : reloadPage}></sw-state-panel>`;
}

/** The column's failed state (sw-app keeps it at the column's width on a wide screen, a row above the page on a narrow one). `settled`: re-render. */
export function settingsNavFailedPanel(settled: () => void): TemplateResult {
  return failedPanel(NAV, loadSettingsChrome, settled, false, tr('ניווט ההגדרות לא נטען'), tr('ייתכן שהחיבור נקטע לרגע'));
}

/**
 * Branch review 2620 M1, L6: the notice line's own failed line, in the line's place, for the users the line is for only (sw-app
 * decides). Whether a notice is open is not known without the chunk, so the hint says there may be one.
 */
export function bridgeKeyNoticeFailedLine(settled: () => void): TemplateResult {
  return failedPanel(NOTICE, loadBridgeKeyBanner, settled, true, tr('בדיקת הודעות האבטחה לא נטענה'), tr('ייתכן שיש הודעת אבטחה פתוחה על מפתח הגשר'));
}
