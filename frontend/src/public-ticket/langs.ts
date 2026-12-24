/**
 * REPORT-STICKER-2820: the public page's four languages - names, direction, the browser's choice - without the ticket page's words
 * (strings.ts), so the sticker's report page does not download them. strings.ts exports all of it again for the other pages.
 */
export type Lang = 'he' | 'en' | 'ar' | 'ru';
export const LANGS: readonly Lang[] = ['he', 'en', 'ar', 'ru'];
export const RTL: ReadonlySet<Lang> = new Set<Lang>(['he', 'ar']);

/** Each language's own name and the picker's label, always in the bundle (the picker lists all four before any chunk arrives). */
export const LANG_SELF: Readonly<Record<Lang, { langName: string; language: string }>> = {
  he: { langName: 'עברית', language: 'שפה' },
  en: { langName: 'English', language: 'Language' },
  ar: { langName: 'العربية', language: 'اللغة' },
  ru: { langName: 'Русский', language: 'Язык' },
};

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

/** The browser's first language the page speaks (`navigator.languages`), for the screens shown before any ticket answered - the
 * "unavailable" screen of an expired link, the e-mail redeem screen. A ticket's answer (the contact's language) wins over it. */
export function preferredLang(tags: readonly string[] | null | undefined): Lang | null {
  for (const tag of tags ?? []) {
    const primary = String(tag).toLowerCase().split(/[-_]/)[0];
    const lang = primary === 'iw' ? 'he' : primary;
    if (isLang(lang)) return lang;
  }
  return null;
}
