/**
 * TENANTS-MSG-2690: the residents' messages feed without its drawing - the state, the gate paths and the read mark (section-messages.ts
 * draws it). No DOM here, so the logic is tested in Node (tests/unit-tenants-messages-2690.spec.ts).
 *
 *     GET  messages                    -> { messages: ResidentMessage[], next: id | null }   (the newest page)
 *     GET  messages/before/{id}        -> the next, older page (the cursor is a path segment: the gate refuses any query string)
 *     POST messages/{id}/read          { client_request_id } -> { ok, id, read_at }
 */
import type { ResidentLang } from './section-messages-text';
import { localeOf } from './text';

export interface ResidentMessage {
  id: string;
  title: string;
  body: string;
  urgent: boolean;
  author: 'management' | 'committee';
  building: string;
  sent_at: string | null;
  read: boolean;
  read_at: string | null;
  reminded_at: string | null;
}
interface FeedPage {
  messages: ResidentMessage[];
  next: string | null;
}

/** The residents' page's call result (row PAGE api.ts `Result`), by shape. */
type Result<T> = { ok: true; value: T } | { ok: false; failure: { offline?: boolean } };
/** The part of the page's section context the feed uses (row PAGE registry.ts `SectionCtx`, by shape). */
export interface MessagesCtx {
  lang: ResidentLang;
  online: boolean;
  api: {
    get<T>(path: string): Promise<Result<T>>;
    send<T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: Record<string, unknown>): Promise<Result<T>>;
  };
  /** RESIDENT-FRAME-REDRAW-2760: who is on the page (the page's sign-in generation and device): the feed is kept for them only */
  generation?: number;
  me?: { device: { id: string } } | null;
}

export const feedPath = (before: string | null): string => (before ? `messages/before/${encodeURIComponent(before)}` : 'messages');
export const readPath = (id: string): string => `messages/${encodeURIComponent(id)}/read`;

function requestId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

/** The date of a message in the page's language (a broken or missing time reads as nothing). */
export function whenText(lang: ResidentLang, iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(localeOf(lang), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** One feed: what it shows, which message is open, and the read mark (one request id per message, so a retry is the same request). */
export class FeedState {
  items: ResidentMessage[] = [];
  next: string | null = null;
  open = '';
  error: 'offline' | 'load' | '' = '';
  loading = false;
  readFailed = '';
  private readIds = new Map<string, string>();

  /** `ctx`: the latest drawing's (RESIDENT-FRAME-REDRAW-2760: the feed outlives a drawing of home) */
  constructor(public ctx: MessagesCtx, private changed: () => void = () => {}) {}

  get unread(): number {
    return this.items.filter((m) => !m.read).length;
  }

  /** The newest page (`before` null) or the page after `before`, added under what is shown. */
  async load(before: string | null): Promise<void> {
    this.loading = true;
    this.changed();
    const r = await this.ctx.api.get<FeedPage>(feedPath(before));
    this.loading = false;
    if (r.ok) {
      const seen = new Set(before ? this.items.map((m) => m.id) : []);
      this.items = before ? [...this.items, ...r.value.messages.filter((m) => !seen.has(m.id))] : r.value.messages;
      this.next = r.value.next;
      this.error = '';
    } else this.error = r.failure.offline ? 'offline' : 'load';
    this.changed();
  }

  /** Open or close a message; opening an unread one marks it read (when online). */
  async toggle(id: string): Promise<void> {
    this.open = this.open === id ? '' : id;
    this.changed();
    const m = this.items.find((x) => x.id === id);
    if (this.open && m && !m.read && this.ctx.online) await this.markRead(m);
  }

  async markRead(m: ResidentMessage): Promise<void> {
    const rid = this.readIds.get(m.id) ?? requestId();
    this.readIds.set(m.id, rid);
    const r = await this.ctx.api.send<{ ok: boolean; read_at: string }>('POST', readPath(m.id), { client_request_id: rid });
    if (r.ok) {
      this.items = this.items.map((x) => (x.id === m.id ? { ...x, read: true, read_at: r.value.read_at, reminded_at: null } : x));
      if (this.readFailed === m.id) this.readFailed = '';
    } else this.readFailed = m.id;
    this.changed();
  }
}
