import { test, expect } from '@playwright/test';
import { ApiError } from '../src/api/client';
import { cancelUpload, currentUpload, runUpload, sendInParts } from '../src/api/backup-upload';
import { leavesNoGlobals } from './helpers/page-globals';

// BACKUP-SIZE-2820: a backup goes up in parts - what the server keeps after a cut connection, and where the upload goes on from.
// A server double that really keeps the bytes; no browser page.
//   npx playwright test -c playwright.unit.config.ts tests/unit-backup-upload-2820.spec.ts

const PART = 4;
const TEXT = 'abcdefghij'; // 10 bytes: parts of 4, 4, 2
const file = () => new File([TEXT], 'big.zip', { type: 'application/zip' });
const NOW = [0, 0, 0];

interface Double {
  kept: string;
  calls: string[];
  /** What happens to the n-th PUT: 'cut' never arrives, 'cut-after' arrives but its answer is lost, 'busy' a proxy's 503. */
  put: (n: number) => 'ok' | 'cut' | 'cut-after' | 'busy';
  finish: (n: number) => 'ok' | 'cut-after' | 'checking';
  /** The check of the file is still on, for that many questions; then `refused`: the file is turned down and gone. */
  checks: number;
  refused?: boolean;
  known: boolean;
}

async function withServer<T>(over: Partial<Double>, run: (d: Double) => Promise<T>): Promise<T> {
  const d: Double = { kept: '', calls: [], put: () => 'ok', finish: () => 'ok', checks: 0, known: true, ...over };
  const doc = globalThis as { document?: unknown };
  const orig = { fetch: globalThis.fetch, document: doc.document };
  doc.document = { baseURI: 'http://h/app/' };
  let puts = 0;
  let ends = 0;
  const cut = () => Promise.reject(new TypeError('Failed to fetch'));
  const say = (status: number, body?: unknown) => Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }));
  const state = () => ({ id: 'u1', name: 'big.zip', bytes: TEXT.length, received: d.kept.length, chunk_bytes: PART, checking: d.checks > 0 });
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const u = new URL(String(url));
    const method = init?.method ?? 'GET';
    const at = u.searchParams.get('offset');
    d.calls.push(`${method} ${u.pathname.split('/backups/')[1]}${at === null ? '' : `@${at}`}`);
    if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    if (u.pathname.endsWith('/backups/uploads')) {
      d.kept = '';
      d.known = true;
      return say(201, state());
    }
    if (method === 'DELETE') return say(204);
    if (!d.known) return say(404, { code: 'not_found', user_message: '', details: {} });
    if (method === 'GET') {
      const now = state();
      if (now.checking && (d.checks -= 1) === 0 && d.refused) d.known = false;
      return say(200, now);
    }
    if (method === 'PUT') {
      const what = d.put((puts += 1));
      if (what === 'cut') return cut();
      if (what === 'busy') return say(503);
      if (Number(at) !== d.kept.length) return say(409, { code: 'backup_upload_offset', user_message: '', details: { received: d.kept.length } });
      expect(new Headers(init?.headers).get('Content-Type')).toBe('application/octet-stream');
      d.kept += await (init?.body as Blob).text();
      return what === 'cut-after' ? cut() : say(200, state());
    }
    const end = d.finish((ends += 1));
    if (end === 'cut-after') return cut();
    if (end === 'checking') return say(409, { code: 'backup_upload_checking', user_message: '', details: {} });
    return say(201, { name: 'upload-1.zip', bytes: TEXT.length });
  }) as typeof fetch;
  try {
    return await run(d);
  } finally {
    globalThis.fetch = orig.fetch;
    if (orig.document === undefined) delete doc.document;
    else doc.document = orig.document;
  }
}

const send = (seen: number[], id?: string) => sendInParts(file(), { signal: new AbortController().signal, waits: NOW, checkMs: 0, id, onState: (s) => seen.push(s.received) });

test('a file goes up part by part, whole and in order, and the progress is what the server kept', async () => {
  await withServer({}, async (d) => {
    const seen: number[] = [];
    expect((await send(seen)).name).toBe('upload-1.zip');
    expect(d.kept).toBe(TEXT);
    expect(seen).toEqual([0, 4, 8, 10]);
    expect(d.calls).toEqual(['POST uploads', 'PUT uploads/u1@0', 'PUT uploads/u1@4', 'PUT uploads/u1@8', 'POST uploads/u1/finish']);
  });
});

test('a part that never arrived, a part whose answer was lost and a busy proxy: the file is still whole, no part twice', async () => {
  for (const bad of ['cut', 'cut-after', 'busy'] as const) {
    await withServer({ put: (n) => (n === 2 ? bad : 'ok') }, async (d) => {
      await send([]);
      expect(d.kept, bad).toBe(TEXT);
      expect(d.calls, bad).toContain('GET uploads/u1');
    });
  }
});

test('a finish whose answer was lost is asked again', async () => {
  await withServer({ finish: (n) => (n === 1 ? 'cut-after' : 'ok') }, async (d) => {
    expect((await send([])).name).toBe('upload-1.zip');
    expect(d.calls.filter((c) => c.endsWith('/finish'))).toHaveLength(2);
  });
});

test('a long check: asked about until it is over, however long, and never counted as a failure', async () => {
  for (const first of ['checking', 'cut-after'] as const) {
    await withServer({ checks: 25, finish: (n) => (n === 1 ? first : 'ok') }, async (d) => {
      expect((await send([])).name, first).toBe('upload-1.zip');
      expect(d.calls.filter((c) => c.endsWith('/finish')), first).toHaveLength(2);
      expect(d.calls.filter((c) => c === 'GET uploads/u1').length, first).toBeGreaterThan(25);
    });
  }
});

test('a file that was turned down while the connection was away is told as refused, and is not sent again', async () => {
  await withServer({ checks: 2, refused: true, finish: () => 'cut-after' }, async (d) => {
    const err = await send([]).then(() => null, (e: unknown) => e);
    expect((err as ApiError).code).toBe('invalid_backup');
    expect(d.calls.filter((c) => c === 'POST uploads')).toHaveLength(1);
  });
  await withServer({ known: false }, async (d) => {
    const go = sendInParts(file(), { signal: new AbortController().signal, id: 'u1', whole: true, onState: () => undefined });
    await expect(go).rejects.toMatchObject({ body: { code: 'backup_upload_gone' } }); // nobody knows why it is gone: never "not a valid backup"
    expect(d.calls).toEqual(['GET uploads/u1']);
  });
});

test('a whole upload that is gone before its check began is told as gone, not as refused', async () => {
  await withServer({}, async (d) => {
    d.finish = () => {
      d.known = false;
      return 'cut-after';
    };
    const err = await send([]).then(() => null, (e: unknown) => e);
    expect((err as ApiError).code).toBe('backup_upload_gone');
    expect(d.calls.filter((c) => c === 'POST uploads')).toHaveLength(1);
  });
});

test('an upload that stopped goes on from what the server kept; one the server no longer has starts again', async () => {
  await withServer({ kept: 'abcd' }, async (d) => {
    await send([], 'u1');
    expect(d.kept).toBe(TEXT);
    expect(d.calls.slice(0, 2)).toEqual(['GET uploads/u1', 'PUT uploads/u1@4']);
  });
  await withServer({ known: false }, async (d) => {
    await send([], 'u1');
    expect(d.kept).toBe(TEXT);
    expect(d.calls.slice(0, 2)).toEqual(['GET uploads/u1', 'POST uploads']);
  });
});

test('a connection that stays away ends the upload after the retries, never an endless loop', async () => {
  await withServer({ put: () => 'cut' }, async (d) => {
    await expect(send([])).rejects.toBeInstanceOf(TypeError);
    expect(d.calls.filter((c) => c.startsWith('PUT'))).toHaveLength(NOW.length + 1);
  });
});

test('a refusal is passed on at once, and nothing is left to continue', async () => {
  await withServer({}, async () => {
    const orig = globalThis.fetch;
    globalThis.fetch = (() => Promise.resolve(new Response(JSON.stringify({ code: 'backup_no_space', user_message: '', details: { needed_bytes: 9, free_bytes: 1 } }), { status: 507 }))) as typeof fetch;
    try {
      const err = await runUpload(file()).then(() => null, (e: unknown) => e);
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).code).toBe('backup_no_space');
      expect(currentUpload()).toBeNull();
    } finally {
      globalThis.fetch = orig;
    }
  });
});

test('a confirmation that was refused in the middle keeps the upload, to be continued', async () => {
  await withServer({}, async (d) => {
    const through = globalThis.fetch;
    let closed = true;
    globalThis.fetch = ((url: string | URL, init?: RequestInit) => (closed && String(url).includes('offset=4')
      ? Promise.resolve(new Response(JSON.stringify({ code: 'step_up_required', user_message: '', details: {} }), { status: 403 }))
      : through(url, init))) as typeof fetch;
    const f = file();
    const err = await runUpload(f).then(() => null, (e: unknown) => e);
    expect((err as ApiError).code).toBe('step_up_required');
    expect(currentUpload()).toMatchObject({ id: 'u1', received: 4, going: false });
    closed = false;
    expect((await runUpload(f))?.name).toBe('upload-1.zip');
    expect(d.kept).toBe(TEXT);
    expect(d.calls.filter((c) => c === 'POST uploads')).toHaveLength(1);
  });
});

test('a confirmation that was refused at the end: the file is not sent again, only the check is asked for', async () => {
  await withServer({}, async (d) => {
    const through = globalThis.fetch;
    let closed = true;
    globalThis.fetch = ((url: string | URL, init?: RequestInit) => (closed && String(url).endsWith('/finish')
      ? Promise.resolve(new Response(JSON.stringify({ code: 'step_up_required', user_message: '', details: {} }), { status: 403 }))
      : through(url, init))) as typeof fetch;
    const f = file();
    const err = await runUpload(f).then(() => null, (e: unknown) => e);
    expect((err as ApiError).code).toBe('step_up_required');
    expect(currentUpload()).toMatchObject({ id: 'u1', received: TEXT.length, going: false });
    closed = false;
    const before = d.calls.length;
    expect((await runUpload(f))?.name).toBe('upload-1.zip');
    expect(d.calls.slice(before)).toEqual(['GET uploads/u1', 'POST uploads/u1/finish']);
  });
});

test('cancel stops the upload, tells the server, and is not an error', async () => {
  await withServer({ put: (n) => {
    if (n === 2) void cancelUpload();
    return 'ok';
  } }, async (d) => {
    expect(await runUpload(file())).toBeNull();
    expect(currentUpload()).toBeNull();
    await expect.poll(() => d.calls.includes('DELETE uploads/u1')).toBe(true);
    expect(d.calls.some((c) => c.endsWith('/finish'))).toBe(false);
  });
});

leavesNoGlobals();
