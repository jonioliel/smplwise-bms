import { test, expect } from '@playwright/test';
import { conversationApi } from '../src/api/tickets-conversation';
import { session } from '../src/api/session';
import { messagesApi } from '../src/api/tickets-messages';
import { ticketsRfqApi } from '../src/api/tickets-rfq';
import { draftOf, inputOf, newDraft } from '../src/notices/model';
import { resendNotice, type Notice } from '../src/api/notices';
import { leavesNoGlobals } from './helpers/page-globals';

// SEND-ONCE-2820: the answer of a send was lost and the person pressed again. The second press carries the first one's id, so the server
// (smplwise_vms/backend/tests/test_send_once_2820.py) answers with the message that left instead of sending another. Each test runs
// the screens' own calls over a fake network; all of them fail on release/2800-all (no id was sent).
//   npx playwright test -c playwright.unit.config.ts tests/unit-send-once-2820.spec.ts

type Answer = 'lost' | number;
interface Sent { path: string; body: Record<string, unknown> }

async function overFakeNetwork(answers: Answer[], run: () => Promise<void>): Promise<Sent[]> {
  const g = globalThis as { document?: unknown; fetch: typeof fetch };
  const was = { fetch: g.fetch, document: g.document, mode: session.mode };
  session.mode = 'api';
  const sent: Sent[] = [];
  g.document = { baseURI: 'http://h/app/' };
  g.fetch = (async (url: string | URL, init?: RequestInit) => {
    sent.push({ path: new URL(String(url)).pathname.replace('/app/api/v1/', ''), body: JSON.parse(String(init?.body ?? '{}')) });
    const a = answers.shift() ?? 200;
    if (a === 'lost') throw new TypeError('Failed to fetch');
    return new Response(a === 502 ? '<html>' : JSON.stringify(a < 400 ? {} : { code: 'refused', user_message: 'x' }), { status: a });
  }) as typeof fetch;
  try {
    await run();
  } finally {
    g.fetch = was.fetch;
    session.mode = was.mode;
    if (was.document === undefined) delete g.document;
    else g.document = was.document;
  }
  return sent;
}

const press = (fn: () => Promise<unknown>) => fn().then(() => 'ok', () => 'failed');
const ids = (sent: Sent[]) => sent.map((s) => s.body.client_request_id as string);
const OK_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{7,63}$/;

const SENDS: [string, string, () => Promise<unknown>][] = [
  ['a message to the vendor', 'tickets/t1/vendor-message', () => conversationApi().vendorMessage('t1', 'שלום')],
  ['a forwarded note', 'tickets/t1/notes/7/forward', () => conversationApi().forwardNote('t1', '7', 'שלום')],
  ['"send update"', 'tickets/t1/send-update', () => messagesApi().sendUpdate('t1', 4)],
  ['the link again', 'tickets/t1/link/resend', () => messagesApi().resendLink('t1', 4)],
  ['a published notice again', 'notices/n1/resend', () => resendNotice('n1', 'r7')],
  ['a message in a price request', 'tickets/rfqs/r1/vendors/v1/messages', () => ticketsRfqApi().writeMessage('r1', 'v1', 'שלום', true)],
];

for (const [name, path, send] of SENDS) {
  test(`${name}: pressed again after a lost answer it is the same request, and after an answer a new one`, async () => {
    const sent = await overFakeNetwork(['lost', 502, 200, 200], async () => {
      expect([await press(send), await press(send), await press(send), await press(send)]).toEqual(['failed', 'failed', 'ok', 'ok']);
    });
    expect(sent.map((s) => s.path)).toEqual([path, path, path, path]);
    const [a, b, c, d] = ids(sent);
    for (const id of [a, d]) expect(id).toMatch(OK_ID);
    expect([b, c]).toEqual([a, a]);
    expect(d).not.toBe(a);
  });
}

test('other words, or a ticket edited since, are a new message; a refusal ends the first one', async () => {
  const c = { vendorMessage: (t: string, text: string) => conversationApi().vendorMessage(t, text) }; // asked for at the press: the demo answers outside the fake network
  const words = ids(await overFakeNetwork(['lost', 200], async () => { await press(() => c.vendorMessage('t2', 'א')); await press(() => c.vendorMessage('t2', 'ב')); }));
  expect(words[0]).not.toBe(words[1]);
  const edited = ids(await overFakeNetwork(['lost', 200], async () => { await press(() => messagesApi().sendUpdate('t2', 4)); await press(() => messagesApi().sendUpdate('t2', 5)); }));
  expect(edited[0]).not.toBe(edited[1]);
  const notice = await overFakeNetwork(['lost', 200], async () => { await press(() => resendNotice('n2', 'r1')); await press(() => resendNotice('n2', 'r2')); });
  expect(ids(notice)[0]).not.toBe(ids(notice)[1]);
  expect(notice.map((s) => s.body.revision)).toEqual(['r1', 'r2']);
  const refused = ids(await overFakeNetwork([409, 200], async () => { await press(() => c.vendorMessage('t2', 'א')); await press(() => c.vendorMessage('t2', 'א')); }));
  expect(refused[0]).not.toBe(refused[1]);
});

/** Two presses of `fn` with a lost answer in between, `minutes` apart: whether the second is the same request. */
async function sameAfter(minutes: number, fn: () => Promise<unknown>): Promise<boolean> {
  const real = Date.now;
  let at = real();
  Date.now = () => at;
  try {
    const [a, b] = ids(await overFakeNetwork(['lost', 200], async () => { await press(fn); at += minutes * 60_000; await press(fn); }));
    return a === b;
  } finally {
    Date.now = real;
  }
}

test('a press without words is the same one for a few minutes only: hours later somebody means to send again', async () => {
  for (const fn of [() => messagesApi().resendLink('t5', 4), () => messagesApi().sendUpdate('t5', 4), () => resendNotice('n5', 'r1')]) {
    expect(await sameAfter(4, fn)).toBe(true);
    expect(await sameAfter(6, fn)).toBe(false);
  }
  expect(await sameAfter(300, () => conversationApi().vendorMessage('t5', 'שלום'))).toBe(true); // the words themselves say it is the same message
});

test('a lost answer on one ticket is remembered while another ticket is written to', async () => {
  const c = { vendorMessage: (t: string, text: string) => conversationApi().vendorMessage(t, text) }; // asked for at the press: the demo answers outside the fake network
  const sent = await overFakeNetwork(['lost', 200, 200], async () => {
    for (const t of ['t3', 't4', 't3']) await press(() => c.vendorMessage(t, 'שלום'));
  });
  expect(ids(sent)[2]).toBe(ids(sent)[0]);
  expect(ids(sent)[1]).not.toBe(ids(sent)[0]);
});

test('a new notice has one id for as long as its dialog is open, another dialog has another, and an edited notice sends none', () => {
  const d = newDraft(new Date('2026-12-25T08:00:00Z'), 7, 'info');
  const id = inputOf(d).client_request_id;
  expect(id).toMatch(OK_ID);
  expect(inputOf({ ...d, title: 'הפסקת מים', push: true }).client_request_id).toBe(id);
  expect(inputOf(newDraft(new Date('2026-12-25T08:00:00Z'), 7, 'info')).client_request_id).not.toBe(id);
  const stored = { id: 'n1', title: 'א', body: '', severity: 'info', pinned: false, starts_at: '2026-12-25T08:00:00Z', ends_at: null, boards: [], audience: { everyone: true }, status: 'draft' } as unknown as Notice;
  expect('client_request_id' in inputOf(draftOf(stored))).toBe(false);
});

leavesNoGlobals();
