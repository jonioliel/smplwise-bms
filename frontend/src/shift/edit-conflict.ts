import { html, nothing } from 'lit';
import '../components/sw-button';
import '../components/sw-edit-conflict';
import type { SharedEdit } from '../components/shared-edit';
import type { ConflictChoice } from '../components/sw-edit-conflict';
import { tr } from '../i18n/msg/shift-area';

/** Somebody else saved while the form was open, and there is something to say about it. */
export const hasNews = <T, F extends string>(edit: SharedEdit<T, F> | null): boolean => !!edit && (edit.theirs.length > 0 || edit.both.length > 0);

/**
 * What somebody else changed, and the choice where both changed the same (LOST-EDITS-2820). `alone`: on a phone it stands in place of the form, which
 * has no room for both without scrolling; the form is back after the last choice, or after "continue" when something only has to be known.
 */
export function newsView<T, F extends string>(edit: SharedEdit<T, F>, o: { labels: Readonly<Record<F, string>>; say: (f: F, form: T) => string; busy: boolean; alone?: boolean; changed: () => void }) {
  const { labels, say } = o;
  return html`<sw-edit-conflict class="all" ?disabled=${o.busy} .theirs=${edit.theirs.map((f) => ({ label: labels[f], now: say(f, edit.base) }))}
      .both=${edit.both.map((f) => ({ key: f, label: labels[f], mine: say(f, edit.mine), now: say(f, edit.base) }))}
      @choose=${(e: CustomEvent<ConflictChoice>) => { edit.choose(e.detail.key as F, e.detail.whose); o.changed(); }}></sw-edit-conflict>
    ${o.alone && !edit.both.length ? html`<div><sw-button data-go-on @click=${() => { edit.theirs = []; o.changed(); }}>${tr('המשך')}</sw-button></div>` : nothing}`;
}
