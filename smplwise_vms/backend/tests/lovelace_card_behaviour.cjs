'use strict';
/*
 * Behaviour test for the Lovelace card (smplwise_vms/integration/smplwise_bridge/www/smplwise-card.js), run by
 * tests/test_lovelace_card.py::test_card_behaviour_in_node with plain Node (no browser, no npm dependency).
 *
 * The card is loaded as is into a minimal fake DOM (HTMLElement, shadow root, customElements, document.cookie,
 * interval timers) with a fake hass whose callWS answers like Home Assistant's supervisor/api websocket command.
 * DASH-CARD-WAKE-2810 adds a clock, page / window events and a Supervisor whose sessions expire (`sleeper`).
 * Usage: node lovelace_card_behaviour.cjs [path/to/smplwise-card.js]
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CARD = process.argv[2] || path.resolve(__dirname, '..', '..', 'integration', 'smplwise_bridge', 'www', 'smplwise-card.js');

// ---- minimal DOM -------------------------------------------------------------------------------------------------
function parseAttrs(text) {
  const attrs = {};
  for (const m of text.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[m[1]] = m[2] === undefined ? '' : m[2];
  return attrs;
}

class FakeElement extends EventTarget {
  constructor(tag, attrs) {
    super();
    this.tagName = tag.toUpperCase();
    this.attrs = attrs;
    this.dataset = {};
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) this.dataset[k.slice(5)] = v;
    this.value = '';
    this.hidden = false;
  }
}

class FakeShadowRoot {
  constructor() {
    this._html = '';
    this._els = [];
    this.activeElement = null;
  }
  set innerHTML(html) {
    this._html = html;
    this._els = [...html.matchAll(/<(select|input|label|iframe|div)\b([^>]*)>/g)].map((m) => new FakeElement(m[1], parseAttrs(m[2])));
  }
  get innerHTML() {
    return this._html;
  }
  querySelectorAll(selector) {
    if (selector === 'iframe') return this._els.filter((e) => e.tagName === 'IFRAME');
    const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(selector);
    if (!m) throw new Error(`fake DOM: unsupported selector ${selector}`);
    return this._els.filter((e) => (m[2] === undefined ? m[1] in e.attrs : e.attrs[m[1]] === m[2]));
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

class HTMLElement extends EventTarget {
  attachShadow() {
    this.shadowRoot = new FakeShadowRoot();
    return this.shadowRoot;
  }
  get isConnected() {
    return Boolean(this._connected);
  }
}

const registry = new Map();
const intervals = new Map();
let nextInterval = 1;
const cookies = [];

// the clock is the test's own: a sleeping device moves it without running a timer
const clock = { now: 1_800_000_000_000 };
Date.now = () => clock.now;

globalThis.window = globalThis;
const windowEvents = new EventTarget();
globalThis.addEventListener = (...a) => windowEvents.addEventListener(...a);
globalThis.removeEventListener = (...a) => windowEvents.removeEventListener(...a);
globalThis.HTMLElement = HTMLElement;
globalThis.customElements = {
  define: (name, ctor) => registry.set(name, ctor),
  get: (name) => registry.get(name),
};
globalThis.document = Object.defineProperties(new EventTarget(), {
  visibilityState: { value: 'visible', writable: true },
  createElement: {
    value: (tag) => {
      const Ctor = registry.get(tag);
      if (!Ctor) throw new Error(`fake DOM: unknown element ${tag}`);
      return new Ctor();
    },
  },
  cookie: { set: (value) => cookies.push(value), get: () => cookies.join('; ') },
});
Object.defineProperty(globalThis, 'location', { value: { protocol: 'https:' }, configurable: true });
globalThis.setInterval = (fn, ms) => {
  const id = nextInterval++;
  intervals.set(id, { fn, ms, due: clock.now + ms });
  return id;
};
globalThis.clearInterval = (id) => intervals.delete(id);

const mounted = new Set(); // what a test leaves on the page is taken off after it: cards listen to the page
function attach(el) {
  mounted.add(el);
  el._connected = true;
  if (el.connectedCallback) el.connectedCallback();
}
function detach(el) {
  mounted.delete(el);
  el._connected = false;
  if (el.disconnectedCallback) el.disconnectedCallback();
}
async function settle() {
  for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
}
function unescapeHtml(s) {
  return s.replace(/&(amp|lt|gt|quot|#39);/g, (_m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);
}

vm.runInThisContext(fs.readFileSync(CARD, 'utf8'), { filename: CARD });

// ---- fake hass ---------------------------------------------------------------------------------------------------
// modern: false (default) = Home Assistant before 2026.12, the supervisor/ingress/* commands are unknown and supervisor/api
// is open to every user. modern: true = 2026.12+, the ingress commands answer from ws['ingress/info'|'ingress/session'|
// 'ingress/validate_session'] and supervisor/api refuses a non-admin (admin: false).
function makeHass({ panels = {}, ws = {}, modern = false, admin = true } = {}) {
  const calls = [];
  const attempts = [];
  return {
    calls,
    attempts,
    panels,
    ws,
    connection: {},
    callApi: () => Promise.reject(new Error('the card must not use the REST proxy')),
    callWS: (msg) => {
      if (typeof msg.type === 'string' && msg.type.startsWith('supervisor/ingress/')) {
        attempts.push(msg.type);
        if (!modern) return Promise.reject({ code: 'unknown_command', message: 'Unknown command.' });
        const name = msg.type.slice('supervisor/'.length);
        calls.push(`ws ${name} ${msg.slug !== undefined ? msg.slug : msg.session}`);
        const handler = ws[name];
        if (!handler) return Promise.reject({ code: 'unknown_error', message: `no fake for ${name}` });
        return Promise.resolve().then(() => handler(msg));
      }
      if (msg.type !== 'supervisor/api') return Promise.reject({ code: 'invalid_format', message: msg.type });
      if (modern && !admin) {
        calls.push(`refused ${msg.method} ${msg.endpoint}`);
        return Promise.reject({ code: 'unauthorized', message: 'Unauthorized' });
      }
      calls.push(`${msg.method} ${msg.endpoint}`);
      const handler = ws[msg.endpoint];
      if (!handler) return Promise.reject({ code: 'unknown_error', message: `no fake for ${msg.endpoint}` });
      return Promise.resolve().then(() => handler(msg));
    },
  };
}
const ok = (value) => () => value;
const fail = (value) => () => Promise.reject(value);

async function mount(config, hass) {
  const el = document.createElement('smplwise-card');
  el.setConfig({ type: 'custom:smplwise-card', ...config });
  el.hass = hass;
  attach(el);
  await settle();
  return el;
}
function shown(el) {
  const html = el.shadowRoot.innerHTML;
  const src = /<iframe src="([^"]*)"/.exec(html);
  const msg = /<div class="msg">([\s\S]*?)<\/div>/.exec(html);
  const height = /block-size:(\d+)px/.exec(html);
  return {
    phase: el._state && el._state.phase,
    src: src ? unescapeHtml(src[1]) : null,
    text: msg ? unescapeHtml(msg[1].replace(/<[^>]+>/g, '')) : null,
    height: height ? Number(height[1]) : null,
    html,
  };
}

// ---- tests -------------------------------------------------------------------------------------------------------
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function expect(cond, detail) {
  if (!cond) throw new Error(detail || 'expectation failed');
}

const PANEL_NEW = { '1a2b3c4d_smplwise_vms': { url_path: '1a2b3c4d_smplwise_vms', component_name: 'app', config: { addon: '1a2b3c4d_smplwise_vms' } } };
const PANEL_OLD = { deadbeef_smplwise_vms: { url_path: 'deadbeef_smplwise_vms', component_name: 'custom', config: { _panel_custom: { name: 'hassio-main' }, ingress: 'deadbeef_smplwise_vms' } } };
const info = (url) => ok({ ingress_url: url });

test('panel config.addon (current HA) is found without the admin-only list', async () => {
  const hass = makeHass({ panels: { lovelace: { url_path: 'lovelace', config: { mode: 'storage' } }, ...PANEL_NEW }, ws: { '/addons/1a2b3c4d_smplwise_vms/info': info('/api/hassio_ingress/a/'), '/ingress/session': ok({ session: 's1' }), '/addons': fail({ code: 'x', message: 'must not be called' }) } });
  const v = shown(await mount({ view: 'events' }, hass));
  expect(v.phase === 'ready' && v.src === '/api/hassio_ingress/a/#/investigate/events?embed=1', JSON.stringify(v));
  expect(hass.calls.join(',') === 'get /addons/1a2b3c4d_smplwise_vms/info,post /ingress/session', hass.calls.join(','));
  expect(cookies[cookies.length - 1].startsWith('ingress_session=s1; path=/api/hassio_ingress/; SameSite=Strict; Secure'), cookies[cookies.length - 1]);
});

test('panel config.ingress (older HA) is found, map route encodes the floor', async () => {
  const hass = makeHass({ panels: PANEL_OLD, ws: { '/addons/deadbeef_smplwise_vms/info': info('/api/hassio_ingress/b/'), '/ingress/session': ok({ session: 's' }) } });
  const v = shown(await mount({ view: 'map', floor: 'f 1' }, hass));
  expect(v.src === '/api/hassio_ingress/b/#/explore/floors/f%201?embed=1', JSON.stringify(v));
});

test('admin add-on list: hashed and local slugs, addons or apps key, foreign slugs ignored', async () => {
  for (const key of ['addons', 'apps']) {
    const hass = makeHass({ ws: { '/addons': ok({ [key]: [{ slug: 'core_ssh' }, { slug: 'smplwise_vms_extra' }, { slug: 'local_smplwise_vms' }] }), '/addons/local_smplwise_vms/info': info('/api/hassio_ingress/c/'), '/ingress/session': ok({ session: 's' }) } });
    const v = shown(await mount({ view: 'camera', camera: 'cam7' }, hass));
    expect(v.src === '/api/hassio_ingress/c/#/live/cameras/cam7?embed=1', `${key}: ${JSON.stringify(v)}`);
  }
});

test('discovery order: ingress_url, then addon, then the panel, then the list', async () => {
  let hass = makeHass({ panels: PANEL_NEW, ws: { '/ingress/session': ok({ session: 's' }) } });
  let v = shown(await mount({ ingress_url: '/api/hassio_ingress/manual/', addon: 'zz_smplwise_vms' }, hass));
  expect(v.src === '/api/hassio_ingress/manual/#/investigate/events?embed=1' && hass.calls.join(',') === 'post /ingress/session', hass.calls.join(','));
  hass = makeHass({ panels: PANEL_NEW, ws: { '/addons/zz_smplwise_vms/info': info('/api/hassio_ingress/z/'), '/ingress/session': ok({ session: 's' }) } });
  v = shown(await mount({ addon: 'zz_smplwise_vms' }, hass));
  expect(v.src.startsWith('/api/hassio_ingress/z/') && hass.calls[0] === 'get /addons/zz_smplwise_vms/info', hass.calls.join(','));
});

test('every rejection shape becomes readable text, never [object Object]', async () => {
  const cases = [
    [{ code: 'unauthorized', message: 'Unauthorized' }, 'unauthorized: Unauthorized'], // callWS
    [{ error: 'Response error: 400', status_code: 400, body: { result: 'error', message: 'App is not installed' } }, 'Response error: 400 - App is not installed'], // callApi, Supervisor body
    [{ error: 'Response error: 401', status_code: 401, body: '401: Unauthorized' }, 'Response error: 401 - 401: Unauthorized'], // callApi, text body
    [{ error: 'Request error', status_code: undefined, body: undefined }, 'Request error'],
    [{ type: 'result', success: false, error: { code: 3, message: 'Connection lost' } }, '3: Connection lost'], // js-websocket connection lost
    [3, '3'],
    [undefined, 'unknown error'],
    [{}, 'unknown error'],
    [new Error('boom'), 'boom'],
  ];
  for (const [rejection, expected] of cases) {
    const hass = makeHass({ ws: { '/addons/x_smplwise_vms/info': fail(rejection) } });
    const v = shown(await mount({ addon: 'x_smplwise_vms' }, hass));
    expect(v.phase === 'error' && v.text.includes(`: ${expected})`) && !v.text.includes('[object Object]'), `${JSON.stringify(rejection)} -> ${v.text}`);
    expect(v.text.includes('ingress_url') && v.text.includes('addon'), 'the two manual overrides are suggested');
  }
});

test('non-admin without the sidebar panel, and a missing add-on, get clear messages', async () => {
  let v = shown(await mount({}, makeHass({ ws: { '/addons': fail({ code: 'unauthorized', message: 'Unauthorized' }) } })));
  expect(v.phase === 'error' && v.text.includes('unauthorized: Unauthorized') && v.text.includes('למנהלי Home Assistant'), v.text);
  v = shown(await mount({}, makeHass({ ws: { '/addons': ok({ addons: [{ slug: 'core_ssh' }] }) } })));
  expect(v.phase === 'error' && v.text.includes('לא נמצא בין התוספים המותקנים'), v.text);
});

test('server text and the title are escaped before innerHTML', async () => {
  const hass = makeHass({ ws: { '/ingress/session': fail({ code: 'x', message: '<img src=x onerror=alert(1)>' }) } });
  const el = await mount({ ingress_url: '/api/hassio_ingress/m', title: '<b>t</b>' }, hass);
  const v = shown(el);
  expect(!v.html.includes('<img') && v.html.includes('&lt;img') && v.html.includes('&lt;b&gt;t&lt;/b&gt;'), v.html);
});

test('a config change re-routes the iframe, a height below the minimum is clamped', async () => {
  const hass = makeHass({ panels: PANEL_NEW, ws: { '/addons/1a2b3c4d_smplwise_vms/info': info('/api/hassio_ingress/q/'), '/ingress/session': ok({ session: 's' }) } });
  const el = await mount({ view: 'events' }, hass);
  const before = hass.calls.length;
  el.setConfig({ type: 'custom:smplwise-card', view: 'health', height: 1 });
  const v = shown(el);
  expect(v.src === '/api/hassio_ingress/q/#/system?embed=1' && v.height === 100 && hass.calls.length === before, JSON.stringify({ v, calls: hass.calls }));
  let threw = false;
  try {
    el.setConfig({ view: 'nope' });
  } catch (_e) {
    threw = true;
  }
  expect(threw, 'an unknown view is rejected');
});

test('visual editor: fields, visibility per view, config-changed events', async () => {
  const Card = customElements.get('smplwise-card');
  const ed = Card.getConfigElement();
  expect(ed.constructor === customElements.get('smplwise-card-editor'), 'getConfigElement returns smplwise-card-editor');
  expect(JSON.stringify(Card.getStubConfig()) === JSON.stringify({ view: 'events', height: 360 }), 'stub config');
  const events = [];
  ed.addEventListener('config-changed', (e) => events.push(e));
  ed.setConfig({ type: 'custom:smplwise-card', view: 'camera', camera: 'c1', height: 300, title: 'T' });
  const q = (s) => ed.shadowRoot.querySelector(s);
  const options = [...ed.shadowRoot.innerHTML.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  expect(options.join(',') === 'camera,map,events,health,wall', options.join(','));
  expect(q('[data-key="view"]').value === 'camera' && q('[data-key="camera"]').value === 'c1' && q('[data-key="height"]').value === '300' && q('[data-key="title"]').value === 'T', 'initial values');
  expect(q('[data-for="camera"]').hidden === false && q('[data-for="map"]').hidden === true, 'camera shown only for view camera');
  const set = (key, value, type) => {
    const el = q(`[data-key="${key}"]`);
    el.value = value;
    el.dispatchEvent(new Event(type));
  };
  set('view', 'map', 'change');
  expect(q('[data-for="camera"]').hidden === true && q('[data-for="map"]').hidden === false, 'floor shown only for view map');
  set('floor', 'F2', 'input');
  set('height', '420', 'input');
  set('title', '', 'input');
  set('height', '5', 'input');
  expect(events.length === 5 && events.every((e) => e.bubbles && e.composed && e.type === 'config-changed'), `events ${events.length}`);
  const last = events[events.length - 1].detail.config;
  expect(last.type === 'custom:smplwise-card' && last.view === 'map' && last.floor === 'F2' && last.height === 100 && !('title' in last), JSON.stringify(last));
  expect(events[2].detail.config.height === 420, 'height is a number');
  // Lovelace echoes the config back: the editor keeps the values
  ed.setConfig(last);
  expect(q('[data-key="view"]').value === 'map' && q('[data-key="floor"]').value === 'F2', 'echoed config');
});

test('re-attach: a still valid session keeps running, an expired one is replaced (S1)', async () => {
  let n = 0;
  const hass = makeHass({ panels: PANEL_NEW, ws: { '/addons/1a2b3c4d_smplwise_vms/info': info('/api/hassio_ingress/r/'), '/ingress/session': () => ({ session: `r${++n}` }), '/ingress/validate_session': ok({}) } });
  const el = await mount({ view: 'events' }, hass);
  expect(el._session === 'r1' && el._timer && intervals.has(el._timer), 'keep-alive started');
  const running = el._timer;
  detach(el);
  expect(!el._timer && !intervals.has(running), 'keep-alive stopped while detached');
  attach(el);
  await settle();
  expect(el._session === 'r1' && el._timer && intervals.has(el._timer), 'valid session kept, keep-alive restarted');
  expect(hass.calls.filter((c) => c === 'post /ingress/validate_session').length === 1, hass.calls.join(','));
  detach(el);
  hass.ws['/ingress/validate_session'] = fail({ code: 'unknown_error', message: 'Session is not valid' });
  attach(el);
  await settle();
  const v = shown(el);
  expect(el._session === 'r2' && v.phase === 'ready' && v.src === '/api/hassio_ingress/r/#/investigate/events?embed=1', JSON.stringify({ s: el._session, v }));
  expect(cookies[cookies.length - 1].startsWith('ingress_session=r2;'), cookies[cookies.length - 1]);
  detach(el);
});

test('keep-alive failure on screen takes a fresh session without reloading the iframe', async () => {
  let n = 0;
  const hass = makeHass({ panels: PANEL_NEW, ws: { '/addons/1a2b3c4d_smplwise_vms/info': info('/api/hassio_ingress/k/'), '/ingress/session': () => ({ session: `k${++n}` }), '/ingress/validate_session': ok({}) } });
  const el = await mount({ view: 'events' }, hass);
  const html = el.shadowRoot.innerHTML;
  const timer = intervals.get(el._timer);
  expect(timer && timer.ms === 4 * 60 * 1000, 'validates every four minutes');
  hass.ws['/ingress/validate_session'] = fail({ code: 'unknown_error', message: 'Session is not valid' });
  timer.fn();
  await settle();
  expect(el._session === 'k2' && cookies[cookies.length - 1].startsWith('ingress_session=k2;'), el._session);
  expect(el.shadowRoot.innerHTML === html, 'the iframe is not re-rendered');
  hass.ws['/ingress/session'] = fail({ code: 'unknown_error', message: 'down' });
  hass.ws['/ingress/validate_session'] = fail({ code: 'unknown_error', message: 'down' });
  intervals.get(el._timer).fn();
  await settle();
  expect(el._session === 'k2' && intervals.has(el._timer) && shown(el).phase === 'ready', 'a failed renewal keeps the card and retries on the next tick');
  detach(el);
});

// ---- Home Assistant 2026.12: supervisor/api is admin-only, the dedicated ingress commands carry non-admins -------------
test('2026.12 non-admin: info and session through supervisor/ingress/*, never supervisor/api', async () => {
  const hass = makeHass({ modern: true, admin: false, panels: PANEL_NEW, ws: { 'ingress/info': ok({ name: 'SmplWise Arx', slug: '1a2b3c4d_smplwise_vms', state: 'started', ingress_url: '/api/hassio_ingress/n/' }), 'ingress/session': ok({ session: 'n1' }), 'ingress/validate_session': ok(null) } });
  const el = await mount({ view: 'wall' }, hass);
  const v = shown(el);
  expect(v.phase === 'ready' && v.src === '/api/hassio_ingress/n/#/live/wall?embed=1', JSON.stringify(v));
  expect(hass.calls.join(',') === 'ws ingress/info 1a2b3c4d_smplwise_vms,ws ingress/session 1a2b3c4d_smplwise_vms', hass.calls.join(','));
  expect(cookies[cookies.length - 1].startsWith('ingress_session=n1; path=/api/hassio_ingress/;'), cookies[cookies.length - 1]);
  intervals.get(el._timer).fn();
  await settle();
  expect(hass.calls[hass.calls.length - 1] === 'ws ingress/validate_session n1', hass.calls.join(','));
  expect(!hass.calls.some((c) => c.startsWith('refused ')), 'supervisor/api is never tried for a non-admin');
  detach(el);
});

test('2026.12: a failed keep-alive renews through supervisor/ingress/session with the slug; a nested session object is read', async () => {
  let n = 0;
  const hass = makeHass({ modern: true, admin: false, panels: PANEL_NEW, ws: { 'ingress/info': ok({ ingress_url: '/api/hassio_ingress/w/' }), 'ingress/session': () => ({ session: { session: `w${++n}` } }), 'ingress/validate_session': ok(null) } });
  const el = await mount({ view: 'events' }, hass);
  expect(el._session === 'w1', `nested session object: ${el._session}`);
  hass.ws['ingress/validate_session'] = fail({ code: 'unknown_error', message: 'Session is not valid' });
  intervals.get(el._timer).fn();
  await settle();
  expect(el._session === 'w2' && cookies[cookies.length - 1].startsWith('ingress_session=w2;'), el._session);
  expect(hass.calls.includes('ws ingress/session 1a2b3c4d_smplwise_vms') && !hass.calls.some((c) => c.startsWith('refused ')), hass.calls.join(','));
  // re-attach after the session expired: validate refuses, a fresh one is opened through the new command
  detach(el);
  attach(el);
  await settle();
  expect(el._session === 'w3' && shown(el).phase === 'ready', el._session);
  detach(el);
});

test('2026.12: a refusal of the new command is shown, with no fallback to supervisor/api', async () => {
  const hass = makeHass({ modern: true, admin: false, panels: PANEL_NEW, ws: { 'ingress/info': fail({ code: 'unauthorized', message: 'Unauthorized' }) } });
  const v = shown(await mount({ view: 'events' }, hass));
  expect(v.phase === 'error' && v.text.includes('unauthorized: Unauthorized'), v.text);
  expect(hass.calls.join(',') === 'ws ingress/info 1a2b3c4d_smplwise_vms', hass.calls.join(','));
});

test('2026.12 admin without the sidebar panel: the add-on list stays on supervisor/api, the rest uses the new commands', async () => {
  const hass = makeHass({ modern: true, admin: true, ws: { '/addons': ok({ addons: [{ slug: 'core_ssh' }, { slug: 'abcd_smplwise_vms' }] }), 'ingress/info': ok({ ingress_url: '/api/hassio_ingress/adm/' }), 'ingress/session': ok({ session: 'a1' }) } });
  const v = shown(await mount({ view: 'health' }, hass));
  expect(v.src === '/api/hassio_ingress/adm/#/system?embed=1', JSON.stringify(v));
  expect(hass.calls.join(',') === 'get /addons,ws ingress/info abcd_smplwise_vms,ws ingress/session abcd_smplwise_vms', hass.calls.join(','));
});

test('2026.12 ingress_url override: the session uses the slug from the sidebar panel', async () => {
  const hass = makeHass({ modern: true, admin: false, panels: PANEL_NEW, ws: { 'ingress/session': ok({ session: 'o1' }) } });
  const v = shown(await mount({ ingress_url: '/api/hassio_ingress/own/' }, hass));
  expect(v.phase === 'ready' && v.src === '/api/hassio_ingress/own/#/investigate/events?embed=1', JSON.stringify(v));
  expect(hass.calls.join(',') === 'ws ingress/session 1a2b3c4d_smplwise_vms', hass.calls.join(','));
});

test('older Home Assistant: one unknown_command, then supervisor/api for the rest of the connection', async () => {
  let n = 0;
  const hass = makeHass({ panels: PANEL_NEW, ws: { '/addons/1a2b3c4d_smplwise_vms/info': info('/api/hassio_ingress/old/'), '/ingress/session': () => ({ session: `o${++n}` }), '/ingress/validate_session': ok({}) } });
  const el = await mount({ view: 'events' }, hass);
  expect(shown(el).src === '/api/hassio_ingress/old/#/investigate/events?embed=1', JSON.stringify(shown(el)));
  expect(hass.attempts.join(',') === 'supervisor/ingress/info', `the new commands are tried once per connection: ${hass.attempts.join(',')}`);
  intervals.get(el._timer).fn();
  await settle();
  expect(hass.attempts.length === 1 && hass.calls.join(',') === 'get /addons/1a2b3c4d_smplwise_vms/info,post /ingress/session,post /ingress/validate_session', hass.calls.join(','));
  // a new hass object on the same connection (every state change) keeps the choice
  el.hass = { ...hass, callWS: hass.callWS };
  intervals.get(el._timer).fn();
  await settle();
  expect(hass.attempts.length === 1, hass.attempts.join(','));
  detach(el);
});

// ---- DASH-CARD-WAKE-2810: a device that slept longer than the ingress session --------------------------------------------
const MINUTE = 60 * 1000;
const REFUSED = '401: Unauthorized'; // the body of the Supervisor's refusal

// A Supervisor whose session lives 15 minutes from its last use (supervisor/ingress.py), Home Assistant's connection (up or lost), and
// the page inside the card's frame, whose every request carries the cookie of the moment.
function sleeper() {
  const live = new Map();
  let n = 0;
  const w = { up: true, broken: false, refuseAll: false, calls: [], lost: { type: 'result', success: false, error: { code: 3, message: 'Connection lost' } } };
  const good = (id) => {
    if (w.refuseAll || !live.has(id) || live.get(id) < clock.now) return false;
    live.set(id, clock.now + 15 * MINUTE);
    return true;
  };
  const listeners = new Set();
  const connection = {
    addEventListener: (type, fn) => type === 'ready' && listeners.add(fn),
    removeEventListener: (type, fn) => type === 'ready' && listeners.delete(fn),
  };
  const answers = {
    'supervisor/ingress/info': () => ({ ingress_url: '/api/hassio_ingress/w/' }),
    'supervisor/ingress/session': () => {
      if (w.broken) throw { code: 'unknown_error', message: 'Supervisor is starting' };
      live.set(`w${++n}`, clock.now + 15 * MINUTE);
      return { session: `w${n}` };
    },
    'supervisor/ingress/validate_session': (msg) => {
      if (!good(msg.session)) throw { code: 'unknown_error', message: 'Session is not valid' };
      return null;
    },
  };
  w.listeners = listeners;
  w.hass = {
    panels: PANEL_NEW,
    connection,
    callWS: async (msg) => {
      if (!w.up) throw w.lost;
      w.calls.push(msg.type.split('/').pop());
      return answers[msg.type](msg);
    },
  };
  // one request of the page inside the frame: does the Supervisor accept its cookie now?
  w.request = () => good(/ingress_session=([^;]*)/.exec(cookies[cookies.length - 1] || '')?.[1]);
  const loaded = new WeakSet();
  // the browser loads the card's frame when it is a new one; returns what the frame shows
  w.frame = async (el) => {
    const frame = el.shadowRoot.querySelector('iframe');
    if (!frame) return null;
    if (!loaded.has(frame)) {
      loaded.add(frame);
      frame.contentDocument = { body: { textContent: w.request() ? 'Arx' : REFUSED } };
      frame.dispatchEvent(new Event('load'));
      await settle();
    }
    return frame.contentDocument.body.textContent;
  };
  w.sleep = (ms) => {
    document.visibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    clock.now += ms;
    for (const t of intervals.values()) t.due += ms; // a suspended device: the timers did not run and still have the same time to go
  };
  w.back = async () => {
    document.visibilityState = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  };
  w.fire = async (name) => {
    if (name === 'ready') for (const fn of [...listeners]) fn(connection);
    else windowEvents.dispatchEvent(new Event(name));
    await settle();
  };
  w.pass = async (ms) => {
    const end = clock.now + ms;
    for (;;) {
      const next = [...intervals.values()].filter((t) => t.due <= end).sort((a, b) => a.due - b.due)[0];
      if (!next) break;
      clock.now = next.due;
      next.due += next.ms;
      next.fn();
      await settle();
    }
    clock.now = end;
  };
  return w;
}
// nothing a person cannot use: no status, code, address or English reason on the card
function plain(el) {
  const text = shown(el).text || '';
  return !/[0-9]|ingress|unauthorized|connection|session|addon|supervisor|error/i.test(text);
}

test('asleep longer than the session, then back: the view works at once, without waiting for the timer', async () => {
  const w = sleeper();
  const el = await mount({ view: 'events' }, w.hass);
  expect((await w.frame(el)) === 'Arx', 'opens');
  w.sleep(20 * MINUTE);
  expect(!w.request(), 'the session is over: whatever the page inside asks is refused');
  w.calls.length = 0;
  await w.back();
  expect(w.request(), 'the page inside is accepted again as soon as the person is back');
  expect(w.calls.join(',') === 'validate_session,session', w.calls.join(','));
  expect((await w.frame(el)) === 'Arx' && shown(el).phase === 'ready' && plain(el), JSON.stringify(shown(el)));
  detach(el);
});

test('a refused page inside the frame does not stay after the return', async () => {
  const w = sleeper();
  const el = await mount({ view: 'wall' }, w.hass);
  await w.frame(el);
  w.sleep(20 * MINUTE);
  el.shadowRoot.querySelector('iframe').contentDocument.body.textContent = REFUSED; // the page inside loaded itself again before the renewal
  await w.back();
  expect((await w.frame(el)) === 'Arx', await w.frame(el));
  detach(el);
});

test('back before the session ended: one check, the same frame, no new session', async () => {
  const w = sleeper();
  const el = await mount({ view: 'events' }, w.hass);
  await w.frame(el);
  const frame = el.shadowRoot.querySelector('iframe');
  w.sleep(10 * MINUTE);
  w.calls.length = 0;
  await w.back();
  expect(w.calls.join(',') === 'validate_session' && el.shadowRoot.querySelector('iframe') === frame, w.calls.join(','));
  detach(el);
});

test('the connection is still down on the return: nothing technical is shown, and the view works when it is back', async () => {
  for (const [name, both, lost] of [['ready', false], ['ready', false, 3], ['online', true]]) { // home-assistant-js-websocket rejects with a result message or with the bare 3
    const w = sleeper();
    if (lost) w.lost = lost;
    const el = await mount({ view: 'events' }, w.hass);
    await w.frame(el);
    w.sleep(20 * MINUTE);
    w.up = false;
    await w.back();
    expect(shown(el).phase === 'ready' && plain(el), JSON.stringify(shown(el)));
    w.up = true;
    w.calls.length = 0;
    await Promise.all([w.fire(name), both ? w.fire('ready') : null]);
    expect(w.request() && (await w.frame(el)) === 'Arx', name);
    expect(w.calls.join(',') === 'validate_session,session', `${name}: ${w.calls.join(',')}`);
    detach(el);
  }
});

test('one refusal of the frame is answered once, never in a loop, and the card says so in plain words', async () => {
  const w = sleeper();
  const el = await mount({ view: 'events' }, w.hass);
  await w.frame(el);
  w.refuseAll = true;
  w.calls.length = 0;
  el.setConfig({ type: 'custom:smplwise-card', view: 'map' }); // a new frame, refused by the Supervisor
  for (let i = 0; i < 6; i++) await w.frame(el);
  expect(w.calls.filter((c) => c === 'session').length === 1, w.calls.join(','));
  expect(!el.shadowRoot.querySelector('iframe') && shown(el).text && plain(el), JSON.stringify(shown(el)));
  w.refuseAll = false;
  await w.pass(4 * MINUTE);
  expect((await w.frame(el)) === 'Arx' && shown(el).phase === 'ready', 'the next regular check brings the view back');
  // the frame opened well since: a later refusal gets its one answer again
  el.shadowRoot.querySelector('iframe').contentDocument.body.textContent = REFUSED;
  el.shadowRoot.querySelector('iframe').dispatchEvent(new Event('load'));
  await settle();
  expect((await w.frame(el)) === 'Arx', 'answered again');
  detach(el);
});

test('a dashboard view opened again while the connection is down keeps quiet and recovers', async () => {
  const w = sleeper();
  const el = await mount({ view: 'events' }, w.hass);
  await w.frame(el);
  detach(el);
  clock.now += 20 * MINUTE;
  w.up = false;
  attach(el);
  await settle();
  expect(plain(el), JSON.stringify(shown(el)));
  w.up = true;
  await w.fire('ready');
  expect(w.request() && (await w.frame(el)) === 'Arx' && el._timer, JSON.stringify(shown(el)));
  detach(el);
});

test('a card that could not open tries again when the person is back; once it was open, a failure is told in plain words', async () => {
  const w = sleeper();
  w.up = false;
  const el = await mount({ view: 'events' }, w.hass);
  expect(shown(el).phase === 'error', 'the first opening names the reason, for whoever installs it');
  w.up = true;
  await w.back();
  expect((await w.frame(el)) === 'Arx', JSON.stringify(shown(el)));
  detach(el);
  clock.now += 20 * MINUTE;
  w.broken = true;
  attach(el);
  await settle();
  expect(shown(el).text && plain(el), JSON.stringify(shown(el)));
  w.broken = false;
  await w.back();
  expect((await w.frame(el)) === 'Arx', JSON.stringify(shown(el)));
  detach(el);
});

test('the timer that runs before the page is told it is visible opens the view again too', async () => {
  const w = sleeper();
  const el = await mount({ view: 'events' }, w.hass);
  await w.frame(el);
  const before = el.shadowRoot.querySelector('iframe');
  w.sleep(20 * MINUTE);
  await w.pass(4 * MINUTE);
  await w.back();
  expect(w.request() && el.shadowRoot.querySelector('iframe') !== before && (await w.frame(el)) === 'Arx', 'a new frame');
  detach(el);
});

test('a card that left the dashboard listens to nothing', async () => {
  const w = sleeper();
  const el = await mount({ view: 'events' }, w.hass);
  await w.frame(el);
  detach(el);
  w.calls.length = 0;
  w.sleep(20 * MINUTE);
  await w.back();
  await w.fire('online');
  await w.fire('ready');
  expect(w.calls.length === 0 && w.listeners.size === 0, `${w.calls.join(',')} ${w.listeners.size}`);
  attach(el);
  detach(el);
  attach(el);
  await settle();
  expect(w.listeners.size === 1, `one listener after moving twice: ${w.listeners.size}`);
  detach(el);
});

(async () => {
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`PASS ${name}`);
    } catch (err) {
      failed += 1;
      console.log(`FAIL ${name}\n     ${err && err.stack ? err.stack.split('\n').slice(0, 3).join('\n     ') : err}`);
    }
    for (const el of [...mounted]) detach(el);
  }
  console.log(`${tests.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
