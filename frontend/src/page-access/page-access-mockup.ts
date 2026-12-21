import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-segmented';
import '../components/sw-chip-choice';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-avatar';
import '../components/sw-icon';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import type { IconName } from '../components/sw-icon';
import { ToastController } from '../components/toast-controller';
import { navigate, parseRoute } from '../router';
import type { Can } from '../shell/nav';
import { pt, type PageAccessKey } from '../i18n/page-access';
import './page-tree';
import './recorders';
import './user-frame';
import type { PagesToggle, RowState } from './page-tree';
import {
  allPages, applyTemplate, chosen, needOf, pageAreas, pagesOf, permitted, recordingsClosed, rightsOf, templateOf, withPages,
  type AccessMode, type PageAccess, type PageArea, type RecorderAccess, type Template,
} from './model';
import { NEW_PAGES, SAVED_VIEWS, SOURCES, SUBJECTS, canOf, moduleOff, subjectOf, viewName, type Subject } from './fixtures';

type Tab = 'pages' | 'recorders' | 'preview';
type Layout = 'wide' | 'mid' | 'phone';
interface Draft {
  access: PageAccess;
  recorders: RecorderAccess;
  /** Permissions the administrator added from the "a permission is missing" notice (codes, never shown). */
  extra: ReadonlySet<string>;
  /** New pages someone already decided about. */
  decided: ReadonlySet<string>;
}
interface Note {
  id: string;
  tone: 'warn' | 'info';
  icon: IconName;
  text: string;
  actions?: TemplateResult;
}

const draftOf = (s: Subject): Draft => ({ access: s.access, recorders: s.recorders, extra: new Set(), decided: new Set() });

/**
 * PAGE-ACCESS-2770 (MOCKUP, for the owner's approval; nothing is saved and nothing reaches a server): the page access of a user or a
 * role - which pages they open (all by permission / only the chosen ones / all but the chosen ones), ready templates, the home page,
 * access by recorder, and a live preview of what the user gets. `#/mockup/page-access/denied` is the page a blocked address opens.
 * Not in the menu; fetched only when its address is opened (shell/lazy-screens.ts). Query: user, tab, area, q, dlg (views|need), pv (shut).
 * A control screen: it never scrolls (the tree pages its lists; tests/unit-page-access-2770.spec.ts holds the rules).
 */
@customElement('page-access-mockup')
export class PageAccessMockup extends LitElement {
  @state() private who = 'dana';
  @state() private tab: Tab = 'pages';
  @state() private area = 'security';
  @state() private query = '';
  @state() private denied = false;
  @state() private pvShut = false;
  @state() private layout: Layout = 'wide';
  @state() private drafts: Record<string, Draft> = {};
  @state() private viewsDlg: string[] | null = null;
  @state() private needDlg = false;
  private readonly areas: readonly PageArea[] = pageAreas();
  private readonly toaster = new ToastController(this, { ms: 3000 });
  private ro?: ResizeObserver;
  /** The address named the area (else a phone starts at the grid of areas). */
  private areaAsked = false;
  private readonly onHash = () => this.readRoute();

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      block-size: 100%;
      overflow: hidden;
      --pa-gap: var(--sw-s-4);
    }
    sw-page {
      flex: 1;
      block-size: 100%;
      min-block-size: 0;
      padding-block-end: 0;
      display: flex;
      flex-direction: column;
    }
    .who {
      min-inline-size: 220px;
    }
    .who select {
      font-weight: var(--sw-fw-semibold);
    }
    .demo {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(340px, 400px);
      gap: var(--pa-gap);
      padding-block-end: var(--sw-s-4);
    }
    :host([data-layout='mid']) .grid,
    :host([data-layout='phone']) .grid {
      grid-template-columns: minmax(0, 1fr);
    }
    sw-card {
      min-block-size: 0;
    }
    .main > * {
      flex: none;
    }
    .main > page-access-tree,
    .main > .main {
      flex: 1 1 0;
    }
    .foot .push {
      margin-inline-start: auto;
    }
    .main {
      flex: 1;
      block-size: 100%;
      box-sizing: border-box;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    /* the person: avatar, name, role and place; the tabs at the end */
    .strip {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex: none;
      min-inline-size: 0;
    }
    .strip .id {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      flex: 1;
    }
    .strip b {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .strip .id span {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .rolechip {
      display: grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      border-radius: 50%;
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      flex: none;
    }
    .hr {
      block-size: 1px;
      background: var(--sw-border);
      flex: none;
      margin-inline: calc(-1 * var(--sw-card-pad, 18px));
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-4);
      flex: none;
      min-inline-size: 0;
    }
    .row .push {
      margin-inline-start: auto;
    }
    .lbl {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    .home {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .home sw-field {
      min-inline-size: 200px;
    }
    .search {
      inline-size: min(260px, 100%);
    }
    .legend {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .legend i {
      display: inline-grid;
      place-items: center;
      inline-size: 14px;
      block-size: 14px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .notes {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      flex: none;
    }
    .note {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      min-block-size: 40px;
      padding: 4px 6px 4px 12px;
      padding-inline: 12px 6px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .note.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .note.info {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .note sw-icon {
      flex: none;
    }
    .note .t {
      flex: 1;
      min-inline-size: 0;
    }
    .note .acts {
      display: flex;
      gap: var(--sw-s-1);
      flex: none;
    }
    page-access-tree {
      flex: 1;
      min-block-size: 0;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex: none;
      padding-block-start: var(--sw-s-3);
      border-block-start: 1px solid var(--sw-border);
    }
    .saved {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 28px;
      padding: 2px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    /* the preview */
    .pv {
      flex: 1;
      block-size: 100%;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .pv page-access-frame {
      flex: none;
      aspect-ratio: 10 / 9;
    }
    :host([data-layout='phone']) .pv page-access-frame {
      flex: 1 1 0;
      min-block-size: 0;
      aspect-ratio: auto;
    }
    dl.facts {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      margin: 0;
      font-size: var(--sw-fs-sm);
      flex: none;
    }
    dl.facts dt,
    dl.facts dd {
      margin: 0;
      padding-block: 9px;
      border-block-end: 1px solid var(--sw-border);
    }
    dl.facts dt {
      color: var(--sw-text-3);
      padding-inline-end: var(--sw-s-4);
      white-space: nowrap;
    }
    dl.facts dd {
      color: var(--sw-text);
      font-weight: var(--sw-fw-semibold);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    dl.facts dd.none {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .pvhead {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      flex: none;
    }
    .pvhead b {
      flex: 1 0 auto;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* the views dialog */
    .vlist {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2);
    }
    .vitem {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: 48px;
      padding: 6px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .vitem span {
      margin-inline-start: auto;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .dtext {
      margin: 0 0 var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .needlist {
      margin: 0;
      padding-inline-start: 18px;
      display: grid;
      gap: 4px;
      font-size: var(--sw-fs-base);
    }
    /* the closed page, opened at its own address */
    .denied {
      flex: 1;
      display: grid;
      place-items: center;
      min-block-size: 0;
    }
    /* the phone: a narrower head, the rows stack */
    :host([data-layout='phone']) {
      --pa-gap: var(--sw-s-3);
    }
    :host([data-layout='phone']) .main {
      gap: var(--sw-s-2);
    }
    :host([data-layout='phone']) .note {
      font-size: var(--sw-fs-xs);
      line-height: 1.35;
    }
    :host([data-layout='phone']) .who {
      min-inline-size: 0;
      flex: 1;
    }
    :host([data-layout='phone']) .two {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2);
      flex: none;
    }
    :host([data-layout='phone']) .search {
      inline-size: 100%;
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    this.readRoute();
    window.addEventListener('hashchange', this.onHash);
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 1200;
      const next: Layout = w < 600 ? 'phone' : w < 1000 ? 'mid' : 'wide';
      if (next !== this.layout) {
        this.layout = next;
        if (next === 'wide' && this.tab === 'preview') this.tab = 'pages';
        if (next === 'phone' && !this.areaAsked) this.area = ''; // the phone starts at its grid of areas
      }
    });
    this.ro.observe(this);
  }

  disconnectedCallback(): void {
    window.removeEventListener('hashchange', this.onHash);
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  protected updated(): void {
    this.dataset.layout = this.layout;
  }

  private readRoute(): void {
    const r = parseRoute();
    if (r.segments[0] !== 'mockup' || r.segments[1] !== 'page-access') return;
    const p = r.params;
    this.denied = r.segments[2] === 'denied';
    this.who = SUBJECTS.some((s) => s.id === p.get('user')) ? (p.get('user') as string) : 'dana';
    const tab = p.get('tab');
    this.tab = tab === 'recorders' || tab === 'preview' ? tab : 'pages';
    const area = p.get('area');
    this.areaAsked = area !== null;
    this.area = area !== null && (area === '' || this.areas.some((a) => a.id === area)) ? area : this.layout === 'phone' ? '' : 'security';
    this.query = p.get('q') ?? '';
    this.pvShut = p.get('pv') === 'shut';
    const dlg = p.get('dlg');
    this.viewsDlg = dlg === 'views' ? [...(this.draft().access.views.length ? this.draft().access.views : ['lobby'])] : null;
    this.needDlg = dlg === 'need';
  }

  private get subject(): Subject {
    return subjectOf(this.who);
  }

  private draft(): Draft {
    return this.drafts[this.who] ?? draftOf(this.subject);
  }

  private setDraft(d: Partial<Draft>): void {
    this.drafts = { ...this.drafts, [this.who]: { ...this.draft(), ...d } };
  }

  private setAccess(access: PageAccess): void {
    this.setDraft({ access });
  }

  private can(): Can {
    const base = canOf(this.subject);
    const extra = this.draft().extra;
    return (p, inst) => base(p, inst) || extra.has(p);
  }

  /** Really open: the mode lets it in, the permission is there and its module is on (a system administrator: always). */
  private isOpen(href: string): boolean {
    if (this.subject.admin) return true;
    if (moduleOff(href)) return false;
    return chosen(this.draft().access, href) && permitted(href, this.can());
  }

  private readonly rowOf = (href: string): RowState => {
    const s = this.subject;
    if (s.admin) return { on: true, locked: true };
    if (moduleOff(href)) return { on: false, locked: true, tag: 'off' };
    const d = this.draft();
    const a = d.access;
    const ok = permitted(href, this.can());
    const fresh = NEW_PAGES.has(href) && !d.decided.has(href);
    if (a.mode === 'perm') return { on: ok, locked: true };
    const on = chosen(a, href);
    if (a.mode === 'except') {
      if (!ok) return { on: false, locked: true };
      return { on, locked: false, tag: !on ? 'shut' : fresh ? 'new' : undefined };
    }
    return { on, locked: false, tag: on && !ok ? 'need' : fresh ? 'new' : undefined };
  };

  private openAreas(): PageArea[] {
    return this.areas
      .map((a) => ({ ...a, groups: a.groups.map((g) => ({ ...g, pages: g.pages.filter((p) => this.isOpen(p.href)) })).filter((g) => g.pages.length) }))
      .filter((a) => a.groups.length);
  }

  private homeOf(open: readonly PageArea[]): string {
    const all = open.flatMap(pagesOf);
    const h = this.draft().access.home;
    return all.some((p) => p.href === h) ? h : (all[0]?.href ?? '');
  }

  private cameras(): number {
    const a = this.draft().access;
    // limited to saved views: the cameras of those views (the views themselves stay inside the recorder and place limits)
    if (!this.subject.admin && templateOf(a) === 'view') return SAVED_VIEWS.filter((v) => a.views.includes(v.id)).reduce((n, v) => n + v.scenes.length, 0);
    const r = this.draft().recorders;
    return SOURCES.reduce((n, s) => {
      const x = this.subject.admin ? { live: true, rec: true } : rightsOf(r, s.id);
      return n + (x.live || x.rec ? (this.subject.inPlace[s.id] ?? 0) : 0);
    }, 0);
  }

  private missing(): string[] {
    if (this.subject.admin || this.draft().access.mode !== 'only') return [];
    const can = this.can();
    return allPages(this.areas)
      .filter((p) => this.draft().access.open.has(p.href) && !moduleOff(p.href) && !permitted(p.href, can))
      .map((p) => p.href);
  }

  private label(href: string): string {
    return allPages(this.areas).find((p) => p.href === href || p.also.includes(href))?.label ?? href;
  }

  private notes(): Note[] {
    const s = this.subject;
    const d = this.draft();
    const out: Note[] = [];
    if (s.admin) out.push({ id: 'admin', tone: 'info', icon: 'shield', text: pt('admin') });
    const miss = this.missing();
    if (miss.length)
      out.push({
        id: 'need', tone: 'warn', icon: 'warning',
        text: miss.length === 1 ? pt('needOne', { name: this.label(miss[0] ?? '') }) : pt('needMany', { n: miss.length }),
        actions: html`<sw-button size="sm" variant="secondary" data-need-add @click=${() => (this.needDlg = true)}>${pt('needAdd')}</sw-button>`,
      });
    const fresh = s.admin || d.access.mode === 'perm' ? [] : [...NEW_PAGES].filter((h) => !d.decided.has(h) && !moduleOff(h) && permitted(h, this.can()));
    const first = fresh[0];
    if (first) {
      const decide = (open: boolean) => this.setDraft({ access: withPages(d.access, [first], open), decided: new Set([...d.decided, first]) });
      out.push({
        id: 'new', tone: 'info', icon: 'info',
        text: pt(d.access.mode === 'only' ? 'newPage' : 'newPageOpen', { name: this.label(first) }),
        actions: html`<sw-button size="sm" variant="secondary" @click=${() => decide(true)}>${pt('newOpen')}</sw-button><sw-button size="sm" variant="ghost" @click=${() => decide(false)}>${pt('newShut')}</sw-button>`,
      });
    }
    if (s.overRole) out.push({ id: 'role', tone: 'info', icon: 'users', text: pt('overRole', { role: pt(s.role) }) });
    return out.slice(0, this.layout === 'phone' ? 1 : 2);
  }

  private toggle(e: CustomEvent<PagesToggle>): void {
    const d = this.draft();
    const fresh = e.detail.hrefs.filter((h) => NEW_PAGES.has(h));
    this.setDraft({ access: withPages(d.access, e.detail.hrefs, e.detail.open), decided: new Set([...d.decided, ...fresh]) });
  }

  private pickTemplate(t: Template): void {
    if (t === 'view') {
      const v = this.draft().access.views;
      this.viewsDlg = [...(v.length ? v : ['lobby'])];
      return;
    }
    this.setAccess(applyTemplate(this.draft().access, t));
  }

  private save(): void {
    this.toaster.show(pt('saved'));
  }

  private cancel(): void {
    const next = { ...this.drafts };
    delete next[this.who];
    this.drafts = next;
  }

  private pickWho(id: string): void {
    this.who = id;
    this.query = '';
    history.replaceState(null, '', `#/mockup/page-access?user=${id}${this.tab === 'pages' ? '' : `&tab=${this.tab}`}`);
  }

  // ---- parts ------------------------------------------------------------------------------------------------------------------------------
  private renderWho(): TemplateResult {
    const users = SUBJECTS.filter((s) => s.kind === 'user');
    const roles = SUBJECTS.filter((s) => s.kind === 'role');
    return html`<sw-field class="who"><select aria-label=${pt('who')} title=${pt('who')} data-who @change=${(e: Event) => this.pickWho((e.target as HTMLSelectElement).value)}>
      <optgroup label=${pt('users')}>${users.map((s) => html`<option value=${s.id} ?selected=${s.id === this.who}>${pt(s.name)}</option>`)}</optgroup>
      <optgroup label=${pt('roles')}>${roles.map((s) => html`<option value=${s.id} ?selected=${s.id === this.who}>${pt(s.name)}</option>`)}</optgroup>
    </select></sw-field>`;
  }

  private renderStrip(): TemplateResult {
    const s = this.subject;
    const tabs: { value: Tab; label: string }[] = [
      { value: 'pages', label: pt('tabPages') },
      { value: 'recorders', label: pt('tabRecorders') },
      ...(this.layout === 'wide' ? [] : [{ value: 'preview' as Tab, label: this.layout === 'phone' ? pt('pvShort') : pt('tabPreview') }]),
    ];
    const tabsEl = html`<sw-segmented label=${pt('title')} data-tabs .options=${tabs} value=${this.tab} ?block=${this.layout === 'phone'}
      @change=${(e: CustomEvent<SegmentedChange>) => (this.tab = e.detail.value as Tab)}></sw-segmented>`;
    const who = html`${s.kind === 'role' ? html`<span class="rolechip"><sw-icon name="users" size=${16}></sw-icon></span>` : html`<sw-avatar name=${pt(s.name)} size=${36}></sw-avatar>`}
      <div class="id"><b>${pt(s.name)}</b><span>${s.kind === 'role' ? pt('r_role') : pt(s.role)} · ${pt(s.place)}</span></div>`;
    if (this.layout === 'phone') return tabsEl; // the person's name is the picker above
    return html`<div class="strip">${who}${tabsEl}</div>`;
  }

  private renderPages(): TemplateResult {
    const s = this.subject;
    const d = this.draft();
    const a = d.access;
    const phone = this.layout === 'phone';
    const lock = !!s.admin;
    const short = phone || this.layout === 'mid';
    const modes: { value: AccessMode; label: string }[] = (['perm', 'only', 'except'] as const).map((m) => ({ value: m, label: pt(short ? (`m_${m}_s` as PageAccessKey) : (`m_${m}` as PageAccessKey)) }));
    const open = this.openAreas();
    const openPages = open.flatMap((x) => pagesOf(x).map((p) => ({ ...p, area: x.label })));
    const t = templateOf(a);
    const mode = html`<sw-segmented label=${pt('mode')} data-mode .options=${modes} value=${lock ? 'perm' : a.mode} ?disabled=${lock} ?block=${phone} size=${phone ? 'sm' : 'md'}
      @change=${(e: CustomEvent<SegmentedChange>) => this.setAccess({ ...a, mode: e.detail.value as AccessMode })}></sw-segmented>`;
    const home = html`${phone ? nothing : html`<span class="lbl">${pt('home')}</span>`}<sw-field label=${phone ? pt('home') : ''}><select aria-label=${pt('home')} data-home ?disabled=${!openPages.length} @change=${(e: Event) => this.setAccess({ ...a, home: (e.target as HTMLSelectElement).value })}>
      ${openPages.length ? html`<option value="" ?selected=${!openPages.some((p) => p.href === a.home)}>${pt('homeAuto')}</option>` : html`<option value="">${pt('homeNone')}</option>`}
      ${open.map((x) => html`<optgroup label=${x.label}>${pagesOf(x).map((p) => html`<option value=${p.href} ?selected=${p.href === a.home}>${p.label}</option>`)}</optgroup>`)}
    </select></sw-field>`;
    const templates = phone
      ? html`<sw-field label=${pt('templates')}><select data-templates ?disabled=${lock} @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value as Template | ''; if (v) this.pickTemplate(v); }}>
          <option value="" ?selected=${!t}>${pt('t_none')}</option>
          ${(['live', 'view', 'norec'] as const).map((k) => html`<option value=${k} ?selected=${t === k}>${pt(`t_${k}`)}</option>`)}
        </select></sw-field>`
      : html`<span class="lbl">${pt('templates')}</span><sw-chip-choice label=${pt('templates')} data-templates value=${t} ?disabled=${lock} .options=${(['live', 'view', 'norec'] as const).map((k) => ({ value: k, label: pt(`t_${k}`) }))}
          @change=${(e: CustomEvent<ChipChoiceChange>) => this.pickTemplate(e.detail.value as Template)}></sw-chip-choice>`;
    const views = t === 'view' ? html`<sw-button size="sm" variant="ghost" icon="edit" data-views-edit @click=${() => (this.viewsDlg = [...a.views])}>${pt('viewsOf', { names: a.views.map(viewName).join(', ') })}</sw-button>` : nothing;
    const notes = this.notes();
    const inside = phone && (!!this.area || !!this.query.trim());
    return html`<div class="main" data-pages>
      ${inside
        ? nothing
        : phone
        ? html`${mode}<div class="two">${templates}${home}</div>`
        : html`<div class="row">${mode}<div class="home push">${home}</div></div>
            <div class="row">${templates}${views}</div>`}
      ${notes.length && !inside ? html`<div class="notes">${notes.map((n) => html`<div class="note ${n.tone}" role="status" data-note=${n.id}><sw-icon name=${n.icon} size=${16}></sw-icon><span class="t">${n.text}</span>${n.actions ? html`<span class="acts">${n.actions}</span>` : nothing}</div>`)}</div>` : nothing}
      <page-access-tree .areas=${this.areas} .rowOf=${this.rowOf} area=${this.area} query=${this.query} data-tree
        @pages-toggle=${(e: CustomEvent<PagesToggle>) => this.toggle(e)} @area-change=${(e: CustomEvent<{ id: string }>) => (this.area = e.detail.id)}
        @query-change=${(e: CustomEvent<{ q: string }>) => (this.query = e.detail.q)}></page-access-tree>
    </div>`;
  }

  private renderRecorders(): TemplateResult {
    const d = this.draft();
    return html`<div class="main" data-recorders>
      <page-access-recorders .subject=${this.subject} .access=${d.recorders} ?locked=${!!this.subject.admin} ?recordingsShut=${!this.subject.admin && recordingsClosed(d.access)}
        @recorders-change=${(e: CustomEvent<RecorderAccess>) => this.setDraft({ recorders: e.detail })}></page-access-recorders>
      <span style="flex: 1"></span>
    </div>`;
  }

  private renderPreview(inCard: boolean): TemplateResult {
    const open = this.openAreas();
    const pages = open.reduce((n, a) => n + pagesOf(a).length, 0);
    const home = this.homeOf(open);
    const phone = this.layout === 'phone';
    const switcher = html`<sw-segmented size="sm" label=${pt('tabPreview')} data-pv .options=${[{ value: 'home', label: pt('pvHomeTag') }, { value: 'shut', label: pt('shutPage') }]} value=${this.pvShut ? 'shut' : 'home'}
      @change=${(e: CustomEvent<SegmentedChange>) => (this.pvShut = e.detail.value === 'shut')}></sw-segmented>`;
    return html`<div class="pv" data-preview>
      <div class="pvhead">${inCard ? html`<b>${pt('pvOf', { name: pt(this.subject.name) })}</b>` : html`<span style="flex: 1"></span>`}${switcher}</div>
      <page-access-frame .areas=${open} home=${home} .views=${this.draft().access.views} ?shut=${this.pvShut} .cameras=${this.cameras()} shape=${phone ? 'phone' : 'desk'}></page-access-frame>
      ${this.renderFacts(open, pages, home)}
    </div>`;
  }

  /** What the user gets, in words: the menu, the home page, the cameras, where the recordings and the exports come from. */
  private renderFacts(open: readonly PageArea[], pages: number, home: string): TemplateResult {
    const admin = !!this.subject.admin;
    const r = this.draft().recorders;
    const recOpen = admin || ['#/investigate/playback'].some((h) => this.isOpen(h));
    const from = (k: 'rec' | 'exp') => (admin ? SOURCES : SOURCES.filter((x) => rightsOf(r, x.id)[k])).map((x) => pt(x.name));
    const total = SOURCES.reduce((n, x) => n + x.cameras, 0);
    const list = (names: string[]) => (recOpen && names.length ? html`<dd title=${names.join(', ')}>${names.length === SOURCES.length ? pt('recAll') : names.join(', ')}</dd>` : html`<dd class="none">${pt('f_none')}</dd>`);
    return html`<dl class="facts" data-facts>
      <dt>${pt('f_menu')}</dt><dd>${pages === 1 ? pt('onePage') : pages ? pt('f_menuV', { a: open.length, n: pages }) : pt('pvNone')}</dd>
      <dt>${pt('home')}</dt><dd>${home ? this.label(home) : pt('homeNone')}</dd>
      <dt>${pt('f_cams')}</dt><dd>${pt('seesOf', { n: this.cameras(), m: total })}</dd>
      <dt>${pt('rec')}</dt>${list(from('rec'))}
      <dt>${pt('exp')}</dt>${list(from('exp'))}
    </dl>`;
  }

  private renderViewsDialog(): TemplateResult {
    const picked = this.viewsDlg ?? [];
    const flip = (id: string, on: boolean) => (this.viewsDlg = on ? [...new Set([...picked, id])] : picked.filter((x) => x !== id));
    return html`<sw-dialog ?open=${this.viewsDlg !== null} heading=${pt('viewsTitle')} @close=${() => (this.viewsDlg = null)} data-views-dialog>
      <p class="dtext">${pt('viewsText', { name: pt(this.subject.name) })}</p>
      <div class="vlist">${SAVED_VIEWS.map((v) => html`<label class="vitem"><sw-checkbox label=${pt(v.name)} ?checked=${picked.includes(v.id)} @change=${(e: CustomEvent<{ checked: boolean }>) => flip(v.id, e.detail.checked)}></sw-checkbox><span>${pt('viewCams', { n: v.scenes.length })}</span></label>`)}</div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.viewsDlg = null)}>${pt('cancel')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" ?disabled=${!picked.length} @click=${() => { this.setAccess(applyTemplate(this.draft().access, 'view', SAVED_VIEWS.map((v) => v.id).filter((id) => picked.includes(id)))); this.viewsDlg = null; }}>${pt('apply')}</sw-button>
    </sw-dialog>`;
  }

  private renderNeedDialog(): TemplateResult {
    const miss = this.missing();
    const add = () => {
      const d = this.draft();
      this.setDraft({ extra: new Set([...d.extra, ...miss.flatMap((h) => needOf(h))]) });
      this.needDlg = false;
    };
    return html`<sw-dialog ?open=${this.needDlg && miss.length > 0} heading=${pt('needAsk', { name: pt(this.subject.name) })} @close=${() => (this.needDlg = false)} data-need-dialog>
      <p class="dtext">${pt('needAskText')}</p>
      <ul class="needlist">${miss.map((h) => html`<li>${this.label(h)}</li>`)}</ul>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.needDlg = false)}>${pt('cancel')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" @click=${add}>${pt('add')}</sw-button>
    </sw-dialog>`;
  }

  private renderDenied(): TemplateResult {
    const home = this.homeOf(this.openAreas());
    return html`<sw-page heading=${pt('shutPage')}>
      <span slot="actions" class="demo"><sw-icon name="info" size=${13}></sw-icon>${pt('demo')}</span>
      <div class="denied" data-denied>
        <sw-state-panel state="forbidden" icon="lock" heading=${pt('shutTitle')} hint=${pt('shutHint')} actionLabel=${pt('shutHome')} @action=${() => navigate(home || '#/live')}></sw-state-panel>
      </div>
    </sw-page>`;
  }

  render() {
    if (this.denied) return this.renderDenied();
    const wide = this.layout === 'wide';
    const tab = wide && this.tab === 'preview' ? 'pages' : this.tab;
    const body = tab === 'pages' ? this.renderPages() : tab === 'recorders' ? this.renderRecorders() : this.renderPreview(false);
    return html`<sw-page heading=${pt('title')}>
      ${this.layout === 'phone' ? nothing : html`<span slot="actions" class="demo"><sw-icon name="info" size=${13}></sw-icon>${pt('demo')}</span>`}
      <span slot="actions">${this.renderWho()}</span>
      <div class="grid">
        <sw-card fill clip data-card>
          <div class="main">
            ${this.renderStrip()}
            ${this.layout === 'phone' ? nothing : html`<div class="hr"></div>`}
            ${body}
            <div class="foot">
              <sw-button variant="primary" icon="check" ?disabled=${!!this.subject.admin} data-save @click=${() => this.save()}>${pt('save')}</sw-button>
              <sw-button variant="ghost" ?disabled=${!this.drafts[this.who]} @click=${() => this.cancel()}>${pt('cancel')}</sw-button>
              ${this.toaster.visible ? html`<span class="saved" role="status"><sw-icon name="check" size=${14}></sw-icon>${this.toaster.text}</span>` : nothing}
              ${tab === 'pages' && this.layout !== 'phone' ? html`<span class="legend push"><i><sw-icon name="check" size=${11}></sw-icon></i>${pt('ticked')}</span>` : nothing}
            </div>
          </div>
        </sw-card>
        ${wide ? html`<sw-card fill clip data-side>${this.renderPreview(true)}</sw-card>` : nothing}
      </div>
      ${this.renderViewsDialog()}${this.renderNeedDialog()}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-mockup': PageAccessMockup;
  }
}
