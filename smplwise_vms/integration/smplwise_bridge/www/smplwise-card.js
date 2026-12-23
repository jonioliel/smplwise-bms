/*
 * SMPLWISE Lovelace card (T056) — a thin wrapper that shows a VMS screen inside a Home Assistant dashboard.
 *
 * It embeds the add-on's own Ingress page, so the person is who Home Assistant says they are and the VMS applies
 * its own roles; the card holds no secret, creates no entity and cannot bypass a permission. Views: camera, map,
 * events, health, wall (the same screens as the main interface, chrome hidden with embed=1).
 *
 *   type: custom:smplwise-card
 *   view: camera            # camera | map | events | health | wall
 *   camera: <camera id>     # for view: camera (the id shown in the VMS camera page URL)
 *   floor: <floor id>       # for view: map
 *   height: 360             # px, optional
 *   title: Entrance         # optional
 *   addon: <slug>           # optional override, e.g. 1a2b3c4d_smplwise_vms or local_smplwise_vms
 *   ingress_url: /api/hassio_ingress/<token>   # optional override, skips the add-on lookup entirely
 *
 * The visual editor (getConfigElement) edits view, camera, floor, height and title; addon and ingress_url are
 * YAML-only overrides.
 *
 * Finding the add-on (0.2.2): the slug carries a per-repository prefix that Home Assistant generates at install
 * time, so it is discovered, never assumed. Order:
 *   1. cfg.ingress_url, when set, is used as is.
 *   2. cfg.addon, when set, is the slug.
 *   3. The add-on sidebar panel in hass.panels (url_path is the slug; config.addon on current Home Assistant,
 *      config.ingress on older releases). The add-on sets panel_admin: false, so every user sees it.
 *   4. The Supervisor add-on list (websocket supervisor/api GET /addons, answer {addons: [{slug, name, ...}]}),
 *      admin users only: the entry whose slug is smplwise_vms or ends with _smplwise_vms.
 * The ingress URL then comes from the add-on info (ingress_url).
 *
 * Supervisor transport (0.10.11, HA2612-COMPAT-2580): Home Assistant 2026.12 made the websocket command supervisor/api
 * admin-only and added three dedicated commands that a non-admin may call for an add-on whose sidebar panel is not
 * admin-only (ours sets panel_admin: false):
 *   supervisor/ingress/info {slug}                -> {name, slug, version, state, ingress_url}
 *   supervisor/ingress/session {slug}             -> {session}
 *   supervisor/ingress/validate_session {session} -> (empty result)
 * The card uses them first. An older Home Assistant answers them with unknown_command; the card then falls back to
 * supervisor/api (GET /addons/<slug>/info, POST /ingress/session, POST /ingress/validate_session), where non-admins were
 * still allowed, and remembers that per connection. Any other refusal is shown as is (no fallback: supervisor/api would
 * refuse a non-admin on 2026.12 too). The admin-only add-on list (step 4) stays on supervisor/api. The REST proxy
 * /api/hassio/ is never used: it refuses addons, addons/<slug>/info and ingress/session with 401.
 *
 * Ingress session: a Supervisor session lives 15 minutes unless validated. The card validates it every 4 minutes
 * while attached; a failed keep-alive takes a fresh session and cookie without reloading the iframe, and a card
 * re-attached after a view switch validates at once and reconnects when its session expired meanwhile.
 *
 * After the device slept (0.10.13, DASH-CARD-WAKE-2810): the timer does not run while a phone sleeps, so the session is over when
 * the person comes back. The card therefore checks it at once when the page is visible again, when the network is back and when
 * Home Assistant's connection is back; a session that ended is replaced and the view opens again (at the view of the
 * configuration), because whatever the page inside asked meanwhile was refused. A lost connection says nothing about the session:
 * the card waits for the connection. A frame that shows the Supervisor's refusal is answered with one fresh session per
 * keep-alive period, never in a loop. Once the view was open, a failure is told in plain words without its reason.
 */
(function () {
  const VERSION = '0.10.13';
  const VIEWS = ['camera', 'map', 'events', 'health', 'wall'];
  const MIN_HEIGHT = 100;
  const KEEP_ALIVE_MS = 4 * 60 * 1000;
  const SESSION_MS = 15 * 60 * 1000; // the Supervisor ends a session this long after its last use
  const REFUSED_PAGE = '401: Unauthorized'; // all the Supervisor answers to a page whose session ended
  const VIEW_LABELS = { camera: 'מצלמה', map: 'מפה', events: 'אירועים', health: 'בריאות המערכת', wall: 'קיר מצלמות' };

  function routeFor(config) {
    const view = config.view || 'events';
    if (view === 'camera') return config.camera ? `/live/cameras/${encodeURIComponent(config.camera)}` : '/live';
    if (view === 'map') return config.floor ? `/explore/floors/${encodeURIComponent(config.floor)}` : '/explore/sites';
    if (view === 'health') return '/system';
    if (view === 'events') return '/investigate/events';
    if (view === 'wall') return '/live/wall';
    return '/live';
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function isOurSlug(slug) {
    return typeof slug === 'string' && (slug === 'smplwise_vms' || slug.endsWith('_smplwise_vms'));
  }

  // A readable reason from whatever a failed call rejected with:
  //   hass.callWS  -> {code, message}                          (home-assistant-js-websocket)
  //   hass.callApi -> {error, status_code, body}               (frontend src/util/hass-call-api.ts)
  //   the Supervisor's own error body inside it -> {result: 'error', message}
  //   a plain Error thrown here -> .message
  function reasonOf(err) {
    if (err === undefined || err === null) return 'unknown error';
    if (typeof err === 'string') return err;
    if (typeof err !== 'object') return String(err);
    // home-assistant-js-websocket rejects a lost connection with the whole result message {type, success, error}
    if (err.error && typeof err.error === 'object') return reasonOf(err.error);
    const parts = [];
    if (typeof err.message === 'string' && err.message) {
      parts.push(err.code !== undefined && err.code !== null && err.code !== '' ? `${err.code}: ${err.message}` : err.message);
    } else if (err.code !== undefined && err.code !== null && err.code !== '') {
      parts.push(String(err.code));
    }
    if (typeof err.error === 'string' && err.error) parts.push(err.error);
    const body = err.body;
    if (body && typeof body === 'object' && typeof body.message === 'string' && body.message) parts.push(body.message);
    else if (typeof body === 'string' && body.trim()) parts.push(body.trim().slice(0, 160));
    if (parts.length) return parts.join(' - ');
    try {
      const json = JSON.stringify(err);
      if (json && json !== '{}') return json.slice(0, 200);
    } catch (_e) {
      /* fall through */
    }
    return 'unknown error';
  }

  // One Supervisor call through the websocket command the Home Assistant frontend itself uses; the answer is the
  // Supervisor's data object, already unwrapped.
  function supervisor(hass, endpoint, method, data) {
    const msg = { type: 'supervisor/api', endpoint, method };
    if (data) msg.data = data;
    return hass.callWS(msg);
  }

  // The dedicated ingress commands of Home Assistant 2026.12 (see the header). Whether this connection knows them is
  // remembered per websocket connection (hass is a new object on every state change, hass.connection is not).
  const LEGACY_INGRESS = new WeakMap();
  function connectionKey(hass) {
    return (hass && hass.connection && typeof hass.connection === 'object' && hass.connection) || hass;
  }
  function innerError(err) {
    return err && typeof err === 'object' && err.error && typeof err.error === 'object' ? err.error : err;
  }
  function isUnknownCommand(err) {
    const e = innerError(err);
    return Boolean(e && typeof e === 'object' && e.code === 'unknown_command');
  }
  // ERR_CONNECTION_LOST of home-assistant-js-websocket, bare or inside a result message: the question was not answered
  function isConnectionLost(err) {
    const e = innerError(err);
    return err === 3 || Boolean(e && typeof e === 'object' && e.code === 3);
  }
  async function viaIngress(hass, msg, legacy) {
    const key = connectionKey(hass);
    if (LEGACY_INGRESS.get(key) !== true) {
      try {
        return await hass.callWS(msg);
      } catch (err) {
        if (!isUnknownCommand(err)) throw err;
        LEGACY_INGRESS.set(key, true); // Home Assistant before 2026.12
      }
    }
    return legacy();
  }
  function ingressInfo(hass, slug) {
    return viaIngress(hass, { type: 'supervisor/ingress/info', slug }, () => supervisor(hass, `/addons/${slug}/info`, 'get'));
  }
  function ingressSession(hass, slug) {
    // without a slug (an ingress_url override and no sidebar panel) only supervisor/api can open a session
    if (!slug) return supervisor(hass, '/ingress/session', 'post');
    return viaIngress(hass, { type: 'supervisor/ingress/session', slug }, () => supervisor(hass, '/ingress/session', 'post'));
  }
  function validateSession(hass, session) {
    return viaIngress(hass, { type: 'supervisor/ingress/validate_session', session }, () =>
      supervisor(hass, '/ingress/validate_session', 'post', { session }),
    );
  }
  // {session: 'x'} from both transports; tolerate the Supervisor's own envelope and a nested session object
  function sessionOf(created) {
    if (!created || typeof created !== 'object') return null;
    const raw = created.session !== undefined ? created.session : created.data && created.data.session;
    if (typeof raw === 'string') return raw || null;
    if (raw && typeof raw === 'object' && typeof raw.session === 'string') return raw.session || null;
    return null;
  }

  function slugFromPanels(hass) {
    const panels = (hass && hass.panels) || {};
    for (const panel of Object.values(panels)) {
      if (!panel || typeof panel !== 'object') continue;
      const config = panel.config || {};
      for (const candidate of [config.addon, config.ingress, panel.url_path]) {
        if (isOurSlug(candidate)) return candidate;
      }
    }
    return null;
  }

  async function slugFromAddonList(hass) {
    const answer = await supervisor(hass, '/addons', 'get');
    // /addons lists installed add-ons only; newer Supervisors also answer {apps: [...]} on /apps, accept either key
    const list = (answer && (answer.addons || answer.apps || (answer.data && (answer.data.addons || answer.data.apps)))) || [];
    const ours = list.filter((a) => a && isOurSlug(a.slug));
    return ours.length ? ours[0].slug : null;
  }

  class SmplwiseCard extends HTMLElement {
    constructor() {
      super();
      this._onBack = () => void this._check(true);
      this._onVisible = () => {
        if (document.visibilityState !== 'hidden') void this._check(true);
      };
    }

    static getStubConfig() {
      return { view: 'events', height: 360 };
    }

    static getConfigElement() {
      return document.createElement('smplwise-card-editor');
    }

    setConfig(config) {
      if (!config || typeof config !== 'object') throw new Error('smplwise-card: config is required');
      if (config.view && !VIEWS.includes(config.view)) throw new Error(`smplwise-card: view must be one of ${VIEWS.join(', ')}`);
      this._config = { height: 360, ...config };
      const target = `${config.addon || ''}|${config.ingress_url || ''}`;
      if (this._hass && target !== this._target) {
        void this._connect();
        return;
      }
      this._render();
    }

    set hass(hass) {
      const first = !this._hass;
      this._hass = hass;
      if (this.isConnected) this._listen();
      if (first) void this._connect();
    }

    getCardSize() {
      return Math.max(1, Math.round((this._config?.height || 360) / 50));
    }

    connectedCallback() {
      this._listen();
      // Lovelace detaches a card on a view switch and re-attaches it later; the iframe reloads with the old cookie.
      // A Supervisor ingress session lives 15 minutes unless validated, so check it now and open a fresh one if it
      // expired while the card was away.
      if (this._session && !this._timer) void this._revalidate(this._session);
    }

    disconnectedCallback() {
      if (this._timer) window.clearInterval(this._timer);
      this._timer = null;
      document.removeEventListener('visibilitychange', this._onVisible);
      document.removeEventListener('resume', this._onVisible);
      window.removeEventListener('online', this._onBack);
      if (this._connection) this._connection.removeEventListener('ready', this._onBack);
      this._connection = null;
    }

    _listen() {
      // adding the same listener again does nothing for the page and the window; the connection keeps a list, so once per connection
      document.addEventListener('visibilitychange', this._onVisible);
      document.addEventListener('resume', this._onVisible);
      window.addEventListener('online', this._onBack);
      const connection = this._hass && this._hass.connection;
      if (!connection || connection === this._connection || typeof connection.addEventListener !== 'function') return;
      if (this._connection) this._connection.removeEventListener('ready', this._onBack);
      this._connection = connection;
      connection.addEventListener('ready', this._onBack);
    }

    async _revalidate(session) {
      const hass = this._hass;
      if (!hass) return;
      try {
        await validateSession(hass, session);
        if (this.isConnected && this._session === session) this._keepSession();
      } catch (err) {
        if (this._session !== session) return; // a newer attempt already replaced it
        if (isConnectionLost(err)) {
          this._show('away'); // the frame is loading without a connection; the view opens when it is back
          if (this.isConnected) this._keepSession();
          return;
        }
        this._session = null;
        if (this.isConnected) void this._connect();
      }
    }

    // The regular check (back = false), or the person, the network or the connection is back (back = true). One at a time.
    async _check(back) {
      const phase = this._state && this._state.phase;
      if (this._checking || !this._hass || !phase || phase === 'connecting') return;
      this._checking = true;
      try {
        if (!this._session || (back && phase === 'error')) await this._connect();
        else await this._checkSession(this._hass, this._session, back);
      } finally {
        this._checking = false;
      }
    }

    async _checkSession(hass, session, back) {
      let reopen = false;
      try {
        await validateSession(hass, session);
        if (this._session === session) this._validAt = Date.now();
      } catch (err) {
        if (isConnectionLost(err)) return; // not an answer about the session; asked again when the connection is back
        // while the card is on screen the page inside only needs the new cookie for its next request; after a sleep it was refused already
        reopen = back || Date.now() - this._validAt > SESSION_MS;
        if (!(await this._renewSession(session))) return; // the next check tries again
      }
      if (!this._base) return; // the configuration changed meanwhile and opens the view itself
      if (reopen || this._state.phase === 'away' || this._frameRefused()) this._show('ready');
    }

    // a fresh session and cookie without touching the iframe; false when there is none (or a newer attempt already took one)
    async _renewSession(old) {
      const hass = this._hass;
      if (!hass || this._session !== old) return false;
      try {
        const session = sessionOf(await ingressSession(hass, this._slug));
        if (!session || this._session !== old) return false;
        this._ingressCookie(session);
        this._session = session;
        this._validAt = Date.now();
        if (this.isConnected) this._keepSession();
        return true;
      } catch (_err) {
        return false;
      }
    }

    _frame() {
      return this._root ? this._root.querySelector('iframe') : null;
    }

    _frameRefused() {
      try {
        const page = this._frame().contentDocument;
        return page.body.textContent.trim() === REFUSED_PAGE;
      } catch (_err) {
        return false; // no frame, or a page of another origin (an ingress_url override)
      }
    }

    // the frame loaded; a refusal gets one fresh session per keep-alive period, then the card waits for the next check
    async _frameLoaded(frame) {
      if (frame !== this._frame() || !this._frameRefused()) return;
      const answered = this._answeredAt !== undefined && Date.now() - this._answeredAt < KEEP_ALIVE_MS;
      if (!answered) this._answeredAt = Date.now();
      const renewed = !answered && (await this._renewSession(this._session));
      if (frame === this._frame()) this._show(renewed ? 'ready' : 'away');
    }

    _show(phase) {
      this._state = { phase };
      this._render();
    }

    _ingressCookie(session) {
      // the same cookie the Home Assistant frontend sets when it opens an add-on panel; scoped to the ingress path
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `ingress_session=${session}; path=/api/hassio_ingress/; SameSite=Strict${secure}`;
    }

    _keepSession() {
      // validate every few minutes like the Home Assistant panel does
      if (this._timer) window.clearInterval(this._timer);
      this._timer = window.setInterval(() => void this._check(false), KEEP_ALIVE_MS);
    }

    // {url, slug}: the slug also opens the ingress session on Home Assistant 2026.12 (null only for an ingress_url
    // override whose add-on is neither named nor in the sidebar)
    async _resolveIngressUrl(hass, cfg) {
      if (cfg.ingress_url) return { url: cfg.ingress_url, slug: cfg.addon || slugFromPanels(hass) || null };
      let slug = cfg.addon || slugFromPanels(hass);
      if (!slug) {
        try {
          slug = await slugFromAddonList(hass);
        } catch (err) {
          // the add-on list is for Home Assistant admins only; say so rather than a bare "Unauthorized"
          throw new Error(`התוסף SmplWise Arx לא נמצא בסרגל הצדדי, ורשימת התוספים לא נקראה (היא זמינה למנהלי Home Assistant בלבד): ${reasonOf(err)}`);
        }
      }
      if (!slug) throw new Error('התוסף SmplWise Arx לא נמצא בין התוספים המותקנים');
      let info;
      try {
        info = await ingressInfo(hass, slug);
      } catch (err) {
        throw new Error(`פרטי התוסף ${slug} לא נקראו: ${reasonOf(err)}`);
      }
      const url = info && (info.ingress_url || (info.data && info.data.ingress_url));
      if (!url) throw new Error(`לתוסף ${slug} אין כתובת Ingress (האם התוסף מותקן?)`);
      return { url, slug };
    }

    async _connect() {
      const hass = this._hass;
      const cfg = this._config || {};
      const target = `${cfg.addon || ''}|${cfg.ingress_url || ''}`;
      if (this._target !== target) this._base = null;
      this._target = target;
      this._state = { phase: 'connecting' };
      this._render();
      let state;
      let base = null;
      try {
        if (!hass || typeof hass.callWS !== 'function') throw new Error('Home Assistant connection is not ready');
        const { url: ingressUrl, slug } = await this._resolveIngressUrl(hass, cfg);
        this._slug = slug;
        // an Ingress session is required for the iframe
        let created;
        try {
          created = await ingressSession(hass, slug);
        } catch (err) {
          throw new Error(`לא נפתח חיבור Ingress: ${reasonOf(err)}`);
        }
        const session = sessionOf(created);
        if (session) {
          this._ingressCookie(session);
          this._session = session;
          this._validAt = Date.now();
          this._keepSession();
        }
        base = String(ingressUrl).replace(/\/$/, '');
        state = { phase: 'ready' };
      } catch (err) {
        // the reason helps whoever installs the card; once the view was open the card only says that it will come back, and tries
        state = this._base ? { phase: 'away' } : { phase: 'error', message: reasonOf(err) };
      }
      if (this._target !== target) return; // a newer config started its own attempt
      if (base) this._base = base;
      else if (this._base && this.isConnected) this._keepSession();
      this._state = state;
      this._render();
    }

    _render() {
      const cfg = this._config || {};
      const st = this._state || { phase: 'idle' };
      const h = Math.max(MIN_HEIGHT, Number(cfg.height) || 360);
      if (!this._root) {
        this._root = this.attachShadow({ mode: 'open' });
      }
      const title = cfg.title ? `<div class="t">${esc(cfg.title)}</div>` : '';
      let body = '';
      if (st.phase === 'ready') {
        const src = `${this._base}/#${routeFor(cfg)}?embed=1`;
        body = `<iframe src="${esc(src)}" title="SmplWise Arx" allow="fullscreen; autoplay" style="border:0;inline-size:100%;block-size:${h}px;display:block"></iframe>`;
      } else if (st.phase === 'error') {
        body = `<div class="msg">SMPLWISE: לא ניתן לפתוח את התצוגה (${esc(st.message)}). ודא שהתוסף SmplWise Arx מותקן, פועל ומוצג בסרגל הצדדי (Show in sidebar), או הוסף <code>addon</code> או <code>ingress_url</code> להגדרת הכרטיס.</div>`;
      } else if (st.phase === 'away') {
        body = `<div class="msg">SmplWise Arx: אין חיבור כרגע. התצוגה תחזור לבד.</div>`;
      } else {
        body = `<div class="msg">SMPLWISE: מתחבר…</div>`;
      }
      this._root.innerHTML = `<style>
        :host { display: block; }
        ha-card { overflow: hidden; }
        .t { padding: 12px 16px 0; font-weight: 600; }
        .msg { padding: 16px; color: var(--secondary-text-color, #666); font-size: 14px; direction: rtl; }
        code { direction: ltr; unicode-bidi: embed; }
      </style><ha-card>${title}${body}</ha-card>`;
      const frame = this._frame();
      if (frame) frame.addEventListener('load', () => void this._frameLoaded(frame));
    }
  }

  // The visual editor: Lovelace calls setConfig(config) and sets hass; every change is reported with a
  // config-changed event (bubbles, composed) whose detail is {config}.
  class SmplwiseCardEditor extends HTMLElement {
    setConfig(config) {
      this._config = { ...(config || {}) };
      this._build();
      this._sync();
    }

    set hass(hass) {
      this._hass = hass;
    }

    _build() {
      if (this._root) return;
      this._root = this.attachShadow({ mode: 'open' });
      const options = VIEWS.map((v) => `<option value="${v}">${esc(VIEW_LABELS[v])} (${v})</option>`).join('');
      this._root.innerHTML = `<style>
        :host { display: block; }
        .form { display: grid; gap: 12px; direction: rtl; }
        label { display: grid; gap: 4px; font-size: 14px; color: var(--primary-text-color, #212121); }
        select, input {
          font: inherit; padding: 8px; border-radius: 6px; box-sizing: border-box; inline-size: 100%;
          border: 1px solid var(--divider-color, #ccc);
          background: var(--card-background-color, #fff); color: var(--primary-text-color, #212121);
        }
        input[type=number] { direction: ltr; }
        .hint { font-size: 12px; color: var(--secondary-text-color, #666); }
        [hidden] { display: none; }
      </style>
      <div class="form">
        <label>תצוגה<select data-key="view">${options}</select></label>
        <label data-for="camera">מזהה מצלמה (camera)<input data-key="camera" type="text" dir="ltr" autocomplete="off"></label>
        <label data-for="map">מזהה קומה (floor)<input data-key="floor" type="text" dir="ltr" autocomplete="off"></label>
        <label>גובה בפיקסלים (height)<input data-key="height" type="number" min="100" step="10"></label>
        <label>כותרת (title)<input data-key="title" type="text" autocomplete="off"></label>
        <div class="hint">addon ו־ingress_url נקבעים ב־YAML בלבד, כשהתוסף לא נמצא אוטומטית.</div>
      </div>`;
      for (const el of this._root.querySelectorAll('[data-key]')) {
        const eventName = el.tagName === 'SELECT' ? 'change' : 'input';
        el.addEventListener(eventName, () => this._changed(el.dataset.key, el.value));
      }
    }

    _sync() {
      const cfg = this._config || {};
      const view = VIEWS.includes(cfg.view) ? cfg.view : 'events';
      const active = this._root.activeElement;
      for (const el of this._root.querySelectorAll('[data-key]')) {
        if (el === active) continue; // do not move the caret while the person types
        const key = el.dataset.key;
        const value = key === 'view' ? view : cfg[key] === undefined || cfg[key] === null ? '' : String(cfg[key]);
        if (el.value !== value) el.value = value;
      }
      this._root.querySelector('[data-for="camera"]').hidden = view !== 'camera';
      this._root.querySelector('[data-for="map"]').hidden = view !== 'map';
    }

    _changed(key, raw) {
      const next = { ...(this._config || {}) };
      if (key === 'height') {
        const n = Number(raw);
        if (raw === '' || !Number.isFinite(n) || n <= 0) delete next.height;
        else next.height = Math.max(MIN_HEIGHT, Math.round(n));
      } else if (raw === '' || raw === undefined || raw === null) {
        delete next[key];
      } else {
        next[key] = raw;
      }
      this._config = next;
      this._sync();
      const event = new Event('config-changed', { bubbles: true, composed: true });
      event.detail = { config: next };
      this.dispatchEvent(event);
    }
  }

  if (!customElements.get('smplwise-card-editor')) customElements.define('smplwise-card-editor', SmplwiseCardEditor);
  if (!customElements.get('smplwise-card')) customElements.define('smplwise-card', SmplwiseCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === 'smplwise-card')) {
    window.customCards.push({ type: 'smplwise-card', name: 'SmplWise Arx', description: 'מצלמה, מפה, אירועים או בריאות מ־SmplWise Arx בתוך הדשבורד (זהות HA, הרשאות VMS)', preview: false });
  }
  window.SMPLWISE_CARD_VERSION = VERSION;
})();
