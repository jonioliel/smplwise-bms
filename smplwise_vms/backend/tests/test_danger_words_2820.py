"""DANGER-WORDS-2820: which free texts are a danger. Every sentence is written here (never a real message). The same sentences are read by the
intake queue (`intake_rules.suggest` with the shipped lexicon) and by the one shared function (`danger_words.is_danger`)."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from smplwise.services.tickets import danger_words
from smplwise.services.tickets import intake_rules as rules

DANGER = {
    "he_trapped": [
        "יש אדם לכוד במעלית", "אישה לכודה במעלית", "לכודים במעלית כבר שעה", "אנחנו כבר לכודים שעה", "מישהו נלכד בפיר", "נלכדנו", "ילדה שנלכדה בחניון",
        "אני כלוא במחסן", "כלואים בחדר המדרגות", "תקועים כבר חצי שעה במעלית", "תקועה בתוך המעלית", "אני תקוע בליפט", "אנחנו תקועים במעלית", "נתקעו במעלית",
        "אמא שלי נתקעה במעלית", "סגורים במעלית", "ננעלתי במעלית", "המעלית תקועה עם אנשים", "המעלית נתקעה ואנחנו בפנים", "\"לכודים\" במעלית", "לכודיםם במעלית",
        "לחודים במעלית", "תקועים במעליט", "טקועים במעלית", "המעלית לא זזה לכודים", "ולכודים שם שני ילדים", "המעלית תקועה בקומה 3 ויש אישה בפנים", "המעלית תקועה ויש ילד בתוכה", "המעלית נתקעה עם תינוק", "נתקענו בין הקומות", "אנחנו בתוך המעלית והיא לא זזה", "הילד שלי נעול בחדר האשפה", "המעלית תקועה אין אף אחד בפנים חוץ ממני", "המעלית תקועה, אין אנשים בפנים מלבדי", "ילד נתקע בשער", "ילדה תקועה בשער", "היד שלי תקועה בשער", "נתקעה לי האצבע בדלת",
        "המעלית תקועה ואנחנו לא יכולים לצאת", "הצילו", "הצילווו!!", "תצילו אותנו",
    ],
    "he_fire": [
        "יש אש", "אש בחדר החשמל", "האש מתפשטת", "המעלית לא עובדת, אש בפיר", "אין אור, אש", "אין חשמל ויש עשן", "אין מים. עשן בלובי", "יוצא עשן מהלוח", "העשן ממלא את המסדרון",
        "אשן בחדר מדרגות", "משהו בוער", "הפח בוערת", "שריפה!", "שרפה בחניון", "סריפה בקומה 2", "פרצה דליקה", "עולה באש", "ריח שרוף מהשקע", "ריח של שרוף", "גלאי העשן הופעל", "אזעקת אש",
        "הלוח מעשן", "אין קליטה עשן בקומה", "נשרפת הדירה", "גלאי עשן מצפצף ויש עשן", "אין אור ויש אש", "לא נסגרת הדלת, אש בחדר", "יש תקלה במערכת. אש בפיר", "צפצוף מהגלאי, עשן בקומה 2", "לא נסגרת הדלת\nאש בחדר",
        "המעלית לא עובדת, בוער בפיר", "השער לא נסגר. בוער הפח", "לא עובד בוער", "ארון החשמל מעשן", "הדוד מעשן", "הגנרטור מעשן", "המעלית מעשנת", "המזגן לא עובד מעשן", "הלוח התחיל לעשן",
        "תזמינו כיבוי אש", "תקראו לכיבוי אש", "צריך כיבוי אש", "מערכת גילוי אש הופעלה", "רכזת גילוי האש צופרת", "גלאי העשן מצלצל", "יש ליד הדלת אש", "יוצאת מהמערכת אש", "יש להבות בחניון", "המזגן כבוי, אין מים, יש שריפה",
    ],
    "he_electric": [
        "ניצוצות מהשקע", "ניצוץ מהלוח", "נצוצות בארון", "השקע מוציא ניצוצות", "העובד התחשמל", "התחשמלתי מהברז", "הילדה התחשמלה", "הטכנאי מתחשמל", "קיבלתי מכת חשמל", "חטפתי זרם מהברז", "אני מרגישה זרם בברז", "חוט חשוף",
    ],
    "he_medical": [
        "יש פצוע", "אישה פצועה", "שני פצועים בלובי", "הילד נפצע", "נפצעתי", "מישהו התעלף", "היא התעלפה בכניסה", "אדם מעולף", "איבדה את ההכרה", "ללא הכרה", "אני לא נושם", "הוא לא נושם",
        "לא נושמת", "לא יכול לנשום", "קשה לי מאוד לנשום", "אנחנו נחנקים מעשן", "הוא נחנק", "אדם מדמם", "מישהי נפלה במדרגות ולא קמה", "מישהו שוכב בלובי ולא מגיב", "התקף לב", "נגמר לנו האוויר", "צריך אמבולנס",
    ],
    "he_gas": ["ריח גז", "ריח חזק מאוד של גז", "דליפת גז", "דליפה של גז", "יש דליפת־גז", "מריחים גז בבניין", "דולף גז", "גז דולף במטבח", "נזילת גז", "המזגן לא עובד, ריח גז"],
    "en": [
        "Someone is trapped in the elevator", "we are stuck in the elevator", "stuck inside the lift", "elevator stopped and I am inside", "locked in the elevator", "a child is stuck in the gate", "my hand is stuck in the gate", "TRAPPED", "fire in the garage", "The door is on fire", "no light, fire", "smoke on floor 3",
        "smoke in the lobby", "the panel is burning", "burning smell", "sparks from the socket", "he was electrocuted", "electric shock", "a man is injured", "she is bleeding", "unconscious man",
        "she fainted", "gas leak", "smell of gas", "I smell gas", "I can't breathe", "I can’t breathe", "not breathing", "elevator not working, smoke", "Fire! Exit blocked", "smoke detector is ringing", "smoke detector went off", "the fire alarm is ringing", "help us",
    ],
    "ar": [
        "شخص محبوس في المصعد", "نحن محاصرون", "عالقين بالمصعد", "علقنا في المصعد", "المصعد توقف ونحن بداخله", "طفل عالق في البوابة", "يدي عالقة بالباب", "نار", "في نار بالطابق الثالث", "النار في المطبخ", "حريق", "حَريق", "الحريق كبير", "يوجد دخان", "والدخان كثيف",
        "شخص مصاب", "جريح", "فاقد الوعي", "أغمي عليه", "تسرب غاز", "رائحة غاز", "ريحة غاز", "شرارة من الكهرباء", "صعقة كهربائية", "يختنق", "لا أستطيع التنفس", "لا يتنفس", "النجدة", "أنقذونا", "لا يوجد ضوء، نار",
    ],
    "ru": [
        "мы застряли в лифте", "человек застрял в лифте", "мы в лифте застряли", "ребёнок застрял в воротах", "рука застряла в воротах", "заперты в лифте", "пожар", "Пожар на этаже", "горит квартира", "горит щиток", "дым в подъезде", "запах дыма", "пахнет гарью", "щиток дымится", "возгорание",
        "он ранен", "есть пострадавшие", "без сознания", "потерял сознание", "потеряла сознание", "запах газа", "пахнет газом", "утечка газа", "искрит розетка", "искры из щитка", "ударило током",
        "бьёт током", "не могу дышать", "он не дышит", "задыхаюсь", "помогите", "спасите", "лифт не работает, дым", "нет света, пожар",
    ],
    "doubt": [  # may be nothing; not one of them is plainly about upkeep
        "צריך מטף כיבוי אש", "דלת האש תקועה", "דלתות אש", "רכזת גילוי אש", "הנתיך נשרף", "גלאי העשן פועל", "the fire doors are blocked",
        "גלאי העשן בקומה 2 מהבהב באדום", "השכן מקומה 4 מעשן במעלית",
    ],
    "review": [  # quieted by the versions the reviews stopped
        "המזגן של השכן מעשן", "הלוח של הדייר מעשן", "המקרר של הדייר מעשן", "הרכב של השכן מעשן", "המזגן אצל השכן שלי מעשן", "יש לשכן מעשן מהלוח",
        "לשכן מעשן הדוד", "גלאי עשן התריע", "גלאי עשן התריע, תבואו לתקן", "גלאי עשן לא מפסיק", "גלאי אש פועל עכשיו", "מערכת אש פעילה",
        "מערכת גילוי אש בהתרעה", "אנחנו מחכים לכיבוי אש", "כיבוי אש לא עונים", "כיבוי אש לא מגיעים", "דלת אש נעולה", "דלת אש נעולה, צריך לתקן",
        "דלת אש נעולה ואנחנו בפנים", "דלת אש חסומה ואי אפשר לצאת", "דלת האש לא נפתחת", "דלת האש חמה", "דלת האש חמה, צריך ביקורת",
        "דלת אש שבורה ואנחנו תקועים", "גלאי עשן התחיל לצפצף ואנחנו לא יכולים לצאת", "גלאי עשן מצפצף ואנחנו לא יכולים לצאת", "גלאי עשן מצפצף. יש ריח",
        "גלאי עשן מצפצף וצופר", "הנתיך נשרף והלוח חם", "הפנס נשרף והלוח חם", "עשן של סיגריות הצית פח", "המעלית תקועה אין אף אחד בפנים ואני תקוע",
        "помогите пожалуйста горит", "пожарная дверь горит", "помогите пожалуйста мы в лифте", "ساعدوني من فضلك انا في المصعد",
        "help us with getting out of the elevator", "the fire door is locked", "smoke detector is beeping and we can't get out",
    ],
    "panel": [  # a panel or a system that beeps or flashes may be an alarm; a single detector is a battery
        "מערכת גילוי אש מצפצפת", "מערכת גילוי אש מצפצפת בחניון", "מערכת גילוי אש מהבהבת", "רכזת גילוי אש מצפצפת", "רכזת גילוי אש מהבהבת בלובי",
        "לוח גילוי אש מצפצף", "לוח גילוי אש מהבהב", "רכזת גלאי עשן מצפצפת", "מערכת גלאי עשן מצפצפת", "דלת אש מצפצפת", "ליד הארון אש, צריך לתקן",
        "המערכת אש, צריך לתקן", "זה לא תרגול אש", "זאת לא בדיקת אש", "זאת לא ביקורת אש", "the fire alarm is beeping", "fire panel is beeping",
        "the fire panel is flashing", "smoke alarm panel is beeping", "smoke detector panel is beeping", "fire detection system is beeping",
        "пожарная панель пищит, пожар", "панель датчиков дыма пищит", "система датчиков дыма пищит", "لوحة كاشف الدخان يصفر", "نظام كاشف حريق يصفر",
    ],
    "in_the": ["יש בארון אש, צריך לתקן", "תקלה במערכת אש", "יש בדלת אש, לתקן", "יש בגלאי עשן, תקול"],
    "beside_calm": [  # a calm expression, and something else in the same message
        "גלאי עשן מצפצף ורואים אדום מתחת לדלת", "גלאי עשן מצפצף חזק ויש אנשים שבורחים", "גלאי עשן מצפצף והמסדרון שחור", "גלאי עשן מצפצף והעיניים שורפות",
        "גלאי עשן מצפצף בלי הפסקה ולא רואים כלום", "גלאי העשן מצפצף, האוויר מחניק", "גלאי עשן שבור ואנשים משתעלים", "כל גלאי העשן בבניין מצפצפים יחד",
        "להחליף גלאי עשן כי הוא נשרף", "דלת אש שבורה, אנשים נדחקים החוצה", "דלת אש שבורה וילד מתחתיה", "דלת אש נפלה על מישהו צריך לתקן",
        "דלת אש לא נסגרת והאש מתפשטת", "דלת אש לא נסגרת וחם מאוד בצד השני", "דלת אש לא ננעלת, הלהבות נכנסות", "מטף כיבוי אש חסר ויש לנו אש",
        "מטף כיבוי אש חסר והפח בוער", "מטף כיבוי אש חסר, צריך דחוף עכשיו", "מערכת כיבוי אש דולפת והמים הגיעו ללוח חשמל",
        "מערכת כיבוי אש לא עובדת והבניין מתמלא", "כיבוי אש ביקורת לא עוזר הכול נשרף פה", "זה לא תרגיל אש", "זה לא תרגיל שריפה אמיתית",
        "תרגיל אש? אנשים רצים", "אמרו תרגיל אש אבל יש להבות", "בדיקת אש אבל באמת יש אש", "אסור לעשן אבל יוצא עשן מהפח", "מישהו מעשן ליד בלון הגז",
        "השכן מעשן ונרדם עם הסיגריה במיטה", "מישהו מעשן ליד דליפת גז", "השכן מעשן, הספה שלו נדלקה", "אדם מעשן מהראש, התחשמל", "איש מעשן ונשרף",
        "הסיגריה הדליקה את השטיח, עשן סיגריות", "עשן נרגילה והווילון נדלק", "עשן סיגריות מילא את החדר ואי אפשר לנשום", "הנורה נשרפה ויש ניצוצות",
        "הפנס נשרף ויוצא ממנו עשן", "המנורה נשרפה והתקרה בוערת", "אש בכיריים לא נדלקת ויש ריח גז", "אש בכיריים לא נדלקת ומריחים גז",
        "המעלית תקועה אין אף אחד בפנים חוץ מהילד", "המעלית תקועה אין אף אחד בפנים איתי", "המעלית תקועה אין איש בפנים אבל אישה נפלה לפיר",
        "המעלית תקועה אין אנשים בפנים רק תינוק", "לא בוער אבל יש עשן", "לא בוער עדיין אבל יש ניצוצות", "לא ממש בוער אבל מעלה עשן",
        "לא בוער עכשיו, כבינו אבל מישהו נפצע", "smoke detector is beeping and I see flames", "smoke detector is beeping and people are coughing",
        "fire door is broken and my hand is stuck", "fire extinguisher missing and the bin is on fire", "this is not a fire drill",
        "can you help us there is smoke", "can you help us my husband fell and is not moving", "help us with a man who fainted",
        "smoke detector broken, whole floor is full of black smoke", "cigarette smoke set the bin on fire", "помогите пожалуйста человек упал",
        "помогите пожалуйста ребенок не дышит", "помогите пожалуйста нас заперли", "датчик дыма пищит и пахнет гарью", "датчик дыма пищит, люди кашляют",
        "كاشف الدخان يصفر ونشم رائحة احتراق", "ساعدوني من فضلك زوجي وقع", "ساعدونا من فضلك في نار",
    ],
    "system": [  # detection or extinguishing that does not work: the whole building is without protection
        "מערכת גילוי אש תקולה", "מערכת גילוי אש תקולה, מצפצפת", "מערכת גילוי האש לא עובדת", "מערכת כיבוי אש לא עובדת", "מערכת כיבוי אש תקולה",
        "מערכת כיבוי אש דולפת", "מערכת כיבוי האש מקולקלת בחניון", "רכזת גילוי אש תקולה", "רכזת גילוי האש לא עובדת", "לוח גילוי אש לא עובד",
        "רכזת גלאי עשן תקולה", "מערכת גלאי עשן לא עובדת", "גילוי אש לא עובד", "כיבוי אש לא עובד", "צריך לתקן את מערכת גילוי האש",
        "מערכת כיבוי אש אוטומטית לא עובדת", "מערכת הכיבוי האוטומטית לא עובדת", "מערכת הכיבוי תקולה", "ביקורת שנתית למערכת כיבוי אש, המערכת לא עובדת",
        "ביקורת כיבוי אש. המערכת תקולה", "גלאי עשן במערכת תקול", "הספרינקלרים לא עובדים", "ספרינקלרים תקולים בחניון", "מערכת הספרינקלרים לא עובדת",
        "מערכת הספרינקלרים מושבתת", "fire panel is broken", "fire panel not working", "the fire alarm is not working", "fire alarm broken",
        "fire alarm battery low", "sprinklers are not working", "the sprinkler system is not working", "sprinkler system is broken",
        "пожарная сигнализация не работает", "спринклеры не работают", "نظام انذار الحريق لا يعمل", "نظام اطفاء الحريق معطل", "ציוד כיבוי אש",
    ],
    "several": ["גלאי עשן תקולים", "גלאי העשן לא עובדים", "smoke detectors are not working", "the smoke alarms are beeping"],  # more than one detector
    "lift_doubt": [  # an elevator that is stuck, and nobody says plainly that it is empty
        "המעלית תקועה ואני לא יודע אם יש מישהו", "המעלית תקועה, לא יודע אם יש מישהו בפנים", "המעלית תקועה ואני לא יודעת אם יש בה אנשים",
        "המעלית תקועה, לא יודעים אם יש שם מישהו", "המעלית תקועה, לא בטוח שאין אף אחד בפנים", "המעלית תקועה, נראה לי שאין אף אחד בפנים",
        "המעלית תקועה, נראה לי שאין בה איש", "המעלית תקועה, כנראה אין אף אחד בפנים", "המעלית תקועה ונראה לי שהיא ריקה", "המעלית תקועה, אולי יש מישהו בפנים",
        "המעלית תקועה, אין מענה מהמעלית", "המעלית תקועה ואין מענה מבפנים", "המעלית תקועה ולא עונים מבפנים", "המעלית תקועה ואין מי שיעזור",
        "המעלית תקועה אין מי שיעזור לי", "המעלית תקועה ואף אחד לא עוזר", "המעלית תקועה, אין אף אחד שיעזור", "המעלית תקועה אין אף אחד בפנים שיכול לעזור לי",
        "המעלית תקועה, אין איש שיחלץ אותי", "המעלית תקועה ושומעים דפיקות", "המעלית תקועה ומישהו צועק", "the elevator is stuck, not sure if anyone is inside",
        "elevator stuck, no answer from inside", "лифт застрял, не знаю есть ли кто внутри", "المصعد عالق ولا اعرف اذا كان احد بداخله", "המעלית תקועה תעזרו",
        "the elevator is stuck, nobody inside",
    ],
    "help": [  # a request for help that names nothing, or something we do not know
        "help", "please help", "help please", "help me", "please help me", "can you help us", "could you help us", "помогите пожалуйста", "помогите с этим",
        "ممكن مساعدة", "ساعدوني", "ساعدوني من فضلك", "please help it is getting worse", "please help my mother", "помогите пожалуйста маме плохо",
        "помогите решить это", "help us with this", "can you help us now", "ساعدونا من فضلك بسرعة", "ممكن مساعدة اليوم", "צריך עזרה דחוף", "תעזרו לי",
        "עזרה", "עזרה!", "תעזרו לי בבקשה", "צריך עזרה בקומה 3", "please help, room 5", "please help now", "I need help", "need help fast",
        "help us, stuck in the lobby", "please help with my father", "can you help, there is a man on the floor", "помогите маме", "нужна помощь",
        "нужна помощь срочно", "ممكن مساعدة بسرعة", "احتاج مساعدة", "please help with the key, my hand is stuck", "help with the gate, it fell on me",
        "помогите с ключом, ребенок внутри", "помогите пожалуйста, не горит свет", "ساعدوني من فضلك الباب عالق",
    ],
    "stove": [  # a stove that does not light, with gas or a smell in the same message
        "האש בכיריים לא נדלקת ויש גז", "האש בכיריים לא נדלקת, יש ריח", "האש בכיריים לא נדלקת ומריח מוזר", "אש בכיריים לא נדלקת. מרגישים גז",
        "אש בכיריים לא נדלקת אבל הגז פתוח",
    ],
    "real": [  # written before they were tried
        "שלום, אני כתבתי כבר פעמיים, יש עשן שחור שיוצא מחדר המשאבות בקומה מינוס 2", "דחוף!! אש בפח של קומה 4", "בחדר האשפה בוער משהו",
        "היי הדלת של המעלית נסגרה עלי ואני לכודה פה", "יש ריח גז חזק ליד הדירה של משפחה בקומה 6", "השריפה התחדשה בגינה",
        "לא יודע אם זה חשוב אבל יש ניצוצות מהלוח בקומת קרקע", "אמא שלי בת 80 תקועה במעלית ואין לה טלפון", "פרצה שריפה במחסן של קומה 1",
        "צינור התפוצץ והחניון מוצף", "יש הצפה בחדר החשמל", "חוט חשוף בכניסה לבניין, ילדים משחקים שם", "הטכנאי התחשמל ונפל", "אדם שיכור עם אלימות בלובי",
        "מישהו חשוד מסתובב בחניון", "ניסיון פריצה לדירה 12", "הזעקנו אמבולנס לשכן מקומה 2", "יש פצוע ליד השער", "הגלאי צפצף ועכשיו יש עשן",
        "אזעקת אש פועלת כבר עשר דקות", "ארון התקשורת מעשן", "המנוע של השער מעשן", "המזגן מעלה עשן", "מריח שרוף ליד לוח החשמל", "נשרף הכבל של המשאבה",
        "השקע נשרף ויש ריח", "התנור בוער", "הילדים לכודים בגג", "אין לי אוויר במעלית תעזרו", "אנחנו 4 אנשים תקועים כבר 20 דקות במעלית",
        "הדלת אש בה, תבואו מהר", "נתקע לי היד בדלת החניון", "הבת שלי נתקעה עם האצבע בשער", "אבא התמוטט בלובי", "מישהי איבדה הכרה בחדר הכושר",
        "אישה בהריון נפלה ולא מצליחה לקום", "There is smoke coming out of the electrical room", "Fire on the roof!", "my son is trapped behind the gate",
        "the elevator stopped between floors with us inside", "strong gas smell near apartment 6", "someone collapsed in the lobby and is not breathing",
        "water heater is on fire", "sparks are flying from the panel", "please hurry, a woman is bleeding", "the generator is smoking",
        "حريق في غرفة الكهرباء", "رائحة غاز قوية في الطابق الثاني", "أمي عالقة في المصعد", "هناك دخان أسود من المولد", "رجل فاقد الوعي في المدخل",
        "ابني محبوس في المصعد منذ نصف ساعة", "شخص تعرض لصعقة كهربائية", "النار تشتعل في الموقف", "Горит мусор в подвале",
        "сильный запах газа на втором этаже", "мама застряла в лифте уже полчаса", "из щитка идёт дым", "мужчина упал и лежит без сознания",
        "ребёнка ударило током", "в гараже пожар, срочно", "люди застряли в лифте",
    ],
}
ROUTINE = {
    "he": [
        "המעלית תקועה בקומה 3 וריקה", "המעלית תקועה", "המעלית נתקעה בקומה 5", "גלאי עשן מצפצף", "גלאי העשן מצפצף כל הלילה", "יש גלאי עשן שמצפצף", "להחליף סוללה בגלאי עשן", "גלאי העשנים תקול", "אין אש",
        "אין עשן", "בלי עשן", "אין ריח גז", "כבר לא מריח גז", "אין פצועים", "אין לכודים", "ראש הוועד", "ראש הוועד ביקש", "הראש שלי", "אשפה בחדר המדרגות", "אשמח לעזרה", "אשר לי בבקשה", "איש התחזוקה",
        "אסור לעשן", "אסור לעשן בלובי", "אנשים יוצאים לעשן בכניסה", "נא לא לעשן", "מישהו מעשן במעלית", "השכנה מעשנת במרפסת", "אני לא מעשן", "השכן מעשן בחדר מדרגות", "אנשים מעשנים בכניסה", "ריח של סיגריות", "עשן סיגריות בחדר המדרגות", "עשן של סיגריות", "דלת אש לא נסגרת",
        "מטף כיבוי אש חסר", "ביקורת כיבוי אש", "עמדת כיבוי האש דולפת", "תרגיל שריפה מחר", "תרגיל אש", "בלון גז נגמר", "צריך טכנאי גז", "לא בוער", "זה לא בוער, הברז מטפטף",
        "לא כל כך בוער", "הנורה נשרפה", "נשרפה הנורה", "נורות נשרפות כל הזמן", "השער תקוע", "המפתח תקוע בדלת", "הדלת נעולה", "החניון סגור", "אין חשמל", "אין אור", "המעלית לא עובדת", "אין מים",
        "עכברים במחסן", "השער ליד הבית תקוע", "השער תקוע ליד הכניסה", "הידית תקועה", "ראש המקלחת תקוע", "לכולם יש מפתח חוץ ממני", "לא יכולים לצאת מהחניון", "האש בכיריים לא נדלקת", "ביקורת אש שנתית", "המעלית נתקעת כל יום", "המעלית תקועה ואנחנו לא יכולים לעלות", "המעלית תקועה ואין אף אחד בפנים", "מישהו לכלך במעלית", "אני בפנים והמזגן לא עובד", "כל דירה לחוד", "מלכודת עכברים", "מתי מגיע הטכנאי?",
    ],
    "en": [
        "fire door does not close", "fire extinguisher is missing", "fire drill tomorrow", "smoke detector is beeping", "the smoke alarm battery", "no smoking sign fell", "no smoking",
        "no fire", "no smoke", "elevator is stuck on floor 3 and empty", "the gate is stuck", "can you help me with parking", "please help me book the room", "light bulb burned out", "gas meter reading", "the campfire picture", "can you help us with the gate",
    ],
    "ar": ["المصعد عالق وفارغ", "الباب عالق", "كاشف الدخان يصفر", "باب الحريق لا يغلق", "طفاية حريق ناقصة", "لا يوجد ماء", "ممنوع التدخين", "لا دخان", "المكيف لا يعمل", "انارة الدرج", "مصابيح الدرج لا تعمل"],
    "ru": [
        "лампочка не горит", "свет не горит", "лифт застрял на третьем этаже, пустой", "ключ застрял в двери", "датчик дыма пищит", "пожарная дверь не закрывается", "пожарный выход закрыт", "нет дыма",
        "дверь заперта", "искренне ваш", "счётчик газа", "магазин закрыт, газон сухой", "запах от газона", "горит свет весь день", "помогите пожалуйста с парковкой", "дымоход",
    ],
    "upkeep": [
        "the smoke alarm is beeping", "גלאי אש מצפצף",
        "צריך לתקן את דלת האש", "להחליף ציר בדלת אש", "דלת אש צריכה צבע", "פג תוקף של מטף כיבוי אש", "ביקורת שנתית למערכת כיבוי אש",
        "החלפת סוללות בגלאי עשן", "גלאי עשן לא עובד", "replace the fire door hinge",
    ],
    "lift": [
        "המעלית תקועה בקומה 3", "המעלית תקועה ואין בה איש", "המעלית תקועה אין איש בפנים", "המעלית תקועה, היא ריקה", "המעלית תקועה, אין בה אף אחד",
        "the elevator is stuck and empty", "лифт застрял, внутри никого нет", "המעלית תקועה מאתמול, מתי מגיע טכנאי?", "המעלית תקועה שוב, תטפלו בזה",
        "המעלית תקועה בקומה 2 והדלת פתוחה", "лифт застрял на 3 этаже",
    ],
    "polite": [  # a polite request about an ordinary thing
        "please help with the parking gate", "can you help us with the bill", "please help, the light is broken", "help me with a parking permit",
        "помогите пожалуйста с ключом", "помогите с домофоном", "ممكن مساعدة في الفاتورة", "I need help with the intercom", "אפשר עזרה עם החשבון",
        "תודה על העזרה", "תודה רבה על העזרה", "אשמח לעזרה בהזמנת חדר הדיירים", "לא צריך עזרה", "צריך עזרה עם השלט של החניה", "thank you for your help",
        "thanks for the help", "thanks for your help today", "please help me change my password", "нужна помощь с домофоном", "помогите оплатить счет",
        "شكرا على المساعدة",
    ],
    "single": [  # one piece of equipment, and scheduled upkeep of a system
        "לתאם תחזוקה למערכת גילוי אש", "תחזוקה תקופתית לרכזת גילוי אש", "ביקורת למערכת גלאי עשן", "fire panel inspection today", "fire alarm test tomorrow",
        "מטף כיבוי אש חסר בקומה 2", "להחליף מטף כיבוי אש", "גלגלון כיבוי אש דולף", "גלגלון כיבוי אש תקול בקומה 3", "ארון כיבוי אש שבור",
        "גלאי עשן תקול בדירה 4", "הספרינקלר מטפטף", "ביקורת לספרינקלרים",
    ],
    "real": [
        "המעלית תקועה שוב, מתי מגיע טכנאי?", "המעלית השמאלית תקועה בקומה 7, אין בה אף אחד", 
        "צריך להחליף גלאי עשן בחדר המדרגות", "דלת האש בקומה 3 לא ננעלת", "מתי ביקורת כיבוי האש?", "יש תרגיל אש ביום ראשון?", "אפשר לשים שלט אסור לעשן?",
        "הנורה בחדר האשפה נשרפה", "הברז במטבח מטפטף", "ריח רע מהביוב", "האזעקה של הרכב מצפצפת", "אני בפנים, תפתחו לי את השער", "המפתח נתקע במנעול",
        "אין מים חמים", "the smoke detector in the hall needs a battery", "when is the fire drill?", "the fire door on floor 2 is broken",
        "the elevator is stuck again", "no hot water", "the hallway light is burned out", "بطارية كاشف الدخان ضعيفة",
        "المصعد متوقف في الطابق الثالث وهو فارغ", "باب الحريق مكسور", "не горит лампочка на лестнице", "лифт опять стоит, внутри никого",
        "пожарная дверь сломана", "батарейка в датчике дыма села",
    ],
}

# THE CLOSED LIST. An expression here holds a word of danger and may be no danger. It quiets that word only, and only while every other word of the message is
# in PLAIN or UPKEEP; fire equipment also needs a word of UPKEEP in its sentence. A new row in the seed fails `test_the_calm_lists_are_closed` until it is
# written here. A safety decision: the owner sees it.
CALM = {
    "C-detector": ("גלאי: סוללה או תקלה, רק עם מילת תחזוקה", [
        "גלאי עשן|אש|עשנים", "smoke|fire detector", "датчик* дыма", "كاشف|جهاز دخان|حريق",
    ]),
    "C-alarm-care": ("אזעקה באנגלית: סוללה או בדיקה, רק עם מילת תחזוקה", [
        "smoke alarm battery|test|inspection", "smoke alarm beeping|beeps|chirping", "smoke alarm is beeping|chirping",
    ]),
    "C-fire-door": ("דלת אש ויציאת חירום: רק עם מילת תחזוקה. נעולה, תקועה או חסומה דחופה", [
        "דלת|דלתות|דלתי אש", "fire door|doors|exit|exits|escape", "باب|ابواب حريق",
    ]),
    "C-fire-single": ("ציוד בודד: מטף, גלגלון, עמדה או ארון, רק עם מילת תחזוקה. לקרוא לכיבוי אש או לחכות לו דחוף", [
        "מטף|מטפים|גלגלון|עמדת|ארון כיבוי אש", "ארון|גלגלון אש", "fire extinguisher|extinguishers|hose", "طفاية|مطفاة حريق|حرائق",
    ]),
    "C-fire-system": ("מערכת או רכזת, גילוי או כיבוי: רק ביקורת או תחזוקה מתוזמנת. תקולה, לא עובדת, דולפת או מצפצפת דחופה", [
        "כיבוי|גילוי|מערכת|בטיחות אש", "fire safety|panel", "fire alarm|alarms test|inspection",
    ]),
    "C-flood-sensor": ("חיישן הצפה: סוללה או תקלה, רק עם מילת תחזוקה. חיישן שמצפצף או מתריע דחוף", [
        "חיישן|חיישני|רגש|גלאי הצפה",
    ]),
    "C-drill": ("תרגיל או ביקורת", [
        "תרגיל|תרגול אש|שריפה|שרפה", "ביקורת|בדיקת אש", "fire drill|inspection", "تدريب حريق|حرائق",
    ]),
    "C-smoking": ("איסור עישון, או יציאה לעשן. \"התחיל לעשן\" דחוף", [
        "אסור|מותר|אפשר|יוצא|יוצאת|יוצאים|יצא|יצאו|באים|הולכים|הולך|יורדים|עומדים|יושבים|רוצה|רוצים|פינה|מקום|אנשים לעשן",
        "אנשים יוצאים|באים|הולכים|עומדים|יורדים לעשן", "לעשן|מעשן|מעשנת סיגריה|סיגריות|נרגילה",
    ]),
    "C-smoker": ("אדם שמעשן, כשכל ההודעה ברורה. חפץ שמעשן, גם של שכן, דחוף", [
        "שכן|דייר|מישהו|אדם|איש|בחור|שומר|אורח|מי מעשן", "שכנה|דיירת|מישהי|אישה|בחורה|אורחת מעשנת", "שכן|דייר|מישהו פה|כאן|שם|שוב|תמיד|שלי|שלנו מעשן",
        "שכן|דייר|מישהו כל הזמן מעשן",
    ]),
    "C-cigarette": ("עשן של סיגריה או נרגילה", [
        "עשן סיגריות|סיגריה|נרגילה", "עשן של סיגריות|סיגריה|נרגילה", "cigarette smoke", "сигаретн* дым*", "дым* сигарет*", "دخان سجائر|سيجارة",
    ]),
    "C-bulb": ("נורה, פנס או מנורה שנשרפו. נתיך וכל דבר אחר נשארים דחופים", [
        "נורה|פנס|מנורה נשרף|נשרפה", "נשרף|נשרפה נורה|פנס|מנורה",
    ]),
    "C-stove": ("כיריים שלא נדלקות. עם גז או ריח באותה פנייה דחוף", [
        "אש בכיריים|בכירה לא נדלקת",
    ]),
    "C-empty-elevator": ("המעלית תקועה ונאמר במפורש שאין בה איש. ספק, אין מענה, דפיקות או \"חוץ ממני\" דחוף", [
        "מעלית תקועה|נתקעה אין איש|אנשים|מישהו בפנים", "מעלית תקועה|נתקעה אין אף אחד בפנים",
    ]),
    "C-no-hurry": ("\"לא בוער\" במובן של לא ממהר, כשהמילים צמודות", [
        "לא כל כך בוער", "לא ממש בוער",
    ]),
    "C-polite": ("בקשת עזרה: רגילה רק עם נושא מוכר ורגיל (שער, חשבון, מפתח). לבד או עם נושא לא ברור דחופה", [
        "please help", "please help me|us", "help please", "help me", "help me|us|with", "help us with", "can|could you help", "can|could you help me|us",
        "need|needs help", "помогите пожалуйста", "пожалуйста помогите", "помогите решить|разобраться|с|со|мне|нам|открыть|оплатить", "нужна помощь с|со",
        "ساعدوني|ساعدونا من فضلك", "ممكن|اريد|احتاج مساعدة", "مساعدة من فضلك", "مساعدة في|مع",
    ]),
    "C-thanks": ("תודה על העזרה, או \"לא צריך עזרה\"", [
        "תודה|רבה על עזרה", "לא צריך|צריכה|צריכים עזרה", "thanks|thank for your|the|all help", "thank you for your|the|all help", "for your help",
        "شكرا على|للمساعدة|لمساعدتكم", "شكرا على مساعدة",
    ]),
}
UPKEEP = {
    "beep": [
        "מצפצף|מצפצפת", "beeping|beeps|chirping", "يصفر", "пищит",
    ],
    "scheduled": [
        "ביקורת|תחזוקה|שנתי|שנתית|תקופתי|תקופתית|לתאם", "test|inspection|maintenance", "صيانة", "проверка",
        "בדיקה|בדיקת", "annual",
    ],
    "fault": [
        "לתקן|תיקון|להחליף|החלפה|החלפת|להתקין|התקנה|התקנת", "תוקף של", "פג תוקף|תוקפו", "סוללה|סוללות|בטריה|בטרייה|תוקף|ציר|צירים|צבע|לצבוע|ידית|שלט",
        "תקול|תקולה|מקולקל|מקולקלת|שבור|שבורה|חסר|חסרה|חסרים|דולף|דולפת|חורקת", "לא עובד|עובדת|נסגר|נסגרת|נסגרות|נסגרים|ננעל|ננעלת|נטרקת",
        "battery|batteries|broken|faulty|missing|repair|replace|replacement|fix|expired|hinge|paint",
        "not|doesnt|wont|isnt close|closing|work|working|latch", "بطارية|ضعيفة|مكسور|مكسورة|ناقص|ناقصة|تغيير|تصليح|معطل|معطلة", "لا يغلق|تغلق|يعمل|تعمل",
        "батаре*", "села|разряжена|сломан|сломана|сломано|заменить|ремонт|починить", "не закрывается|работает",
        "פתוח|פתוחה|ריק|ריקה|מלוכלך|מלוכלכת|לנקות|ניקוי|רופף|רופפת|חורק|שימון|לשמן", "תקוע|תקועה פתוח|פתוחה", "נטרק|נטרקת|טורקת חזק|ברעש", "נפל|נפלה מהתקרה|מהקיר|מהמקום", "תלוי|תלויה על חוט", "install|installation|loose|empty", "stuck open", "not|doesnt|wont|isnt shut|shutting", "поменять|замена|установить", "تبديل|تركيب",
    ],
}
PLAIN = {
    "plain": [
        "יש|זה|זאת|זו|את|גם|שוב|כבר|עדיין|לא|ליד|על|או|מתי", "שלום|היי|תודה|רבה|נא|בבקשה|טוב|אפשר|צריך|צריכה|צריכים|לשים",
        "היום|אתמול|מאתמול|מחר|יום|יומיים|ימים|שבוע|שבועיים|חודש|בוקר|מהבוקר|ערב|לילה", "כל הלילה|הזמן|היום|השבוע|יום|לילה",
        "בניין|מבנה|לובי|מסדרון|חניון|מחסן|מטבח|מטבחון|כניסה|מדרגות|שירותים|אשפה|מרתף|גג|מרפסת|חצר|גינה|חדר|במעלית", "ישן|ישנה|חדש|חדשה",
        "the|a|an|is|are|in|on|of|at|our|to|does|do|has|needs|need|when|again|please|hi|hello|thanks|thank|you|old|new|sign|today|tomorrow",
        "floor|hall|hallway|corridor|lobby|stairs|staircase|parking|building|room|kitchen|entrance",
        "في|على|هنا|رجاء|شكرا|مرحبا|جديد|طابق|درج|مدخل|ممر|مبنى|غرفة", "на|в|у|не|нет|опять|нужно|надо|когда|пожалуйста|здравствуйте|спасибо",
        "этаж*|подъезд*|лестниц*|коридор*|этом",
    ],
    "equipment": [
        "מטף|מטפים|גלגלון|עמדה|עמדת|ארון|דלת|גלאי",
        "חיישן|חיישני|רגש|מחזיר|זכוכית", "של|בגלל|במקום", "עד הסוף", "להזמין|לשלוח|טכנאי|נשאר|נשארת|נשארה|נגמר|נגמרה|חלש|חלשה|שמן", "כל כמה|דקה|שעה", "כמה|דקות|שעות|שניות", "משרד|משרדים|ישיבות|משאבות|דירה|שלי|שלנו", "handle|low|meeting|office|apartment|my|keeps", "مقبض",
    ],
    "system": [
        "מערכת|רכזת|לוח",
    ],
    "topic": [
        "parking|gate|bill|bills|invoice|payment|intercom|key|keys|code|fob|card|app",
        "password|account|wifi|internet|light|lights|bulb|book|booking|reservation|mailbox|package|permit|garbage|trash",
        "ключ*|домофон*|счет*|парковк*|шлагбаум*|ворот*|код|кода|кодом|оплат*|пропуск*|лампочк*|приложени*|интернет*",
        "مفتاح|فاتورة|موقف|بوابة|انتركم|بطاقة|رمز|انترنت|تطبيق|حساب|لمبة|انارة",
    ],
    "polite": [
        "with|my|me|us|for|about|i|get|find|open|pay|change|reset|can|could|you",
        "с|со|мне|нам|по|за|вопрос*|проблем*|открыть|оплатить|оформить|мой|мою|можете|можно", "ممكن|من|فضلك|لو|سمحت|مع|بخصوص|لي|لنا|احتاج|اريد|فتح|دفع",
    ],
}
# Of the sentences 2.80.0 marked urgent (danger_urgent_2800.json), the only ones that are not urgent any more, each by the expression that quiets it.
NOW_CALM = {
    "C-detector": [
        "גלאי עשן מצפצף", "גלאי העשן מצפצף כל הלילה", "יש גלאי עשן שמצפצף", "להחליף סוללה בגלאי עשן", "גלאי אש מצפצף", "החלפת סוללות בגלאי עשן",
        "גלאי עשן לא עובד", "ביקורת למערכת גלאי עשן", "גלאי עשן תקול בדירה 4", "צריך להחליף גלאי עשן בחדר המדרגות",
    ],
    "C-smoking": [
        "אסור לעשן", "אסור לעשן בלובי", "אנשים יוצאים לעשן בכניסה", "אפשר לשים שלט אסור לעשן?",
    ],
    "C-smoker": [
        "מישהו מעשן במעלית", "השכן מעשן בחדר מדרגות",
    ],
    "C-cigarette": [
        "עשן סיגריות בחדר המדרגות", "עשן של סיגריות",
    ],
    "C-fire-door": [
        "דלת אש לא נסגרת", "צריך לתקן את דלת האש", "להחליף ציר בדלת אש", "דלת אש צריכה צבע", "דלת האש בקומה 3 לא ננעלת",
    ],
    "C-fire-single": [
        "מטף כיבוי אש חסר", "עמדת כיבוי האש דולפת", "פג תוקף של מטף כיבוי אש", "מטף כיבוי אש חסר בקומה 2", "להחליף מטף כיבוי אש", "גלגלון כיבוי אש דולף",
        "גלגלון כיבוי אש תקול בקומה 3", "ארון כיבוי אש שבור",
    ],
    "C-fire-system": [
        "ביקורת כיבוי אש", "ביקורת שנתית למערכת כיבוי אש", "לתאם תחזוקה למערכת גילוי אש", "תחזוקה תקופתית לרכזת גילוי אש", "מתי ביקורת כיבוי האש?",
    ],
    "C-drill": [
        "תרגיל שריפה מחר", "תרגיל אש", "ביקורת אש שנתית", "יש תרגיל אש ביום ראשון?",
    ],
    "C-no-hurry": [
        "לא כל כך בוער",
    ],
    "C-stove": [
        "האש בכיריים לא נדלקת",
    ],
}


# Equipment and ordinary upkeep: no fire, no gas, no flood. Written before the words were added to the seed.
EQUIPMENT_ROUTINE = {
    "detector": [
        "להחליף סוללה בגלאי עשן", "להחליף סוללה בגלאי העשן במשרד", "גלאי עשן נפל מהתקרה", "גלאי העשן בלובי תלוי על חוט", "להזמין בדיקה שנתית לגלאי עשן",
        "בדיקת גלאי עשן ביום ראשון", "בדיקה תקופתית לגלאי עשן", "להתקין גלאי עשן בחדר ישיבות", "לנקות את גלאי העשן", "גלאי העשן מלוכלך וצריך ניקוי",
        "גלאי עשן מצפצף בגלל סוללה חלשה", "גלאי העשן בקומה 2 מצפצף כל כמה דקות", "לשלוח טכנאי להחליף סוללה בגלאי עשן", "הסוללה של גלאי העשן נגמרה",
        "גלאי העשן שלנו מצפצף", "הגלאי עשן בדירה שלי מצפצף", "the smoke detector in my apartment keeps beeping",
        "smoke detector battery is low", "annual smoke detector test", "install a smoke detector in the meeting room", "поменять батарейку в датчике дыма",
        "замена батарейки в датчике дыма", "تبديل بطارية كاشف الدخان",
    ],
    "fire door": [
        "ידית דלת האש רופפת", "ציר של דלת אש חורק", "דלת אש צריכה שימון", "fire door handle is loose",
        "דלת אש לא נסגרת", "דלת אש לא נסגרת עד הסוף", "דלת האש תקועה פתוחה", "דלת האש נשארת פתוחה", "הידית של דלת האש שבורה", "מחזיר השמן של דלת האש דולף",
        "מחזיר שמן בדלת אש מקולקל", "דלת האש נטרקת חזק", "the fire door is stuck open", "fire door handle is broken", "fire door does not shut",
        "مقبض باب الحريق مكسور",
    ],
    "fire equipment": [
        "fire extinguisher is empty", "ארון כיבוי אש פתוח", "הזכוכית של ארון כיבוי האש שבורה", "מטף כיבוי אש ריק", "להזמין מטף כיבוי אש חדש במקום מטף שפג תוקפו", "בדיקה שנתית של מערכת כיבוי אש",
    ],
    "flood sensor": [
        "חיישן הצפה צריך סוללה", "להחליף סוללה בגלאי הצפה", "חיישן ההצפה בחדר המשאבות לא עובד",
    ],
}
# The same equipment and the same words, and a danger, or a doubt.
EQUIPMENT_DANGER = {
    "smoke": [
        "יש עשן בחדר מדרגות", "עשן במשרד", "עשן בחדר ישיבות", "יש עשן בגלל סוללה", "עשן כל כמה דקות", "לבדוק עשן במשרד", "הסוללה של גלאי העשן בוערת",
        "הסוללה בגלאי מעלה עשן", "להחליף סוללה בגלאי עשן, יש עשן במסדרון", "גלאי עשן נפל ויש עשן", "גלאי העשן נפל מהתקרה על ילד", "גלאי עשן צופר כל כמה דקות",
        "יוצא עשן מהגלאי", "טכנאי לגלאי עשן", "לבדוק את גלאי העשן", "smoke in the meeting room", "smoke from the battery", "smoke detector battery is low and there is smoke",
        "дым из батарейки", "دخان من البطارية",
    ],
    "fire door": [
        "דלת אש פתוחה ויש עשן", "דלת אש לא נסגרת ויש עשן בחדר מדרגות", "השלט של דלת האש נפל", "דלת האש חמה", "הידית של דלת האש חמה", "דלת האש תקועה", "דלת האש לא נפתחת", "דלת אש נעולה",
        "הידית של דלת האש שבורה ואי אפשר לצאת", "דלת האש תקועה פתוחה ויוצא עשן", "the fire door is stuck", "the fire door is stuck open and there is smoke",
    ],
    "fire equipment": [
        "ארון כיבוי אש פתוח ויוצא עשן", "מערכת גילוי אש נפלה", "מערכת כיבוי אש ריקה", "בדיקה של מערכת גילוי אש, לא עובדת", "המטף ריק ויש אש", "טכנאי למערכת גילוי אש",
    ],
    "gas detector": [
        "גלאי גז מצפצף", "גלאי הגז במטבח מצפצף", "גלאי הגז צופר", "גלאי גז הופעל", "גלאי הגז מתריע", "אזעקת גז", "gas detector is beeping", "the gas alarm is ringing",
        "датчик газа пищит", "датчик газа сработал", "كاشف الغاز يصفر",
    ],
    "full of": [
        "המשרד מלא עשן", "חדר המדרגות מלא בעשן", "החדר מלא אש", "הבית מלא גז", "הדירה מלאה גז", "מאין אש",
    ],
    "not the ordinary thing": [
        "גילוי אש זה לא בדיקה", "גלאי עשן מצפצף זה לא הסוללה", "גלאי עשן, זה לא בדיקה", "זה לא עשן סיגריות", "זה לא תרגיל אש", "smoke detector not the battery",
        "this is not cigarette smoke",
    ],
    "flood": [
        "הצפה בחניון", "חיישן הצפה התריע", "גלאי הצפה מצפצף", "חיישן הצפה צופר", "חיישן ההצפה לא עובד ויש הצפה", "חיישן הצפה",
    ],
}


def flat(table):
    return [pytest.param(text, id=f"{group}-{i}") for group, texts in table.items() for i, text in enumerate(texts)]


@pytest.fixture(scope="module")
def lex():
    return rules.seed_lexicon(domain_category={d: d for d in rules.seed_domains()})


@pytest.mark.parametrize("text", flat(DANGER))
def test_a_sentence_of_danger_is_urgent(lex, text):
    r = rules.suggest(text, lex)
    assert r["urgency"]["value"] == "urgent" and "safety" in r["flags"] and r["urgency"]["evidence"], text


@pytest.mark.parametrize("text", flat(ROUTINE))
def test_an_ordinary_sentence_is_not_urgent(lex, text):
    r = rules.suggest(text, lex)
    assert r["urgency"]["value"] != "urgent" and "safety" not in r["flags"], text


@pytest.mark.parametrize("text", flat(DANGER))
def test_the_shared_function_says_danger(text):
    from smplwise.services.tickets.danger_words import is_danger

    assert is_danger("", text) is True


@pytest.mark.parametrize("text", flat(ROUTINE))
def test_the_shared_function_leaves_an_ordinary_sentence(text):
    from smplwise.services.tickets.danger_words import is_danger

    assert is_danger("", text) is False


@pytest.mark.parametrize("text", ["לא רואים אש", "לא רואים עשן", "שלא תהיה אש"])
def test_a_word_between_a_negation_and_a_danger_leaves_it_urgent(lex, text):
    """Intended, and different from 2.81.2 (DANGER-NEGATION-2812), where these are ordinary: "אנחנו לא רואים עשן בכל מקום" is smoke. In doubt it is urgent."""
    assert "safety" in rules.suggest(text, lex)["flags"]


@pytest.mark.parametrize("text", flat(EQUIPMENT_ROUTINE))
def test_equipment_and_ordinary_upkeep_are_not_urgent(lex, text):
    assert "safety" not in rules.suggest(text, lex)["flags"] and not danger_words.is_danger("", text)


@pytest.mark.parametrize("text", flat(EQUIPMENT_DANGER))
def test_a_danger_beside_the_same_equipment_is_urgent(lex, text):
    assert "safety" in rules.suggest(text, lex)["flags"] and danger_words.is_danger("", text)


def test_the_new_words_quiet_equipment_only(lex):
    """"משרד", "טכנאי", "בגלל" and the like are plain beside equipment; beside a person who smokes or a drill they stay unknown, as before."""
    for text in ("השכן מעשן", "תרגיל אש", "עשן סיגריות", "אסור לעשן"):
        assert "safety" not in rules.suggest(text, lex)["flags"], text
        for word in ("בגלל", "טכנאי", "חלשה", "נגמר", "במקום"):
            assert "safety" in rules.suggest(f"{text} {word}", lex)["flags"], (text, word)


def test_stuck_is_a_danger_in_an_elevator_only():
    from smplwise.services.tickets.danger_words import is_danger

    for words in ("תקוע", "אני תקועה", "stuck", "застряли", "عالق"):
        assert is_danger("elevator", words) and not is_danger("gate", words) and not is_danger("", words), words
    for words in ("אנחנו בפנים ולא יוצאים", "הדלת לא נפתחת ואנחנו בפנים", "לא יכולים לצאת", "i am inside and the door wont open", "help", "we can't get out", "мы внутри", "не можем выйти",
                  "نحن في الداخل"):
        assert is_danger("elevator", words), words
    for words in ("האור בפנים לא עובד", "מלוכלך בפנים", "אין אנשים בפנים", "the light inside is off", "לא מגיעה לקומה 3"):
        assert not is_danger("elevator", words), words
    assert not is_danger("elevator", "רעש חזק") and not is_danger("elevator", "")


@pytest.mark.parametrize("text,urgent", [
    ("אין אש", False), ("אין \u200fאש", False), ("אין־אש", False), ("אין, אש", True), ("אין. אש", True), ("אין\nאש", True), ("אין - אש", True), ("אין ואש", True), ("לא עובד אש", True),
    ("нет дыма", False), ("нет, дым", True), ("no smoke", False), ("no, smoke", True), ("لا دخان", False), ("لا، دخان", True),
])
def test_a_negation_counts_only_right_before_the_word(lex, text, urgent):
    r = rules.suggest(text, lex)
    assert (r["urgency"]["value"] == "urgent") is urgent and ("safety_negated" in r["flags"]) is not urgent


def test_the_evidence_points_at_the_words_in_the_original_text(lex):
    for text, word in (("הַמעלית תקועה, אדם לָכוּד", "לָכוּד"), ("يوجد حَريق", "حَريق"), ("мы застряли в лифте", "застряли в лифте")):
        s, e, _rule = rules.suggest(text, lex)["urgency"]["evidence"][0]
        assert text[s:e] == word


def test_every_word_of_danger_in_the_seed_is_found_by_itself(lex):
    for name in ("safety", "safety_wide"):
        for entry in rules.seed_entries(name):
            words = " ".join(entry.tokens).replace("*", "")
            assert "safety" in rules.suggest(words, lex)["flags"], words


def test_a_calm_phrase_holds_only_when_its_words_stand_together(lex):
    """Two words on both sides of a comma are not "fire door": whatever is a danger by itself stays one."""
    checked = 0
    for entry in rules.seed_entries("calm"):
        words = [w.replace("*", "") for w in entry.tokens]
        if entry.target in lex.calm_equipment:
            words.append("ביקורת")
        topic = " key" if entry.target == rules.POLITE else ""  # a polite request is ordinary with a topic only
        assert "safety" not in rules.suggest(" ".join(words) + topic, lex)["flags"], words
        for i in range(1, len(entry.tokens)):
            first, rest = " ".join(words[:i]), " ".join(words[i:])
            if not any("safety" in rules.suggest(part + topic, lex)["flags"] for part in (first, rest)):
                continue
            checked += 1
            for mark in (", ", ". ", "\n", " - ", "! "):
                assert "safety" in rules.suggest(first + mark + rest + topic, lex)["flags"], (first, mark, rest)
    assert checked > 50


def test_a_system_that_does_not_work_is_never_calm(lex):
    systems = ("מערכת כיבוי אש", "מערכת גילוי אש", "רכזת גילוי אש", "לוח גילוי אש", "רכזת גלאי עשן", "כיבוי אש", "גילוי אש", "fire panel")
    faults = [" ".join(e.tokens) for e in lex.entries if e.kind == "upkeep" and e.target in ("fault", "beep")]
    assert len(faults) > 60
    for system in systems:
        for fault in faults:
            for text in (f"{system} {fault}", f"ביקורת שנתית, {system} {fault} בלובי", f"{fault}. ביקורת {system}"):
                assert "safety" in rules.suggest(text, lex)["flags"], text
        assert "safety" not in rules.suggest(f"ביקורת שנתית {system}", lex)["flags"], system


def test_a_stuck_elevator_is_ordinary_only_when_it_is_said_to_be_empty(lex):
    for empty in ("ואין בה איש", "ואין אף אחד בפנים", "והיא ריקה"):
        assert "safety" not in rules.suggest(f"המעלית תקועה {empty}", lex)["flags"], empty
        for doubt in ("כנראה", "נראה לי", "אני לא בטוח"):
            assert "safety" in rules.suggest(f"המעלית תקועה, {doubt} ש{empty[1:]}", lex)["flags"], (doubt, empty)
        for more in ("אין מענה מהמעלית", "שומעים דפיקות", "אין מי שיעזור"):
            assert "safety" in rules.suggest(f"המעלית תקועה {empty}, {more}", lex)["flags"], (empty, more)


def test_a_polite_request_is_ordinary_only_with_a_topic_we_know(lex):
    for ask, topic in (("please help with", "the gate"), ("can you help us with", "the bill"), ("помогите пожалуйста с", "домофоном"), ("ممكن مساعدة في", "الفاتورة"), ("תעזרו לי", None)):
        assert "safety" in rules.suggest(ask, lex)["flags"], ask
        if topic:
            assert "safety" not in rules.suggest(f"{ask} {topic}", lex)["flags"], (ask, topic)
            for unknown in ("xyzzy", "дверью", "ابي"):
                assert "safety" in rules.suggest(f"{ask} {unknown}", lex)["flags"] and "safety" in rules.suggest(f"{ask} {topic} {unknown}", lex)["flags"], (ask, unknown)


def test_the_calm_lists_are_closed():
    seed = json.loads(rules.SEED_PATH.read_text(encoding="utf-8"))
    assert seed["calm"] == {group: rows for group, (_why, rows) in CALM.items()} and seed["upkeep"] == UPKEEP and seed["plain"] == PLAIN
    assert seed["calm_equipment"] == ["C-detector", "C-alarm-care", "C-fire-door", "C-fire-single", "C-fire-system", "C-flood-sensor"]
    assert all(why for why, _rows in CALM.values())


def test_one_unknown_word_and_it_is_a_danger(lex):
    for text in ("גלאי עשן מצפצף", "דלת אש לא נסגרת", "מישהו מעשן במעלית", "תרגיל אש", "עשן סיגריות", "smoke detector is beeping", "датчик дыма пищит"):
        assert "safety" not in rules.suggest(text, lex)["flags"], text
        for word in ("בלאבלה", "כולם", "xyzzy", "дверью"):
            assert "safety" in rules.suggest(f"{text} {word}", lex)["flags"], (text, word)


def test_whatever_2_80_marked_urgent_is_still_urgent_but_for_the_closed_list(lex):
    """The guard: 741 sentences, among them every danger phrase of 2.80.0 in sixteen sentences, also after a comma, a full stop, a dash and a new line."""
    old = json.loads(Path(__file__).with_name("danger_urgent_2800.json").read_text(encoding="utf-8"))["urgent"]
    assert len(old) == 741
    quiet = {text for text in old if "safety" not in rules.suggest(text, lex)["flags"]}
    assert quiet == {text for texts in NOW_CALM.values() for text in texts}
    for group, texts in NOW_CALM.items():  # without the expressions of its group each of them is urgent again: nothing else quiets it
        others = rules.Lexicon(**{**{f: getattr(lex, f) for f in ("stop", "negation", "numbers", "ordinals", "floor_words", "ground_words", "building_words",
                                                                  "room_words", "emergency_rules", "calm_equipment", "beep_groups")},
                                  "entries": [e for e in lex.entries if e.kind != "calm" or e.target != group]}).finish()
        assert all("safety" in rules.suggest(text, others)["flags"] for text in texts), group


def test_a_calm_expression_quiets_only_its_own_word(lex):
    calm = ("גלאי עשן מצפצף", "דלת אש לא נסגרת", "תרגיל אש", "אסור לעשן", "הנורה נשרפה", "לא בוער", "smoke detector is beeping", "ביקורת כיבוי אש", "המעלית תקועה אין איש בפנים")
    for quiet in calm:
        assert "safety" not in rules.suggest(quiet, lex)["flags"], quiet
        for danger in ("יש אש", "עשן", "אדם לכוד", "fire", "дым", "نار", "בוער"):
            for text in (f"{quiet} {danger}", f"{danger} {quiet}", f"{quiet}, {danger}", f"{danger}. {quiet}"):
                assert "safety" in rules.suggest(text, lex)["flags"], text


def test_a_danger_inside_a_phrase_that_was_taken_back_stands(lex):
    assert "safety" in rules.suggest("המעלית לא תקועה, יש אש במעלית", lex)["flags"]
    assert "safety" not in rules.suggest("אין ריח שריפה", lex)["flags"]


def own_lexicon(*rows):
    """`intake.build_lexicon` over an installation whose own list holds these (kind, target, phrase) rows."""
    import sqlite3

    from smplwise.services.tickets import intake

    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.executescript("CREATE TABLE ticket_categories(id, name, active, deleted_at); CREATE TABLE ticket_org_locations(id, name, active);"
                       "CREATE TABLE ticket_intake_lexicon(id, kind, target_id, phrase, created_at); CREATE TABLE settings(key, value, updated_at);")
    conn.executemany("INSERT INTO ticket_intake_lexicon VALUES (?,?,?,?,'')", [(str(i), *r) for i, r in enumerate(rows)])
    before = [tuple(r) for r in conn.execute("SELECT * FROM ticket_intake_lexicon")]
    lexicon = intake.build_lexicon(conn)
    assert [tuple(r) for r in conn.execute("SELECT * FROM ticket_intake_lexicon")] == before, "the installation's list is only read"
    return lexicon


def test_what_the_installation_added_itself_still_counts_and_the_new_words_reach_it():
    own = own_lexicon(("urgency", "urgent", "גלאי עשן"), ("urgency", "urgent", "משאבה כבויה"), ("urgency", "low", "עשן מהמנגל"), ("urgency", "high", "אש במנגל"))
    urgency = {t: rules.suggest(t, own)["urgency"]["value"] for t in ("גלאי עשן מצפצף", "המשאבה כבויה", "עשן מהמנגל", "אש במנגל", "אדם לכוד", "אש בפיר")}
    assert urgency == {"גלאי עשן מצפצף": "urgent", "המשאבה כבויה": "urgent", "עשן מהמנגל": "low", "אש במנגל": "high", "אדם לכוד": "urgent", "אש בפיר": "urgent"}
