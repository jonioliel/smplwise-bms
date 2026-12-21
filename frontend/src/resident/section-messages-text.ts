/**
 * TENANTS-MSG-2690: the words of the residents' page's messages feed (src/resident/section-messages.ts). The residents' page is its own
 * bundle and imports nothing outside src/resident (row PAGE's guard), so the words sit here, Hebrew and English side by side, one entry
 * per key (the page's own text.ts style).
 */
import { fill, pick, type Lang, type Words } from './text';

/** The page's languages (TENANTS-RESIDENT-LANG-AR-RU-2750: Arabic and Russian read the page's packs through `pick`). */
export type ResidentLang = Lang;

const WORDS = {
  title: { he: 'הודעות מהבניין', en: 'Messages from the building' },
  empty: { he: 'אין הודעות כרגע', en: 'No messages right now' },
  emptyHint: { he: 'הודעות מהנהלת הבניין יופיעו כאן', en: 'Messages from the building management appear here' },
  loadError: { he: 'לא ניתן לטעון את ההודעות', en: 'Could not load the messages' },
  offline: { he: 'אין חיבור כרגע. ההודעות יופיעו כשהחיבור יחזור.', en: 'No connection right now. The messages appear when it is back.' },
  loading: { he: 'טוען הודעות…', en: 'Loading messages…' },
  retry: { he: 'נסה שוב', en: 'Try again' },
  unread: { he: 'חדשה', en: 'New' },
  urgent: { he: 'דחוף', en: 'Urgent' },
  reminded: { he: 'תזכורת', en: 'Reminder' },
  'from.management': { he: 'הנהלת הבניין', en: 'Building management' },
  'from.committee': { he: 'הוועד', en: 'The committee' },
  read: { he: 'נקראה', en: 'Read' },
  older: { he: 'הודעות קודמות', en: 'Older messages' },
  readError: { he: 'הסימון לא נשמר. אפשר לנסות שוב.', en: 'The mark was not saved. You can try again.' },
  unreadCount: { he: '{n} הודעות חדשות', en: '{n} new messages' },
} as const satisfies Record<string, Words>;
export type MessagesKey = keyof typeof WORDS;

/** One word in one language; `{name}` places take the given values as plain text. */
export function rm(lang: ResidentLang, key: MessagesKey, vars: Record<string, string | number> = {}): string {
  return fill(pick(lang, WORDS[key]), vars);
}

/** Who sent it, in words (an unknown author reads as the building management). */
export function authorText(lang: ResidentLang, author: string): string {
  return rm(lang, author === 'committee' ? 'from.committee' : 'from.management');
}
