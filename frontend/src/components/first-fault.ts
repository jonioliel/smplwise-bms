import { motionReduced } from '../design/apply';

/**
 * REQUIRED-FIELD-SEEN-2830: a form that was not saved because of a field goes to that field. A field that is missing or wrong is marked where it
 * stands, and in a long form that is not where the person is: Save looked as if nothing had happened. This stands over every form of the
 * application and no form calls it (main.ts imports it once): when a save key is pressed, the first field that is marked is brought into view,
 * with its label and its message, and gets the focus.
 *
 * A mark is what the forms already write: `aria-invalid="true"`, the `err` class of an input, or a message of a field that has no mark of its own.
 * Looked at are the dialog, sheet or <form> of the key; outside of those the card of the key, and in the rest of the page only a mark that came
 * with a press of this key (a value that was wrong before, or that another key marked, is not what this key is about).
 *
 * The person comes first: whoever pressed, typed or scrolled since, or was taken elsewhere by the form itself, is not moved.
 */
const KEY = 'sw-button[variant="primary"], sw-button[type="submit"], button[type="submit"], button.primary, button.pri';
const SAVES = /^data-(?:.*-)?(?:save|submit)(?:-|$)/;
const FORM = 'form, dialog, [role="dialog"], [role="alertdialog"], sw-dialog, sw-sheet';
const CARD = '.card, section, article, fieldset';
const WRAP = '.fld, .field';
const TYPED = 'input:not([type="hidden"]), select, textarea';
const FOCUSABLE = `${TYPED}, button, a[href], [tabindex]:not([tabindex="-1"])`;
const MARK = '[aria-invalid="true"], input.err, select.err, textarea.err';
const SAID = '[data-field-error], [data-err]';
/** a message that does not name its field is the one of a field only in the box of a field; elsewhere it is of the whole form, or a note of the card */
const SAID_IN_FIELD = '.msg[role="alert"], .ferr, .err:not(.alert)';
const FIELD = `${WRAP}, label, sw-field`;
/** the check of the form is there at once; a field that the server names comes with its answer */
const LOOKS = [0, 120, 400, 1000, 2000, 4000];

/** The parent as it is drawn: through slots and shadow roots. */
const up = (n: Node): Element | null => (n instanceof Element && n.assignedSlot) || n.parentElement || ((n.getRootNode() as ShadowRoot).host ?? null);

function climb(from: Element, what: string): Element | null {
  for (let el: Element | null = from; el; el = up(el)) if (el.matches(what)) return el;
  return null;
}

function holds(box: Element, el: Element | null): boolean {
  for (let n = el; n; n = up(n)) if (n === box) return true;
  return false;
}

/** The elements under `root`, in the order in which they are drawn. */
function* drawn(root: Element): Generator<Element> {
  const slotted = root instanceof HTMLSlotElement ? root.assignedElements() : [];
  for (const el of root.shadowRoot ? root.shadowRoot.children : slotted.length ? slotted : root.children) {
    yield el;
    yield* drawn(el);
  }
}

const visible = (el: Element): boolean => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible';
const isMark = (el: Element): boolean => (el.matches(MARK) || el.matches(SAID) || (el.matches(SAID_IN_FIELD) && !!el.closest(FIELD))) && visible(el);

function active(): Element | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

function first(root: Element, what: string): HTMLElement | null {
  for (const el of drawn(root)) if (el.matches(what) && visible(el) && !(el as HTMLInputElement).disabled) return el as HTMLElement;
  return null;
}

/** The control a mark is about: itself, what is inside it, or what stands with the message. */
function control(mark: Element): HTMLElement | null {
  if (mark.matches(TYPED)) return mark as HTMLElement;
  const inside = first(mark, FOCUSABLE);
  if (inside || mark.matches('[aria-invalid="true"]')) return inside ?? (mark as HTMLElement);
  let box: Element | null = mark.closest(WRAP) ?? up(mark);
  for (let i = 0; box && i < 3; i++, box = up(box)) {
    const el = first(box, TYPED) ?? first(box, FOCUSABLE);
    if (el) return el;
  }
  return null;
}

const page = (): Element => document.scrollingElement ?? document.documentElement;

/** Is the whole of it on the screen, with nothing over it? */
function seen(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) return false;
  return [r.top + 2, (r.top + r.bottom) / 2, r.bottom - 2].every((y) => {
    let hit = document.elementFromPoint((r.left + r.right) / 2, y);
    for (let inner = hit?.shadowRoot?.elementFromPoint((r.left + r.right) / 2, y); inner && inner !== hit; inner = hit?.shadowRoot?.elementFromPoint((r.left + r.right) / 2, y)) hit = inner;
    return holds(el, hit);
  });
}

/** To the middle of each part that scrolls it, clear of the bars that stay at its edges. What only cuts (`overflow: hidden`) is not moved, unless it was
 * moved already: a browser does that for a field that gets the focus, and nobody can scroll it back. */
function bring(el: Element): void {
  const { top, bottom } = el.getBoundingClientRect();
  let middle = (top + bottom) / 2;
  for (let box = up(el); box; box = up(box)) {
    const root = box === page();
    if (!root && !box.scrollTop && !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
    if (box.scrollHeight <= box.clientHeight + 1) continue;
    const room = root ? innerHeight / 2 : box.getBoundingClientRect().top + box.clientTop + box.clientHeight / 2;
    const by = Math.max(-box.scrollTop, Math.min(box.scrollHeight - box.clientHeight - box.scrollTop, middle - room));
    if (Math.abs(by) < 1) continue;
    box.scrollBy({ top: by, behavior: motionReduced() ? 'instant' : 'smooth' });
    middle -= by;
  }
}

function go(mark: Element): void {
  const field = control(mark);
  const box = (field ?? mark).closest(WRAP) ?? (field ?? mark).closest('sw-field') ?? field ?? mark;
  const whole = box.getBoundingClientRect().height < innerHeight / 3 ? box : (field ?? mark); // a list of rows in one box: its first row
  if (!seen(whole)) bring(whole);
  field?.focus({ preventScroll: true });
}

const came = new WeakMap<Element, Element>(); // what a press marked, and the key that was pressed
let turn = 0;

async function look(key: Element): Promise<void> {
  const mine = ++turn;
  const form = climb(key, FORM);
  const own = form ?? climb(key, CARD);
  const root = form ?? document.body;
  const marks = (): Element[] => [...drawn(root)].filter(isMark);
  const before = new Set(marks());
  const from = active();
  for (const wait of LOOKS) {
    await new Promise<void>((r) => void (wait ? setTimeout(r, wait) : requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    if (mine !== turn || !key.isConnected) return;
    const now = active();
    if (now && now !== from && now !== document.body && !holds(key, now)) return; // the form took the person somewhere
    const mark = marks().find((m) => (own && holds(own, m)) || !before.has(m) || came.get(m) === key);
    if (!mark) continue;
    for (const m of marks()) if (!before.has(m)) came.set(m, key);
    go(mark);
    return;
  }
}

const saves = (el: Element): boolean => el.matches(KEY) || el.getAttributeNames().some((n) => SAVES.test(n));

function onClick(e: Event): void {
  const key = e.composedPath().find((n): n is Element => n instanceof Element && saves(n) && /button/.test(n.localName));
  if (key && !(key as HTMLButtonElement).disabled) void look(key);
}

/** Enter in a field of a <form> is its save key. */
function onKey(e: KeyboardEvent): void {
  const at = e.composedPath()[0];
  if (e.key !== 'Enter' || e.isComposing || !(at instanceof HTMLInputElement)) return;
  if (climb(at, 'form')) void look(at);
}

const stop = (): void => void turn++;

// before the form's own handler: what is marked now was marked before the press
for (const kind of ['pointerdown', 'wheel', 'touchmove', 'keydown']) document.addEventListener(kind, stop, { capture: true, passive: true });
document.addEventListener('click', onClick, { capture: true });
document.addEventListener('keydown', onKey, { capture: true });
