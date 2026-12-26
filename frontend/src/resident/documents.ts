/**
 * DOCUMENTS-APP-2820: the building's documents of a resident (server: docs/changes/TENANT-DOCUMENTS-2820.md). A part of its own, loaded by
 * section-documents.ts once the gate has answered that this person has documents.
 *  - at home: a card for the document that waits to be read, and a row to all of them;
 *  - in place of home: the list, and one document - what changed, its pages as the server's pictures, one at a time, and "I read it".
 * Opening is not reading: "I read it" is a press of its own, and it is said only after the gate has answered. A document that changed or
 * was deleted while it is open says so. Everything in memory is one person's: every answer checks the owner first, a sign-out empties
 * it. Own rules in one constructable sheet (the gate's CSP lets no element carry a style).
 */
import { h, icon, ICONS } from './dom';
import { writeRefusal } from './flow';
import type { SectionCtx } from './registry';
import { fill, localeOf, text, type Words } from './text';

export interface ResidentDocument {
  id: string;
  title: string;
  kind: 'rules' | 'minutes' | 'guide';
  building: string;
  version: number;
  published_at: string;
  pages: number;
  what_changed: string;
  ask_read: boolean;
  state: 'new' | 'opened' | 'read';
  read_at: string | null;
  waiting: boolean;
  /** the version of today was not opened yet, also when an earlier one was confirmed */
  unseen: boolean;
  reminded_at: string | null;
}
export interface ResidentDocuments { enabled: boolean; waiting: number; documents: ResidentDocument[] }

const DOC_WORDS = {
  rules: { he: 'תקנון', en: 'Rules' },
  minutes: { he: 'פרוטוקול', en: 'Minutes' },
  guide: { he: 'הוראות', en: 'Instructions' },
  card: { he: 'מסמך חדש לקריאה', en: 'A new document to read' },
  ask: { he: 'מבקשים מכם לאשר שקראתם אותו.', en: 'You are asked to confirm that you have read it.' },
  others: { he: 'מסמכים נוספים לקריאה: {n}', en: 'More documents to read: {n}' },
  reminder: { he: 'תזכורת', en: 'Reminder' },
  open: { he: 'לקריאה', en: 'To read' },
  openIt: { he: 'לקריאה', en: 'Read it' },
  all: { he: 'מסמכי הבניין', en: 'Building documents' },
  one: { he: 'מסמך אחד', en: 'One document' },
  count: { he: '{n} מסמכים', en: '{n} documents' },
  fresh: { he: 'חדש', en: 'New document' },
  read: { he: 'נקרא', en: 'Read' },
  version: { he: 'גרסה {n}', en: 'Version {n}' },
  changed: { he: 'מה השתנה', en: 'What changed' },
  page: { he: 'עמוד {n} מתוך {all}', en: 'Page {n} of {all}' },
  prev: { he: 'העמוד הקודם', en: 'Previous page' },
  next: { he: 'העמוד הבא', en: 'Next page' },
  larger: { he: 'הגדלה', en: 'Larger' },
  smaller: { he: 'הקטנה', en: 'Smaller' },
  iRead: { he: 'קראתי', en: 'I have read it' },
  sending: { he: 'שולחים…', en: 'Sending the answer…' },
  readOn: { he: 'אישרתם שקראתם, {when}', en: 'You confirmed that you read it, {when}' },
  newer: { he: 'המסמך עודכן בזמן שקראתם. זו הגרסה החדשה.', en: 'The document was updated while you were reading. This is the new version.' },
  notAsked: { he: 'כבר לא מבקשים אישור למסמך הזה.', en: 'A confirmation is no longer asked for this document.' },
  gone: { he: 'המסמך הזה כבר לא זמין', en: 'This document is no longer available' },
  goneBody: { he: 'ייתכן שהוסר, או שהוא כבר לא מיועד לכם.', en: 'It was removed, or it is no longer meant for you.' },
  preparing: { he: 'העמודים עוד לא מוכנים. נסו שוב בעוד כמה דקות.', en: 'The pages are not ready yet. Try again in a few minutes.' },
  unreadable: { he: 'אי אפשר להציג את המסמך הזה. פנו להנהלת הבניין.', en: 'This document cannot be shown. Contact the building management.' },
  noPage: { he: 'העמוד לא נטען.', en: 'The page did not load.' },
  noDocument: { he: 'המסמך לא נטען.', en: 'The document did not load.' },
  more: { he: 'עוד מסמכים', en: 'More documents' },
} satisfies Record<string, Words>;
type Key = keyof typeof DOC_WORDS;

const FILE = 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6';
const NEXT = 'M9 6l6 6-6 6';
const PAGE = 12;

const CSS = `.card.to-read{border-color:var(--sw-accent);background:var(--sw-accent-soft)}.card.to-read p{color:var(--sw-text);overflow-wrap:anywhere}
.doc-row{display:flex;align-items:center;gap:.75rem;inline-size:100%;min-block-size:3.75rem;padding:.5rem .875rem;border:var(--sw-hair) solid var(--sw-border);border-radius:var(--sw-r-lg);background:var(--sw-surface);color:var(--sw-text);font:inherit;text-align:start;transition:transform 120ms var(--sw-ease)}
.doc-row:active{transform:scale(.985)}
.doc-row .ic{flex:none;color:var(--sw-text-2)}.doc-row .flip{inline-size:1.125rem;block-size:1.125rem;color:var(--sw-text-3)}
.doc-row .grow{display:flex;flex-direction:column;flex:1;min-inline-size:0}
.doc-row b{font-weight:650;line-height:1.3;overflow-wrap:anywhere}.doc-row small{color:var(--sw-text-2);font-size:.875rem;overflow-wrap:anywhere}
.doc-row .tag{flex:none}
.doc-head{display:flex;flex-direction:column;gap:.125rem;overflow-wrap:anywhere}.doc-head p{color:var(--sw-text-2);font-size:.9375rem}
[data-docs-head]:focus{outline:none}
.changed{padding:.75rem 1rem;border-radius:var(--sw-r-md);background:var(--sw-warning-soft);color:var(--sw-text);overflow-wrap:anywhere}
.changed b{display:block;color:var(--sw-warning);font-weight:700}
.paper{display:grid;place-items:center;min-block-size:16rem;border:var(--sw-hair) solid var(--sw-border);border-radius:var(--sw-r-sm);background:var(--sw-surface);overflow:hidden;scroll-margin-block:7rem}
.paper img{display:block;inline-size:100%;block-size:auto}.paper img.old{opacity:.45}
.paper.large{display:block;overflow-x:auto;overscroll-behavior-inline:contain}.paper.large img{inline-size:200%;max-inline-size:none}
.paper .stack{padding:1rem;text-align:center;justify-items:center}
.doc-pages{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:.5rem}
.doc-pages .btn{flex:none;inline-size:2.75rem;padding:0}.doc-pages span{min-inline-size:6.5rem;text-align:center;font-variant-numeric:tabular-nums}
.doc-pages .btn.size{inline-size:auto;padding:0 .875rem}
.confirm-bar{position:sticky;inset-block-end:calc(4.75rem + env(safe-area-inset-bottom,0rem));z-index:1;display:grid;gap:.375rem;padding:.625rem;border-radius:1.875rem;background:var(--sw-surface);border:var(--sw-hair) solid var(--sw-border);box-shadow:var(--sw-shadow);text-align:center}
.confirm-bar p{font-size:.9375rem}.confirm-bar .btn{inline-size:100%}
.confirm-bar.done{display:flex;align-items:center;justify-content:center;gap:.5rem;min-block-size:3.125rem;background:var(--sw-success-soft);border-color:transparent;color:var(--sw-success);font-weight:650;box-shadow:none}
@media (min-width:40em){.paper img{inline-size:auto;max-inline-size:100%;max-block-size:72vh}.paper.large img{inline-size:100%;max-block-size:none}}`;
let sheet: CSSStyleSheet | null = null;

function adopt(): void {
  try {
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
    }
    if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  } catch {
    // an older engine draws the documents with the page's own rules only
  }
}

// ---------------------------------------------------------------- one person's state

type Trouble = 'preparing' | 'unreadable' | 'failed' | null;
const closed = () => ({
  /** '' home, 'all' the list, else a document's id */
  at: '',
  page: 1,
  /** the picture on the screen, and the page and the version it is of: only what was seen is confirmed */
  src: '',
  drawn: 0,
  seen: 0,
  trouble: null as Trouble,
  /** the document itself did not answer */
  failed: false,
  gone: false,
  /** the version that was refused before this reading (0: none), and whether the one read now is another */
  was: 0,
  newer: false,
  /** the press was refused: no confirmation is asked any more */
  notAsked: false,
  large: false,
  sending: false,
  refusal: '',
});
let owner = '';
let docs: ResidentDocument[] = [];
let shown = PAGE;
let s = closed();
/** one request id for each version somebody confirms, so a press after a lost answer is the same request */
let ids = new Map<string, string>();

const live = (ctx: SectionCtx): boolean => `${ctx.generation}:${ctx.me.device.id}` === owner;
const say = (ctx: SectionCtx, key: Key, vars: Record<string, string | number> = {}): string => fill(ctx.t(DOC_WORDS[key]), vars);

function when(ctx: SectionCtx, iso: string | null, time = false): string {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(localeOf(ctx.lang), { day: 'numeric', month: 'numeric', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
}

/** The gate's list of this person. */
export function take(who: string, list: ResidentDocument[]): void {
  owner = who;
  docs = list;
  adopt();
}

function close(): void {
  if (s.src) URL.revokeObjectURL(s.src);
  s = closed();
}

/** Home is no longer drawn: the open document closes and its picture is let go; `ended`: the person is gone. */
export function leave(ended: boolean): void {
  close();
  if (!ended) return;
  owner = '';
  docs = [];
  shown = PAGE;
  ids = new Map();
}

function show(ctx: SectionCtx, at: string): void {
  close();
  s.at = at;
  if (at && at !== 'all') read(ctx);
  ctx.go('home'); // the page's own way to a screen: its top
  document.querySelector<HTMLElement>('[data-docs-head]')?.focus({ preventScroll: true });
}

const lost = (ctx: SectionCtx, id: string): void => {
  docs = docs.filter((d) => d.id !== id);
  if (s.src) URL.revokeObjectURL(s.src);
  s = { ...closed(), at: s.at, gone: true };
  ctx.rerender();
};

/** The document (the gate marks it opened), then its page. */
function read(ctx: SectionCtx): void {
  const mine = s;
  const id = s.at;
  s.failed = false;
  void ctx.api.get<{ document: ResidentDocument }>(`documents/${id}`).then((r) => {
    if (!live(ctx) || s !== mine) return;
    if (r.ok) {
      const d = r.value.document;
      docs = docs.map((x) => (x.id === id ? d : x));
      s.page = Math.min(s.page, d.pages);
      s.newer = s.was > 0 && s.was !== d.version;
      picture(ctx, d);
    } else if (r.failure.status === 404) return lost(ctx, id);
    else s.failed = true;
    ctx.rerender();
  });
}

function picture(ctx: SectionCtx, d: ResidentDocument): void {
  // the list came after the document was opened and holds a newer version: read from its first page, never mixed with the old one
  if (s.seen && s.seen !== d.version) return renew(ctx, d.id, s.seen);
  const mine = s;
  const page = s.page;
  s.trouble = null;
  void ctx.api.image(`documents/${d.id}/versions/${d.version}/pages/${page}`).then((r) => {
    if (!live(ctx) || s !== mine || s.page !== page) return;
    if (r.ok && r.value.type.startsWith('image/')) {
      if (s.src) URL.revokeObjectURL(s.src);
      s.src = URL.createObjectURL(r.value);
      s.drawn = page;
      s.seen = d.version;
    } else if (!r.ok && r.failure.status === 404) {
      // the version was replaced or the document was removed: the document itself tells which
      if (s.was !== d.version) return renew(ctx, d.id, d.version);
      s.trouble = 'failed';
    } else s.trouble = r.ok ? 'failed' : r.failure.code === 'document_preparing' ? 'preparing' : r.failure.code === 'document_unreadable' ? 'unreadable' : 'failed';
    ctx.rerender();
  });
}

/** The version on the screen was refused: the document is read again from its first page, and the screen says so when it is a new one. */
function renew(ctx: SectionCtx, id: string, was: number, notAsked = false): void {
  close();
  s.notAsked = notAsked;
  s.at = id;
  s.was = was;
  read(ctx);
  ctx.rerender();
}

function turn(ctx: SectionCtx, d: ResidentDocument, by: number): void {
  s.page = Math.min(d.pages, Math.max(1, s.page + by));
  picture(ctx, d);
  ctx.rerender();
  document.querySelector('.paper')?.scrollIntoView?.({ block: 'start' });
}

function confirmRead(ctx: SectionCtx, d: ResidentDocument): void {
  if (s.sending) return;
  const mine = s;
  const version = s.seen;
  const key = `${d.id}-${version}`;
  const id = ids.get(key) ?? globalThis.crypto.randomUUID();
  ids.set(key, id);
  s.sending = true;
  s.refusal = '';
  void ctx.api.send<{ version: number; read_at: string }>('POST', `documents/${d.id}/read`, { client_request_id: id, version }).then((r) => {
    if (!live(ctx)) return;
    mine.sending = false;
    if (r.ok) docs = docs.map((x) => (x.id === d.id && x.version === r.value.version ? { ...x, state: 'read' as const, read_at: r.value.read_at, waiting: false, reminded_at: null } : x));
    else if (s === mine) {
      if (r.failure.status === 404) return lost(ctx, d.id);
      if (r.failure.status === 409) return renew(ctx, d.id, version, r.failure.code === 'not_asked');
      const why = writeRefusal(r.failure);
      s.refusal = text(ctx.lang, why.key, why.vars);
    }
    ctx.rerender();
  });
  ctx.rerender();
}

// ---------------------------------------------------------------- home

const button = (action: string, run: () => void, attrs: Record<string, string | boolean>, cls: string, ...inside: (Node | string)[]): HTMLElement =>
  h('button', { class: cls, attrs: { type: 'button', 'data-action': action, ...attrs }, on: { click: run } }, ...inside);

export function drawCard(ctx: SectionCtx): Node | null {
  if (!live(ctx)) return null;
  const waiting = docs.filter((d) => d.waiting);
  const d = waiting[0];
  if (!d) return null;
  return h('section', { class: 'card to-read', attrs: { 'data-card': 'to-read', 'data-key': 'to-read' } },
    h('div', { class: 'card-head' }, icon(FILE), h('h2', { class: 'grow' }, say(ctx, 'card')), d.reminded_at ? h('span', { class: 'tag warn' }, say(ctx, 'reminder')) : null),
    h('p', null, h('b', null, h('bdi', null, d.title)), d.version > 1 ? `, ${say(ctx, 'version', { n: d.version })}` : ''),
    h('p', null, say(ctx, 'ask')),
    waiting.length > 1 ? h('p', { class: 'hint' }, say(ctx, 'others', { n: waiting.length - 1 })) : null,
    h('div', { class: 'actions' }, button('doc-open', () => show(ctx, d.id), {}, 'btn', say(ctx, 'openIt'))));
}

export function drawRow(ctx: SectionCtx): Node | null {
  if (!live(ctx) || !docs.length) return null;
  return button('docs-all', () => show(ctx, 'all'), { 'data-key': 'docs-all' }, 'doc-row', icon(FILE),
    h('span', { class: 'grow' }, h('b', null, say(ctx, 'all')), h('small', null, docs.length === 1 ? say(ctx, 'one') : say(ctx, 'count', { n: docs.length }))), icon(NEXT, 'ic flip'));
}

// ---------------------------------------------------------------- the screens in place of home

export function drawScreen(ctx: SectionCtx): Node | null {
  if (!live(ctx) || !s.at) return null;
  const d = docs.find((x) => x.id === s.at);
  const inside = s.at === 'all' ? list(ctx) : d ? one(ctx, d) : [h('div', { class: 'empty', attrs: { role: 'status', 'data-gone': '' } }, icon(FILE, 'ic big'),
    h('h2', { attrs: { tabindex: -1, 'data-docs-head': '' } }, say(ctx, 'gone')), h('p', null, say(ctx, 'goneBody')))];
  return h('div', { class: 'section', attrs: { 'data-screen': s.at === 'all' ? 'documents' : 'document', 'data-key': `doc-${s.at}` } },
    button('doc-back', () => show(ctx, s.at === 'all' || docs.length < (s.gone ? 1 : 2) ? '' : 'all'), { 'data-key': 'back' }, 'btn soft back', icon(ICONS.back, 'ic flip'), text(ctx.lang, 'back')), ...inside);
}

/** Its kind, the day and - for a person of several buildings - the building. */
function about(ctx: SectionCtx, d: ResidentDocument): string {
  const many = new Set(docs.map((x) => x.building)).size > 1;
  return [say(ctx, d.kind), when(ctx, d.published_at), d.version > 1 ? say(ctx, 'version', { n: d.version }) : '', many ? d.building : ''].filter(Boolean).join(' · ');
}

function list(ctx: SectionCtx): (Node | null)[] {
  const tag = (d: ResidentDocument): HTMLElement | null => (d.waiting ? h('span', { class: 'tag warn' }, say(ctx, 'open')) : d.unseen ? h('span', { class: 'tag' }, say(ctx, 'fresh'))
    : d.ask_read && d.state === 'read' ? h('span', { class: 'tag ok' }, say(ctx, 'read')) : null);
  return [h('h2', { class: 'section-title', attrs: { tabindex: -1, 'data-docs-head': '' } }, say(ctx, 'all')),
    ...docs.slice(0, shown).map((d) => h('button', { class: 'doc-row', attrs: { type: 'button', 'data-doc': d.id, 'data-key': d.id }, on: { click: () => show(ctx, d.id) } }, icon(FILE),
      h('span', { class: 'grow' }, h('b', null, h('bdi', null, d.title)), h('small', null, about(ctx, d))), tag(d))),
    docs.length > shown ? button('docs-more', () => { shown += PAGE; ctx.rerender(); }, {}, 'btn soft', say(ctx, 'more')) : null];
}

function one(ctx: SectionCtx, d: ResidentDocument): (Node | null)[] {
  return [
    h('div', { class: 'doc-head' }, h('h2', { class: 'section-title', attrs: { tabindex: -1, 'data-docs-head': '' } }, h('bdi', null, d.title)), h('p', null, about(ctx, d))),
    s.newer || (s.notAsked && !d.ask_read) ? h('p', { class: 'note', attrs: { role: 'status', 'data-note': s.newer ? 'changed' : 'not-asked' } }, icon(ICONS.refresh), h('span', null, say(ctx, s.newer ? 'newer' : 'notAsked'))) : null,
    d.what_changed ? h('div', { class: 'changed', attrs: { 'data-changed': '' } }, h('b', null, say(ctx, 'changed')), h('bdi', null, d.what_changed)) : null,
    paper(ctx, d),
    h('div', { class: 'doc-pages', attrs: { 'data-key': 'pages' } },
      d.pages > 1 ? button('doc-prev', () => turn(ctx, d, -1), { 'aria-label': say(ctx, 'prev'), disabled: s.page <= 1 }, 'btn soft small', icon(ICONS.back, 'ic flip')) : '',
      h('span', { attrs: { 'aria-live': 'polite' } }, say(ctx, 'page', { n: s.page, all: d.pages })),
      d.pages > 1 ? button('doc-next', () => turn(ctx, d, 1), { 'aria-label': say(ctx, 'next'), disabled: s.page >= d.pages }, 'btn soft small', icon(NEXT, 'ic flip')) : '',
      button('doc-size', () => { s.large = !s.large; ctx.rerender(); }, { 'aria-pressed': s.large ? 'true' : 'false' }, 'btn soft small size', say(ctx, s.large ? 'smaller' : 'larger'))),
    confirmBar(ctx, d),
  ];
}

function paper(ctx: SectionCtx, d: ResidentDocument): HTMLElement {
  const retry = (words: Key, trouble: string, run: (() => void) | null) => h('div', { class: 'stack', attrs: { 'data-page-trouble': trouble, 'data-key': 'trouble' } }, h('p', { attrs: { role: 'alert' } }, say(ctx, words)),
    run && button('retry', () => { run(); ctx.rerender(); }, {}, 'btn soft small', text(ctx.lang, 'retry')));
  let inside: HTMLElement;
  if (s.failed) inside = retry('noDocument', 'document', () => read(ctx));
  else if (s.trouble) inside = retry(s.trouble === 'failed' ? 'noPage' : s.trouble, s.trouble, s.trouble === 'unreadable' ? null : () => picture(ctx, d)); // unreadable: asking again cannot help
  else if (s.src) {
    const img = document.createElement('img');
    img.src = s.src;
    img.alt = `${d.title}, ${say(ctx, 'page', { n: s.drawn, all: d.pages })}`;
    img.setAttribute('data-page', String(s.drawn));
    if (s.drawn !== s.page) img.className = 'old';
    inside = img;
  } else inside = h('p', { class: 'hint' }, text(ctx.lang, 'loading'));
  // an enlarged page moves sideways inside its own frame: the keyboard reaches it too
  return h('div', { class: s.large ? 'paper large' : 'paper', attrs: { 'data-key': 'paper', 'aria-busy': !s.failed && !s.trouble && s.drawn !== s.page ? 'true' : 'false', ...(s.large ? { tabindex: 0, role: 'group', 'aria-label': d.title } : {}) } }, inside);
}

function confirmBar(ctx: SectionCtx, d: ResidentDocument): HTMLElement | null {
  if (!d.ask_read) return null;
  if (d.state === 'read') {
    return h('div', { class: 'confirm-bar done', attrs: { role: 'status', 'data-read': '', 'data-key': 'done' } }, icon(ICONS.check), h('span', null, say(ctx, 'readOn', { when: when(ctx, d.read_at, true) })));
  }
  return h('div', { class: 'confirm-bar', attrs: { 'data-key': 'confirm' } },
    s.refusal ? h('p', { class: 'refusal', attrs: { role: 'alert' } }, s.refusal) : ctx.online ? null : h('p', { class: 'hint' }, text(ctx.lang, 'needsConnection')),
    button('doc-read', () => confirmRead(ctx, d), { disabled: s.sending || !ctx.online || !s.drawn || s.trouble === 'unreadable' }, 'btn', icon(ICONS.check), say(ctx, s.sending ? 'sending' : 'iRead')));
}
