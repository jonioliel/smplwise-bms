// SCHEDULE-AREA-SCREEN-2850: the English of the texts of a schedule on a whole area - the Hebrew text as written in the template -> its English.
// Read through `tr()` (i18n/msg.ts); a text missing here stays Hebrew in the English interface. Terms: docs/i18n/GLOSSARY_EN.md.
import { msgCatalogue } from '../msg';
import { packTable } from '../lang-packs';

export const tr = msgCatalogue('msg/schedule-targets', packTable<typeof import('../lang/en/i18n/msg/schedule-targets').en>('en', 'i18n/msg/schedule-targets', 'en'), {
  ar: packTable<typeof import('../lang/ar/i18n/msg/schedule-targets').ar>('ar', 'i18n/msg/schedule-targets', 'ar'), // initial translation - needs a native review (dev-marked)
  ru: packTable<typeof import('../lang/ru/i18n/msg/schedule-targets').ru>('ru', 'i18n/msg/schedule-targets', 'ru'), // initial translation - needs a native review (dev-marked)
});
