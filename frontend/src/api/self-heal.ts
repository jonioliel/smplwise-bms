/** SELF-HEAL-2660 (ideas page 12.12, idea 3): "מצלמה שנפלה חוזרת לבד" - a camera that dropped off its recorder is restarted by the system
 * within the installer's limits, and one service ticket is opened only when that did not help (smplwise_vms/backend/smplwise/routers/
 * self_heal.py). The shapes are the backend's response models, generated into ./generated/wire-self-heal.ts. */
import { get, put } from './client';
import type * as Wire from './generated/wire-self-heal';

export type SelfHealState = Wire.SelfHealState;
export type SelfHealValues = Wire.SelfHealValues;
export type SelfHealEvent = Wire.SelfHealEvent;
export type SelfHealCamera = Wire.SelfHealCamera;
export type SelfHealSummary = Wire.SelfHealSummary;
export type SelfHealRange = Wire.SelfHealRange;
export type HoldReason = NonNullable<Wire.SelfHealCamera['hold_reason']>;
export type CameraState = Wire.SelfHealCamera['state'];

/** A partial change; turning the feature ON needs `confirm: true` (the dialog was answered), turning it off never asks. The opted-out
 * cameras change by `exclude_add` / `exclude_remove` only - never by sending the whole list (a stale screen would undo someone else's). */
export type SelfHealChanges = Partial<Omit<SelfHealValues, 'excluded'>> & { confirm?: boolean; exclude_add?: string[]; exclude_remove?: string[] };

const enc = encodeURIComponent;

export const selfHealState = () => get<SelfHealState>('self-heal');

export const saveSelfHeal = (changes: SelfHealChanges) => put<SelfHealState>('self-heal', changes);

/** Newest first; `before` = the previous page's `next_before`. */
export const selfHealHistory = (opts: { before?: string | null; cameraId?: string; limit?: number } = {}) => {
  const q = new URLSearchParams();
  if (opts.before) q.set('before', opts.before);
  if (opts.cameraId) q.set('camera_id', opts.cameraId);
  q.set('limit', String(opts.limit ?? 10));
  return get<Wire.SelfHealHistory>(`self-heal/history?${q.toString()}`);
};

export const cameraSelfHeal = (cameraId: string) => get<SelfHealCamera>(`cameras/${enc(cameraId)}/self-heal`);

export const setCameraSelfHeal = (cameraId: string, excluded: boolean) => put<SelfHealCamera>(`cameras/${enc(cameraId)}/self-heal`, { excluded });
