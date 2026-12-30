// RENAME-PLACES-2860: the texts of the new name of a floor, a sub-area or a room (screens/place-rename.ts and the menus that open it). Read through
// `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/place-names', packTable<typeof import('../lang/en/i18n/msg/place-names').en>('en', 'i18n/msg/place-names', 'en'));
