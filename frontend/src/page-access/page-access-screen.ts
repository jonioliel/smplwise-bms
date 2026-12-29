import { LitElement, html, css, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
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
import { confirmDialog } from '../components/confirm-dialog';
import { ToastController } from '../components/toast-controller';
import { listRoles, listUsers } from '../api/access';
import { ApiError, describeError } from '../api/client';
import { addPagePermissions, clearPageAccess, getPageAccess, putPageAccess, putPageAccessSettings, type PageAccessDocument, type SubjectKind } from '../api/page-access';
import { navigate, parseRoute, replaceRoute } from '../router';
import { onTabsConfig, pageSwitchedOff } from '../shell/nav';
import { pt, type PageAccessKey } from '../i18n/page-access';
import { t } from '../i18n/he';
import './page-tree';
import './recorders';
import './user-frame';
import type { FrameView } from './user-frame';
import type { PagesToggle, RowState } from './page-tree';
import { bodyOf, canOf, draftOf, fromRoles, limiting, sourceName, unsaved, type PageDraft } from './draft';
import {
  ALARM_PAGES, RECORDING_PAGES, allPages, applyTemplate, chosen, grantsAccess, pageAreas, pagesOf, permitted, recordingsClosed, rightsOf, templateOf, withPages,
  type AccessMode, type PageAccess, type PageArea, type RecorderAccess, type Template,
} from './model';

type Tab = 'pages' | 'recorders' | 'preview';
type Layout = 'wide' | 'mid' | 'phone';
interface Note {
  id: string;
  tone: 'warn' | 'info' | 'err';
  icon: IconName;
  text: string;
  actions?: TemplateResult;
  /** Said on every tab and inside an area too: it is about the whole choice. */
  always?: boolean;
}
interface Named {
  id: string;
  name: string;
}
const LIST = '/system/access';
const FULL = { live: true, rec: true, exp: true } as const;
const fresh = (id: string): string => `recorder:${id}`;

/** What was not saved when the screen went away without a question (the browser's back, a change of the administrator's own rights): it
 * is there again when he comes back to the same user, in this tab, until it is saved or dropped. */
const KEPT = new Map<string, { draft: PageDraft; revision: number }>();

/**
 * PAGE-ACCESS-2770: the page access of a user or a role (`#/system/access/pages/<user|role>/<id>[?tab=recorders]`) - which pages they open
 * (all by permission / only the chosen ones / all but the chosen ones), ready templates, the home page, access by recorder, and a preview
 * of what the user gets. It loads, saves and gives back a choice over `/access/page-access` (docs/changes/PAGE-ACCESS-2770-CONTRACT.md);
 * the server decides who may (`can_edit`), and its refusals are shown in its own words. Two administrators at once: the one who saves
 * second sees what was saved and keeps his own choice one press away.
 * A control screen: it never scrolls (the tree pages its lists; tests/unit-page-access-2770.spec.ts holds the rules).
 */
@customElement('page-access-screen')
export class PageAccessScreen extends LitElement {
  @property() kind: SubjectKind = 'user';
  @property() subjectId = '';
  @state() private doc: PageAccessDocument | null = null;
  @state() private draft: PageDraft | null = null;
  /** The documents of the user's roles, when one of them carries a choice and he has none of his own. */
  @state() private roleDocs: PageAccessDocument[] = [];
  @state() private failed: { state: 'error' | 'forbidden' | 'missing'; text: string } | null = null;
  @state() private refusal = '';
  @state() private busy: '' | 'save' | 'clear' | 'add' | 'alarm' = '';
  /** Somebody saved in between: `other` is the version that is not on the screen now. */
  @state() private conflict: { showing: 'saved' | 'mine'; other: PageDraft; by: string } | null = null;
  @state() private users: Named[] = [];
  @state() private roles: Named[] = [];
  @state() private tab: Tab = 'pages';
  @state() private area = 'security';
  @state() private query = '';
  @state() private pvShut = false;
  @state() private layout: Layout = 'wide';
  @state() private viewsDlg: string[] | null = null;
  @state() private needDlg = false;
  @state() private needError = '';
  private readonly areas: readonly PageArea[] = pageAreas();
  private readonly toaster = new ToastController(this, { ms: 3000 });
  /** Little height (a small laptop, a tablet on its side): one notice at a time, the tree keeps its room. */
  @state() private short = false;
  /** A low screen (a tablet on its side, a small laptop): the search box moves to the head of the card, so every area stays in the room. */
  @state() private low = false;
  private ro?: ResizeObserver;
  /** Counts the loads: an answer that comes after another one was asked for is dropped. */
  private turn = 0;
  private asking = false;

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      block-size: 100%;
      overflow: hidden;
      --pa-gap: var(--sw-s-4);
      --pa-line: 1px; /* the hairline of the whole screen: the tree and the recorder lines read it too */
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
      min-inline-size: calc(var(--sw-s-10) * 5.5);
    }
    select {
      text-overflow: ellipsis;
    }
    .who select {
      font-weight: var(--sw-fw-semibold);
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(calc(var(--sw-s-10) * 8.5), calc(var(--sw-s-10) * 10));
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
    .main > page-access-recorders,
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
      inline-size: var(--sw-s-8);
      block-size: var(--sw-s-8);
      border-radius: 50%;
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      flex: none;
    }
    .hr {
      block-size: var(--pa-line);
      background: var(--sw-border);
      flex: none;
      margin-inline: calc(-1 * var(--sw-card-pad, var(--sw-s-4h)));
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
      min-inline-size: calc(var(--sw-s-10) * 5);
    }
    .search {
      flex: none;
      inline-size: calc(var(--sw-s-10) * 5.25);
    }
    .legend {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .legend i {
      display: inline-grid;
      place-items: center;
      inline-size: var(--sw-s-3h);
      block-size: var(--sw-s-3h);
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
      min-block-size: var(--sw-s-10);
      padding-block: var(--sw-s-1);
      padding-inline: var(--sw-s-3) var(--sw-s-1h);
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .note.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .note.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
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
      border-block-start: var(--pa-line) solid var(--sw-border);
    }
    .saved {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-ctl-h-sm);
      padding-inline: var(--sw-s-3);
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
    :host([data-layout='mid']) .pv page-access-frame,
    :host([data-layout='phone']) .pv page-access-frame,
    :host([data-low]) .pv page-access-frame {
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
      padding-block: var(--sw-s-2);
      border-block-end: var(--pa-line) solid var(--sw-border);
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
      min-block-size: calc(var(--sw-s-6) * 2);
      padding: var(--sw-s-1h) var(--sw-s-3);
      border: var(--pa-line) solid var(--sw-border);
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
    .dnote {
      margin: var(--sw-s-3) 0 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .dnote.err {
      color: var(--sw-danger-text);
    }
    .needlist {
      margin: 0;
      padding-inline-start: var(--sw-s-4h);
      display: grid;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-base);
    }
    .state {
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
      inline-size: calc(var(--sw-s-10) * 3.9); /* beside the title: the longest name in the list never pushes it to a row of its own */
    }
    /* a very low phone (under about 740 px): the tiles keep a height a finger can press, the rows above them scroll and save stays in view */
    :host([data-layout='phone'][data-short]) .main > .pv,
    :host([data-layout='phone'][data-short]) .main > .main {
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    :host([data-layout='phone'][data-short]) .main > page-access-tree {
      flex: 1 0 calc(var(--sw-s-10) * 5.9);
    }
    :host([data-layout='phone'][data-short]) .main > page-access-recorders {
      flex: 1 0 calc(var(--sw-s-10) * 7.5);
    }
    :host([data-layout='phone'][data-short]) .pv page-access-frame {
      flex: 1 0 calc(var(--sw-s-10) * 7);
    }
    /* long words with two buttons: the buttons take the next line */
    :host([data-layout='phone']) .note {
      flex-wrap: wrap;
    }
    :host([data-layout='phone']) .note .t {
      flex-basis: calc(var(--sw-s-10) * 3.25);
    }
    :host([data-layout='phone']) .note .acts {
      margin-inline-start: auto;
    }
    :host([data-layout='phone']) .vlist {
      grid-template-columns: minmax(0, 1fr);
    }
    :host([data-layout='phone']) .two {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2);
      flex: none;
    }
  `;

  /** SHIFT-AREA-SWITCH-2850: a switch of the installation was read after the page was drawn. */
  private offTabs?: () => void;

  connectedCallback(): void {
    super.connectedCallback();
    this.offTabs = onTabsConfig(() => this.requestUpdate());
    this.onHash();
    window.addEventListener('hashchange', this.onHash);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    document.addEventListener('click', this.onDocClick, true);
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 1200;
      const next: Layout = w < 600 ? 'phone' : w < 1000 ? 'mid' : 'wide';
      const h = e?.contentRect.height ?? 900;
      this.short = h < 640;
      this.low = next !== 'phone' && h < 760;
      this.toggleAttribute('data-short', this.short);
      this.toggleAttribute('data-low', this.low);
      if (next !== this.layout) {
        this.layout = next;
        if (next === 'wide' && this.tab === 'preview') this.tab = 'pages';
        if (next === 'phone') this.area = ''; // the phone starts at its grid of areas
        else if (!this.area) this.area = 'security';
      }
    });
    this.ro.observe(this);
    void this.loadPeople();
  }

  /** The tab is in the address: a link and "back" work while the screen is open. */
  private readonly onHash = (): void => {
    const { path, params } = parseRoute();
    if (!path.startsWith('/system/access/pages')) return;
    const tab = params.get('tab');
    this.tab = tab === 'recorders' || tab === 'preview' ? tab : 'pages'; // on a wide screen the preview is beside the card: render() shows the pages
  };

  disconnectedCallback(): void {
    this.offTabs?.();
    window.removeEventListener('hashchange', this.onHash);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    document.removeEventListener('click', this.onDocClick, true);
    this.ro?.disconnect();
    this.keep();
    this.turn += 1;
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has('kind') && !changed.has('subjectId')) return;
    this.keep();
    this.query = '';
    if (this.layout === 'phone') this.area = '';
    void this.load();
  }

  protected updated(): void {
    this.dataset.layout = this.layout;
  }

  // ---- the server -------------------------------------------------------------------------------------------------------------------------
  private get key(): string {
    return `${this.kind}/${this.subjectId}`;
  }

  /** The names of the picker. Without them the screen works: the picker holds the one on the screen. */
  private async loadPeople(): Promise<void> {
    const [users, roles] = await Promise.allSettled([listUsers(), listRoles()]);
    const byName = (a: Named, b: Named) => a.name.localeCompare(b.name);
    if (users.status === 'fulfilled') this.users = users.value.users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name || u.username })).sort(byName);
    if (roles.status === 'fulfilled') this.roles = roles.value.roles.map((r) => ({ id: r.id, name: r.name })).sort(byName);
  }

  private async load(): Promise<void> {
    const turn = ++this.turn;
    const key = this.key;
    this.doc = this.draft = this.conflict = this.failed = this.viewsDlg = null;
    this.roleDocs = [];
    this.refusal = this.needError = this.busy = '';
    this.needDlg = false;
    try {
      const doc = await getPageAccess(this.kind, this.subjectId);
      const roles = await this.rolesOf(doc);
      if (turn !== this.turn) return;
      this.show(doc, roles);
      const kept = KEPT.get(key);
      KEPT.delete(key);
      if (!kept || !doc.can_edit || !unsaved(kept.draft, doc)) return;
      if (kept.revision === doc.revision) this.draft = kept.draft;
      else this.conflict = { showing: 'saved', other: kept.draft, by: doc.updated_by ?? '' };
    } catch (e) {
      if (turn !== this.turn) return;
      const status = e instanceof ApiError ? e.status : 0;
      this.failed = { state: status === 404 ? 'missing' : status === 403 ? 'forbidden' : 'error', text: describeError(e) };
    }
  }

  /** The documents of the roles that decide for a user without a choice of his own. */
  private async rolesOf(doc: PageAccessDocument): Promise<PageAccessDocument[]> {
    if (doc.own || doc.subject.admin || !doc.subject.roles.some((r) => r.choice)) return [];
    return Promise.all([...new Set(doc.subject.roles.map((r) => r.id))].map((id) => getPageAccess('role', id)));
  }

  private show(doc: PageAccessDocument, roles: PageAccessDocument[] = []): void {
    this.doc = doc;
    this.roleDocs = roles;
    this.draft = draftOf(doc);
  }

  private get dirty(): boolean {
    return !!this.doc && !!this.draft && this.doc.can_edit && unsaved(this.draft, this.doc);
  }

  /** Nothing to save, or nothing that could be saved: `only` without a page is not a choice. */
  private get empty(): boolean {
    const a = this.draft?.access;
    return !!a && a.mode === 'only' && !a.open.size;
  }

  private async save(): Promise<boolean> {
    const { doc, draft } = this;
    if (!doc || !draft || this.busy || this.empty) return false;
    const turn = this.turn;
    this.busy = 'save';
    this.refusal = '';
    try {
      const next = await putPageAccess(this.kind, this.subjectId, bodyOf(draft, doc));
      if (turn !== this.turn) return false;
      this.conflict = null;
      this.show(next);
      this.toaster.show(pt('saved'));
      return true;
    } catch (e) {
      if (turn !== this.turn) return false;
      if (e instanceof ApiError && e.code === 'stale_revision') await this.meet(draft, turn);
      else this.refusal = describeError(e);
      return false;
    } finally {
      if (turn === this.turn) this.busy = '';
    }
  }

  /** Somebody saved in between: his version comes to the screen, the draft waits beside it. */
  private async meet(mine: PageDraft, turn: number): Promise<void> {
    try {
      const doc = await getPageAccess(this.kind, this.subjectId);
      const roles = await this.rolesOf(doc);
      if (turn !== this.turn) return;
      this.show(doc, roles);
      this.conflict = unsaved(mine, doc) ? { showing: 'saved', other: mine, by: doc.updated_by ?? '' } : null;
    } catch (e) {
      if (turn === this.turn) this.refusal = describeError(e);
    }
  }

  private swap(): void {
    const { conflict: c, draft } = this;
    if (!c || !draft) return;
    this.draft = c.other;
    this.conflict = { ...c, other: draft, showing: c.showing === 'saved' ? 'mine' : 'saved' };
  }

  /** What happens without the choice. For a user, what "add permission" gave goes with it; a role keeps what was added to it. */
  private clearText(role: string): string {
    const next = role ? pt('clearRoleText', { role }) : pt('clearPermText');
    return this.kind === 'user' ? `${next} ${pt('clearTakes')}` : next;
  }

  private async clear(): Promise<void> {
    const { doc } = this;
    if (!doc || this.busy) return;
    const role = this.deciding(doc);
    const ok = await confirmDialog({
      heading: pt('clearAsk', { name: doc.subject.name }), body: this.clearText(role), confirmLabel: pt('clearGo'), cancelLabel: pt('clearStay'), danger: true,
    });
    if (!ok || this.doc !== doc) return;
    const turn = this.turn;
    this.busy = 'clear';
    this.refusal = '';
    try {
      const next = await clearPageAccess(this.kind, this.subjectId);
      const roles = await this.rolesOf(next);
      if (turn !== this.turn) return;
      this.conflict = null;
      this.show(next, roles);
      this.toaster.show(pt('cleared'));
    } catch (e) {
      if (turn === this.turn) this.refusal = describeError(e);
    } finally {
      if (turn === this.turn) this.busy = '';
    }
  }

  /** ALARM-PAGES-2830: the other pages of the choice that show the alarm, once both alarm pages are closed; null: not both, or it is not his by role. */
  private alarmElsewhere(): string[] | null {
    const { doc } = this;
    const a = this.shown.access;
    if (!doc || doc.subject.admin || a.mode === 'perm' || !doc.permissions_any.includes('alarm.view') || ALARM_PAGES.some((h) => chosen(a, h))) return null;
    return doc.alarm_elsewhere.filter((h) => chosen(a, h) && !pageSwitchedOff(h));
  }

  /** The setting is of the whole installation, so it is confirmed and saved by itself; the choice on the screen stays as it is. */
  private async changeAlarmRule(): Promise<void> {
    const { doc } = this;
    if (!doc || this.busy) return;
    const keep = doc.alarm_pages === 'everywhere';
    const ok = await confirmDialog({
      heading: pt(keep ? 'alKeepAsk' : 'alGoneAsk'), body: pt(keep ? 'alKeepText' : 'alGoneText'), confirmLabel: pt(keep ? 'alKeepGo' : 'alGoneGo'), cancelLabel: pt('cancel'), danger: !keep,
    });
    if (!ok || this.doc !== doc) return;
    const turn = this.turn;
    this.busy = 'alarm';
    this.refusal = '';
    try {
      const next = await putPageAccessSettings({ alarm_pages: keep ? 'pages' : 'everywhere' });
      if (turn !== this.turn) return;
      this.doc = { ...doc, ...next };
      this.toaster.show(pt('saved'));
    } catch (e) {
      if (turn === this.turn) this.refusal = describeError(e);
    } finally {
      if (turn === this.turn) this.busy = '';
    }
  }

  /** "Add permission": what is on the screen is saved first (the server adds only to a saved choice), then the missing ones are asked for. */
  private async addPermissions(): Promise<void> {
    const pages = this.missing();
    if (this.busy || !pages.length) return;
    this.needError = '';
    const turn = this.turn;
    if (this.dirty && !(await this.save())) {
      if (turn !== this.turn) return;
      if (this.conflict) this.needDlg = false; // the note under it says what happened
      else this.needError = this.refusal;
      return;
    }
    this.busy = 'add';
    try {
      const got = await addPagePermissions(this.kind, this.subjectId, pages);
      if (turn !== this.turn) return;
      this.show(got.document);
      this.needDlg = false;
      this.toaster.show(pt('added'));
    } catch (e) {
      if (turn === this.turn) this.needError = describeError(e);
    } finally {
      if (turn === this.turn) this.busy = '';
    }
  }

  // ---- leaving with something unsaved -----------------------------------------------------------------------------------------------------
  private keep(): void {
    const { doc, draft } = this;
    if (doc && draft && this.dirty) KEPT.set(`${doc.subject.kind}/${doc.subject.id}`, { draft, revision: doc.revision });
  }

  private readonly onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (!this.dirty) return;
    e.preventDefault();
    e.returnValue = '';
  };

  /** A link of the app, or the way back in the page's head, with something unsaved: ask first. */
  private readonly onDocClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || !this.dirty) return;
    const path = e.composedPath();
    const link = path.find((n): n is HTMLAnchorElement => n instanceof HTMLAnchorElement && (n.getAttribute('href') ?? '').startsWith('#/'));
    const back = path.some((n) => n instanceof HTMLElement && n.hasAttribute('data-page-back'));
    const href = back ? `#${LIST}` : link?.getAttribute('href');
    if (!href || href.split('?')[0] === window.location.hash.split('?')[0]) return;
    e.preventDefault();
    e.stopPropagation();
    void this.leave(href);
  };

  private async leave(href: string): Promise<void> {
    if (this.dirty && !(await this.mayLeave())) return;
    window.location.hash = href;
  }

  private async mayLeave(): Promise<boolean> {
    if (this.asking) return false;
    this.asking = true;
    const ok = await confirmDialog({ heading: pt('leaveTitle'), body: pt('leaveText', { name: this.doc?.subject.name ?? '' }), confirmLabel: pt('leaveGo'), cancelLabel: pt('leaveStay'), danger: true, focusCancel: true });
    this.asking = false;
    if (ok && this.doc) this.draft = draftOf(this.doc); // dropped: nothing to keep
    return ok;
  }

  private async pickWho(select: HTMLSelectElement): Promise<void> {
    const to = select.value;
    select.value = this.key; // the address decides who is on the screen
    if (to !== this.key) await this.leave(`#${LIST}/pages/${to.split('/').map(encodeURIComponent).join('/')}`);
  }

  private pickTab(tab: Tab): void {
    this.tab = tab;
    const r = parseRoute();
    if (tab === 'pages') r.params.delete('tab');
    else r.params.set('tab', tab);
    replaceRoute(r.path, r.params);
  }

  // ---- what is on the screen --------------------------------------------------------------------------------------------------------------
  /** What decides now: the draft, or the roles of a user who has no choice of his own. */
  private get shown(): PageDraft {
    const { doc, draft } = this;
    if (doc && draft && !draft.own && this.roleDocs.length) return fromRoles(doc, this.roleDocs) ?? draft;
    return draft ?? { own: false, access: { mode: 'perm', open: new Set(), closed: new Set(), home: '', views: [] }, recorders: { mode: 'all', all: FULL, each: {} }, decided: new Set() };
  }

  /** The role's choice is shown and nothing here can be changed until a choice of the person's own is asked for. */
  private get byRole(): boolean {
    return !!this.roleDocs.length && !this.draft?.own;
  }

  private get locked(): boolean {
    return !this.doc?.can_edit || this.byRole || !!this.busy;
  }

  /** The names of the roles that carry a choice. */
  private deciding(doc: PageAccessDocument): string {
    return [...new Set(doc.subject.roles.filter((r) => r.choice).map((r) => r.name))].join(', ');
  }

  private setDraft(next: Partial<PageDraft>): void {
    if (!this.doc || !this.draft || this.locked) return;
    const d = { ...this.draft, ...next, own: this.doc.own };
    // a first change makes the choice his own; undoing it by hand leaves none
    this.draft = { ...d, own: this.doc.own || this.draft.own && !!this.roleDocs.length || unsaved(d, this.doc) };
    this.refusal = '';
  }

  private setAccess(access: PageAccess): void {
    this.setDraft({ access });
  }

  /** A page that hands out access, for a person this choice limits: it stays closed, and no permission would open it. */
  private barred(href: string): boolean {
    return !this.doc?.subject.admin && !this.byRole && grantsAccess(href) && limiting(this.shown); // by his roles: `inherited` has weighed each of them
  }

  /** Really open: the mode lets it in, the permission is there and its module is on (a system administrator: always). */
  private isOpen(href: string): boolean {
    const { doc } = this;
    if (!doc) return false;
    if (doc.subject.admin) return true;
    return !pageSwitchedOff(href) && !this.barred(href) && chosen(this.shown.access, href) && permitted(href, canOf(doc));
  }

  private rowOf(href: string): RowState {
    const { doc, locked } = this;
    if (!doc || doc.subject.admin) return { on: true, locked: true };
    if (pageSwitchedOff(href)) return { on: false, locked: true, tag: 'off' };
    const d = this.shown;
    const a = d.access;
    const ok = permitted(href, canOf(doc));
    const barred = this.barred(href);
    if (a.mode === 'perm') return barred && ok ? { on: false, locked: true, tag: 'grant' } : { on: ok, locked: true };
    const on = chosen(a, href);
    if (barred && (a.mode === 'only' ? on : ok)) return a.mode === 'only' ? { on, locked, tag: 'grant' } : { on: false, locked: true, tag: 'grant' };
    const isNew = doc.new_pages.includes(href) && !d.decided.has(href);
    if (a.mode === 'except') return ok ? { on, locked, tag: isNew ? 'new' : !on ? 'shut' : undefined } : { on: false, locked: true };
    return { on, locked, tag: on && !ok ? 'need' : isNew ? 'new' : undefined };
  }

  private openAreas(): PageArea[] {
    return this.areas
      .map((a) => ({ ...a, groups: a.groups.map((g) => ({ ...g, pages: g.pages.filter((p) => this.isOpen(p.href)) })).filter((g) => g.pages.length) }))
      .filter((a) => a.groups.length);
  }

  private homeOf(open: readonly PageArea[]): string {
    const all = open.flatMap(pagesOf);
    const h = this.shown.access.home;
    return all.some((p) => p.href === h) ? h : (all[0]?.href ?? '');
  }

  /** The saved views the user gets: the chosen ones, else all of them. */
  private viewsOf(): FrameView[] {
    const picked = this.shown.access.views;
    return (this.doc?.views ?? []).filter((v) => (picked.length ? picked.includes(v.id) : v.shared));
  }

  private cameras(): number {
    const { doc } = this;
    if (!doc) return 0;
    const d = this.shown;
    const all = doc.sources.reduce((n, s) => {
      const r = doc.subject.admin ? FULL : rightsOf(d.recorders, s.id);
      return n + (r.live || r.rec ? s.in_place : 0);
    }, 0);
    // limited to saved views: the cameras of those views (the views themselves stay inside the recorder and place limits)
    return !doc.subject.admin && d.access.views.length ? Math.min(all, this.viewsOf().reduce((n, v) => n + v.cameras, 0)) : all;
  }

  private missing(): string[] {
    const { doc } = this;
    if (!doc || doc.subject.admin || this.shown.access.mode !== 'only') return [];
    const can = canOf(doc);
    return allPages(this.areas).filter((p) => this.shown.access.open.has(p.href) && !pageSwitchedOff(p.href) && !this.barred(p.href) && !permitted(p.href, can)).map((p) => p.href);
  }

  private label(href: string): string {
    return allPages(this.areas).find((p) => p.href === href || p.also.includes(href))?.label ?? href;
  }

  private viewName(id: string): string {
    return this.doc?.views.find((v) => v.id === id)?.name ?? pt('viewGone');
  }

  private notes(tab: Tab, inside: boolean): Note[] {
    const { doc, conflict: c } = this;
    if (!doc) return [];
    const d = this.shown;
    const edit = !this.locked;
    const out: Note[] = [];
    const act = (label: string, go: () => void, variant: 'secondary' | 'ghost' = 'secondary') => html`<sw-button size="sm" variant=${variant} @click=${go}>${label}</sw-button>`;
    if (this.refusal) out.push({ id: 'error', tone: 'err', icon: 'warning', text: this.refusal, always: true });
    if (c) {
      const mine = c.showing === 'mine';
      out.push({
        id: 'conflict', tone: 'warn', icon: 'warning', always: true, text: mine ? pt('cfMine') : c.by ? pt('cfSaved', { name: c.by }) : pt('cfSavedAnon'),
        actions: act(pt(mine ? 'cfToSaved' : 'cfToMine'), () => this.swap()),
      });
    }
    if (doc.subject.admin) out.push({ id: 'admin', tone: 'info', icon: 'shield', text: pt('admin') });
    else if (!doc.can_edit) out.push({ id: 'readonly', tone: 'info', icon: 'lock', text: pt(this.isMe(doc) ? 'roOwn' : 'roOther') });
    if (this.byRole)
      out.push({
        id: 'role', tone: 'info', icon: 'users', text: pt('byRole', { role: this.deciding(doc) }),
        actions: doc.can_edit ? act(pt('byRoleOwn'), () => (this.draft = { ...d, own: true })) : undefined,
      });
    if (tab === 'pages') {
      const miss = this.missing();
      if (this.empty) out.push({ id: 'empty', tone: 'warn', icon: 'warning', text: `${pt('pvNone')}. ${pt('pvNoneHint')}` });
      if (miss.length)
        out.push({
          id: 'need', tone: 'warn', icon: 'warning', text: miss.length === 1 ? pt('needOne', { name: this.label(miss[0] ?? '') }) : pt('needMany', { n: miss.length }),
          actions: edit ? html`<sw-button size="sm" variant="secondary" data-need-add @click=${() => this.askNeed()}>${pt('needAdd')}</sw-button>` : undefined,
        });
      const barred = d.access.mode === 'only' ? allPages(this.areas).find((p) => d.access.open.has(p.href) && !pageSwitchedOff(p.href) && this.barred(p.href)) : undefined;
      if (barred) out.push({ id: 'grant', tone: 'info', icon: 'lock', text: pt('grantNote', { name: barred.label }) });
      const alarm = this.alarmElsewhere();
      if (alarm?.length)
        out.push({
          id: 'alarm', tone: 'info', icon: 'info', text: doc.alarm_pages === 'everywhere' ? pt('alGone') : pt('alKept', { names: alarm.map((h) => this.label(h)).join(', ') }),
          actions: doc.can_edit ? act(pt('alChange'), () => void this.changeAlarmRule()) : undefined,
        });
      const page = d.access.mode === 'perm' || !edit ? undefined : doc.new_pages.find((h) => !d.decided.has(h) && !pageSwitchedOff(h) && !this.barred(h) && permitted(h, canOf(doc)));
      if (page) {
        const decide = (open: boolean) => this.setDraft({ access: withPages(d.access, [page], open), decided: new Set([...d.decided, page]) });
        out.push({
          id: 'new', tone: 'info', icon: 'info', text: pt(chosen(d.access, page) ? 'newPageOpen' : 'newPage', { name: this.label(page) }),
          actions: html`${act(pt('newOpen'), () => decide(true))}${act(pt('newShut'), () => decide(false), 'ghost')}`,
        });
      }
    }
    if (tab === 'recorders' && edit && d.recorders.mode === 'list') {
      const s = doc.sources.find((x) => this.newRecorders().includes(x.id));
      if (s) {
        const decide = (open: boolean) =>
          this.setDraft({ recorders: { ...d.recorders, each: { ...d.recorders.each, [s.id]: open ? { ...d.recorders.all, live: true } : { live: false, rec: false, exp: false } } }, decided: new Set([...d.decided, fresh(s.id)]) });
        out.push({ id: 'new-recorder', tone: 'info', icon: 'info', text: pt('newRec', { name: sourceName(s) }), actions: html`${act(pt('newOpen'), () => decide(true))}${act(pt('newShut'), () => decide(false), 'ghost')}` });
      }
    }
    const over = doc.subject.kind === 'user' && this.draft?.own ? this.deciding(doc) : '';
    if (over && !doc.subject.admin) out.push({ id: 'over-role', tone: 'info', icon: 'users', text: pt('overRole', { role: over }) });
    return out.filter((n) => n.always || !inside).slice(0, this.layout === 'phone' || this.low ? 1 : 2); // the most urgent first: the next one comes when it is settled
  }

  /** Nobody may set his own access: the server says "may not", the signed-in name says why. */
  private isMe(doc: PageAccessDocument): boolean {
    return doc.subject.kind === 'user' && doc.subject.id === this.meId;
  }
  /** The signed-in user (the shell gives it). */
  @property() meId = '';

  private newRecorders(): string[] {
    return (this.doc?.new_recorders ?? []).filter((id) => !this.shown.decided.has(fresh(id)));
  }

  private toggle(e: CustomEvent<PagesToggle>): void {
    const d = this.shown;
    const isNew = e.detail.hrefs.filter((h) => this.doc?.new_pages.includes(h));
    this.setDraft({ access: withPages(d.access, e.detail.hrefs, e.detail.open), decided: new Set([...d.decided, ...isNew]) });
  }

  private pickTemplate(t: Template): void {
    if (t === 'view') {
      this.askViews();
      return;
    }
    this.setAccess(applyTemplate(this.shown.access, t));
  }

  /** The views dialog, on what is chosen now; from the template with nothing chosen yet, on the first shared view. */
  private askViews(): void {
    const v = this.shown.access.views;
    const first = this.doc?.views.find((x) => x.shared)?.id;
    this.viewsDlg = v.length ? [...v] : first ? [first] : [];
  }

  private askNeed(): void {
    this.needError = '';
    this.needDlg = true;
  }

  private cancel(): void {
    if (!this.doc) return;
    this.draft = draftOf(this.doc);
    this.conflict = null;
    this.refusal = '';
  }

  private setRecorders(next: RecorderAccess): void {
    const d = this.shown;
    const was = d.recorders.each;
    const touched = this.newRecorders().filter((id) => next.each[id] && next.each[id] !== was[id]).map(fresh);
    this.setDraft({ recorders: next, decided: new Set([...d.decided, ...touched]) });
  }

  // ---- parts ------------------------------------------------------------------------------------------------------------------------------
  private renderWho(): TemplateResult {
    const s = this.doc?.subject;
    const here = this.key;
    const list = (kind: SubjectKind, all: readonly Named[]): Named[] => {
      if (s && s.kind === kind && s.id === this.subjectId && !all.some((x) => x.id === s.id)) return [{ id: s.id, name: s.name }, ...all];
      return [...all];
    };
    const options = (kind: SubjectKind, all: readonly Named[]) => all.map((x) => html`<option value=${`${kind}/${x.id}`} .selected=${`${kind}/${x.id}` === here}>${x.name}</option>`);
    const users = list('user', this.users);
    const roles = list('role', this.roles);
    return html`<sw-field class="who"><select aria-label=${pt('who')} title=${pt('who')} data-who .value=${here} @change=${(e: Event) => void this.pickWho(e.target as HTMLSelectElement)}>
      ${users.length ? html`<optgroup label=${pt('users')}>${options('user', users)}</optgroup>` : nothing}
      ${roles.length ? html`<optgroup label=${pt('roles')}>${options('role', roles)}</optgroup>` : nothing}
    </select></sw-field>`;
  }

  /** The person's place in words: where his roles are held. */
  private placeOf(doc: PageAccessDocument): string {
    return [...new Set(doc.subject.roles.map((r) => r.scope_name).filter(Boolean))].join(', ');
  }

  private renderStrip(doc: PageAccessDocument): TemplateResult {
    const s = doc.subject;
    const tabs: { value: Tab; label: string }[] = [
      { value: 'pages', label: pt('tabPages') },
      { value: 'recorders', label: pt('tabRecorders') },
      ...(this.layout === 'wide' ? [] : [{ value: 'preview' as Tab, label: this.layout === 'phone' ? pt('pvShort') : pt('tabPreview') }]),
    ];
    const tabsEl = html`<sw-segmented label=${pt('title')} data-tabs .options=${tabs} value=${this.tab} ?block=${this.layout === 'phone'}
      @change=${(e: CustomEvent<SegmentedChange>) => this.pickTab(e.detail.value as Tab)}></sw-segmented>`;
    if (this.layout === 'phone') return tabsEl; // the person's name is the picker above
    const role = [...new Set(s.roles.map((r) => r.name))].join(', ');
    const line = s.kind === 'role' ? pt('r_role') : [role || pt('noRole'), this.placeOf(doc)].filter(Boolean).join(' · ');
    return html`<div class="strip">${s.kind === 'role' ? html`<span class="rolechip"><sw-icon name="users" size=${16}></sw-icon></span>` : html`<sw-avatar name=${s.name} size=${36}></sw-avatar>`}
      <div class="id"><b title=${s.name}>${s.name}</b><span title=${line}>${line}</span></div>
      ${this.low && this.tab !== 'recorders' && !(this.tab === 'preview' && this.layout === 'mid')
        ? html`<sw-field class="search" type="search" placeholder=${pt('search')} .value=${this.query} data-search
            @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)} @search-clear=${() => (this.query = '')}></sw-field>`
        : nothing}${tabsEl}</div>`;
  }

  private renderNotes(notes: readonly Note[]): TemplateResult | typeof nothing {
    if (!notes.length) return nothing;
    return html`<div class="notes">${notes.map((n) => html`<div class="note ${n.tone}" role=${n.tone === 'err' ? 'alert' : 'status'} data-note=${n.id} ?data-error=${n.tone === 'err'}><sw-icon name=${n.icon} size=${16}></sw-icon><span class="t">${n.text}</span>${n.actions ? html`<span class="acts">${n.actions}</span>` : nothing}</div>`)}</div>`;
  }

  private renderPages(doc: PageAccessDocument): TemplateResult {
    const a = this.shown.access;
    const phone = this.layout === 'phone';
    const lock = this.locked;
    const short = this.layout !== 'wide' || this.low; // the short words: the mode and the home page stay on one row
    const modes: { value: AccessMode; label: string }[] = (['perm', 'only', 'except'] as const).map((m) => ({ value: m, label: pt(short ? (`m_${m}_s` as PageAccessKey) : (`m_${m}` as PageAccessKey)) }));
    const open = this.openAreas();
    const openPages = open.flatMap(pagesOf);
    const t = templateOf(a);
    const mode = html`<sw-segmented label=${pt('mode')} data-mode .options=${modes} value=${doc.subject.admin ? 'perm' : a.mode} ?disabled=${lock} ?block=${phone} size=${phone ? 'sm' : 'md'}
      @change=${(e: CustomEvent<SegmentedChange>) => this.setAccess({ ...a, mode: e.detail.value as AccessMode })}></sw-segmented>`;
    const home = html`${phone ? nothing : html`<span class="lbl">${pt('home')}</span>`}<sw-field label=${phone ? pt('home') : ''}><select aria-label=${pt('home')} data-home ?disabled=${lock || !openPages.length} @change=${(e: Event) => this.setAccess({ ...a, home: (e.target as HTMLSelectElement).value })}>
      ${openPages.length ? html`<option value="" .selected=${!openPages.some((p) => p.href === a.home)}>${pt('homeAuto')}</option>` : html`<option value="">${pt('homeNone')}</option>`}
      ${open.map((x) => html`<optgroup label=${x.label}>${pagesOf(x).map((p) => html`<option value=${p.href} .selected=${p.href === a.home}>${p.label}</option>`)}</optgroup>`)}
    </select></sw-field>`;
    const templates = phone
      ? html`<sw-field label=${pt('templates')}><select data-templates ?disabled=${lock} @change=${(e: Event) => { const el = e.target as HTMLSelectElement; const v = el.value as Template | ''; el.value = t; if (v) this.pickTemplate(v); }}>
          <option value="" .selected=${!t}>${pt('t_none')}</option>
          ${(['live', 'view', 'norec'] as const).map((k) => html`<option value=${k} .selected=${t === k}>${pt(`t_${k}`)}</option>`)}
        </select></sw-field>`
      : html`<span class="lbl">${pt('templates')}</span><sw-chip-choice label=${pt('templates')} data-templates value=${t} ?disabled=${lock} .options=${(['live', 'view', 'norec'] as const).map((k) => ({ value: k, label: pt(`t_${k}`) }))}
          @change=${(e: CustomEvent<ChipChoiceChange>) => this.pickTemplate(e.detail.value as Template)}></sw-chip-choice>`;
    const views = a.views.length
      ? html`<sw-button size="sm" variant="ghost" icon="edit" data-views-edit ?disabled=${lock} @click=${() => this.askViews()}>${pt('viewsOf', { names: a.views.length > 2 ? pt('mk_views', { n: a.views.length }) : a.views.map((v) => this.viewName(v)).join(', ') })}</sw-button>`
      : nothing;
    const inside = phone && (!!this.area || !!this.query.trim());
    return html`<div class="main" data-pages>
      ${inside
        ? nothing
        : phone
        ? html`${mode}<div class="two">${templates}${home}</div>${views}`
        : html`<div class="row">${mode}<div class="home push">${home}</div></div>
            <div class="row">${templates}${views}</div>`}
      ${this.renderNotes(this.notes('pages', inside))}
      <page-access-tree .areas=${this.areas} .rowOf=${(h: string) => this.rowOf(h)} area=${this.area} query=${this.query} ?noSearch=${this.low} data-tree
        @pages-toggle=${(e: CustomEvent<PagesToggle>) => this.toggle(e)} @area-change=${(e: CustomEvent<{ id: string }>) => (this.area = e.detail.id)}
        @query-change=${(e: CustomEvent<{ q: string }>) => (this.query = e.detail.q)}></page-access-tree>
    </div>`;
  }

  private renderRecorders(doc: PageAccessDocument): TemplateResult {
    const d = this.shown;
    const admin = doc.subject.admin;
    const place = this.placeOf(doc);
    return html`<div class="main" data-recorders>
      ${this.renderNotes(this.notes('recorders', false))}
      <page-access-recorders .sources=${doc.sources} .fresh=${this.newRecorders()} place=${doc.subject.kind === 'role' ? pt('placeRole') : place ? pt('recPlace', { place }) : ''} .access=${admin ? { mode: 'all', all: FULL, each: {} } : d.recorders}
        ?locked=${this.locked} ?everything=${admin} ?recordingsShut=${!admin && recordingsClosed(d.access)}
        @recorders-change=${(e: CustomEvent<RecorderAccess>) => this.setRecorders(e.detail)}></page-access-recorders>
    </div>`;
  }

  private renderPreview(doc: PageAccessDocument, inCard: boolean): TemplateResult {
    const open = this.openAreas();
    const home = this.homeOf(open);
    const phone = this.layout === 'phone';
    const switcher = html`<sw-segmented size="sm" label=${pt('tabPreview')} data-pv .options=${[{ value: 'home', label: pt('pvHomeTag') }, { value: 'shut', label: pt('shutPage') }]} value=${this.pvShut ? 'shut' : 'home'}
      @change=${(e: CustomEvent<SegmentedChange>) => (this.pvShut = e.detail.value === 'shut')}></sw-segmented>`;
    return html`<div class="pv" data-preview>
      ${inCard ? nothing : this.renderNotes(this.notes('preview', true))}
      <div class="pvhead">${inCard ? html`<b title=${pt('pvOf', { name: doc.subject.name })}>${pt('pvOf', { name: doc.subject.name })}</b>` : html`<span style="flex: 1"></span>`}${switcher}</div>
      <page-access-frame .areas=${open} home=${home} .views=${this.viewsOf()} ?shut=${this.pvShut} .cameras=${this.cameras()} shape=${phone ? 'phone' : 'desk'}></page-access-frame>
      ${this.renderFacts(doc, open, home)}
    </div>`;
  }

  /** What the user gets, in words: the menu, the home page, the cameras, where the recordings and the exports come from. */
  private renderFacts(doc: PageAccessDocument, open: readonly PageArea[], home: string): TemplateResult {
    const admin = doc.subject.admin;
    const r = this.shown.recorders;
    const pages = open.reduce((n, a) => n + pagesOf(a).length, 0);
    const recOpen = RECORDING_PAGES.some((h) => this.isOpen(h));
    const from = (k: 'rec' | 'exp') => (admin ? doc.sources : doc.sources.filter((x) => rightsOf(r, x.id)[k])).map(sourceName);
    const total = doc.sources.reduce((n, x) => n + x.cameras, 0);
    const list = (names: string[]) => (recOpen && names.length ? html`<dd title=${names.join(', ')}>${names.length === doc.sources.length ? pt('recAll') : names.join(', ')}</dd>` : html`<dd class="none">${pt('f_none')}</dd>`);
    return html`<dl class="facts" data-facts>
      <dt>${pt('f_menu')}</dt><dd>${pages === 1 ? pt('onePage') : pages ? pt('f_menuV', { a: open.length, n: pages }) : pt('pvNone')}</dd>
      <dt>${pt('home')}</dt><dd>${home ? this.label(home) : pt('homeNone')}</dd>
      <dt>${pt('f_cams')}</dt><dd>${pt('seesOf', { n: this.cameras(), m: total })}</dd>
      <dt>${pt('rec')}</dt>${list(from('rec'))}
      <dt>${pt('exp')}</dt>${list(from('exp'))}
    </dl>`;
  }

  private renderViewsDialog(doc: PageAccessDocument): TemplateResult {
    const picked = this.viewsDlg ?? [];
    const flip = (id: string, on: boolean) => (this.viewsDlg = on ? [...new Set([...picked, id])] : picked.filter((x) => x !== id));
    const a = this.shown.access;
    // a view that was deleted since stays listed while it is chosen: it can be taken off
    const gone = a.views.filter((id) => !doc.views.some((v) => v.id === id)).map((id) => ({ id, name: pt('viewGone'), cameras: 0 }));
    const all = [...doc.views, ...gone];
    const apply = () => {
      const views = all.map((v) => v.id).filter((id) => picked.includes(id));
      this.setAccess(views.length ? (a.views.length ? { ...a, views } : applyTemplate(a, 'view', views)) : { ...a, views });
      this.viewsDlg = null;
    };
    return html`<sw-dialog ?open=${this.viewsDlg !== null} heading=${pt('viewsTitle')} @close=${() => (this.viewsDlg = null)} data-views-dialog>
      <p class="dtext">${all.length ? pt('viewsText', { name: doc.subject.name }) : pt('viewsNone')}</p>
      <div class="vlist">${all.map((v) => html`<label class="vitem" data-view=${v.id}><sw-checkbox label=${v.name} ?checked=${picked.includes(v.id)} @change=${(e: CustomEvent<{ checked: boolean }>) => flip(v.id, e.detail.checked)}></sw-checkbox><span>${pt('viewCams', { n: v.cameras })}</span></label>`)}</div>
      ${a.views.length && !picked.length ? html`<p class="dnote">${pt('viewsFree')}</p>` : nothing}
      <sw-button slot="footer" variant="ghost" @click=${() => (this.viewsDlg = null)}>${pt('cancel')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-views-apply ?disabled=${!picked.length && !a.views.length} @click=${apply}>${pt('apply')}</sw-button>
    </sw-dialog>`;
  }

  private renderNeedDialog(doc: PageAccessDocument): TemplateResult {
    const miss = this.missing();
    const may = doc.can_add_permission;
    const wait = !!this.busy;
    return html`<sw-dialog ?open=${this.needDlg && miss.length > 0} heading=${pt('needAsk', { name: doc.subject.name })} @close=${() => (this.needDlg = false)} data-need-dialog>
      <p class="dtext">${pt(may ? 'needAskText' : doc.subject.kind === 'user' ? 'needLocal' : 'needBuiltin')}</p>
      <ul class="needlist">${miss.map((h) => html`<li>${this.label(h)}</li>`)}</ul>
      ${may && this.dirty ? html`<p class="dnote" data-need-save>${pt('needSave')}</p>` : nothing}
      ${this.needError ? html`<p class="dnote err" role="alert">${this.needError}</p>` : nothing}
      <sw-button slot="footer" variant="ghost" @click=${() => (this.needDlg = false)}>${pt('cancel')}</sw-button>
      ${may ? html`<sw-button slot="footer" variant="primary" icon="check" data-need-go ?disabled=${wait} @click=${() => void this.addPermissions()}>${pt(this.dirty ? 'needSaveGo' : 'add')}</sw-button>` : nothing}
    </sw-dialog>`;
  }

  /** Loading, no answer, no right, no such person: one state in the place of the card. */
  private renderState(): TemplateResult {
    const f = this.failed;
    if (!f) return html`<div class="state"><sw-state-panel state="loading"></sw-state-panel></div>`;
    if (f.state === 'error') return html`<div class="state"><sw-state-panel state="error" hint=${f.text} actionLabel=${t('states.retry')} @action=${() => void this.load()}></sw-state-panel></div>`;
    const missing = f.state === 'missing';
    return html`<div class="state"><sw-state-panel icon=${missing ? 'users' : 'lock'} state=${missing ? 'empty' : 'forbidden'} heading=${pt(missing ? 'notFound' : 'noRight')} actionLabel=${pt('backAll')} ?data-not-found=${missing}
      @action=${() => navigate(LIST)}></sw-state-panel></div>`;
  }

  private renderFoot(doc: PageAccessDocument, tab: Tab): TemplateResult {
    const edit = doc.can_edit;
    const back = edit && doc.own;
    return html`<div class="foot">
      <sw-button variant="primary" icon="check" ?disabled=${!this.dirty || this.empty || !!this.busy} data-save @click=${() => void this.save()}>${pt('save')}</sw-button>
      <sw-button variant="ghost" ?disabled=${!this.dirty || !!this.busy} data-cancel @click=${() => this.cancel()}>${pt('cancel')}</sw-button>
      ${this.toaster.visible ? html`<span class="saved" role="status" data-saved><sw-icon name="check" size=${14}></sw-icon>${this.toaster.text}</span>` : nothing}
      <span class="push"></span>
      ${tab === 'pages' && this.layout !== 'phone' ? html`<span class="legend"><i><sw-icon name="check" size=${11}></sw-icon></i>${pt('ticked')}</span>` : nothing}
      ${back ? html`<sw-button variant="ghost" ?disabled=${!!this.busy} data-clear @click=${() => void this.clear()}>${pt(this.deciding(doc) ? 'clearRole' : 'clearPerm')}</sw-button>` : nothing}
    </div>`;
  }

  render() {
    const { doc } = this;
    const wide = this.layout === 'wide';
    const tab = wide && this.tab === 'preview' ? 'pages' : this.tab;
    return html`<sw-page heading=${pt('title')} backHref=${LIST}>
      <span slot="actions">${this.renderWho()}</span>
      ${!doc
        ? this.renderState()
        : html`<div class="grid">
            <sw-card fill clip data-card>
              <div class="main">
                ${this.renderStrip(doc)}
                ${this.layout === 'phone' ? nothing : html`<div class="hr"></div>`}
                ${tab === 'pages' ? this.renderPages(doc) : tab === 'recorders' ? this.renderRecorders(doc) : this.renderPreview(doc, false)}
                ${this.renderFoot(doc, tab)}
              </div>
            </sw-card>
            ${wide ? html`<sw-card fill clip data-side>${this.renderPreview(doc, true)}</sw-card>` : nothing}
          </div>
          ${this.renderViewsDialog(doc)}${this.renderNeedDialog(doc)}`}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'page-access-screen': PageAccessScreen;
  }
}
