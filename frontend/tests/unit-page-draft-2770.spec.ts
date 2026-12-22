import { expect, test } from '@playwright/test';
import type { PageAccessDocument, PageAccessMark } from '../src/api/page-access';
import { bodyOf, canOf, draftOf, fromRoles, inherited, limiting, markText, sourceName, unsaved, type PageDraft } from '../src/page-access/draft';
import { VIEWS_PAGE, WALL_PAGE, allPages, applyTemplate, chosen, grantsAccess, pageAreas, permitted, withPages } from '../src/page-access/model';
import { applyPageLimits } from '../src/shell/page-gate';
import { ADMIN, OPERATOR, RECORDINGS, VIEWER, pageDoc, sampleDocs } from './page-access-fixtures';

// PAGE-ACCESS-2770: the server's document <-> what the screen edits, and the words of the mark on a card. No page of the app is opened here.
//   npx playwright test -c playwright.unit.config.ts tests/unit-page-draft-2770.spec.ts --workers=1

const docs = sampleDocs();
const doc = (key: string): PageAccessDocument => docs[key] as PageAccessDocument;

test('a document becomes a draft and goes back as the same choice, sorted, with its revision', () => {
  for (const d of Object.values(docs)) {
    const back = bodyOf(draftOf(d), d);
    expect(back.revision).toBe(d.revision);
    expect(back.access).toEqual({ ...d.access, open: [...d.access.open].sort(), closed: [...d.access.closed].sort() });
    expect(back.recorders).toEqual(d.recorders);
    expect(unsaved(draftOf(d), d), `${d.subject.id} as read`).toBe(false);
  }
});

test('a change makes it unsaved, undoing it by hand does not, and a decision about a new page alone does', () => {
  const d = doc('user/dana');
  const read = draftOf(d);
  const shut: PageDraft = { ...read, access: withPages(read.access, ['#/live'], false) };
  expect(unsaved(shut, d)).toBe(true);
  expect(unsaved({ ...shut, access: withPages(shut.access, ['#/live'], true) }, d)).toBe(false);
  expect(unsaved({ ...read, decided: new Set(['#/live/shift']) }, d), 'keep the new page closed: saved as decided').toBe(true);
  expect(unsaved({ ...read, own: true }, d)).toBe(false);
  expect(unsaved({ ...draftOf(doc('user/noa')), own: true }, doc('user/noa')), 'a choice of his own that says "by permission"').toBe(true);
});

test('each mode keeps its own pages: only the set of the chosen mode is sent, the other stays as it was', () => {
  const d = doc('user/yossi');
  const only = { ...draftOf(d), access: withPages({ ...draftOf(d).access, mode: 'only' }, [WALL_PAGE], true) };
  expect(bodyOf(only, d).access).toMatchObject({ mode: 'only', open: [WALL_PAGE], closed: [...RECORDINGS].sort() });
});

test('a home page that is no longer open is not sent', () => {
  const d = doc('user/dana');
  const read = draftOf(d);
  expect(bodyOf({ ...read, access: withPages(read.access, [WALL_PAGE], false) }, d).access.home).toBe('');
  expect(bodyOf({ ...read, access: { ...read.access, mode: 'perm' } }, d).access.home).toBe(WALL_PAGE);
});

test('the permissions of the document decide what may open, whatever the signed-in administrator is limited to', () => {
  const dana = canOf(doc('user/dana'));
  expect([dana('video.live', false), dana('video.live', true), dana('video.playback', false)]).toEqual([true, false, false]);
  expect(canOf(doc('user/uri'))('nothing.like.it', true)).toBe(true);
  applyPageLimits({ open: ['#/system/access'], home: '', recordings: false, views: null, sources_limited: false });
  expect(permitted(WALL_PAGE, dana)).toBe(true);
  applyPageLimits(null);
});

test('without a choice of his own a person gets what his roles leave open: the union of the roles', () => {
  const d = pageDoc('user', 'dana', 'operator', OPERATOR, 'all');
  d.subject.roles = [{ id: 'operator', name: 'מפעיל', scope_name: '', choice: true }, { id: 'night', name: 'שומר לילה', scope_name: '', choice: true }];
  const got = inherited(d, [doc('role/operator'), doc('role/night')]);
  expect(got?.has(WALL_PAGE)).toBe(true);
  expect(got?.has('#/investigate/playback')).toBe(true);
  expect(got?.has('#/investigate/exports'), 'closed by the one role that holds its permission').toBe(false);
  expect(got?.has('#/system/storage'), 'no role holds its permission').toBe(false);
  expect(inherited(doc('user/noa'), []), 'no role with a choice: the permissions decide').toBeNull();
  expect(inherited(doc('user/dana'), [doc('role/night')]), 'his own choice replaces the roles').toBeNull();
});

const mark = (m: Partial<PageAccessMark>): PageAccessMark => ({ kind: 'user', id: 'x', mode: 'perm', open: 121, recordings: true, views: 0, recorders: 'all', limited: true, ...m });
test('the mark on a card says the choice in a few words, and nothing when nothing is limited', () => {
  expect(markText(mark({ mode: 'only', open: 5 }))).toBe('5 דפים');
  expect(markText(mark({ mode: 'only', open: 1 }))).toBe('דף אחד');
  expect(markText(mark({ mode: 'only', open: 1, views: 1 }))).toBe('תצוגה שמורה אחת');
  expect(markText(mark({ mode: 'only', open: 1, views: 3 }))).toBe('3 תצוגות שמורות');
  expect(markText(mark({ mode: 'except', open: 117, recordings: false }), 121)).toBe('הכול חוץ מהקלטות');
  expect(markText(mark({ mode: 'except', open: 119 }), 121)).toBe('הכול חוץ מ־2 דפים');
  expect(markText(mark({ mode: 'except', open: 110, recordings: false }), 121)).toBe('הכול חוץ מ־11 דפים');
  expect(markText(mark({ mode: 'except', open: 120 }), 121)).toBe('הכול חוץ מדף אחד');
  expect(markText(mark({ recorders: 'list' }))).toBe('מקליטים נבחרים');
  expect(markText(mark({ views: 2 }))).toBe('2 תצוגות שמורות');
  expect(markText(mark({}))).toBe('בחירה אישית');
  expect(markText(mark({ mode: 'only', open: 5, limited: false })), 'a system administrator is never limited').toBe('');
  expect(markText(undefined)).toBe('');
});

test('a source without a name is the line of the cameras without a recorder', () => {
  expect(sourceName({ id: 'main', name: 'מקליט ראשי', model: null, cameras: 1, in_place: 1 })).toBe('מקליט ראשי');
  expect(sourceName({ id: 'other', name: null, model: null, cameras: 1, in_place: 1 })).toBe('מצלמות שאינן ממקליט');
});

test('the sample data names real pages only', () => {
  const known = new Set(allPages(pageAreas()).flatMap((p) => [p.href, ...p.also]));
  for (const d of Object.values(docs)) for (const h of [...d.access.open, ...d.access.closed, ...d.new_pages]) expect(known.has(h), `${d.subject.id} ${h}`).toBe(true);
  expect(chosen(applyTemplate(draftOf(doc('user/michal')).access, 'view', ['v_lobby']), VIEWS_PAGE)).toBe(true);
  expect(VIEWER.length).toBeGreaterThan(5);
});

test('a personal choice starts from what the roles decide: one role as it stands, several as their union', () => {
  const noa = doc('user/noa');
  const role = (id: string, over: Partial<PageAccessDocument['access']>, rec: Partial<PageAccessDocument['recorders']> = {}): PageAccessDocument => {
    const d = doc('role/night');
    return { ...d, own: true, subject: { ...d.subject, id }, access: { ...d.access, mode: 'only', open: [], closed: [], home: '', views: [], ...over }, recorders: { ...d.recorders, mode: 'all', each: {}, ...rec } };
  };
  const has = (...ids: string[]): PageAccessDocument => ({ ...noa, own: false, subject: { ...noa.subject, roles: ids.map((id) => ({ id, name: id, scope_name: '', choice: true })) } });
  const a = role('a', { mode: 'except', closed: [...RECORDINGS], home: WALL_PAGE });
  const one = fromRoles(has('a'), [a]);
  expect(one?.own).toBe(false);
  expect(one?.access.mode, 'pages to come follow the same mode').toBe('except');
  expect([...(one?.access.closed ?? [])].sort()).toEqual([...RECORDINGS].sort());
  expect(one?.access.home).toBe(WALL_PAGE);

  const src = noa.sources[0]?.id ?? '';
  const none = { live: false, rec: false, exp: false };
  const b = role('b', { open: [WALL_PAGE] }, { mode: 'list', all: none, each: { [src]: { live: true, rec: false, exp: false } } });
  const c = role('c', { open: [VIEWS_PAGE], home: VIEWS_PAGE }, { mode: 'list', all: none, each: { [src]: { live: false, rec: true, exp: false } } });
  const two = fromRoles(has('b', 'c'), [b, c]);
  expect([...(two?.access.open ?? [])].sort()).toEqual([VIEWS_PAGE, WALL_PAGE].sort());
  expect(two?.access.home).toBe(VIEWS_PAGE);
  expect(two?.recorders.each[src]).toEqual({ live: true, rec: true, exp: false });
  expect(fromRoles({ ...noa, subject: { ...noa.subject, roles: [] } }, []), 'no role decides').toBeNull();
});

test('a choice that really limits takes away handing out access to others; one that only sets a home page does not', () => {
  const free = draftOf(doc('user/noa'));
  const all = { live: true, rec: true, exp: true };
  expect(limiting(free)).toBe(false);
  expect(limiting({ ...free, own: true, access: { ...free.access, home: WALL_PAGE } }), 'a home page alone').toBe(false);
  expect(limiting({ ...free, access: { ...free.access, mode: 'only', open: new Set([WALL_PAGE]) } })).toBe(true);
  expect(limiting({ ...free, access: { ...free.access, mode: 'except' } }), 'nothing closed yet, a mode of its own all the same').toBe(true);
  expect(limiting({ ...free, access: { ...free.access, views: ['v_lobby'] } })).toBe(true);
  expect(limiting({ ...free, recorders: { mode: 'list', all, each: {} } })).toBe(true);
  expect(limiting({ ...free, recorders: { mode: 'all', all: { ...all, exp: false }, each: {} } }), 'a right closed in the line of all recorders').toBe(true);
  expect(allPages(pageAreas()).filter((p) => grantsAccess(p.href)).map((p) => p.href)).toEqual(['#/system/access']);
  const home: PageDraft = { ...free, access: { ...free.access, mode: 'only', open: new Set([WALL_PAGE, '#/system/access']), home: '#/system/access' } };
  expect(bodyOf(home, doc('user/noa')).access.home, 'a page that cannot open is no home page').toBe('');
});

test('the pages by the roles: a role that limits gives no page of users and roles, a second one without a choice still does', () => {
  const limited = pageDoc('role', 'night', 'night', ADMIN, 'all', { access: { mode: 'only', open: [WALL_PAGE, '#/system/access'] } });
  const free = pageDoc('role', 'operator', 'operator', ADMIN, 'all');
  const he = pageDoc('user', 'noa', 'night', ADMIN, 'all');
  he.subject.roles = [{ id: 'night', name: 'א', scope_name: 'ב', choice: true }];
  expect([...(inherited(he, [limited, free]) ?? [])]).toEqual([WALL_PAGE]);
  he.subject.roles.push({ id: 'operator', name: 'ג', scope_name: 'ב', choice: false });
  expect(inherited(he, [limited, free])?.has('#/system/access')).toBe(true);
});
