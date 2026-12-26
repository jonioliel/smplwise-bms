/**
 * TENANTS-PAGE-2690: the residents' page's only way to build DOM. Text is always a text node; no HTML string is ever parsed, only attributes
 * of an allow list are set (nothing that navigates or runs code), no inline style (the gate's CSP: `script-src 'self'; style-src 'self'`). Icons are static path
 * data drawn as inline SVG (no file, no data: address).
 */
import { noticeAddress } from './base';

type Child = Node | string | number | null | undefined | false;

interface Props {
  class?: string;
  attrs?: Record<string, string | number | boolean | null | undefined>;
  on?: Partial<Record<keyof HTMLElementEventMap, (e: Event) => void>>;
}

/** The attributes the page may set (security review I2: an allow list - nothing that navigates, loads, submits or runs code). `value`,
 * `selected` and `rows`: the inquiries tab's apartment picker and text boxes (row INBOX; RELEASE-2690-TRAIN). */
const ATTRS = new Set(['type', 'id', 'for', 'role', 'dir', 'lang', 'tabindex', 'inputmode', 'autocomplete', 'maxlength', 'pattern', 'required',
  'disabled', 'readonly', 'novalidate', 'name', 'placeholder', 'value', 'selected', 'rows']);

export function attrAllowed(k: string): boolean {
  return ATTRS.has(k) || /^(aria|data)-[a-z][a-z0-9-]*$/.test(k);
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props?.class) el.className = props.class;
  for (const [k, v] of Object.entries(props?.attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (!attrAllowed(k)) continue;
    el.setAttribute(k, v === true ? '' : String(v));
  }
  if (props?.on) wire(el, props.on);
  append(el, children);
  return el;
}

type Listener = (e: Event) => void;
/** TENANTS-COMMITTEE-MODE-REDRAW-2750: the listeners `h` gave an element, behind ONE relay per event type that stays with the element. A
 * patch of a drawn element in place (patch.ts) hands it the listeners of the element it is drawn as now: the press runs the current
 * one, once - never a second listener, never one of an older drawing. */
const WIRES = new WeakMap<EventTarget, { fns: Partial<Record<string, Listener>>; types: Set<string> }>();

function wire(el: EventTarget, fns: Partial<Record<string, Listener>>): void {
  const w = WIRES.get(el) ?? { fns, types: new Set<string>() };
  WIRES.set(el, w);
  w.fns = fns;
  for (const [type, fn] of Object.entries(fns)) {
    if (!fn || w.types.has(type)) continue;
    w.types.add(type);
    el.addEventListener(type, (e) => w.fns[type]?.(e));
  }
}

/** `old` takes the listeners of `next` (none: it keeps no listener of its own). */
export function takeListeners(old: Element, next: Element): void {
  wire(old, WIRES.get(next)?.fns ?? {});
}

function append(el: Node, children: Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
}

/** 24 x 24 outline icons (stroke), static path data only. */
export const ICONS = {
  home: 'M4 11.5 12 5l8 6.5V20h-5v-5h-6v5H4z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-1.7 1l-.3 2h-4l-.3-2a7 7 0 0 1-1.7-1l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-2L3 10.3l2-3.4 1.9.7a7 7 0 0 1 1.7-1l.3-2h4l.3 2a7 7 0 0 1 1.7 1l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 2z',
  phone: 'M8 3h8v18H8zM11 18h2',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  chat: 'M4 19.5 5.3 16A8 8 0 1 1 8 18.7z',
  out: 'M14 5h5v14h-5M10 8l-4 4 4 4M6 12h10',
  back: 'M15 6l-6 6 6 6',
  down: 'M6.5 9.5 12 15l5.5-5.5',
  offline: 'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.6M12 20h.01M2 9a15 15 0 0 1 6-3.3M14 6a15 15 0 0 1 8 3',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.2h.01',
  building: 'M5 21V4h10v17M15 9h4v12M3 21h18M8 7h1M11 7h1M8 10h1M11 10h1M8 13h1M11 13h1M9 21v-4h2v4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  shield: 'M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  bolt: 'M13 3 5.5 13.5h5.5L10.5 21 18.5 10.5H13z',
  drop: 'M12 3.5c3.6 4 5.6 7 5.6 9.9a5.6 5.6 0 0 1-11.2 0c0-2.9 2-5.9 5.6-9.9z',
  inbox: 'M4 13l2.5-8h11L20 13v6H4zM4 13h4.5l1 2h5l1-2H20',
} as const;

export function icon(d: string, cls = 'ic'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', cls);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  svg.appendChild(path);
  return svg;
}

/** TENANTS-ANSWERS-A-2690 (owner Q35): the one image the page loads by address - the developer's logo from the gate's own `logo/` route
 * (base.ts `logoAddress`; the CSP's `img-src 'self'`). Any other address draws nothing. A logo that fails to load is removed. (Committee
 * mode's photos - row TENANTS-COMMITTEE-PHOTOS-PHONE-2750 - are bytes read through the gate client and drawn from an object URL that
 * part makes itself, `blob:` in the CSP; no address of an answer is ever an image's source.) */
const LOGO_ADDRESS_RE = /^\/[A-Za-z0-9][A-Za-z0-9_-]{0,31}\/logo\/[0-9a-f]{16}\.(png|svg)$/;

export function logoImage(address: string, alt: string, cls = 'dev-logo'): HTMLImageElement | null {
  if (!LOGO_ADDRESS_RE.test(address)) return null;
  const img = document.createElement('img');
  img.className = cls;
  img.alt = alt;
  img.decoding = 'async';
  img.addEventListener('error', () => img.remove());
  img.src = address;
  return img;
}

/** TENANTS-PRIVACY-NOTICE-LINK-2730: the page's one link - the management's privacy notice, only from a checked https address
 * (base.ts `noticeAddress`); a text node inside, opened in a new tab without the opener or a referrer. Anything else: null. */
export function noticeLink(address: unknown, label: string): HTMLAnchorElement | null {
  const href = noticeAddress(address);
  if (!href) return null;
  const a = document.createElement('a');
  a.className = 'notice-link';
  a.setAttribute('href', href);
  a.setAttribute('target', '_blank');
  a.setAttribute('rel', 'noopener noreferrer');
  a.setAttribute('data-notice-link', '');
  a.textContent = label;
  return a;
}

/** RESIDENT-BILLS-UI-2800: hands the browser bytes the page read through the gate client, as a file to keep (a bill). The address is an object
 * URL made here, never one of an answer; the caller lets it go with the function it gets back. */
export function saveFile(bytes: Blob, name: string): () => void {
  const url = URL.createObjectURL(bytes);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', name);
  a.click();
  return () => URL.revokeObjectURL(url);
}

/** RESIDENT-FRAME-REDRAW-2760: the two-step controls open now, by name, and the box each is open in. The page draws a control open while its
 * box is on the page, so a drawing in place keeps the open step, its node and the focus on it; another screen closes it. A press acts
 * on the box on the page (the pressed button's). */
const OPEN = new Map<string, Node>();

/** A button that asks a second time before it acts (sign out, disconnect a phone). `key` names one of several with the same action. */
export function twoStep(opts: { label: string; confirm: string; cancel: string; action: string; key?: string; danger?: boolean; run: () => void }): HTMLElement {
  const id = opts.key ?? opts.action;
  const btn = (cls: string, action: string, label: string, run: (box: HTMLElement) => void): HTMLElement =>
    h('button', { class: cls, attrs: { type: 'button', 'data-action': action }, on: { click: (e) => run((e.currentTarget as Node).parentNode as HTMLElement) } }, label);
  const fill = (box: HTMLElement, open: boolean): HTMLElement => {
    box.replaceChildren(...open ? [
      btn(`btn ${opts.danger ? 'danger' : ''}`, `${opts.action}-confirm`, opts.confirm, () => { OPEN.delete(id); opts.run(); }),
      btn('btn soft', `${opts.action}-cancel`, opts.cancel, (live) => { OPEN.delete(id); fill(live, false); }),
    ] : [btn(`btn ${opts.danger ? 'danger-soft' : 'soft'}`, opts.action, opts.label, (live) => {
      OPEN.set(id, live);
      (fill(live, true).firstElementChild as HTMLElement).focus();
    })]);
    return box;
  };
  return fill(h('div', { class: 'two-step' }), !!OPEN.get(id)?.isConnected);
}
