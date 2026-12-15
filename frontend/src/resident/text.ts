// TENANTS-PAGE-2690 (red-first stub)
export type Lang = 'he' | 'en';
export interface Words { he: string; en: string }
export const LANGS: readonly Lang[] = [];
export const RTL: Record<Lang, boolean> = { he: false, en: false };
export const WORDS = { codeWrong: { he: '', en: '' }, codeSentTo: { he: '', en: '' } } as const;
export type Key = keyof typeof WORDS;
export function text(_lang: Lang, _key: Key, _vars?: Record<string, string | number>): string { throw new Error('not built'); }
export function pick(_lang: Lang, _w: Words): string { throw new Error('not built'); }
