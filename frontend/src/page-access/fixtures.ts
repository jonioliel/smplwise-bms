/**
 * PAGE-ACCESS-2770 (MOCKUP): invented people, roles, recorders and saved views. Nothing here is read from an installation.
 * The permissions of the two sample roles copy the shipped roles (backend roles.json), so "a permission is missing" is said about the
 * same pages it would be said about in the product.
 */
import type { SceneKind } from '../components/sw-scene';
import type { Can } from '../shell/nav';
import { pt, type PageAccessKey } from '../i18n/page-access';
import { VIEWS_PAGE, WALL_PAGE, applyTemplate, type PageAccess, type RecorderAccess } from './model';

const VIEWER = ['map.read', 'access.read', 'devices.read', 'alarm.view', 'entity.state.read', 'video.live', 'media.read', 'calendar.view'];
const OPERATOR = [
  ...VIEWER, 'access.stations.read', 'access.events.read', 'access.people.read', 'alarm.arm', 'devices.control', 'video.playback', 'events.read', 'events.ack', 'reports.shift',
  'video.export', 'cases.manage', 'media.control', 'media.cast', 'energy.view', 'generator.view', 'water.view', 'maintenance.view', 'tickets.view', 'tickets.create', 'calendar.book',
];

export interface Subject {
  id: string;
  kind: 'user' | 'role';
  name: PageAccessKey;
  role: PageAccessKey;
  place: PageAccessKey;
  /** Holds the permissions over the whole installation (a permission some pages ask for there and nowhere else). */
  whole: boolean;
  admin?: boolean;
  /** The user's role has a page choice of its own that this user's choice replaces. */
  overRole?: boolean;
  permissions: readonly string[];
  access: PageAccess;
  recorders: RecorderAccess;
  /** Cameras of each source that the user's place lets in. */
  inPlace: Readonly<Record<string, number>>;
}

const base: PageAccess = { mode: 'perm', open: new Set(), closed: new Set(), home: '', views: [] };
const FULL = { live: true, rec: true, exp: true } as const;
const LIVE = { live: true, rec: false, exp: false } as const;
const everything: RecorderAccess = { mode: 'all', all: FULL, each: {} };

export const SUBJECTS: readonly Subject[] = [
  {
    id: 'dana', kind: 'user', name: 'u_dana', role: 'r_viewer', place: 'pl_a', whole: false, permissions: VIEWER, inPlace: { main: 48, parking: 0, shops: 12, perimeter: 10, other: 5 },
    access: { ...base, mode: 'only', open: new Set(['#/live', WALL_PAGE, VIEWS_PAGE, '#/investigate/events', '#/investigate/playback', '#/explore/floors/f0', '#/devices/notices']), home: WALL_PAGE },
    recorders: { mode: 'list', all: LIVE, each: { main: FULL, parking: LIVE, shops: LIVE, perimeter: { live: true, rec: true, exp: false }, other: LIVE } },
  },
  {
    id: 'yossi', kind: 'user', name: 'u_yossi', role: 'r_operator', place: 'pl_all', whole: true, overRole: true, permissions: OPERATOR, inPlace: { main: 64, parking: 32, shops: 24, perimeter: 16, other: 9 },
    access: applyTemplate(base, 'norec'), recorders: everything,
  },
  {
    id: 'michal', kind: 'user', name: 'u_michal', role: 'r_viewer', place: 'pl_all', whole: true, permissions: VIEWER, inPlace: { main: 64, parking: 32, shops: 24, perimeter: 16, other: 9 },
    access: applyTemplate(base, 'view', ['lobby']), recorders: { ...everything, all: LIVE },
  },
  { id: 'uri', kind: 'user', name: 'u_uri', role: 'r_admin', place: 'pl_all', whole: true, admin: true, permissions: [], inPlace: { main: 64, parking: 32, shops: 24, perimeter: 16, other: 9 }, access: base, recorders: everything },
  { id: 'night', kind: 'role', name: 'r_night', role: 'r_role', place: 'pl_all', whole: true, permissions: VIEWER, inPlace: { main: 64, parking: 32, shops: 24, perimeter: 16, other: 9 }, access: applyTemplate(base, 'live'), recorders: { ...everything, all: LIVE } },
];

export const subjectOf = (id: string): Subject => SUBJECTS.find((s) => s.id === id) ?? (SUBJECTS[0] as Subject);
export const canOf = (s: Subject): Can => (p, installationOnly) => !!s.admin || (s.permissions.includes(p) && (!installationOnly || s.whole));

/** Pages that came with the last version and wait for a decision; pages whose module is switched off. */
export const NEW_PAGES: ReadonlySet<string> = new Set(['#/live/shift']);
const OFF = ['#/tenants/', '#/infra/water/'];
export const moduleOff = (href: string): boolean => OFF.some((p) => href.startsWith(p));

export interface Recorder {
  id: string;
  name: PageAccessKey;
  sub: PageAccessKey;
  cameras: number;
}
export const RECORDERS: readonly Recorder[] = [
  { id: 'main', name: 'rec_main', sub: 'rec_main_s', cameras: 64 },
  { id: 'parking', name: 'rec_parking', sub: 'rec_parking_s', cameras: 32 },
  { id: 'shops', name: 'rec_shops', sub: 'rec_shops_s', cameras: 24 },
  { id: 'perimeter', name: 'rec_perimeter', sub: 'rec_perimeter_s', cameras: 16 },
];
/** The cameras that belong to no recorder: one line of their own. */
export const OTHER_SOURCES: Recorder = { id: 'other', name: 'rec_other', sub: 'rec_other_s', cameras: 9 };
export const SOURCES: readonly Recorder[] = [...RECORDERS, OTHER_SOURCES];

export interface SavedView {
  id: string;
  name: PageAccessKey;
  scenes: readonly SceneKind[];
}
export const SAVED_VIEWS: readonly SavedView[] = [
  { id: 'lobby', name: 'v_lobby', scenes: ['entrance', 'lobby', 'corridor', 'hall'] },
  { id: 'parking', name: 'v_parking', scenes: ['parking', 'driveway', 'parking', 'night', 'parking', 'driveway'] },
  { id: 'night', name: 'v_night', scenes: ['night', 'backyard', 'building', 'driveway'] },
  { id: 'stock', name: 'v_stock', scenes: ['warehouse', 'warehouse', 'corridor', 'hall'] },
];
export const WALL_SCENES: readonly SceneKind[] = ['entrance', 'lobby', 'corridor', 'parking', 'hall', 'driveway', 'warehouse', 'building', 'backyard'];
export const viewName = (id: string): string => pt(SAVED_VIEWS.find((v) => v.id === id)?.name ?? 'v_lobby');
