"""DANGER-WORDS-2820: which free texts are a danger. Every sentence is written here (never a real message). The same sentences are read by the
intake queue (`intake_rules.suggest` with the shipped lexicon) and by the one shared function (`danger_words.is_danger`)."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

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
        "אסור לעשן", "אסור לעשן בלובי", "אנשים יוצאים לעשן בכניסה", "נא לא לעשן", "מישהו מעשן במעלית", "השכנה מעשנת במרפסת", "אני לא מעשן", "צריך מטף כיבוי אש", "מערכת גילוי אש תקולה", "השכן מעשן בחדר מדרגות", "אנשים מעשנים בכניסה", "ריח של סיגריות", "עשן סיגריות בחדר המדרגות", "עשן של סיגריות", "דלת אש לא נסגרת", "דלת האש תקועה", "דלתות אש",
        "מטף כיבוי אש חסר", "ציוד כיבוי אש", "ביקורת כיבוי אש", "עמדת כיבוי האש דולפת", "רכזת גילוי אש", "תרגיל שריפה מחר", "תרגיל אש", "בלון גז נגמר", "צריך טכנאי גז", "לא בוער", "זה לא בוער, הברז מטפטף",
        "לא כל כך בוער", "הנורה נשרפה", "נשרפה הנורה", "נורות נשרפות כל הזמן", "הנתיך נשרף", "השער תקוע", "המפתח תקוע בדלת", "הדלת נעולה", "החניון סגור", "אין חשמל", "אין אור", "המעלית לא עובדת", "אין מים",
        "עכברים במחסן", "גלאי העשן פועל", "השער ליד הבית תקוע", "השער תקוע ליד הכניסה", "הידית תקועה", "ראש המקלחת תקוע", "לכולם יש מפתח חוץ ממני", "לא יכולים לצאת מהחניון", "האש בכיריים לא נדלקת", "ביקורת אש שנתית", "המעלית נתקעת כל יום", "המעלית תקועה ואנחנו לא יכולים לעלות", "המעלית תקועה ואין אף אחד בפנים", "מישהו לכלך במעלית", "אני בפנים והמזגן לא עובד", "כל דירה לחוד", "מלכודת עכברים", "מתי מגיע הטכנאי?",
    ],
    "en": [
        "fire door does not close", "the fire doors are blocked", "fire extinguisher is missing", "fire drill tomorrow", "smoke detector is beeping", "the smoke alarm battery", "no smoking sign fell", "no smoking",
        "no fire", "no smoke", "elevator is stuck on floor 3 and empty", "the gate is stuck", "can you help me with parking", "please help me book the room", "light bulb burned out", "gas meter reading", "the campfire picture", "can you help us with the gate",
    ],
    "ar": ["المصعد عالق وفارغ", "الباب عالق", "كاشف الدخان يصفر", "باب الحريق لا يغلق", "طفاية حريق ناقصة", "لا يوجد ماء", "ممنوع التدخين", "لا دخان", "المكيف لا يعمل", "انارة الدرج", "مصابيح الدرج لا تعمل"],
    "ru": [
        "лампочка не горит", "свет не горит", "лифт застрял на третьем этаже, пустой", "ключ застрял в двери", "датчик дыма пищит", "пожарная дверь не закрывается", "пожарный выход закрыт", "нет дыма",
        "дверь заперта", "искренне ваш", "счётчик газа", "магазин закрыт, газон сухой", "запах от газона", "горит свет весь день", "помогите пожалуйста с парковкой", "дымоход",
    ],
    "real": [
        "המעלית תקועה שוב, מתי מגיע טכנאי?", "המעלית השמאלית תקועה בקומה 7, אין בה אף אחד", "גלאי העשן בקומה 2 מהבהב באדום",
        "צריך להחליף גלאי עשן בחדר המדרגות", "דלת האש בקומה 3 לא ננעלת", "מתי ביקורת כיבוי האש?", "יש תרגיל אש ביום ראשון?", "אפשר לשים שלט אסור לעשן?",
        "הנורה בחדר האשפה נשרפה", "הברז במטבח מטפטף", "ריח רע מהביוב", "האזעקה של הרכב מצפצפת", "אני בפנים, תפתחו לי את השער", "המפתח נתקע במנעול",
        "אין מים חמים", "the smoke detector in the hall needs a battery", "when is the fire drill?", "the fire door on floor 2 is broken",
        "the elevator is stuck again", "no hot water", "the hallway light is burned out", "بطارية كاشف الدخان ضعيفة",
        "المصعد متوقف في الطابق الثالث وهو فارغ", "باب الحريق مكسور", "не горит лампочка на лестнице", "лифт опять стоит, внутри никого",
        "пожарная дверь сломана", "батарейка в датчике дыма села",
    ],
}

# THE CLOSED LIST. An expression here holds a word of danger and is not a danger; it quiets that word only, when its words stand together in one
# sentence. A new row in the seed's `calm` fails `test_the_calm_list_is_closed` until it is written here with its reason. A safety decision: the owner sees it.
CALM = {
    "C-detector": ("גלאי עשן: כמעט תמיד סוללה או תקלה. גלאי שהופעל, צופר או מצלצל נשאר דחוף", [
        "גלאי עשן|אש|עשנים", "smoke|fire detector|detectors", "датчик* дыма", "كاشف|جهاز دخان|حريق",
    ]),
    "C-alarm-care": ("סוללה, בדיקה או צפצוף של אזעקה באנגלית. אזעקה סתם נשארת דחופה", [
        "smoke|fire alarm|alarms battery|test|panel|beeping|beeps|chirping|inspection", "smoke|fire alarm is beeping|chirping",
    ]),
    "C-fire-door": ("דלת אש ויציאת חירום הן חלק מהבניין. \"הדלת אש\" נשאר דחוף", [
        "דלת|דלתות|דלתי אש", "fire door|doors|exit|exits|escape", "باب|ابواب حريق",
    ]),
    "C-fire-equipment": ("ציוד ומערכות כיבוי וגילוי. להזמין או לקרוא לכיבוי אש, ומערכת שהופעלה, נשארים דחופים", [
        "כיבוי|גילוי|מערכת|בטיחות אש", "ארון אש", "fire extinguisher|extinguishers|hose|safety|panel", "طفاية|مطفاة حريق|حرائق",
    ]),
    "C-drill": ("תרגיל או ביקורת", [
        "תרגיל|תרגול אש|שריפה|שרפה", "ביקורת|בדיקת אש", "fire drill|inspection", "تدريب حريق|حرائق",
    ]),
    "C-smoking": ("אדם שמעשן. \"הלוח מעשן\", \"הדוד מעשן\", \"התחיל לעשן\" נשארים דחופים", [
        "אסור|מותר|אפשר|יוצא|יוצאת|יוצאים|יצא|יצאו|באים|הולכים|הולך|יורדים|עומדים|יושבים|רוצה|רוצים|פינה|מקום|אנשים לעשן",
        "לעשן|מעשן|מעשנת סיגריה|סיגריות|נרגילה", "שכן|דייר|מישהו|אדם|איש|בחור|שומר|אורח|מי מעשן", "שכנה|דיירת|מישהי|אישה|בחורה|אורחת מעשנת",
        "שכן|דייר|מישהו פה|כאן|שם|שוב|תמיד|שלי|שלנו מעשן", "שכן|דייר|מישהו כל הזמן מעשן",
    ]),
    "C-cigarette": ("עשן של סיגריה או נרגילה", [
        "עשן סיגריות|סיגריה|נרגילה", "עשן של סיגריות|סיגריה|נרגילה", "cigarette smoke", "сигаретн* дым*", "дым* сигарет*", "دخان سجائر|سيجارة",
    ]),
    "C-bulb": ("נורה, פנס או נתיך שנשרפו. כל דבר אחר שנשרף נשאר דחוף", [
        "נורה|פנס|נתיך|מנורה נשרף|נשרפה", "נשרף|נשרפה נורה|פנס|נתיך|מנורה",
    ]),
    "C-stove": ("כיריים שלא נדלקות", [
        "אש בכיריים|בכירה לא נדלקת",
    ]),
    "C-empty-elevator": ("המעלית תקועה ונאמר במפורש שאין בה איש. \"חוץ ממני\" נשאר דחוף", [
        "מעלית תקועה|נתקעה אין איש|אנשים|מישהו בפנים", "מעלית תקועה|נתקעה אין אף אחד בפנים",
    ]),
    "C-no-hurry": ("\"לא בוער\" במובן של לא ממהר, כשהמילים צמודות", [
        "לא כל כך בוער", "לא ממש בוער",
    ]),
    "C-polite": ("בקשת עזרה מנומסת. \"הצילו\", \"help us\", \"помогите\" לבד נשארים דחופים", [
        "help us with", "can|could you help us", "помогите пожалуйста", "помогите решить|разобраться|с", "ساعدوني|ساعدونا من فضلك",
    ]),
}
# Of the sentences 2.80.0 marked urgent (danger_urgent_2800.json), the only ones that are not urgent any more, each by the expression that quiets it.
NOW_CALM = {
    "C-detector": [
        "גלאי עשן מצפצף", "גלאי העשן מצפצף כל הלילה", "יש גלאי עשן שמצפצף", "להחליף סוללה בגלאי עשן", "גלאי העשן פועל", "גלאי העשן בקומה 2 מהבהב באדום",
        "צריך להחליף גלאי עשן בחדר המדרגות",
    ],
    "C-smoking": [
        "אסור לעשן", "אסור לעשן בלובי", "אנשים יוצאים לעשן בכניסה", "מישהו מעשן במעלית", "השכן מעשן בחדר מדרגות", "אפשר לשים שלט אסור לעשן?",
    ],
    "C-cigarette": [
        "עשן סיגריות בחדר המדרגות", "עשן של סיגריות",
    ],
    "C-fire-door": [
        "דלת אש לא נסגרת", "דלת האש תקועה", "דלתות אש", "דלת האש בקומה 3 לא ננעלת",
    ],
    "C-fire-equipment": [
        "צריך מטף כיבוי אש", "מערכת גילוי אש תקולה", "מטף כיבוי אש חסר", "ציוד כיבוי אש", "ביקורת כיבוי אש", "עמדת כיבוי האש דולפת", "רכזת גילוי אש",
        "מתי ביקורת כיבוי האש?",
    ],
    "C-drill": [
        "תרגיל שריפה מחר", "תרגיל אש", "ביקורת אש שנתית", "יש תרגיל אש ביום ראשון?",
    ],
    "C-no-hurry": [
        "לא כל כך בוער",
    ],
    "C-bulb": [
        "הנתיך נשרף",
    ],
    "C-stove": [
        "האש בכיריים לא נדלקת",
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
        assert "safety" not in rules.suggest(" ".join(words), lex)["flags"], words
        for i in range(1, len(words)):
            first, rest = " ".join(words[:i]), " ".join(words[i:])
            if not any("safety" in rules.suggest(part, lex)["flags"] for part in (first, rest)):
                continue
            checked += 1
            for mark in (", ", ". ", "\n", " - ", "! "):
                assert "safety" in rules.suggest(first + mark + rest, lex)["flags"], (first, mark, rest)
    assert checked > 50


def test_the_calm_list_is_closed():
    seed = json.loads(rules.SEED_PATH.read_text(encoding="utf-8"))["calm"]
    assert seed == {group: rows for group, (_why, rows) in CALM.items()}
    assert all(why for why, _rows in CALM.values())


def test_whatever_2_80_marked_urgent_is_still_urgent_but_for_the_closed_list(lex):
    """The guard: 611 sentences, among them every danger phrase of 2.80.0 in sixteen sentences, also after a comma, a full stop, a dash and a new line."""
    old = json.loads(Path(__file__).with_name("danger_urgent_2800.json").read_text(encoding="utf-8"))["urgent"]
    assert len(old) == 611
    quiet = {text for text in old if "safety" not in rules.suggest(text, lex)["flags"]}
    assert quiet == {text for texts in NOW_CALM.values() for text in texts}
    for group, texts in NOW_CALM.items():  # without the expressions of its group each of them is urgent again: nothing else quiets it
        others = rules.Lexicon(**{**{f: getattr(lex, f) for f in ("stop", "negation", "numbers", "ordinals", "floor_words", "ground_words", "building_words",
                                                                  "room_words", "emergency_rules")},
                                  "entries": [e for e in lex.entries if e.kind != "calm" or e.target != group]}).finish()
        assert all("safety" in rules.suggest(text, others)["flags"] for text in texts), group


def test_a_calm_expression_quiets_only_its_own_word(lex):
    calm = ("גלאי עשן מצפצף", "דלת אש לא נסגרת", "תרגיל אש", "אסור לעשן", "הנורה נשרפה", "לא בוער", "smoke detector is beeping", "כיבוי אש", "המעלית תקועה אין איש בפנים")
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
                       "CREATE TABLE ticket_intake_lexicon(id, kind, target_id, phrase, created_at);")
    conn.executemany("INSERT INTO ticket_intake_lexicon VALUES (?,?,?,?,'')", [(str(i), *r) for i, r in enumerate(rows)])
    before = [tuple(r) for r in conn.execute("SELECT * FROM ticket_intake_lexicon")]
    lexicon = intake.build_lexicon(conn)
    assert [tuple(r) for r in conn.execute("SELECT * FROM ticket_intake_lexicon")] == before, "the installation's list is only read"
    return lexicon


def test_what_the_installation_added_itself_still_counts_and_the_new_words_reach_it():
    own = own_lexicon(("urgency", "urgent", "גלאי עשן"), ("urgency", "urgent", "משאבה כבויה"), ("urgency", "low", "עשן מהמנגל"), ("urgency", "high", "אש במנגל"))
    urgency = {t: rules.suggest(t, own)["urgency"]["value"] for t in ("גלאי עשן מצפצף", "המשאבה כבויה", "עשן מהמנגל", "אש במנגל", "אדם לכוד", "אש בפיר")}
    assert urgency == {"גלאי עשן מצפצף": "urgent", "המשאבה כבויה": "urgent", "עשן מהמנגל": "low", "אש במנגל": "high", "אדם לכוד": "urgent", "אש בפיר": "urgent"}
