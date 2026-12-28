// REPORT-STICKER-2820: the English of the fault-report stickers - the management page, its print, the approval queue and the settings.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/stickers', packTable<typeof import('../lang/en/i18n/msg/stickers').en>('en', 'i18n/msg/stickers', 'en'));

/** The Hebrew of every problem key, the same as on the public page. */
export const STICKER_PROBLEMS: Readonly<Record<string, string>> = {
  no_come: 'לא מגיעה', between: 'נעצרת בין קומות', door: 'הדלת לא נסגרת', noise: 'רעש או רעידות', light: 'אין אור', other: 'משהו אחר',
  no_open: 'לא נפתח', no_close: 'לא נסגר', slow: 'נפתח לאט', hit: 'נפגע מרכב', flicker: 'האור מהבהב', broken: 'שבור',
  no_power: 'אין חשמל', sparks: 'ניצוצות או ריח שרוף', leak: 'נזילת מים', no_water: 'אין מים', weak: 'זרם חלש', full: 'מלא',
  smell: 'ריח רע', dirty: 'מלוכלך', not_working: 'לא עובד', too_hot: 'חם מדי', too_cold: 'קר מדי', danger: 'מסוכן',
};

/** The kinds of equipment (the server's keys). */
export const STICKER_KINDS: Readonly<Record<string, string>> = { elevator: 'מעלית', gate: 'שער או דלת', light: 'תאורה', power: 'חשמל', water: 'מים', waste: 'אשפה', climate: 'מיזוג', other: 'אחר' };

/** The printed call does not follow the screen's language: Hebrew always, English beside it when asked. */
export const STICKER_CALL = { he: 'תקלה? סרקו', en: 'Fault? Scan' } as const;
