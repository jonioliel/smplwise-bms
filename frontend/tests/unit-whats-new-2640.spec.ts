import { test, expect } from '@playwright/test';
import type { UpdateNote } from '../src/api/system-update';
import { NOTE_ITEMS_SHOWN, noteView, pickText, splitNotes, topicOf } from '../src/screens/system-update-notes';
import { en as EN_TABLE } from '../src/i18n/lang/en/i18n/msg/system-b';

// WHATS-NEW-2640: the page reading of the "What's new" card (screens/system-update-notes.ts). Node only, synthetic entries in the
// shape services/whats_new.py sends (tests/test_whats_new_2640.py pins the server side). The reader's language first, else the other
// one - never nothing; a long list folds behind "עוד"; the running version's entry is told apart from the bundled newer ones.

const LABELS: Record<string, string> = { new: 'חדש', improved: 'שופר', fixed: 'תוקן', changed: 'השתנה', security: 'אבטחה' };
const kindLabel = (k: string) => LABELS[k] ?? '';
const en: Record<string, string> = EN_TABLE;

function note(over: Partial<UpdateNote> = {}): UpdateNote {
  return {
    version: '2.64.0',
    date: '2026-12-19',
    installed: true,
    platform_restart: false,
    summary: { he: 'תקציר בעברית.', en: 'An English summary.' },
    items: [
      { kind: 'new', label: null, he: 'הוכחת הקלטה: בדיקה לילית לכל מצלמה.', en: 'Recording proof: a nightly check per camera.' },
      { kind: 'new', label: null, he: 'סיכום משמרת.', en: 'Shift summary.' },
      { kind: 'improved', label: null, he: null, en: 'English only: a line without Hebrew.' },
      { kind: 'fixed', label: null, he: 'רק בעברית.', en: null },
      { kind: 'fixed', label: null, he: null, en: null },
      { kind: 'other', label: { he: null, en: 'Video' }, he: 'וידאו.', en: 'Video.' },
    ],
    more: 0,
    ...over,
  };
}

test.describe('WHATS-NEW-2640: the "What\'s new" card reading', () => {
  test('the reader\'s language first, the other one rather than nothing', () => {
    expect(pickText({ he: 'שלום', en: 'Hello' }, 'he')).toEqual({ text: 'שלום', lang: 'he' });
    expect(pickText({ he: 'שלום', en: 'Hello' }, 'en')).toEqual({ text: 'Hello', lang: 'en' });
    expect(pickText({ he: null, en: 'Hello' }, 'he')).toEqual({ text: 'Hello', lang: 'en' });
    expect(pickText({ he: 'שלום', en: '  ' }, 'en')).toEqual({ text: 'שלום', lang: 'he' });
    expect(pickText({ he: null, en: null }, 'he')).toBeNull();
    expect(pickText(null, 'en')).toBeNull();
  });

  test('a short leading topic is set apart; a sentence or a long prefix is not', () => {
    expect(topicOf('וידאו חי: חיבור שנפל מתחבר שוב.')).toEqual({ topic: 'וידאו חי', rest: 'חיבור שנפל מתחבר שוב.' });
    expect(topicOf('Live video: a dropped connection reconnects.')).toEqual({ topic: 'Live video', rest: 'a dropped connection reconnects.' });
    expect(topicOf('No topic here.')).toEqual({ topic: '', rest: 'No topic here.' });
    expect(topicOf('A whole sentence. Then: more')).toEqual({ topic: '', rest: 'A whole sentence. Then: more' });
    const long = `${'x'.repeat(60)}: rest`;
    expect(topicOf(long)).toEqual({ topic: '', rest: long });
    expect(topicOf('a: b').topic, 'a one-letter prefix is no topic').toBe('');
  });

  test('Hebrew page: groups by kind in order, the empty line dropped, folded after the first items', () => {
    const v = noteView(note(), 'he', false, kindLabel);
    expect(v.version).toBe('2.64.0');
    expect(v.installed).toBe(true);
    expect(v.summary).toEqual({ text: 'תקציר בעברית.', lang: 'he' });
    expect(NOTE_ITEMS_SHOWN).toBe(4);
    expect(v.folds).toBe(true);
    expect(v.hidden).toBe(1); // five lines with text (one has none), four shown
    expect(v.groups.map((g) => [g.kind, g.label, g.items.length])).toEqual([['new', 'חדש', 2], ['improved', 'שופר', 1], ['fixed', 'תוקן', 1]]);
    expect(v.groups[0].items[0]).toEqual({ text: 'הוכחת הקלטה: בדיקה לילית לכל מצלמה.', lang: 'he', topic: 'הוכחת הקלטה', rest: 'בדיקה לילית לכל מצלמה.' });
    expect(v.groups[1].items[0]).toMatchObject({ lang: 'en', text: 'English only: a line without Hebrew.' });
  });

  test('open: every line, an "other" section keeps its own heading in the reader\'s language (else the other)', () => {
    const v = noteView(note(), 'he', true, kindLabel);
    expect(v.hidden).toBe(0);
    expect(v.folds).toBe(true);
    expect(v.groups.map((g) => [g.kind, g.label])).toEqual([['new', 'חדש'], ['improved', 'שופר'], ['fixed', 'תוקן'], ['other', 'Video']]);
    expect(v.groups[3].items[0]).toMatchObject({ lang: 'he', text: 'וידאו.' });
  });

  test('English page: English text, Hebrew only where there is no English', () => {
    const v = noteView(note(), 'en', true, (k) => en[LABELS[k]] ?? '');
    expect(v.summary).toEqual({ text: 'An English summary.', lang: 'en' });
    expect(v.groups.map((g) => g.label)).toEqual(['New', 'Improved', 'Fixed', 'Video']);
    expect(v.groups[2].items[0]).toMatchObject({ lang: 'he', text: 'רק בעברית.' });
  });

  test('a short entry does not fold; an untitled group has no heading; the server cap is counted', () => {
    const v = noteView(note({ items: [{ kind: 'other', label: null, he: 'שורה.', en: 'A line.' }], more: 3, summary: { he: null, en: null } }), 'he', false, kindLabel);
    expect(v.folds).toBe(false);
    expect(v.hidden).toBe(0);
    expect(v.summary).toBeNull();
    expect(v.groups).toEqual([{ kind: 'other', label: '', items: [{ text: 'שורה.', lang: 'he', topic: '', rest: 'שורה.' }] }]);
    expect(v.more).toBe(3);
    expect(noteView(note({ more: Number.NaN }), 'he', false, kindLabel).more).toBe(0);
  });

  test('the running version is told apart from the bundled newer ones; no notes is no entry', () => {
    const own = note();
    const newer = note({ version: '2.64.1', installed: false });
    expect(splitNotes([newer, own])).toEqual({ newer: [newer], own });
    expect(splitNotes([newer])).toEqual({ newer: [newer], own: null });
    expect(splitNotes(undefined)).toEqual({ newer: [], own: null });
    expect(splitNotes(null)).toEqual({ newer: [], own: null });
  });

  test('every new text of the card has its English', () => {
    for (const he of ['מה חדש בגרסה הזו', 'מותקנת', 'חדש', 'שופר', 'תוקן', 'השתנה', 'אבטחה', 'פחות', 'עוד ({n})',
      'הפירוט של גרסה {v} יוצג כאן אחרי העדכון.', 'ועוד {n} שינויים שלא מוצגים כאן.']) {
      expect(en[he], he).toBeTruthy();
    }
    expect(en['הפירוט של גרסה {v} יוצג כאן אחרי העדכון.']).toContain('{v}');
  });
});
