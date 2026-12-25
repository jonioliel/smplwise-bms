import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { IconName } from '../components/sw-icon';
import type { SegmentedChange } from '../components/sw-segmented';
import { confirmDialog } from '../components/confirm-dialog';
import { ToastController } from '../components/toast-controller';
import { describeError } from '../api/client';
import {
  deleteDocument, deleteVersion, documentDetail, documentMissing, documentRemindPreview, documentsCompose, documentsList, hideDocument, remindDocument, restoreDocument, restoreVersion, showDocument,
  type DocumentCompose, type DocumentKind, type DocumentMissingPerson, type DocumentRemindPreview, type TenantDocument, type TenantDocumentDetail, type TenantDocumentMissing, type TenantDocumentVersion,
} from '../api/tenants-documents';
import { tr } from '../i18n/msg/tenants-documents';
import { tm } from '../i18n/tenants-messages';
import { unitName } from '../i18n/unit-name';
import { parseRoute } from '../router';
import { DocumentsFit, PHONE_BELOW } from './documents-fit';
import { audienceText, changeRefusal, codeOf, countedText, day, donePct, doneText, isGone, joined, kindName, missingCount, notReachedText, num, pctText } from './documents-logic';
import { tenantsKind } from './shell';
import './tenants-document-form';
import './tenants-document-viewer';
import type { DocumentDraft, DocumentSaved } from './tenants-document-form';

const SEGMENTED_MAX = 4;
/** Rows asked of the server at once; the screen turns them by the pages its room holds, and asks for more when a page needs them. */
const CHUNK = 50;
const VERSIONS_SHOWN = 3;
const UNDO_MS = 9000;
/** Said before a deletion: backups made earlier still hold the file. */
const inBackups = (): string => tr('בגיבויים שנעשו לפני המחיקה הקובץ נשאר, עד שהם נמחקים.');
/** The message about a document is a thing of its own: hiding or deleting the document leaves it, with the document's name in it. */
const messageStays = (): string => tr('אם נשלחה עליו הודעה, היא נשארת עד שמושכים אותה ב"הודעות לדיירים".');
type Filter = DocumentKind | 'every';
const ICON: Record<DocumentKind, IconName> = { rules: 'rule', minutes: 'users', guide: 'info' };

/**
 * DOCUMENTS-OFFICE-2820: דיירים › מסמכים, beside the messages (the owner's approval of 23.12.2026, pictures 7): the documents of a building,
 * how many read each one, and beside the list the chosen document - who did not read it yet, the reminder that goes only to them, and its
 * versions. What is said about readers follows the setting "who read" of the messages: names, counts, or nothing. A new version keeps the
 * old ones. A deleted document stays under "deleted" and can be brought back until the day the server says; it comes back hidden, and the
 * undo right after a deletion puts it back as it was. Nothing scrolls: lists turn by pages; on a phone the document opens in place of
 * the list. A document that somebody else changed or deleted meanwhile is read again and the screen says so.
 */
@customElement('tenants-documents')
export class TenantsDocuments extends LitElement {
  @state() private compose: DocumentCompose | null = null;
  @state() private off = false;
  @state() private error = '';
  @state() private filter: Filter = 'every';
  @state() private bin = false;
  @state() private docs: TenantDocument[] | null = null;
  @state() private total = 0;
  @state() private listError = '';
  @state() private page = 1;
  @state() private chosen = '';
  @state() private detail: TenantDocumentDetail | null = null;
  @state() private detailError = '';
  @state() private missing: TenantDocumentMissing | null = null;
  @state() private missingError = '';
  @state() private missingPage = 1;
  @state() private versionPage = 1;
  @state() private dialog: '' | 'new' | 'version' | 'edit' | 'view' | 'remind' = '';
  @state() private viewing: TenantDocumentVersion | null = null;
  @state() private remind: DocumentRemindPreview | null = null;
  @state() private remindError = '';
  @state() private busy = '';
  /** what was filled in and not sent yet: of a new document ('') and of the next version of each document */
  private drafts = new Map<string, DocumentDraft>();
  private undo: (() => void) | null = null;
  /** the building being moved to, until its page came: nothing of the one before it can be used meanwhile */
  @state() private wanted = '';
  private readonly fit = new DocumentsFit(this);
  private readonly toaster = new ToastController<'err'>(this, { ms: 3200, onChange: () => { this.undo = null; } });
  private composeSeq = 0;
  private listSeq = 0;
  private detailSeq = 0;
  private more = false;

  static styles = css`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; flex: 1 1 0; contain: size; } /* the room under the heading: the page never scrolls */
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    .sp { flex: 1; }
    :host([data-layout='phone']) .top { flex-wrap: nowrap; }
    :host([data-layout='phone']) .top sw-segmented { flex: 1; min-inline-size: 0; }
    :host([data-layout='phone']) .top .sp { display: none; }
    .top sw-field { min-inline-size: 12rem; }
    .cols { flex: 1; min-block-size: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1.5fr) minmax(0, 1fr); gap: var(--sw-gap-lg, var(--sw-s-4)); }
    :host([data-layout='phone']) .cols { grid-template-columns: minmax(0, 1fr); }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-3); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
      padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; min-block-size: 0; }
    .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-1h); overflow: hidden; }
    .fit > * { flex: none; }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    [dir='auto'] { text-align: -webkit-match-parent; text-align: match-parent; }
    .cut[dir='auto'] { text-align: match-parent; } /* another script loses its end, not its beginning */
    button.doc { display: grid; grid-template-columns: 2.5rem minmax(0, 1fr) 9.5rem; gap: var(--sw-s-3); align-items: center; min-block-size: 4rem; inline-size: 100%; padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box;
      border: thin solid transparent; border-radius: var(--sw-r-md); background: transparent; color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    button.doc[aria-current] { background: var(--sw-accent-soft); border-color: var(--sw-accent); }
    button.doc:active { background: var(--sw-surface-2); }
    button.doc:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(var(--sw-focus-w) * -1); }
    :host([data-layout='phone']) button.doc { grid-template-columns: 2.5rem minmax(0, 1fr) auto; padding-inline: 0; }
    @media (hover: hover) and (pointer: fine) { button.doc:not([aria-current]):hover { background: var(--sw-surface-2); } }
    .di { inline-size: 2.5rem; block-size: 3rem; border-radius: var(--sw-r-sm); display: grid; place-items: center; background: var(--sw-surface-2); border: thin solid var(--sw-border); color: var(--sw-text-2); box-sizing: border-box; }
    .tx { display: grid; min-inline-size: 0; }
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    small, .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .rd { display: grid; gap: var(--sw-s-1); font-variant-numeric: tabular-nums; font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .meter { display: block; block-size: 0.375rem; border-radius: var(--sw-r-pill); overflow: hidden; background: var(--sw-surface-3); flex: none; }
    .meter i { display: block; block-size: 100%; background: var(--sw-success); border-radius: inherit; }
    :host([data-layout='phone']) .rd .meter { display: none; }
    .head { display: flex; align-items: flex-start; gap: var(--sw-s-1); }
    .head .tx { flex: 1; gap: var(--sw-s-1); }
    h2 { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
    h2:focus { outline: none; }
    h3 { margin: 0; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-sm); }
    .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-2); align-items: center; min-inline-size: 0; }
    .tag { font-size: var(--sw-fs-xs); padding: calc(var(--sw-s-1) / 2) var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; max-inline-size: 100%; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; }
    .tag.ask { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .tag.hid { background: var(--sw-warning-soft, var(--sw-surface-3)); color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .hero { display: flex; align-items: baseline; gap: var(--sw-s-2); font-variant-numeric: tabular-nums; }
    .hero b { font-size: var(--sw-fs-4xl, 2rem); line-height: 1; color: var(--sw-heading); }
    .hero + .meter { block-size: var(--sw-s-2); }
    .person { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-3); min-block-size: 2.25rem; padding: 0 var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); box-sizing: border-box; }
    .person span { flex: 1 1 50%; }
    .person small { flex: 0 1 auto; }
    .vers { display: grid; flex: none; }
    .ver { display: grid; grid-template-columns: minmax(0, 1fr) var(--sw-ctl-h-sm); gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); }
    .vo { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: var(--sw-s-3); align-items: center; min-block-size: 2rem; padding: 0; border: 0; border-radius: var(--sw-r-sm); background: transparent; color: var(--sw-text); font: inherit; text-align: start; }
    .vo sw-icon { color: var(--sw-text-2); }
    button.vo { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    button.vo:active { background: var(--sw-surface-2); }
    button.vo:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(var(--sw-focus-w) * -1); }
    @media (hover: hover) and (pointer: fine) { button.vo:hover { background: var(--sw-surface-2); } }
    @media (pointer: coarse) { button.vo { min-block-size: var(--sw-touch); } }
    .ver b { font-variant-numeric: tabular-nums; }
    .acts { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); flex: none; }
    .pg { display: flex; justify-content: center; flex: none; }
    .note { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); line-height: 1.5; }
    .err { margin: 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; box-sizing: border-box; background: var(--sw-toast-bg);
      color: var(--sw-toast-text); border-radius: var(--sw-r-lg); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); display: flex; align-items: center; gap: var(--sw-s-3); }
    .toast button { font: inherit; font-weight: var(--sw-fw-semibold); color: inherit; background: none; border: 0; text-decoration: underline; cursor: pointer; min-block-size: var(--sw-ctl-h-md); padding: 0 var(--sw-s-1); white-space: nowrap; }
    .toast button:focus-visible { outline: var(--sw-focus-w) solid currentColor; }
    @media (pointer: coarse) { .toast button { min-block-size: var(--sw-touch); } }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.chosen = parseRoute().params.get('doc') ?? '';
    void this.load();
  }

  private get phone(): boolean {
    return this.fit.layout === 'phone';
  }

  // ---------------------------------------------------------------- reading

  private async load(buildingId?: string) {
    const mine = ++this.composeSeq;
    this.error = '';
    try {
      const c = await documentsCompose(buildingId);
      if (mine !== this.composeSeq) return;
      if (c.building_id !== this.compose?.building_id) this.drafts.clear(); // a file belongs to the building it was uploaded for
      this.compose = c;
      this.wanted = '';
      this.off = false;
      if (c.building_id) await this.read();
    } catch (err) {
      if (mine !== this.composeSeq) return;
      if (isGone(err)) this.off = true;
      else this.error = describeError(err);
    }
  }

  /** The list from its beginning; the chosen document stays when it is still there. */
  private async read(keepPage = false) {
    const b = this.compose?.building_id;
    if (!b) return;
    const mine = ++this.listSeq;
    this.listError = '';
    this.more = false;
    if (!keepPage) this.page = 1;
    try {
      const r = await documentsList(this.query(b, 0));
      if (mine !== this.listSeq) return;
      this.docs = r.documents;
      this.total = r.total;
      if (this.chosen) void this.open(this.chosen, !!this.detail);
      else this.first();
    } catch (err) {
      if (mine === this.listSeq) this.listError = describeError(err);
    }
  }

  /** Beside the list there is always a document; on a phone the list comes first. */
  private first() {
    const d = this.docs?.[0];
    if (d && this.clientWidth >= PHONE_BELOW) void this.open(d.id);
  }

  private query(building_id: string, offset: number) {
    return { building_id, kind: this.filter === 'every' ? undefined : this.filter, state: this.bin ? ('deleted' as const) : undefined, offset, limit: CHUNK };
  }

  /** The rows a page needs and the screen does not have yet. */
  private async readMore() {
    const b = this.compose?.building_id;
    if (!b || !this.docs || this.more || this.listError) return;
    this.more = true;
    const mine = this.listSeq;
    try {
      const r = await documentsList(this.query(b, this.docs.length));
      if (mine !== this.listSeq || !this.docs) return;
      const next = joined(this.docs, r.documents, (d) => d.id);
      this.total = next.length === this.docs.length ? next.length : r.total; // nothing new came: this is all there is
      this.docs = next;
    } catch (err) {
      if (mine === this.listSeq) this.listError = describeError(err);
    } finally {
      this.more = false;
    }
  }

  private async open(id: string, quiet = false) {
    const mine = ++this.detailSeq;
    this.chosen = id;
    this.detailError = '';
    if (!quiet) {
      this.detail = null;
      this.missing = null;
      this.missingPage = 1;
      this.versionPage = 1;
      this.fit.relax();
    }
    try {
      const d = await documentDetail(id);
      if (mine === this.detailSeq) this.take(d);
    } catch (err) {
      if (mine !== this.detailSeq) return;
      if (isGone(err)) this.gone(id);
      else this.detailError = describeError(err);
    }
  }

  /** A document as the server has it now: in the list, beside it, and who is still missing. */
  private take(d: TenantDocumentDetail) {
    this.detail = d;
    this.docs = this.docs?.map((x) => (x.id === d.document.id ? d.document : x)) ?? null;
    this.missingPage = 1;
    void this.readMissing(d.document, 0);
  }

  /** A form's document changed under it: the form gets it as it is now; one that was deleted closes the form. */
  private async changedMeanwhile(e: CustomEvent<() => void>) {
    await this.open(this.chosen, true);
    await this.updateComplete;
    e.detail();
    const d = this.detail?.document;
    if (d?.state !== 'deleted' || this.bin) return;
    this.dialog = '';
    this.leave(d.id);
    this.say(tr('המסמך נמחק בינתיים. הוא נמצא ב"נמחקו".'));
  }

  /** A floor or an apartment that was chosen is gone: the form gets the building as it is now. */
  private async places() {
    try {
      const c = await documentsCompose(this.compose?.building_id ?? undefined);
      if (c.building_id === this.compose?.building_id) this.compose = c;
    } catch { /* the form has said what to do; the next press asks again */ }
  }

  private async readMissing(doc: TenantDocument, offset: number) {
    this.missingError = '';
    if (doc.receipts !== 'names' || doc.state === 'deleted' || !missingCount(doc)) {
      this.missing = null;
      return;
    }
    const mine = this.detailSeq;
    try {
      const r = await documentMissing(doc.id, offset, CHUNK);
      if (mine !== this.detailSeq) return;
      const had = offset && this.missing ? this.missing.people : [];
      const people = joined(had, r.people, (p) => p.card_id);
      this.missing = { ...r, people, total: offset && people.length === had.length ? people.length : r.total }; // nothing new came: this is all there is
    } catch (err) {
      if (mine === this.detailSeq) this.missingError = describeError(err);
    }
  }

  private gone(id: string) {
    this.dialog = '';
    this.detail = null;
    if (this.chosen === id) this.chosen = '';
    if (this.docs?.some((d) => d.id === id)) {
      this.docs = this.docs.filter((d) => d.id !== id);
      this.total = Math.max(0, this.total - 1);
    }
    this.toaster.show(tr('המסמך כבר לא קיים.'), { tone: 'err' });
  }

  // ---------------------------------------------------------------- changing

  private say(text: string, undo: (() => void) | null = null) {
    this.toaster.show(text, { ms: undo ? UNDO_MS : text.length > 60 ? 6000 : undefined });
    this.undo = undo;
  }

  /** One change at a time; a refusal is said, and a document that moved or went away is read again. */
  private async change(name: string, run: () => Promise<TenantDocumentDetail>, done: (d: TenantDocumentDetail) => void) {
    if (this.busy) return;
    this.busy = name;
    const id = this.chosen;
    try {
      const d = await run();
      this.detailSeq += 1;
      this.take(d);
      done(d);
    } catch (err) {
      if (isGone(err)) this.gone(id);
      else {
        this.toaster.show(changeRefusal(err), { tone: 'err', ms: 5000 });
        if (codeOf(err) === 'tenants_document_moved') void this.open(id, true);
      }
    } finally {
      this.busy = '';
    }
  }

  private async removeDoc(doc: TenantDocument) {
    const yes = await confirmDialog({ heading: tr('למחוק את המסמך?'), body: `${tr('"{name}" ייעלם מהאפליקציה של הדיירים. אפשר להחזיר אותו מ"נמחקו".', { name: doc.title })}\n${messageStays()}\n${inBackups()}`, confirmLabel: tr('מחיקה'), danger: true });
    if (!yes) return;
    await this.change('delete', () => deleteDocument(doc.id, doc.revision), (d) => {
      this.leave(d.document.id);
      this.say(tr('המסמך נמחק.'), () => void this.putBack(d.document, doc.state === 'published'));
    });
  }

  /** An earlier version alone (a file that should not have been there): asked twice; it can be brought back until the server's day. */
  private async removeVersion(doc: TenantDocument, v: TenantDocumentVersion) {
    const n = v.n;
    const sure = await confirmDialog({ heading: tr('למחוק את גרסה {n}?', { n }), body: `${v.file_name ? `${tr('הקובץ: {name}', { name: v.file_name })}\n` : ''}${tr('הקובץ והעמודים שלה לא ייפתחו יותר. הדיירים ממשיכים לראות את הגרסה הנוכחית.')}`, confirmLabel: tr('המשך'), danger: true })
      && await confirmDialog({ heading: tr('בטוח למחוק את גרסה {n}?', { n }), body: `${tr('אפשר להחזיר אותה מרשימת הגרסאות, עד שהיא נמחקת לתמיד.')}\n${inBackups()}`, confirmLabel: tr('מחיקת גרסה {n}', { n }), danger: true, focusCancel: true });
    if (!sure) return;
    await this.change('version', () => deleteVersion(doc.id, n, doc.revision), (d) => this.say(tr('גרסה {n} נמחקה.', { n }), () => void this.versionBack(d.document, n)));
  }

  private async versionBack(doc: TenantDocument, n: number) {
    if (this.chosen !== doc.id) return;
    await this.change('version', () => restoreVersion(doc.id, n, this.detail?.document.revision ?? doc.revision), () => this.say(tr('גרסה {n} חזרה.', { n })));
  }

  /** Out of the list it no longer belongs to (deleted from the documents, or brought back from the deleted). */
  private leave(id: string) {
    this.docs = this.docs?.filter((x) => x.id !== id) ?? null;
    this.total = Math.max(0, this.total - 1);
    this.chosen = '';
    this.detail = null;
    this.first();
  }

  /** Brings a deleted document back. The server brings it back hidden; the undo of a deletion also shows it again when it was shown. */
  private async putBack(doc: TenantDocument, shown: boolean) {
    this.chosen = doc.id;
    await this.change('restore', async () => {
      const back = await restoreDocument(doc.id, doc.revision);
      return shown ? showDocument(doc.id, back.document.revision).catch(() => back) : back;
    }, (d) => {
      if (this.bin) this.leave(doc.id);
      else void this.read(true);
      this.say(d.document.state === 'published' ? tr('המסמך חזר, והדיירים רואים אותו.') : tr('המסמך חזר והוא מוסתר. לחצו על "הצגה" כדי שהדיירים יראו אותו.'));
    });
  }

  private async askRemind(doc: TenantDocument) {
    this.dialog = 'remind';
    this.remind = null;
    this.remindError = '';
    try {
      const r = await documentRemindPreview(doc.id);
      if (this.dialog === 'remind' && this.chosen === doc.id) this.remind = r;
    } catch (err) {
      if (isGone(err)) this.gone(doc.id);
      else {
        this.remindError = changeRefusal(err);
        void this.open(doc.id, true);
      }
    }
  }

  private async sendRemind(doc: TenantDocument) {
    const r = this.remind;
    if (!r) return;
    await this.change('remind', () => remindDocument(doc.id, doc.revision, r.token), () => this.say(tr('התזכורת נשלחה.')));
    this.dialog = '';
  }

  private saved(e: CustomEvent<DocumentSaved>) {
    const { detail, mode } = e.detail;
    this.dialog = '';
    this.detailSeq += 1;
    this.chosen = detail.document.id;
    this.take(detail);
    if (mode !== 'edit') this.drafts.delete(mode === 'new' ? '' : detail.document.id);
    if (mode === 'new') {
      this.bin = false;
      if (this.filter !== detail.document.kind) this.filter = 'every';
    }
    void this.read(mode === 'edit');
    this.say(mode === 'new' ? tr('המסמך פורסם.') : mode === 'version' ? tr('הגרסה החדשה פורסמה. הקודמת נשמרה.') : tr('השינוי נשמר.'));
  }

  // ---------------------------------------------------------------- drawing

  private pick(id: string) {
    void this.open(id);
    if (this.phone) void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('[data-back]')?.focus());
  }

  private view(v: TenantDocumentVersion) {
    this.viewing = v;
    this.dialog = 'view';
  }

  private back(id: string) {
    this.detailSeq += 1;
    this.chosen = '';
    this.detail = null;
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>(`button.doc[data-doc="${CSS.escape(id)}"]`)?.focus());
  }

  private chooser() {
    const c = this.compose!;
    if (c.buildings.length < 2) return nothing;
    const go = (id: string) => { this.toaster.clear(); this.chosen = ''; this.detail = null; this.docs = null; this.listSeq += 1; this.detailSeq += 1; this.wanted = id; void this.load(id); };
    const at = this.wanted || (c.building_id ?? '');
    if (!this.phone && c.buildings.length <= SEGMENTED_MAX) {
      return html`<sw-segmented size="sm" label=${tm('building')} value=${at} data-building-chooser .options=${c.buildings.map((b) => ({ value: b.id, label: b.name }))} @change=${(e: CustomEvent<SegmentedChange>) => go(String(e.detail.value))}></sw-segmented>`;
    }
    return html`<sw-field capsule dd-size="sm"><select aria-label=${tm('building')} data-building-chooser .value=${live(at)} @change=${(e: Event) => go((e.target as HTMLSelectElement).value)}>
      ${c.buildings.map((b) => html`<option value=${b.id} ?selected=${b.id === at}>${b.name}</option>`)}</select></sw-field>`;
  }

  private row(d: TenantDocument): TemplateResult {
    const pct = donePct(d);
    const on = !this.phone && d.id === this.chosen;
    const about = [kindName(d.kind), audienceText(d, tenantsKind()), d.version > 1 ? tr('גרסה {n}', { n: d.version }) : ''].filter(Boolean).join(', ');
    const end = d.state === 'deleted' ? html`<span class="cut">${tr('נמחק {when}', { when: day(d.deleted_at) })}</span>`
      : html`<span class="cut">${d.state === 'hidden' ? html`<span class="tag hid">${tr('מוסתר')}</span>` : this.phone ? pctText(d) : doneText(d)}</span>${pct === null || d.state === 'hidden' ? nothing : html`<span class="meter"><i style=${`inline-size:${pct}%`}></i></span>`}`;
    return html`<div role="listitem"><button type="button" class="doc" data-doc=${d.id} aria-current=${on ? 'true' : nothing} @click=${() => this.pick(d.id)}>
      <span class="di"><sw-icon name=${ICON[d.kind]} size="18"></sw-icon></span>
      <span class="tx"><b class="cut" dir="auto" title=${d.title}>${d.title}</b><small class="cut" title=${about}>${about}</small></span><span class="rd">${end}</span></button></div>`;
  }

  /** A list that shows the rows its box holds and turns the rest by pages. */
  private paged<T>(name: string, rows: readonly T[], total: number, page: number, turn: (p: number) => void, need: () => void, draw: (row: T) => TemplateResult, label: string): TemplateResult {
    const per = this.fit.per(name);
    const pages = Math.max(1, Math.ceil(total / per));
    const at = Math.min(page, pages);
    if (rows.length < Math.min(total, at * per)) queueMicrotask(need);
    return html`<div class="fit" data-fit=${name} data-of=${rows.length} role="list" aria-label=${label}>${rows.slice((at - 1) * per, at * per).map(draw)}</div>
      ${pages > 1 ? html`<div class="pg"><sw-pager label=${label} .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => turn(e.detail.page)}></sw-pager></div>` : nothing}`;
  }

  private listPanel(): TemplateResult {
    if (this.listError && !this.docs) return html`<section class="panel" data-doc-list><sw-state-panel bare state="error" heading=${tr('לא הצלחנו לטעון את המסמכים')} hint=${this.listError} actionLabel=${tr('ניסיון חוזר')} @action=${() => void this.read()}></sw-state-panel></section>`;
    if (!this.docs) return html`<section class="panel" data-doc-list aria-busy="true"><sw-state-panel bare state="loading"></sw-state-panel></section>`;
    if (!this.docs.length) {
      return html`<section class="panel" data-doc-list>${this.bin ? html`<sw-state-panel bare state="empty" icon="trash" heading=${tr('אין מסמכים שנמחקו')} hint=${tr('מסמך שנמחק נשאר כאן עד שהוא נמחק לתמיד.')}></sw-state-panel>`
        : html`<sw-state-panel bare state="empty" icon="inbox" heading=${tr('אין מסמכים מהסוג הזה')} quiet></sw-state-panel>`}</section>`;
    }
    return html`<section class="panel" data-doc-list>${this.paged('docs', this.docs, this.total, this.page, (p) => { this.page = p; }, () => void this.readMore(), (d) => this.row(d), tr('מסמכים'))}
      ${this.listError ? html`<p class="err" role="alert">${this.listError} <sw-button size="sm" @click=${() => { this.listError = ''; void this.readMore(); }}>${tr('ניסיון חוזר')}</sw-button></p>` : nothing}</section>`;
  }

  private person(p: DocumentMissingPerson): TemplateResult {
    const why = p.state === 'no_app' ? tr('בלי האפליקציה') : p.state === 'opened' ? tr('פתח ולא אישר') : tr('עוד לא פתח');
    const more = [unitName(p), why].filter(Boolean).join(', ');
    return html`<div class="person" role="listitem"><span class="cut" dir="auto" title=${p.name}>${p.name}</span><small class="cut" title=${more}>${more}</small></div>`;
  }

  /** Who read, as far as the setting lets this person know. */
  private readers(d: TenantDocumentDetail): TemplateResult {
    const doc = d.document;
    if (doc.state === 'deleted') return html`<p class="note" data-purge>${doc.purge_at ? tr('נמחק {when}. אפשר להחזיר אותו עד {until}, ואחרי זה הוא נמחק לתמיד.', { when: day(doc.deleted_at), until: day(doc.purge_at) }) : tr('המסמך נמחק.')}</p><span class="sp"></span>`;
    if (doc.done === null) return html`<p class="note" data-receipts=${doc.receipts}>${doc.receipts === 'small' ? tr('כשרק מעטים רואים את המסמך, או כשהקהל שלו השתנה, לא מראים כמה קראו. כך לא נחשף מי קרא.') : tr('אישורי הקריאה כבויים בהגדרות, ולכן לא רואים כאן מי קרא.')}</p><span class="sp"></span>`;
    const left = missingCount(doc) ?? 0;
    const read = doc.counted === 'read';
    const lost = doc.audience_gone ? html`<p class="note" data-audience-gone>${tr('{n} מהמקומות שנבחרו למסמך כבר לא קיימים בבניין. אפשר לשנות מי רואה בעריכת הפרטים.', { n: doc.audience_gone })}</p>` : nothing;
    const hero = html`<div class="hero" data-done=${doc.done}><b>${num(doc.done)}</b><span class="muted">${read ? tr('מתוך {all} קראו', { all: num(doc.people) }) : tr('מתוך {all} פתחו', { all: num(doc.people) })}</span></div>
      <span class="meter" role="img" aria-label=${doneText(doc)}><i style=${`inline-size:${donePct(doc) ?? 0}%`}></i></span>${countedText(doc) ? html`<small data-counted-from>${countedText(doc)}</small>` : nothing}${lost}`;
    if (!doc.people) return html`${lost}<p class="note">${tr('עוד אין מי שיקרא')}</p><span class="sp"></span>`;
    if (!left) return html`${hero}<p class="note" data-all-read>${read ? tr('כולם קראו.') : tr('כולם פתחו.')}</p><span class="sp"></span>`;
    const bell = d.may_remind ? html`<sw-button size="sm" icon="bell" data-remind ?disabled=${!!this.busy} @click=${() => void this.askRemind(doc)}>${tr('תזכורת ל־{k}', { k: num(left) })}</sw-button>` : nothing;
    const title = html`<h3>${read ? tr('עוד לא קראו') : tr('עוד לא פתחו')}${bell}</h3>`;
    const names = doc.receipts !== 'names' ? html`<p class="note" data-left=${left}>${tr('שמות לא מוצגים לפי ההגדרות. חסרים: {k}.', { k: num(left) })}</p><span class="sp"></span>`
      : this.missingError ? html`<p class="err" role="alert">${this.missingError} <sw-button size="sm" @click=${() => void this.readMissing(doc, this.missing?.people.length ?? 0)}>${tr('ניסיון חוזר')}</sw-button></p><span class="sp"></span>`
        : !this.missing ? html`<sw-state-panel bare state="loading"></sw-state-panel>`
          : this.paged('missing', this.missing.people, this.missing.total ?? this.missing.people.length, this.missingPage, (p) => { this.missingPage = p; }, () => this.moreMissing(doc), (p) => this.person(p), tr('עוד לא קראו'));
    return html`${hero}${title}${names}`;
  }

  private asked = -1;
  private moreMissing(doc: TenantDocument) {
    const have = this.missing?.people.length ?? 0;
    if (!have || this.asked === have || this.missingError) return;
    this.asked = have;
    void this.readMissing(doc, have).finally(() => { this.asked = -1; });
  }

  private versions(d: TenantDocumentDetail): TemplateResult {
    const doc = d.document;
    const shown = this.fit.tight('missing') ? 1 : VERSIONS_SHOWN; // the people who did not read need the room first
    const pages = Math.ceil(d.versions.length / shown);
    const at = Math.min(this.versionPage, pages);
    const may = doc.may_change && doc.state !== 'deleted' && this.compose?.author !== 'committee'; // a single version: the management alone
    const mayOpen = this.compose?.author !== 'committee' || doc.author === 'committee'; // of a document of the management the committee sees what the residents see
    const act = (v: TenantDocumentVersion) => (!may || (!v.deleted_at && !this.compose?.may_delete_version) || v.n === doc.version ? nothing
      : v.deleted_at ? html`<sw-button iconOnly size="sm" variant="ghost" icon="refresh" label=${tr('החזרת גרסה {n}', { n: v.n })} data-version-back ?disabled=${!!this.busy} @click=${() => void this.versionBack(doc, v.n)}></sw-button>`
        : html`<sw-button iconOnly size="sm" variant="ghost" icon="trash" label=${tr('מחיקת גרסה {n}', { n: v.n })} data-version-delete ?disabled=${!!this.busy} @click=${() => void this.removeVersion(doc, v)}></sw-button>`);
    return html`<h3>${tr('גרסאות')}${pages > 1 ? html`<sw-pager label=${tr('גרסאות')} .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.versionPage = e.detail.page; }}></sw-pager>` : nothing}</h3>
      <div class="vers" role="list" aria-label=${tr('גרסאות')}>${d.versions.slice((at - 1) * shown, at * shown).map((v) => {
        const what = v.deleted_at ? tr('נמחקה. אפשר להחזיר עד {until}', { until: day(v.purge_at) }) : v.what_changed || (v.n === 1 ? tr('גרסה ראשונה') : '');
        const line = html`<b>${v.n}</b><span class="cut" dir="auto" title=${what}>${what}</span>${v.deleted_at ? nothing : html`<small>${day(v.published_at)}</small>`}`;
        return html`<div class="ver" role="listitem" data-version=${v.n}>${v.deleted_at || !mayOpen ? html`<div class="vo">${line}</div>`
          : html`<button type="button" class="vo" data-version-open aria-label=${tr('פתיחת גרסה {n}, {what}', { n: v.n, what: what || day(v.published_at) })} @click=${() => this.view(v)}>${line}<sw-icon name="eye" size="16"></sw-icon></button>`}${act(v)}</div>`;
      })}</div>`;
  }

  private panel(): TemplateResult {
    const id = this.chosen;
    const back = this.phone ? html`<div><sw-button size="sm" variant="ghost" icon="chevronBack" data-back @click=${() => this.back(id)}>${tr('כל המסמכים')}</sw-button></div>` : nothing;
    const box = (body: unknown) => html`<section class="panel" data-doc-detail aria-label=${tr('המסמך שנבחר')}>${back}${body}</section>`;
    if (!id) return box(html`<sw-state-panel bare state="empty" icon="inbox" heading=${tr('בחרו מסמך מהרשימה')} hint=${tr('כאן רואים מי קרא ומי עוד לא.')}></sw-state-panel>`);
    if (this.detailError && !this.detail) return box(html`<sw-state-panel bare state="error" heading=${tr('לא הצלחנו לטעון את המסמך')} hint=${this.detailError} actionLabel=${tr('ניסיון חוזר')} @action=${() => void this.open(id)}></sw-state-panel>`);
    const d = this.detail;
    if (!d || d.document.id !== id) return box(html`<sw-state-panel bare state="loading"></sw-state-panel>`);
    const doc = d.document;
    const busy = !!this.busy;
    const now = d.versions.find((v) => v.n === doc.version) ?? d.versions[0];
    const audience = audienceText(doc, tenantsKind());
    const deleted = doc.state === 'deleted';
    const open = now ? html`<sw-button icon="eye" data-open @click=${() => this.view(now)}>${tr('פתיחה')}</sw-button>` : nothing;
    const acts = deleted ? html`${doc.may_change ? html`<sw-button variant="primary" icon="refresh" data-restore ?disabled=${busy} @click=${() => void this.putBack(doc, false)}>${tr('ביטול המחיקה')}</sw-button>` : nothing}${open}`
      : html`${doc.may_change ? html`<sw-button variant="primary" icon="upload" data-new-version ?disabled=${busy} @click=${() => { this.dialog = 'version'; }}>${tr('גרסה חדשה')}</sw-button>` : nothing}${open}
        ${!doc.may_change ? nothing : doc.state === 'hidden' ? html`<sw-button icon="eye" data-show ?disabled=${busy} @click=${() => void this.change('show', () => showDocument(doc.id, doc.revision), () => this.say(tr('הדיירים רואים את המסמך.')))}>${tr('הצגה')}</sw-button>`
          : html`<sw-button icon="eyeOff" data-hide ?disabled=${busy} @click=${() => void this.change('hide', () => hideDocument(doc.id, doc.revision), () => this.say(`${tr('הדיירים כבר לא רואים את המסמך.')} ${messageStays()}`))}>${tr('הסתרה')}</sw-button>`}`;
    return box(html`<div class="head"><div class="tx"><h2 dir="auto" title=${doc.title}>${doc.title}</h2><div class="meta"><small>${day(doc.published_at)}, ${tr('{n} עמודים', { n: doc.pages })}</small><span class="tag" title=${audience}>${audience}</span>
        ${doc.state === 'hidden' ? html`<span class="tag hid">${tr('מוסתר מהדיירים')}</span>` : nothing}${doc.ask_read && !deleted ? html`<span class="tag ask">${tr('מבקשים אישור קריאה')}</span>` : nothing}</div></div>
        ${doc.may_change && !deleted ? html`<sw-button iconOnly size="sm" variant="ghost" icon="edit" label=${tr('עריכת פרטי המסמך')} data-edit ?disabled=${busy} @click=${() => { this.dialog = 'edit'; }}></sw-button>
          <sw-button iconOnly size="sm" variant="ghost" icon="trash" label=${tr('מחיקת המסמך')} data-delete ?disabled=${busy} @click=${() => void this.removeDoc(doc)}></sw-button>` : nothing}</div>
      ${now?.state === 'waiting' ? html`<p class="note" data-waiting>${tr('השרת מכין את העמודים מחדש אחרי שחזור. בינתיים אי אפשר לפתוח את המסמך.')}</p>` : now?.state === 'failed' ? html`<p class="err" role="alert" data-failed>${tr('אי אפשר להציג את הקובץ. העלו אותו שוב כגרסה חדשה.')}</p>` : nothing}
      ${this.readers(d)}${this.versions(d)}${doc.may_change || now ? html`<div class="acts">${acts}</div>` : nothing}`);
  }

  private remindDialog(doc: TenantDocument): TemplateResult {
    const r = this.remind;
    const missed = r ? r.not_reached.reduce((a, g) => a + g.n, 0) : 0;
    const reached = r ? Math.max(0, r.missing - missed) : 0;
    return html`<sw-dialog open heading=${doc.counted === 'read' ? tr('תזכורת למי שעוד לא קרא') : tr('תזכורת למי שעוד לא פתח')} subheading=${doc.title} .locked=${this.busy === 'remind'} data-remind-dialog @close=${() => { this.dialog = ''; }}>
      ${this.remindError ? html`<p class="err" role="alert">${this.remindError}</p>` : !r ? html`<sw-state-panel compact state="loading"></sw-state-panel>`
        : html`<p class="note" data-remind-line>${reached ? tr('באפליקציה: {app}. בוואטסאפ: {wa}.', { app: num(r.in_app), wa: num(r.by_whatsapp) }) : tr('כרגע התזכורת לא תגיע לאף אחד.')}</p>
          ${missed ? html`<p class="note">${tr('לא יקבלו: {why}', { why: notReachedText(r.not_reached) })}</p>` : nothing}
          <p class="note">${r.reminders_left > 1 ? tr('אחריה אפשר לשלוח עוד {k}.', { k: r.reminders_left - 1 }) : tr('זו התזכורת האחרונה שאפשר לשלוח על המסמך הזה.')}</p>`}
      <sw-button slot="footer" ?disabled=${this.busy === 'remind'} @click=${() => { this.dialog = ''; }}>${tr('ביטול')}</sw-button>
      ${r && reached && !this.remindError ? html`<sw-button slot="footer" variant="primary" icon="bell" data-remind-send ?disabled=${!!this.busy} @click=${() => void this.sendRemind(doc)}>${this.busy === 'remind' ? tr('שולחים…') : tr('שליחה ל־{k}', { k: num(reached) })}</sw-button>` : nothing}</sw-dialog>`;
  }

  private dialogs() {
    const c = this.compose!;
    const doc = this.detail?.document;
    const close = () => { this.dialog = ''; };
    if (this.dialog === 'new' || ((this.dialog === 'version' || this.dialog === 'edit') && doc)) {
      const draftOf = this.dialog === 'new' ? '' : doc?.id ?? '';
      return html`<tenants-document-form .mode=${this.dialog} .compose=${c} .doc=${doc ?? null} .draft=${this.drafts.get(draftOf) ?? null} kind=${tenantsKind()} ?phone=${this.phone} @draft=${(e: CustomEvent<DocumentDraft>) => { this.drafts.set(draftOf, e.detail); }}
        @close=${close} @saved=${(e: CustomEvent<DocumentSaved>) => this.saved(e)} @moved=${(e: CustomEvent<() => void>) => void this.changedMeanwhile(e)} @places=${() => void this.places()}></tenants-document-form>`;
    }
    if (this.dialog === 'view' && doc && this.viewing) return html`<tenants-document-viewer .doc=${doc} .version=${this.viewing} @close=${close} @moved=${() => void this.open(doc.id, true)}></tenants-document-viewer>`;
    return this.dialog === 'remind' && doc ? this.remindDialog(doc) : nothing;
  }

  private toast() {
    if (!this.toaster.text) return nothing;
    return html`<div class="toast" role=${this.toaster.tone === 'err' ? 'alert' : 'status'} data-toast>${this.toaster.text}${this.undo ? html`<button type="button" data-undo @click=${() => { const run = this.undo; this.toaster.clear(); run?.(); }}>${tr('ביטול המחיקה')}</button>` : nothing}</div>`;
  }

  render() {
    const c = this.compose;
    if (this.off) return html`<sw-state-panel state="empty" icon="inbox" heading=${tr('המסמכים לדיירים כבויים')} hint=${tr('אפשר להפעיל אותם בהגדרות, קשרי דיירים.')} data-documents-state="off"></sw-state-panel>`;
    if (this.error && !c) return html`<sw-state-panel state="error" heading=${tr('לא הצלחנו לטעון את המסמכים')} hint=${this.error} actionLabel=${tr('ניסיון חוזר')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!c) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!c.buildings.length) return html`<sw-state-panel icon="building" state="empty" heading=${tr('אין בניין שמותר לך לראות את המסמכים שלו')} quiet data-documents-state="no-buildings"></sw-state-panel>`;
    const phone = this.phone;
    const moving = !!this.wanted;
    const start = () => { this.dialog = 'new'; };
    const add = !c.may_publish ? nothing : phone && this.docs?.length ? html`<sw-button iconOnly variant="primary" icon="plus" label=${tr('מסמך חדש')} data-new @click=${start}></sw-button>`
      : html`<sw-button variant="primary" icon="plus" data-new @click=${start}>${tr('מסמך חדש')}</sw-button>`;
    const bin = html`<sw-button ?iconOnly=${phone} size=${phone ? 'md' : 'sm'} variant=${this.bin ? 'secondary' : 'ghost'} icon=${this.bin ? 'chevronBack' : 'trash'} label=${this.bin ? tr('חזרה למסמכים') : tr('נמחקו')} data-bin
      @click=${() => { this.bin = !this.bin; this.docs = null; this.chosen = ''; this.detail = null; void this.read(); }}>${phone ? nothing : this.bin ? tr('חזרה למסמכים') : tr('נמחקו')}</sw-button>`;
    const none = !!this.docs && !this.docs.length && !this.bin && this.filter === 'every' && !this.listError;
    const picked = phone && !!this.chosen;
    const kinds = html`<sw-segmented size="sm" ?block=${phone} label=${tr('סוג')} value=${this.filter} data-kinds
      .options=${[{ value: 'every', label: tr('הכול') }, { value: 'rules', label: tr('תקנון') }, { value: 'minutes', label: tr('פרוטוקולים') }, { value: 'guide', label: tr('הוראות') }]}
      @change=${(e: CustomEvent<SegmentedChange>) => { this.filter = e.detail.value as Filter; this.docs = null; this.chosen = ''; this.detail = null; void this.read(); }}></sw-segmented>`;
    const body = moving ? (this.error ? html`<sw-state-panel state="error" heading=${tr('לא הצלחנו לטעון את המסמכים')} hint=${this.error} actionLabel=${tr('ניסיון חוזר')} @action=${() => void this.load(this.wanted)}></sw-state-panel>` : html`<sw-state-panel state="loading"></sw-state-panel>`)
      : none ? html`<sw-state-panel state="empty" icon="inbox" heading=${tr('עוד אין מסמכים')} hint=${tr('תקנון, פרוטוקולים והוראות, במקום אחד לכל הדיירים.')} data-documents-state="empty">${add}</sw-state-panel>`
      : html`<div class="cols">${picked ? nothing : this.listPanel()}${phone && !picked ? nothing : this.panel()}</div>`;
    const chooser = this.chooser();
    return html`${picked ? nothing : html`${phone && chooser !== nothing ? html`<div class="top">${chooser}</div>` : nothing}<div class="top">${phone ? nothing : chooser}${none || moving ? nothing : kinds}<span class="sp"></span>${c.may_publish && !moving ? bin : nothing}${none || moving ? nothing : add}</div>`}
      ${body}${this.dialogs()}${this.toast()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-documents': TenantsDocuments;
  }
}
