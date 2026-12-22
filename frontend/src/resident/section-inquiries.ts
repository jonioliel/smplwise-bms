/**
 * TENANTS-INBOX-2690: the residents' inquiries tab (registered through the page's section registry; feature `inquiries`, the gate router
 * module gate_inquiries). The list of my inquiries with their status ("sent", "read", "answered", "in handling · ticket N", "closed"), a
 * new inquiry (to the committee or the management, as the building allows; the apartment when the resident has more than one), the
 * conversation and a reply. Written while offline, an inquiry or a reply waits in this phone's outbox with its own request id and is sent
 * when the connection returns (inquiries-logic.ts). A browser that keeps nothing has no outbox: the text goes straight from its field,
 * and stays there until the gate has it (TRUE-RESULTS-2780). Answers are signed by the committee or the management, never by a person.
 * Attaching a photo waits for an upload door in the page's section api (the gate route exists: POST inquiries/photo). The tab draws
 * with the page's own classes (styles.css): a section's own stylesheet would need a door in the page's entry (an imported .css breaks
 * the node unit run that imports the sections).
 */
import type { Result } from './api';
import { h, icon, ICONS } from './dom';
import {
  OUTBOX_MAX, SUBJECT_MAX, TEXT_MAX, W, addresseesOf, optionKey, afterTry, authorLine, createBody, draftProblems, enqueue, freshDraft, outboxOf, requestId, say, sendBody, stateLine,
  type Conversation, type Draft, type InquiryList, type OutboxItem, type WordKey,
} from './inquiries-logic';
import { registerSection, type SectionCtx } from './registry';
import { dateText } from './text';

const LIST_KEY = 'inquiries.list';
const OUTBOX_KEY = 'inquiries.outbox';

type View = { kind: 'list' } | { kind: 'new' } | { kind: 'open'; id: string };
let view: View = { kind: 'list' };
let list: InquiryList | null = null;
let listState: 'idle' | 'loading' | 'failed' = 'idle';
let fromSaved = false;
let conversation: Conversation | null = null;
let conversationFor = '';
let draft: Draft | null = null;
let replyText = '';
let problem: WordKey | null = null;
let notice: WordKey | null = null;
let flushing = false;
let loadedAt = 0;
let owner = '';
/** A list older than this is read again when the tab is drawn (the committee may have answered meanwhile). */
const FRESH_MS = 60_000;
const RETRY_MS = 15_000;
let flushTriedAt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
/** TRUE-RESULTS-2780: what was sent straight from its field, and whether its answer is on the way. */
let direct: OutboxItem | null = null;
let sending = false;

/** RESIDENT-SAME-PERSON-2780: whom the state above is of - the page's generation and the device: another person, also one who signed in
 * without a sign-out here, starts with none of it. */
const ownerOf = (ctx: SectionCtx): string => `${ctx.generation}:${ctx.me.device.id}`;
/** Every answer asks this first: a late one of the previous person changes nothing - not the memory, not what is saved, not the screen. */
const live = (ctx: SectionCtx): boolean => ownerOf(ctx) === owner;

/** Another person on this page: nothing of the previous one stays in memory. */
function forgetIfOther(ctx: SectionCtx): void {
  if (live(ctx)) return;
  owner = ownerOf(ctx);
  view = { kind: 'list' };
  list = null;
  listState = 'idle';
  fromSaved = false;
  conversation = null;
  conversationFor = '';
  draft = null;
  replyText = '';
  problem = null;
  notice = null;
  loadedAt = flushTriedAt = 0;
  flushing = sending = false;
  direct = null;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
}

function loadList(ctx: SectionCtx): void {
  if (listState === 'loading') return;
  listState = 'loading';
  loadedAt = Date.now(); // the time of the try: a failing gate is not asked again on every redraw
  void ctx.api.get<InquiryList>('inquiries').then((r) => {
    if (!live(ctx)) return;
    if (r.ok) {
      list = r.value;
      fromSaved = false;
      listState = 'idle';
      ctx.saved.write(LIST_KEY, r.value);
    } else {
      const copy = ctx.saved.read<InquiryList>(LIST_KEY);
      if (copy) {
        list = copy;
        fromSaved = true;
        listState = 'idle';
      } else listState = 'failed';
    }
    ctx.rerender();
  });
}

function loadConversation(ctx: SectionCtx, id: string): void {
  // RESIDENT-FRAME-REDRAW-2760: the conversation on the screen stays while it is read again (the reply box keeps its focus and text)
  if (conversationFor !== id) conversation = null;
  conversationFor = id;
  void ctx.api.get<Conversation>(`inquiries/${id}`).then((r) => {
    if (!live(ctx) || conversationFor !== id) return;
    if (r.ok) {
      conversation = r.value;
      if (list) list = { ...list, inquiries: list.inquiries.map((q) => (q.id === id ? { ...q, unread: false } : q)) };
    } else {
      notice = r.failure.offline ? 'offlineCopy' : 'loadFailed';
      view = { kind: 'list' };
    }
    ctx.rerender();
  });
}

/** Sends what waits in the outbox, one item at a time, while the connection lasts. A redraw tries again at most every RETRY_MS (a
 * gate that keeps failing is not asked on every redraw); a new item tries at once. */
function flush(ctx: SectionCtx, now = false): void {
  if (!live(ctx) || flushing || !ctx.online) return;
  if (!now && Date.now() - flushTriedAt < RETRY_MS) return;
  const box = outboxOf(ctx.saved.read(OUTBOX_KEY));
  if (!box.length) return;
  flushing = true;
  flushTriedAt = Date.now();
  const next = (items: OutboxItem[]): void => {
    const item = items[0];
    if (!item) {
      flushing = false;
      loadList(ctx);
      if (view.kind === 'open') loadConversation(ctx, view.id);
      return;
    }
    void ctx.api.send<unknown>('POST', item.path, sendBody(item)).then((r: Result<unknown>) => {
      if (!live(ctx)) return;
      const verdict = afterTry(r.ok ? { ok: true } : { ok: false, status: r.failure.status, offline: r.failure.offline });
      if (verdict === 'keep') {
        flushing = false;
        if (!retryTimer) retryTimer = setTimeout(() => { retryTimer = null; ctx.rerender(); }, RETRY_MS + 250); // the next try draws itself
        ctx.rerender();
        return;
      }
      if (!r.ok) notice = 'failed';
      const rest = outboxOf(ctx.saved.read(OUTBOX_KEY)).filter((x) => x.id !== item.id);
      ctx.saved.write(OUTBOX_KEY, rest);
      next(rest);
    });
  };
  next(box);
}

/** TRUE-RESULTS-2780: the browser did not keep the item. It is sent from its field, which keeps the text until the gate has it; the same
 * text sent again carries the same request id (an answer may have been lost on the way). */
function sendNow(ctx: SectionCtx, item: OutboxItem, done: () => void): void {
  const at = view;
  const text = (x: OutboxItem | null): string => JSON.stringify([x?.path, x?.body]);
  if (text(direct) !== text(item)) direct = item;
  sending = true;
  void ctx.api.send<unknown>('POST', item.path, sendBody(direct!)).then((r) => {
    if (!live(ctx)) return;
    sending = false;
    if (r.ok) {
      direct = null;
      if (view === at) done();
      loadList(ctx);
      if (view.kind === 'open') loadConversation(ctx, view.id);
    } else if (view === at) problem = 'notSent';
    else notice = 'failed';
    ctx.rerender();
  });
  ctx.rerender();
}

/** A write: it joins the outbox first (so a lost answer never loses it), then the outbox is sent. */
function submit(ctx: SectionCtx, item: OutboxItem, done: () => void): void {
  if (sending) return;
  const box = enqueue(outboxOf(ctx.saved.read(OUTBOX_KEY)), item);
  if (!box) {
    problem = 'outboxFull';
    ctx.rerender();
    return;
  }
  ctx.saved.write(OUTBOX_KEY, box);
  problem = null;
  notice = null;
  if (!outboxOf(ctx.saved.read(OUTBOX_KEY)).some((x) => x.id === item.id)) return sendNow(ctx, item, done);
  if (!ctx.online) notice = 'queued';
  done();
  ctx.rerender();
  flush(ctx, true);
}

// ---------------------------------------------------------------- drawing

function field(label: string, control: HTMLElement, problemKey: WordKey | undefined, ctx: SectionCtx): HTMLElement {
  return h('label', { class: 'stack' }, h('span', { class: 'label' }, label), control,
    problemKey ? h('span', { class: 'refusal', attrs: { role: 'alert' } }, say(ctx.lang, problemKey)) : null);
}

function header(ctx: SectionCtx, title: string, withBack: boolean): HTMLElement {
  return h('div', { class: 'stack' },
    withBack ? h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'inquiries-back' }, on: { click: () => { view = { kind: 'list' }; problem = null; ctx.rerender(); } } },
      say(ctx.lang, 'back')) : null,
    h('h2', { class: 'section-title' }, title));
}

function noteLine(ctx: SectionCtx): HTMLElement | null {
  if (!notice) return null;
  return h('p', { class: notice === 'failed' || notice === 'loadFailed' ? 'refusal' : 'note', attrs: { role: 'status', 'data-role': 'inquiries-note' } }, say(ctx.lang, notice));
}

function listView(ctx: SectionCtx): HTMLElement {
  const box = outboxOf(ctx.saved.read(OUTBOX_KEY));
  const root = h('div', { class: 'section', attrs: { 'data-section': 'inquiries' } }, header(ctx, say(ctx.lang, 'title'), false), noteLine(ctx));
  const canWrite = !!list && list.options.some((o) => o.to.length > 0);
  root.append(h('button', { class: 'btn', attrs: { type: 'button', 'data-action': 'inquiry-new', disabled: !list || !canWrite || box.length >= OUTBOX_MAX },
    on: { click: () => { draft = freshDraft(list); problem = null; notice = null; view = { kind: 'new' }; ctx.rerender(); } } }, say(ctx.lang, 'newInquiry')));
  if (list && !canWrite) root.append(h('p', { class: 'hint' }, say(ctx.lang, 'noAddressee')));
  if (fromSaved) root.append(h('p', { class: 'hint', attrs: { 'data-role': 'inquiries-saved' } }, say(ctx.lang, 'offlineCopy')));
  if (listState === 'failed' && !list) root.append(h('p', { class: 'refusal', attrs: { role: 'alert' } }, say(ctx.lang, 'loadFailed')));
  const items = h('ul', { class: 'devices' });
  for (const p of box) {
    items.append(h('li', { class: 'device', attrs: { 'data-outbox': p.id, 'data-key': p.id } },
      h('div', { class: 'device-head' }, h('b', { class: 'grow' }, p.subject ?? say(ctx.lang, 'reply')), h('span', { class: 'tag warn' }, say(ctx.lang, 'waiting')))));
  }
  for (const q of list?.inquiries ?? []) {
    const open = (): void => { view = { kind: 'open', id: q.id }; replyText = ''; problem = null; notice = null; loadConversation(ctx, q.id); ctx.rerender(); };
    items.append(h('li', { class: 'device', attrs: { 'data-inquiry': q.id, 'data-state': q.state, 'data-unread': q.unread ? 'true' : null, 'data-key': q.id } },
      h('div', { class: 'device-head' },
        h('div', { class: 'grow' }, h('b', null, q.subject),
          h('span', null, say(ctx.lang, `to.${q.to}` as WordKey), ' · ', dateText(ctx.lang, q.updated_at, true), q.unread ? ` · ${say(ctx.lang, 'unread')}` : '')),
        h('span', { class: `tag${q.state === 'answered' || q.unread ? ' ok' : q.state === 'in_handling' ? ' warn' : ''}` }, stateLine(ctx.lang, q))),
      h('button', { class: 'btn soft', attrs: { type: 'button', 'data-action': 'inquiry-open' }, on: { click: open } }, say(ctx.lang, 'openInquiry'))));
  }
  if (items.childElementCount) root.append(items);
  else if (list) root.append(h('div', { class: 'empty', attrs: { 'data-role': 'inquiries-empty' } }, icon(ICONS.inbox), h('h2', null, say(ctx.lang, 'empty')), h('p', null, say(ctx.lang, 'emptyHint'))));
  return root;
}

function newView(ctx: SectionCtx): HTMLElement {
  const d = draft ?? (draft = freshDraft(list));
  const shown: ReturnType<typeof draftProblems> = problem === 'subjectMissing' ? draftProblems(d, list) : {};
  const root = h('div', { class: 'section', attrs: { 'data-section': 'inquiries', 'data-view': 'new' } }, header(ctx, say(ctx.lang, 'newInquiry'), true));
  const form = h('form', { class: 'stack', attrs: { novalidate: true }, on: { submit: (e) => {
    e.preventDefault();
    if (Object.keys(draftProblems(d, list)).length) {
      problem = 'subjectMissing';
      ctx.rerender();
      return;
    }
    const item: OutboxItem = { id: requestId(), kind: 'create', path: 'inquiries', body: createBody(d, list), at: new Date().toISOString(), subject: d.subject.trim() };
    submit(ctx, item, () => { draft = null; view = { kind: 'list' }; });
  } } });
  if ((list?.options.length ?? 0) > 1) {
    // TENANTS-MULTI-UNIT: one choice per unit of the person (the card and the unit)
    const sel = h('select', { class: 'field', attrs: { 'data-field': 'card' }, on: { change: (e) => {
      const o = list?.options.find((x) => optionKey(x) === (e.target as HTMLSelectElement).value);
      d.card_id = o?.card_id ?? ''; d.unit_id = o?.unit_id; d.to = addresseesOf(list, d.card_id)[0] ?? ''; ctx.rerender(); } } },
      ...(list?.options ?? []).map((o) => h('option', { attrs: { value: optionKey(o), selected: optionKey(o) === optionKey(d) } }, `${o.building} · ${o.unit}`)));
    form.append(field(say(ctx.lang, 'card'), sel, shown.card_id, ctx));
  }
  const tos = addresseesOf(list, d.card_id);
  const seg = h('div', { class: 'seg wide', attrs: { role: 'group', 'aria-label': say(ctx.lang, 'to') } },
    ...tos.map((to) => h('button', { class: 'seg-btn', attrs: { type: 'button', 'aria-pressed': d.to === to ? 'true' : 'false', 'data-to': to },
      on: { click: () => { d.to = to; ctx.rerender(); } } }, say(ctx.lang, `to.${to}` as WordKey))));
  form.append(h('div', { class: 'stack' }, h('span', { class: 'label' }, say(ctx.lang, 'to')), seg, shown.to ? h('span', { class: 'refusal', attrs: { role: 'alert' } }, say(ctx.lang, shown.to)) : null));
  const subject = h('input', { class: 'field', attrs: { type: 'text', readonly: sending, maxlength: SUBJECT_MAX, autocomplete: 'off', 'data-field': 'subject' }, on: { input: (e) => { d.subject = (e.target as HTMLInputElement).value; } } });
  subject.value = d.subject;
  form.append(field(say(ctx.lang, 'subject'), subject, shown.subject, ctx));
  const body = h('textarea', { class: 'field', attrs: { rows: 5, readonly: sending, maxlength: TEXT_MAX, 'data-field': 'text' }, on: { input: (e) => { d.text = (e.target as HTMLTextAreaElement).value; } } });
  body.value = d.text;
  form.append(field(say(ctx.lang, 'text'), body, shown.text, ctx));
  if (problem && problem !== 'subjectMissing') form.append(h('p', { class: 'refusal', attrs: { role: 'alert' } }, say(ctx.lang, problem)));
  form.append(h('button', { class: 'btn', attrs: { type: 'submit', 'data-action': 'inquiry-send', disabled: sending } }, say(ctx.lang, 'send')));
  root.append(form);
  return root;
}

function openView(ctx: SectionCtx, id: string): HTMLElement {
  const row = conversation?.inquiry ?? list?.inquiries.find((q) => q.id === id) ?? null;
  const root = h('div', { class: 'section', attrs: { 'data-section': 'inquiries', 'data-view': 'open' } }, header(ctx, row?.subject ?? say(ctx.lang, 'title'), true));
  if (row) root.append(h('p', { class: 'lead', attrs: { 'data-role': 'inquiry-state', 'data-state': row.state } }, say(ctx.lang, `to.${row.to}` as WordKey), ' · ', stateLine(ctx.lang, row)));
  root.append(noteLine(ctx) ?? '');
  if (!conversation) {
    root.append(h('p', { class: 'hint' }, ctx.online ? '…' : say(ctx.lang, 'offlineCopy')));
    return root;
  }
  const msgs = h('ol', { class: 'devices', attrs: { 'data-role': 'conversation' } });
  for (const m of conversation.messages) {
    msgs.append(h('li', { class: m.author === 'resident' ? 'device' : 'card', attrs: { 'data-author': m.author } },
      h('span', { class: 'label' }, authorLine(ctx.lang, m.author), ' · ', dateText(ctx.lang, m.at, true)),
      h('p', null, m.text),
      m.photo ? h('span', { class: 'hint' }, say(ctx.lang, 'photo')) : null));
  }
  for (const p of outboxOf(ctx.saved.read(OUTBOX_KEY)).filter((x) => x.inquiry === id)) {
    msgs.append(h('li', { class: 'device', attrs: { 'data-outbox': p.id } }, h('span', { class: 'tag warn' }, say(ctx.lang, 'waiting')), h('p', null, String(p.body.text ?? ''))));
  }
  root.append(msgs);
  if (conversation.inquiry.state === 'closed') {
    root.append(h('p', { class: 'hint', attrs: { 'data-role': 'inquiry-closed' } }, say(ctx.lang, 'closedNote')));
    return root;
  }
  const form = h('form', { class: 'stack', attrs: { novalidate: true }, on: { submit: (e) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text) {
      problem = 'textMissing';
      ctx.rerender();
      return;
    }
    const item: OutboxItem = { id: requestId(), kind: 'reply', path: `inquiries/${id}/reply`, body: { text }, at: new Date().toISOString(), inquiry: id };
    submit(ctx, item, () => { replyText = ''; });
  } } });
  const body = h('textarea', { class: 'field', attrs: { rows: 3, readonly: sending, maxlength: TEXT_MAX, 'data-field': 'reply' }, on: { input: (e) => { replyText = (e.target as HTMLTextAreaElement).value; } } });
  body.value = replyText;
  form.append(field(say(ctx.lang, 'reply'), body, problem ?? undefined, ctx));
  form.append(h('button', { class: 'btn', attrs: { type: 'submit', 'data-action': 'inquiry-reply', disabled: sending } }, say(ctx.lang, 'send')));
  root.append(form);
  return root;
}

registerSection({
  id: 'inquiries',
  order: 30,
  feature: 'inquiries',
  label: W.tab,
  icon: ICONS.chat,
  render: (ctx) => {
    forgetIfOther(ctx);
    if (ctx.online) flush(ctx);
    if (!list && listState === 'idle') {
      const copy = ctx.saved.read<InquiryList>(LIST_KEY);
      if (copy) {
        list = copy;
        fromSaved = !ctx.online;
      }
    }
    if (ctx.online && listState !== 'loading' && !flushing && Date.now() - loadedAt > FRESH_MS) loadList(ctx);
    if (view.kind === 'new') return newView(ctx);
    if (view.kind === 'open') return openView(ctx, view.id);
    return listView(ctx);
  },
});
