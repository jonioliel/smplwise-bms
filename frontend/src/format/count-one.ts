/**
 * TEXTS-FLAKES-2660: the counted words of the pages that carry no catalogue - the board screen (notice-tv) and the public pages
 * (src/public-ticket), whose bundles have a size budget of their own. The rest of the product uses i18n/count-form.ts; here are only the
 * words those two pages count. Pure; no DOM, no imports (the public pages' bundles take it). `{n} דקות` with 1 -> `דקה אחת`, `{n} minutes` -> `1 minute`; any other value or word is left as written.
 */
const HE: Readonly<Record<string, string>> = {
  // i18n-keep-start: Hebrew plurals and their form for one
  דקות: 'דקה אחת', שעות: 'שעה אחת', שניות: 'שנייה אחת', ימים: 'יום אחד', חודשים: 'חודש אחד', ניסיונות: 'ניסיון אחד',
  הודעות: 'הודעה אחת', קבצים: 'קובץ אחד', שורות: 'שורה אחת', מסמכים: 'מסמך אחד', עמודים: 'עמוד אחד',
  // i18n-keep-end
};
const EN = /^(more )?(minute|hour|second|day|month|attempt|notice|file|line|document|page)s$/;

/** `text` with the words after a `{name}` whose value is one written for one; the placeholders themselves are filled by the caller. */
export function countOne(text: string, vars: Readonly<Record<string, unknown>>): string {
  return text.replace(/\{(\w+)\} ((?:more )?[a-z]+|[א-ת]+)/g, (m, k: string, w: string) =>
    (String(vars[k]) !== '1' ? m : (HE[w] ?? (EN.test(w) ? `1 ${w.slice(0, -1)}` : m))));
}
