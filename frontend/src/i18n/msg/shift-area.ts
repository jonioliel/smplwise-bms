// SHIFT-SCREENS-2820: the English of the shift area's texts - the Hebrew text as written in the template -> its English.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/shift-area', packTable<typeof import('../lang/en/i18n/msg/shift-area').en>('en', 'i18n/msg/shift-area', 'en'));
