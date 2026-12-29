// FLOOR-SUBAREAS-2850: the texts of the home screen and of the room about the sub-areas of a floor. The settings and the filter trees have their own
// (msg/sub-areas.ts). Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/sub-areas-home', packTable<typeof import('../lang/en/i18n/msg/sub-areas-home').en>('en', 'i18n/msg/sub-areas-home', 'en'));
