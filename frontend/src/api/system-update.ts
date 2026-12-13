/** CR-021 S2: the self-update state, the manual check and the check interval (backend: routers/system_update.py). */
import { ApiError, get, put, api } from './client';
import type { RestartReason, RunRef } from './system-update-runs';
import { tr } from '../i18n/msg/api-system';

export const INTERVAL_CHOICES = [0, 1, 3, 6, 12, 24] as const;

export type CheckResult = 'current' | 'update_available' | 'refresh_failed_read_ok' | 'not_permitted' | 'unreachable' | 'error' | string;

/** A text in both languages; either may be null (WHATS-NEW-2640: the page shows the reader's language, else the other one). */
export interface NoteText {
  he: string | null;
  en: string | null;
}

/** One line of an entry: `kind` new | improved | fixed | changed | security | other; `label` names an "other" section. */
interface UpdateNoteItem extends NoteText {
  kind: string;
  label: NoteText | null;
}

/**
 * WHATS-NEW-2640: one version's entry of the add-on's bundled CHANGELOG (services/whats_new.py) - the running version's own entry
 * (`installed`), and while an update is offered the newer versions the bundled file happens to carry (normally none: the newer text
 * is never fetched). Plain text, rendered as text.
 */
export interface UpdateNote {
  version: string;
  date: string | null;
  installed: boolean;
  platform_restart: boolean;
  summary: NoteText;
  items: UpdateNoteItem[];
  /** items left out of a very long entry by the server (at most 40 are sent) */
  more: number;
}

/** What a caller without `system.update` gets: `{ update_available: false }` and nothing else. */
export interface UpdateState {
  update_available: boolean;
  installed?: string;
  latest?: string | null;
  checked_at?: string | null;
  check_result?: CheckResult | null;
  interval_hours?: number;
  permitted?: 'unknown' | 'yes' | 'no';
  /** 2.4.4: the administrator's self-update switch (`update.apply_enabled`); false = "עדכן" is refused (409 self_update_disabled). Absent = on. */
  apply_enabled?: boolean;
  notes?: UpdateNote[];
  requires_platform_restart?: boolean;
  /** CR-021 S3: why (bridge / wiskey / release), holders only. */
  platform_restart_reasons?: RestartReason[];
  /** CR-021 S3: the open (not finished) update or platform-restart run, if any. */
  run?: RunRef | null;
}

interface CheckOut {
  checked_at: string | null;
  check_result: CheckResult;
  installed: string;
  latest: string | null;
  update_available: boolean;
  refreshed: boolean;
}

export const getUpdateState = () => get<UpdateState>('system/update/state');
export const checkForUpdate = () => api<CheckOut>('system/update/check', { method: 'POST', body: JSON.stringify({}) });
export const setUpdateInterval = (interval_hours: number) => put<{ interval_hours: number }>('system/update/settings', { interval_hours });

export type CheckFailure = { kind: 'rate_limited'; wait: number | null } | { kind: 'not_permitted' } | { kind: 'unreachable' } | { kind: 'error'; message: string };

/** Sorts a failed check into the states the page words in Hebrew (the server's own text is a fallback only). */
export function classifyCheckError(err: unknown): CheckFailure {
  if (err instanceof ApiError) {
    if (err.status === 429 || err.code === 'rate_limited') {
      const w = Number((err.body.details ?? {})['retry_after_s']);
      return { kind: 'rate_limited', wait: Number.isFinite(w) && w > 0 ? w : null };
    }
    if (err.code === 'platform_not_permitted') return { kind: 'not_permitted' };
    if (err.code === 'infrastructure_unreachable') return { kind: 'unreachable' };
    return { kind: 'error', message: err.body.user_message || '' };
  }
  return { kind: 'error', message: '' };
}

/** The last check, in words: "עודכן / יש עדכון / לא ניתן לבדוק / אין הרשאה" (CR-021 section 4). */
export function resultLabel(result: CheckResult | null | undefined, available: boolean): string {
  if (!result) return '';
  switch (result) {
    case 'current':
    case 'available':
    case 'update_available':
    case 'refresh_failed_read_ok':
      return available ? tr('יש עדכון') : tr('עודכן');
    case 'not_permitted':
      return tr('אין הרשאה');
    default:
      return tr('לא ניתן לבדוק');
  }
}

export function intervalLabel(h: number): string {
  return h === 0 ? tr('כבוי') : h === 1 ? tr('כל שעה') : tr('כל {h} שעות', { h });
}
