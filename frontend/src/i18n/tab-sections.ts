/**
 * TABSET-293: the words of the tab registry (הגדרות › כללי › לשוניות): one card per navigation section - its name and the surface it
 * shows on - plus the short notes the editor adds under a card. Hebrew first; English, Arabic and Russian columns follow the document
 * language (a missing key falls back to the Hebrew). The Arabic and Russian columns are an INITIAL translation and need a native review
 * (dev-marked). `{name}` placeholders are filled by `tst(key, { name })`. Operator wording only: no platform name.
 */
import { docLang, fill, registerCatalogue } from './core';
import { NAV_TST } from './nav-labels'; // CR-NAV-LABELS-2436: the shell's labels live there
import { packTable, withEntries } from './lang-packs';

const he = {
  areasLabel: NAV_TST.he.areasLabel,
  areasWhere: NAV_TST.he.areasWhere,
  devicesLabel: NAV_TST.he.devicesLabel,
  devicesWhere: NAV_TST.he.devicesWhere,
  securityLabel: NAV_TST.he.securityLabel,
  securityWhere: NAV_TST.he.securityWhere,
  securityLiveLabel: NAV_TST.he.securityLiveLabel,
  securityLiveWhere: NAV_TST.he.securityLiveWhere,
  securityInvestigateLabel: NAV_TST.he.securityInvestigateLabel,
  securityInvestigateWhere: NAV_TST.he.securityInvestigateWhere,
  exploreLabel: NAV_TST.he.exploreLabel,
  exploreWhere: NAV_TST.he.exploreWhere,
  multimediaLabel: NAV_TST.he.multimediaLabel,
  multimediaWhere: NAV_TST.he.multimediaWhere,
  wiskeyLabel: NAV_TST.he.wiskeyLabel,
  wiskeyWhere: NAV_TST.he.wiskeyWhere,
  infraLabel: NAV_TST.he.infraLabel,
  infraWhere: NAV_TST.he.infraWhere,
  infraElectricityLabel: NAV_TST.he.infraElectricityLabel,
  infraElectricityWhere: NAV_TST.he.infraElectricityWhere,
  infraControlLabel: NAV_TST.he.infraControlLabel,
  infraControlWhere: NAV_TST.he.infraControlWhere,
  infraMeterLabel: NAV_TST.he.infraMeterLabel,
  infraMeterWhere: NAV_TST.he.infraMeterWhere,
  infraGeneratorLabel: NAV_TST.he.infraGeneratorLabel,
  infraGeneratorWhere: NAV_TST.he.infraGeneratorWhere,
  infraWaterLabel: NAV_TST.he.infraWaterLabel,
  infraWaterWhere: NAV_TST.he.infraWaterWhere,
  ticketsWhere: NAV_TST.he.ticketsWhere,
  ticketsSectionLabel: NAV_TST.he.ticketsSectionLabel,
  ticketsSectionWhere: NAV_TST.he.ticketsSectionWhere,
  ticketsScopesLabel: NAV_TST.he.ticketsScopesLabel,
  ticketsScopesWhere: NAV_TST.he.ticketsScopesWhere,
  tenantsStructureLabel: '{name} ‹ המבנה',
  tenantsStructureWhere: 'דפי עורך המבנה',
  tenantsStructureEdit: 'עריכת המבנה',
  tenantsStructureTypes: 'סוגים',
  tenantsStructureImport: 'ייבוא מקובץ',
  ticketsSingleRowLabel: 'שורת המקטעים למי שרואה מקטע אחד',
  ticketsSingleRowHint: 'שורת הדפים של המקטע מוצגת בכל מקרה',
  ticketsSingleRowHide: 'הסתרה (ברירת מחדל)',
  ticketsSingleRowShow: 'הצגה תמיד',
  customersCardLabel: NAV_TST.he.customersCardLabel,
  customersCardWhere: NAV_TST.he.customersCardWhere,
  customersMatchLabel: NAV_TST.he.customersMatchLabel,
  customersMatchWhere: NAV_TST.he.customersMatchWhere,
  customersPlaceLabel: NAV_TST.he.customersPlaceLabel,
  customersPlaceWhere: NAV_TST.he.customersPlaceWhere,
  systemLabel: NAV_TST.he.systemLabel,
  systemWhere: NAV_TST.he.systemWhere,
  systemSecurityLabel: NAV_TST.he.systemSecurityLabel,
  systemSecurityWhere: NAV_TST.he.systemSecurityWhere,
  noteOffered: 'לשונית מוצגת רק כשיש במערכת פריטים מסוגה; עד אז היא שומרת את המקום שנקבע לה.',
  level1Hint: 'הסרגל הראשון של כל אזור',
  level2Hint: 'הדפים של לייב, חקירה ותשתיות, ואבטחה בהגדרות',
};

type Key = keyof typeof he;

const en: Record<Key, string> = withEntries(packTable<typeof import('./lang/en/i18n/tab-sections').en>('en', 'i18n/tab-sections', 'en'), {
  areasLabel: NAV_TST.en.areasLabel,
  areasWhere: NAV_TST.en.areasWhere,
  devicesLabel: NAV_TST.en.devicesLabel,
  devicesWhere: NAV_TST.en.devicesWhere,
  securityLabel: NAV_TST.en.securityLabel,
  securityWhere: NAV_TST.en.securityWhere,
  securityLiveLabel: NAV_TST.en.securityLiveLabel,
  securityLiveWhere: NAV_TST.en.securityLiveWhere,
  securityInvestigateLabel: NAV_TST.en.securityInvestigateLabel,
  securityInvestigateWhere: NAV_TST.en.securityInvestigateWhere,
  exploreLabel: NAV_TST.en.exploreLabel,
  exploreWhere: NAV_TST.en.exploreWhere,
  multimediaLabel: NAV_TST.en.multimediaLabel,
  multimediaWhere: NAV_TST.en.multimediaWhere,
  wiskeyLabel: NAV_TST.en.wiskeyLabel,
  wiskeyWhere: NAV_TST.en.wiskeyWhere,
  infraLabel: NAV_TST.en.infraLabel,
  infraWhere: NAV_TST.en.infraWhere,
  infraElectricityLabel: NAV_TST.en.infraElectricityLabel,
  infraElectricityWhere: NAV_TST.en.infraElectricityWhere,
  infraControlLabel: NAV_TST.en.infraControlLabel,
  infraControlWhere: NAV_TST.en.infraControlWhere,
  infraMeterLabel: NAV_TST.en.infraMeterLabel,
  infraMeterWhere: NAV_TST.en.infraMeterWhere,
  infraGeneratorLabel: NAV_TST.en.infraGeneratorLabel,
  infraGeneratorWhere: NAV_TST.en.infraGeneratorWhere,
  infraWaterLabel: NAV_TST.en.infraWaterLabel,
  infraWaterWhere: NAV_TST.en.infraWaterWhere,
  ticketsWhere: NAV_TST.en.ticketsWhere,
  ticketsSectionLabel: NAV_TST.en.ticketsSectionLabel,
  ticketsSectionWhere: NAV_TST.en.ticketsSectionWhere,
  ticketsScopesLabel: NAV_TST.en.ticketsScopesLabel,
  ticketsScopesWhere: NAV_TST.en.ticketsScopesWhere,
  customersCardLabel: NAV_TST.en.customersCardLabel,
  customersCardWhere: NAV_TST.en.customersCardWhere,
  customersMatchLabel: NAV_TST.en.customersMatchLabel,
  customersMatchWhere: NAV_TST.en.customersMatchWhere,
  customersPlaceLabel: NAV_TST.en.customersPlaceLabel,
  customersPlaceWhere: NAV_TST.en.customersPlaceWhere,
  systemLabel: NAV_TST.en.systemLabel,
  systemWhere: NAV_TST.en.systemWhere,
  systemSecurityLabel: NAV_TST.en.systemSecurityLabel,
  systemSecurityWhere: NAV_TST.en.systemSecurityWhere,
});

// initial translation - needs a native review (dev-marked)
const ar: Record<Key, string> = withEntries(packTable<typeof import('./lang/ar/i18n/tab-sections').ar>('ar', 'i18n/tab-sections', 'ar'), {
  areasLabel: NAV_TST.ar.areasLabel,
  areasWhere: NAV_TST.ar.areasWhere,
  devicesLabel: NAV_TST.ar.devicesLabel,
  devicesWhere: NAV_TST.ar.devicesWhere,
  securityLabel: NAV_TST.ar.securityLabel,
  securityWhere: NAV_TST.ar.securityWhere,
  securityLiveLabel: NAV_TST.ar.securityLiveLabel,
  securityLiveWhere: NAV_TST.ar.securityLiveWhere,
  securityInvestigateLabel: NAV_TST.ar.securityInvestigateLabel,
  securityInvestigateWhere: NAV_TST.ar.securityInvestigateWhere,
  exploreLabel: NAV_TST.ar.exploreLabel,
  exploreWhere: NAV_TST.ar.exploreWhere,
  multimediaLabel: NAV_TST.ar.multimediaLabel,
  multimediaWhere: NAV_TST.ar.multimediaWhere,
  wiskeyLabel: NAV_TST.ar.wiskeyLabel,
  wiskeyWhere: NAV_TST.ar.wiskeyWhere,
  infraLabel: NAV_TST.ar.infraLabel,
  infraWhere: NAV_TST.ar.infraWhere,
  infraElectricityLabel: NAV_TST.ar.infraElectricityLabel,
  infraElectricityWhere: NAV_TST.ar.infraElectricityWhere,
  infraControlLabel: NAV_TST.ar.infraControlLabel,
  infraControlWhere: NAV_TST.ar.infraControlWhere,
  infraMeterLabel: NAV_TST.ar.infraMeterLabel,
  infraMeterWhere: NAV_TST.ar.infraMeterWhere,
  infraGeneratorLabel: NAV_TST.ar.infraGeneratorLabel,
  infraGeneratorWhere: NAV_TST.ar.infraGeneratorWhere,
  infraWaterLabel: NAV_TST.ar.infraWaterLabel,
  infraWaterWhere: NAV_TST.ar.infraWaterWhere,
  ticketsWhere: NAV_TST.ar.ticketsWhere,
  ticketsSectionLabel: NAV_TST.ar.ticketsSectionLabel,
  ticketsSectionWhere: NAV_TST.ar.ticketsSectionWhere,
  ticketsScopesLabel: NAV_TST.ar.ticketsScopesLabel,
  ticketsScopesWhere: NAV_TST.ar.ticketsScopesWhere,
  customersCardLabel: NAV_TST.ar.customersCardLabel,
  customersCardWhere: NAV_TST.ar.customersCardWhere,
  customersMatchLabel: NAV_TST.ar.customersMatchLabel,
  customersMatchWhere: NAV_TST.ar.customersMatchWhere,
  customersPlaceLabel: NAV_TST.ar.customersPlaceLabel,
  customersPlaceWhere: NAV_TST.ar.customersPlaceWhere,
  systemLabel: NAV_TST.ar.systemLabel,
  systemWhere: NAV_TST.ar.systemWhere,
  systemSecurityLabel: NAV_TST.ar.systemSecurityLabel,
  systemSecurityWhere: NAV_TST.ar.systemSecurityWhere,
});

// initial translation - needs a native review (dev-marked)
const ru: Record<Key, string> = withEntries(packTable<typeof import('./lang/ru/i18n/tab-sections').ru>('ru', 'i18n/tab-sections', 'ru'), {
  areasLabel: NAV_TST.ru.areasLabel,
  areasWhere: NAV_TST.ru.areasWhere,
  devicesLabel: NAV_TST.ru.devicesLabel,
  devicesWhere: NAV_TST.ru.devicesWhere,
  securityLabel: NAV_TST.ru.securityLabel,
  securityWhere: NAV_TST.ru.securityWhere,
  securityLiveLabel: NAV_TST.ru.securityLiveLabel,
  securityLiveWhere: NAV_TST.ru.securityLiveWhere,
  securityInvestigateLabel: NAV_TST.ru.securityInvestigateLabel,
  securityInvestigateWhere: NAV_TST.ru.securityInvestigateWhere,
  exploreLabel: NAV_TST.ru.exploreLabel,
  exploreWhere: NAV_TST.ru.exploreWhere,
  multimediaLabel: NAV_TST.ru.multimediaLabel,
  multimediaWhere: NAV_TST.ru.multimediaWhere,
  wiskeyLabel: NAV_TST.ru.wiskeyLabel,
  wiskeyWhere: NAV_TST.ru.wiskeyWhere,
  infraLabel: NAV_TST.ru.infraLabel,
  infraWhere: NAV_TST.ru.infraWhere,
  infraElectricityLabel: NAV_TST.ru.infraElectricityLabel,
  infraElectricityWhere: NAV_TST.ru.infraElectricityWhere,
  infraControlLabel: NAV_TST.ru.infraControlLabel,
  infraControlWhere: NAV_TST.ru.infraControlWhere,
  infraMeterLabel: NAV_TST.ru.infraMeterLabel,
  infraMeterWhere: NAV_TST.ru.infraMeterWhere,
  infraGeneratorLabel: NAV_TST.ru.infraGeneratorLabel,
  infraGeneratorWhere: NAV_TST.ru.infraGeneratorWhere,
  infraWaterLabel: NAV_TST.ru.infraWaterLabel,
  infraWaterWhere: NAV_TST.ru.infraWaterWhere,
  ticketsWhere: NAV_TST.ru.ticketsWhere,
  ticketsSectionLabel: NAV_TST.ru.ticketsSectionLabel,
  ticketsSectionWhere: NAV_TST.ru.ticketsSectionWhere,
  ticketsScopesLabel: NAV_TST.ru.ticketsScopesLabel,
  ticketsScopesWhere: NAV_TST.ru.ticketsScopesWhere,
  customersCardLabel: NAV_TST.ru.customersCardLabel,
  customersCardWhere: NAV_TST.ru.customersCardWhere,
  customersMatchLabel: NAV_TST.ru.customersMatchLabel,
  customersMatchWhere: NAV_TST.ru.customersMatchWhere,
  customersPlaceLabel: NAV_TST.ru.customersPlaceLabel,
  customersPlaceWhere: NAV_TST.ru.customersPlaceWhere,
  systemLabel: NAV_TST.ru.systemLabel,
  systemWhere: NAV_TST.ru.systemWhere,
  systemSecurityLabel: NAV_TST.ru.systemSecurityLabel,
  systemSecurityWhere: NAV_TST.ru.systemSecurityWhere,
});

type TstLang = 'he' | 'en' | 'ar' | 'ru';

function tstLang(): TstLang {
  return docLang(['en', 'ar', 'ru']);
}

const TABLES: Record<TstLang, Partial<Record<Key, string>>> = { he, en, ar, ru };
/** The columns that are an initial, unreviewed translation. */
export const TST_DEV_MARKED: readonly TstLang[] = ['ar', 'ru'];

export function tst(key: Key, vars?: Record<string, string | number>, lang: TstLang = tstLang()): string {
  const raw = TABLES[lang][key] ?? he[key] ?? key;
  return fill(raw, vars);
}

export const TST_KEYS = Object.keys(he) as Key[];
export const TST_TABLES = TABLES;

registerCatalogue('i18n/tab-sections', { he, en, ar, ru }, TST_DEV_MARKED);
