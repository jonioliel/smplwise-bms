/**
 * TENANTS-PAGE-2690: home - the greeting, the page's own cards (the update offered by the app, "a new phone was connected to your number",
 * the WhatsApp consent question asked once after the first sign-in) and the home parts of later rows (row MSG: the messages feed). Until
 * a row adds a feed, home says where messages will appear.
 */
import type { Result } from './api';
import { h, icon, ICONS } from './dom';
import { writeRefusal } from './flow';
import { documentsScreen, leaveDocuments } from './section-documents'; // DOCUMENTS-APP-2820
import { partsFor, registerHomePart, registerSection, type SectionCtx } from './registry';
import { WORDS, text, type Key } from './text';

/** Home parts of the page itself sit before 10; a part from 10 on is content (a feed) and replaces the empty state. */
const CONTENT_FROM = 10;

const say = (ctx: SectionCtx, key: Key, vars?: Record<string, string | number>) => text(ctx.lang, key, vars);

function card(name: string, ic: string, title: string, body: string, ...actions: HTMLElement[]): HTMLElement {
  return h('section', { class: `card ${name}`, attrs: { 'data-card': name, 'data-key': name } },
    h('div', { class: 'card-head' }, icon(ic), h('h2', null, title)),
    h('p', null, body),
    actions.length ? h('div', { class: 'actions' }, ...actions) : null);
}

/** A write from a card: while it runs the buttons wait; a failure is said in the card (the connection, the hourly limit, the server).
 * RESIDENT-FRAME-REDRAW-2760: the card is the one on the page, the pressed button's (a drawing in place keeps it). */
function act(ctx: SectionCtx, e: Event, run: () => Promise<Result<unknown>>): void {
  const box = (e.currentTarget as Element).closest('[data-card]') as HTMLElement;
  for (const b of Array.from(box.querySelectorAll('button'))) b.disabled = true;
  void run().then(async (r) => {
    if (r.ok) return ctx.refreshMe();
    const why = writeRefusal(r.failure);
    box.querySelector('[data-role="refusal"]')?.remove();
    box.append(h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'refusal' } }, say(ctx, why.key, why.vars)));
    for (const b of Array.from(box.querySelectorAll('button'))) b.disabled = false;
  });
}

function offlineHint(ctx: SectionCtx): HTMLElement | null {
  return ctx.online ? null : h('p', { class: 'hint' }, say(ctx, 'needsConnection'));
}

registerHomePart({
  id: 'update',
  order: 1,
  feature: null,
  render: (ctx) => ctx.update && !ctx.update.required
    ? card('update', ICONS.download, say(ctx, 'updateTitle'), say(ctx, 'updateBody', { version: ctx.update.version }),
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'update' }, on: { click: () => ctx.installUpdate() } }, say(ctx, 'updateAction')))
    : null,
});

registerHomePart({
  id: 'new-device',
  order: 2,
  feature: null,
  render: (ctx) => {
    if (!(ctx.me.new_devices > 0)) return null;
    const box = card('new-device', ICONS.phone, say(ctx, 'newDeviceTitle'), say(ctx, 'newDeviceBody'));
    const actions = h('div', { class: 'actions' },
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'seen', disabled: !ctx.online }, on: { click: (e) => act(ctx, e, () => ctx.api.send('POST', 'devices/seen')) } }, say(ctx, 'newDeviceSeen')),
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'show-phones' }, on: { click: () => { showPhonesNext(); ctx.go('settings'); } } }, say(ctx, 'phonesTitle')));
    box.append(actions);
    const hint = offlineHint(ctx);
    if (hint) box.append(hint);
    return box;
  },
});

registerHomePart({
  id: 'consent',
  order: 3,
  feature: null,
  render: (ctx) => {
    if (!ctx.me.consent.asked || ctx.me.consent_editable === false) return null; // the gate says the building records consent itself
    const box = card('consent', ICONS.chat, say(ctx, 'consentTitle'), say(ctx, 'consentBody'));
    const answer = (a: 'yes' | 'no') => (e: Event) => act(ctx, e, () => ctx.api.send('POST', 'consent', { answer: a }));
    box.append(h('div', { class: 'actions' },
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'consent-yes', disabled: !ctx.online }, on: { click: answer('yes') } }, say(ctx, 'consentYes')),
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'consent-no', disabled: !ctx.online }, on: { click: answer('no') } }, say(ctx, 'consentNo'))));
    const hint = offlineHint(ctx);
    if (hint) box.append(hint);
    return box;
  },
});

// TENANTS-PRIVACY-ON-BEHALF (owner M1): the residents' page's own notice of a request the management recorded on this person's behalf
registerHomePart({
  id: 'privacy-behalf',
  order: 4,
  feature: 'privacy',
  render: (ctx) => ctx.me.privacy_behalf
    ? card('privacy-behalf', ICONS.shield, say(ctx, 'behalfTitle'), say(ctx, 'behalfBody'),
      h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'privacy-behalf-open' }, on: { click: () => ctx.go('settings') } }, say(ctx, 'behalfAction')))
    : null,
});

/** "My phones" from the new-phone card opens the settings on that list (section-settings reads it once). */
let phonesNext = false;
function showPhonesNext(): void {
  phonesNext = true;
}
export function takePhonesNext(): boolean {
  const v = phonesNext;
  phonesNext = false;
  return v;
}

registerSection({
  id: 'home',
  order: 0,
  feature: null,
  label: WORDS.tabHome,
  icon: ICONS.home,
  leave: leaveDocuments,
  render: (ctx) => {
    const doc = documentsScreen(ctx); // DOCUMENTS-APP-2820: an open document stands in place of home (no tab of its own)
    if (doc) return doc;
    const first = (ctx.me.cards[0]?.name ?? '').trim().split(/\s+/)[0] ?? '';
    const parts = partsFor(ctx.me);
    const nodes: Node[] = [];
    let content = false;
    for (const p of parts) {
      let node: Node | null = null;
      try {
        node = p.render(ctx);
      } catch {
        node = null; // one broken part never takes home down
      }
      if (node) {
        nodes.push(node);
        if (p.order >= CONTENT_FROM) content = true;
      }
    }
    return h('div', { class: 'section home', attrs: { 'data-screen': 'home' } },
      first ? h('p', { class: 'hello' }, say(ctx, 'homeHello', { name: first })) : null,
      ...nodes,
      content ? null : h('div', { class: 'empty' }, icon(ICONS.inbox, 'ic big'), h('h2', null, say(ctx, 'homeEmptyTitle')), h('p', null, say(ctx, 'homeEmptyBody'))));
  },
});
