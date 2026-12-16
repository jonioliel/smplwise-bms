/**
 * TEXTS-FLAKES-2660: whether the web fonts that draw these texts are in, so their size can be measured for good.
 *
 * `document.fonts.status` alone answers another question: it is "loading" also while a face that only OTHER texts of the screen need is
 * fetched (a camera name in another script, a weight these texts do not use). Waiting for that held back layouts it could not change.
 */
export function textFontsIn(els: Iterable<Element>): boolean {
  if (typeof document === 'undefined' || typeof document.fonts === 'undefined' || document.fonts.status !== 'loading') return true;
  for (const el of els) {
    const text = el.textContent?.trim();
    if (!text) continue;
    const s = getComputedStyle(el);
    if (!document.fonts.check(`${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, text)) return false;
  }
  return true;
}
