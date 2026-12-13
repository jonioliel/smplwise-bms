/**
 * SITE-HANDOVER-2640: the site handover report and the equipment register (smplwise_vms/backend/smplwise/routers/site_handover.py):
 *   GET  /reports/handover                     the screen's header (counts, readiness, register counts, settings, who may do what)
 *   GET  /reports/handover.pdf?copy=&lang=     the PDF (reports.handover; audited)
 *   PUT  /reports/handover/settings            the `handover.*` settings (system.configure; audited)
 *   GET  /equipment-register                   every known device and what was recorded for it (the serial fields only for an editor)
 *   PUT  /equipment-register/{kind}/{id}       one device's fields (system.configure; audited without the serial's value)
 * The pure helpers below are what tests/unit-site-handover-2640.spec.ts checks. Without a backend (the demo / design mode) the answers
 * come from api/handover-demo.ts.
 */
import { apiBlob, get, put } from './client';
import { dispositionName, saveBlob } from './download';
import { isApi } from './session';
import type { HandoverSettingsAnswer, HandoverSummary, RegisterDevice, RegisterList, RegisterSaved } from './generated/wire-site-handover';

export type { HandoverSummary, RegisterDevice, RegisterList };
export type HandoverCopy = 'installer' | 'customer';
export type HandoverLang = 'he' | 'en';
type DeviceKind = 'recorder' | 'camera' | 'station';
export type RegisterFilter = 'all' | DeviceKind | 'soon';
export type HandoverSettings = Record<string, boolean | number | string>;
export const HANDOVER_HREF = '#/system/handover';
export const ROWS_PER_PAGE = 8;
/** SITE-HANDOVER-TABS-2640: a desktop register page under the readiness row's tab strip - the strip takes one row's height, so the
 * screen still fits 1440x900 without a page scroll (owner rule: no scrolling in control screens). */
export const TAB_ROWS = ROWS_PER_PAGE - 1;
export const PHONE_ROWS = 5;
const NOTE_MAX = 200;
const SERIAL_MAX = 64;

/** The settings the dialog edits, in its order: `bool` = a switch, `num` = a number in [min, max] with a unit, `text` = the site name. */
export const SETTING_FIELDS = [
  { key: 'handover.site_name', type: 'text', max: 120 },
  { key: 'handover.include_snapshots', type: 'bool' },
  { key: 'handover.refresh_snapshots', type: 'bool' },
  { key: 'handover.snapshot_max_age_min', type: 'num', min: 1, max: 1440, unit: 'uMin' },
  { key: 'handover.snapshot_budget_s', type: 'num', min: 5, max: 120, unit: 'uSec' },
  { key: 'handover.serial_installer', type: 'bool' },
  { key: 'handover.serial_customer', type: 'bool' },
  { key: 'handover.show_network', type: 'bool' },
  { key: 'handover.include_register', type: 'bool' },
  { key: 'handover.include_issues', type: 'bool' },
  { key: 'handover.warranty_notice_days', type: 'num', min: 0, max: 365, unit: 'uDays' },
] as const;

export async function loadSummary(): Promise<HandoverSummary> {
  if (!isApi()) return (await import('./handover-demo')).demoSummary(); // the demo store loads on demand (CR-MOCKS-LAZY-2436)
  return get<HandoverSummary>('reports/handover');
}

export async function loadRegister(): Promise<RegisterList> {
  if (!isApi()) return (await import('./handover-demo')).demoRegister();
  return get<RegisterList>('equipment-register');
}

export async function saveSettings(changes: HandoverSettings): Promise<HandoverSettingsAnswer> {
  if (!isApi()) return (await import('./handover-demo')).demoSaveSettings(changes);
  return put<HandoverSettingsAnswer>('reports/handover/settings', { changes });
}

/** The editable fields of one device (empty strings = not recorded). `serial` is the TYPED serial: it overrides the one the device reported. */
export interface RegisterDraft {
  installed_on: string;
  warranty_until: string;
  supplier_note: string;
  serial: string;
}

export async function saveDevice(kind: string, deviceId: string, draft: RegisterDraft): Promise<RegisterSaved> {
  const body = registerBody(draft);
  if (!isApi()) return (await import('./handover-demo')).demoSaveDevice(kind, deviceId, body);
  return put<RegisterSaved>(`equipment-register/${encodeURIComponent(kind)}/${encodeURIComponent(deviceId)}`, body);
}

/** The PDF through the browser's own download. A failure throws the server's ApiError (503 `pdf_*`, 422 too large, 403). */
export async function downloadHandoverPdf(copy: HandoverCopy, lang: HandoverLang): Promise<void> {
  if (!isApi()) return;
  const { blob, headers } = await apiBlob(pdfPath(copy, lang));
  saveBlob(blob, dispositionName(headers.get('Content-Disposition'), `site-handover-${copy}.pdf`));
}

// ---------------------------------------------------------------- pure helpers

export const pdfPath = (copy: HandoverCopy, lang: HandoverLang): string => `reports/handover.pdf?copy=${copy}&lang=${lang}`;

/** What the chosen copy prints, from the settings (the server applies the same rule). */
export function copyIncludes(settings: HandoverSettings, copy: HandoverCopy): { serials: boolean; network: boolean; pictures: boolean; register: boolean; issues: boolean } {
  return {
    serials: settings[`handover.serial_${copy}`] === true,
    network: settings['handover.show_network'] === true,
    pictures: settings['handover.include_snapshots'] === true,
    register: settings['handover.include_register'] === true,
    issues: settings['handover.include_issues'] === true,
  };
}

/** The warranty's state for its chip: `none` (not recorded), `ok`, `soon` (within the notice days, today included), `ended`. */
export function warrantyState(daysLeft: number | null | undefined, noticeDays: number): 'none' | 'ok' | 'soon' | 'ended' {
  if (daysLeft === null || daysLeft === undefined) return 'none';
  if (daysLeft < 0) return 'ended';
  return noticeDays > 0 && daysLeft <= noticeDays ? 'soon' : 'ok';
}

export function visibleDevices(devices: readonly RegisterDevice[], filter: RegisterFilter, noticeDays: number): RegisterDevice[] {
  if (filter === 'all') return [...devices];
  if (filter === 'soon') return devices.filter((d) => warrantyState(d.warranty_days_left, noticeDays) === 'soon');
  return devices.filter((d) => d.kind === filter);
}

export function pageOf<T>(rows: readonly T[], page: number, per: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * per, p * per), page: p, pages };
}

export const draftOf = (d: RegisterDevice): RegisterDraft => ({
  installed_on: d.installed_on ?? '', warranty_until: d.warranty_until ?? '', supplier_note: d.supplier_note ?? '', serial: d.typed_serial ?? '',
});

/** The serial in use and where it came from (owner decision 2026-12-12: a typed serial wins over the one the device reported). */
export function serialInUse(d: RegisterDevice): { value: string; source: 'typed' | 'device' | 'none'; readAt: string } {
  const source = d.serial_source === 'typed' || d.serial_source === 'device' ? d.serial_source : 'none';
  return { value: source === 'none' ? '' : (d.serial ?? ''), source, readAt: d.device_serial ? momentText(d.device_serial_at) : '' };
}

/** The body of PUT /equipment-register (empty = null). */
export function registerBody(draft: RegisterDraft): Record<keyof RegisterDraft, string | null> {
  const v = (s: string) => (s.trim() ? s.trim() : null);
  return { installed_on: v(draft.installed_on), warranty_until: v(draft.warranty_until), supplier_note: v(draft.supplier_note), serial: v(draft.serial) };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The first problem of a draft, as the server would answer it: a field and its reason, or null. */
export function draftProblem(draft: RegisterDraft): { field: keyof RegisterDraft; reason: 'date' | 'order' | 'long' } | null {
  for (const f of ['installed_on', 'warranty_until'] as const) {
    const s = draft[f].trim();
    if (s && (!DAY.test(s) || Number.isNaN(Date.parse(`${s}T00:00:00Z`)) || s < '2000-01-01' || s > '2100-12-31')) return { field: f, reason: 'date' };
  }
  if (draft.installed_on.trim() && draft.warranty_until.trim() && draft.warranty_until.trim() < draft.installed_on.trim()) return { field: 'warranty_until', reason: 'order' };
  if (draft.supplier_note.trim().length > NOTE_MAX) return { field: 'supplier_note', reason: 'long' };
  if (draft.serial.trim().length > SERIAL_MAX) return { field: 'serial', reason: 'long' };
  return null;
}

/** The settings the dialog changed (only those keys are sent), or the keys whose value is not valid. */
export function changedSettings(before: HandoverSettings, draft: HandoverSettings): { changes: HandoverSettings; invalid: string[] } {
  const changes: HandoverSettings = {};
  const invalid: string[] = [];
  for (const f of SETTING_FIELDS) {
    const value = draft[f.key];
    if (value === before[f.key]) continue;
    if (f.type === 'num' && (typeof value !== 'number' || !Number.isInteger(value) || value < f.min || value > f.max)) {
      invalid.push(f.key);
      continue;
    }
    if (f.type === 'text' && (typeof value !== 'string' || value.trim().length > f.max)) {
      invalid.push(f.key);
      continue;
    }
    changes[f.key] = f.type === 'text' ? String(value).trim() : value;
  }
  return { changes, invalid };
}

/** The local day `YYYY-MM-DD` as `DD.MM.YYYY` (the register's dates are local days; no time zone shift). */
/** A UTC moment as the browser's local "dd.mm.yyyy hh:mm" ('' when missing or not a time). */
export function momentText(iso: string | null | undefined): string {
  const at = iso ? new Date(iso) : null;
  if (!at || Number.isNaN(at.getTime())) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(at.getDate())}.${two(at.getMonth() + 1)}.${at.getFullYear()} ${two(at.getHours())}:${two(at.getMinutes())}`;
}

export function dayText(iso: string | null | undefined): string {
  if (!iso || !DAY.test(iso)) return '';
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}
