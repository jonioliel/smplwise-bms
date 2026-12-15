/**
 * EVIDENCE-LINK-2680: the evidence page - a lazy chunk (`evidence-page-*`), fetched only for a `#e.<token>` link (main.ts). An
 * investigation file handed over by a temporary, protected link (docs/changes/EVIDENCE-LINK-2680.md):
 *   - closed: the access code (8 digits, single use, one device) and the name the recipient states; or why the code no longer works;
 *   - open: the title and message, the files with their SHA-256 and downloads left, the whole signed package first;
 *   - a download comes in parts, each hashed as it arrives (evidence-logic Sha256); the whole is compared with the registered value, the
 *     result is reported (receipt), and only a matching file is saved - as an opaque octet-stream blob under the server's checked name;
 *   - "check a file": a file already saved is hashed in the browser and compared with the package; nothing is sent.
 * The token and the session stay in memory only (never storage, never the address bar - main.ts already replaced it) and travel in the
 * `X-Ticket-Token` / `X-Ticket-Session` headers; no cookie (`credentials: 'omit'`), nothing cached, a redirect is an error. 404 is always
 * the page's own "unavailable" screen (unknown, expired, withdrawn, switched off - the server never says which).
 */
import cssUrl from './evidence-page.css?url';
import { withBase } from '../base';
import { brandMark } from '../brand';
import { h, icon, img } from '../dom';
import { LANG_SELF, isLang, LANGS, RTL, type Lang } from '../strings';
import { applyMode, resolveMode, saveServerMode, storedChoice } from '../theme';
import { cleanCode, cleanName, hexOrNull, outcomeOf, pageOf, safeName, Sha256, sizeText, type Outcome } from './evidence-logic';
import { et, type EvidenceKey } from './evidence-text';

interface EvidenceHost {
  root: HTMLElement;
  token: string;
  lang: Lang;
  setLang(lang: Lang): void;
  unavailable(): void;
}

type Theme = 'light' | 'dark' | 'auto';
interface Brand { organization?: string; logo?: string | null; theme?: Theme }
interface FileRow { file: number; kind: string; name: string; media_type: string; camera: string | null; from_at: string | null; to_at: string | null; size: number; sha256: string; left: number }
interface OpenView extends Brand { state: 'open'; title: string; message: string; name: string; created_at: string; expires_at: string; zone: string; sha256: string; key_id: string; files: FileRow[] }
interface Started { transfer: string; position: number; name: string; media_type: string; size: number; sha256: string; part_bytes: number; parts: number; left: number }
type FileState = 'idle' | 'downloading' | 'checking' | 'match' | 'mismatch' | 'usedUp' | 'spent' | 'stopped' | 'error' | 'offline';
interface FileRun { state: FileState; pct: number; blob: string | null; media: string; viewing: boolean }

const FILES_PAGE = 6; // files per page: the page never grows past one screen of files
const BUSY_TRIES = 20; // a part refused for room (429 busy) is asked again after the server's pause, this many times at most
const PATH = { look: '/t/api/evidence', open: '/t/api/evidence/open', start: '/t/api/evidence/start', part: '/t/api/evidence/part',
  receipt: '/t/api/evidence/receipt', leave: '/t/api/evidence/leave' } as const;

interface Answer { status: number; code: string | null; data: Record<string, unknown> | null; bytes: ArrayBuffer | null }

async function call(token: string, session: string | null, route: string, body?: unknown, binary = false): Promise<Answer> {
  const headers: Record<string, string> = { Accept: binary ? 'application/octet-stream' : 'application/json', 'X-Ticket-Token': token };
  if (session) headers['X-Ticket-Session'] = session;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    const res = await fetch(withBase(route), { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
    if (res.status === 200 && binary) return { status: 200, code: null, data: null, bytes: await res.arrayBuffer() };
    let data: Record<string, unknown> | null = null;
    try {
      const got: unknown = await res.json();
      data = got && typeof got === 'object' ? (got as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    return { status: res.status, code: typeof data?.code === 'string' ? data.code : null, data, bytes: null };
  } catch {
    return { status: 0, code: null, data: null, bytes: null };
  }
}

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

class Evidence {
  private lang: Lang;
  private brand: Brand = {};
  private phase: 'loading' | 'code' | 'open' | 'finished' | 'message' = 'loading';
  private closed: 'code' | 'used' | 'blocked' = 'code';
  private session: string | null = null; // memory only: a reload ends access on this device (the code is single use)
  private view: OpenView | null = null;
  private runs = new Map<number, FileRun>();
  private message: EvidenceKey | null = null;
  private left = 0;
  private busy = false;
  private codeRaw = '';
  private nameRaw = '';
  private page = 1;
  private checked: { state: 'checking' | 'match' | 'none'; name: string } | null = null;
  private checkOpen = false; // the page is rebuilt on every part: the open section and a playing clip must survive it
  private videos = new Map<string, HTMLVideoElement>();

  constructor(private host: EvidenceHost) {
    this.lang = host.lang;
  }

  async start(): Promise<void> {
    if (!document.querySelector('link[data-evidence-css]')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.setAttribute('href', cssUrl); // a file of this page's own origin (CSP style-src 'self')
      css.setAttribute('data-evidence-css', '');
      document.head.appendChild(css);
    }
    this.render();
    await this.load();
  }

  private t(key: EvidenceKey, vars: Record<string, string> = {}): string {
    return et(this.lang, key, vars);
  }

  private takeBrand(d: Record<string, unknown>): void {
    this.brand = { organization: typeof d.organization === 'string' ? d.organization : '', logo: typeof d.logo === 'string' ? d.logo : null,
      theme: d.theme === 'dark' || d.theme === 'auto' || d.theme === 'light' ? d.theme : undefined };
    if (this.brand.theme) saveServerMode(this.brand.theme);
    applyMode(resolveMode(storedChoice(), this.brand.theme ?? null));
  }

  /** A refusal the page shows in place (429 / offline keep it); 404 ends on the unavailable screen. */
  private failed(o: Outcome): boolean {
    if (o === 'unavailable') {
      this.forget();
      this.host.unavailable();
      return true;
    }
    if (o === 'session') {
      this.forget();
      this.phase = 'code';
      this.closed = 'code';
      this.message = 'session';
      this.render();
      return true;
    }
    return false;
  }

  private async load(): Promise<void> {
    const a = await call(this.host.token, this.session, PATH.look);
    const o = outcomeOf(a.status, a.code);
    if (o !== 'ok' || !a.data) {
      if (this.failed(o)) return;
      this.message = o === 'rateLimited' ? 'rateLimited' : o === 'offline' ? 'offline' : 'error';
      if (this.phase === 'loading') this.phase = 'message';
      this.render();
      return;
    }
    this.takeBrand(a.data);
    if (a.data.state === 'open' && this.session) {
      this.view = a.data as unknown as OpenView;
      this.phase = 'open';
    } else {
      this.session = null;
      this.view = null;
      this.phase = 'code';
      this.closed = a.data.state === 'used' ? 'used' : a.data.state === 'blocked' ? 'blocked' : 'code';
    }
    this.render();
  }

  private async unlock(): Promise<void> {
    if (this.busy) return;
    const code = cleanCode(this.codeRaw);
    const name = cleanName(this.nameRaw);
    if (!code || !name) {
      this.message = !code ? 'badCode' : 'badName';
      this.render();
      return;
    }
    this.busy = true;
    this.message = null;
    this.render();
    const a = await call(this.host.token, null, PATH.open, { code, name });
    this.busy = false;
    const o = outcomeOf(a.status, a.code);
    if (o === 'ok' && typeof a.data?.session === 'string' && /^[A-Za-z0-9_-]{43}$/.test(a.data.session)) {
      this.session = a.data.session;
      this.codeRaw = '';
      await this.load();
      return;
    }
    if (this.failed(o)) return;
    if (o === 'wrong') {
      this.left = typeof a.data?.attempts_left === 'number' ? a.data.attempts_left : 0;
      this.codeRaw = '';
      this.message = 'wrong';
    } else if (o === 'blocked' || o === 'used') {
      this.closed = o;
      this.message = null;
    } else if (o === 'invalid') {
      this.message = 'badName';
    } else {
      this.message = o === 'rateLimited' ? 'rateLimited' : o === 'offline' ? 'offline' : 'error';
    }
    this.render();
  }

  private run(file: number): FileRun {
    return this.runs.get(file) ?? { state: 'idle', pct: 0, blob: null, media: '', viewing: false };
  }

  private set(file: number, patch: Partial<FileRun>): void {
    this.runs.set(file, { ...this.run(file), ...patch });
    this.render();
  }

  private stateOf(o: Outcome): FileState {
    if (o === 'usedUp') return 'usedUp';
    if (o === 'spent') return 'spent';
    if (o === 'offline') return 'offline';
    return 'error';
  }

  private async download(f: FileRow): Promise<void> {
    const token = this.host.token;
    const session = this.session;
    if (!session || this.run(f.file).state === 'downloading' || this.run(f.file).state === 'checking') return;
    const old = this.run(f.file).blob;
    if (old) {
      URL.revokeObjectURL(old);
      this.videos.delete(old);
    }
    this.set(f.file, { state: 'downloading', pct: 0, blob: null, viewing: false });
    const s = await call(token, session, PATH.start, { file: f.file });
    let o = outcomeOf(s.status, s.code);
    if (o !== 'ok' || !s.data) {
      if (o === 'unavailable') return this.stopped(f.file);
      if (this.failed(o)) return;
      if (o === 'usedUp') this.markLeft(f.file, 0);
      return this.set(f.file, { state: this.stateOf(o) });
    }
    const st = s.data as unknown as Started;
    const want = hexOrNull(st.sha256);
    this.markLeft(f.file, Math.max(0, Number(st.left) || 0));
    const hash = new Sha256();
    const parts: ArrayBuffer[] = [];
    for (let i = 0; i < st.parts; i++) {
      let p: Answer | null = null;
      for (let tries = 0; tries < BUSY_TRIES; tries++) {
        p = await call(token, session, PATH.part, { transfer: st.transfer, part: i }, true);
        o = outcomeOf(p.status, p.code);
        if (o !== 'busy') break;
        const wait = typeof p.data?.retry_after_s === 'number' ? p.data.retry_after_s : 1;
        await pause(Math.min(10, Math.max(1, wait)) * 1000);
      }
      if (!p || o !== 'ok' || !p.bytes) {
        if (o === 'unavailable') return this.stopped(f.file);
        if (this.failed(o)) return;
        return this.set(f.file, { state: o === 'busy' ? 'error' : this.stateOf(o) });
      }
      hash.update(new Uint8Array(p.bytes));
      parts.push(p.bytes);
      this.set(f.file, { pct: Math.floor(((i + 1) * 100) / Math.max(1, st.parts)) });
    }
    this.set(f.file, { state: 'checking', pct: 100 });
    const got = hash.hex();
    const match = want !== null && got === want && got === hexOrNull(f.sha256);
    await call(token, session, PATH.receipt, { transfer: st.transfer, match }); // the sender's log records the result; the page goes on either way
    if (!match) return this.set(f.file, { state: 'mismatch' });
    // an opaque download whatever the file is: a blob that a WebView ignoring `download` navigates to is never rendered on this origin
    const blob = new Blob(parts, { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url); // a blob: URL of this page - never an address the server or a message gave
    a.setAttribute('download', safeName(st.name, f.kind));
    a.setAttribute('rel', 'noopener');
    document.body.appendChild(a);
    a.click();
    a.remove();
    const viewable = f.kind === 'clip' || f.kind === 'snapshot';
    if (viewable) {
      const typed = URL.createObjectURL(new Blob(parts, { type: f.kind === 'clip' ? 'video/mp4' : 'image/jpeg' })); // shown only in <video> / <img>
      this.set(f.file, { state: 'match', blob: typed, media: f.kind });
    } else {
      this.set(f.file, { state: 'match' });
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  private markLeft(file: number, left: number): void {
    if (!this.view) return;
    this.view = { ...this.view, files: this.view.files.map((x) => (x.file === file ? { ...x, left } : x)) };
  }

  private stopped(file: number): void {
    this.set(file, { state: 'stopped' });
  }

  private async check(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.view) return;
    this.checked = { state: 'checking', name: '' };
    this.render();
    const hash = new Sha256();
    try {
      const reader = file.stream().getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) hash.update(value);
      }
    } catch {
      this.checked = null;
      this.message = 'error';
      this.render();
      return;
    }
    const got = hash.hex();
    const found = got === this.view.sha256 ? { name: this.t('whole') } : this.view.files.find((x) => hexOrNull(x.sha256) === got);
    this.checked = found ? { state: 'match', name: 'kind' in found ? this.fileName(found) : found.name } : { state: 'none', name: '' };
    this.render();
  }

  private async finish(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.render();
    const a = await call(this.host.token, this.session, PATH.leave, {});
    this.busy = false;
    const o = outcomeOf(a.status, a.code);
    if (o !== 'ok' && o !== 'unavailable' && o !== 'session') {
      this.message = o === 'offline' ? 'offline' : o === 'rateLimited' ? 'rateLimited' : 'error';
      this.render();
      return;
    }
    this.forget();
    this.phase = 'finished';
    this.render();
  }

  private forget(): void {
    this.session = null;
    this.view = null;
    for (const r of this.runs.values()) if (r.blob) URL.revokeObjectURL(r.blob);
    this.runs.clear();
    this.videos.clear();
    this.checked = null;
  }

  private when(iso: string | null | undefined): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(this.lang === 'he' ? 'he-IL' : this.lang, { dateStyle: 'short', timeStyle: 'short', timeZone: this.view?.zone || undefined }).format(d);
    } catch {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  private fileName(f: FileRow): string {
    if (f.kind === 'package') return this.t('whole');
    const kind = f.kind === 'clip' ? this.t('kClip') : f.kind === 'snapshot' ? this.t('kSnapshot') : this.t('kNotes');
    return [kind, f.camera, this.when(f.from_at)].filter(Boolean).join(' · ');
  }

  private renderFile(f: FileRow): HTMLElement {
    const r = this.run(f.file);
    const working = r.state === 'downloading' || r.state === 'checking';
    const sha = hexOrNull(f.sha256);
    const stateText: Partial<Record<FileState, string>> = {
      downloading: this.t('downloading', { pct: String(r.pct) }), checking: this.t('checking'), match: this.t('match'), mismatch: this.t('mismatch'),
      usedUp: this.t('usedUp'), spent: this.t('spent'), stopped: this.t('stopped'), error: this.t('error'), offline: this.t('offline'),
    };
    const can = f.left > 0 && !working;
    const view = r.blob && r.viewing
      ? (r.media === 'clip' ? this.video(r.blob) : img(r.blob, this.fileName(f), 'evi-view'))
      : null;
    return h('li', { class: f.kind === 'package' ? 'evi-file whole' : 'evi-file', attrs: { 'data-evidence-file': f.file, 'data-kind': f.kind, 'data-state': r.state } },
      h('div', { class: 'what', attrs: { dir: 'auto' } }, this.fileName(f)),
      h('div', { class: 'meta' }, sizeText(f.size), ' · ', this.t('left', { n: String(f.left) }), sha ? ' · ' : '', sha ? h('span', { class: 'evi-hash', attrs: { title: sha } }, `SHA-256 ${sha.slice(0, 12)}…`) : null),
      h('div', { class: 'act' },
        h('button', { class: f.kind === 'package' ? 'btn primary' : 'btn ghost', attrs: { type: 'button', disabled: !can, 'data-evidence-download': f.file },
          on: { click: () => void this.download(f) } }, r.state === 'match' ? this.t('again') : this.t('download')),
        r.blob ? h('button', { class: 'btn ghost', attrs: { type: 'button', 'data-evidence-view': f.file, 'aria-expanded': r.viewing ? 'true' : 'false' },
          on: { click: () => this.set(f.file, { viewing: !r.viewing }) } }, r.viewing ? this.t('hide') : this.t('view')) : null),
      f.kind === 'package' && r.state === 'idle' ? h('div', { class: 'state evi-small' }, this.t('wholeHint')) : null,
      r.state === 'downloading' ? h('progress', { attrs: { max: 100, value: r.pct, 'aria-label': stateText.downloading ?? '' } }) : null,
      r.state !== 'idle' && stateText[r.state]
        ? h('div', { class: `state ${r.state === 'match' ? 'evi-ok' : r.state === 'downloading' || r.state === 'checking' ? 'evi-small' : 'evi-bad'}`,
          attrs: { role: r.state === 'mismatch' ? 'alert' : 'status' } }, stateText[r.state] as string)
        : null,
      view);
  }

  private video(url: string): HTMLVideoElement {
    const kept = this.videos.get(url);
    if (kept) return kept; // the same element moves into the new tree: playback goes on
    const v = document.createElement('video');
    v.className = 'evi-view';
    v.controls = true;
    v.preload = 'metadata';
    v.setAttribute('playsinline', '');
    if (url.startsWith('blob:')) v.src = url; // a blob: URL of this page only (CSP media-src blob:)
    this.videos.set(url, v);
    return v;
  }

  private renderCode(): HTMLElement {
    if (this.closed !== 'code') {
      return h('section', { class: 'card msg', attrs: { 'data-evidence-closed': this.closed } },
        h('div', { class: 'msg-icon' }, icon('lock')), h('p', { class: 'evi-lead', attrs: { role: 'alert' } }, this.t(this.closed)),
        // after the sender issued a new code the same link takes it: read the link again
        h('button', { class: 'btn ghost', attrs: { type: 'button', 'data-evidence-again': true }, on: { click: () => { this.message = null; void this.load(); } } }, this.t('retry')));
    }
    const codeIn = h('input', { class: 'input code', attrs: { id: 'evi-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 11, dir: 'ltr',
      'data-evidence-code': true, 'aria-invalid': this.message === 'badCode' || this.message === 'wrong' ? 'true' : 'false' },
      on: { input: (e) => { this.codeRaw = (e.target as HTMLInputElement).value; } } });
    codeIn.value = this.codeRaw;
    const nameIn = h('input', { class: 'input', attrs: { id: 'evi-name', maxlength: 80, autocomplete: 'name', dir: 'auto', 'data-evidence-name': true,
      'aria-invalid': this.message === 'badName' ? 'true' : 'false', 'aria-describedby': 'evi-name-hint' },
      on: { input: (e) => { this.nameRaw = (e.target as HTMLInputElement).value; } } });
    nameIn.value = this.nameRaw;
    const msg = this.message ? this.t(this.message, { n: String(this.left) }) : '';
    return h('section', { class: 'card evi', attrs: { 'data-evidence-closed': 'code' } },
      h('p', { class: 'evi-lead' }, this.t('lead')),
      h('form', { attrs: { novalidate: true }, on: { submit: (e) => { e.preventDefault(); void this.unlock(); } } },
        h('div', { class: 'field' }, h('label', { class: 'lbl', attrs: { for: 'evi-code' } }, this.t('codeLabel')), codeIn),
        h('div', { class: 'field' }, h('label', { class: 'lbl', attrs: { for: 'evi-name' } }, this.t('nameLabel')), nameIn,
          h('span', { class: 'evi-small', attrs: { id: 'evi-name-hint' } }, this.t('nameHint'))),
        msg ? h('p', { class: 'evi-bad', attrs: { role: 'alert', 'data-evidence-message': this.message ?? '' } }, msg) : null,
        h('div', { class: 'evi-actions' },
          h('button', { class: 'btn primary', attrs: { type: 'submit', disabled: this.busy, 'data-evidence-open': true } }, this.busy ? this.t('opening') : this.t('open')))),
      h('p', { class: 'evi-small' }, this.t('codeRule')));
  }

  private renderOpen(v: OpenView): HTMLElement {
    const files = [...v.files].sort((a, b) => a.file - b.file);
    const pg = pageOf(files, this.page, FILES_PAGE);
    const pick = h('input', { attrs: { type: 'file', 'data-evidence-check-input': true, 'aria-label': this.t('checkPick') }, on: { change: (e) => void this.check(e.target as HTMLInputElement) } });
    return h('section', { class: 'card evi', attrs: { 'data-evidence-open-view': true } },
      h('h2', { class: 'evi-title', attrs: { dir: 'auto' } }, v.title),
      h('p', { class: 'evi-small' }, h('span', { attrs: { dir: 'auto' } }, this.t('sharedWith', { name: v.name })), ' · ', this.t('until', { until: this.when(v.expires_at) })),
      v.message ? h('div', null, h('div', { class: 'lbl' }, this.t('fromSender')), h('p', { class: 'evi-note', attrs: { dir: 'auto' } }, v.message)) : null,
      h('div', { class: 'lbl' }, this.t('files')),
      h('ul', { class: 'evi-files' }, ...pg.rows.map((f) => this.renderFile(f))),
      pg.pages > 1 ? h('div', { class: 'evi-pager', attrs: { 'data-evidence-pager': true } },
        h('button', { class: 'btn ghost', attrs: { type: 'button', disabled: pg.page <= 1 }, on: { click: () => { this.page = pg.page - 1; this.render(); } } }, this.t('prev')),
        h('span', null, this.t('page', { page: String(pg.page), pages: String(pg.pages) })),
        h('button', { class: 'btn ghost', attrs: { type: 'button', disabled: pg.page >= pg.pages }, on: { click: () => { this.page = pg.page + 1; this.render(); } } }, this.t('next'))) : null,
      h('details', { class: 'evi-check', attrs: { 'data-evidence-check': true, open: this.checkOpen }, on: { toggle: (e) => { this.checkOpen = (e.target as HTMLDetailsElement).open; } } },
        h('summary', null, this.t('checkTitle')),
        h('p', { class: 'evi-small' }, this.t('checkHint')),
        h('div', { class: 'field' }, pick),
        this.checked ? h('p', { class: this.checked.state === 'match' ? 'evi-ok' : this.checked.state === 'none' ? 'evi-bad' : 'evi-small', attrs: { role: 'status', 'data-evidence-checked': this.checked.state } },
          this.checked.state === 'checking' ? this.t('checking') : this.checked.state === 'match' ? this.t('checkMatch', { name: this.checked.name }) : this.t('checkNone')) : null),
      h('p', { class: 'evi-small' }, this.t('proves')),
      h('p', { class: 'evi-small', attrs: { title: v.sha256, 'data-evidence-sealed': true } }, this.t('sealed', { sha: `${v.sha256.slice(0, 16)}…`, kid: v.key_id })),
      this.message ? h('p', { class: 'evi-bad', attrs: { role: 'alert' } }, this.t(this.message)) : null,
      h('p', { class: 'evi-small' }, this.t('keepTab')),
      h('div', { class: 'evi-actions' },
        h('button', { class: 'btn ghost', attrs: { type: 'button', disabled: this.busy, 'data-evidence-finish': true }, on: { click: () => void this.finish() } }, this.t('finish'))));
  }

  private render(): void {
    const org = this.brand.organization ?? '';
    document.documentElement.lang = this.lang;
    document.documentElement.dir = RTL.has(this.lang) ? 'rtl' : 'ltr';
    document.title = org || this.t('title');
    const sel = h('select', { class: 'lang', attrs: { 'aria-label': LANG_SELF[this.lang].language },
      on: { change: (e) => { const v = (e.target as HTMLSelectElement).value; if (isLang(v)) { this.lang = v; this.host.setLang(v); this.render(); } } } });
    for (const l of LANGS) sel.appendChild(h('option', { attrs: { value: l, selected: l === this.lang, lang: l } }, LANG_SELF[l].langName));
    const header = h('header', { class: 'top' },
      h('div', { class: 'brand' }, brandMark(org, this.brand.logo ?? null),
        h('div', { class: 'who' }, org ? h('div', { class: 'org', attrs: { dir: 'auto' } }, org) : null, h('div', { class: 'sub' }, this.t('title')))),
      h('div', { class: 'tools' }, sel));
    let body: HTMLElement;
    if (this.phase === 'loading') body = h('section', { class: 'card msg' }, h('div', { class: 'spinner', attrs: { role: 'status' } }));
    else if (this.phase === 'message') {
      body = h('section', { class: 'card msg', attrs: { 'data-evidence-error': true } }, h('p', { attrs: { role: 'alert' } }, this.t(this.message ?? 'error')),
        h('button', { class: 'btn ghost', attrs: { type: 'button' }, on: { click: () => { this.phase = 'loading'; this.message = null; this.render(); void this.load(); } } }, this.t('retry')));
    } else if (this.phase === 'finished') {
      body = h('section', { class: 'card msg', attrs: { 'data-evidence-finished': true } }, h('div', { class: 'done-mark' }, icon('done')), h('p', { class: 'evi-lead', attrs: { role: 'status' } }, this.t('finished')));
    } else if (this.phase === 'open' && this.view) body = this.renderOpen(this.view);
    else body = this.renderCode();
    this.host.root.replaceChildren(h('div', { class: 'page evidence-page' }, header, h('main', { class: 'center' }, body)));
  }
}

export function mountEvidence(host: EvidenceHost): void {
  void new Evidence(host).start();
}
