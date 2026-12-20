/**
 * TENANTS-PAGE-2690: settings - my details, WhatsApp consent (the question itself is a home card), language, my phones (the phones paired
 * to my number, any other one can be disconnected with a second press) and sign out (second press; also without a connection - the
 * page forgets the person at once and tells the gate when it can). Always the last tab.
 * Consent (security review L3, owner decision option a): the gate's `consent_editable` decides whether a control is offered at all
 * (flow.consentMode); "not chosen" and mixed answers are two plain choices; every refused change is said in the part.
 * Later rows add their own parts through the registry (registerSettingsPart; row PRIVACY: "my data" - a copy, erasure), drawn after
 * the phones; a part that fails to draw is left out, the tab stays.
 * The state below belongs to one generation of the page (ctx.generation): after a sign-out the next person starts with none of it,
 * and a late answer for the previous one is dropped (follow-up review P-I4).
 */
import type { Device, Failure } from './api';
import { h, icon, ICONS, twoStep } from './dom';
import { consentMode, managedByRefusal, writeRefusal } from './flow';
import { registerSection, settingsPartsFor, type SectionCtx } from './registry';
import { takePhonesNext } from './section-home';
import { LANG_SELF, LANGS, WORDS, dateText, markOf, preliminaryNote, text, type Key, type Lang } from './text';

type View = 'main' | 'phones';
let view: View = 'main';
let devices: Device[] | null = null;
let devicesError: Key | null = null;
/** an older gate (no `consent_editable`) refused a change with its 404: the building records consent itself (until a reload) */
let consentManaged = false;
let consentRefused: { tried: 'yes' | 'no'; was: 'yes' | 'no' | null; failure: Failure } | null = null;
let busy = false;
/** TENANTS-RESIDENT-LANG-AR-RU-2750: the last pick could not load its pack (offline) */
let langFailed = false;
/** the generation the state above belongs to; `consentManaged` stays - it describes the gate, not the person */
let stateFor = -1;

/** A new generation (a sign-out, an ended device): the view, the phones, a refused change and a running write are the previous person's. */
function startFor(ctx: SectionCtx): void {
  if (ctx.generation === stateFor) return;
  stateFor = ctx.generation;
  view = 'main';
  devices = null;
  devicesError = null;
  consentRefused = null;
  busy = false;
  langFailed = false;
}

/** An answer still belongs to the person on the page (a sign-out since then makes it the previous person's). */
const live = (ctx: SectionCtx): boolean => ctx.generation === stateFor;

const say = (ctx: SectionCtx, key: Key, vars?: Record<string, string | number>) => text(ctx.lang, key, vars);

function part(name: string, ic: string, title: string, ...body: Array<Node | null>): HTMLElement {
  return h('section', { class: 'card part', attrs: { 'data-part': name } }, h('div', { class: 'card-head' }, icon(ic), h('h2', null, title)), ...body);
}

function loadDevices(ctx: SectionCtx): void {
  devices = null;
  devicesError = null;
  void ctx.api.get<{ devices: Device[] }>('devices').then((r) => {
    if (!live(ctx)) return;
    if (r.ok) devices = Array.isArray(r.value.devices) ? r.value.devices : [];
    else devicesError = r.failure.offline ? 'noConnection' : 'failedAction';
    ctx.rerender();
  });
}

function setConsent(ctx: SectionCtx, answer: 'yes' | 'no'): void {
  if (busy) return;
  busy = true;
  consentRefused = null;
  const was = ctx.me.consent.answer;
  ctx.rerender();
  const done = (failure: Failure | null): void => {
    if (!live(ctx)) return;
    busy = false;
    if (!failure) {
      void ctx.refreshMe();
      return;
    }
    if (managedByRefusal(ctx.me, failure)) consentManaged = true; // an older gate: the building records consent itself
    else consentRefused = { tried: answer, was, failure };
    if (failure.status === 401) void ctx.refreshMe(); // the device was ended: the frame takes the resident to the first screen
    else ctx.rerender();
  };
  void ctx.api.send<unknown>('POST', 'consent', { answer }).then((r) => done(r.ok ? null : r.failure), () => done(noAnswer()));
}

/** A promise that failed outright (it should not: the client answers every failure) is said like a missing connection. */
function noAnswer(): Failure {
  return { status: 0, code: 'offline', retryAfter: 0, attemptsLeft: null, limit: null, offline: true };
}

function consentRefusal(ctx: SectionCtx): HTMLElement | null {
  const r = consentRefused;
  if (!r) return null;
  const lead: Key = r.tried === 'no' && r.was === 'yes' ? 'consentNotSavedNo' : 'consentNotSavedYes';
  const why = writeRefusal(r.failure);
  return h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'refusal' } }, icon(ICONS.alert),
    `${say(ctx, lead)} ${say(ctx, why.key, why.vars)}`);
}

function consentPart(ctx: SectionCtx): HTMLElement {
  const answer = ctx.me.consent.answer;
  const on = answer === 'yes';
  const state = answer === 'yes' ? 'consentOn' : answer === 'no' ? 'consentOff' : 'consentUnset';
  const mode = consentMode(ctx.me, consentManaged);
  const off = busy || !ctx.online;
  const control = mode === 'managed'
    ? h('p', { class: 'hint', attrs: { 'data-role': 'consent-managed' } }, say(ctx, 'consentManaged'))
    : mode === 'switch'
      ? h('button', {
        class: 'switch-row', attrs: { type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'data-action': 'consent-switch', disabled: off },
        on: { click: () => setConsent(ctx, on ? 'no' : 'yes') },
      }, h('span', { class: 'grow' }, say(ctx, 'consentSwitch')), h('span', { class: 'switch', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'knob' })))
      : h('div', { class: 'stack', attrs: { role: 'group', 'aria-label': say(ctx, 'consentChoose') } },
        h('p', null, say(ctx, 'consentChoose')),
        h('div', { class: 'actions' },
          h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'consent-set-yes', disabled: off }, on: { click: () => setConsent(ctx, 'yes') } }, say(ctx, 'consentYes')),
          h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'consent-set-no', disabled: off }, on: { click: () => setConsent(ctx, 'no') } }, say(ctx, 'consentNo'))));
  const units = new Set(ctx.me.cards.map((c) => c.id)).size;
  return part('consent', ICONS.chat, say(ctx, 'consentTitle'),
    h('p', { class: 'state' }, say(ctx, state)),
    control,
    mode !== 'managed' && units > 1 ? h('p', { class: 'hint' }, say(ctx, 'consentAllUnits')) : null,
    mode !== 'managed' ? consentRefusal(ctx) : null,
    ctx.online || mode === 'managed' ? null : h('p', { class: 'hint' }, say(ctx, 'needsConnection')));
}

function pickLang(ctx: SectionCtx, lang: Lang): void {
  if (lang === ctx.lang) return;
  langFailed = false;
  void ctx.setLang(lang).then((ok) => {
    if (ok || !live(ctx)) return;
    langFailed = true;
    ctx.rerender();
  });
}

function extraParts(ctx: SectionCtx): Node[] {
  const out: Node[] = [];
  for (const p of settingsPartsFor(ctx.me)) {
    try {
      const node = p.render(ctx);
      if (node) out.push(node);
    } catch {
      // a broken part never breaks the settings tab: it is simply absent
    }
  }
  return out;
}

function mainView(ctx: SectionCtx): HTMLElement {
  const details = part('details', ICONS.user, say(ctx, 'detailsTitle'),
    h('ul', { class: 'facts' }, ...ctx.me.cards.map((c) => h('li', null, h('b', null, c.name),
      h('span', null, `${c.building} · ${(c.units?.length ? c.units.map((u) => u.label) : [c.unit]).map((unit) => say(ctx, 'unitLine', { unit })).join(' · ')}`)))));
  // TENANTS-RESIDENT-LANG-AR-RU-2750: four languages, two to a row on a phone, one row where it fits; a pick whose pack cannot load
  // (offline) keeps the language and says so. Owner decision 2026-12-20: a preliminary translation's mark under its name, in its own
  // words, and the note while the page speaks it
  const note = preliminaryNote(ctx.lang);
  const language = part('language', ICONS.globe, say(ctx, 'languageTitle'),
    h('div', { class: 'seg wide langs', attrs: { role: 'group', 'aria-label': say(ctx, 'languageTitle') } },
      ...LANGS.map((l) => {
        const mark = markOf(l);
        return h('button', {
          class: 'seg-btn', attrs: { type: 'button', lang: l, 'aria-pressed': l === ctx.lang ? 'true' : 'false', 'data-action': `lang-${l}` },
          on: { click: () => pickLang(ctx, l) },
        }, LANG_SELF[l], mark ? h('small', null, mark) : null);
      })),
    langFailed ? h('p', { class: 'refusal', attrs: { role: 'alert', 'data-role': 'lang-refusal' } }, icon(ICONS.alert), say(ctx, 'langFailed')) : null,
    note ? h('p', { class: 'prelim', attrs: { 'data-role': 'preliminary' } }, note) : null);
  const phones = part('phones', ICONS.phone, say(ctx, 'phonesTitle'),
    h('p', null, say(ctx, 'phonesLead')),
    h('button', {
      class: 'btn soft', attrs: { type: 'button', 'data-action': 'phones', disabled: !ctx.online },
      on: { click: () => { view = 'phones'; loadDevices(ctx); ctx.rerender(); } },
    }, say(ctx, 'phonesTitle')));
  // sign-out works without a connection too: the page forgets the person at once, the gate is told when it can be (security review L2)
  const signout = part('signout', ICONS.out, say(ctx, 'signoutTitle'),
    h('p', null, say(ctx, 'signoutBody')),
    twoStep({
      label: say(ctx, 'signoutTitle'), confirm: say(ctx, 'signoutConfirm'), cancel: say(ctx, 'cancel'), action: 'signout', danger: true,
      run: () => {
        void ctx.signout().then((ok) => {
          if (!ok) ctx.rerender();
        });
      },
    }));
  return h('div', { class: 'section settings', attrs: { 'data-screen': 'settings' } },
    h('h2', { class: 'section-title' }, say(ctx, 'tabSettings')),
    details, consentPart(ctx), language, phones, ...extraParts(ctx), signout,
    ctx.appVersion ? h('p', { class: 'version' }, say(ctx, 'versionLine', { version: ctx.appVersion })) : null);
}

function deviceRow(ctx: SectionCtx, d: Device): HTMLElement {
  const end = d.this ? null : twoStep({
    label: say(ctx, 'endPhone'), confirm: say(ctx, 'endPhoneConfirm'), cancel: say(ctx, 'cancel'), action: 'end', danger: true,
    run: () => {
      const failed = (key: Key): void => {
        if (!live(ctx)) return;
        devicesError = key;
        ctx.rerender();
      };
      // an id the gate would never send (not a plain gate path) makes send() refuse: said like any other failure
      void ctx.api.send('DELETE', `devices/${d.id}`).then((r) => {
        if (!live(ctx)) return;
        if (r.ok) loadDevices(ctx);
        else failed(r.failure.offline ? 'noConnection' : 'failedAction');
      }, () => failed('failedAction'));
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
    startFor(ctx);
    if (takePhonesNext() && ctx.online) {
      view = 'phones';
      loadDevices(ctx);
    }
    if (view === 'phones' && !ctx.online) view = 'main';
    return view === 'phones' ? phonesView(ctx) : mainView(ctx);
  },
});
