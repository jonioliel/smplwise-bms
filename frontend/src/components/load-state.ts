import { html, type TemplateResult } from 'lit';
import { ApiError, describeError } from '../api/client';
import { tr } from '../i18n/msg/components';
import { shownOf, valueOf, type Load } from './load-state-logic';
import './sw-state-panel';

// LOAD-FAILED-2820: the one picture of a read (load-state-logic.ts keeps its three ends apart); the look is sw-state-panel's.

export { LOADING, readLoad, shownOf, valueOf, type Load } from './load-state-logic';

export interface FailedOptions {
  retry: () => unknown;
  /** What did not load ("the bills did not load"). Unset: "not loaded". */
  heading?: string;
  error?: unknown;
  /** Inside a card, centred, in place of the one-line row. */
  bare?: boolean;
}

/** "Not loaded · try again". A refusal (403) shows the lock without the button, and a part that was closed to this person its own words (sw-state-panel). */
export function loadFailed(o: FailedOptions): TemplateResult {
  const refused = o.error instanceof ApiError && o.error.status === 403;
  return html`<sw-state-panel data-load-failed state="error" quiet ?compact=${!o.bare} ?bare=${!!o.bare} .forbidden=${refused} heading=${o.heading ?? tr('לא נטען')}
    hint=${o.error === undefined ? '' : describeError(o.error)} actionLabel=${tr('לנסות שוב')} @action=${(e: Event) => { e.stopPropagation(); void o.retry(); }}></sw-state-panel>`;
}

export interface LoadViewOptions<T> extends Omit<FailedOptions, 'error'> {
  ready: (value: T) => unknown;
  /** Shown only after a read that came and holds nothing. */
  empty: () => unknown;
  /** Unset: an array without items. */
  isEmpty?: (value: T) => boolean;
  loading?: () => unknown;
}

/** A read on the screen. A failed read with an older value shows the row, and under it what did come before. */
export function loadView<T>(l: Load<T>, o: LoadViewOptions<T>): TemplateResult {
  const shown = shownOf(l, o.isEmpty);
  const failed = () => loadFailed({ retry: o.retry, heading: o.heading, bare: o.bare, error: l.at === 'failed' ? l.error : undefined });
  switch (shown) {
    case 'loading': return html`${o.loading ? o.loading() : html`<sw-state-panel state="loading" ?compact=${!o.bare} ?bare=${!!o.bare}></sw-state-panel>`}`;
    case 'empty': return html`${o.empty()}`;
    case 'failed': return failed();
    case 'stale': return html`${failed()}${o.ready(valueOf(l) as T)}`;
    default: return html`${o.ready(valueOf(l) as T)}`;
  }
}
