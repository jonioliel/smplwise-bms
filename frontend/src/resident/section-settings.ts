/**
 * TENANTS-PAGE-2690: settings - my details, WhatsApp consent (the switch; the question itself is a home card), language, my phones (the
 * phones paired to my number, any other one can be disconnected with a second press) and sign out (second press). Always the last tab.
 * Row PRIVACY adds "my data" here later (a copy / erasure request) as its own part.
 */
import type { Device, Result } from './api';
import { h, icon, ICONS, twoStep } from './dom';
import { registerSection, type SectionCtx } from './registry';
import { takePhonesNext } from './section-home';
import { LANG_SELF, LANGS, WORDS, dateText, text, type Key } from './text';

type View = 'main' | 'phones';
let view: View = 'main';
let devices: Device[] | null = null;
let devicesError: Key | null = null;
let consentManaged = false;
let busy = false;

const say = (ctx: SectionCtx, key: Key, vars?: Record<string, string | number>) => text(ctx.lang, key, vars);

function part(name: string, ic: string, title: string, ...body: Array<Node | null>): HTMLElement {
  return h('section', { class: 'card part', attrs: { 'data-part': name } }, h('div', { class: 'card-head' }, icon(ic), h('h2', null, title)), ...body);
}

function loadDevices(ctx: SectionCtx): void {
  devices = null;
  devicesError = null;
  void ctx.api.get<{ devices: Device[] }>('devices').then((r) => {
    if (r.ok) devices = Array.isArray(r.value.devices) ? r.value.devices : [];
    else devicesError = r.failure.offline ? 'noConnection' : 'failedAction';
    ctx.rerender();
  });
}

function setConsent(ctx: SectionCtx, answer: 'yes' | 'no'): void {
  if (busy) return;
  busy = true;
  ctx.rerender();
  void ctx.api.send<unknown>('POST', 'consent', { answer }).then(async (r: Result<unknown>) => {
    busy = false;
    if (!r.ok && r.failure.status === 404) consentManaged = true; // the building records consent itself (no question in the app)
    await ctx.refreshMe();
  });
}

function consentPart(ctx: SectionCtx): HTMLElement {
  const answer = ctx.me.consent.answer;
  const on = answer === 'yes';
  const state = answer === 'yes' ? 'consentOn' : answer === 'no' ? 'consentOff' : 'consentUnset';
  const control = consentManaged
    ? h('p', { class: 'hint' }, say(ctx, 'consentManaged'))
    : h('button', {
      class: 'switch-row', attrs: { type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'data-action': 'consent-switch', disabled: busy || !ctx.online },
      on: { click: () => setConsent(ctx, on ? 'no' : 'yes') },
    }, h('span', { class: 'grow' }, say(ctx, 'consentSwitch')), h('span', { class: 'switch', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'knob' })));
  return part('consent', ICONS.chat, say(ctx, 'consentTitle'),
    h('p', { class: 'state' }, say(ctx, state)),
    control,
    ctx.online ? null : h('p', { class: 'hint' }, say(ctx, 'needsConnection')));
}

function mainView(ctx: SectionCtx): HTMLElement {
  const details = part('details', ICONS.user, say(ctx, 'detailsTitle'),
    h('ul', { class: 'facts' }, ...ctx.me.cards.map((c) => h('li', null, h('b', null, c.name), h('span', null, `${c.building} · ${say(ctx, 'unitLine', { unit: c.unit })}`)))));
  const language = part('language', ICONS.globe, say(ctx, 'languageTitle'),
    h('div', { class: 'seg wide', attrs: { role: 'group', 'aria-label': say(ctx, 'languageTitle') } },
      ...LANGS.map((l) => h('button', {
        class: 'seg-btn', attrs: { type: 'button', lang: l, 'aria-pressed': l === ctx.lang ? 'true' : 'false', 'data-action': `lang-${l}` },
        on: { click: () => ctx.setLang(l) },
      }, LANG_SELF[l]))));
  const phones = part('phones', ICONS.phone, say(ctx, 'phonesTitle'),
    h('p', null, say(ctx, 'phonesLead')),
    h('button', {
      class: 'btn soft', attrs: { type: 'button', 'data-action': 'phones', disabled: !ctx.online },
      on: { click: () => { view = 'phones'; loadDevices(ctx); ctx.rerender(); } },
    }, say(ctx, 'phonesTitle')));
  const signout = part('signout', ICONS.out, say(ctx, 'signoutTitle'),
    h('p', null, say(ctx, 'signoutBody')),
    ctx.online
      ? twoStep({
        label: say(ctx, 'signoutTitle'), confirm: say(ctx, 'signoutConfirm'), cancel: say(ctx, 'cancel'), action: 'signout', danger: true,
        run: () => {
          void ctx.signout().then((ok) => {
            if (!ok) ctx.rerender();
          });
        },
      })
      : h('p', { class: 'hint' }, say(ctx, 'needsConnection')));
  return h('div', { class: 'section settings', attrs: { 'data-screen': 'settings' } },
    h('h2', { class: 'section-title' }, say(ctx, 'tabSettings')),
    details, consentPart(ctx), language, phones, signout,
    ctx.appVersion ? h('p', { class: 'version' }, say(ctx, 'versionLine', { version: ctx.appVersion })) : null);
}

function deviceRow(ctx: SectionCtx, d: Device): HTMLElement {
  const end = d.this ? null : twoStep({
    label: say(ctx, 'endPhone'), confirm: say(ctx, 'endPhoneConfirm'), cancel: say(ctx, 'cancel'), action: 'end', danger: true,
    run: () => {
      void ctx.api.send('DELETE', `devices/${d.id}`).then((r) => {
        if (r.ok) loadDevices(ctx);
        else {
          devicesError = r.failure.offline ? 'noConnection' : 'failedAction';
          ctx.rerender();
        }
      });
    },
  });
  return h('li', { class: 'device', attrs: { 'data-device': d.id } },
    h('div', { class: 'device-head' }, icon(ICONS.phone),
      h('div', { class: 'grow' },
        h('b', null, d.label || '—'),
        h('span', null, say(ctx, 'pairedOn', { date: dateText(ctx.lang, d.paired_at) }))),
      d.this ? h('span', { class: 'tag ok' }, say(ctx, 'thisPhone')) : null,
      d.state === 'pending_approval' ? h('span', { class: 'tag warn' }, say(ctx, 'pendingPhone')) : null),
    end);
}

function phonesView(ctx: SectionCtx): HTMLElement {
  const back = h('button', {
    class: 'btn soft back', attrs: { type: 'button', 'data-action': 'back' },
    on: { click: () => { view = 'main'; ctx.rerender(); } },
  }, icon(ICONS.back, 'ic flip'), say(ctx, 'back'));
  const body = devices === null && !devicesError ? h('p', { class: 'hint' }, say(ctx, 'loading'))
    : h('ul', { class: 'devices' }, ...(devices ?? []).map((d) => deviceRow(ctx, d)));
  return h('div', { class: 'section phones', attrs: { 'data-screen': 'phones' } },
    back,
    h('h2', { class: 'section-title' }, say(ctx, 'phonesTitle')),
    h('p', { class: 'lead' }, say(ctx, 'phonesLead')),
    devicesError ? h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'refusal' } }, say(ctx, devicesError)) : null,
    body);
}

registerSection({
  id: 'settings',
  order: 1000,
  feature: null,
  label: WORDS.tabSettings,
  icon: ICONS.settings,
  render: (ctx) => {
    if (takePhonesNext() && ctx.online) {
      view = 'phones';
      loadDevices(ctx);
    }
    if (view === 'phones' && !ctx.online) view = 'main';
    return view === 'phones' ? phonesView(ctx) : mainView(ctx);
  },
});
