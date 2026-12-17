import{fs as $,fw as k,iN as z,iO as T,n as q,E as S,o as w,a as O,b0 as R,iP as D,dg as A,iQ as C,K as _,as as G,iR as I,A as y,b as d,gv as N,eX as j,q as F}from"./index-BQpe2WC-.js";import{t as g}from"./text-BYhn9shH.js";import{t as e}from"./system-b-khVeZQ0Y.js";import{h as v}from"./handover-C-Ll4vZe.js";import{v as P}from"./viewing-report-BZuPSzK8.js";import"./sw-logo-art-PLtEZJxU.js";const l="#/system/diagnostics",L=[{id:"look",label:e("מראה ותצוגה"),icon:"dashboard",entries:[{ownTabs:!0,tab:"general",label:e("מראה ותצוגה"),href:l,keywords:"מראה סגנון skin בהיר כהה dark light אזור זמן אחסון בריאות צפיפות ניווט נייד אפשרויות צבעי המותג צבע הדגשה מתג accent brand לוגו logo יזם חברת ניהול מיתוג מתקין white label לקוח חבילת לקוח ייצוא ייבוא שם הפרויקט כותרת הדפדפן לשונית גודל הלוגו לוחיתקריסטל crystal רקע תמונת background מצב תצוגה התצוגה סכמטי מלא אוטומטי 3D",keywordsEn:"look appearance skin theme light dark mode time zone accessibility density navigation mobile options colours accent brand logo white label branding installer company customer export import project name page title glass logo size crystal background image display mode schematic realistic 3D"},{tab:"general",label:e("לשוניות"),href:`${l}?tab=tabs`,sub:!0,keywords:"סדר הסתרה סרגל פס תחתון כמוסה dropdown",keywordsEn:"tabs order hide bar strip bottom menu more dropdown navigation"},{tab:"general",label:e("וידאו ומדיה"),href:`${l}?tab=media`,sub:!0,keywords:"webrtc mse תעבורה קיר מצלמות קיוסק מסך פתיחה זרמים go2rtc ייצוא שמירה ימים ציר זמן צבעים סקינים AI תלת־ממד 3D מצב תצוגה ריאליסטי realistic תמונות מוכנות stills מסך קיר תצוגת התוכנית מפת תאורה מיקום האתר שמש מיקום הבית ידני קו רוחב קו אורך מעבר לתמונה מוכנה חוסר פעילות idle",keywordsEn:"video media webrtc mse traffic wall cameras kiosk screen opening streams go2rtc export retention days timeline colours ai detections 3D realistic display mode images stills plan view sun position location bandwidth idle"},{tab:"general",label:e("מפה"),href:`${l}?tab=map`,sub:!0,keywords:"קומת ברירת מחדל 2D 3D מפלסים תוכנית תצוגה ריאליסטית realistic סגנון אדריכלי בהיר תאום דיגיטלי כהה שמש שעה מיקום האתר קו רוחב קו אורך רהיטים טקסטורות חתך סיור גובה עין ההעדפה שלי",keywordsEn:"map default layer 2D 3D plans floor plan display realistic style architectural light digital twin dark sun hour location bandwidth furniture textures overlay height eye level preference"},{tab:"general",label:e("בניינים ומיפוי"),href:`${l}?tab=buildings`,sub:!0,keywords:"ריבוי בניינים אתר בניין משותף מיפוי סימון קידומת שמות מערכת הבית אשף גרסאות buildings mapping multi-building",keywordsEn:"buildings mapping multi-building multiple buildings site shared building marking prefixes home system names versions"},{tab:"general",label:e("חשמל והתקנים"),href:`${l}?tab=devices`,sub:!0,keywords:"זכוכית glass אריחים כרטיסים חיישנים מיזוג מתגים מוגנים מסך ראשי צבעוניות זכוכית טלפון נייד מצלמות לפני תאורה סדר כרטיסים אזור",keywordsEn:"devices electricity glass tiles cards sensors pairing switches toggles logos main screen colourfulness colorfulness phone mobile cameras first before lighting card order area"},{tab:"general",label:e("סוגי התקנים"),href:`${l}?tab=devices&section=device-types`,sub:!0,keywords:"דוד ברז מתג סוג סמל כרטיס פעילות device types",keywordsEn:"device types boiler water heater tap switch type icon card action"},{tab:"general",label:e("אפליקציה לנייד"),href:`${l}?tab=mobile`,sub:!0,keywords:"נוכחות presence טלפון שיתוף נתונים חיישנים",keywordsEn:"mobile app phone presence data sharing sensors companion"},{tab:"wall",label:e("מסכי קיר"),href:"#/system/wall",keywords:"wall טאבלט קיוסק תצוגה",keywordsEn:"wall screens tablet kiosk display"},{tab:"notices",label:e("לוח הודעות"),href:"#/system/notices",keywords:"הודעות לבניין לוח תצוגה טלוויזיה מסך לובי TV board notices קישור QR",keywordsEn:"notices notice board building display television tv lobby screen qr link"},{tab:"tenants",get label(){return $()},href:"#/system/tenants",keywords:"קשרי דיירים דיירים ועד בית דירות פרסום עסקים טלפונים אפליקציה הודעות פניות תשלומים",keywordsEn:"tenant relations tenants residents committee apartments publishing businesses phones app messages inquiries payments"},{tab:"transit",label:e("תחבורה ציבורית"),href:"#/system/transit",keywords:"אוטובוס אוטובוסים תחנה תחנות קו זמני הגעה לוח הודעות מסך bus transit stop timetable",keywordsEn:"public transport transit bus buses stop stops line arrival times timetable notice board screen"}]},{id:"people",label:e("משתמשים ואבטחה"),icon:"users",entries:[{ownTabs:!0,tab:"access",label:e("משתמשים והרשאות"),href:"#/system/access",keywords:"תפקידים roles קבוצות בינדינג היקף הרשאות אפקטיביות",keywordsEn:"users permissions roles groups binding scope effective"},{tab:"access",label:e("קבוצות"),href:"#/system/access?tab=groups",sub:!0,keywords:"קבוצה חברים",keywordsEn:"groups group members"},{tab:"access",label:e("תפקידים"),href:"#/system/access?tab=roles",sub:!0,keywords:"תפקיד מותאם הרשאה",keywordsEn:"roles role custom permission"},{tab:"access",label:e("הרשאות אפקטיביות"),href:"#/system/access?tab=effective",sub:!0,keywords:"מה מותר למשתמש",keywordsEn:"effective permissions what is allowed user"},{tab:"access",label:e("אודיט הרשאות"),href:"#/system/access?tab=audit",keywordsEn:"permissions audit history changes log",sub:!0},{tab:"access",label:e("משתמשי מערכת הבית"),href:"#/system/access?tab=ha-users",sub:!0,keywords:"משתמש חדש יצירה מחיקה השבתה סיסמה",keywordsEn:"home system users accounts new user create delete disable password"},{tab:"general",label:e("גישה מרחוק"),href:`${l}?tab=remote`,keywords:"arx remote כניסה מרחוק אימות דו שלבי MFA סשן CSP אפליקציית android הורדה",keywordsEn:"remote access arx remote sign in login two-step 2fa mfa session csp app android download"},{ownTabs:!0,tab:"security",label:e("אבטחה"),href:"#/system/security",keywords:"אזעקה alarm לוח קוד NVR מצלמות",keywordsEn:"security alarm panel code nvr cameras"},{tab:"security",label:e("ניהול אזעקה"),href:"#/system/security/manage",sub:!0,keywords:"לוחות קוד חיישנים עקיפה",keywordsEn:"alarm management panels code sensors bypass"},{tab:"security",label:e("מצלמות"),href:"#/system/security/cameras",sub:!0,keywords:"קידוד codec רזולוציה bitrate",keywordsEn:"cameras encoding codec resolution bitrate"},{tab:"security",label:e("ממשק ציבורי"),href:"#/system/security/public",sub:!0,keywords:"טכנאים ספקים מחיקה אוטומטית פורטל 404",keywordsEn:"public interface technicians vendors automatic deletion portal 404"},{tab:"security",label:e("קריאות בקרת כניסה"),href:"#/system/security/wiskey",sub:!0,keywords:"מתגים wiskey מצב גישה השוואת לוח זמנים נוכחות תוכניות הפעלה כיבוי",keywordsEn:"access control readings switches wiskey access mode comparison board times presence programmes programs activation turn off"},{tab:"security",label:e("מסכות פרטיות"),href:"#/system/security/privacy-masks",sub:!0,keywords:"מסכה פרטיות privacy mask כיסוי אזור",keywordsEn:"privacy masks mask cover area"},{tab:"security",label:e("מסירת תיק בקישור"),href:"#/system/security/evidence-links",sub:!0,keywords:"תיק חקירה קישור זמני קוד גישה משטרה ביטוח מסירה ראיות",keywordsEn:"investigation file temporary link access code police insurer hand over evidence"},{tab:"security",label:e("מצב אירוע חי"),href:"#/system/security/incidents",sub:!0,keywords:"אירוע חי אירוע פעיל איחוד מצלמות חיות נקודה אדומה שעון שמירה incident",keywordsEn:"live incident mode active incident one tap cameras doors red dot clock retention"},{tab:"audit",label:e("אודיט"),href:"#/system/audit",keywords:"יומן מי עשה מה request_id",keywordsEn:"audit log who did what request_id trail"},{tab:"audit",get label(){return P("title")},href:"#/system/audit/viewing",sub:!0,keywords:"צפייה מי צפה מצלמה לייב הקלטה ייצוא זמן צפייה דוח csv pdf",keywordsEn:"viewing report who watched camera live recording playback export watching time csv pdf"}]},{id:"alerts",label:e("התראות ואוטומציה"),icon:"bell",entries:[{tab:"notifications",label:e("התראות"),href:"#/system/notifications",keywords:"push דחיפה טלפון ערוצים מקורות",keywordsEn:"notifications alerts push phone channels sources"},{tab:"notifications",label:e("שעות שקט"),href:"#/system/notifications?section=quiet",keywordsEn:"quiet hours do not disturb night",sub:!0},{tab:"notifications",label:e("הסלמה"),href:"#/system/notifications?section=esc",keywordsEn:"escalation repeat on-call",sub:!0},{tab:"notifications",label:e("דואר יוצא"),href:"#/system/notifications?section=mail",sub:!0,keywords:"smtp mail אימייל",keywordsEn:"outgoing mail smtp email e-mail"},{tab:"notifications",label:e("יומן מסירה"),href:"#/system/notifications?section=log",sub:!0,keywords:"כשלים",keywordsEn:"delivery log failures sent"},{tab:"schedules",label:e("תזמונים"),href:"#/system/schedules",keywords:"scheduler שבת חג חיישן סוגי התקנים נטרול",keywordsEn:"schedules scheduler timer shabbat sabbath holiday sensor device types neutral"},{tab:"automations",label:e("אוטומציות"),href:"#/system/automations",keywords:"סצנות סקריפטים האצלה תבניות מגבלות סל מחזור",keywordsEn:"automations scenes scripts recommendation templates blueprints limits rules recycle bin trash"},{tab:"messaging-accounts",label:e("ערוץ ההודעות"),href:"#/system/messaging-accounts",keywords:"וואטסאפ whatsapp חשבון חשבונות מספר שולח קוד אימות שימושים קצב שליחה sms",keywordsEn:"message channel whatsapp account accounts sender number verification code uses sending rate sms",alias:e("מערכת ותשתית")}]},{id:"media",label:e("מדיה"),icon:"media",entries:[{ownTabs:!0,tab:"multimedia",label:e("מולטימדיה"),href:"#/system/multimedia",keywords:"מסכים נגנים music assistant שלט",keywordsEn:"multimedia media screens speakers music assistant players"},{tab:"multimedia",label:e("שידור למסכים"),href:"#/system/multimedia?tab=cast",sub:!0,keywords:"cast",keywordsEn:"cast to screens chromecast"},{tab:"multimedia",label:e("כריזה"),href:"#/system/multimedia?tab=announce",sub:!0,keywords:"הודעות קוליות announce",keywordsEn:"announcements announce voice messages tts public address"}]},{id:"access-control",label:e("בקרת כניסה"),icon:"door",entries:[{ownTabs:!0,tab:"access-control",label:e("בקרת כניסה"),href:"#/system/access-control",keywords:"wiskey אינטרקום תחנות בריאות סנכרון התרעות התנגשויות",keywordsEn:"access control wiskey intercom stations health sync events conflicts"},{tab:"access-control",label:e("יומן האינטרקום"),href:"#/system/access-control/audit",sub:!0,keywords:"פעולות audit מי עשה מה",keywordsEn:"intercom log actions audit who did what"},{tab:"access-control",label:e("קבוצות ושדות"),href:"#/system/access-control/groups",sub:!0,keywords:"קבוצה שדות פרופיל גרסאות מדיניות",keywordsEn:"groups and fields group fields profiles versions policy"},{tab:"access-control",label:e("מדיניות"),href:"#/system/access-control/policy",sub:!0,keywords:"תמונת אירוע מספר עובד שגיאות סנכרון רגיש תיעוד צפייה",keywordsEn:"policy event image number employee errors sync sensitive documentation view"},{tab:"access-control",label:e("הודעות"),href:"#/system/access-control/messaging",sub:!0,keywords:"וואטסאפ whatsapp תבניות שליחת הודעה הודעה חופשית מכסה נמענים",keywordsEn:"messages whatsapp templates send message free text quota recipients"},{sub:!0,tab:"intercom-operations",label:e("תפעול האינטרקום"),href:"#/system/intercom-operations",keywords:"wiskey אינטרקום תפעול פעולות סנכרון חקירות ציר זמן משימות ביטול קיבולת מגמה מלאי צי ייצוא יומן שינויים דוח אירועים מדדים",keywordsEn:"intercom operations wiskey actions sync investigations timeline jobs cancel capacity trend inventory fleet export change log event report metrics"},{tab:"intercom-operations",label:e("פעולות ומשימות"),href:"#/system/intercom-operations/operations",sub:!0,keywords:"סנכרון עריכה מרוכזת ייבוא משימות שגיאות ביטול",keywordsEn:"actions and jobs sync bulk edit import jobs errors cancel"},{tab:"intercom-operations",label:e("חקירות"),href:"#/system/intercom-operations/investigations",sub:!0,keywords:"ציר זמן כניסות שינויים סנכרון",keywordsEn:"investigations timeline entries changes sync"},{tab:"intercom-operations",label:e("קיבולת ומגמות"),href:"#/system/intercom-operations/capacity",sub:!0,keywords:"משתמשים כרטיסים מגבלה צמיחה תחזית",keywordsEn:"capacity and trends users cards limit growth forecast"},{tab:"intercom-operations",label:e("דוח אירועים"),href:"#/system/intercom-operations/events",sub:!0,keywords:"כניסות נדחו אושרו חריגות לפי יום לפי עמדה",keywordsEn:"event report entries denied granted exceptions per day per station"},{tab:"intercom-operations",label:e("ייצוא"),href:"#/system/intercom-operations/exports",sub:!0,keywords:"csv מלאי צי יומן שינויים קובץ",keywordsEn:"export csv inventory fleet change log file"},{ownTabs:!0,tab:"intercom-installer",label:e("התקנה ותחזוקה"),href:"#/system/intercom-installer",keywords:"wiskey אינטרקום מתקין התקנה ותחזוקת מערכת האינטרקום תחזוקה שעון ntp שרת זמן עמדה הגדרות טכניות זמן פתיחה שם דלת ממסר הוספת עמדה הסרת עמדה החלפה פלטפורמה ייבוא ייצוא webhook שמירת נתונים שלמות קיבולת",keywordsEn:"installation and maintenance wiskey intercom installer clock ntp time server station technical settings opening time door name relay add station remove station replace platform import export webhook data retention integrity capacity"},{tab:"intercom-installer",label:e("שעון האינטרקום"),href:"#/system/intercom-installer/clock",sub:!0,keywords:"ntp שעון סטייה שרת זמן",keywordsEn:"intercom clock ntp drift time server"},{tab:"intercom-installer",label:e("הוספה והסרה של עמדות אינטרקום"),href:"#/system/intercom-installer/lifecycle",sub:!0,keywords:"הוספת עמדה אשף התחברות מחדש סיסמה כתובת הסרת עמדה החלפת עמדה מכשיר חדש",keywordsEn:"add station remove station replace station wizard reconnect password address new device"},{tab:"intercom-installer",label:e("תצורת מערכת האינטרקום"),href:"#/system/intercom-installer/platform",sub:!0,keywords:"קיבולת שלמות חלון תחזוקה תור תחזוקה שמירת אירועים webhook מפתח ייצוא ייבוא שינוי בכמה עמדות",keywordsEn:"intercom system configuration capacity integrity maintenance window maintenance queue event retention webhook key export import change across stations"},{tab:"intercom-installer",label:e("הגדרות טכניות של עמדה"),href:"#/system/intercom-installer/technical",sub:!0,keywords:"שם דלת זמן פתיחה היפוך ממסר סיסמאות יכולות",keywordsEn:"station technical settings door name opening time relay invert passwords capabilities"},{tab:"general",label:e("מתגי מסכי כניסה"),href:`${l}?tab=access-control`,keywords:"wiskey מוטמע אינטרקום תצוגה מסך תחנות שיחה דיבור הכרזה משפטים בדיקת התאמה השוואה צד לצד כרטיסים סידור הכרזות וקול מנוע הקראה יכולות העמדה קריאה נכשלה להציג רק מה שנקרא דלת וידאו",keywordsEn:"entrance screen switches wiskey embedded intercom display screen stations call talk announcement phrases match check side by side comparison cards layout announcements voice reading engine tts station capabilities read failed show only what was read door video"}]},{id:"system",label:e("מערכת ותשתית"),icon:"cpu",entries:[{tab:"setup",label:e("חיבורים"),href:"#/system/setup",keywords:"nvr go2rtc wiskey חשבון סיסמה ntp דיסקים הפעלה מחדש חסימות פתיחת דלתות שחרור התקן וירטואלי תבנית template universal פריטים שפותחים דלתות שיוך דלתות",keywordsEn:"connections nvr go2rtc wiskey account password ntp disks restart blocks door opening release virtual device template universal items that open doors door assignment"},{tab:"general",label:e("גשר Arx"),href:`${l}?tab=ha`,keywords:"אינטגרציה צימוד pairing bridge supervisor home assistant",keywordsEn:"arx bridge integration pairing bridge supervisor home assistant"},{tab:"entities",label:e("קטלוג התקנים"),href:"#/system/entities",keywords:"ישויות entities תחומים",keywordsEn:"device catalogue entities domains devices"},{tab:"unmapped",label:e("נמצא ולא ממופה"),href:"#/system/unmapped",keywords:"נמצא לא ממופה ממתינים גילוי מונים גנרטור דלתות התקנים בלי אזור טמפרטורה התעלמות הוספה",keywordsEn:"found not mapped unmapped waiting discovery meters generator doors devices without area temperature ignore add"},{ownTabs:!0,tab:"calendars",label:e("יומנים"),href:"#/system/calendars",keywords:"יומן חדרים הזמנות אישורים תחזוקה חפיפה אורחים מחיקה מיקום בתפריט calendar booking",keywordsEn:"calendars calendar rooms bookings booking approvals maintenance overlap guests deletion menu position"},{tab:"calendars",label:e("התנהגות"),href:"#/system/calendars?tab=behavior",sub:!0,keywords:"ערב חג ביטול דייר בקשות מתחרות דחיקה טלפון טאבלט טעינה",keywordsEn:"behaviour behavior holiday eve cancellation resident competing requests bumping phone tablet loading"},{tab:"calendars",label:e("אישור לכל יומן"),href:"#/system/calendars?tab=approval",keywordsEn:"approval per calendar approver",sub:!0},{tab:"calendars",label:e("הרשאות"),href:"#/system/calendars?tab=perm",keywordsEn:"permissions who can book calendar",sub:!0},{tab:"calendars",label:e("פרטי אורחים"),href:"#/system/calendars?tab=retention",sub:!0,keywords:"שם טלפון שמירה מחיקה פרטיות",keywordsEn:"guest details name phone retention deletion privacy guests"},{tab:"calendar-sync",label:e("חיבורי יומן"),href:"#/system/calendar-sync",keywords:"google microsoft ical סנכרון חיבור הרשאה מחדש פיד",keywordsEn:"calendar connections google microsoft outlook ical sync connection reauthorise reauthorize feed"},{tab:"infra",label:e("תשתיות"),href:"#/system/infra",keywords:'חשמל מונים מחירים מע"מ תעריף גנרטור',keywordsEn:"infrastructure electricity energy meters prices vat tariff generator"},{ownTabs:!0,tab:"tickets",get label(){return g("settingsTab")},href:"#/system/tickets",get keywords(){return g("settingsKeywords")},keywordsEn:"tickets ticket module faults service maintenance requests departments categories priorities handlers members permissions"},{tab:"tickets",get label(){return g("setTabDepartments")},href:"#/system/tickets?tab=departments",keywordsEn:"tickets departments categories handlers members",sub:!0},{tab:"tickets",get label(){return g("setTabPermissions")},href:"#/system/tickets?tab=permissions",keywordsEn:"tickets permissions who can open handle",sub:!0},{tab:"storage",label:e("אחסון"),href:"#/system/storage",keywords:"דיסק הקלטות נפח",keywordsEn:"storage disk recordings capacity space"}]},{id:"maintenance",label:e("תחזוקה ואבחון"),icon:"wrench",alias:e("מערכת ותשתית"),entries:[{tab:"general",label:e("בריאות ועבודות"),href:`${l}?tab=health`,keywords:"דיאגנוסטיקה מצב רכיבים תור אתחול אוטומטי מצלמה מנותקת",keywordsEn:"health and jobs diagnostics component status queue self-healing automatic camera restart"},{tab:"logs",label:e("יומן חי"),href:"#/system/logs",keywords:"יומן לוג לוגים שגיאות אזהרות חיפוש רכיב חי מנהל מערכת",keywordsEn:"live log logs errors warnings search component system administrator"},{tab:"fleet-report",label:e("דיווח בריאות"),href:"#/system/fleet-report",keywords:"דוח יומי smplwise fleet צי קוד רישום חתימה שקט לא מדווחת מה נשלח",keywordsEn:"health reporting daily report smplwise fleet code registration signature quiet not reporting what was sent"},{tab:"general",label:e("גיבוי ושחזור"),href:`${l}?tab=backup`,keywords:"backup restore שחזור קובץ zip ייבוא מערכת ישנה legacy",keywordsEn:"backup restore file zip legacy import migration"},{tab:"update",label:e("עדכונים"),href:"#/system/update",keywords:"גרסה update שדרוג",keywordsEn:"updates version update upgrade"},{tab:"wizard",label:e("אשף התקנה"),href:"#/system/wizard",keywords:"התקנה שלבים",keywordsEn:"setup wizard installation steps"},{ownTabs:!0,tab:"readiness",alsoTabs:["handover"],get label(){return v("navRow")},href:"#/system/readiness",keywords:"מוכנות ההתקנה ציון מסירה הדגמה demo בדיקות גיבוי מוכן דוח מסירה פנקס ציוד",keywordsEn:"installation readiness score handover demo checks backup ready handover report equipment register"},{tab:"handover",get label(){return v("title")},href:"#/system/readiness?tab=handover",sub:!0,keywords:"מסירה דוח מסירה קבלת אתר pdf חתימה לקוח מתקין פנקס ציוד אחריות מספר סידורי ספק חשבונית תאריך התקנה",keywordsEn:"handover site acceptance report pdf signature customer installer equipment register warranty serial number supplier invoice install date"},{tab:"general",label:e("תמיכה"),href:`${l}?tab=support`,keywords:"לוגים חבילה",keywordsEn:"support logs bundle diagnostics"},{tab:"screens",label:e("כל המסכים"),href:"#/screens",keywords:"קטלוג מסכים",keywordsEn:"all screens catalogue"}]}];function M(s,r){const a=new Set(k(z.system,s,r).map(o=>o.id)),t=a.has("security")?new Set(k(T,s,r).map(o=>o.id)):new Set;return L.map(o=>({...o,entries:o.entries.filter(n=>(a.has(n.tab)||(n.alsoTabs??[]).some(i=>a.has(i)))&&(n.tab!=="security"||!n.sub||t.has(n.href.split("/").pop()??"")))})).filter(o=>o.entries.length)}const u=s=>s.toLowerCase().replace(/[֑-ׇ"'״׳\-–·]/g," ").replace(/\s+/g," ").trim();function X(s,r){const a=u(r).split(" ").filter(Boolean);if(!a.length)return[];const t=[];for(const o of s){let n="";for(const i of o.entries){i.sub||(n=i.label);const m=u(i.label),c=u(`${i.keywords??""} ${i.keywordsEn??""}`),x=`${m} ${c} ${i.sub?u(n):""} ${u(o.label)} ${u(o.alias??"")} ${u(i.alias??"")}`;if(!a.every(h=>x.includes(h)))continue;const E=a.every(h=>m.includes(h))?0:a.every(h=>m.includes(h)||c.includes(h))?1:2;t.push({group:o,entry:i,score:E})}}return t.sort((o,n)=>o.score-n.score).map(({group:o,entry:n})=>({group:o,entry:n}))}function B(s){if(!s||s.mode!=="system")return s?.segments[0]==="screens"?"#/screens":"";const r=s.segments,a=s.params;if(!r[1]||r[1]==="diagnostics"){const t=a.get("tab"),o=a.get("section");return t&&t!=="general"?`${l}?tab=${t}${o?`&section=${o}`:""}`:l}if(r[1]==="access"){const t=a.get("tab");return t&&t!=="users"?`#/system/access?tab=${t}`:"#/system/access"}if(r[1]==="notifications"){const t=a.get("section");return t?`#/system/notifications?section=${t}`:"#/system/notifications"}if(r[1]==="multimedia"){const t=a.get("tab");return t&&t!=="main"?`#/system/multimedia?tab=${t}`:"#/system/multimedia"}if(r[1]==="tickets"){const t=a.get("tab");return t&&t!=="general"?`#/system/tickets?tab=${t}`:"#/system/tickets"}if(r[1]==="calendars"){const t=a.get("tab");return t&&t!=="overlap"?`#/system/calendars?tab=${t}`:"#/system/calendars"}return r[1]==="security"?r[2]?`#/system/security/${r[2]}`:"#/system/security":r[1]==="readiness"?a.get("tab")==="handover"?"#/system/readiness?tab=handover":"#/system/readiness":r[1]==="access-control"?r[2]?`#/system/access-control/${r[2]}`:"#/system/access-control":`#/system/${r[1]}`}function K(s,r){const a=B(r).replace("tab=access-voice","tab=access-control");if(!a)return null;const t=s.flatMap(c=>c.entries),o=t.find(c=>c.href===a);if(o)return o;const n=a.split("&")[0],i=t.find(c=>c.href===n);if(i)return i;const m=a.split("?")[0].split("/").slice(0,3).join("/");return t.find(c=>!c.sub&&c.href.split("?")[0]===m)??null}function f(s,r){const a=s.entries.indexOf(r);return a<0?null:s.entries.slice(0,a).reverse().find(t=>!t.sub)??null}function U(s,r){if(!r?.sub)return r;const a=s.find(o=>o.entries.includes(r)),t=a?f(a,r):null;return t?.ownTabs?t:r}function V(s,r){const a=[];let t=!1;for(const o of s.entries)o.sub?t&&a.push(o):(t=!o.ownTabs&&!!r&&(r===o||!!r.sub&&f(s,r)===o),a.push(o));return a}var Y=Object.defineProperty,Q=Object.getOwnPropertyDescriptor,b=(s,r,a,t)=>{for(var o=t>1?void 0:t?Q(r,a):r,n=s.length-1,i;n>=0;n--)(i=s[n])&&(o=(t?i(r,a,o):i(o))||o);return t&&o&&Y(r,a,o),o};let p=class extends O{constructor(){super(...arguments),this.skin=new R(this),this.compact=!1,this.groups=[],this.route=null,this.q="",this.cursor=-1,this.opened=null,this.offRoute=null,this.offSession=null,this.offChip=null}connectedCallback(){super.connectedCallback(),this.refresh(),this.offRoute=D(s=>{this.route=s,this.opened=null}),this.offSession=A(()=>this.refresh()),this.offChip=C(()=>this.requestUpdate())}disconnectedCallback(){super.disconnectedCallback(),this.offRoute?.(),this.offSession?.(),this.offChip?.()}refresh(){this.groups=M(_(),j),this.route=G()}results(){return X(this.groups,this.q)}onKey(s){const r=this.results();if(s.key==="Escape"){this.q="",this.cursor=-1;return}if(r.length){if(s.key==="ArrowDown"||s.key==="ArrowUp"){s.preventDefault();const a=s.key==="ArrowDown"?1:-1;this.cursor=(this.cursor+a+r.length)%r.length}else if(s.key==="Enter"){s.preventDefault();const a=r[this.cursor<0?0:this.cursor];a&&this.open(a.entry)}}}open(s){this.q="",this.cursor=-1,window.location.hash=s.href}link(s,r,a=!1,t=""){const o=!!r&&r.href===s.href,n=s.href==="#/system/readiness"?I():null;return d`<a href=${s.href} class=${s.sub&&!t?"sub":""} aria-current=${o?"page":"false"} data-settings-link=${s.href} data-cursor=${a?"true":"false"} @click=${()=>{this.q="",this.cursor=-1}}>${s.label}${t?d`<span class="crumb">${t}</span>`:y}${n?d`<span class="score-chip" data-tone=${N(n.level)} data-readiness-chip dir="ltr">${n.score}</span>`:y}</a>`}render(){const s=K(this.groups,this.route),r=U(this.groups,s),a=this.q.trim()?this.results():null;return d`<div class="search" role="search">
        <sw-icon name="search" size=${15}></sw-icon>
        <input type="search" placeholder=${e("חיפוש בהגדרות")} aria-label=${e("חיפוש בהגדרות")} autocomplete="off" data-settings-search .value=${this.q} @input=${t=>{this.q=t.target.value,this.cursor=-1}} @keydown=${t=>this.onKey(t)} />
        ${this.q?d`<button type="button" class="clear" aria-label=${e("נקה חיפוש")} @click=${()=>{this.q="",this.cursor=-1}}><sw-icon name="close" size=${13}></sw-icon></button>`:y}
      </div>
      ${a?a.length?d`<div class="results" role="list" aria-label=${e("תוצאות")} data-settings-results>${a.map(({group:t,entry:o},n)=>this.link(o,s,n===this.cursor,this.where(t,o)))}</div>`:d`<div class="none" data-settings-no-results>${e('לא נמצא דבר ב"{q}"',{q:this.q})}</div>`:d`<nav aria-label=${e("הגדרות")} data-settings-nav>${this.groups.map(t=>{const o=this.isOpen(t,s);return d`<div class="grp" data-settings-group=${t.id} data-open=${o?"true":"false"}><b><button type="button" class="gh" aria-expanded=${o?"true":"false"} data-settings-group-toggle=${t.id} @click=${()=>this.toggle(t,s)}><sw-icon name=${t.icon} size=${13}></sw-icon>${t.label}<sw-icon class="chev" name="chevronDown" size=${12}></sw-icon></button></b>${o?V(t,s).map(n=>this.link(n,r)):y}</div>`})}</nav>`}`}groupOf(s){return s?this.groups.find(r=>r.entries.includes(s)):void 0}isOpen(s,r){return this.opened===null?this.groupOf(r)?.id===s.id:this.opened===s.id}toggle(s,r){this.opened=this.isOpen(s,r)?"":s.id}parentOf(s,r){return f(s,r)}where(s,r){if(!r.sub)return s.label;const a=this.parentOf(s,r);return a?e("{group} ‹ {parent}",{group:s.label,parent:a.label}):s.label}};p.styles=q`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      inline-size: var(--sw-settings-nav-w); /* design/tokens.ts - the shell's placeholder and failed state read the same token */
      flex: none;
      box-sizing: border-box;
      position: sticky;
      inset-block-start: 0;
      align-self: flex-start;
      max-block-size: 100dvh;
      overflow: auto;
      scrollbar-width: thin;
      padding: 16px 0 24px var(--sw-page-pad);
      /* LOGOFIX-295: the developer / installer logos at the page's start sit over this column's first rows - it starts below them (0 without logos) */
      padding-block-start: calc(16px + var(--sw-lead-reserve-h, 0px));
      padding-inline-end: 0;
      padding-inline-start: var(--sw-page-pad);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    :host([compact]) {
      position: static;
      inline-size: auto;
      max-block-size: none;
      overflow: visible;
      padding: var(--sw-settings-nav-row-pad-compact) 12px 0;
      gap: 0;
    }
    .search {
      position: relative;
      display: flex;
      align-items: center;
    }
    .search sw-icon {
      position: absolute;
      inset-inline-start: 10px;
      color: var(--sw-text-3);
      pointer-events: none;
    }
    .search input {
      inline-size: 100%;
      box-sizing: border-box;
      /* the large control height on a desktop; a skin whose desktop targets follow the touch dial (bubble) sets
         --sw-settings-search-h on the shell; touch layouts (below) always get 44 px */
      min-block-size: var(--sw-settings-search-h, var(--sw-ctl-h-lg));
      padding: 0 32px 0 10px;
      padding-inline-start: 32px;
      padding-inline-end: 30px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    .search input::placeholder {
      color: var(--sw-text-3);
    }
    .search input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .search .clear {
      position: absolute;
      inset-inline-end: 4px;
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border: 0;
      border-radius: var(--sw-r-xs);
      background: transparent;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .search .clear:hover {
        background: var(--sw-hover-wash);
        color: var(--sw-text);
      }
    }
    .search .clear:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
    }
    nav {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .grp {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    /* R5-SYSTEM-297: a group label is a heading of the column (12.5/700, the heading ink), not a 10 px uppercase smudge */
    .grp > b {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      padding: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.005em;
      color: var(--sw-heading, var(--sw-text));
    }
    .grp > b sw-icon {
      color: var(--sw-text-2);
    }
    /* the group label is the button that opens / closes its entries (the whole column has to fit the screen without a scroll) */
    .grp > b .gh {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 6px;
      min-block-size: max(28px, var(--sw-settings-row-h, 0px));
      padding: 0 10px;
      border: 0;
      border-radius: var(--sw-r-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      letter-spacing: inherit;
      text-transform: inherit;
      text-align: start;
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .grp > b .gh:hover {
        background: var(--sw-hover-wash);
      }
    }
    .grp > b .gh:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .grp > b .gh .chev {
      margin-inline-start: auto;
      transition: transform var(--sw-t-fast) var(--sw-ease);
    }
    .grp > b .gh[aria-expanded='true'] .chev {
      transform: rotate(180deg);
    }
    .grp[data-open='true'] > b {
      margin-block-end: 2px;
    }
    /* R5-SYSTEM-297: the entries read at a glance (13.5/500), the current one is a filled field in 600; a press gives (transform only) */
    a {
      display: flex;
      align-items: center;
      gap: 8px;
      min-block-size: max(32px, var(--sw-settings-row-h, 0px));
      padding: 4px 10px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      text-decoration: none;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
      line-height: 1.3;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
    }
    a:active {
      transform: scale(var(--sw-press-scale));
    }
    .grp > b .gh {
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
    }
    .grp > b .gh:active {
      transform: scale(var(--sw-press-scale));
    }
    @media (prefers-reduced-motion: reduce) {
      a,
      .grp > b .gh {
        transition-duration: 0ms;
      }
    }
    .score-chip {
      margin-inline-start: auto;
      padding: 1px 7px;
      border-radius: 999px;
      font-size: var(--sw-fs-2xs);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.5;
      font-variant-numeric: tabular-nums;
    }
    .score-chip[data-tone='danger'] {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .score-chip[data-tone='warning'] {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .score-chip[data-tone='success'] {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    a.sub {
      margin-inline-start: 14px;
      min-block-size: max(28px, var(--sw-settings-row-h, 0px));
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-sm);
      border-inline-start: 2px solid var(--sw-border);
      border-radius: 0 var(--sw-r-sm) var(--sw-r-sm) 0;
      border-start-start-radius: 0;
      border-end-start-radius: 0;
    }
    @media (hover: hover) and (pointer: fine) {
      a:hover {
        background: var(--sw-hover-wash);
        color: var(--sw-text);
      }
    }
    a[aria-current='page'] {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-accent) 22%, transparent);
    }
    a.sub[aria-current='page'] {
      border-inline-start-color: var(--sw-accent);
    }
    a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .crumb {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-xs);
    }
    /* the results: the same links, flat, with where they live */
    .results {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .results a {
      flex-direction: column;
      align-items: flex-start;
      gap: 1px;
    }
    .results a[data-cursor='true'] {
      background: var(--sw-hover-wash);
      color: var(--sw-text);
    }
    .none {
      padding: 8px 10px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    :host([compact]) .results,
    :host([compact]) .none {
      margin-block-start: 6px;
      padding: 6px;
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-menu-surface);
      box-shadow: var(--sw-shadow-2);
    }
    :host([compact]) nav {
      display: none;
    }
    /* Owner decision 402: on a short desktop screen the open group is drawn denser so the whole column fits without a scroll; the
       overflow:auto on :host stays only as the last resort below about 700 px of height. FEED-SSRF-NAVFIT-2600: the two 2.60 rows overflowed
       1440x900 by 8 px, so a link row here is 26 px (was 28; a sub-row 24, was 26) - same type, ink, radius and current-row field, only the
       row pitch is tighter. SETTINGS-NAV-ROOM-2610: the 19-row ‘system’ group was split (system-index.ts, ‘maintenance’), so the longest
       group is 9 rows and every group keeps room for 8 more (layout-settings-nav-fit-402, headroom) */
    @media (min-width: 1101px) and (max-height: 960px) {
      :host {
        gap: var(--sw-s-2);
        padding-block: 10px 10px;
        padding-block-start: calc(10px + var(--sw-lead-reserve-h, 0px)); /* LOGOFIX-295 */
      }
      nav {
        gap: var(--sw-s-2);
      }
      a {
        min-block-size: max(26px, var(--sw-settings-row-h, 0px));
        padding-block: 2px;
      }
      a.sub {
        min-block-size: max(24px, var(--sw-settings-row-h, 0px));
      }
      .grp > b .gh {
        min-block-size: max(26px, var(--sw-settings-row-h, 0px));
      }
    }
    @media (min-width: 1101px) and (max-height: 800px) {
      :host {
        gap: 6px;
        padding-block: 6px 6px;
        padding-block-start: calc(6px + var(--sw-lead-reserve-h, 0px)); /* LOGOFIX-295 */
      }
      nav {
        gap: 4px;
      }
      a {
        min-block-size: max(24px, var(--sw-settings-row-h, 0px));
        padding-block: 0;
        font-size: var(--sw-fs-xs);
      }
      a.sub {
        min-block-size: max(22px, var(--sw-settings-row-h, 0px));
      }
      .grp > b .gh {
        min-block-size: max(24px, var(--sw-settings-row-h, 0px));
      }
      .search input {
        min-block-size: max(32px, var(--sw-settings-row-h, 0px));
      }
    }
    /* a tablet gets the search row too (the shell stacks the column above the page up to 1100 px, the reference tablet width included) */
    @media (max-width: 1100px) {
      :host {
        position: static;
        inline-size: auto;
        max-block-size: none;
        overflow: visible;
        padding: var(--sw-settings-nav-row-pad) var(--sw-page-pad) 0;
        /* LOGOFIX-295: stacked above the page, the search row is the page's first row: it keeps the logos' width free at its start */
        padding-inline-start: calc(var(--sw-page-pad) + var(--sw-lead-reserve, 0px));
        gap: 0;
      }
      :host([compact]) {
        padding: var(--sw-settings-nav-row-pad-compact) 12px 0;
      }
      nav {
        display: none;
      }
      .results,
      .none {
        margin-block-start: 6px;
        padding: 6px;
        border: 1px solid var(--sw-menu-border);
        border-radius: var(--sw-r-md);
        background: var(--sw-menu-surface);
        box-shadow: var(--sw-shadow-2);
      }
      .search {
        max-inline-size: 420px;
        margin-inline-start: auto;
      }
      :host([compact]) .search {
        max-inline-size: none;
      }
      /* the search row is a touch target on a phone and a tablet (the layout guard's 44 px) */
      .search input {
        min-block-size: var(--sw-settings-nav-field-h);
      }
    }
  `;b([S({type:Boolean,reflect:!0})],p.prototype,"compact",2);b([w()],p.prototype,"groups",2);b([w()],p.prototype,"route",2);b([w()],p.prototype,"q",2);b([w()],p.prototype,"cursor",2);b([w()],p.prototype,"opened",2);p=b([F("system-nav")],p);
