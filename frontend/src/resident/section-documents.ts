/**
 * MOCKUP-2820 (for the owner's approval; invented documents, nothing is sent): the building's documents in the residents' app. The bar at the
 * bottom is full for a committee member, so the documents are a part of home: a card when one waits to be read, a row to all of them, and
 * their screens in place of home. A document's pages are drawn as pictures in the work itself (the app opens no file of its own); here one
 * page is written out. "קראתי" is a press of its own: opening a document is not agreeing that it was read.
 */
import './section-documents.css';
import { h, icon, ICONS } from './dom';
import { registerHomePart, type SectionCtx } from './registry';

const FILE = 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6';
interface ResidentDoc { id: string; title: string; kind: string; date: string; pages: number; ask: boolean; changed: string; version: number }
const HE = {
  card: 'מסמך חדש לקריאה', cardBody: '{t}, גרסה {n}. ההנהלה מבקשת אישור שקראתם.', open: 'לקריאה', all: 'מסמכי הבניין', count: '{n} מסמכים', back: 'חזרה', waits: 'לקריאה', read: 'נקרא',
  changed: 'מה השתנה', iread: 'קראתי', done: 'קראת היום, 14:05', page: 'עמוד 1 מתוך {n}', meta: '{k}, {d}, גרסה {n}',
};
const EN: typeof HE = {
  card: 'A new document to read', cardBody: '{t}, version {n}. The management asks you to confirm you have read it.', open: 'Read', all: 'Building documents', count: '{n} documents', back: 'Back', waits: 'To read', read: 'Read',
  changed: 'What changed', iread: 'I have read it', done: 'You read it today, 14:05', page: 'Page 1 of {n}', meta: '{k}, {d}, version {n}',
};
const say = (ctx: SectionCtx, k: keyof typeof HE, v: Record<string, string | number> = {}) => (ctx.lang === 'he' ? HE : EN)[k].replace(/\{(\w)\}/g, (_m, x: string) => String(v[x] ?? ''));
const docsOf = (ctx: SectionCtx): ResidentDoc[] => (ctx.lang === 'he' ? [
  { id: 'd1', title: 'תקנון הבית', kind: 'תקנון', date: '14.12.2026', pages: 12, ask: true, changed: 'נוסף סעיף חניות אורחים, ועודכנו שעות המנוחה.', version: 3 },
  { id: 'd3', title: 'מה עושים בשריפה', kind: 'הוראות', date: '1.12.2026', pages: 2, ask: true, changed: 'נקודת מפגש חדשה.', version: 2 },
  { id: 'd2', title: 'אסיפת דיירים, דצמבר', kind: 'פרוטוקול', date: '9.12.2026', pages: 4, ask: false, changed: '', version: 1 },
  { id: 'd6', title: 'שימוש בחדר הכושר', kind: 'הוראות', date: '3.10.2026', pages: 2, ask: false, changed: '', version: 1 },
  { id: 'd8', title: 'כללי חניון', kind: 'תקנון', date: '2.5.2026', pages: 3, ask: true, changed: '', version: 1 },
] : [
  { id: 'd1', title: 'House rules', kind: 'Rules', date: '14.12.2026', pages: 12, ask: true, changed: 'A section on guest parking was added and the quiet hours were updated.', version: 3 },
  { id: 'd3', title: 'What to do in a fire', kind: 'Instructions', date: '1.12.2026', pages: 2, ask: true, changed: 'A new meeting point.', version: 2 },
  { id: 'd2', title: 'Residents\' meeting, December', kind: 'Minutes', date: '9.12.2026', pages: 4, ask: false, changed: '', version: 1 },
  { id: 'd6', title: 'Using the gym', kind: 'Instructions', date: '3.10.2026', pages: 2, ask: false, changed: '', version: 1 },
  { id: 'd8', title: 'Parking rules', kind: 'Rules', date: '2.5.2026', pages: 3, ask: true, changed: '', version: 1 },
]);
const PAPER = {
  he: [['1. שעות מנוחה', 'בימי חול בין 14:00 ל־16:00 ובין 23:00 ל־7:00. בשבת ובחג עד 16:00.'], ['2. חניות אורחים', 'שתי חניות ליד הכניסה, עד 4 שעות. רכב שחונה בחניה של דייר ייגרר על חשבון בעליו.'], ['3. עבודות בדירה', 'בימי חול בין 8:00 ל־18:00, אחרי הודעה להנהלה.']],
  en: [['1. Quiet hours', 'On weekdays from 14:00 to 16:00 and from 23:00 to 7:00. On Saturdays and holidays until 16:00.'], ['2. Guest parking', 'Two spaces by the entrance, up to 4 hours. A car in a resident\'s space is towed at its owner\'s expense.'], ['3. Work in the apartment', 'On weekdays from 8:00 to 18:00, after telling the management.']],
};

let at: '' | 'all' | string = '';
const read = new Set(['d3', 'd8']);

const press = (cls: string, action: string, run: () => void, ...kids: (Node | string)[]) => h('button', { class: cls, attrs: { type: 'button', 'data-action': action }, on: { click: run } }, ...kids);
const show = (ctx: SectionCtx, to: string) => { at = to; ctx.rerender(); window.scrollTo(0, 0); };

registerHomePart({
  id: 'documents-new', order: 9, feature: 'documents',
  render: (ctx) => {
    const d = docsOf(ctx).find((x) => x.ask && !read.has(x.id));
    return d ? h('section', { class: 'card to-read', attrs: { 'data-card': 'to-read', 'data-key': 'to-read' } }, h('div', { class: 'card-head' }, icon(FILE), h('h2', null, say(ctx, 'card'))),
      h('p', null, say(ctx, 'cardBody', { t: d.title, n: d.version })), h('div', { class: 'actions' }, press('btn', 'doc-open', () => show(ctx, d.id), say(ctx, 'open')))) : null;
  },
});
registerHomePart({
  id: 'documents-all', order: 30, feature: 'documents',
  render: (ctx) => press('doc-row', 'docs-all', () => show(ctx, 'all'), icon(FILE), h('span', { class: 'grow' }, h('strong', null, say(ctx, 'all')), h('small', null, say(ctx, 'count', { n: docsOf(ctx).length }))), icon(ICONS.back, 'ic chev')),
});

/** The documents' own screen when one is open; null: home draws as always. */
export function documentsScreen(ctx: SectionCtx): HTMLElement | null {
  if (!at || !(ctx.me.features ?? []).includes('documents')) return null;
  const docs = docsOf(ctx);
  const back = (to: string) => press('btn soft back', 'doc-back', () => show(ctx, to), say(ctx, 'back'));
  const d = docs.find((x) => x.id === at);
  if (!d) {
    return h('div', { class: 'section', attrs: { 'data-screen': 'documents', 'data-key': 'documents' } }, back(''), h('h2', { class: 'section-title' }, say(ctx, 'all')),
      ...docs.map((x) => press('doc-row', `doc-${x.id}`, () => show(ctx, x.id), icon(FILE), h('span', { class: 'grow' }, h('strong', null, x.title), h('small', null, `${x.kind}, ${x.date}`)),
        x.ask ? h('span', { class: `tag${read.has(x.id) ? ' ok' : ' warn'}` }, say(ctx, read.has(x.id) ? 'read' : 'waits')) : '')));
  }
  return h('div', { class: 'section', attrs: { 'data-screen': 'document', 'data-key': `document-${d.id}` } }, back('all'),
    h('div', { class: 'doc-head' }, h('h2', { class: 'section-title' }, d.title), h('p', null, say(ctx, 'meta', { k: d.kind, d: d.date, n: d.version }))),
    d.changed ? h('div', { class: 'changed' }, h('strong', null, say(ctx, 'changed')), d.changed) : null,
    h('div', { class: 'paper' }, h('h3', null, d.title), ...PAPER[ctx.lang === 'he' ? 'he' : 'en'].flatMap(([t, b]) => [h('h4', null, t ?? ''), h('p', null, b ?? '')]), h('p', { class: 'pg' }, say(ctx, 'page', { n: d.pages }))),
    !d.ask ? null : read.has(d.id) ? h('div', { class: 'confirm-bar done', attrs: { role: 'status' } }, icon(ICONS.check), say(ctx, 'done'))
      : h('div', { class: 'confirm-bar' }, press('btn', 'doc-read', () => { read.add(d.id); ctx.rerender(); }, icon(ICONS.check), say(ctx, 'iread'))));
}
