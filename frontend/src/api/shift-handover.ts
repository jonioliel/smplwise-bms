/**
 * SHIFT-HANDOVER-2640: the shift summary (CR-SHIFT114, routers/shift_summary.py) and the shift handover (routers/shift_handover.py) against
 * the add-on backend. Types are the generated wire types. Read-mostly: the only writes are a handover, its acknowledgement and the settings.
 * Nothing here operates a device; the only message is the automatic sending's test, to the person who pressed. Without a backend (the static demo) the tab is hidden and nothing is called.
 */
import { get, patch, post, put, query } from './client';
import type { ShiftDeliveryTestAnswer, ShiftDeliveryView, ShiftHandoverCurrent, ShiftHandoverDetail, ShiftHandoverPage, ShiftHandoverPending, ShiftHandoverSettings } from './generated/wire-shift-handover';
import type { ShiftSummary } from './generated/wire-shift-summary';

export type { ShiftDeliveryConfig, ShiftDeliveryLast, ShiftDeliveryRecipient, ShiftDeliveryRow, ShiftDeliveryTest, ShiftDeliveryView } from './generated/wire-shift-handover';
export type { ShiftHandover, ShiftHandoverCurrent, ShiftHandoverDetail, ShiftHandoverDraft, ShiftHandoverPage, ShiftHandoverPending, ShiftHandoverSettings } from './generated/wire-shift-handover';
export type { ShiftSummary, ShiftSummarySection } from './generated/wire-shift-summary';

/** The summary of [from, to) (`to` omitted = now), or of the last `hours` (8 / 12 / 24). */
export function shiftSummary(w: { from: string; to?: string } | { hours: 8 | 12 | 24 }): Promise<ShiftSummary> {
  const q = 'hours' in w ? query({ range: `${w.hours}h` }) : query({ range: 'custom', from: w.from, to: w.to ?? null });
  return get<ShiftSummary>(`reports/shift${q}`);
}

export const shiftCurrent = () => get<ShiftHandoverCurrent>('shift-handovers/current');
export const shiftPending = () => get<ShiftHandoverPending>('shift-handovers/pending');
export const shiftHistory = (page: number, size: number) => get<ShiftHandoverPage>(`shift-handovers${query({ page, size })}`);
export const acknowledgeHandover = (id: string) => post<ShiftHandoverDetail>(`shift-handovers/${encodeURIComponent(id)}/read`);

/** When the shift began, as the server computes it (review L7): since the latest handover (at most 72 hours back), or N hours back. */
export type ShiftStart = 'since_last' | '8h' | '12h' | '24h';
interface HandoverIn {
  start: ShiftStart;
  notes: string;
  items: string[];
  closed: string[];
  previous_id: string | null;
}
export const writeHandover = (body: HandoverIn) => post<ShiftHandoverDetail>('shift-handovers', body);

export const shiftSettings = () => get<ShiftHandoverSettings>('shift-handovers/settings');
export type ShiftSettingsChange = Partial<{ enabled: boolean; default_hours: 8 | 12 | 24; keep_days: number }>;
export const saveShiftSettings = (change: ShiftSettingsChange) => put<ShiftHandoverSettings>('shift-handovers/settings', change);

/** SHIFT-AUTO-2670: the summary that sends itself - its setup and last result, a partial change, and "send me a test now" (to the caller only). */
export type ShiftDeliveryEdit = Partial<{ when: 'handover' | 'morning'; at: string; unattended: boolean; email_users: string[]; whatsapp_users: string[] }>;
export type ShiftDeliveryChange = ShiftDeliveryEdit & { enabled?: boolean };
export const shiftDelivery = () => get<ShiftDeliveryView>('shift-handovers/delivery');
/** LOST-EDITS-REST-2830: only what the card changed, the switch included, each with the value it had when the card was read (409 `changed_meanwhile`). */
export const changeShiftDelivery = (changes: ShiftDeliveryChange, was: ShiftDeliveryChange) => patch<ShiftDeliveryView>('shift-handovers/delivery', { changes, was });
export const testShiftDelivery = (channel: 'email' | 'whatsapp') => post<ShiftDeliveryTestAnswer>('shift-handovers/delivery/test', { channel });
