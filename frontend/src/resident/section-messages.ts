/**
 * TENANTS-MSG-2690: the residents' page's messages feed - a HOME PART of the page (CR-TENANTS-2690 section 8.2; the residents' gate routes
 * of services/tenants/gate_messages.py; the state and the paths are in section-messages-feed.ts). A resident sees only messages sent to
 * his own cards; a withdrawn message is gone at the next fetch; opening a message marks it read. The DOM is built from text nodes only -
 * no HTML string, no inline style (the gate's CSP) - with the page's own classes (`card`, `card-head`, `btn`, `hint`, `refusal`, `tag`)
 * and section-messages.css on the page's tokens.
 *
 * Registration: `MESSAGES_HOME_PART` has the shape of the residents' page's `HomePart` (row PAGE, frontend/src/resident/registry.ts:
 * id, order, feature, render(ctx) -> Node | null; order 10 = content, it replaces the page's empty home; `feature: 'messages'` = the gate
 * carries the gate_messages router). At the merge the page registers it with one line - see the merge notes of
 * docs/changes/TENANTS-MSG-2690.md.
 */
// its stylesheet section-messages.css is loaded by the page's entry (main.ts): the page's node unit run imports the sections, so a
// section module imports no .css file (RELEASE-2690-TRAIN)
import { h } from './dom';
import { registerHomePart } from './registry';
import { FeedState, whenText, type MessagesCtx, type ResidentMessage } from './section-messages-feed';
import { authorText, rm } from './section-messages-text';

type Child = Node | string | null | undefined | false;
/** The page's own DOM builder (dom.ts `h`: text nodes only, attributes of its allow list - every one used here is on it), in this file's
 * short form: tag, class, attributes, children (RESIDENT-BUNDLE-HEADROOM-2720: the file had its own copy of the builder). */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string | null, attrs: Record<string, string | boolean | null> | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  return h(tag, { class: cls ?? undefined, attrs: attrs ?? undefined }, ...children);
}

function itemOf(ctx: MessagesCtx, feed: FeedState, m: ResidentMessage): HTMLElement {
  const lang = ctx.lang;
  const opened = feed.open === m.id;
  const head = el('button', 'msg-head', { type: 'button', 'aria-expanded': opened ? 'true' : 'false', 'data-message': m.id },
    el('strong', null, null, m.title),
    el('span', 'msg-tags', null,
      m.urgent ? el('span', 'tag urgent', { 'data-urgent': true }, rm(lang, 'urgent')) : null,
      !m.read ? el('span', 'tag', { 'data-unread-tag': true }, rm(lang, m.reminded_at ? 'reminded' : 'unread')) : null));
  head.addEventListener('click', () => void feed.toggle(m.id));
  const meta = el('p', 'hint', null, [authorText(lang, m.author), m.building, whenText(lang, m.sent_at)].filter(Boolean).join(' · '));
  const body = opened && m.body ? el('p', 'msg-body', { 'data-open': m.id }, m.body) : null;
  const status = !opened ? null : m.read ? el('p', 'hint', { 'data-read': true }, rm(lang, 'read'))
    : feed.readFailed === m.id ? el('p', 'refusal', { role: 'alert', 'data-read-error': true }, rm(lang, 'readError')) : null;
  return el('li', 'msg', { 'data-unread': !m.read, 'data-item': m.id }, head, meta, body, status);
}

function draw(ctx: MessagesCtx, feed: FeedState, box: HTMLElement): void {
  const lang = ctx.lang;
  while (box.firstChild) box.removeChild(box.firstChild);
  const unread = feed.unread;
  box.appendChild(el('div', 'card-head', null, el('h2', null, null, rm(lang, 'title')),
    unread ? el('span', 'tag', { 'data-unread-count': String(unread) }, rm(lang, 'unreadCount', { n: unread })) : null));
  const error = feed.error === 'offline' ? rm(lang, 'offline') : feed.error === 'load' ? rm(lang, 'loadError') : '';
  if (!feed.items.length) {
    if (feed.loading) box.appendChild(el('p', 'hint', { 'aria-busy': 'true', 'data-state': 'loading' }, rm(lang, 'loading')));
    else if (error) {
      const retry = el('button', 'btn soft', { type: 'button', 'data-action': 'retry' }, rm(lang, 'retry'));
      retry.addEventListener('click', () => void feed.load(null));
      box.append(el('p', 'refusal', { role: 'alert', 'data-state': 'error' }, error), el('div', 'actions', null, retry));
    } else box.append(el('p', 'state', { 'data-state': 'empty' }, rm(lang, 'empty')), el('p', 'hint', null, rm(lang, 'emptyHint')));
    return;
  }
  box.appendChild(el('ul', 'msg-list', { 'data-feed': true }, ...feed.items.map((m) => itemOf(ctx, feed, m))));
  if (feed.next) {
    const more = el('button', 'btn soft', { type: 'button', 'data-action': 'older', disabled: feed.loading || !ctx.online }, rm(lang, 'older'));
    more.addEventListener('click', () => void feed.load(feed.next));
    box.appendChild(el('div', 'actions', null, more));
  }
  if (error) box.appendChild(el('p', 'refusal', { role: 'alert' }, error));
}

/** The part's drawing: a card that fetches the feed and draws itself again on every change (the page draws home anew on each visit). */
export function renderMessages(ctx: MessagesCtx): HTMLElement {
  const box = el('section', 'card messages', { 'data-card': 'messages' });
  const feed = new FeedState(ctx, () => draw(ctx, feed, box));
  feed.loading = true;
  draw(ctx, feed, box);
  void feed.load(null);
  return box;
}

/** Row PAGE's `HomePart`, by shape. */
interface MessagesHomePart {
  id: string;
  order: number;
  feature: string | null;
  render(ctx: MessagesCtx): Node | null;
}
export const MESSAGES_HOME_PART: MessagesHomePart = { id: 'messages', order: 10, feature: 'messages', render: renderMessages };

/** The registration point: the page passes its `registerHomePart` (row PAGE registry.ts) - one call at import of the page's section list. */
export function registerMessagesSection(register: (part: MessagesHomePart) => void): void {
  register(MESSAGES_HOME_PART);
}
// RELEASE-2690-TRAIN: the page's section list holds side-effect imports only (tests/unit-resident-2690.spec.ts), so the feed registers
// itself when sections.ts imports it
registerMessagesSection(registerHomePart);
