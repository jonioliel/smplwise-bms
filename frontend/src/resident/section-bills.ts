/**
 * RESIDENT-BILLS-UI-2800: the electricity and water bills in the residents' page - what of them is in the page's first load
 * (docs/changes/RESIDENT-BILLS-UI-2800.md). The card stands on the home screen and at the top of the payments tab; the card and the screens are
 * a part of their own (bills.ts), loaded only once the gate has answered that this person has bills. An installation or a person
 * without bills is answered 404: nothing more is loaded and nothing is drawn.
 * Nothing of the bills is saved for offline use, only that there are some, so that without a connection the page can say why they are missing.
 */
import type { Bills } from './api';
import { h } from './dom';
import { registerHomePart, type SectionCtx } from './registry';
import type { Words } from './text';

const FEATURE = 'bills';

let part: typeof import('./bills') | null = null;
/** whose page asked last, and what came of it */
let owner = '';
let state: 'asked' | 'none' | 'has' | 'failed' = 'none';

const here = (ctx: SectionCtx): string => `${ctx.generation}:${ctx.me.device.id}`;

function ask(ctx: SectionCtx): void {
  owner = here(ctx);
  state = 'asked';
  void ctx.api.get<Bills>('bills').then(async (r) => {
    if (r.ok) part = await import('./bills');
    return r;
  }).then((r) => {
    if (here(ctx) !== owner) return;
    state = r.ok ? 'has' : r.failure.status === 404 ? 'none' : 'failed';
    if (state !== 'failed') ctx.saved.write(FEATURE, r.ok);
    if (r.ok) part!.takeBills(ctx, r.value);
  }).catch(() => {
    if (here(ctx) === owner) state = 'failed';
  }).then(() => ctx.rerender());
}

function said(ctx: SectionCtx, words: Words, action: HTMLElement | null = null): HTMLElement {
  return h('section', { class: 'card', attrs: { 'data-card': FEATURE, 'data-key': FEATURE } }, h('p', null, ctx.t(words)), action);
}

/** The card, or null when there is nothing to say. `tab`: at the top of the payments tab, where a failure is always told. */
export function billsCard(ctx: SectionCtx, tab = false): Node | null {
  if (!ctx.me.features.includes(FEATURE)) return null;
  const own = owner === here(ctx);
  const known = ctx.saved.read<boolean>(FEATURE) === true;
  if (!ctx.online && !(own && state === 'has')) {
    owner = ''; // the next drawing with a connection asks by itself
    return known ? said(ctx, { he: 'חשבונות החשמל והמים מוצגים רק כשיש חיבור.', en: 'Electricity and water bills are shown only with a connection.' }) : null;
  }
  if (!own) ask(ctx);
  if (state === 'has') return part!.drawCard(ctx, tab);
  if (state === 'failed') {
    return tab || known ? said(ctx, { he: 'חשבונות החשמל והמים לא נטענו.', en: 'The electricity and water bills did not load.' },
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'retry' }, on: { click: () => { ask(ctx); ctx.rerender(); } } }, ctx.t({ he: 'לנסות שוב', en: 'Try again' }))) : null;
  }
  return state === 'asked' && known ? said(ctx, { he: 'טוען…', en: 'Loading…' }) : null;
}

/** A bill, the list or the consumption, when one of them is open in the payments tab. */
export function billsScreen(ctx: SectionCtx): Node | null {
  return state === 'has' && owner === here(ctx) ? part!.drawScreen(ctx) : null;
}

/** The payments tab is no longer drawn, or (`ended`) the person is gone. */
export function leaveBills(ended: boolean): void {
  if (ended) {
    owner = '';
    state = 'none';
  }
  part?.leave(ended);
}

registerHomePart({ id: FEATURE, order: 5, feature: FEATURE, render: (ctx) => billsCard(ctx) });
