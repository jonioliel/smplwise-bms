/** CR-026: recorder health cards (GET /recorder-health) and their thresholds (GET/PUT /recorder-health/settings, system.configure). */
import { get, post, put } from './client';

export type HealthState = 'ok' | 'warn' | 'error' | 'unknown' | 'off';

export interface Section {
  state: HealthState;
  [k: string]: unknown;
}

export interface RecorderHealthCard {
  id: string;
  name: string;
  vendor?: string;
  status: HealthState;
  checked_at: string | null;
  detail_supported: boolean;
  model?: string | null;
  /** `action`: the exact fix step when the error is one a person fixes (FRIGATE-FORBIDDEN-2341: refused credentials). */
  /** RECORDER-DOWN-2641: a recorder that does not answer has `text` (the server's verdict, in the reader's language) and `since`; `degraded`:
   * its video plays or is not known yet (a warning), `down`: no contact and no video. */
  api: Section & { latency_ms?: number | null; text?: string; action?: string; since?: string | null; degraded?: boolean; down?: boolean };
  disks: (Section & { items?: { ref: string; state: string; text: string; total_mb: number | null; free_mb: number | null }[]; free_pct?: number | null; full?: boolean; fill_days?: number | null; alarms?: string[] }) | null;
  recording: (Section & { recording?: number; watched?: number; continuous?: boolean; expected?: number; stopped?: { channel: number; name: string }[]; exception?: { channel: number; name: string }[] }) | null;
  channels: (Section & { total?: number; connected?: number; disconnected?: { channel: number; name: string }[] }) | null;
  clock: (Section & { drift_s?: number }) | null;
  certificate: (Section & { days_left?: number | null }) | null;
  /** SEC-2590-FIXES: how the alarms of a recorder that takes them by push reach Arx (absent / null otherwise). `error` `push_silent`: a
   * push-only recorder whose push path is silent; `text` is in the reader's language. */
  events?: (Section & { mode?: 'push'; error?: string | null; text?: string; last_message_age_s?: number | null }) | null;
  /** NN5-F1B: what the vendor reads beyond the common sections (a Frigate recorder: detectors, per-camera fps, hours left, policy). */
  vendor_details?: Record<string, unknown> | null;
}

interface RecorderHealthList {
  recorders: RecorderHealthCard[];
  interval_s: number;
  can_manage: boolean;
}

export interface HealthThresholds {
  interval_s: number;
  latency_ms: number;
  recording_gap_min: number;
  clock_drift_s: number;
  disk_fill_days: number;
  cert_days: number;
  recover_s: number;
  /** RECORDER-DOWN-2641: minutes without an answer before a recorder counts as disconnected. */
  offline_after_min: number;
  continuous_recorders: string[];
  /** NN6B: a camera's own choice over its recorder's ("continuous" | "events"); a camera without an entry follows its recorder. */
  camera_recording: Record<string, CameraRecordingMode>;
}

export type CameraRecordingMode = 'continuous' | 'events';

interface CameraChoice {
  id: string;
  name: string;
  recorder_id: string;
  channel: number;
}

export interface ThresholdsAnswer {
  values: HealthThresholds;
  ranges: Record<string, { default: number; min: number; max: number }>;
  cameras?: CameraChoice[];
}

export const recorderHealth = () => get<RecorderHealthList>('recorder-health');
export const checkRecorderHealth = () => post<{ checked: boolean; recorders: RecorderHealthCard[] }>('recorder-health/check');
export const healthThresholds = () => get<ThresholdsAnswer>('recorder-health/settings');
export const saveHealthThresholds = (body: Partial<HealthThresholds>) => put<ThresholdsAnswer>('recorder-health/settings', body);
