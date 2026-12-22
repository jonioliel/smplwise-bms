// MOCKUP-2820 (MOCKUP): the English of the texts of the three parts of version 2.82 - the Hebrew text as written -> its English.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/mockup-2820', packTable<typeof import('../lang/en/i18n/msg/mockup-2820').en>('en', 'i18n/msg/mockup-2820', 'en'));
