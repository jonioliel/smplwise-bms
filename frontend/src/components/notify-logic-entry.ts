/**
 * ENTRY-SLIM-2860: the part of components/notify-logic.ts that the first screen needs, in the entry chunk. The rest of that module stays out of it
 * (scripts/lazy-tags-check.mjs, NOT_IN_ENTRY): a module of the entry chunk imports from here, every other one from ./notify-logic.
 */
import { rnt } from '../i18n/rfq-notify';
import { CATEGORY_LABEL, CATEGORY_ORDER, clockText, deliveryChip, filterInbox, isSnoozed, isUnread, sourceInfo, type Category, type InboxFilter, type Notification, type SubjectKind } from '../api/notifications';
import { tr } from '../i18n/msg/components';
import { bt as boardText } from '../tickets/board-text';
import type { RowTag, SourceOption, Badge, LiveEffect } from './notify-logic';

/**
 * MEDIA-polish: arrow keys inside an open menu (`role="menu"`): ArrowDown / ArrowUp move the focus between the items and wrap, Home / End
 * jump. Returns true when the key was handled (the caller prevents the default scroll). Items are the `role^="menuitem"` buttons of `menu`.
 */
export function menuArrow(e: Pick<KeyboardEvent, 'key'>, menu: ParentNode | null, active: Element | null = (menu as unknown as { ownerDocument?: Document })?.ownerDocument?.activeElement ?? null): boolean {
  if (!menu) return false;
  const items = Array.from(menu.querySelectorAll<HTMLElement>('[role^="menuitem"]'));
  if (!items.length) return false;
  const root = (menu as Node).getRootNode?.() as (ShadowRoot | Document | undefined);
  const focused = (root && 'activeElement' in root ? root.activeElement : active) ?? active;
  const i = items.findIndex((el) => el === focused);
  let next = -1;
  if (e.key === 'ArrowDown') next = i < 0 ? 0 : (i + 1) % items.length;
  else if (e.key === 'ArrowUp') next = i < 0 ? items.length - 1 : (i - 1 + items.length) % items.length;
  else if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = items.length - 1;
  if (next < 0) return false;
  items[next].focus({ preventScroll: true }); // the filter row scrolls sideways: a focus must not drag it along
  return true;
}

// ------------------------------------------------------------------------------------------------ rows

/** The place a row names: the area, else what the subject is ("מערכת", "חשבון", "תזמונים") - every row has one short place word. */
export function placeText(n: Pick<Notification, 'subject' | 'category'> & { place_name?: string | null }, areas: Record<string, string>): string {
  if (n.place_name) return n.place_name; // the server's name first: the station, the camera, the area
  const a = n.subject.area_id ? areas[n.subject.area_id] : undefined;
  if (a) return a;
  switch (n.subject.kind) {
    case 'system': return tr('מערכת');
    case 'session': return tr('חשבון');
    case 'schedule': return tr('תזמונים');
    case 'automation': return tr('אוטומציות');
    case 'bulk_job': return tr('פעולה קבוצתית');
    default: return CATEGORY_LABEL[n.category];
  }
}

const OPEN_LABEL: Record<SubjectKind, string> = {
  camera: tr('פתח את המצלמה'), entity: tr('פתח את ההתקן'), area: tr('פתח את האזור'), alarm_panel: tr('פתח את האזעקה'), door: tr('פתח את העמדה'), schedule: tr('פתח את התזמון'), automation: tr('פתח את האוטומציה'),
  bulk_job: tr('פתח את התוצאה'), system: tr('פתח את הבריאות'), session: tr('פתח את הכניסות'), generator: tr('פתח את הגנרטור'), elevator: tr('פתח את המעליות'), temperature: tr('פתח את הטמפרטורות'), maintenance: tr('פתח את המשימה'), notice: tr('פתח את לוח ההודעות'), safety_link: tr('פתח את הבריאות'),
  get ticket() { return boardText('openTicket'); }, // CR-038 D33
  get rfq() { return rnt('open'); }, // TKRFQ5
};

/** The label of the "open the device" menu item: "פתח את המצלמה". */
export const openLabel = (n: Pick<Notification, 'subject'>): string => OPEN_LABEL[n.subject.kind];

/** The pictogram of a row (the source catalog's). */
export const iconOf = (n: Pick<Notification, 'source'>): string => sourceInfo(n.source)?.icon ?? 'bell';

/** The one state tag under a row's title (the mockup): resolved, acknowledged by, snoozed until, delivery failed, held by quiet hours. Null: an open row
 * nothing happened to. A resolved row says only "נפתר"; an acknowledged one names who. */
export function rowTag(n: Notification, now: number, tz?: string): RowTag | null {
  if (n.state === 'resolved') return { kind: 'res', text: tr('נפתר'), icon: 'check' };
  if (n.state === 'acknowledged') return { kind: 'ack', text: n.acked_by_display ? `${tr('אושר')} · ${n.acked_by_display}` : tr('אושר'), icon: 'check' };
  if (isSnoozed(n, now) && n.me.snoozed_until) return { kind: 'snz', text: tr('הושתק עד {time}', { time: clockText(n.me.snoozed_until, tz) }), icon: 'snooze' };
  const chip = deliveryChip(n);
  if (chip?.tone === 'bad') return { kind: 'fail', text: chip.text, icon: 'warning' };
  if (chip?.tone === 'held') return { kind: 'held', text: chip.text, icon: 'moon' };
  return null;
}

/** The rows' counts on the filter buttons (all / unread / critical). */
export function filterCounts(rows: readonly Notification[], now: number): Record<InboxFilter, number> {
  return { all: rows.length, unread: rows.filter((n) => isUnread(n, now)).length, critical: rows.filter((n) => n.severity === 'critical').length };
}

export const CATEGORY_ICON: Record<Category, string> = { safety: 'siren', device_faults: 'warning', system: 'settings', doors: 'door', automations: 'bolt', security: 'key', alerts: 'cam', tickets: 'ticket', maintenance: 'clock', building: 'building' };

/** The source filter's options: the categories that have rows, in the matrix order, with their counts. */
export function sourceOptions(rows: readonly Pick<Notification, 'category'>[]): SourceOption[] {
  const count: Partial<Record<Category, number>> = {};
  for (const n of rows) count[n.category] = (count[n.category] ?? 0) + 1;
  return CATEGORY_ORDER.filter((c) => (count[c] ?? 0) > 0).map((c) => ({ category: c, label: CATEGORY_LABEL[c], count: count[c] as number, icon: CATEGORY_ICON[c] }));
}

/** The center's subtitle: "15 ב־30 הימים האחרונים" (the retention is known to the administrator only), else "15 התראות". */
export function subtitleText(count: number, retentionDays: number | null): string {
  if (count === 0) return retentionDays ? tr('{n} הימים האחרונים', { n: retentionDays }) : tr('אין התראות');
  return retentionDays ? tr('{count} ב־{days} הימים האחרונים', { count, days: retentionDays }) : tr('{n} התראות', { n: count });
}

/** The rows a filter shows (filter + source), the list the center lays out. */
export const visibleRows = (rows: readonly Notification[], filter: InboxFilter, category: Category | null, now: number): Notification[] => filterInbox(rows, { filter, category, now });

/** CR §6.1: the chip is the unread count and the avatar dot the open-critical state, from `/notifications/summary`; when the summary is not available
 * (an older backend, a failed request) the rule-alert count of today's poll stands in for both, and `null` there means "this user may not read alerts" (no item). */
export function badgeOf(summary: { unread: number; open_critical: number } | null, legacyAlerts: number | null): Badge {
  if (summary) return { count: summary.unread, dot: summary.open_critical > 0, item: true };
  if (legacyAlerts === null) return { count: 0, dot: false, item: false };
  return { count: legacyAlerts, dot: legacyAlerts > 0, item: true };
}

/** The avatar's accessible name part: "3 התראות" / "התראה אחת" / "התראה קריטית פתוחה" (empty when there is nothing). */
export function badgeLabel(b: Badge, openCritical = 0): string {
  const parts: string[] = [];
  if (openCritical > 0) parts.push(openCritical === 1 ? tr('התראה קריטית פתוחה') : tr('{n} התראות קריטיות פתוחות', { n: openCritical }));
  if (b.count > 0) parts.push(b.count === 1 ? tr('התראה אחת שלא נקראה') : tr('{n} התראות שלא נקראו', { n: b.count > 99 ? '99+' : b.count }));
  return parts.join(' · ');
}

/** What a socket event does to the loaded list: a new notification asks for a refetch (the row itself is built by the server, and a fold changes an existing one);
 * a state change patches the row in place (ack / resolve by a colleague); a summary replaces the chip numbers. Unknown events change nothing. */
export function applyLiveEvent(rows: readonly Notification[], ev: { type: string; payload?: unknown }): LiveEffect {
  const same = [...rows];
  const p = (ev.payload ?? {}) as Record<string, unknown>;
  if (ev.type === 'notification') return { rows: same, summary: null, refetch: true };
  if (ev.type === 'notification_state' && typeof p.id === 'string') {
    const state = p.state as Notification['state'];
    const next = same.map((n) => (n.id !== p.id ? n : { ...n, state, acked_by_display: typeof p.acked_by_display === 'string' ? p.acked_by_display : n.acked_by_display }));
    return { rows: next, summary: null, refetch: false };
  }
  if (ev.type === 'notify_summary' && typeof p.unread === 'number' && typeof p.open_critical === 'number') return { rows: same, summary: { unread: p.unread, open_critical: p.open_critical }, refetch: false };
  return { rows: same, summary: null, refetch: false };
}

/** Replaces the row with the same id (the server's answer to read / snooze / ack), keeping the order. */
export const replaceRow = (rows: readonly Notification[], row: Notification): Notification[] => rows.map((n) => (n.id === row.id ? row : n));

/** '#/notifications/<id>' (the url of every push v2 message) -> the notification id, or null. */
export function parseNotificationLink(hash: string): string | null {
  const m = /^#?\/notifications\/([^/?#]+)\/?$/.exec(hash);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}
