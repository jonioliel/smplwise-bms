/**
 * BACKUP-SIZE-2820: a backup file goes up in parts, so its size is bounded by the free space and not by one request. A part that was cut
 * off is asked about (what did the server keep?) and sent again; when the connection stays away the upload stops where it was and goes
 * on from there. The one running upload lives here and not on the screen: leaving the page and coming back shows it again.
 */
import { ApiError, api, del, get, path, post, query } from './client';
import type { BackupEntry } from './backup';

interface UploadState {
  id: string;
  name: string;
  bytes: number;
  received: number;
  chunk_bytes: number;
}

/** A slow line needs about a minute for a part of 8 MB; a part with no answer after this long is asked about. */
const PART_DEADLINE_MS = 300_000;
/** The waits before a part is tried again; after the last one the upload stops and offers "continue". */
export const RETRY_WAITS_MS: readonly number[] = [1_000, 3_000, 10_000, 30_000];

/** No answer, or a "not now": the same part may simply be sent again. */
const passing = (err: unknown): boolean => (err instanceof ApiError ? [429, 502, 503, 504].includes(err.status) : err instanceof TypeError);
/** A long upload outlives the confirmation: a code that was not typed stops it, it does not lose it. */
const unconfirmed = (err: unknown): boolean => err instanceof ApiError && err.code === 'step_up_required';

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done, stop) => {
    const end = () => {
      clearTimeout(timer);
      stop(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', end);
      done();
    }, ms);
    if (signal.aborted) end();
    else signal.addEventListener('abort', end, { once: true });
  });

interface SendOptions {
  signal: AbortSignal;
  /** The upload to go on with (after it stopped); one the server no longer has starts from the beginning. */
  id?: string;
  waits?: readonly number[];
  onState: (s: UploadState) => void;
}

const begin = (file: File, signal: AbortSignal) => post<UploadState>('backups/uploads', { bytes: file.size, name: file.name }, { signal });
const keepIfPassing = (err: unknown, s: UploadState): UploadState => {
  if (passing(err)) return s;
  throw err;
};
const stateOf = (id: string, signal: AbortSignal) => get<UploadState>(path`backups/uploads/${id}`, { signal, timeoutMs: 30_000 });

export async function sendInParts(file: File, o: SendOptions): Promise<BackupEntry> {
  const waits = o.waits ?? RETRY_WAITS_MS;
  let s: UploadState;
  try {
    s = o.id ? await stateOf(o.id, o.signal) : await begin(file, o.signal);
  } catch (err) {
    if (!o.id || !(err instanceof ApiError) || err.status !== 404) throw err;
    s = await begin(file, o.signal);
  }
  o.onState(s);
  let failures = 0;
  while (s.received < s.bytes) {
    const at = s.received;
    let failed: unknown = null;
    try {
      s = await api<UploadState>(path`backups/uploads/${s.id}` + query({ offset: at }),
        { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(at, at + s.chunk_bytes), signal: o.signal }, PART_DEADLINE_MS);
    } catch (err) {
      const kept = err instanceof ApiError && err.code === 'backup_upload_offset' ? err.body.details?.received : undefined;
      if (o.signal.aborted || (typeof kept !== 'number' && !passing(err))) throw err;
      if (typeof kept === 'number') s = { ...s, received: kept };
      failed = err;
    }
    if (s.received > at) {
      failures = 0;
    } else {
      if (failures >= waits.length) throw failed ?? new TypeError('the upload does not advance');
      await wait(waits[failures], o.signal);
      failures += 1;
      s = await stateOf(s.id, o.signal).catch((err: unknown) => keepIfPassing(err, s)); // the part may have landed although its answer did not
    }
    o.onState(s);
  }
  for (let n = 0; ; n += 1) {
    try {
      return await post<BackupEntry>(path`backups/uploads/${s.id}/finish`, undefined, { signal: o.signal });
    } catch (err) {
      if (o.signal.aborted || !passing(err) || n >= waits.length) throw err; // asked again, the server gives the same answer
      await wait(waits[n], o.signal);
    }
  }
}

interface RunningUpload {
  file: File;
  id: string | null;
  received: number;
  /** false: it stopped (no connection) and waits for "continue". */
  going: boolean;
  ctl: AbortController;
}

let running: RunningUpload | null = null;
let changed: () => void = () => undefined;

export const currentUpload = (): Readonly<RunningUpload> | null => running;
/** The screen that draws the upload now. */
export const onUploadChange = (fn: () => void): void => void (changed = fn);

/** Send `file` (or go on with the stopped one). null: cancelled. A failure that "continue" can mend keeps the upload, and is thrown too. */
export async function runUpload(file: File): Promise<BackupEntry | null> {
  const r: RunningUpload = { file, id: running?.file === file ? running.id : null, received: running?.file === file ? running.received : 0, going: true, ctl: new AbortController() };
  running = r;
  changed();
  try {
    const entry = await sendInParts(file, { signal: r.ctl.signal, id: r.id ?? undefined, onState: (s) => {
      r.id = s.id;
      r.received = s.received;
      changed();
    } });
    running = null;
    return entry;
  } catch (err) {
    if (r.ctl.signal.aborted) return null;
    r.going = false;
    if (!(passing(err) || unconfirmed(err)) || r.id === null) running = null;
    throw err;
  } finally {
    changed();
  }
}

export async function cancelUpload(): Promise<void> {
  const r = running;
  if (!r) return;
  running = null;
  r.ctl.abort();
  changed();
  if (r.id) await del(path`backups/uploads/${r.id}`).catch(() => undefined); // unfinished uploads are cleaned by the server anyway
}
