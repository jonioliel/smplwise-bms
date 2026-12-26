/** CUSTOMER-CARD-2780: where a customer is today, in one line, from the server's places (the list keeps the first three and counts the rest). */
import type { CustomerPlace } from '../api/generated/wire-customer-parts';
import { html, type TemplateResult } from 'lit';
import { tr } from '../i18n/msg/customer-card';
import { placeText } from './words';

export function placesText(places: readonly CustomerPlace[]): string {
  const names = places.slice(0, 3).map(placeText).join(', ');
  return places.length > 3 ? tr('{a} ועוד {n}', { a: names, n: places.length - 3 }) : names;
}

/** CUSTOMER-ROLE-BUILDING-2810: in the form of a customer, in the place of the notes, for whoever keeps only a part of his buildings. */
export const notesHidden = (): TemplateResult => html`<p class="mut wide" style="margin:0" data-notes-hidden>${tr('יש הערות. רק מי שמנהל את כל הבניינים של הלקוח רואה אותן.')}</p>`;
