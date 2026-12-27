# DANGER-WORDS-2820 - which free texts are a danger

Branch `pilot/DANGER-WORDS-2820`, base `origin/release/2800-all` (2.80.0). Target release: 2.82 (moved from 2.81 by the owner on 2026-12-24).
No migration, no new permission, route, setting or screen.

**Two commits, each may be taken alone.** The first adds dangers and takes nothing down: every sentence 2.81.1 marks urgent stays urgent. The second, this one, fills the list `calm_routine`: only the ordinary requests
that are not urgent any more: the Hebrew expressions of the closed list below. The owner approved it on 2026-12-26: ordinary requests are ordinary.

## What was wrong

A free-text request is "urgent" (first in the queue, title "פנייה דחופה ממתינה לאישור") only when the shipped lexicon finds a phrase of danger.

* The lexicon did not know "לכוד", most inflections ("פצועה", "נפצע", "התחשמלתי"), fainting, breathing, a cry for help, and had no word at all in English,
  Arabic or Russian.
* A negation up to two words before the danger took it back, also over a comma: "המעלית לא עובדת, אש בפיר" and "אין אור, אש" were ordinary requests.
* Everyday sentences were urgent: "גלאי עשן מצפצף", "אסור לעשן", "דלת אש לא נסגרת", "תרגיל אש".

Found today, out of the first list of sentences of the test (written before the change, commit `774aed4fd0`):

| Danger | Found | | Everyday sentences | Left alone |
|---|---|---|---|---|
| Hebrew: trapped | 1 of 29 | | Hebrew | 38 of 59 |
| Hebrew: fire, smoke | 13 of 25 | | English | 17 of 17 |
| Hebrew: electricity | 5 of 10 | | Arabic | 10 of 10 |
| Hebrew: injured, fainted, breathing | 3 of 21 | | Russian | 14 of 14 |
| Hebrew: gas | 3 of 10 | | | |
| English / Arabic / Russian | 0 of 27 / 27 / 30 | | | |

All the sentences of danger are found now, and so are those added since. Of the everyday ones eight Hebrew and one English were moved to "in doubt, urgent". The lists were written together with the lexicon, so this says that these sentences work, not that
every sentence will. A better measure: of 62 more sentences of danger, written before they were tried, 56 were found at the first try (2.80.0: 26), and of 29
everyday ones 28 were left alone. The six are in the lexicon now.

## The rules now

1. **In doubt it is urgent.** A false alarm costs a look, a missed one may cost a life.
2. **A negation counts only right before the word**, with nothing but a space between: "אין אש", "нет дыма", "no smoke", "لا دخان". Another word, a comma, a
   full stop, a dash, "ו" (and) or a new line (the next message) between them, and it is a danger.
3. **Danger is weighed by itself.** "כבר לכודים שעה" is a danger although "כבר שעה" is a longer phrase of haste.
4. **An expression that only looks like a danger** ("גלאי עשן") is on a closed list, and it is calm only when all of this holds:
   * its words stand together in one sentence, with no punctuation between them ("לא נסגרת הדלת, אש בחדר" is no fire door);
   * **every other word of the whole message is on a closed list of plain words**: a place, a number, a day, a courtesy, or upkeep. One word that is not there, and it
     is a danger: "גלאי עשן מצפצף והעיניים שורפות". A list of what may go wrong is never complete, so there is none;
   * fire equipment also needs a word of upkeep in its sentence: סוללה, לתקן, להחליף, ביקורת, תוקף, ציר, צבע, תקול, לא נסגרת and the like. "גלאי עשן" alone is urgent, and so
     are a fire door that is locked, stuck or blocked, a system that is active, and waiting for the fire brigade. A beep counts as upkeep
     for a single detector only;
   * **one piece of equipment may be faulty, a system may not.** One extinguisher, detector, door, hose reel or cabinet that is broken or missing is upkeep. A detection
     or extinguishing system or panel that is faulty, does not work, leaks, beeps or flashes leaves the whole building without protection: urgent. Of a system only
     its scheduled inspection or maintenance is calm. Several detectors that do not work are urgent too.

   It quiets the word inside it only.
   A polite request ("please help with", "помогите пожалуйста", "ممكن مساعدة") is calm only when the message names a topic from a closed list (gate, bill, key, intercom and the
   like) and holds no word we do not know. "help" and "помогите" alone, or about something unclear, are urgent. In Hebrew "עזרה" and "תעזרו לי" are urgent when the message says
   nothing else; with other words they are ordinary, because that is how people write about anything.
   **A stuck elevator is ordinary until there is a doubt.** "I do not know if anyone is there", "I think it is empty", "no answer", knocking, shouting or a request for help beside it
   (`lift_doubt`), and it is urgent, also when the message says that it is empty.
5. **Spelling:** Hebrew vowel points, final letters, quotation marks and repeated letters as before; Arabic vowel signs, hamzas and attached letters; Russian ё.
   Common mistakes are listed ("אשן", "סריפה", "לחודים", "טקועים", "במעליט"). There is no guessing of other mistakes.

6. **"Full of" is not "no".** Only "and", "that" and "with" come off a negation word ("ולא", "שאין", "בלא"). "המשרד מלא עשן" is urgent. The same change is in 2.81.2 as
   `DANGER-NEGATION-2812`, which keeps the wider window of 2.81: there "לא רואים אש" is ordinary, here it is urgent by rule 2 (a word between them).
7. **An explanation that is turned down explains nothing.** "גלאי עשן מצפצף, זה לא הסוללה", "גילוי אש, זה לא בדיקה", "זה לא עשן סיגריות" are urgent.
8. **A gas detector or a flood sensor that beeps, sounds or is triggered is urgent.** For a smoke detector alone a beep is a flat battery.

## Added on 2026-12-25: equipment and ordinary upkeep (the owner decided on 2026-12-26 that ordinary requests are ordinary)

More words of ordinary upkeep, so that more plain requests about equipment are not urgent. Those marked "equipment" are plain beside fire equipment and flood sensors only; beside
a person who smokes or a drill they stay unknown, so the message stays urgent.

| Kind | Words |
|---|---|
| Upkeep | בדיקה, בדיקת, ניקוי, לנקות, מלוכלך, ריק, פתוח, רופף, חורק, שימון, לשמן, "תקועה פתוחה", "נטרקת חזק / ברעש", "נפל מהתקרה / מהקיר / מהמקום", "תלוי על חוט" |
| Equipment | מחזיר, שמן, זכוכית, חיישן, של, בגלל, במקום, "עד הסוף", להזמין, לשלוח, טכנאי, נשאר, נגמר, חלש, "כל כמה", דקות, שעות, שניות, משרד, ישיבות, משאבות, דירה, שלי, שלנו |
| Other languages | install, loose, empty, annual, "stuck open", "not shut", handle, low, meeting, office, apartment, my, keeps; поменять, замена, установить; تبديل, تركيب, مقبض |
| A new expression | "חיישן / גלאי הצפה", only beside a word of upkeep |

Still urgent, because it is in doubt: a detector that fell and nothing more ("נפל" may be a person), "לבדוק את גלאי העשן", "טכנאי לגלאי עשן", a fire door that is stuck, locked or does not
open, a whole system that is faulty, empty or open, "להזמין כיבוי אש".

## Added on 2026-12-26: only added, and a person who fell and does not move

**What 2.81.1 finds stays a danger.** The words and the negation of 2.81.1 are kept in the seed (`known`) and asked beside the new rules (`known_dangers`): the answer is "or". So no
new phrase, negation or calm expression takes one of them down. The only way down is the list `calm_routine`. The test runs the rules of 2.81.1 as they were released
(`tests/fixtures/intake_2811`) beside the new ones, on every sentence here and on some fifty thousand mixtures of a negation, a joint and a danger. The review found why it is needed: "אין ריח אבל
שריפה בחדר" was taken down by the longer phrase "ריח שריפה".

A phrase that runs over a comma or a "but" is not taken back by the negation before it: "לא סתם ריח, דליפת גז" is urgent now. 2.81.1 misses it.

| Added | Forms |
|---|---|
| fell and does not move, answer or get up | "נפל ולא זז", "נפלה ולא זזה", "נפלו ולא זזים", "נפל ולא מגיב"; "fell and is not moving", "fell and doesn't respond"; "упала и не двигается"; "سقط ولا يتحرك"; up to seven words between |
| lost consciousness | "איבדו את ההכרה", "איבדתי הכרה", "lost consciousness", "passed out", a person who is "unresponsive"; "потеряли сознание", "обморок"; "فقدوا الوعي", "اغمي علي" |
| stopped breathing | "הפסיק / הפסיקה / הפסיקו לנשום" |
| a child who does not answer | "הילד לא מגיב", "התינוקת לא מגיבה"; not "להודעות", "לטלפון" |

"Fell and does not move" is a person, unless the words right beside it name a thing (`words.things`): a thing that fell ("נפל החשמל", "המסך נפל") or a thing that does not
answer ("והשער לא זז"). A thing anywhere else in the message changes nothing. The order: a person or "he / she" before the verb; on whom it fell; a thing beside it; all the rest is a person.

| Sentence | |
|---|---|
| "נפל החשמל והשער לא זז", "נפל לי השלט, השער לא מגיב", "הטלפון של אמא נפל ולא מגיב", "המסך נפל על הרצפה ולא זז" | ordinary |
| "הדלת נעולה, היא נפלה ולא מגיבה", "נפלה במקלחת, הדלת נעולה ולא מגיבה", "open the gate, he fell and is not moving" | urgent: the thing is in the way of help |
| "מהחלון נפל ולא זז", "ליד השער נפל ולא זז", "הוא קיבל זרם מהלוח ונפל ולא זז" | urgent: from, beside or in the thing |
| "המסך נפל על ילד ולא זז", "העץ נפל על הנהג ולא זז", "הארון נפל עליו ולא זז", "הסולם נפל עם הטכנאי ולא זז" | urgent: a thing on a person |
| "נפל עם הסולם ולא זז", "רוכב אופניים נפל ולא זז", "טכנאי המזגן נפל ולא זז" | urgent: the thing only says who fell, or with what |
| "יוסי נפל ולא זז" | urgent: a word we do not know may be a name. A thing that is not on the list is urgent too |
| "נפל האינטרנט והשכן לא מגיב" | ordinary |
| "המעלית נפלה ולא זזה" | urgent: an elevator is not on the list on purpose |

## Decisions

| Sentence | Decision | Why |
|---|---|---|
| "המעלית תקועה בקומה 3 וריקה", "המעלית תקועה" | not urgent | a stuck elevator is a fault; people in it are the danger |
| "תקוע במעלית", "סגור במעלית", "המעלית תקועה ויש ילד בתוכה" | urgent | also when it is a key that is stuck: in doubt |
| "המעלית תקועה, לא יודע אם יש מישהו", "כנראה אין אף אחד בפנים", "אין מענה מהמעלית", "אין מי שיעזור" | urgent | in doubt. "חברת המעליות לא עונה" beside a stuck elevator is urgent too: the price |
| "the elevator is stuck, nobody inside" | urgent | a price: "stuck ... inside" is read first. "stuck and empty" is not urgent |
| "המעלית תקועה ואין אף אחד בפנים" | not urgent | with a floor between ("תקועה בקומה 3 ואין אנשים בפנים") it stays urgent |
| "המעלית תקועה אין אף אחד בפנים חוץ ממני" | urgent | "חוץ", "מלבדי", "רק" after it |
| "ילד נתקע בשער", "היד שלי תקועה בשער" | urgent | a person or a part of the body, at any equipment. "השער תקוע", "השער ליד הבית תקוע" are not |
| "אני בפנים", "לא יכולים לצאת", "help" | urgent only when the words are about an elevator | `kind` "elevator"; elsewhere they are ordinary |
| "גלאי עשן מצפצף", "smoke detector is beeping" | not urgent | a flat battery |
| "גלאי העשן הופעל", "אזעקת אש", "the fire alarm is ringing" | urgent | it may be a fire |
| "אסור לעשן", "השכן מעשן", "עשן סיגריות" | not urgent | smoking. A thing that is "מעשן" is urgent, also a neighbour's: "המזגן של השכן מעשן" |
| "מערכת גילוי אש מצפצפת", "the fire alarm is beeping" | urgent | a panel, not a battery |
| "דלת אש לא נסגרת", "ביקורת כיבוי אש", "מטף כיבוי אש חסר", "fire door is broken" | not urgent | upkeep, of one thing or scheduled |
| "מערכת גילוי אש תקולה", "רכזת גילוי האש לא עובדת", "מערכת כיבוי אש דולפת", "גילוי אש לא עובד" | urgent | as in 2.80.0: the building is without protection |
| "ספרינקלרים לא עובדים", "מערכת הכיבוי תקולה", "the sprinkler system is not working" | urgent | the same, and new: 2.80.0 did not mark them, they have no "אש". One "ספרינקלר" that drips stays ordinary |
| "ציוד כיבוי אש" | urgent | nothing says what about it: in doubt |
| "האש בכיריים לא נדלקת" | not urgent | with gas or a smell in the same message: urgent |
| "דלת אש נעולה", "דלת האש תקועה", "צריך מטף כיבוי אש", "גלאי העשן פועל", "כיבוי אש לא עונים" | urgent | a way out, or a word that is not about upkeep |
| "ראש הוועד", "אשפה", "אשמח", "אשר" | not urgent | whole words only |
| "ריח שרוף" | urgent | may be a fire in an electrical panel |
| "הנורה נשרפה" | not urgent | a burnt bulb. Anything else "נשרף" stays urgent, as before, also a fuse |
| "לא בוער", "לא כל כך בוער" | not urgent | not in a hurry. "הדוד בוער" is urgent: in doubt |
| "help", "please help", "can you help us", "помогите пожалуйста", "תעזרו לי" | urgent alone | nothing says with what |
| "please help with the gate", "помогите с домофоном", "ممكن مساعدة في الفاتورة" | not urgent | an ordinary topic, named |
| "please help my mother", "please help with the key, my hand is stuck" | urgent | a word that is not on the list |
| "thank you for your help", "לא צריך עזרה" | not urgent | thanks |
| "дверь заперта", "ключ застрял" | not urgent | a door and a key; "в лифте" makes it urgent |
| "אין שום אש" | urgent | rule 2 is kept simple |

## A doubt beside a routine request

| Sentence | |
|---|---|
| "גלאי עשן מצפצף, החדר מלא", "חיישן הצפה תקול, המרתף מלא" | urgent: "מלא" is full, not a plain "לא" |
| "זה תרגיל אש?", "יש תרגיל אש או לא?", "is this a fire drill?" | urgent: who hears the alarm asks that. With a day or a date ("ביום שני", "מתי", "מחר"; "קומה שני" is no day) it is a question about a plan |
| "גלאי עשן מצפצף בקומה 3 וגלאי עשן מצפצף בקומה 4", "... בקומה 3 ובקומה 4", "... גם בלובי וגם בחניון" | urgent: two detectors are no flat battery. Changing the batteries of two is ordinary |
| "גלאי העשן מצפצף, כבר החלפת סוללה", "... יש סוללה חדשה" | urgent: the flat battery is ruled out |

## The closed list, and the guard

Everything 2.80.0 marked urgent stays urgent, but for this list. It is written in `tests/test_danger_words_2820.py` with a reason for each group; a new expression in
the seed fails the test until it is written there too.

| Group | Expressions (Hebrew; the other languages are beside them in the test) | Holds |
|---|---|---|
| A smoke or fire detector | גלאי עשן, גלאי אש | plain message, with a word of upkeep |
| A fire door, a fire exit | דלת אש, דלתות אש | the same |
| One piece of fire equipment | מטף, גלגלון, עמדת or ארון כיבוי אש | the same |
| A fire system or panel | כיבוי אש, גילוי אש, מערכת אש, בטיחות אש | plain message, with a word of scheduled upkeep (ביקורת, תחזוקה, שנתית, תקופתית, לתאם) and no word of a fault or a beep anywhere in it |
| A drill or an inspection | תרגיל אש, תרגיל שריפה, ביקורת אש, בדיקת אש | plain message |
| No smoking, going out to smoke | אסור לעשן, יוצאים לעשן, מעשן סיגריה | plain message |
| A person who smokes | השכן מעשן, הדייר מעשן, מישהו מעשן | plain message |
| Cigarette smoke | עשן סיגריות, עשן של סיגריות, עשן נרגילה | plain message |
| A burnt bulb | נורה, פנס או מנורה שנשרפו | plain message |
| A stove that does not light | אש בכיריים לא נדלקת | plain message; gas or a smell is not plain |
| An elevator said to be empty | מעלית תקועה אין אף אחד בפנים | plain message |
| Not in a hurry | לא בוער, לא כל כך בוער, לא ממש בוער | "לא בוער" always, as in 2.80.0; the others in a plain message |
| A polite request (not Hebrew) | help us with, помогите пожалуйста, ساعدوني من فضلك | only with a topic we know, and no word we do not know |
| Thanks for help | תודה על העזרה, לא צריך עזרה | plain message |

`tests/danger_urgent_2800.json` holds 741 sentences that the rules of 2.80.0 marked urgent: the Hebrew sentences of the tests, those of the reviews among them, and every
danger phrase of 2.80.0 in sixteen sentences. 699 are still urgent. The other 42 are written in the test one by one.

Two earlier versions of this row were stopped by the review: `3e1a63df41` (a calm expression was read over a comma) and `9e01fa8510` (calm beside a word nobody had thought
of: "גלאי עשן התריע"). A list of such words was tried and dropped: it still quieted 18 of 70 new sentences that 2.80.0 marked urgent. The closed list of plain words quiets none.
A third change came after the approval of `c9196049a4`: a faulty system stays urgent. The owner approved that ordinary requests are not urgent on 2026-12-26.
The price is that a long message about a smoke detector stays urgent, as in 2.80.0.

## One source

* The words: `services/tickets/intake_seed_he.json` (`safety`, `safety_exact`, `safety_wide`, `fallen`, `no_answer`, `known`, `elevator`, `lift_stuck`, `lift_doubt`, `help_alone`, `calm`, `calm_routine`, `upkeep`, `plain`, `words`).
* The rules: `services/tickets/intake_rules.py`.
* For whoever has only a text: `services/tickets/danger_words.py`, `is_danger(kind, words) -> bool`. No database, no setting. `kind` "elevator" adds "stuck", "inside", "cannot get out" and "help".
  `REPORT-STICKER-2820` replaces its own list with it. Of that list only a bare "заперт" is not taken over.

## An installation that is already running

* The shipped words are read from the file of the add-on, not from the database, so the update brings them. There is nothing to migrate.
* What an installation added itself is in `ticket_intake_lexicon`. It is only read, and joined to the shipped words for every message. A test compares the rows
  before and after.
* A word it marked urgent is never outweighed by the shipped lists, also not by `calm`. A phrase of two words or
  more that it marked high or low still quiets the words of danger it is made of, now only when they stand together in one sentence.
* Drafts that are already waiting keep the urgency they got.
* Department, category, place and title do not change: the old and the new rules gave the same on 6524 of 6525 texts (the labelled corpus, the sentences here and
  6000 random mixtures of their words). The one that differs has a vowelled Arabic word right after "הבית", which the old rules cut into letters.

## Not in this row

* **A danger in a second message gives no new alert.** A message that joins a waiting draft (`intake.accept`, `intake_coalesced`) raises its urgency, but nobody
  is told again. `REPORT-STICKER-2820` adds `notify_danger`, which can serve here.
* **With the classification switched off** the queue does not look for danger at all. `is_danger` would work there.

## CHANGELOG lines (for the release)

### תוקן - Fixed
- פניות בטקסט חופשי: הודעות על סכנה, כמו אדם לכוד, אש, עשן, התחשמלות, פציעה או ריח גז, מזוהות כדחופות בהרבה יותר ניסוחים, גם באנגלית, בערבית וברוסית. משפטים רגילים כמו "גלאי עשן מצפצף" כבר לא מסומנים כדחופים. - Free-text requests: messages about danger, such as a trapped person, fire, smoke, an electric shock, an injury or a smell of gas, are recognised as urgent in many more wordings, also in English, Arabic and Russian. Everyday sentences such as "the smoke detector is beeping" are no longer marked urgent.

## Verification

On the PC, at `c1615e6cf7` (this commit changes the document only):

| Check | Result |
|---|---|
| `tests/test_danger_words_2820.py`, with the comparison against the frozen rules of 2.81.1 | 2021 passed |
| `tests/test_intake_rules_098.py` | 51 passed |
| `tests/test_intake_service_098.py` | NOT_RUN at this commit; it runs after the merge into the release |

With the second part (the list `calm_routine`), on the PC; the code is that of the commit before this one:

| Check | Result |
|---|---|
| `tests/test_danger_words_2820.py` | 2151 passed |
| `tests/test_intake_rules_098.py` | 51 passed |
| `tests/test_intake_service_098.py`, 15 of its 28 tests | 15 passed; the 13 on the time window, the limits, blocked and unlisted numbers and drafts are NOT_RUN |
