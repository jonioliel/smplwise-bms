import { html, type TemplateResult } from 'lit';
import './sw-state-panel';
import { chunkLoader, reloadPage } from './chunk-loader';
import { tr } from '../i18n/msg/components';

/**
 * REVIEW-2600C-FIXES (review 2600c M2): the one loader of "איך מגדירים?" (components/recorder-push-help.ts, a chunk of its own) for its
 * three hosts - the recorder health card, the push target panel (nvr-push-setup) and the connection form's "אירועים" field. Before, each
 * host imported the chunk with no failure path: after an add-on update under an open tab (the old chunk is gone) or a brief offline
 * moment the press did nothing and left an unhandled rejection - on the very screen a technician uses while fixing missing alarms. Now
 * the press settles: the dialog opens, or the host shows `pushHelpFailedPanel()` with "רענן את הדף".
 */
export const loadPushHelp = chunkLoader(() => import('./recorder-push-help'), 'recorder push help');

/** The short failed line a host draws where the dialog did not open. */
export function pushHelpFailedPanel(): TemplateResult {
  return html`<sw-state-panel compact state="error" data-push-help-failed heading=${tr('ההסבר לא נטען')} hint=${tr('רעננו את הדף ונסו שוב')} actionLabel=${tr('רענן את הדף')} @action=${reloadPage}></sw-state-panel>`;
}
