import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-table';
import '../components/sw-badge';
import '../components/sw-button';
import '../components/sw-chip';
import '../components/sw-drawer';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-state-panel';
import type { TableColumn } from '../components/sw-table';
import type { StateKind } from '../components/sw-badge';
import type { IconName } from '../components/sw-icon';
import { can, isApi } from '../api/session';
import { describeError } from '../api/client';
import { navigate, parseRoute } from '../router';
import { phoneRestricted } from '../shell/phone';
import { firstFloor, loadTree } from '../api/catalog';
import { domainLabel, entityTone, fmtTime, listEntities, stateLabel, subscribeHa, type HaCatalogue, type HaEntity, type HaSyncState } from '../api/ha';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { syncDisconnectedText } from '../api/ha-sync-status';
import { tr } from '../i18n/msg/media';
import { ltrStyles } from '../styles/fragments';
import { canOpen } from '../shell/can-open';

interface Ent {
  id: string;
  name: string;
  domain: string;
  area: string;
  state: string;
  fresh: StateKind;
  placed: boolean;
  actions: string;
  [k: string]: unknown;
}

// i18n-keep-start: demo data: invented names, as the api demo stores
const ENTITIES: Ent[] = [
  { id: 'lock.main_door', name: 'דלת כניסה', domain: 'lock', area: 'לובי', state: 'נעול', fresh: 'live', placed: true, actions: 'נעילה / פתיחה (grant נפרד)' },
  { id: 'light.lobby', name: 'תאורת לובי', domain: 'light', area: 'לובי', state: 'דולק · 80%', fresh: 'live', placed: true, actions: 'הדלקה / כיבוי / עמעום' },
  { id: 'binary_sensor.hall_motion', name: 'תנועה באולם', domain: 'binary_sensor', area: 'אולם', state: 'ללא תנועה', fresh: 'live', placed: true, actions: 'קריאה בלבד' },
  { id: 'climate.hall', name: 'מזגן אולם', domain: 'climate', area: 'אולם', state: 'קירור · 23°', fresh: 'stale', placed: false, actions: 'יעד טמפרטורה (allowlist)' },
  { id: 'cover.parking_gate', name: 'שער חניה', domain: 'cover', area: 'חניה', state: 'סגור', fresh: 'live', placed: false, actions: 'פתיחה / סגירה (רגיש)' },
  { id: 'script.night_mode', name: 'מצב לילה', domain: 'script', area: '—', state: '—', fresh: 'unknown', placed: false, actions: 'חסום עד allowlist' },
  { id: 'sensor.power_main', name: 'צריכת חשמל', domain: 'sensor', area: 'חדר מכונות', state: '4.2 kW', fresh: 'live', placed: false, actions: 'קריאה בלבד' },
  { id: 'camera.intercom_m2', name: 'אינטרקום M2', domain: 'camera', area: 'כניסה', state: 'זמין', fresh: 'live', placed: false, actions: 'צפייה (provider נפרד)' },
];
// i18n-keep-end

export function domainIcon(domain: string): IconName {
  if (domain === 'lock' || domain === 'cover') return 'lock';
  if (domain === 'light' || domain === 'switch' || domain === 'fan') return 'light';
  if (domain === 'camera') return 'camera';
  if (domain === 'climate' || domain === 'script' || domain === 'scene' || domain === 'button' || domain === 'automation') return 'activity';
  return 'sensor';
}

/**
 * SC10 — HA entity catalogue and drawer. Against the backend it is the synced catalogue (read-only mirror of
 * Home Assistant, scoped by placements for floor users); the demo rows remain for the fixture screenshots.
 * Import ≠ placement ≠ control permission.
 *
 * 2026-09-30: this is a management page of הגדרות (`#/system/entities`, "קטלוג התקנים"), no longer a tab of the map; the
 * old address `#/explore/entities` redirects (nav.ts legacyRedirect). The shell offers it only to holders of
 * system.configure and this screen checks the same permission (the catalogue API itself is shared with other screens -
 * see docs/architecture/TABS_CONFIG.md). `?q=` from a search result fills the search box.
 */
@customElement('explore-entities')
export class ExploreEntities extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private selected: string | null = null;
  @state() private domain = 'all';
  @state() private q = '';
  @state() private area = '';
  @state() private onlyPlaced = false;
  @state() private cat: HaCatalogue | null = null;
  @state() private error = '';
  @state() private loading = false;
  @state() private sync: HaSyncState | null = null;
  @state() private firstFloorId: string | null = null;

  private stopWs: (() => void) | null = null;
  private searchTimer = 0;

  static styles = [css`
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      align-items: center;
    }
    .search {
      flex: 1;
      min-inline-size: 220px;
      max-inline-size: 420px;
    }
    .stage {
      position: relative;
      min-block-size: 420px;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 8px 14px;
      margin: 0;
      font-size: var(--sw-fs-sm);
    }
    dt {
      color: var(--sw-text-2);
    }
    dd {
      margin: 0;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 10px;
    }
    .attrs {
      margin-block-start: 10px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 3px 10px;
      direction: ltr;
      text-align: start;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .statusline {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    ${ltrStyles}
    /* R5-MAPS-297 (impeccable bolder, HOMEFABLE pattern): the drawer's key / value list is a well (surface 2, no hairlines) with the values as
       14/600 headings - the value is the answer; the keys stay the quiet column. The table itself is the shared sw-table (not touched). */
    dl {
      gap: 10px 14px;
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      align-items: center;
    }
    dt {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    dd {
      font-size: var(--sw-fs-lg); /* loop 2: the value is the answer - 15/600 heading ink */
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .attrs {
      padding: 10px 12px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
    }
    .note {
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
    }
  `, bubbleChrome];

  /** A backend session without system.configure at the installation: nothing is requested and nothing is shown. */
  private get forbidden(): boolean {
    return isApi() && !can('system.configure');
  }

  connectedCallback() {
    super.connectedCallback();
    this.q = parseRoute().params.get('q') ?? '';
    if (isApi() && !this.forbidden) {
      void this.load();
      void loadTree().then((t) => (this.firstFloorId = firstFloor(t)?.id ?? null)).catch(() => undefined);
      this.stopWs = subscribeHa((m) => {
        if (m.type === 'entity_state_changed' && this.cat) {
          const i = this.cat.entities.findIndex((e) => e.entity_id === m.entity.entity_id);
          if (i >= 0) {
            const next = [...this.cat.entities];
            next[i] = { ...next[i], ...m.entity, placements: next[i].placements, actions: next[i].actions };
            this.cat = { ...this.cat, entities: next };
          }
        } else if (m.type === 'heartbeat') this.sync = m.sync;
        else if (m.type === 'ha_sync_state' && this.sync) this.sync = { ...this.sync, connected: m.connected };
        else if (m.type === 'structure_changed') this.reloadForStructure(); // CR-007 HA refresh: area names, new entities
      });
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stopWs?.();
    this.stopWs = null;
  }

  /** A structure push while a load is in flight is remembered and served by ONE more load after it, never overlapped. */
  private structureAgain = false;
  private reloadForStructure() {
    if (this.loading) this.structureAgain = true; // load()'s finally runs it
    else void this.load();
  }

  private async load() {
    this.loading = true;
    this.error = '';
    try {
      this.cat = await listEntities({ domain: this.domain === 'all' ? undefined : this.domain, q: this.q || undefined, area: this.area || undefined, placed: this.onlyPlaced ? true : undefined, limit: 800 });
      this.sync = this.cat.sync;
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.loading = false;
      if (this.structureAgain) {
        this.structureAgain = false;
        void this.load();
      }
    }
  }

  private onSearch(v: string) {
    this.q = v;
    window.clearTimeout(this.searchTimer);
    this.searchTimer = window.setTimeout(() => void this.load(), 250);
  }

  private columns: TableColumn[] = [
    { key: 'name', label: tr('ישות'), render: (r) => html`<span style="display:inline-flex;align-items:center;gap:8px"><span style="display:grid;place-items:center;inline-size:26px;block-size:26px;border-radius:var(--sw-r-xs);background:var(--sw-accent-soft);color:var(--sw-accent)"><sw-icon name=${domainIcon(String(r.domain))} size=${13}></sw-icon></span><span><strong>${String(r.name)}</strong><div class="ltr" style="font-size:var(--sw-fs-xs);color:var(--sw-text-3)">${String(r.id)}</div></span></span>` },
    { key: 'domain', label: 'Domain', ltr: true },
    { key: 'area', label: tr('אזור') },
    { key: 'state', label: tr('מצב') },
    { key: 'fresh', label: tr('רעננות'), render: (r) => html`<sw-badge kind=${r.fresh as StateKind} label=${r.fresh === 'live' || r.fresh === 'neutral' ? tr('עדכני') : r.fresh === 'stale' ? tr('מיושן') : r.fresh === 'offline' ? tr('לא זמין') : tr('לא ידוע')}></sw-badge>` },
    { key: 'placed', label: tr('במפה'), render: (r) => (r.placed ? html`<sw-badge kind="recorded" label=${tr('מוצב')}></sw-badge>` : html`<span style="color:var(--sw-text-3)">${tr('לא')}</span>`) },
  ];

  private toRow(e: HaEntity): Ent {
    return {
      id: e.entity_id,
      name: e.name || e.original_name || e.entity_id,
      domain: e.domain,
      area: e.area_name ?? '—',
      state: stateLabel(e),
      fresh: entityTone(e),
      placed: Boolean(e.placements?.length),
      actions: e.actions?.length ? e.actions.map((a) => `${a.label}${a.sensitive ? tr(' (רגיש)') : ''}`).join(' / ') : tr('קריאה בלבד'),
    };
  }

  private renderApiDrawer(e: HaEntity) {
    const tone = entityTone(e);
    const attrs = Object.entries(e.attributes).filter(([k]) => k !== 'friendly_name' && k !== 'icon').slice(0, 14);
    return html`<sw-drawer open heading=${e.name || e.original_name || e.entity_id} subheading=${e.entity_id} @close=${() => (this.selected = null)}>
      <dl>
        <dt>${tr('מצב')}</dt><dd><sw-badge kind=${tone} label=${stateLabel(e)}></sw-badge></dd>
        <dt>Domain</dt><dd><span class="ltr">${e.domain}</span> · ${domainLabel(e.domain)}${e.device_class ? html` · <span class="ltr">${e.device_class}</span>` : nothing}</dd>
        <dt>${tr('אזור')}</dt><dd>${e.area_name ?? '—'}${e.ha_floor_name ? ` · ${e.ha_floor_name}` : ''}</dd>
        <dt>${tr('שינוי אחרון')}</dt><dd>${fmtTime(e.last_changed)}</dd>
        <dt>${tr('נראה לאחרונה')}</dt><dd>${fmtTime(e.state_seen_at)}${e.fresh ? '' : tr(' · הסנכרון מנותק')}</dd>
        <dt>${tr('אינטגרציה')}</dt><dd><span class="ltr">${e.platform ?? '—'}</span></dd>
        <dt>${tr('פעולות נתמכות')}</dt><dd>${e.actions?.length ? e.actions.map((a) => `${a.label}${a.sensitive ? tr(' (רגיש)') : ''}`).join(' / ') : tr('קריאה בלבד')}</dd>
        <dt>${tr('במפה')}</dt><dd>${e.placements?.length ? html`<span class="chips">${e.placements.map((p) => html`<sw-chip @click=${() => navigate(`/explore/floors/${p.floor_id}`)}>${p.floor_name}</sw-chip>`)}</span>` : tr('לא מוצב')}</dd>
      </dl>
      ${attrs.length ? html`<div class="attrs">${attrs.map(([k, v]) => html`<span>${k}</span><span>${typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>`)}</div>` : nothing}
      <div class="note">${tr('הקטלוג הוא שיקוף לקריאה בלבד של תשתית המערכת. הפעולות רצות בזהות המשתמש; שליטה מהמפה דורשת הרשאת ha.entity.control.')}</div>
      <div slot="footer">
        ${e.placements?.length
          ? html`${canOpen('#/explore/floors/f0') ? html`<sw-button variant="primary" icon="map" @click=${() => navigate(`/explore/floors/${e.placements![0].floor_id}`)}>${tr('הצג במפה')}</sw-button>` : nothing}`
          : phoneRestricted('structure') ? nothing /* placing on the map opens the plan editor: hidden on a phone with the structure option (owner decision 2026-09-30) */ : html`<sw-button variant="primary" icon="map" ?disabled=${!this.firstFloorId} title=${this.firstFloorId ? tr('פותח את עורך התוכנית עם הישות מוכנה להצבה') : tr('אין קומות עדיין')} @click=${() => this.firstFloorId && navigate(`/explore/floors/${this.firstFloorId}/edit`, { entity: e.entity_id })}>${tr('הצב במפה')}</sw-button>`}
      </div>
    </sw-drawer>`;
  }

  private renderApi() {
    const cat = this.cat;
    const sync = this.sync;
    const rows = cat ? cat.entities.map((e) => this.toRow(e)) : [];
    const domains = cat ? Object.entries(cat.domains).sort((a, b) => b[1] - a[1]) : [];
    const ent = cat?.entities.find((e) => e.entity_id === this.selected);
    const total = domains.reduce((n, [, c]) => n + c, 0);
    const sub = sync
      ? `${tr('{total} ישויות בקטלוג', { total })} · ${sync.connected ? tr('סנכרון פעיל · גרסה {version}', { version: sync.ha_version ?? '' }) : tr('הסנכרון {state}', { state: syncDisconnectedText(sync.last_error) })}`
      : tr('טוען את הקטלוג…');
    return html`
      <sw-page crumbs=${tr('הגדרות')} heading=${tr('קטלוג ההתקנים')} subheading=${sub}>
        <sw-button slot="actions" icon="refresh" ?disabled=${this.loading} @click=${() => this.load()}>${tr('רענון')}</sw-button>
        <div class="filters">
          <sw-field class="search"><input type="search" placeholder=${tr('חיפוש לפי שם, entity_id או אזור')} .value=${this.q} @input=${(e: Event) => this.onSearch((e.target as HTMLInputElement).value)} /></sw-field>
          <sw-field><select aria-label=${tr('אזור')} @change=${(e: Event) => { this.area = (e.target as HTMLSelectElement).value; void this.load(); }}><option value="">${tr('כל האזורים')}</option>${(cat?.areas ?? []).map((a) => html`<option value=${a.area_id} ?selected=${a.area_id === this.area}>${a.area_name ?? a.area_id}</option>`)}</select></sw-field>
          <sw-chip ?selected=${this.onlyPlaced} icon="map" @click=${() => { this.onlyPlaced = !this.onlyPlaced; void this.load(); }}>${tr('מוצבות בלבד')}</sw-chip>
        </div>
        <div class="filters">
          <sw-chip ?selected=${this.domain === 'all'} count=${total} @click=${() => { this.domain = 'all'; void this.load(); }}>${tr('הכל')}</sw-chip>
          ${domains.map(([d, n]) => html`<sw-chip ?selected=${d === this.domain} count=${n} @click=${() => { this.domain = d; void this.load(); }}><span class="ltr">${d}</span></sw-chip>`)}
        </div>
        <div class="stage">
          ${this.error
            ? html`<sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.load()}></sw-state-panel>`
            : !cat
              ? html`<sw-state-panel state="loading"></sw-state-panel>`
              : !rows.length
                ? html`<sw-state-panel icon=${total ? 'filter' : 'list'} state="empty" heading=${total ? tr('אין ישויות שתואמות את הסינון') : tr('הקטלוג ריק')} hint=${total ? tr('נקה את החיפוש או בחר domain אחר.') : sync?.connected ? tr('ההסנכרון פעיל אך טרם התקבלו מצבים.') : tr('לא מחובר לתשתית המערכת. בדוק בהגדרות → כללי.')}></sw-state-panel>`
                : html`<sw-table .columns=${this.columns} .rows=${rows} .selected=${this.selected} @row-select=${(e: CustomEvent<{ id: string }>) => (this.selected = e.detail.id)}></sw-table>`}
          ${ent ? this.renderApiDrawer(ent) : nothing}
        </div>
      </sw-page>
    `;
  }

  render() {
    if (this.forbidden) return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('קטלוג ההתקנים')}><sw-state-panel state="forbidden" data-entities-forbidden></sw-state-panel></sw-page>`;
    if (isApi()) return this.renderApi();
    const domains = ['all', ...new Set(ENTITIES.map((e) => e.domain))];
    const rows = ENTITIES.filter((e) => this.domain === 'all' || e.domain === this.domain);
    const ent = ENTITIES.find((e) => e.id === this.selected);
    return html`
      <sw-page crumbs=${tr('הגדרות')} heading=${tr('קטלוג ההתקנים')} subheading=${tr('{n} ישויות מורשות לחיבור · הצבה על המפה ושליטה הן הרשאות נפרדות · נתוני הדגמה', { n: ENTITIES.length })}>
        <sw-button slot="actions" icon="refresh">${tr('סנכרון')}</sw-button>
        <div class="filters">
          <sw-field class="search"><input type="search" placeholder=${tr('חיפוש לפי שם, entity_id או אזור')} /></sw-field>
          ${domains.map((d) => html`<sw-chip ?selected=${d === this.domain} @click=${() => (this.domain = d)}>${d === 'all' ? tr('הכל') : d}</sw-chip>`)}
        </div>
        <div class="stage">
          <sw-table .columns=${this.columns} .rows=${rows} .selected=${this.selected} @row-select=${(e: CustomEvent<{ id: string }>) => (this.selected = e.detail.id)}></sw-table>
          ${ent
            ? html`<sw-drawer open heading=${ent.name} subheading=${ent.id} @close=${() => (this.selected = null)}>
                <dl>
                  <dt>${tr('מצב')}</dt><dd><sw-badge kind=${ent.fresh} label=${ent.state}></sw-badge></dd>
                  <dt>Domain</dt><dd><span class="ltr">${ent.domain}</span></dd>
                  <dt>${tr('אזור')}</dt><dd>${ent.area}</dd>
                  <dt>${tr('פעולות נתמכות')}</dt><dd>${ent.actions}</dd>
                  <dt>${tr('במפה')}</dt><dd>${ent.placed ? tr('קומה 0') : tr('לא מוצב')}</dd>
                </dl>
                <div class="note">${tr('ישות מ־domain לא מוכר מקבלת כרטיס כללי לקריאה בלבד. scripts ו־scenes חסומים עד allowlist.')}</div>
                <div slot="footer">
                  <sw-button variant="primary" icon="map">${ent.placed ? tr('הצג במפה') : tr('הצב במפה')}</sw-button>
                  <sw-button variant="ghost">${tr('פתח בתשתית המערכת')}</sw-button>
                </div>
              </sw-drawer>`
            : ''}
        </div>
      </sw-page>
    `;
  }
}
