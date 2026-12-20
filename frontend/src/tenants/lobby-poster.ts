/**
 * TENANTS-LOBBY-QR-2750: the print view of the lobby poster - one A4 portrait page per building, drawn from the server's poster
 * (GET tenants/buildings/{id}/link/poster, the same model the PDF route renders): the building's name, the Hebrew title and the English
 * one, the short line in both languages, the join QR code (the building's public join link - the same address and the same code as the
 * link dialog's) with the site's host in words under it, "how to join" and the three steps in Hebrew (right to left) then in English
 * (left to right), the notes, the privacy notice address when one is set, and the foot: the poster code and the day.
 *
 * Light DOM, CSP-safe: no inline style, no data: URL - the QR is one SVG path, the styles one constructable sheet adopted only while the
 * page prints (its `@page` rule sets A4 with no margin, so it must not stay for the app's other printouts). It replaces the residents'
 * link "printable sheet" of TENANTS-LINK-2690 (the same attributes stay: `data-invite-sheet`, `-site`, `-notice`). No resident detail;
 * the link value is never printed in words.
 */
import { PRINT_INK } from '../design/print-ink';
import { posterBlocks, qrPath, type PosterLike } from './invite-logic';

// the paper's inks: fixed, whatever the screen's skin (design/print-ink.ts, RELEASE-2750-TRAIN)
const posterCss = `
@page { size: A4 portrait; margin: 0; }
@media print {
  html.tl-printing, html.tl-printing body { margin: 0 !important; padding: 0 !important; background: white !important; }
  html.tl-printing body > *:not(.tl-poster) { display: none !important; }
  html.tl-printing .tl-poster { display: flex !important; }
}
.tl-poster { display: none; box-sizing: border-box; inline-size: 210mm; block-size: 296mm; padding: 12mm 16mm 13mm; flex-direction: column;
  overflow: hidden; background: white; color: ${PRINT_INK.ink}; font-family: var(--sw-font, system-ui, Arial, sans-serif); text-align: center;
  line-height: 1.35; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.tl-poster * { box-sizing: border-box; }
.tl-poster .tlp-bar { block-size: 1.4mm; background: ${PRINT_INK.accent}; margin: 0 0 6mm; }
.tl-poster h1 { font-size: 30pt; line-height: 1.15; font-weight: 700; margin: 0 0 3mm; overflow-wrap: anywhere; text-wrap: balance; }
.tl-poster h2 { font-size: 21pt; line-height: 1.2; font-weight: 700; color: ${PRINT_INK.accent}; margin: 0 0 1mm; text-wrap: balance; }
.tl-poster .tlp-en-title { font-size: 15pt; margin: 0 0 3mm; }
.tl-poster .tlp-lead { font-size: 11pt; color: ${PRINT_INK.muted}; margin: 0; }
.tl-poster .tlp-lead[lang="en"] { font-size: 10pt; }
.tl-poster .tlp-qr { align-self: center; margin: 5mm 0 0; padding: 2mm; border: 0.3mm solid ${PRINT_INK.rule}; background: white; }
.tl-poster .tlp-qr svg { display: block; inline-size: 80mm; block-size: 80mm; }
.tl-poster .tl-site { font-size: 13pt; font-weight: 700; margin: 3mm 0 0; direction: ltr; unicode-bidi: isolate; overflow-wrap: anywhere; }
.tl-poster hr { border: 0; border-block-start: 0.3mm solid ${PRINT_INK.rule}; margin: 3.5mm 0; inline-size: 100%; }
.tl-poster section { text-align: start; margin: 0 0 3.5mm; }
.tl-poster section h3 { font-size: 14pt; font-weight: 700; margin: 0 0 1.5mm; }
.tl-poster section[lang="en"] h3 { font-size: 13pt; }
.tl-poster ol { list-style: none; counter-reset: tlp; margin: 0; padding: 0; }
.tl-poster li { counter-increment: tlp; display: grid; grid-template-columns: 8mm 1fr; align-items: baseline; font-size: 11.5pt; margin: 0 0 1.4mm; }
.tl-poster section[lang="en"] li { font-size: 10.5pt; }
.tl-poster li::before { content: counter(tlp); color: ${PRINT_INK.accent}; font-weight: 700; font-size: 1.1em; }
.tl-poster .tlp-note { font-size: 10pt; color: ${PRINT_INK.muted}; margin: 0 0 1mm; }
.tl-poster .tlp-note[lang="en"] { font-size: 9.5pt; }
.tl-poster .tlp-notice { font-size: 9pt; color: ${PRINT_INK.muted}; margin: 2mm 0 0; }
.tl-poster .tlp-notice .tl-site { font-size: 9pt; font-weight: 400; color: ${PRINT_INK.ink}; display: block; margin: 0.5mm 0 0; }
.tl-poster .tlp-foot { margin-block-start: auto; display: flex; justify-content: space-between; gap: 6mm; font-size: 9pt; color: ${PRINT_INK.muted}; }
`;
let posterStyles: CSSStyleSheet | null = null;

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, attrs: Record<string, string> = {}, text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The poster's element (not yet in the page): what the print view prints. */
function posterElement(p: PosterLike, doc: Document = document): HTMLElement {
  const NS = 'http://www.w3.org/2000/svg';
  const sheet = el(doc, 'section', { class: 'tl-poster', dir: 'rtl', lang: 'he', 'data-lobby-poster': '', 'data-invite-sheet': '' });
  const [he, en] = posterBlocks(p);
  sheet.append(el(doc, 'div', { class: 'tlp-bar', 'aria-hidden': 'true' }), el(doc, 'h1', {}, p.building.name), el(doc, 'h2', {}, he.title),
    el(doc, 'p', { class: 'tlp-en-title', lang: 'en', dir: 'ltr' }, en.title), el(doc, 'p', { class: 'tlp-lead' }, he.lead),
    el(doc, 'p', { class: 'tlp-lead', lang: 'en', dir: 'ltr' }, en.lead));
  const q = qrPath(p.url);
  const box = el(doc, 'div', { class: 'tlp-qr', 'data-poster-qr': '' });
  const code = doc.createElementNS(NS, 'svg');
  code.setAttribute('viewBox', `0 0 ${q.size} ${q.size}`);
  code.setAttribute('shape-rendering', 'crispEdges');
  code.setAttribute('role', 'img');
  code.setAttribute('aria-label', `QR · ${p.site}`);
  const bg = doc.createElementNS(NS, 'rect');
  bg.setAttribute('width', String(q.size));
  bg.setAttribute('height', String(q.size));
  bg.setAttribute('fill', 'white');
  const path = doc.createElementNS(NS, 'path');
  path.setAttribute('d', q.d);
  path.setAttribute('fill', 'black');
  code.append(bg, path);
  box.append(code);
  // the site's host in words under the code (row LINK's security review L7): a sticker over the code would lead elsewhere
  sheet.append(box, el(doc, 'p', { class: 'tl-site', 'data-invite-sheet-site': '' }, p.site), el(doc, 'hr'));
  for (const b of [he, en]) {
    const s = el(doc, 'section', { lang: b.lang, dir: b.dir, 'data-poster-block': b.lang });
    const ol = el(doc, 'ol');
    for (const step of b.steps) ol.append(el(doc, 'li', {}, step));
    s.append(el(doc, 'h3', {}, b.how), ol);
    sheet.append(s);
  }
  sheet.append(el(doc, 'hr'));
  for (const b of [he, en]) sheet.append(el(doc, 'p', { class: 'tlp-note', lang: b.lang, dir: b.dir }, b.note));
  if (he.privacy) {
    // one line, both labels (as the PDF), and the address in words under it, left to right (TENANTS-PRIVACY-NOTICE-LINK-2730)
    const pn = el(doc, 'p', { class: 'tlp-notice', 'data-invite-sheet-notice': '' });
    pn.append(el(doc, 'span', {}, he.privacy.replace(/:$/, '')), ' · ', el(doc, 'span', { lang: 'en', dir: 'ltr' }, en.privacy.replace(/:$/, '')),
      el(doc, 'span', { class: 'tl-site' }, p.privacy_notice_url));
    sheet.append(pn);
  }
  const foot = el(doc, 'div', { class: 'tlp-foot', 'data-poster-foot': '' });
  foot.append(el(doc, 'span', { lang: 'he', dir: 'rtl' }, he.foot), el(doc, 'span', { lang: 'en', dir: 'ltr' }, en.foot));
  sheet.append(foot);
  return sheet;
}

/** Print the poster: the page shows the poster alone while printing; the sheet and the styles go once the print dialog closes. */
export function printPoster(p: PosterLike, doc: Document = document): void {
  let adopted = false;
  try {
    if (!posterStyles) {
      posterStyles = new CSSStyleSheet();
      posterStyles.replaceSync(posterCss);
    }
    if (!doc.adoptedStyleSheets.includes(posterStyles)) {
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, posterStyles];
      adopted = true;
    }
  } catch {
    /* an older engine prints the poster with the page */
  }
  doc.querySelectorAll('.tl-poster').forEach((n) => n.remove());
  const sheet = posterElement(p, doc);
  doc.body.append(sheet);
  const html = doc.documentElement;
  const view = doc.defaultView ?? window;
  const done = () => {
    html.classList.remove('tl-printing');
    sheet.remove();
    if (adopted && posterStyles) doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((s) => s !== posterStyles);
    view.removeEventListener('afterprint', done);
  };
  view.addEventListener('afterprint', done);
  html.classList.add('tl-printing');
  requestAnimationFrame(() => view.print());
}
