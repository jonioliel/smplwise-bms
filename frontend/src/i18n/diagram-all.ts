/**
 * METERS-DIAGRAM-ALL-2830: the words of the electrical diagram with the whole tree on the screen (src/meter-control/whole*.ts). Hebrew is the source and the
 * fallback; the English pack is i18n/lang/en/i18n/diagram-all.ts. The words it shares with the rest of the page are in i18n/meter-control.ts.
 */
import { packTable } from './lang-packs';
import { docLang, fill, registerCatalogue, type Vars } from './core';

const he = {
  form: 'איך להציג את התרשים',
  whole: 'כל העץ',
  one: 'לוח אחד',
  tree: 'כל המונים, מי מזין את מי',
  // a person who sees the screen hears it from the name of the group; a screen reader reads it before the first board
  keys: 'החצים עוברים בין המונים, ו־Enter פותח את המונה',
  countAll: '{m}: {t} בעץ, עוד לא שויכו: {n}',
  countOne: '{m}: {t} בעץ, אחד עוד לא שויך',
  loose: 'עוד לא שויכו',
  looseWhy: 'לא ידוע איזה מונה מזין אותם, ולכן הם מחוץ לעץ',
  place: 'לשיוך',
  list: 'הרשימה',
  hide: 'סגירה',
  more: 'ועוד {n}',
  underN: '{m} תחתיו',
  folded: '{m} תחתיו. לחיצה פותחת את הלוח',
  pageOf: '{a} עד {b}',
  meters: '{n} מונים',
  oneMeter: 'מונה אחד',
  ofUp: '{p} מ{up}',
  onlyThis: 'רק הלוח הזה',
  again: 'המשך',
  direct: 'ישירות מהלוח',
  directN: 'עוד {n} מונים ישירות מהלוח',
  open: 'פתיחת {name}',
  close: 'סגירת {name}',
  // a board that does not report
  silent: 'לא מדווח',
  since: 'לא מדווח מאז {t}',
  sinceShort: 'לא מדווח מאז {t}',
  never: 'עוד לא דיווח',
  measured: '{ok} מתוך {n} המונים שתחתיו נמדדים',
  // beside a difference
  lacks1: 'חסר מונה אחד',
  lacks: 'חסרים {n} מונים',
  measuredAll: 'כל {n} המונים שתחתיו נמדדים',
  measuredOne: 'המונה שתחתיו נמדד',
  measuredNone: 'גם המונים שתחתיו לא נמדדים',
  measuredShort: '{n} תחתיו נמדדים',
  measuredTiny: '{n} תחתיו נמדדים',
  measuredPart: '{ok} מ־{n} תחתיו נמדדים',
} as const;

type DiagramKey = keyof typeof he;

const en: Record<DiagramKey, string> = packTable<typeof import('./lang/en/i18n/diagram-all').en>('en', 'i18n/diagram-all', 'en');

registerCatalogue('i18n/diagram-all', { he, en });

/** The text in the document language (a missing English falls back to the Hebrew), `{vars}` filled. */
export const dt = (key: DiagramKey, vars?: Vars | null): string => fill((docLang(['en']) === 'en' ? en[key] : undefined) ?? he[key], vars);
export const metersText = (n: number): string => (n === 1 ? dt('oneMeter') : dt('meters', { n }));
/** "118 meters: 89 in the tree, 29 not placed yet". */
export const countText = (all: number, loose: number): string => (loose ? dt(loose === 1 ? 'countOne' : 'countAll', { m: metersText(all), t: all - loose, n: loose }) : metersText(all));
