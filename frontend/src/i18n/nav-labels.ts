/**
 * CR-NAV-LABELS-2436 (review 07:F3, 08:F02): the labels the shell's navigation needs, and only those - so `shell/nav.ts` (and
 * `api/notifications.ts`) no longer pull fifteen whole dictionaries into the entry chunk for one tab name each.
 *
 * This module is the ONE home of these strings: each dictionary keeps its key and reads the value from the table here
 * (`tab: NAV_XT.he.tab`), so no string exists twice and every getter of a dictionary (`xt('tab')`, `XT_TABLES`, `XT_KEYS`) answers
 * as before. The getters below follow each dictionary's own rule word for word: the document language (two or four columns), a
 * missing column falls back to the Hebrew, `{var}`s are filled last, and the tickets families render the module's configured name
 * with tn() (owner decision D33).
 *
 * It imports nothing but tickets/naming.ts (which imports nothing): a dictionary imports this module, so this module must never
 * import a dictionary (a cycle would read a table before it exists). The two labels whose dictionaries this branch may not edit
 * (`i18n/he.ts`, `tickets/rfq-text.ts`) are read through `i18n/nav-label-bridges.ts`.
 */
import { DEFAULT_TICKET_NAMES, onTicketNames, ticketNames, tn, type TicketLang } from '../tickets/naming';
// merge of main into the i18n branches (CR-I18N-CAL-ELEC-2441): the detector and the filler are core's (CR-I18N-CORE; core.ts imports nothing, so this module stays cycle-free)
import { docLangRaw as docLang, fill, setCountNames, type Vars } from './core';

// TEXTS-FLAKES-2660: a count of one ("{n} {tickets}") is written with the singular of the module's name in use. naming.ts imports nothing, and
// every text of the tickets module is read through this file, so the two meet here.
onTicketNames(() => setCountNames([ticketNames('he'), ticketNames('en')].map((n) => ({ many: n.many, one: n.one, g: n.gender === 'm' ? 'm' : 'f' }))));

type Lang2 = 'he' | 'en';
type Lang4 = 'he' | 'en' | 'ar' | 'ru';

/** The two-column rule (insights, transit, cross-section, presence, incidents, the tickets screens): English or the product's Hebrew. */
function lang2(): Lang2 {
  return docLang().startsWith('en') ? 'en' : 'he';
}
/** The four-column rule (external access, door windows, announce, tab registry, maintenance). */
function lang4(): Lang4 {
  const l = docLang();
  return l.startsWith('en') ? 'en' : l.startsWith('ar') ? 'ar' : l.startsWith('ru') ? 'ru' : 'he';
}
/** A tickets-family template: the document's column (Hebrew when English lacks it), the module's name rendered, then `{var}`s. */
function named<K extends string>(table: Record<Lang2, Partial<Record<K, string>>>, key: K, vars?: Vars): string {
  const lang = ticketsLang();
  const raw = (lang === 'en' ? table.en[key] : undefined) ?? table.he[key] ?? key;
  return fill(tn(raw, lang as TicketLang), vars);
}

/** The language of the tickets screens: the document's (English or the product's Hebrew). tickets/text.ts re-exports it. */
export function ticketsLang(): 'he' | 'en' {
  return lang2();
}

/** tickets/text.ts (+ hdTitle of tickets/text-s4.ts): the area, its scopes, its four sections and two pages - templates rendered by tn(). */
export type NavTtKey = 'area' | 'settingsTab' | 'tabMine' | 'tabDepartment' | 'tabAll' | 'secRequests' | 'secRequestsShort' | 'secRequestsNamed' | 'secMaintenance' | 'secMaintenanceShort' | 'secVendors' | 'secVendorsShort' | 'secReports' | 'secReportsShort' | 'pageList' | 'hdTitle';
export const NAV_TT: Record<Lang2, Record<NavTtKey, string>> = {
  he: {
    // i18n-keep-start: the Hebrew side of a table whose English is beside it
    area: '{module}',
    settingsTab: '{module}',
    tabMine: 'שלי',
    tabDepartment: 'המחלקה',
    tabAll: 'הכול',
    secRequests: 'בקשות',
    secRequestsShort: 'בקשות',
    secRequestsNamed: '{tickets}',
    secMaintenance: 'תחזוקה ובקרה',
    secMaintenanceShort: 'תחזוקה',
    secVendors: 'ספקים וכספים',
    secVendorsShort: 'ספקים',
    secReports: 'סקירה ודוחות',
    secReportsShort: 'סקירה',
    pageList: 'רשימה',
    hdTitle: 'מטפלים וספקים',
    // i18n-keep-end
  },
  en: {
    area: '{module}',
    settingsTab: '{module}',
    tabMine: 'Mine',
    tabDepartment: 'Department',
    tabAll: 'All',
    secRequests: 'Requests',
    secRequestsShort: 'Requests',
    secRequestsNamed: '{tickets}',
    secMaintenance: 'Maintenance & checks',
    secMaintenanceShort: 'Maintenance',
    secVendors: 'Vendors & finance',
    secVendorsShort: 'Vendors',
    secReports: 'Overview & reports',
    secReportsShort: 'Overview',
    pageList: 'List',
    hdTitle: 'Handlers and vendors',
  },
};

/** tickets/board-text.ts: the manager board tab. */
type NavBtKey = 'tabBoard';
export const NAV_BT: Record<Lang2, Record<NavBtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tabBoard: 'לוח מנהל',
  },
  en: {
    tabBoard: 'Board',
  },
};

/** tickets/overview-text.ts: the overview tab. */
type NavOtKey = 'tab';
export const NAV_OT: Record<Lang2, Record<NavOtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'סקירה',
  },
  en: {
    tab: 'Overview',
  },
};

/** tickets/cost-text.ts: the vendor accounts tab. */
type NavCtKey = 'vaTitle';
export const NAV_CT: Record<Lang2, Record<NavCtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    vaTitle: 'חשבון ספקים',
  },
  en: {
    vaTitle: 'Vendor accounts',
  },
};

/** i18n/access-external.ts: the external-access tab. */
type NavXtKey = 'tab';
export const NAV_XT: Record<Lang4, Record<NavXtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'גישת חוץ',
  },
  en: {
    tab: 'External access',
  },
  ar: {
    tab: 'وصول خارجي',
  },
  ru: {
    tab: 'Внешний доступ',
  },
};

/** i18n/door-windows.ts: the door-windows tab. */
type NavDwtKey = 'tab';
export const NAV_DWT: Record<Lang4, Record<NavDwtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'חלונות פתיחה',
  },
  en: {
    tab: 'Door windows',
  },
  ar: {
    tab: 'نوافذ فتح الأبواب',
  },
  ru: {
    tab: 'Окна открытия',
  },
};

/** i18n/announce.ts: the announce tab (`announceText().title`). */
type NavAnnounceKey = 'title';
export const NAV_ANNOUNCE: Record<Lang4, Record<NavAnnounceKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    title: 'הכרזות',
  },
  en: {
    title: 'Announcements',
  },
  ar: {
    title: 'الإعلانات',
  },
  ru: {
    title: 'Объявления',
  },
};

/** i18n/tab-sections.ts: the names and surfaces of the tab registry sections. */
export type NavTstKey = 'areasLabel' | 'areasWhere' | 'devicesLabel' | 'devicesWhere' | 'securityLabel' | 'securityWhere' | 'securityLiveLabel' | 'securityLiveWhere' | 'securityInvestigateLabel' | 'securityInvestigateWhere' | 'exploreLabel' | 'exploreWhere' | 'multimediaLabel' | 'multimediaWhere' | 'wiskeyLabel' | 'wiskeyWhere' | 'infraLabel' | 'infraWhere' | 'infraElectricityLabel' | 'infraElectricityWhere' | 'infraControlLabel' | 'infraControlWhere' | 'infraMeterLabel' | 'infraMeterWhere' | 'infraGeneratorLabel' | 'infraGeneratorWhere' | 'infraWaterLabel' | 'infraWaterWhere' | 'ticketsWhere' | 'ticketsSectionLabel' | 'ticketsSectionWhere' | 'ticketsScopesLabel' | 'ticketsScopesWhere' | 'customersCardLabel' | 'customersCardWhere' | 'customersMatchLabel' | 'customersMatchWhere' | 'customersPlaceLabel' | 'customersPlaceWhere' | 'systemLabel' | 'systemWhere' | 'systemSecurityLabel' | 'systemSecurityWhere' | 'infraElectricityAccountLabel' | 'infraElectricityAccountWhere' | 'infraWaterAccountLabel' | 'infraWaterAccountWhere' | 'infraWaterSettingsLabel' | 'infraWaterSettingsWhere' | 'systemInfraLabel' | 'systemInfraWhere';
export const NAV_TST: Record<Lang4, Record<NavTstKey, string>> = {
  he: {
    // i18n-keep-start: the Hebrew side of a table whose English is beside it
    areasLabel: 'ניווט ראשי',
    areasWhere: 'סרגל הצד ופס הניווט התחתון',
    devicesLabel: 'ראשי',
    devicesWhere: 'לשוניות המסך הראשי',
    securityLabel: 'אבטחה',
    securityWhere: 'הבחירה בראש אזור האבטחה',
    securityLiveLabel: 'אבטחה ‹ לייב',
    securityLiveWhere: 'לשוניות לייב',
    securityInvestigateLabel: 'אבטחה ‹ חקירה',
    securityInvestigateWhere: 'לשוניות חקירה',
    exploreLabel: 'מפה',
    exploreWhere: 'לשוניות המפה',
    multimediaLabel: 'מולטימדיה',
    multimediaWhere: 'לשוניות המולטימדיה',
    wiskeyLabel: 'WisKey',
    wiskeyWhere: 'לשוניות WisKey',
    infraLabel: 'תשתיות',
    infraWhere: 'לשוניות התשתיות',
    infraElectricityLabel: 'תשתיות ‹ מוני חשמל',
    infraElectricityWhere: 'דפי מוני החשמל',
    infraControlLabel: 'תשתיות ‹ בקרת מונים',
    infraControlWhere: 'התצוגות של בקרת המונים',
    infraMeterLabel: 'תשתיות ‹ דף מונה',
    infraMeterWhere: 'חלקי הדף של מונה אחד',
    infraGeneratorLabel: 'תשתיות ‹ גנרטור',
    infraGeneratorWhere: 'דפי הגנרטור',
    infraWaterLabel: 'תשתיות ‹ מים',
    infraWaterWhere: 'דפי מוני המים',
    ticketsWhere: 'לשוניות {name}',
    ticketsSectionLabel: '{name} ‹ {section}',
    ticketsSectionWhere: 'דפי {section}',
    ticketsScopesLabel: '{name} ‹ היקף הרשימה',
    ticketsScopesWhere: 'שלי · המחלקה · הכול ברשימת הבקשות',
    customersCardLabel: 'כרטיס לקוח',
    customersCardWhere: 'חלקי הכרטיס בטאבלט ובטלפון',
    customersMatchLabel: 'התאמת לקוחות לדיירים',
    customersMatchWhere: 'קבוצות ההתאמה',
    customersPlaceLabel: 'דיירים ועסקים ‹ טלפון',
    customersPlaceWhere: 'המעבר בין הבניין ליחידה',
    systemLabel: 'הגדרות',
    systemWhere: 'לשוניות ההגדרות',
    systemSecurityLabel: 'הגדרות ‹ אבטחה',
    systemSecurityWhere: 'לשוניות אבטחה בהגדרות',
    infraElectricityAccountLabel: 'תשתיות ‹ קבוצת מוני חשמל',
    infraElectricityAccountWhere: 'חלקי הדף של קבוצת מוני חשמל',
    infraWaterAccountLabel: 'תשתיות ‹ קבוצת מוני מים',
    infraWaterAccountWhere: 'חלקי הדף של קבוצת מוני מים',
    infraWaterSettingsLabel: 'תשתיות ‹ הגדרות המים',
    infraWaterSettingsWhere: 'חלקי הגדרות המים',
    systemInfraLabel: 'הגדרות ‹ תשתיות',
    systemInfraWhere: 'דפי הגדרות התשתיות',
    // i18n-keep-end
  },
  en: {
    areasLabel: 'Main navigation',
    areasWhere: 'The side rail and the bottom bar',
    devicesLabel: 'Home',
    devicesWhere: 'The home screen tabs',
    securityLabel: 'Security',
    securityWhere: 'The switch at the top of the security area',
    securityLiveLabel: 'Security › Live',
    securityLiveWhere: 'The live tabs',
    securityInvestigateLabel: 'Security › Investigation',
    securityInvestigateWhere: 'The investigation tabs',
    exploreLabel: 'Map',
    exploreWhere: 'The map tabs',
    multimediaLabel: 'Multimedia',
    multimediaWhere: 'The multimedia tabs',
    wiskeyLabel: 'WisKey',
    wiskeyWhere: 'The WisKey tabs',
    infraLabel: 'Infrastructure',
    infraWhere: 'The infrastructure tabs',
    infraElectricityLabel: 'Infrastructure › Electricity meters',
    infraElectricityWhere: 'The electricity meter pages',
    infraControlLabel: 'Infrastructure › Meter control',
    infraControlWhere: 'The views of meter control',
    infraMeterLabel: 'Infrastructure › Meter page',
    infraMeterWhere: 'The parts of a single meter\'s page',
    infraGeneratorLabel: 'Infrastructure › Generator',
    infraGeneratorWhere: 'The generator pages',
    infraWaterLabel: 'Infrastructure › Water',
    infraWaterWhere: 'The water meter pages',
    ticketsWhere: 'The {name} tabs',
    ticketsSectionLabel: '{name} › {section}',
    ticketsSectionWhere: 'The {section} pages',
    ticketsScopesLabel: '{name} › List scope',
    ticketsScopesWhere: 'Mine · Department · All on the request list',
    customersCardLabel: 'Customer card',
    customersCardWhere: 'The parts of the card on a tablet and a phone',
    customersMatchLabel: 'Matching customers to residents',
    customersMatchWhere: 'The groups of matches',
    customersPlaceLabel: 'Residents and businesses › Phone',
    customersPlaceWhere: 'The switch between the building and the unit',
    systemLabel: 'Settings',
    systemWhere: 'The settings tabs',
    systemSecurityLabel: 'Settings › Security',
    systemSecurityWhere: 'The security tabs in settings',
    infraElectricityAccountLabel: 'Infrastructure › Electricity account',
    infraElectricityAccountWhere: "The parts of an electricity account's page",
    infraWaterAccountLabel: 'Infrastructure › Water account',
    infraWaterAccountWhere: "The parts of a water account's page",
    infraWaterSettingsLabel: 'Infrastructure › Water settings',
    infraWaterSettingsWhere: 'The parts of the water settings',
    systemInfraLabel: 'Settings › Infrastructure',
    systemInfraWhere: 'The infrastructure settings pages',
  },
  ar: {
    areasLabel: 'التنقل الرئيسي',
    areasWhere: 'الشريط الجانبي وشريط التنقل السفلي',
    devicesLabel: 'الرئيسية',
    devicesWhere: 'علامات تبويب الشاشة الرئيسية',
    securityLabel: 'الأمن',
    securityWhere: 'الاختيار في أعلى منطقة الأمن',
    securityLiveLabel: 'الأمن ‹ مباشر',
    securityLiveWhere: 'علامات تبويب البث المباشر',
    securityInvestigateLabel: 'الأمن ‹ تحقيق',
    securityInvestigateWhere: 'علامات تبويب التحقيق',
    exploreLabel: 'الخريطة',
    exploreWhere: 'علامات تبويب الخريطة',
    multimediaLabel: 'الوسائط المتعددة',
    multimediaWhere: 'علامات تبويب الوسائط المتعددة',
    wiskeyLabel: 'WisKey',
    wiskeyWhere: 'علامات تبويب WisKey',
    infraLabel: 'البنية التحتية',
    infraWhere: 'علامات تبويب البنية التحتية',
    infraElectricityLabel: 'البنية التحتية ‹ عدادات الكهرباء',
    infraElectricityWhere: 'صفحات عدادات الكهرباء',
    infraControlLabel: 'البنية التحتية ‹ مراقبة العدادات',
    infraControlWhere: 'طرق عرض مراقبة العدادات',
    infraMeterLabel: 'البنية التحتية ‹ صفحة العداد',
    infraMeterWhere: 'أقسام صفحة العداد',
    infraGeneratorLabel: 'البنية التحتية ‹ المولد',
    infraGeneratorWhere: 'صفحات المولد',
    infraWaterLabel: 'البنية التحتية ‹ المياه',
    infraWaterWhere: 'صفحات عدادات المياه',
    ticketsWhere: 'علامات تبويب {name}',
    ticketsSectionLabel: '{name} ‹ {section}',
    ticketsSectionWhere: 'صفحات {section}',
    ticketsScopesLabel: '{name} ‹ نطاق القائمة',
    ticketsScopesWhere: 'طلباتي · القسم · الكل في قائمة الطلبات',
    customersCardLabel: 'بطاقة العميل',
    customersCardWhere: 'أقسام البطاقة على الجهاز اللوحي والهاتف',
    customersMatchLabel: 'مطابقة العملاء مع السكان',
    customersMatchWhere: 'مجموعات المطابقة',
    customersPlaceLabel: 'السكان والأعمال ‹ الهاتف',
    customersPlaceWhere: 'التبديل بين المبنى والوحدة',
    systemLabel: 'الإعدادات',
    systemWhere: 'علامات تبويب الإعدادات',
    systemSecurityLabel: 'الإعدادات ‹ الأمن',
    systemSecurityWhere: 'علامات تبويب الأمن في الإعدادات',
    infraElectricityAccountLabel: 'البنية التحتية ‹ حساب الكهرباء',
    infraElectricityAccountWhere: 'أقسام صفحة حساب الكهرباء',
    infraWaterAccountLabel: 'البنية التحتية ‹ حساب المياه',
    infraWaterAccountWhere: 'أقسام صفحة حساب المياه',
    infraWaterSettingsLabel: 'البنية التحتية ‹ إعدادات المياه',
    infraWaterSettingsWhere: 'أقسام إعدادات المياه',
    systemInfraLabel: 'الإعدادات ‹ البنية التحتية',
    systemInfraWhere: 'صفحات إعدادات البنية التحتية',
  },
  ru: {
    areasLabel: 'Главная навигация',
    areasWhere: 'Боковая панель и нижняя панель навигации',
    devicesLabel: 'Главная',
    devicesWhere: 'Вкладки главного экрана',
    securityLabel: 'Безопасность',
    securityWhere: 'Переключатель вверху раздела безопасности',
    securityLiveLabel: 'Безопасность › Прямой эфир',
    securityLiveWhere: 'Вкладки прямого эфира',
    securityInvestigateLabel: 'Безопасность › Расследование',
    securityInvestigateWhere: 'Вкладки расследования',
    exploreLabel: 'Карта',
    exploreWhere: 'Вкладки карты',
    multimediaLabel: 'Мультимедиа',
    multimediaWhere: 'Вкладки мультимедиа',
    wiskeyLabel: 'WisKey',
    wiskeyWhere: 'Вкладки WisKey',
    infraLabel: 'Инфраструктура',
    infraWhere: 'Вкладки инфраструктуры',
    infraElectricityLabel: 'Инфраструктура › Электросчётчики',
    infraElectricityWhere: 'Страницы электросчётчиков',
    infraControlLabel: 'Инфраструктура › Контроль счётчиков',
    infraControlWhere: 'Виды контроля счётчиков',
    infraMeterLabel: 'Инфраструктура › Страница счётчика',
    infraMeterWhere: 'Разделы страницы счётчика',
    infraGeneratorLabel: 'Инфраструктура › Генератор',
    infraGeneratorWhere: 'Страницы генератора',
    infraWaterLabel: 'Инфраструктура › Вода',
    infraWaterWhere: 'Страницы водосчётчиков',
    ticketsWhere: 'Вкладки раздела «{name}»',
    ticketsSectionLabel: '{name} › {section}',
    ticketsSectionWhere: 'Страницы «{section}»',
    ticketsScopesLabel: '{name} › Охват списка',
    ticketsScopesWhere: 'Мои · Отдел · Все в списке заявок',
    customersCardLabel: 'Карточка клиента',
    customersCardWhere: 'Разделы карточки на планшете и телефоне',
    customersMatchLabel: 'Сопоставление клиентов и жильцов',
    customersMatchWhere: 'Группы совпадений',
    customersPlaceLabel: 'Жильцы и компании › Телефон',
    customersPlaceWhere: 'Переключение между зданием и помещением',
    systemLabel: 'Настройки',
    systemWhere: 'Вкладки настроек',
    systemSecurityLabel: 'Настройки › Безопасность',
    systemSecurityWhere: 'Вкладки безопасности в настройках',
    infraElectricityAccountLabel: 'Инфраструктура › Счёт за электричество',
    infraElectricityAccountWhere: 'Разделы страницы счёта за электричество',
    infraWaterAccountLabel: 'Инфраструктура › Счёт за воду',
    infraWaterAccountWhere: 'Разделы страницы счёта за воду',
    infraWaterSettingsLabel: 'Инфраструктура › Настройки воды',
    infraWaterSettingsWhere: 'Разделы настроек воды',
    systemInfraLabel: 'Настройки › Инфраструктура',
    systemInfraWhere: 'Страницы настроек инфраструктуры',
  },
};

/** i18n/maintenance.ts: the maintenance section (Arabic and Russian fall back to the Hebrew, as in mt()). */
type NavMtKey = 'section';
export const NAV_MT: Record<Lang2, Record<NavMtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    section: 'תחזוקה ובקרה',
  },
  en: {
    section: 'Maintenance & inspections',
  },
};

/** i18n/insights.ts: the building report page. */
type NavIxKey = 'pageBuilding' | 'pageCerts';
export const NAV_IX: Record<Lang2, Record<NavIxKey, string>> = {
  he: {
    // i18n-keep-start: the Hebrew side of a table whose English is beside it
    pageBuilding: 'דוחות בניין',
    pageCerts: 'תעודות הקלטה',
    // i18n-keep-end
  },
  en: {
    pageBuilding: 'Building reports',
    pageCerts: 'Recording certificates',
  },
};

/** i18n/transit.ts: the public-transport tab. */
// SITE-HANDOVER-2640: the handover report and equipment register screen (i18n/handover.ts owns the rest of its words)
type NavHoKey = 'tab';
const NAV_HO: Record<Lang2, Record<NavHoKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'מסירה',
  },
  en: {
    tab: 'Handover',
  },
};
type NavTrKey = 'tab';
export const NAV_TR: Record<Lang2, Record<NavTrKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'תחבורה ציבורית',
  },
  en: {
    tab: 'Public transport',
  },
};

/** i18n/xsection.ts: the synoptic tab. */
type NavXsKey = 'synTab';
export const NAV_XS: Record<Lang2, Record<NavXsKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    synTab: 'מפה סינופטית',
  },
  en: {
    synTab: 'Synoptic map',
  },
};

/** i18n/presence.ts: the "who is in" tab. */
type NavPtKey = 'tab';
export const NAV_PT: Record<Lang2, Record<NavPtKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'מי במבנה',
  },
  en: {
    tab: 'Who is in',
  },
};

/** i18n/incidents.ts: the live incident tab. */
type NavItKey = 'tab';
export const NAV_IT: Record<Lang2, Record<NavItKey, string>> = {
  he: {
    // i18n-keep: the Hebrew side of a table whose English is beside it
    tab: 'אירוע חי',
  },
  en: {
    tab: 'Live incident',
  },
};

/** METER-CONTROL-2780: the meter control page, its views and the parts of a meter's page (`...Short`: the phone label). */
type NavMcKey = 'tab' | 'overview' | 'overviewShort' | 'diagram' | 'diagramShort' | 'compare' | 'alerts' | 'now' | 'charts' | 'use' | 'readings' | 'readingsShort' | 'manage';
const NAV_MC: Record<Lang4, Record<NavMcKey, string>> = {
  he: {
    // i18n-keep-start: the Hebrew side of a table whose English is beside it
    tab: 'בקרת מונים',
    overview: 'כל המונים',
    overviewShort: 'מונים',
    diagram: 'תרשים חשמל',
    diagramShort: 'תרשים',
    compare: 'השוואה',
    alerts: 'התראות',
    now: 'עכשיו',
    charts: 'גרפים',
    use: 'צריכה',
    readings: 'קריאות וכיול',
    readingsShort: 'קריאות',
    manage: 'ניהול',
    // i18n-keep-end
  },
  en: {
    tab: 'Meter control',
    overview: 'All meters',
    overviewShort: 'Meters',
    diagram: 'Line diagram',
    diagramShort: 'Diagram',
    compare: 'Compare',
    alerts: 'Alerts',
    now: 'Now',
    charts: 'Charts',
    use: 'Usage',
    readings: 'Readings and calibration',
    readingsShort: 'Readings',
    manage: 'Manage',
  },
  ar: {
    tab: 'مراقبة العدادات',
    overview: 'كل العدادات',
    overviewShort: 'العدادات',
    diagram: 'مخطط الكهرباء',
    diagramShort: 'المخطط',
    compare: 'مقارنة',
    alerts: 'التنبيهات',
    now: 'الآن',
    charts: 'الرسوم البيانية',
    use: 'الاستهلاك',
    readings: 'القراءات والمعايرة',
    readingsShort: 'القراءات',
    manage: 'الإدارة',
  },
  ru: {
    tab: 'Контроль счётчиков',
    overview: 'Все счётчики',
    overviewShort: 'Счётчики',
    diagram: 'Схема питания',
    diagramShort: 'Схема',
    compare: 'Сравнение',
    alerts: 'Оповещения',
    now: 'Сейчас',
    charts: 'Графики',
    use: 'Потребление',
    readings: 'Показания и калибровка',
    readingsShort: 'Показания',
    manage: 'Управление',
  },
};

/** SHIFT-NAV-2820: the shift area and its pages. ar, ru: an initial translation - needs a native review (dev-marked). */
type NavShKey = 'area' | 'now' | 'board' | 'team';
const NAV_SH: Record<Lang4, Record<NavShKey, string>> = {
  he: {
    // i18n-keep-start: the Hebrew side of a table whose English is beside it
    area: 'משמרת',
    now: 'עכשיו',
    board: 'לוח',
    team: 'צוות',
    // i18n-keep-end
  },
  en: {
    area: 'Shift',
    now: 'Now',
    board: 'Board',
    team: 'Team',
  },
  ar: {
    area: 'الوردية',
    now: 'الآن',
    board: 'الجدول',
    team: 'الفريق',
  },
  ru: {
    area: 'Смена',
    now: 'Сейчас',
    board: 'График',
    team: 'Команда',
  },
};

/** ELEC-ONE-PLACE-2780: the parts of an electricity or a water account, of the water settings and of the infrastructure settings. */
type NavIrKey = 'status' | 'history' | 'bills' | 'waterPrices' | 'waterAlerts' | 'prices' | 'calendar' | 'business' | 'meter-tree' | 'meter-alerts' | 'retention' | 'generator' | 'elevators' | 'temperature' | 'insights';
const NAV_IR: Record<Lang2, Record<NavIrKey, string>> = {
  he: {
    // i18n-keep-start: the Hebrew side of a table whose English is beside it
    status: 'מצב',
    history: 'היסטוריה',
    bills: 'חשבונות',
    waterPrices: 'תעריפי מים וביוב',
    waterAlerts: 'התראות והשהיה',
    prices: 'מחירים ומע״מ',
    calendar: 'ימים מיוחדים',
    business: 'פרטי העסק',
    'meter-tree': 'איזה מונה מזין איזה', // METER-CONTROL-2780
    'meter-alerts': 'התראות מונים',
    retention: 'שמירת נתונים',
    generator: 'גנרטור',
    elevators: 'מעליות',
    temperature: 'טמפרטורות',
    insights: 'תובנות ודוחות',
    // i18n-keep-end
  },
  en: {
    status: 'Status',
    history: 'History',
    bills: 'Bills',
    waterPrices: 'Water and sewage tariffs',
    waterAlerts: 'Alerts and snooze',
    prices: 'Prices and VAT',
    calendar: 'Special days',
    business: 'Business details',
    'meter-tree': 'Which meter feeds which',
    'meter-alerts': 'Meter alerts',
    retention: 'Data retention',
    generator: 'Generator',
    elevators: 'Elevators',
    temperature: 'Temperatures',
    insights: 'Insights and reports',
  },
};

// ------------------------------------------------------------------------------------------------ the getters (each as its dictionary's)

/** A plain column lookup: the language's value, else the Hebrew, else the key (the dictionaries' `TABLES[lang][key] ?? he[key] ?? key`). */
function col<L extends string, K extends string>(table: Partial<Record<L, Partial<Record<K, string>>>> & { he: Record<K, string> }, lang: L, key: K, vars?: Vars): string {
  return fill(table[lang]?.[key] ?? table.he[key] ?? key, vars);
}

/** As tt() of tickets/text.ts for the keys above. */
export const navTt = (key: NavTtKey, vars?: Vars): string => named(NAV_TT, key, vars);
/** As bt() / ot() / ct() of the board, overview and cost catalogues. */
export const navBt = (key: NavBtKey, vars?: Vars): string => named(NAV_BT, key, vars);
export const navOt = (key: NavOtKey, vars?: Vars): string => named(NAV_OT, key, vars);
export const navCt = (key: NavCtKey, vars?: Vars): string => named(NAV_CT, key, vars);

/** SERVICEIA1-295: the name of one section of the area (`short` = the phone label). The requests section is "בקשות" while the item names
 * are the defaults, else the configured plural (D33: a renamed module renames its first section too). tickets/text.ts re-exports it. */
export function ticketsSectionLabel(section: 'requests' | 'maintenance' | 'vendors' | 'reports' | string, short = false): string {
  if (section === 'requests') {
    const lang = ticketsLang();
    const n = ticketNames(lang as TicketLang);
    const d = DEFAULT_TICKET_NAMES[lang as TicketLang];
    if (n.one !== d.one || n.many !== d.many) return navTt('secRequestsNamed');
    return navTt(short ? 'secRequestsShort' : 'secRequests');
  }
  const key = section === 'maintenance' ? 'secMaintenance' : section === 'vendors' ? 'secVendors' : section === 'reports' ? 'secReports' : null;
  if (!key) return section;
  return navTt(short ? (`${key}Short` as NavTtKey) : key);
}

/** As xt() of i18n/access-external.ts, dwt() of i18n/door-windows.ts, tst() of i18n/tab-sections.ts (four columns). */
export const navXt = (key: NavXtKey, vars?: Vars, lang: Lang4 = lang4()): string => col(NAV_XT, lang, key, vars);
export const navDwt = (key: NavDwtKey, vars?: Vars, lang: Lang4 = lang4()): string => col(NAV_DWT, lang, key, vars);
export const navTst = (key: NavTstKey, vars?: Vars, lang: Lang4 = lang4()): string => col(NAV_TST, lang, key, vars);
/** As `announceText(lang)[key]` of i18n/announce.ts. */
export const navAnnounce = (key: NavAnnounceKey, lang: Lang4 = lang4()): string => NAV_ANNOUNCE[lang][key];
/** As mt() of i18n/maintenance.ts: four document languages, Arabic and Russian read the Hebrew. */
export const navMt = (key: NavMtKey, vars?: Vars, lang: Lang4 = lang4()): string => col<Lang4, NavMtKey>(NAV_MT, lang, key, vars);
/** As ix(), tr(), xt() of i18n/xsection.ts, pt(), it() (two columns). */
export const navIx = (key: NavIxKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_IX, lang, key, vars);
export const navTr = (key: NavTrKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_TR, lang, key, vars);
export const navHo = (key: NavHoKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_HO, lang, key, vars);
export const navXs = (key: NavXsKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_XS, lang, key, vars);
export const navPt = (key: NavPtKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_PT, lang, key, vars);
export const navIt = (key: NavItKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_IT, lang, key, vars);
/** METER-CONTROL-2780 (four columns). */
export const navMc = (key: NavMcKey, vars?: Vars, lang: Lang4 = lang4()): string => col(NAV_MC, lang, key, vars);
/** SHIFT-NAV-2820 (four columns). */
export const navSh = (key: NavShKey, vars?: Vars, lang: Lang4 = lang4()): string => col(NAV_SH, lang, key, vars);
export const navIr = (key: NavIrKey, vars?: Vars, lang: Lang2 = lang2()): string => col(NAV_IR, lang, key, vars);
