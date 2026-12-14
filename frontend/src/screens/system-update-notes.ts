/**
 * WHATS-NEW-2640: the reading of the "What's new" card of הגדרות › עדכונים (screens/system-update.ts). Pure functions, no DOM, no
 * catalogue: the screen passes the reader's language and the kind labels in (tests/unit-whats-new-2640.spec.ts runs them in Node).
 *
 * The server (services/whats_new.py) sends each changelog entry in both languages where the changelog has both; the page shows the
 * reader's language and falls back to the other one, so an English-only line is shown rather than nothing. A long list is folded to
 * NOTE_ITEMS_SHOWN items behind "עוד" - the card never scrolls on its own.
 */
import type { NoteText, UpdateNote } from '../api/system-update';

export type NoteLang = 'he' | 'en';
export const NOTE_ITEMS_SHOWN = 4;
/** A leading "topic:" of at most this many characters is set apart ("וידאו חי: ..." -> "וידאו חי" + the rest). */
const TOPIC_MAX = 48;

interface NoteLine {
  text: string;
  lang: NoteLang;
}
interface NoteItemView extends NoteLine {
  topic: string;
  rest: string;
}
interface NoteGroupView {
  kind: string;
  /** '' = no heading (one untitled group of an early changelog form). */
  label: string;
  items: NoteItemView[];
}
interface NoteView {
  version: string;
  date: string | null;
  installed: boolean;
  restart: boolean;
  summary: NoteLine | null;
  groups: NoteGroupView[];
  /** items behind "עוד" while folded (0 once open) */
  hidden: number;
  /** items the server left out of a very long entry */
  more: number;
  /** the entry has more than NOTE_ITEMS_SHOWN items, so it folds */
  folds: boolean;
}

/** The reader's language, else the other one; null when neither has text. */
export function pickText(t: NoteText | null | undefined, lang: NoteLang): NoteLine | null {
  const other: NoteLang = lang === 'he' ? 'en' : 'he';
  const own = (t?.[lang] ?? '').trim();
  if (own) return { text: own, lang };
  const alt = (t?.[other] ?? '').trim();
  return alt ? { text: alt, lang: other } : null;
}

/** "וידאו חי: חיבור שנפל..." -> topic "וידאו חי", rest "חיבור שנפל..."; no topic when the prefix is long or a sentence of its own. */
export function topicOf(text: string): { topic: string; rest: string } {
  const i = text.indexOf(': ');
  if (i < 2 || i > TOPIC_MAX) return { topic: '', rest: text };
  const topic = text.slice(0, i);
  if (/[.!?;:]/.test(topic)) return { topic: '', rest: text };
  return { topic, rest: text.slice(i + 2) };
}

/** The entries of the card: the bundled newer versions (newest first) and the running version's own entry. */
export function splitNotes(notes: readonly UpdateNote[] | null | undefined): { newer: UpdateNote[]; own: UpdateNote | null } {
  const list = Array.isArray(notes) ? notes : [];
  return { newer: list.filter((n) => !n.installed), own: list.find((n) => n.installed) ?? null };
}

/** The page reading of one entry in `lang`; folded to `limit` items unless `open`. `kindLabel` names a known kind ('' for none). */
export function noteView(n: UpdateNote, lang: NoteLang, open: boolean, kindLabel: (kind: string) => string, limit = NOTE_ITEMS_SHOWN): NoteView {
  const lines: { kind: string; label: string; line: NoteLine }[] = [];
  for (const it of n.items ?? []) {
    const line = pickText(it, lang);
    if (!line) continue;
    const label = it.kind === 'other' ? (pickText(it.label, lang)?.text ?? '') : kindLabel(it.kind);
    lines.push({ kind: it.kind, label, line });
  }
  const folds = lines.length > limit;
  const shown = folds && !open ? lines.slice(0, limit) : lines;
  const groups: NoteGroupView[] = [];
  for (const { kind, label, line } of shown) {
    const last = groups[groups.length - 1];
    const item: NoteItemView = { ...line, ...topicOf(line.text) };
    if (last && last.kind === kind && last.label === label) last.items.push(item);
    else groups.push({ kind, label, items: [item] });
  }
  return {
    version: n.version,
    date: n.date ?? null,
    installed: n.installed === true,
    restart: n.platform_restart === true,
    summary: pickText(n.summary, lang),
    groups,
    hidden: lines.length - shown.length,
    more: Math.max(0, Number(n.more) || 0),
    folds,
  };
}
