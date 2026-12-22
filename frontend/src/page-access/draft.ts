/**
 * PAGE-ACCESS-2770: the server's document of a user or a role <-> what the screen edits. Pure logic (tests/unit-page-draft-2770.spec.ts).
 */
import type { PageAccessBody, PageAccessDocument, PageAccessMark, RecorderSource } from '../api/page-access';
import type { Can } from '../shell/nav';
import { pt } from '../i18n/page-access';
import { RECORDER_RIGHTS, allPages, chosen, grantsAccess, pageAreas, permitted, rightsOf, type PageAccess, type RecorderAccess, type RecorderRights } from './model';

export interface PageDraft {
  /** The subject has (or, once saved, will have) a choice of its own; false: its roles, or the permissions alone, decide. */
  own: boolean;
  access: PageAccess;
  recorders: RecorderAccess;
  /** The new pages somebody decided about in this edit (saving decides about every page the server knows). */
  decided: ReadonlySet<string>;
}

export const draftOf = (d: PageAccessDocument): PageDraft => ({
  own: d.own,
  access: { mode: d.access.mode, open: new Set(d.access.open), closed: new Set(d.access.closed), home: d.access.home, views: d.access.views },
  recorders: d.recorders,
  decided: new Set(),
});

/** Does the choice really limit (contract: a mode of its own, saved views, a list of recorders, a right closed for all of them)? Then the
 * person cannot hand out access to others, whatever permission he holds. A home page alone limits nothing. */
export const limiting = (d: Pick<PageDraft, 'access' | 'recorders'>): boolean =>
  d.access.mode !== 'perm' || d.access.views.length > 0 || d.recorders.mode === 'list' || RECORDER_RIGHTS.some((k) => !d.recorders.all[k]);

/** What is sent: both sets as they stand (a mode keeps the pages of the other one), and a home page only while it is open. */
export function bodyOf(d: PageDraft, doc: Pick<PageAccessDocument, 'revision'>): PageAccessBody {
  const a = d.access;
  return {
    access: { mode: a.mode, open: [...a.open].sort(), closed: [...a.closed].sort(), home: a.home && chosen(a, a.home) && !(limiting(d) && grantsAccess(a.home)) ? a.home : '', views: [...a.views] },
    recorders: { mode: d.recorders.mode, all: { ...d.recorders.all }, each: Object.fromEntries(Object.entries(d.recorders.each).map(([k, v]) => [k, { ...v }])) },
    revision: doc.revision,
  };
}

const text = (d: PageDraft): string => {
  const b = bodyOf(d, { revision: 0 });
  const line = (r: { live: boolean; rec: boolean; exp: boolean }) => [r.live, r.rec, r.exp];
  return JSON.stringify([b.access, b.recorders.mode, line(b.recorders.all), Object.entries(b.recorders.each).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, v]) => [k, line(v)])]);
};
/** Does the draft differ from what is saved? */
export const unsaved = (d: PageDraft, doc: PageAccessDocument): boolean => d.own !== doc.own || d.decided.size > 0 || text(d) !== text(draftOf(doc));

/** The permissions of the SUBJECT, before any page choice (never those of the signed-in administrator). */
export const canOf = (d: PageAccessDocument): Can => {
  const any = new Set(d.permissions_any);
  const whole = new Set(d.permissions_installation);
  return (p, installationOnly) => d.subject.admin || (installationOnly ? whole : any).has(p);
};

/** The open pages of a user without a choice of his own whose roles carry one: the union of the roles, each limited by its own choice
 * alone (contract, "which choice applies"). null: the permissions alone decide, or the user has his own choice. */
export function inherited(d: PageAccessDocument, roles: readonly PageAccessDocument[]): ReadonlySet<string> | null {
  if (d.own || d.subject.admin || d.subject.kind !== 'user' || !d.subject.roles.some((r) => r.choice)) return null;
  const held = roles.filter((r) => d.subject.roles.some((x) => x.id === r.subject.id));
  const out = new Set<string>();
  const lets = (r: PageAccessDocument, href: string): boolean => {
    const own = draftOf(r);
    return chosen(own.access, href) && !(limiting(own) && grantsAccess(href));
  };
  for (const page of allPages(pageAreas())) if (held.some((r) => (!r.own || lets(r, page.href)) && permitted(page.href, canOf(r)))) out.add(page.href);
  return out;
}

/** What the roles decide, as a draft: shown while they do, and what a choice of the person's own starts from. One role alone: its choice
 * as it stands (its mode decides about pages to come). Several: the pages and the recorder rights they open together. */
export function fromRoles(d: PageAccessDocument, roles: readonly PageAccessDocument[]): PageDraft | null {
  const open = inherited(d, roles);
  if (!open) return null;
  const held = roles.filter((r) => d.subject.roles.some((x) => x.id === r.subject.id));
  const one = held[0];
  if (one && held.length === 1) return { ...draftOf(one), own: false };
  const lines = held.map((r) => draftOf(r).recorders);
  const join = (of: (r: RecorderAccess) => RecorderRights): RecorderRights => Object.fromEntries(RECORDER_RIGHTS.map((k) => [k, lines.some((r) => of(r)[k])])) as RecorderRights;
  const list = lines.some((r) => r.mode === 'list');
  return {
    own: false, decided: new Set(),
    access: { mode: 'only', open, closed: new Set(), home: held.map((r) => r.access.home).find((h) => h && open.has(h)) ?? '', views: [] },
    recorders: { mode: list ? 'list' : 'all', all: join((r) => r.all), each: list ? Object.fromEntries(d.sources.map((s) => [s.id, join((r) => rightsOf(r, s.id))])) : {} },
  };
}

/** The source's name; the line of the cameras without a recorder has none of its own. */
export const sourceName = (s: RecorderSource): string => s.name ?? pt('rec_other');
export const sourceNote = (s: RecorderSource): string => (s.name === null ? pt('rec_other_s') : (s.model ?? ''));

/** The mark on a user's or a role's card: the choice in a few words, '' without one. `total` = every page of the product. */
export function markText(m: PageAccessMark | undefined, total = allPages(pageAreas()).length): string {
  if (!m || !m.limited) return '';
  const count = (n: number, one: 'mk_view' | 'mk_page' | 'mk_exceptOne', many: 'mk_views' | 'mk_pages' | 'mk_except') => (n === 1 ? pt(one) : pt(many, { n }));
  if (m.views && (m.mode === 'perm' || m.open === 1)) return count(m.views, 'mk_view', 'mk_views');
  if (m.mode === 'only') return count(m.open, 'mk_page', 'mk_pages');
  if (m.mode === 'except') {
    const shut = Math.max(0, total - m.open);
    return !m.recordings && shut === RECORDINGS_ONLY ? pt('t_norec') : count(shut, 'mk_exceptOne', 'mk_except');
  }
  return m.recorders === 'list' ? pt('recMark') : pt('t_none');
}
/** "Everything but recordings" closes exactly the recording pages (model.ts RECORDING_PAGES). */
const RECORDINGS_ONLY = 4;
