/**
 * CR-020 S2 phase C: apply one stream change (SVC off) to many cameras in one background run on the server
 * (private/cr020-s2/PLAN_C.md section 2). THE ONLY MODULE that knows the batch routes: the screen talks to `nvrBatch()` and nothing else,
 * so wiring or re-shaping the real backend (branch pilot/CR020-s2c) means editing this file only.
 *
 * The server runs the batch (one camera at a time, stop at the first failure); the page starts it, polls it, may ask it to stop and may ask
 * for the whole undo. Nothing here retries: a request whose answer was lost is never repeated (the caller reads the active batch instead).
 * Owner decisions 2026-10-03: no cap on the number of cameras, always on, one confirmation, the press on the toast's "בטל" is the undo's confirmation.
 * No address, user name, password, serial or MAC ever appears in these types.
 */
import { get, post } from './client';

type BatchKind = 'write' | 'rollback';
/** running; completed (all applied / unchanged); stopped (the user's stop); failed (an item failed); stopped_unknown (an item's outcome is unknown); interrupted (the runner died). */
export type BatchState = 'running' | 'completed' | 'stopped' | 'failed' | 'stopped_unknown' | 'interrupted';
export type BatchItemStatus =
  | 'queued'
  | 'running'
  /** The older name of `running` (an item in flight). */
  | 'pending'
  | 'applied'
  | 'unchanged'
  | 'failed'
  | 'refused'
  | 'no_effect'
  | 'diverged'
  | 'unknown'
  | 'not_attempted'
  | 'rolled_back'
  /** PROVISION-H265-PROFILES-2640 (re-review R2): a source item whose partial undo was closed with "השארה כפי שהוא". */
  | 'closed_partial';

export interface BatchItem {
  index: number;
  camera_id: string | null;
  stream_ref: string;
  status: BatchItemStatus;
  change_id?: string | null;
  error_code?: string | null;
  /** The server's one line; shown as text only. */
  user_message?: string | null;
  /** CR-020 phase D: the item's `{field: [from, to]}` (field names and values only). PROVISION-H265-PROFILES-2640: an item settled after an
   * unknown outcome may carry `{from, to, unconfirmed: true}` entries (other fields that changed meanwhile, not confirmed as ours). */
  fields?: Record<string, [unknown, unknown] | { from: unknown; to: unknown; unconfirmed?: boolean; not_restored?: boolean }> | null;
  /** CAM-H264-VERIFY-2361: the NVR refused this stream and the batch stepped over it (`on_refusal: skip`). */
  skipped?: boolean;
  /** CAM-H264-VERIFY-2361: what the verification found for this stream (encoding batches; null until checked). */
  verify?: ItemVerify | null;
}

// ------------------------------------------------------------------------------------------------ CAM-H264-VERIFY-2361: the verification

/** confirmed: the camera sends the new codec; nvr_accepted: the NVR took it, the camera was not checked; still_old: the camera still sends the
 * old codec; restart_needed: a reboot (the NVR said) or a reconnect (an old live session) is needed; failed: not done (a skipped one too); unchanged. */
export type VerifyOutcome = 'confirmed' | 'nvr_accepted' | 'still_old' | 'restart_needed' | 'failed' | 'unchanged';

export interface ItemVerify {
  outcome: VerifyOutcome;
  /** The server's Hebrew label ("המצלמה אישרה (H.264)", "עדיין H.265", "נכשל: ..."); text only. */
  label: string;
  /** One Hebrew sentence that explains it; text only. */
  detail: string;
  reason?: string | null;
  expected?: string | null;
  before?: string | null;
  media?: 'confirmed' | 'old' | 'other' | 'not_checked' | 'not_needed' | null;
  media_codec?: string | null;
  media_reason?: string | null;
  nvr?: string | null;
  nvr_now?: string | null;
  reboot_required?: boolean;
  reconnect?: boolean;
  skipped?: boolean;
  checked_at?: string | null;
}

interface VerifyListItem {
  index: number;
  camera_id: string | null;
  stream_ref: string;
  outcome?: VerifyOutcome;
  label?: string;
  reason?: string | null;
  skipped?: boolean;
}

export interface BatchVerify {
  /** pending: the batch still runs or the pass has not begun; running; done; interrupted (a restart); none (never checked). */
  state: 'pending' | 'running' | 'done' | 'interrupted' | 'none';
  kind?: 'after_apply' | 'recheck' | null;
  counts: Record<VerifyOutcome, number>;
  /** "מצלמות שלא השתנו": still_old + restart_needed + failed. */
  worklist: VerifyListItem[];
  skipped: VerifyListItem[];
  can_recheck: boolean;
  hidden?: number;
  checked_at?: string | null;
  started_at?: string | null;
}

/** A stream the NVR refuses during an encoding batch: skip it and continue (default), or stop the whole change. */
export type RefusalPolicy = 'skip' | 'stop';

/** CR-020 phase D: `svc` = the SVC-off batch of phase C; `encoding` = a bulk encoding change (older servers send no mode: svc). */
type BatchMode = 'svc' | 'encoding';

export interface Batch {
  batch_id: string;
  kind: BatchKind;
  state: BatchState;
  /** By item status; the items are the source of truth when present. */
  counts?: Partial<Record<BatchItemStatus, number>>;
  /** Every item, in index order. Absent in a listing (the page then reads the batch by id). */
  items?: BatchItem[];
  stopped_at?: string | null;
  stopped_reason?: string | null;
  /** A rollback batch names the batch it undoes (used by "נסה שוב"). The server calls it `source_batch_id`; `normalizeBatch` fills this one. */
  rollback_of?: string | null;
  source_batch_id?: string | null;
  /** All items of the batch (`items` may be a page or fewer when the caller's camera scope hides some). */
  total?: number;
  /** The server's own answer to "may the whole batch be undone now" (a write batch with something applied and nothing running / unknown). */
  can_rollback?: boolean;
  /** Who started it (shown nowhere: the audit has it). */
  started_by?: string | null;
  /** CR-020 phase D: what kind of change the batch makes (absent: svc). */
  mode?: BatchMode;
  /** CR-020 phase D: the target settings of an encoding batch. */
  settings?: EncodingSettings | null;
  /** H265-FIRST-2640: the per-role targets of a layout batch ("ראשי H.265 · משני H.264") */
  role_settings?: RoleSettings | null;
  /** CAM-H264-VERIFY-2361: this batch's answer to a refused stream (older servers: absent = stop). */
  on_refusal?: RefusalPolicy;
  /** CAM-H264-VERIFY-2361: how many streams the batch stepped over. */
  skipped?: number;
  /** PROVISION-H265-PROFILES-2640 (re-review R6): how many items are partially restored now (their item says `error_code: partially_restored`). */
  partially_restored?: number;
  /** CAM-H264-VERIFY-2361: the verification report (encoding batches only; null for an SVC batch). */
  verify?: BatchVerify | null;
  /** Listings only. */
  created_at?: string | null;
}

// ------------------------------------------------------------------------------------------------ CR-020 phase D: bulk encoding

/** The target settings of a bulk encoding change; an absent field is "leave as is" (the server's whitelist). */
export interface EncodingSettings {
  codec?: 'H.264' | 'H.265';
  resolution?: string;
  fps?: number | 'full';
  bitrate_mode?: 'CBR' | 'VBR';
  bitrate_kbps?: number;
  quality?: number;
  gop?: number;
  svc?: boolean;
  smart_codec?: boolean;
}

interface StreamRef {
  camera_id: string;
  stream_ref: string;
}

interface PlanNote {
  /** adjusted: another value than the one asked (the closest valid one); kept: this stream keeps the field as it is; warn
   * (PROVISION-H265-PROFILES-2640): a value left as it is that sits outside the range the device publishes - the recorder may move it
   * while the codec changes (the change log records it and the undo puts it back). */
  kind: 'adjusted' | 'kept' | 'warn';
  field: string;
  reason: string;
  /** The server's short Hebrew line (text only). */
  message: string;
  requested?: unknown;
  value?: unknown;
}

export interface PlanItem {
  index: number;
  camera_id: string;
  stream_ref: string;
  role: string | null;
  status: 'change' | 'unchanged' | 'skip';
  /** Send back as the target's `if_match`. */
  if_match: string | null;
  /** Exactly what the start must carry for this stream. */
  changes: Record<string, unknown>;
  fields: Record<string, [unknown, unknown]>;
  notes: PlanNote[];
  /** A skip's code and Hebrew line. */
  reason: string | null;
  message: string | null;
  before?: Record<string, unknown> | null;
}

/** H265-FIRST-2640: a role's own target ("ראשי H.265 · משני H.264"); a stream of a role not named takes `settings`. */
interface RoleSettings {
  main?: EncodingSettings;
  sub?: EncodingSettings;
}

export interface EncodingPreview {
  recorder_id: string;
  settings: EncodingSettings;
  /** H265-FIRST-2640: echoed when the preview was asked with it */
  role_settings?: RoleSettings;
  items: PlanItem[];
  counts: { change: number; unchanged: number; skip: number };
  changes_total: number;
  adjusted: number;
  batch_in_progress: boolean;
  /** CAM-H264-VERIFY-2361: the installation's default answer to a refused stream (the confirmation preselects it). */
  on_refusal?: RefusalPolicy;
}

interface EncodingPreviewRequest {
  settings: EncodingSettings;
  role_settings?: RoleSettings;
  targets: StreamRef[];
  recorder_id?: string;
}

export interface EncodingStartRequest {
  confirm: true;
  settings: EncodingSettings;
  role_settings?: RoleSettings;
  targets: (StreamRef & { if_match: string; changes: Record<string, unknown> })[];
  recorder_id?: string;
  /** CAM-H264-VERIFY-2361: absent = the installation setting. */
  on_refusal?: RefusalPolicy;
}

interface BatchTarget {
  camera_id: string;
  stream_ref: string;
  if_match: string;
}

interface BatchStartRequest {
  confirm: true;
  changes: { svc: false };
  targets: BatchTarget[];
  recorder_id?: string;
}

interface NvrBatchAdapter {
  /** Starts the run (202). Sent ONCE. */
  start(req: BatchStartRequest): Promise<Batch>;
  get(batchId: string): Promise<Batch>;
  /** The batch that is running now, or null (the page resumes after a reload). */
  active(): Promise<Batch | null>;
  /** Stopping is the safe direction: no confirmation. The camera in flight finishes. Idempotent. */
  stop(batchId: string): Promise<Batch | null>;
  /** The whole undo (202, a new batch of kind `rollback`). The press on the toast / the result's confirmation IS the confirm: `confirm: true` goes with it. */
  undo(batchId: string): Promise<Batch>;
  /** CR-020 phase D: the read-only plan of a bulk encoding change (nothing is written). */
  previewEncoding(req: EncodingPreviewRequest): Promise<EncodingPreview>;
  /** CR-020 phase D: starts the bulk encoding change exactly as previewed (202). Sent ONCE. */
  startEncoding(req: EncodingStartRequest): Promise<Batch>;
  /** CAM-H264-VERIFY-2361: a READ-ONLY re-check of an encoding batch's worklist (202; the report updates in the background). */
  recheck(batchId: string): Promise<Batch>;
  /** CAM-H264-VERIFY-2361: the latest batches (summaries, no items) - the reports that can be opened again. */
  recent(): Promise<Batch[]>;
}

const enc = encodeURIComponent;

/** `?active=1` is answered as `{batch}`, `{batches: []}`, the batch itself or null depending on the build: all four read the same. */
export function normalizeActive(raw: unknown): Batch | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.batch_id === 'string') return o as unknown as Batch;
  if (o.batch && typeof o.batch === 'object') return normalizeActive(o.batch);
  if (Array.isArray(o.batches)) {
    const list = o.batches.filter((b): b is Batch => !!b && typeof b === 'object' && typeof (b as Batch).batch_id === 'string');
    return list.find((b) => b.state === 'running') ?? list[0] ?? null;
  }
  return null;
}

/** The server's page size cap; the page asks for it so a few hundred cameras are one request. */
const PAGE = 500;

/** One shape for the page: the server names the undone batch `source_batch_id`, the screen reads `rollback_of`. */
export function normalizeBatch(raw: Batch): Batch {
  return { ...raw, rollback_of: raw.rollback_of ?? raw.source_batch_id ?? null };
}

/** The batch with ALL its items: the server pages the items (`next_offset`), so the pages are read one after the other (reads only). */
async function readAll(id: string): Promise<Batch> {
  let first: (Batch & { next_offset?: number | null }) | null = null;
  const items: BatchItem[] = [];
  let offset = 0;
  for (let guard = 0; guard < 400; guard++) {
    const page = await get<Batch & { next_offset?: number | null }>(`nvr/stream-batches/${enc(id)}?offset=${offset}&limit=${PAGE}`);
    first ??= page;
    items.push(...(page.items ?? []));
    if (page.next_offset === null || page.next_offset === undefined || page.next_offset <= offset) break;
    offset = page.next_offset;
  }
  return normalizeBatch({ ...(first as Batch), items });
}

const http: NvrBatchAdapter = {
  start: async (req) => normalizeBatch(await post<Batch>('nvr/stream-batches', req)),
  get: (id) => readAll(id),
  active: async () => {
    const a = normalizeActive(await get('nvr/stream-batches?active=1'));
    return a ? normalizeBatch(a) : null;
  },
  stop: async (id) => {
    const b = normalizeActive(await post(`nvr/stream-batches/${enc(id)}/stop`, {}));
    return b ? normalizeBatch(b) : null;
  },
  undo: async (id) => normalizeBatch(await post<Batch>(`nvr/stream-batches/${enc(id)}/rollback`, { confirm: true })),
  previewEncoding: (req) => post<EncodingPreview>('nvr/encoding-batches/preview', req),
  startEncoding: async (req) => normalizeBatch(await post<Batch>('nvr/encoding-batches', req)),
  recheck: async (id) => normalizeBatch(await post<Batch>(`nvr/stream-batches/${enc(id)}/verify`, {})),
  recent: async () => {
    const raw = await get<{ batches?: Batch[] }>('nvr/stream-batches');
    return (raw?.batches ?? []).filter((b) => !!b && typeof b.batch_id === 'string').map(normalizeBatch);
  },
};

/** The adapter in force. (The static demo has no batch: its camera list carries no `can_batch`, so no control exists to call it.) */
export const nvrBatch = (): NvrBatchAdapter => http;
