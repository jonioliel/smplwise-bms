# DANGER-NEGATION-2812 - "full of" is not "no"

Branch `pilot/DANGER-NEGATION-2812`, base `5ae1e35908` (2.81.1). Target release: 2.81.2.
No migration, no permission, route, setting, screen or new text.

## What changed

The reading of a negation before a word of danger (`services/tickets/intake_rules.py`, `_is_negation`). Only "and", "that" and "with" come off a negation
word: "ולא", "שאין", "ושאין", "בלא". Any other letter makes another word: "מלא" is "full", "מאין" is "from where". "המשרד מלא עשן" is urgent now.

The change only takes readings of a negation away; it adds none. A message can become urgent by it, never the other way round.

| Text | Before | Now |
|---|---|---|
| "המשרד מלא עשן", "חדר המדרגות מלא בעשן", "החדר מלא אש" | ordinary | urgent |
| "מאין עשן כזה" | ordinary | urgent: in doubt |
| "הדירה מלאה עשן", "החדרים מלאים עשן", "אולי אש" | urgent | urgent |
| "אין עשן", "לא רואים אש", "ולא אש", "שאין עשן", "ללא עשן", "בלא עשן" | ordinary | ordinary |

## A negation belongs to its own words (a commit of its own, so that it can be taken out alone)

`_turned_down`: a comma, a full stop, a dash, any other punctuation or a new line between a negation and a danger, and the negation is about something else. A space and a maqaf are not
punctuation. This too can only make a message urgent.

| Text | Before | Now |
|---|---|---|
| "אין חשמל, עשן בלוח", "אין אור. אש במרתף", "המעלית לא עובדת, עשן בפיר", "אין חשמל - עשן בלוח" | ordinary | urgent |
| "אין אש", "אין־אש", "לא רואים אש" | ordinary | ordinary |

**Known and accepted:** "אין אש, עשן או ריח" is urgent, although the writer turned all of them down: only the first word is next to the negation. In doubt it is urgent.
Without punctuation nothing changed: "אין חשמל עשן בלוח" is still read as a negation here; in 2.82 it is urgent.

## A second message (`services/tickets/intake.py`, `_joined_suggestion`)

Messages of one sender within ten minutes join one waiting request. The one that joins is now read by itself as well: "אין חשמל" and then "עשן בלוח" makes the request urgent, and it
rings once. A request that is urgent stays urgent whatever is written after it, also "אין אש": the handler decides.

## 2.82

`DANGER-WORDS-2820` (2.82) carries the same change. **One difference is intended:** here a negation up to two words before still counts, as in 2.81, so "לא רואים אש" is ordinary.
In 2.82 a negation counts only right before the word, so the same text is urgent there: in doubt it is urgent. At that merge the rules of 2.82 stay, and three sentences of
`NEGATED` in `tests/test_danger_negation_2812.py` ("לא רואים אש", "לא רואים עשן", "שלא תהיה אש") move to the urgent ones.

## Verification

Run on `f24a732269`, 2026-12-25 and 26, one file at a time.

| Check | Result |
|---|---|
| `tests/test_danger_negation_2812.py` | 59 passed |
| `tests/test_intake_rules_098.py` | 51 passed |
| `tests/test_intake_service_098.py`, in two parts | 13 and 15 passed: all 28 |
| 1,327 sentences, the rules before and after | 7 changed, all of them to urgent |
