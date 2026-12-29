/**
 * BACKUP-SIZE-2820: a backup file goes up in parts, so its size is bounded by the free space and not by one request. A part that was cut
 * off is asked about (what did the server keep?) and sent again; when the connection stays away the upload stops where it was and goes
 * on from there. The one running upload lives here and not on the screen: leaving the page and coming back shows it again.
 */
import { ApiError, api, del, get, path, post, query } from './client';
import type { BackupEntry } from './backup';
import { tr } from '../i18n/msg/api-system';

interface UploadState {
  id: string;
  name: string;
  bytes: number;
  received: number;
  chunk_bytes: number;
  /** The server reads the file from end to end; until it is done the upload cannot be cancelled. */
  checking?: boolean;
}

/** A slow line needs about a minute for a part of 8 MB; a part with no answer after this long is asked about. */
const PART_DEADLINE_MS = 300_000;
/** The waits before a part is tried again; after the last one the upload stops and offers "continue". */
const RETRY_WAITS_MS: readonly number[] = [1_000, 3_000, 10_000, 30_000];

/** No answer, or a "not now": the same part may simply be sent again. */
const passing = (err: unknown): boolean => (err instanceof ApiError ? [429, 502, 503, 504].includes(err.status) : err instanceof TypeError);
/** A long upload outlives the confirmation: a code that was not typed stops it, it does not lose it. */
const unconfirmed = (err: unknown): boolean => err instanceof ApiError && err.code === 'step_up_required';

/** How often the check of a large file is asked about. */
const CHECK_MS = 3_000;
/** An upload that is gone while its file is being checked was turned down (the answer itself was lost on the way). */
const refused = () => new ApiError(422, { code: 'invalid_backup', user_message: tr('הקובץ נבדק ונדחה: הוא לא גיבוי תקין.'), retryable: false, correlation_id: '', details: {} });

/** Gone in any other way: turned down, kept for too long, or the backup that was made of it was deleted. The list tells. */
const gone = () => new ApiError(404, { code: 'backup_upload_gone', user_message: tr('ההעלאה כבר לא קיימת בשרת. בדקו אם הגיבוי ברשימה, ואם לא, העלו שוב.'), retryable: false, correlation_id: '', details: {} });
const missing = (err: unknown): boolean => err instanceof ApiError && err.status === 404;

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
  /** That upload was whole when it stopped. */
  whole?: boolean;
  waits?: readonly number[];
  checkMs?: number;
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
    if (!o.id || !missing(err)) throw err;
    if (o.whole) throw gone();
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
  return finish(s.id, o, waits);
}

/** The server reads the whole file once. A large one may outlive the request: then its state is asked until the check is over, and the
 * second call brings the same answer. */
async function finish(id: string, o: SendOptions, waits: readonly number[]): Promise<BackupEntry> {
  let failures = 0;
  let checked = false;
  const pause = async (err: unknown) => {
    if (o.signal.aborted || !passing(err) || failures >= waits.length) throw err;
    await wait(waits[failures], o.signal);
    failures += 1;
  };
  for (;;) {
    try {
      return await post<BackupEntry>(path`backups/uploads/${id}/finish`, undefined, { signal: o.signal });
    } catch (err) {
      if (missing(err)) throw checked ? refused() : gone();
      if (!(err instanceof ApiError) || err.code !== 'backup_upload_checking') await pause(err);
      else checked = true;
    }
    for (let checking = true; checking; ) {
      try {
        checking = (await stateOf(id, o.signal)).checking === true;
        checked ||= checking;
        if (checking) await wait(o.checkMs ?? CHECK_MS, o.signal);
      } catch (err) {
        if (missing(err)) throw checked ? refused() : gone();
        await pause(err);
      }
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
/** How an upload ended, or why it stopped. */
interface UploadEnd {
  file: File;
  entry?: BackupEntry;
  error?: unknown;
}
/** Kept here until a screen has told it: the one that started the upload may be closed by then. */
let ended: UploadEnd | null = null;
let changed: () => void = () => undefined;

export const currentUpload = (): Readonly<RunningUpload> | null => running;
/** The screen that draws the upload now. */
export const onUploadChange = (fn: () => void): void => void (changed = fn);
/** For the screen that is open now, once: the next one that asks gets null. */
export function takeUploadEnd(): UploadEnd | null {
  const end = ended;
  ended = null;
  return end;
}

/** Send `file` (or go on with the stopped one). null: cancelled. A failure that "continue" can mend keeps the upload, and is thrown too. */
export async function runUpload(file: File): Promise<BackupEntry | null> {
  const r: RunningUpload = { file, id: running?.file === file ? running.id : null, received: running?.file === file ? running.received : 0, going: true, ctl: new AbortController() };
  running = r;
  changed();
  try {
    const entry = await sendInParts(file, { signal: r.ctl.signal, id: r.id ?? undefined, whole: r.received >= file.size, onState: (s) => {
      r.id = s.id;
      r.received = s.received;
      changed();
    } });
    running = null;
    ended = { file, entry };
    return entry;
  } catch (err) {
    if (r.ctl.signal.aborted) return null;
    r.going = false;
    if (!(passing(err) || unconfirmed(err)) || r.id === null) running = null;
    ended = { file, error: err };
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
