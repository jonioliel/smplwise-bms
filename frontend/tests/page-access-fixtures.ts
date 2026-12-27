/**
 * PAGE-ACCESS-2770: invented people, roles, recorders and saved views in the shapes of `/access/page-access` (docs/changes/
 * PAGE-ACCESS-2770-CONTRACT.md). Nothing here is read from an installation. The permissions of the sample roles copy the shipped roles
 * (backend roles.json), so "a permission is missing" is said about the same pages it would be said about in the product.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PageAccessDocument, PageAccessMark } from '../src/api/page-access';

export type Lang = 'he' | 'en';

export const VIEWER = ['map.read', 'access.read', 'devices.read', 'alarm.view', 'entity.state.read', 'video.live', 'media.read', 'calendar.view'];
export const OPERATOR = [
  ...VIEWER, 'access.stations.read', 'access.events.read', 'access.people.read', 'alarm.arm', 'devices.control', 'video.playback', 'events.read', 'events.ack', 'reports.shift',
  'video.export', 'cases.manage', 'media.control', 'media.cast', 'energy.view', 'generator.view', 'water.view', 'maintenance.view', 'tickets.view', 'tickets.create', 'calendar.book',
];
export const ADMIN = [...OPERATOR, 'system.configure', 'identity.directory.read', 'rbac.assign', 'rbac.roles.manage', 'audit.read', 'map.edit', 'sources.configure', 'rules.manage', 'schedule.view',
  'automations.view', 'analytics.read', 'energy.bills', 'water.manage', 'water.bills', 'tickets.manage', 'media.manage'];

/** How many pages the product has, as the server counts them: a page that joins it moves the marks of the sample people with it. */
const EVERY_PAGE = (JSON.parse(readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../smplwise_vms/backend/smplwise/page_catalogue.json'), 'utf8')) as { pages: unknown[] }).pages.length;

export const RECORDINGS = ['#/investigate/playback', '#/investigate/playback/sync', '#/investigate/floors/f0/history', '#/investigate/exports'];
const FULL = { live: true, rec: true, exp: true };
const LIVE = { live: true, rec: false, exp: false };

const WORDS: Record<string, [string, string]> = {
  dana: ['דנה לוי', 'Dana Levi'], yossi: ['יוסי כהן', 'Yossi Cohen'], michal: ['מיכל אברהם', 'Michal Abraham'], uri: ['אורי ברק', 'Uri Barak'], noa: ['נועה שחר', 'Noa Shahar'],
  viewer: ['צופה', 'Viewer'], operator: ['מפעיל', 'Operator'], system_admin: ['מנהל מערכת', 'System administrator'], night: ['שומר לילה', 'Night guard'],
  a: ['בניין א', 'Building A'], all: ['כל ההתקנה', 'The whole installation'],
  main: ['מקליט ראשי', 'Main recorder'], parking: ['מקליט חניון', 'Parking recorder'], shops: ['מקליט מסחר', 'Shops recorder'], perimeter: ['מקליט היקפי', 'Perimeter recorder'],
  v_lobby: ['כניסות ולובי', 'Entrances and lobby'], v_parking: ['חניון', 'Parking'], v_night: ['היקף לילה', 'Night perimeter'], v_stock: ['מחסנים', 'Storerooms'],
};
export const word = (key: string, lang: Lang = 'he'): string => WORDS[key]?.[lang === 'en' ? 1 : 0] ?? key;

const RECORDERS = [{ id: 'main', model: 'NVR-64', cameras: 64 }, { id: 'parking', model: 'NVR-32', cameras: 32 }, { id: 'shops', model: 'NVR-32', cameras: 24 }, { id: 'perimeter', model: 'NVR-16', cameras: 16 }];
const PLACE_ALL: Record<string, number> = { main: 64, parking: 32, shops: 24, perimeter: 16, other: 9 };
const PLACE_A: Record<string, number> = { main: 48, parking: 0, shops: 12, perimeter: 10, other: 5 };
const VIEWS = [{ id: 'v_lobby', cameras: 4 }, { id: 'v_parking', cameras: 6 }, { id: 'v_night', cameras: 4 }, { id: 'v_stock', cameras: 4 }];

type Over = Partial<Omit<PageAccessDocument, 'subject' | 'access' | 'recorders'>> & { access?: Partial<PageAccessDocument['access']>; recorders?: Partial<PageAccessDocument['recorders']> };

/** One document. A user's place decides `permissions_installation` (a role held in one building gives nothing there). */
export function pageDoc(kind: 'user' | 'role', id: string, role: string, permissions: readonly string[], place: 'a' | 'all', over: Over = {}, lang: Lang = 'he'): PageAccessDocument {
  const { access, recorders, ...rest } = over;
  const admin = role === 'system_admin';
  const own = access !== undefined || recorders !== undefined;
  const inPlace = place === 'a' ? PLACE_A : PLACE_ALL;
  return {
    subject: { kind, id, name: word(id, lang), admin, roles: kind === 'user' ? [{ id: role, name: word(role, lang), scope_name: word(place, lang), choice: false }] : [] },
    own,
    access: { mode: 'perm', open: [], closed: [], home: '', views: [], ...access },
    recorders: { mode: 'all', all: FULL, each: {}, ...recorders },
    new_pages: [], new_recorders: [],
    permissions_any: [...permissions], permissions_installation: place === 'a' ? [] : [...permissions],
    sources: [...RECORDERS.map((r) => ({ id: r.id, name: word(r.id, lang), model: r.model, cameras: r.cameras, in_place: inPlace[r.id] ?? 0 })), { id: 'other', name: null, model: null, cameras: 9, in_place: inPlace.other ?? 0 }],
    views: VIEWS.map((v) => ({ ...v, name: word(v.id, lang), shared: true })),
    // the installation's permission revision of the save: it never repeats, 0 = no choice
    revision: own ? 41 : 0, updated_at: own ? '2026-12-21T08:30:00Z' : null, updated_by: own ? word('uri', lang) : null,
    alarm_pages: 'everywhere', alarm_elsewhere: ['#/home', '#/investigate/floors/f0/history', '#/shift/now', '#/system/security/manage', '#/system/security/shift'],
    can_edit: !admin, can_add_permission: !admin && (kind === 'user' ? !id.startsWith('l_') : !['viewer', 'operator'].includes(id)),
    ...rest,
  };
}

/** The people and roles of the pictures the owner approved, and one person nobody chose anything for. */
export function sampleDocs(lang: Lang = 'he'): Record<string, PageAccessDocument> {
  const docs = [
    pageDoc('user', 'dana', 'viewer', VIEWER, 'a', {
      access: { mode: 'only', open: ['#/live', '#/live/wall', '#/live/views', '#/investigate/events', '#/investigate/playback', '#/explore/floors/f0', '#/devices/notices'], home: '#/live/wall' },
      recorders: { mode: 'list', all: LIVE, each: { main: FULL, parking: LIVE, shops: LIVE, perimeter: { live: true, rec: true, exp: false }, other: LIVE } },
      new_pages: ['#/shift/now'],
    }, lang),
    pageDoc('user', 'yossi', 'operator', OPERATOR, 'all', { access: { mode: 'except', closed: RECORDINGS }, new_pages: ['#/shift/now'] }, lang),
    pageDoc('user', 'michal', 'viewer', VIEWER, 'all', { access: { mode: 'only', open: ['#/live/views'], home: '#/live/views', views: ['v_lobby'] }, recorders: { all: LIVE } }, lang),
    pageDoc('user', 'uri', 'system_admin', ADMIN, 'all', {}, lang),
    pageDoc('user', 'noa', 'viewer', VIEWER, 'all', {}, lang),
    pageDoc('role', 'night', 'night', VIEWER, 'all', { access: { mode: 'only', open: ['#/live/wall'], home: '#/live/wall' }, recorders: { all: LIVE } }, lang),
    pageDoc('role', 'viewer', 'viewer', VIEWER, 'all', {}, lang),
    pageDoc('role', 'operator', 'operator', OPERATOR, 'all', { access: { mode: 'except', closed: ['#/investigate/exports'] } }, lang),
  ];
  for (const d of docs) for (const r of d.subject.roles) r.choice = r.id === 'operator' || r.id === 'night';
  return Object.fromEntries(docs.map((d) => [`${d.subject.kind}/${d.subject.id}`, d]));
}

export const markOf = (d: PageAccessDocument): PageAccessMark => {
  const all = EVERY_PAGE;
  const open = d.access.mode === 'only' ? d.access.open.length : d.access.mode === 'except' ? all - d.access.closed.length : all;
  const recordings = d.access.mode === 'only' ? RECORDINGS.some((h) => d.access.open.includes(h)) : !(d.access.mode === 'except' && RECORDINGS.every((h) => d.access.closed.includes(h)));
  return { kind: d.subject.kind, id: d.subject.id, mode: d.access.mode, open, recordings, views: d.access.views.length, recorders: d.recorders.mode, limited: !d.subject.admin };
};
