/**
 * TEXTS-FLAKES-2660: a counted text for one, and for two where Hebrew has a word for it. The catalogues write one text per count -
 * '{n} אירועים פעילים', '{n} active incidents' - and `fill` (i18n/core.ts) puts the number in. With one it read "1 אירועים פעילים" /
 * "1 active incidents". Here the words right after the number follow it:
 *
 *   {n} מצלמות מנותקות   1 -> מצלמה אחת מנותקת        ב־{n} קומות   1 -> בקומה אחת       {n} ימים   2 -> יומיים
 *   {n} devices are off  1 -> 1 device is off           every {n} days  1 -> every day
 *
 * Only the words of i18n/count-words.ts change, and only right after a placeholder whose value is 1 (or 2, for the Hebrew words that have
 * a dual); every other text and number is filled exactly as before. A text that needs its own wording for one keeps a key of its own
 * (`cGapsOne`). The server's twin is smplwise/count_form.py; contracts/count_forms_cases.json holds the cases both must answer alike.
 */
import { COUNT_WORDS as W } from './count-words';

type Gender = 'm' | 'f';
interface Noun {
  one: string;
  g: Gender;
  two?: string;
}
interface Lexicon {
  noun: Map<string, Noun>;
  pair: Map<string, Noun>;
  agree: Map<string, { m: string; f: string; g?: Gender }>;
  through: Set<string>;
  named: Set<string>;
  subjectFirst: Set<string>;
  time: Set<string>;
  timeLeft: Set<string>;
  enNoun: Map<string, string>;
  enVerb: Map<string, string>;
}

const FINAL: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }; // i18n-keep: the final letters
const list = (s: string) => s.split(' ');
/** A stem before an ending: the last letter loses its final form. */
const stem = (w: string) => w.slice(0, -1) + (FINAL[w.slice(-1)] ?? w.slice(-1));
const enPlural = (w: string) => (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(?:s|x|z|ch|sh)$/.test(w) ? `${w}es` : `${w}s`);

let lex: Lexicon | null = null;
let extra: { many: string; one: string; g: Gender }[] = [];

/** The word tables, built when a count of one (or two) is first written. */
function lexicon(): Lexicon {
  if (lex) return lex;
  const L: Lexicon = { noun: new Map(), pair: new Map(), agree: new Map(), through: new Set(list(W.heThrough)), named: new Set([...list(W.heNamed), ...list(W.enNamed)]), subjectFirst: new Set(list(W.heSubjectFirst)),
    time: new Set(list(W.heTime)), timeLeft: new Set(list(W.heTimeLeft)), enNoun: new Map(), enVerb: new Map() };
  // i18n-keep-start: the endings of the words of count-words.ts
  for (const w of list(W.heM)) L.noun.set(`${stem(w)}ים`, { one: w, g: 'm' });
  for (const w of list(W.heF)) L.noun.set(`${w.slice(0, -1)}ות`, { one: w, g: 'f' });
  for (const w of list(W.heIt)) L.noun.set(`${w.slice(0, -1)}ות`, { one: w, g: 'f' });
  for (const e of list(W.heOther)) {
    const [one, g, many, two] = e.split(':');
    L.noun.set(many, { one, g: g as Gender, two });
  }
  for (const e of list(W.hePair)) {
    const [one, g, many] = e.split(':');
    L.pair.set(many.replace('_', ' '), { one: one.replace('_', ' '), g: g as Gender });
  }
  const adj = (m: string, f: string, s: string) => {
    L.agree.set(`${s}ים`, { m, f, g: 'm' });
    L.agree.set(`${s}ות`, { m, f, g: 'f' });
  };
  for (const w of list(W.heAdjA)) adj(w, `${stem(w)}ה`, stem(w));
  for (const w of list(W.heAdjB)) adj(w, `${stem(w)}ת`, stem(w));
  for (const w of list(W.heAdjH)) adj(w, w, w.slice(0, -1));
  for (const w of list(W.heAdjY)) adj(w, `${w}ת`, w);
  for (const w of list(W.hePast)) L.agree.set(`${stem(w)}ו`, { m: w, f: `${stem(w)}ה` });
  for (const w of list(W.hePastH)) L.agree.set(`${w.slice(0, -1)}ו`, { m: w, f: `${w.slice(0, -1)}תה` });
  for (const w of list(W.heFuture)) L.agree.set(`${stem(w)}ו`, { m: w, f: `ת${w.slice(1)}` });
  // i18n-keep-end
  for (const e of list(W.heAgree)) {
    const [m, f, many, fMany] = e.split(':');
    L.agree.set(many, { m, f });
    if (fMany) L.agree.set(fMany, { m, f, g: 'f' });
  }
  for (const w of list(W.en)) L.enNoun.set(enPlural(w), w);
  for (const [map, src] of [[L.enNoun, W.enOther], [L.enVerb, W.enVerbs]] as const) {
    for (const e of list(src)) {
      const [one, many] = e.split(':');
      map.set(many, one);
    }
  }
  for (const x of extra) addName(L, x);
  lex = L;
  return L;
}

/** A name of one word is a noun; a Hebrew one of two words is a construct, of an English one only the last word is counted. */
function addName(L: Lexicon, x: { many: string; one: string; g: Gender }) {
  if (!/[\u05d0-\u05ea]/.test(x.many)) L.enNoun.set(x.many.toLowerCase().split(' ').pop()!, x.one.toLowerCase().split(' ').pop()!);
  else (x.many.includes(' ') ? L.pair : L.noun).set(x.many, { one: x.one, g: x.g });
}

/** A name that changes while the page runs (the tickets module's own names, D33): counted like the words of the lists. */
export function setCountNames(names: { many: string; one: string; g: Gender }[]): void {
  extra = names;
  lex = null;
}

/** What replaces a number and the words after it. */
interface Form {
  /** the text before the number, changed only where the number's word takes its place ("ב־" -> "ב", "כל 1" -> "כל") */
  before: string;
  text: string;
  /** how much of the text after the placeholder the form stands for */
  taken: number;
}

// i18n-keep-start: Hebrew letters and prefixes the rules compare with
const HE_WORD = /^([ \u00a0])([\u05d0-\u05ea]+)(?![\u05d0-\u05ea\u05f3\u05f4'"\u05be-])/;
/** One to three one-letter prefixes joined to the number ("ב־{n}", "ומ-{n}"): they join the word instead. */
const HE_PREFIX = /(^|[\s("\u201c\u00b7])([ובלמכהש]{1,3})[\u05be-]$/;
/** What may stand before a number that becomes a word: a start, a space, an opening sign. A "/", a range or a sign keeps its digit. */
const FREE = /(?:^|[\s(["\u201c\u00b7:])$/;
/** RELEASE-2660-FIX: the number after "מתוך" is a total, not a count of the words after it - "{a} מתוך {n} מצלמות מחוברות" with 1 reads
 * "1 מתוך 1 מצלמות מחוברות", never "1 מתוך מצלמה אחת מחוברת". Its digit and the words after it stay as written. */
const TOTAL = /(?:^|[\s(\u00b7])ו?מתוך\s$/;

/** The words after a counted noun that agree with it ("מנותקות", "לא נשלחו", "שנבחרו", "הפתוחים"), in the singular. `g`: the noun's gender, null
 * without a noun (then the first word that tells it decides). `verbs`: false when the noun stands after ב / ל / מ - the verb then has
 * another subject ("ל־{n} אנשים ישתנו ההרשאות"). */
function heAgree(L: Lexicon, rest: string, g: Gender | null, verbs = true): { text: string; taken: number; hit: boolean; g: Gender } {
  const words: { space: string; lead: string; a: { m: string; f: string; g?: Gender } | null; raw: string }[] = [];
  let at = 0;
  let last = 0;
  for (let m = HE_WORD.exec(rest); m; m = HE_WORD.exec(rest.slice(at))) {
    const w = m[2];
    const lead = !L.agree.has(w) && w.length > 3 && 'השו'.includes(w[0]) ? w[0] : '';
    const a = L.agree.get(w.slice(lead.length)) ?? null;
    const of = w === 'של' || w === 'עם' ? HE_WORD.exec(rest.slice(at + m[0].length)) : null; // "שאלות של ספקים ממתינות": both words are passed over
    if (a ? (a.g ? !!g && a.g !== g : !verbs) : !of && !L.through.has(w)) break; // "סיסמאות מוצפנות של חשבונות מקומיים": the last word is not the noun's
    const raw = of ? m[0] + of[0] : m[0];
    words.push({ space: m[1], lead, a, raw });
    at += raw.length;
    if (a) last = words.length;
  }
  words.length = last;
  const as = g ?? words.find((w) => w.a?.g)?.a?.g ?? 'm';
  return { text: words.map((w) => (w.a ? `${w.space}${w.lead}${w.a[as]}` : w.raw)).join(''), taken: words.reduce((n, w) => n + w.raw.length, 0), hit: last > 0, g: as };
}

/** The verb right before the number, when the counted noun is its subject ("נמצאו {n} התאמות" -> "נמצאה התאמה אחת"): it opens the sentence or a
 * part of it, or follows a "where" ("בסוף המשמרת היו פתוחות {n} בקשות"). */
const HE_LEAD = /(^|[.\u00b7;:,(\n!?\u2013-]\s?|(?:^|\s)ב\S+\s|\s)((?:לא|כבר|כרגע|עכשיו)\s)?(היו\s)?([\u05d0-\u05ea]+)((?:\s(?:עוד|לפחות|כבר))?\s)$/;
function heLead(L: Lexicon, before: string, noun: Noun | null, g: Gender): string {
  const m = HE_LEAD.exec(before);
  if (!m) return before;
  const [whole, start, not = '', were = '', verb, tail] = m;
  const a = L.agree.get(verb);
  if (!a || L.subjectFirst.has(verb)) return before;
  if (noun && L.time.has(noun.one) && !L.timeLeft.has(verb)) return before;
  if (start === ' ' && !not && !were) return before; // a subject stands before it
  return `${before.slice(0, before.length - whole.length)}${start}${not}${were ? `${L.agree.get('היו')![g]} ` : ''}${a[g]}${tail}`;
}

/** Whether the number is the name of the thing before it ("בעמדה 1", "Floor 2"), not a count of what follows. */
const isName = (L: Lexicon, before: string) => {
  const w = /(?:^|[^\u05d0-\u05eaA-Za-z])([\u05d0-\u05ea]+|[A-Za-z]+)\s$/.exec(before)?.[1].toLowerCase();
  return !!w && (L.named.has(w) || (/^[והבלמכש]/.test(w) && L.named.has(w.slice(1))));
};

function heForm(L: Lexicon, before: string, rest: string, value: 1 | 2): Form | null {
  const prefix = HE_PREFIX.exec(before);
  const signed = /[+\u2212\u00b1]$/.test(before); // "+1 ישות": the digit stays, the word follows it
  if (!prefix && !signed && !FREE.test(before)) return null;
  const first = HE_WORD.exec(rest);
  if (!first) return null;
  const word = first[2];
  const verbs = !prefix || !/[בלכמ]/.test(prefix[2]);
  /** the form in its place: after a joined prefix the maqaf goes ("ב־1 קומות" -> "בקומה אחת"), and ב / ל / כ swallow the article */
  const put = (text: string, taken: number, as: Noun | null = null, g: Gender = as?.g ?? 'm'): Form => {
    if (!prefix) return { before: value === 1 && !signed ? heLead(L, before, as, g) : before, text: signed && value === 1 ? `1 ${text}` : text, taken };
    const t = text[0] === 'ה' && /[בלכ]$/.test(prefix[2]) && !L.noun.has(word) ? text.slice(1) : text;
    return { before: before.slice(0, -1), text: t, taken };
  };
  let noun = L.noun.get(word);
  let article = '';
  if (!noun && word[0] === 'ה') {
    noun = L.noun.get(word.slice(1));
    if (noun) article = 'ה';
  }
  if (value === 2) return noun?.two && !signed ? put(article + noun.two, first[0].length, noun) : null;
  // a construct: the number after the word that follows it
  const next = HE_WORD.exec(rest.slice(first[0].length));
  if (next) {
    const whole = L.pair.get(`${word} ${next[2]}`);
    const head = whole ?? L.pair.get(word);
    if (head) {
      const name = whole ? whole.one : `${head.one} ${next[2]}`;
      const taken = first[0].length + next[0].length;
      const tail = heAgree(L, rest.slice(taken), head.g, verbs);
      return put(`${name} ${head.g === 'f' ? 'אחת' : 'אחד'}${tail.text}`, taken + tail.taken, head);
    }
  } else if (L.pair.has(word)) {
    const name = L.pair.get(word)!;
    return put(`${name.one} ${name.g === 'f' ? 'אחת' : 'אחד'}`, first[0].length, name);
  }
  if (!noun) {
    // no noun after the number ("{n} פעילים", "{n} לא נשלחו"): the number stays, the words follow it; "{n} האחרונים" is "האחרון"
    const alone = heAgree(L, rest, null, verbs);
    if (!alone.hit) return null;
    return word[0] === 'ה' && !L.agree.has(word) ? put(alone.text.slice(1), alone.taken, null, alone.g) : { before, text: `1${alone.text}`, taken: alone.taken };
  }
  const tail = heAgree(L, rest.slice(first[0].length), noun.g, verbs);
  const each = /(?:^|\s)כל $/.test(before); // "כל {n} ימים" -> "כל יום"; "כל {n} הקבצים" -> "הקובץ"
  const number = article || each || signed ? '' : noun.g === 'f' ? ' אחת' : ' אחד';
  const form = put(`${article}${noun.one}${number}${tail.text}`, first[0].length + tail.taken, noun);
  return article && each ? { ...form, before: before.slice(0, -3) } : form;
}
// i18n-keep-end

const EN_WORD = /^([ \u00a0])([A-Za-z][A-Za-z'\u2019-]*)(?![A-Za-z=])/;
/** Words that end the noun phrase after a number: no counted noun past them. */
const EN_BREAK = new Set('a an and are as at be been between both by can did do for from had has have in into is its no not of off on or over pass per than that the their then this to two until was were which while will with without'.split(' '));
const EN_OF = /^ (?:of|in|on) the [a-z]+(?: [a-z]+)?(?= (?:are|were|have|aren't|weren't|haven't) )/;
const EN_THROUGH = new Set(['still', 'also', 'already', 'now', 'that', 'which', 'just']);

function enForm(L: Lexicon, before: string, rest: string): Form | null {
  if (/[\d.\u2013/-]$/.test(before)) return null; // a range, a decimal, a fraction ("{a}/{n} cameras": RELEASE-2660-FIX, as in Hebrew)
  // no noun, the verb follows the number: "{n} are off", "{n} need a look", "{n} of them are waiting"
  const bare = /^((?: of (?:them|these))? )([a-z']+)(?![A-Za-z=])/.exec(rest);
  const said = bare && L.enVerb.get(bare[2]);
  if (said && ![...L.enNoun.values()].includes(bare[2])) return { before, text: `1${bare[1]}${said}`, taken: bare[0].length };
  let at = 0;
  let text = '';
  let found = false;
  for (let i = 0; i < 4 && !found; i += 1) {
    const m = EN_WORD.exec(rest.slice(at));
    if (!m) break;
    const w = m[2];
    const low = w.toLowerCase();
    const dash = low.lastIndexOf('-') + 1; // "camera-days": its last word is counted
    const whole = L.enNoun.get(low);
    const one = whole ?? (dash ? L.enNoun.get(low.slice(dash)) : undefined);
    if (one) {
      const head = whole ? 0 : dash;
      // the word's own case: "NVRs" -> "NVR", "People" -> "Person"
      text += m[1] + w.slice(0, head) + (low.startsWith(one, head) ? w.slice(head, head + one.length) : w[head] + one.slice(1));
      found = true;
    } else if (EN_BREAK.has(low)) return null;
    else text += m[0];
    at += m[0].length;
  }
  if (!found) return null;
  let passed = EN_OF.exec(rest.slice(at))?.[0] ?? ''; // "cameras of the floor are": the verb is the cameras'
  let pass = at + passed.length;
  for (let m = EN_WORD.exec(rest.slice(pass)); m; m = EN_WORD.exec(rest.slice(pass))) {
    const verb = L.enVerb.get(m[2].toLowerCase());
    pass += m[0].length;
    if (verb) {
      text += `${passed}${m[1]}${verb}`;
      at = pass;
      break;
    }
    if (!EN_THROUGH.has(m[2].toLowerCase())) break;
    passed += m[0];
  }
  // "every {n} days", "the last {n} hours": one of them needs no number
  if (/(?:^|[^A-Za-z])(?:every|last|past|next|first|previous)\s$/i.test(before)) return { before, text: text.slice(1), taken: at };
  // "All {n} steps" -> "The step"; "There are {n} alerts" -> "There is 1 alert"
  const all = /(^|[^A-Za-z])(a|A)ll\s$/.exec(before);
  if (all) return { before: `${before.slice(0, -4)}${all[2] === 'A' ? 'The' : 'the'}`, text, taken: at };
  const there = /(^|[^A-Za-z])([Tt]here )(are|were)(\s(?:still |now )?)$/.exec(before);
  if (there) return { before: `${before.slice(0, before.length - there[3].length - there[4].length)}${L.enVerb.get(there[3])}${there[4]}`, text: `1${text}`, taken: at };
  return { before, text: `1${text}`, taken: at };
}

const PLACEHOLDER = /\{(\w+)\}/g;
/** The mark `ltrNum` (i18n/bidi.ts) writes before a number in Hebrew text. */
const LRM = '\u200E';
const marked = (v: unknown): v is string => typeof v === 'string' && v[0] === LRM;
const small = (v: unknown): 0 | 1 | 2 => {
  const n = marked(v) ? v.slice(1) : v;
  return n === 1 || n === '1' ? 1 : n === 2 || n === '2' ? 2 : 0;
};

/** Whether any value is a count the forms know (the cheap test `fill` makes first). */
export function hasSmallCount(vars: Readonly<Record<string, unknown>>): boolean {
  for (const k in vars) if (small(vars[k])) return true;
  return false;
}

/** `text` with its placeholders filled, and the words after a count of one (two) in the form that count takes. A name without a value stays as written. */
export function fillCounted(text: string, vars: Readonly<Record<string, unknown>>): string {
  const L = lexicon();
  let out = '';
  let at = 0;
  for (const m of text.matchAll(PLACEHOLDER)) {
    if (m.index < at) continue;
    out += text.slice(at, m.index);
    at = m.index + m[0].length;
    const k = m[1];
    if (!(k in vars)) {
      out += m[0];
      continue;
    }
    const n = isName(L, out) || TOTAL.test(out) ? 0 : small(vars[k]);
    const rest = n ? text.slice(at) : '';
    const form = n ? (heForm(L, out, rest, n) ?? (n === 1 ? enForm(L, out, rest) : null)) : null;
    if (form) {
      out = form.before + (marked(vars[k]) && form.text[0] === '1' ? LRM : '') + form.text;
      at += form.taken;
    } else out += String(vars[k]);
  }
  return out + text.slice(at);
}
