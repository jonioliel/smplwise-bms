// FLOOR-SUBAREAS-2850: the texts of the sub-areas of a floor - the Hebrew text as written in the template -> its English.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/sub-areas', packTable<typeof import('../lang/en/i18n/msg/sub-areas').en>('en', 'i18n/msg/sub-areas', 'en'));
